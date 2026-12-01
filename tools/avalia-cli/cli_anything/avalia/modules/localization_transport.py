"""Transporte fixo para o workflow Rails; nenhum SQL de escrita ou código dinâmico."""

import json
import shlex
import subprocess
from typing import Any

from cli_anything.avalia.utils.avalia_backend import (
    AvaliaBackendError, AvaliaValidationError, DEFAULT_PROD_SSH_TARGET,
)


def operator_call(env: str, payload: dict[str, Any]) -> dict[str, Any]:
    if env not in ("local", "prod"):
        raise AvaliaValidationError("Ambiente inválido")
    command = ["docker", "exec", "-i", "ab0-backend", "bundle", "exec", "rake", "localized_content:operator"]
    if env == "prod":
        command = ["ssh", "-o", "BatchMode=yes", "-o", "ConnectTimeout=10",
                   DEFAULT_PROD_SSH_TARGET, shlex.join(command)]
    try:
        proc = subprocess.run(command, input=json.dumps(payload, ensure_ascii=False),
                              capture_output=True, text=True, timeout=120, check=False)
    except subprocess.TimeoutExpired as exc:
        raise AvaliaBackendError("Timeout: confirme o estado antes de repetir a operação.") from exc
    if proc.returncode != 0:
        raise AvaliaBackendError("Workflow Rails recusou a operação; consulte os logs autorizados.")
    for line in reversed(proc.stdout.splitlines()):
        if line.startswith("I18N_RESULT="):
            result = json.loads(line.removeprefix("I18N_RESULT="))
            if isinstance(result, dict) and result.get("action") == payload["action"]:
                return result
    raise AvaliaBackendError("Resposta inválida do workflow; confirme o estado antes de repetir.")
