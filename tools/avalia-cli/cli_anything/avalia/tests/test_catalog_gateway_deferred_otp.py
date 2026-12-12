"""OTP diferido (`--otp ask`): o código só é pedido depois do marcador de prontidão do Gateway."""

from __future__ import annotations

import json
import sys

import pytest

from cli_anything.avalia.modules import catalog_gateway as gw
from cli_anything.avalia.utils.avalia_backend import AvaliaBackendError, AvaliaValidationError

ECHO_GATEWAY = (
    "import json,sys\n"
    "sys.stderr.write('boot log\\n'); sys.stderr.write('CATALOG_GATEWAY_MFA_READY_V2\\n'); sys.stderr.flush()\n"
    "protocol = sys.stdin.readline(); req = json.loads(sys.stdin.readline())\n"
    "req['mfa'] = json.loads(sys.stdin.readline())\n"
    "print('CATALOG_INGESTION_RESULT ' + json.dumps({'ok': protocol == 'CATALOG_MFA_V2\\n',"
    " 'otp_seen': req['mfa']['otp'], 'pw_seen': bool(req['mfa']['password']),"
    " 'plan_seen_before_otp': 'plan_text' in req}))\n"
)
NO_READY_GATEWAY = "import sys\nsys.stderr.write('falhou no boot\\n')\nsys.exit(3)\n"


def _cmd(source: str) -> list[str]:
    return [sys.executable, "-c", source]


def _payload(otp: str = gw.ASK_OTP) -> dict:
    return {"action": "approve", "plan_text": '{"items": []}',
            "mfa": {"password": "segredo", "otp": otp}}


def test_otp_pedido_somente_apos_prontidao_e_injetado_no_payload():
    calls = []

    def provider() -> str:
        calls.append("pedido")
        return "123456"

    code, out, err = gw._deferred_otp_transport(_cmd(ECHO_GATEWAY), _payload(), provider)
    assert code == 0
    assert calls == ["pedido"]
    result = json.loads(out.strip().split("CATALOG_INGESTION_RESULT ", 1)[1])
    assert result == {"ok": True, "otp_seen": "123456", "pw_seen": True, "plan_seen_before_otp": True}
    assert gw.MFA_READY_MARKER not in err
    assert "boot log" in err


def test_sem_prontidao_nao_pede_otp_e_falha_fechado():
    def provider() -> str:
        raise AssertionError("OTP não pode ser pedido sem prontidão")

    with pytest.raises(AvaliaBackendError, match="GATEWAY_NOT_READY"):
        gw._deferred_otp_transport(_cmd(NO_READY_GATEWAY), _payload(), provider)


def test_otp_invalido_aborta_sem_enviar():
    with pytest.raises(AvaliaValidationError, match="OTP inválido"):
        gw._deferred_otp_transport(_cmd(ECHO_GATEWAY), _payload(), lambda: "12ab")


def test_call_gateway_usa_transporte_diferido_so_com_ask(monkeypatch):
    monkeypatch.setenv(gw.COMMAND_ENV, json.dumps(["gateway"]))
    seen = {}

    def deferred(command, payload, provider):
        seen["deferred"] = payload["mfa"]["otp"]
        return 0, 'CATALOG_INGESTION_RESULT {"ok": true}\n', ""

    def plain(command, stdin):
        seen["plain"] = json.loads(stdin)["mfa"]["otp"]
        return 0, 'CATALOG_INGESTION_RESULT {"ok": true}\n', ""

    gw.call_gateway("dev", _payload(), otp_provider=lambda: "1", deferred_transport=deferred, transport=plain)
    gw.call_gateway("dev", _payload("654321"), otp_provider=lambda: "1", deferred_transport=deferred,
                    transport=plain)
    assert seen == {"deferred": gw.ASK_OTP, "plain": "654321"}


def test_ask_sem_provedor_e_recusado(monkeypatch):
    monkeypatch.setenv(gw.COMMAND_ENV, json.dumps(["gateway"]))
    with pytest.raises(AvaliaValidationError, match="terminal interativo"):
        gw.call_gateway("dev", _payload(), transport=lambda c, s: (0, "", ""))
