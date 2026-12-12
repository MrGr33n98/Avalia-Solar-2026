"""Transporte da CLI para SolarPanelIngestion::Gateway (Rails) — ADR-02.

A requisição vai por STDIN para um script fixo (`script/catalog_ingestion_gateway.rb`); nada é
interpolado em Ruby/SQL. Em `prod` (ADR-0015) o transporte só abre com o digest do plano autorizado em
`AVALIA_CATALOG_PRODUCTION_PLAN_SHA256` e um container efêmero com memória limitada; cada lote passa antes
pela guarda de recursos da VM.
"""

from __future__ import annotations

import json
import os
import queue
import re
import signal
import subprocess
import threading
import urllib.request
import uuid
from typing import Any, Callable, Optional

from cli_anything.avalia.utils.avalia_backend import AvaliaBackendError, AvaliaValidationError

COMMAND_ENV = 'AVALIA_CATALOG_GATEWAY_CMD'
# Sem comando padrão: `rails runner` dentro do container da aplicação pode causar OOM.
# O operador aponta explicitamente um container efêmero (ex.: docker run --rm -i <imagem> bundle exec
# rails runner script/catalog_ingestion_gateway.rb).
RESULT_MARKER = 'CATALOG_INGESTION_RESULT '

# ADR-0015: transporte produtivo autorizado por digest, container efêmero e guarda de recursos.
PRODUCTION_PLAN_ENV = 'AVALIA_CATALOG_PRODUCTION_PLAN_SHA256'
RESOURCE_PROBE_ENV = 'AVALIA_CATALOG_RESOURCE_PROBE_CMD'
LIVENESS_URL_ENV = 'AVALIA_CATALOG_LIVENESS_URL'
DEFAULT_LIVENESS_URL = 'https://api.avaliasolar.com.br/health/liveness'
MAX_GATEWAY_MEMORY_MB = 384
MIN_MEM_AVAILABLE_MB = 300
MIN_SWAP_FREE_MB = 200
_SHA256 = re.compile(r'^[0-9a-f]{64}$')
_MEMORY_FLAG = re.compile(r'(?:--memory|-m)[= ](\d+)([kmg]?)\b', re.IGNORECASE)

Transport = Callable[[list[str], str], tuple[int, str, str]]


def _subprocess_transport(command: list[str], stdin: str) -> tuple[int, str, str]:
    proc = subprocess.run(command, input=stdin, text=True, capture_output=True, timeout=900, check=False)
    return proc.returncode, proc.stdout or '', proc.stderr or ''


# O protocolo v2 envia o plano antes de pedir TOTP, evitando que boot e transporte consumam a janela do código.
READY_MARKER = 'CATALOG_GATEWAY_READY'
MFA_READY_MARKER = 'CATALOG_GATEWAY_MFA_READY_V2'
ASK_OTP = 'ask'
READY_TIMEOUT_S = 300
OtpProvider = Callable[[], str]
DeferredTransport = Callable[[list[str], dict[str, Any], OtpProvider], tuple[int, str, str]]


def _drain(stream: Any, sink: list[str], ready: Optional['queue.Queue[bool]'] = None,
           marker: str = READY_MARKER) -> None:
    for line in iter(stream.readline, ''):
        if ready is not None and line.strip() == marker:
            ready.put(True)
            continue
        sink.append(line)
    if ready is not None:
        ready.put(False)


