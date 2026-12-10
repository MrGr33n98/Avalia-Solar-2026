"""Transporte da CLI para SolarPanelIngestion::Gateway (Rails) — ADR-02.

A requisição vai por STDIN para um script fixo (`script/catalog_ingestion_gateway.rb`); nada é
interpolado em Ruby/SQL. Em `prod` o transporte falha fechado: importação produtiva (W7) não
está autorizada nesta missão.
"""

from __future__ import annotations

import json
import os
import subprocess
import uuid
from typing import Any, Callable, Optional

from cli_anything.avalia.utils.avalia_backend import AvaliaBackendError, AvaliaValidationError

COMMAND_ENV = 'AVALIA_CATALOG_GATEWAY_CMD'
# Sem comando padrão: `rails runner` dentro do container da aplicação pode causar OOM.
# O operador aponta explicitamente um container efêmero (ex.: docker run --rm -i <imagem> bundle exec
# rails runner script/catalog_ingestion_gateway.rb).
RESULT_MARKER = 'CATALOG_INGESTION_RESULT '

Transport = Callable[[list[str], str], tuple[int, str, str]]


def _subprocess_transport(command: list[str], stdin: str) -> tuple[int, str, str]:
    proc = subprocess.run(command, input=stdin, text=True, capture_output=True, timeout=900, check=False)
    return proc.returncode, proc.stdout or '', proc.stderr or ''


def resolve_command(env: str) -> list[str]:
    if env == 'prod':
        raise AvaliaValidationError(
            'Ingestão em produção não autorizada (W7): exige aprovação humana explícita, backup e janela.')
    raw = os.environ.get(COMMAND_ENV)
    if not raw:
        raise AvaliaValidationError(
            f'Configure {COMMAND_ENV} com o comando (lista JSON) de um container efêmero do backend.')
    command = json.loads(raw)
    if not isinstance(command, list) or not command or not all(isinstance(p, str) for p in command):
        raise AvaliaValidationError(f'{COMMAND_ENV} deve ser uma lista JSON de strings')
    return command


def call_gateway(env: str, request: dict[str, Any], *, transport: Optional[Transport] = None) -> dict[str, Any]:
    """Envia a requisição e devolve o resultado do Gateway (`ok`, `errors[]`, ...)."""
    command = resolve_command(env)
    payload = {**request, 'correlation_id': request.get('correlation_id') or str(uuid.uuid4())}
    code, stdout, stderr = (transport or _subprocess_transport)(command, json.dumps(payload, ensure_ascii=False))
    for line in reversed(stdout.splitlines()):
        if line.startswith(RESULT_MARKER):
            return json.loads(line[len(RESULT_MARKER):])
    tail = (stderr or stdout).strip().splitlines()[-1:] or ['sem saída']
    raise AvaliaBackendError(f'Gateway de ingestão indisponível (exit {code}): {tail[0][:300]}')
