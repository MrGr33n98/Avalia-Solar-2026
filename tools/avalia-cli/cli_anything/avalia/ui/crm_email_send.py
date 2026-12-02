"""Governed CRM Email Send & Template Dispatch (Zoho Mail API / AWS SES via Mission Control)."""
from __future__ import annotations

import hashlib
import json
import re
import uuid
from typing import Any, Dict, List, Optional, Sequence

from cli_anything.avalia.ui import mission_agents, mission_tasks
from cli_anything.avalia.utils.avalia_backend import AvaliaValidationError

EMAIL_RE = re.compile(r"^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+$")
OFFICIAL_SENDER_RE = re.compile(r"^[^@\s,;]+@avaliasolar\.com\.br$", re.IGNORECASE)
HEADER_CTRL_RE = re.compile(r"[\x00-\x1f\x7f<>]")
BODY_CTRL_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")


def _clean_header(value: str, field: str, max_len: int) -> str:
    cleaned = (value or "").strip()
    if not cleaned or len(cleaned) > max_len or HEADER_CTRL_RE.search(cleaned):
        raise AvaliaValidationError(f"Campo '{field}' inválido ou contém caracteres proibidos (máx {max_len}).")
    return cleaned


def _clean_body(value: str, field: str, max_len: int) -> str:
    cleaned = (value or "").strip()
    if not cleaned or len(cleaned) > max_len or BODY_CTRL_RE.search(cleaned):
        raise AvaliaValidationError(f"Campo '{field}' inválido ou excede {max_len} caracteres.")
    return cleaned


def _clean_email(value: str, field: str, official_only: bool = False) -> str:
    addr = _clean_header(value, field, 160).lower()
    pattern = OFFICIAL_SENDER_RE if official_only else EMAIL_RE
    if not pattern.match(addr):
        hint = " (deve pertencer ao domínio @avaliasolar.com.br)" if official_only else ""
        raise AvaliaValidationError(f"Endereço de e-mail inválido em '{field}'{hint}.")
    return addr


def _clean_cc(cc_values: Sequence[str]) -> List[str]:
    cleaned: List[str] = []
    for raw in cc_values:
        for piece in str(raw).split(","):
            piece = piece.strip()
            if not piece:
                continue
            addr = _clean_email(piece, "cc")
            if addr not in cleaned:
                cleaned.append(addr)
    if len(cleaned) > 5:
        raise AvaliaValidationError("Máximo de 5 destinatários em CC por envio governado.")
    return cleaned


def build_send_proposal(
    *,
    company_id: int,
    to_email: str,
    subject: str,
    body_text: str,
    reason: str,
    body_html: Optional[str] = None,
    from_email: Optional[str] = None,
    cc: Sequence[str] = (),
    sales_account_id: Optional[int] = None,
    sales_contact_id: Optional[int] = None,
    sales_opportunity_id: Optional[int] = None,
    sales_email_account_id: Optional[int] = None,
) -> Dict[str, Any]:
    if type(company_id) is not int or company_id < 1:
        raise AvaliaValidationError("company_id deve ser inteiro positivo.")

    payload: Dict[str, Any] = {
        "operation": "crm_email.send",
        "company_id": company_id,
        "to_email": _clean_email(to_email, "to_email"),
        "subject": _clean_header(subject, "subject", 160),
        "body_text": _clean_body(body_text, "body_text", 10_000),
        "reason": _clean_header(reason, "reason", 500),
    }
    if body_html:
        payload["body_html"] = _clean_body(body_html, "body_html", 20_000)
    if from_email:
        payload["from_email"] = _clean_email(from_email, "from_email", official_only=True)
    cc_clean = _clean_cc(cc)
    if cc_clean:
        payload["cc"] = cc_clean
    for key, val in (
        ("sales_account_id", sales_account_id),
        ("sales_contact_id", sales_contact_id),
        ("sales_opportunity_id", sales_opportunity_id),
        ("sales_email_account_id", sales_email_account_id),
    ):
        if val is not None:
            if type(val) is not int or val < 1:
                raise AvaliaValidationError(f"{key} deve ser inteiro positivo.")
            payload[key] = val
    return payload