def _abort(proc: subprocess.Popen) -> None:
    if proc.poll() is not None:
        return
    try:
        os.killpg(proc.pid, signal.SIGTERM)
        proc.wait(timeout=5)
    except (ProcessLookupError, subprocess.TimeoutExpired):
        try:
            os.killpg(proc.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
        proc.wait()


def _deferred_otp_transport(command: list[str], payload: dict[str, Any],
                            otp_provider: OtpProvider) -> tuple[int, str, str]:
    """Transfere o plano antes do TOTP e só pede o código após prontidão v2 do servidor."""
    proc = subprocess.Popen(command, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                            text=True, start_new_session=True)
    out: list[str] = []
    err: list[str] = []
    ready: 'queue.Queue[bool]' = queue.Queue()
    threads = [threading.Thread(target=_drain, args=(proc.stdout, out), daemon=True),
               threading.Thread(target=_drain, args=(proc.stderr, err, ready, MFA_READY_MARKER), daemon=True)]
    for thread in threads:
        thread.start()
    request = {key: value for key, value in payload.items() if key != 'mfa'}
    try:
        proc.stdin.write('CATALOG_MFA_V2\n' + json.dumps(request, ensure_ascii=False) + '\n')
        proc.stdin.flush()
    except (BrokenPipeError, OSError):
        _abort(proc)
        raise AvaliaBackendError('GATEWAY_NOT_READY: falha ao enviar o plano; nenhum OTP foi solicitado.') from None
    try:
        is_ready = ready.get(timeout=READY_TIMEOUT_S)
    except queue.Empty:
        is_ready = False
    if not is_ready:
        _abort(proc)
        raise AvaliaBackendError('GATEWAY_NOT_READY: o servidor v2 não confirmou o plano; nenhum OTP foi solicitado.')
    try:
        otp = otp_provider().strip()
    except BaseException:
        _abort(proc)
        raise
    if not re.fullmatch(r'[0-9]{6}', otp):
        _abort(proc)
        raise AvaliaValidationError('OTP inválido: informe os 6 dígitos do aplicativo autenticador')
    try:
        proc.stdin.write(json.dumps({**payload['mfa'], 'otp': otp}, ensure_ascii=False) + '\n')
        proc.stdin.close()
        code = proc.wait(timeout=900)
    except BaseException:
        _abort(proc)
        raise
    for thread in threads:
        thread.join(timeout=5)
    return code, ''.join(out), ''.join(err)


def production_plan_sha256() -> str:
    """Digest do único plano autorizado para produção; ausente ou inválido falha fechado."""
    value = (os.environ.get(PRODUCTION_PLAN_ENV) or '').strip().lower()
    if not _SHA256.match(value):
        raise AvaliaValidationError(
            f'PRODUCTION_PLAN_NOT_AUTHORIZED: defina {PRODUCTION_PLAN_ENV} com o plan_sha256 autorizado (ADR-0015).')
    return value


def _memory_mb(amount: str, unit: str) -> float:
    return int(amount) * {'': 1 / 1048576, 'k': 1 / 1024, 'm': 1, 'g': 1024}[unit.lower()]


def validate_production_command(command: list[str]) -> None:
    """Exige `docker run --rm` com --memory <= 384m; nunca `docker exec` no container da aplicação."""
    text = ' '.join(command)
    if 'docker exec' in text or 'docker run' not in text or '--rm' not in text:
        raise AvaliaValidationError('UNSAFE_TRANSPORT: produção só aceita container efêmero (docker run --rm).')
    limits = [_memory_mb(a, u) for a, u in _MEMORY_FLAG.findall(text)]
    if not limits or max(limits) > MAX_GATEWAY_MEMORY_MB:
        raise AvaliaValidationError(f'UNSAFE_TRANSPORT: o container precisa de --memory <= {MAX_GATEWAY_MEMORY_MB}m.')


def resolve_command(env: str) -> list[str]:
    if env == 'prod':
        production_plan_sha256()
    raw = os.environ.get(COMMAND_ENV)
    if not raw:
        raise AvaliaValidationError(
            f'Configure {COMMAND_ENV} com o comando (lista JSON) de um container efêmero do backend.')
    command = json.loads(raw)
    if not isinstance(command, list) or not command or not all(isinstance(p, str) for p in command):
        raise AvaliaValidationError(f'{COMMAND_ENV} deve ser uma lista JSON de strings')
    if env == 'prod':
        validate_production_command(command)
    return command


def _meminfo_mb(text: str, field: str) -> Optional[float]:
    match = re.search(rf'^{field}:\s+(\d+)\s+kB', text, re.MULTILINE)
    return int(match.group(1)) / 1024 if match else None


def _http_status(url: str) -> int:
    with urllib.request.urlopen(url, timeout=10) as response:
        return response.status


def check_production_resources(*, transport: Optional[Transport] = None,
                               liveness: Optional[Callable[[str], int]] = None) -> dict[str, Any]:
    """Guarda entre lotes: memória e swap da VM e liveness da API; qualquer dúvida interrompe a onda."""
    raw = os.environ.get(RESOURCE_PROBE_ENV)
    if not raw:
        raise AvaliaValidationError(f'RESOURCE_GUARD: configure {RESOURCE_PROBE_ENV} (lista JSON que imprime /proc/meminfo).')
    command = json.loads(raw)
    if not isinstance(command, list) or not command or not all(isinstance(p, str) for p in command):
        raise AvaliaValidationError(f'{RESOURCE_PROBE_ENV} deve ser uma lista JSON de strings')
    code, stdout, _ = (transport or _subprocess_transport)(command, '')
    available, swap_free = _meminfo_mb(stdout, 'MemAvailable'), _meminfo_mb(stdout, 'SwapFree')
    if code != 0 or available is None or swap_free is None:
        raise AvaliaValidationError('RESOURCE_GUARD: não foi possível ler a memória da VM; onda interrompida.')
    url = os.environ.get(LIVENESS_URL_ENV) or DEFAULT_LIVENESS_URL
    try:
        status = (liveness or _http_status)(url)
    except Exception:  # noqa: BLE001 - qualquer falha de rede interrompe a onda
        status = 0
    metrics = {'mem_available_mb': round(available), 'swap_free_mb': round(swap_free), 'liveness_status': status}
    if available < MIN_MEM_AVAILABLE_MB or swap_free < MIN_SWAP_FREE_MB or status != 200:
        raise AvaliaValidationError(f'RESOURCE_GUARD: onda interrompida ({json.dumps(metrics)}).')
    return metrics


def call_gateway(env: str, request: dict[str, Any], *, transport: Optional[Transport] = None,
                 otp_provider: Optional[OtpProvider] = None,
                 deferred_transport: Optional[DeferredTransport] = None) -> dict[str, Any]:
    """Envia a requisição e devolve o resultado do Gateway (`ok`, `errors[]`, ...)."""
    command = resolve_command(env)
    if env == 'prod' and request.get('plan_sha256') not in (None, production_plan_sha256()):
        raise AvaliaValidationError('PRODUCTION_PLAN_NOT_AUTHORIZED: o plano difere do digest autorizado.')
    payload = {**request, 'correlation_id': request.get('correlation_id') or str(uuid.uuid4())}
    if (payload.get('mfa') or {}).get('otp') == ASK_OTP:
        if otp_provider is None:
            raise AvaliaValidationError('--otp ask exige terminal interativo')
        code, stdout, stderr = (deferred_transport or _deferred_otp_transport)(command, payload, otp_provider)
    else:
        code, stdout, stderr = (transport or _subprocess_transport)(command, json.dumps(payload, ensure_ascii=False))
    for line in reversed(stdout.splitlines()):
        if line.startswith(RESULT_MARKER):
            return json.loads(line[len(RESULT_MARKER):])
    tail = (stderr or stdout).strip().splitlines()[-1:] or ['sem saída']
    raise AvaliaBackendError(f'Gateway de ingestão indisponível (exit {code}): {tail[0][:300]}')