def build_template_proposal(
    *,
    sales_email_template_id: int,
    to_email: str,
    reason: str,
    from_email: Optional[str] = None,
    cc: Sequence[str] = (),
    sales_account_id: Optional[int] = None,
    sales_contact_id: Optional[int] = None,
    sales_opportunity_id: Optional[int] = None,
    sales_email_account_id: Optional[int] = None,
) -> Dict[str, Any]:
    if type(sales_email_template_id) is not int or sales_email_template_id < 1:
        raise AvaliaValidationError("template_id deve ser inteiro positivo.")

    payload: Dict[str, Any] = {
        "operation": "crm_email.send_template",
        "sales_email_template_id": sales_email_template_id,
        "to_email": _clean_email(to_email, "to_email"),
        "reason": _clean_header(reason, "reason", 500),
    }
    if from_email:
        payload["from_email"] = _clean_email(from_email, "from_email", official_only=True)
    cc_clean = _clean_cc(cc)
    if cc_clean:
        payload["cc"] = cc_clean
    for key, val in (
        ("sales_account_id", sales_account_id),
        ("sales_contact_id", sales_contact_id),
        ("sales_opportunity_id", sales_opportunity_id),
        ("sales_email_account_id", sales_email_account_id),
    ):
        if val is not None:
            if type(val) is not int or val < 1:
                raise AvaliaValidationError(f"{key} deve ser inteiro positivo.")
            payload[key] = val
    return payload


def preview_or_propose(
    env: str,
    payload: Dict[str, Any],
    *,
    propose: bool = False,
    title: Optional[str] = None,
    priority: str = "p2",
) -> Dict[str, Any]:
    canonical = json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    digest = hashlib.sha256(canonical.encode("utf-8")).hexdigest()
    result: Dict[str, Any] = {
        "mode": "propose" if propose else "dry_run",
        "environment": env,
        "operation": payload["operation"],
        "risk_tier": "R3",
        "reversibility": "irreversible_external",
        "provider_pipeline": "zoho_mail_api -> aws_ses_api -> brevo_api",
        "proposal_digest": digest,
        "payload": payload,
        "execution_enabled": False,
    }
    if not propose:
        result["next_step"] = "Adicione --propose para registrar tarefa governada no Mission Control (aprovação humana + MFA)."
        return result

    task_title = (title or f"Envio e-mail CRM para {payload['to_email']}")[:160]
    try:
        created = mission_tasks.create_task(env, str(uuid.uuid4()), task_title, "crm", priority)
        task = created["items"][0]
        task_id = int(task["id"])
        version = int(task["lock_version"])

        moved_planning = mission_tasks.transition_task(env, task_id, "planning", version, "Preparando proposta de e-mail CRM")
        version = int(moved_planning["items"][0]["lock_version"])
        moved_ready = mission_tasks.transition_task(env, task_id, "ready", version, "Proposta pronta para atribuição")
        version = int(moved_ready["items"][0]["lock_version"])

        issued = mission_agents.operator_assignment(
            env,
            task_id,
            "issue",
            {
                "assignment": {
                    "executor": "internal",
                    "agent_name": "crm-email-dispatcher",
                    "expected_version": version,
                    "ttl_minutes": 30,
                }
            },
        )
        agent_token = issued["agent_token"]
        mission_agents._request(env, "POST", "/api/v1/mission_control/agent/claim", agent_token, {})
        submitted = mission_agents._request(
            env,
            "POST",
            "/api/v1/mission_control/agent/submit",
            agent_token,
            {"proposal": canonical},
        )
    except (mission_tasks.TaskReadError, mission_agents.AgentError) as exc:
        raise AvaliaValidationError(str(exc)) from None

    submitted_data = submitted.get("data") or {}
    server_digest = submitted_data.get("proposal_digest") or digest
    result.update(
        {
            "task_id": task_id,
            "assignment_id": issued["data"].get("id"),
            "task_version": version,
            "proposal_digest": server_digest,
            "next_commands": [
                f"avalia mission proposal-review {task_id} --decision accept --version {version} --digest {server_digest} --reason \"Conteúdo conferido\"",
                f"avalia mission plan-build {task_id} --version {version} --digest {server_digest}",
                f"avalia mission plan-apply {task_id} --digest <plan_digest> --reason \"{payload['reason']}\"",
            ],
        }
    )
    return result

