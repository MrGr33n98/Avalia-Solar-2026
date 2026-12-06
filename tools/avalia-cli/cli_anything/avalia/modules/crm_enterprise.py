"""Pillars 02 & 03 — Agentic CRM Enterprise, Email Studio & WAHA Omnichannel Gateway (Spec 029)."""

from __future__ import annotations

import subprocess
from typing import Any, Callable, Dict, Optional

import click

from cli_anything.avalia.modules.db_helpers import format_brl_cents, query_obj, render_generic, table_overview
from cli_anything.avalia.utils.avalia_backend import DEFAULT_PROD_SSH_TARGET, sql_literal, validate_reason


def register_crm_and_waha_modules(
    cli: click.Group,
    crm_group: click.Group,
    pass_ctx: Callable[..., Any],
    execute_command: Callable[..., None],
) -> None:
    """Expand avalia crm with full Pillar 02/03 coverage and add dedicated avalia waha group."""

    # ── Pillar 02: Agentic CRM Enterprise (expands avalia crm) ──
    @crm_group.command("accounts")
    @click.option("--action", default="list", type=click.Choice(["list", "create"], case_sensitive=False))
    @click.option("--name", default=None)
    @click.option("--company-id", default=None, type=int)
    @click.option("--segment", default="solar_installer")
    @click.option("--state", default=None)
    @click.option("--limit", default=30, type=int)
    @click.option("--reason", default="")
    @click.option("--dry-run/--apply", default=True)
    @pass_ctx
    def crm_accounts_cmd(ctx: Any, action: str, name: Optional[str], company_id: Optional[int], segment: str, state: Optional[str], limit: int, reason: str, dry_run: bool) -> None:
        """Gestão Account 360 em sales_accounts (listar ou criar com Plan/Apply) [R0/R2]."""
        act = action.lower()
        def run() -> Dict[str, Any]:
            if act == "list":
                where = f"state = {sql_literal(state.upper())}" if state else ""
                return table_overview(ctx.backend, "sales_accounts", ["id", "company_id", "name", "domain", "city", "state", "segment"], where=where, limit=limit, group_by_col="segment")
            if not dry_run:
                validate_reason(reason)
            if not name:
                raise click.UsageError("--name é obrigatório para criar conta.")
            prev = {"action": "create", "name": name.strip(), "company_id": company_id, "segment": segment, "state": state, "applied": not dry_run}
            if dry_run:
                return prev
            sql = f"""
            INSERT INTO sales_accounts (company_id, name, segment, state, country, created_at, updated_at)
            VALUES ({sql_literal(company_id)}, {sql_literal(name.strip())}, {sql_literal(segment)}, {sql_literal(state)}, 'BR', NOW(), NOW())
            RETURNING json_build_object('id', id, 'name', name)::text;
            """
            prev["record"] = query_obj(ctx.backend, sql)
            return prev

        execute_command(ctx, "crm.accounts", "R2" if act == "create" else "R0", run, render_generic("CRM Accounts 360"), dry_run=dry_run if act == "create" else False)

    @crm_group.command("contacts")
    @click.option("--account-id", default=None, type=int)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def crm_contacts_cmd(ctx: Any, account_id: Optional[int], limit: int) -> None:
        """Person 360: lista contatos comerciais em sales_contacts [R0]."""
        where = f"sales_account_id = {int(account_id)}" if account_id else ""
        execute_command(
            ctx, "crm.contacts", "R0",
            lambda: table_overview(ctx.backend, "sales_contacts", ["id", "sales_account_id", "first_name", "last_name", "email", "job_title", "decision_role"], where=where, limit=limit, group_by_col="decision_role"),
            render_generic("CRM Contacts (Person 360)"),
        )

    @crm_group.command("opportunities")
    @click.option("--pipeline-id", default=None, type=int)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def crm_opportunities_cmd(ctx: Any, pipeline_id: Optional[int], limit: int) -> None:
        """Lista oportunidades comerciais e valor de pipeline em sales_opportunities [R0]."""
        where = f"sales_pipeline_id = {int(pipeline_id)}" if pipeline_id else ""
        def run() -> Dict[str, Any]:
            data = table_overview(ctx.backend, "sales_opportunities", ["id", "sales_account_id", "sales_stage_id", "name", "value_cents", "probability", "priority"], where=where, limit=limit, group_by_col="priority")
            tot_cents = sum(int(r.get("value_cents") or 0) for r in data.get("items", []))
            data["shown_pipeline_brl"] = format_brl_cents(tot_cents)
            return data

        execute_command(ctx, "crm.opportunities", "R0", run, render_generic("CRM Opportunities Pipeline"))

    @crm_group.command("pipelines")
    @pass_ctx
    def crm_pipelines_cmd(ctx: Any) -> None:
        """Lista pipelines, estágios e automações em sales_pipelines/sales_stages [R0]."""
        sql = """
        SELECT json_build_object(
          'pipelines_count', (SELECT COUNT(*) FROM sales_pipelines),
          'stages_count', (SELECT COUNT(*) FROM sales_stages),
          'automations_count', (SELECT COUNT(*) FROM sales_pipeline_stage_automations),
          'items', COALESCE((
            SELECT json_agg(row_to_json(t)) FROM (
              SELECT p.id as pipeline_id, p.name as pipeline, s.position, s.name as stage, s.probability, s.terminal_type
              FROM sales_pipelines p
              LEFT JOIN sales_stages s ON s.sales_pipeline_id = p.id
              ORDER BY p.id, s.position
            ) t
          ), '[]'::json)
        );
        """
        execute_command(ctx, "crm.pipelines", "R0", lambda: query_obj(ctx.backend, sql), render_generic("CRM Pipelines & Stages"))

    @crm_group.command("qualification")
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def crm_qualification_cmd(ctx: Any, limit: int) -> None:
        """ICP Intelligence: lista qualificações em sales_qualifications [R0]."""
        execute_command(ctx, "crm.qualification", "R0", lambda: table_overview(ctx.backend, "sales_qualifications", ["id", "created_at", "updated_at"], limit=limit), render_generic("CRM Qualification (ICP)"))

    @crm_group.command("tasks")
    @click.option("--status", default=None)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def crm_tasks_cmd(ctx: Any, status: Optional[str], limit: int) -> None:
        """Sales Operations: lista tarefas comerciais e vencimentos (sales_tasks) [R0]."""
        where = f"status = {sql_literal(status)}" if status else ""
        execute_command(ctx, "crm.tasks", "R0", lambda: table_overview(ctx.backend, "sales_tasks", ["id", "sales_account_id", "task_type", "title", "status", "priority", "due_at"], where=where, limit=limit, group_by_col="status"), render_generic("CRM Tasks"))

    @crm_group.command("activities")
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def crm_activities_cmd(ctx: Any, limit: int) -> None:
        """Timeline comercial recente em sales_activities [R0]."""
        execute_command(ctx, "crm.activities", "R0", lambda: table_overview(ctx.backend, "sales_activities", ["id", "sales_account_id", "activity_type", "direction", "subject", "occurred_at"], limit=limit, group_by_col="activity_type"), render_generic("CRM Activities Timeline"))

    @crm_group.command("notes")
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def crm_notes_cmd(ctx: Any, limit: int) -> None:
        """Lista notas comerciais fixadas e recentes (sales_notes) [R0]."""
        execute_command(ctx, "crm.notes", "R0", lambda: table_overview(ctx.backend, "sales_notes", ["id", "company_id", "account_id", "title", "pinned", "created_at"], limit=limit), render_generic("CRM Notes"))

    @crm_group.command("inbox")
    @click.option("--status", default=None)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def crm_inbox_cmd(ctx: Any, status: Optional[str], limit: int) -> None:
        """Founder Command Center: fila de decisões em sales_founder_inbox_items [R0]."""
        where = f"status = {sql_literal(status)}" if status else ""
        execute_command(ctx, "crm.inbox", "R0", lambda: table_overview(ctx.backend, "sales_founder_inbox_items", ["id", "kind", "status", "title", "recommended_action", "agent_id"], where=where, limit=limit, group_by_col="status"), render_generic("CRM Founder Inbox"))

    @crm_group.command("intelligence")
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def crm_intelligence_cmd(ctx: Any, limit: int) -> None:
        """Next Best Action: sinais de inteligência comercial (sales_intelligence_signals) [R0]."""
        execute_command(ctx, "crm.intelligence", "R0", lambda: table_overview(ctx.backend, "sales_intelligence_signals", ["id", "sales_account_id", "signal_type", "severity", "confidence", "title", "detected_at"], limit=limit, group_by_col="signal_type"), render_generic("CRM Intelligence Signals"))

    @crm_group.command("quotes")
    @click.option("--status", default=None)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def crm_quotes_cmd(ctx: Any, status: Optional[str], limit: int) -> None:
        """Sales Studio: lista cotações comerciais (sales_quotes) [R0]."""
        where = f"status = {sql_literal(status)}" if status else ""
        execute_command(ctx, "crm.quotes", "R0", lambda: table_overview(ctx.backend, "sales_quotes", ["id", "opportunity_id", "number", "status", "total_cents", "expires_on", "sent_at"], where=where, limit=limit, group_by_col="status"), render_generic("CRM Quotes"))

    @crm_group.command("products")
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def crm_products_cmd(ctx: Any, limit: int) -> None:
        """Catálogo comercial SaaS em sales_products [R0]."""
        execute_command(ctx, "crm.products", "R0", lambda: table_overview(ctx.backend, "sales_products", ["id", "sku", "name", "unit_price_cents", "currency", "active"], limit=limit), render_generic("CRM SaaS Products Catalog"))

    @crm_group.command("imports")
    @click.option("--limit", default=20, type=int)
    @pass_ctx
    def crm_imports_cmd(ctx: Any, limit: int) -> None:
        """Histórico de importações em massa (sales_imports / sales_contact_imports) [R0]."""
        sql = f"""
        SELECT json_build_object(
          'sales_imports_count', (SELECT COUNT(*) FROM sales_imports),
          'contact_imports_count', (SELECT COUNT(*) FROM sales_contact_imports),
          'import_rows_count', (SELECT COUNT(*) FROM sales_import_rows),
          'items', COALESCE((SELECT json_agg(row_to_json(t)) FROM (SELECT id, created_at, updated_at FROM sales_imports ORDER BY id DESC LIMIT {int(limit)}) t), '[]'::json)
        );
        """
        execute_command(ctx, "crm.imports", "R0", lambda: query_obj(ctx.backend, sql), render_generic("CRM Bulk Imports"))

    @crm_group.command("reports")
    @pass_ctx
    def crm_reports_cmd(ctx: Any) -> None:
        """Sales Analytics: consolidado de contas, contatos, pipeline, tarefas, cotações e campanhas [R0]."""
        sql = """
        SELECT json_build_object(
          'accounts', (SELECT COUNT(*) FROM sales_accounts),
          'contacts', (SELECT COUNT(*) FROM sales_contacts),
          'opportunities', (SELECT COUNT(*) FROM sales_opportunities),
          'pipeline_total_cents', COALESCE((SELECT SUM(value_cents) FROM sales_opportunities), 0),
          'weighted_pipeline_cents', COALESCE((SELECT SUM(ROUND(value_cents * COALESCE(probability, 0) / 100.0)) FROM sales_opportunities), 0),
          'open_tasks', (SELECT COUNT(*) FROM sales_tasks WHERE completed_at IS NULL),
          'quotes', (SELECT COUNT(*) FROM sales_quotes),
          'founder_inbox_items', (SELECT COUNT(*) FROM sales_founder_inbox_items),
          'intelligence_signals', (SELECT COUNT(*) FROM sales_intelligence_signals)
        );
        """
        def run() -> Dict[str, Any]:
            d = query_obj(ctx.backend, sql)
            d["pipeline_total_brl"] = format_brl_cents(d.get("pipeline_total_cents"))
            d["weighted_pipeline_brl"] = format_brl_cents(d.get("weighted_pipeline_cents"))
            return d

        execute_command(ctx, "crm.reports", "R0", run, render_generic("CRM Executive Report & Forecast"))

    @crm_group.command("custom-fields")
    @pass_ctx
    def crm_custom_fields_cmd(ctx: Any) -> None:
        """Lista definições de campos customizados (sales_custom_field_definitions) [R0]."""
        execute_command(ctx, "crm.custom-fields", "R0", lambda: table_overview(ctx.backend, "sales_custom_field_definitions", ["id", "created_at", "updated_at"], limit=50), render_generic("CRM Custom Fields"))

    @crm_group.command("tags")
    @pass_ctx
    def crm_tags_cmd(ctx: Any) -> None:
        """Lista tags e taxonomias comerciais (sales_tags / sales_taggings) [R0]."""
        sql = """
        SELECT json_build_object(
          'tags_count', (SELECT COUNT(*) FROM sales_tags),
          'taggings_count', (SELECT COUNT(*) FROM sales_taggings),
          'taxonomies_count', (SELECT COUNT(*) FROM sales_taxonomies)
        );
        """
        execute_command(ctx, "crm.tags", "R0", lambda: query_obj(ctx.backend, sql), render_generic("CRM Tags & Taxonomies"))

    @crm_group.command("permissions")
    @pass_ctx
    def crm_permissions_cmd(ctx: Any) -> None:
        """Sales RBAC: audita papéis, permissões e atribuições (sales_roles/permissions) [R0]."""
        sql = """
        SELECT json_build_object(
          'roles', (SELECT COUNT(*) FROM sales_roles),
          'permissions', (SELECT COUNT(*) FROM sales_permissions),
          'role_permissions', (SELECT COUNT(*) FROM sales_role_permissions),
          'user_roles', (SELECT COUNT(*) FROM sales_user_roles),
          'api_keys', (SELECT COUNT(*) FROM sales_api_keys)
        );
        """
        execute_command(ctx, "crm.permissions", "R0", lambda: query_obj(ctx.backend, sql), render_generic("CRM RBAC & Permissions"))

    # ── Pillar 03: CRM Email Studio, Campaigns, Consent & WhatsApp ──
    @crm_group.group("email")
    def crm_email_group() -> None:
        """Email Studio & Zoho/SES Deliverability (contas, threads, sequências, templates, SES) [R0]."""

    @crm_email_group.command("accounts")
    @pass_ctx
    def crm_email_accounts_cmd(ctx: Any) -> None:
        """Lista contas de e-mail conectadas (Zoho/SMTP) e status de sync (sem tokens) [R0]."""
        execute_command(ctx, "crm.email.accounts", "R0", lambda: table_overview(ctx.backend, "sales_email_accounts", ["id", "email", "provider", "sync_status", "last_synced_at", "messages_imported", "messages_failed"], limit=30), render_generic("CRM Email Accounts"))

    @crm_email_group.command("threads")
    @click.option("--limit", default=25, type=int)
    @pass_ctx
    def crm_email_threads_cmd(ctx: Any, limit: int) -> None:
        """Lista threads de conversas de e-mail no Sales Inbox [R0]."""
        execute_command(ctx, "crm.email.threads", "R0", lambda: table_overview(ctx.backend, "sales_email_threads", ["id", "subject_normalized", "message_count", "last_message_at", "sales_account_id"], limit=limit), render_generic("CRM Email Threads"))

    @crm_email_group.command("sequences")
    @pass_ctx
    def crm_email_sequences_cmd(ctx: Any) -> None:
        """Lista cadências comerciais e matrículas ativas (sales_email_sequences) [R0]."""
        sql = """
        SELECT json_build_object(
          'sequences_count', (SELECT COUNT(*) FROM sales_email_sequences),
          'enrollments_count', (SELECT COUNT(*) FROM sales_email_sequence_enrollments),
          'steps_count', (SELECT COUNT(*) FROM sales_email_sequence_steps),
          'items', COALESCE((SELECT json_agg(row_to_json(t)) FROM (SELECT id, name, active, company_id, created_at FROM sales_email_sequences ORDER BY id DESC LIMIT 30) t), '[]'::json)
        );
        """
        execute_command(ctx, "crm.email.sequences", "R0", lambda: query_obj(ctx.backend, sql), render_generic("CRM Email Sequences"))

    @crm_email_group.command("templates")
    @pass_ctx
    def crm_email_templates_cmd(ctx: Any) -> None:
        """Lista templates de e-mail comercial (sales_email_templates) [R0]."""
        execute_command(ctx, "crm.email.templates", "R0", lambda: table_overview(ctx.backend, "sales_email_templates", ["id", "name", "subject_template", "category", "status"], limit=30, group_by_col="category"), render_generic("CRM Email Templates"))

    @crm_email_group.command("ses")
    @pass_ctx
    def crm_email_ses_cmd(ctx: Any) -> None:
        """Auditoria de entregabilidade SES/Zoho: eventos, bounces e supressões [R0]."""
        sql = """
        SELECT json_build_object(
          'email_events_total', (SELECT COUNT(*) FROM sales_email_events),
          'suppressions_total', (SELECT COUNT(*) FROM sales_email_suppressions),
          'breakdown', COALESCE((
            SELECT json_agg(row_to_json(e)) FROM (
              SELECT COALESCE(event_type, 'unknown') as event_type, COUNT(*) as count
              FROM sales_email_events GROUP BY event_type ORDER BY count DESC
            ) e
          ), '[]'::json)
        );
        """
        execute_command(ctx, "crm.email.ses", "R0", lambda: query_obj(ctx.backend, sql), render_generic("Email Deliverability & SES Audit"))

    @crm_email_group.command("send")
    @click.option("--company-id", required=True, type=int, help="ID da empresa tenant no CRM.")
    @click.option("--to", "to_email", required=True, type=str, help="E-mail destinatário.")
    @click.option("--subject", required=True, type=str, help="Assunto do e-mail (máx 160).")
    @click.option("--body", "body_text", required=True, type=str, help="Corpo em texto puro do e-mail.")
    @click.option("--body-html", default=None, type=str, help="Corpo HTML opcional.")
    @click.option("--from-email", default=None, type=str, help="Remetente oficial (@avaliasolar.com.br).")
    @click.option("--cc", multiple=True, type=str, help="Cópia (pode repetir até 5 e-mails).")
    @click.option("--account-id", "sales_account_id", default=None, type=int, help="ID da SalesAccount vinculada.")
    @click.option("--contact-id", "sales_contact_id", default=None, type=int, help="ID do SalesContact vinculado.")
    @click.option("--opportunity-id", "sales_opportunity_id", default=None, type=int, help="ID da SalesOpportunity vinculada.")
    @click.option("--email-account-id", "sales_email_account_id", default=None, type=int, help="ID da Sales::EmailAccount (Zoho/SES).")
    @click.option("--reason", required=True, type=str, help="Justificativa operacional do envio.")
    @click.option("--propose", is_flag=True, default=False, help="Cria tarefa e submete proposta governada no Mission Control (exige revisão + MFA).")
    @pass_ctx
    def crm_email_send_cmd(
        ctx: Any,
        company_id: int,
        to_email: str,
        subject: str,
        body_text: str,
        body_html: Any,
        from_email: Any,
        cc: Any,
        sales_account_id: Any,
        sales_contact_id: Any,
        sales_opportunity_id: Any,
        sales_email_account_id: Any,
        reason: str,
        propose: bool,
    ) -> None:
        """Prepara/propõe envio governado de e-mail @avaliasolar.com.br (Zoho/AWS SES) [R3]."""
        from cli_anything.avalia.ui.crm_email_send import build_send_proposal, preview_or_propose

        def _run() -> Dict[str, Any]:
            payload = build_send_proposal(
                company_id=company_id,
                to_email=to_email,
                subject=subject,
                body_text=body_text,
                body_html=body_html,
                from_email=from_email,
                cc=cc,
                sales_account_id=sales_account_id,
                sales_contact_id=sales_contact_id,
                sales_opportunity_id=sales_opportunity_id,
                sales_email_account_id=sales_email_account_id,
                reason=reason,
            )
            return preview_or_propose(ctx.env, payload, propose=propose)

        execute_command(ctx, "crm.email.send", "R3", _run, render_generic("CRM Email Governed Send (Zoho / AWS SES)"))

    @crm_email_group.command("send-template")
    @click.option("--template-id", "sales_email_template_id", required=True, type=int, help="ID do Sales::EmailTemplate ativo.")
    @click.option("--to", "to_email", required=True, type=str, help="E-mail destinatário.")
    @click.option("--from-email", default=None, type=str, help="Remetente oficial (@avaliasolar.com.br).")
    @click.option("--cc", multiple=True, type=str, help="Cópia (pode repetir até 5 e-mails).")
    @click.option("--account-id", "sales_account_id", default=None, type=int, help="ID da SalesAccount vinculada.")
    @click.option("--contact-id", "sales_contact_id", default=None, type=int, help="ID do SalesContact vinculado.")
    @click.option("--opportunity-id", "sales_opportunity_id", default=None, type=int, help="ID da SalesOpportunity vinculada.")
    @click.option("--email-account-id", "sales_email_account_id", default=None, type=int, help="ID da Sales::EmailAccount (Zoho/SES).")
    @click.option("--reason", required=True, type=str, help="Justificativa operacional do envio.")
    @click.option("--propose", is_flag=True, default=False, help="Cria tarefa e submete proposta governada no Mission Control (exige revisão + MFA).")
    @pass_ctx
    def crm_email_send_template_cmd(
        ctx: Any,
        sales_email_template_id: int,
        to_email: str,
        from_email: Any,
        cc: Any,
        sales_account_id: Any,
        sales_contact_id: Any,
        sales_opportunity_id: Any,
        sales_email_account_id: Any,
        reason: str,
        propose: bool,
    ) -> None:
        """Prepara/propõe envio governado usando template ativo do CRM (Zoho/AWS SES) [R3]."""
        from cli_anything.avalia.ui.crm_email_send import build_template_proposal, preview_or_propose

        def _run() -> Dict[str, Any]:
            payload = build_template_proposal(
                sales_email_template_id=sales_email_template_id,
                to_email=to_email,
                from_email=from_email,
                cc=cc,
                sales_account_id=sales_account_id,
                sales_contact_id=sales_contact_id,
                sales_opportunity_id=sales_opportunity_id,
                sales_email_account_id=sales_email_account_id,
                reason=reason,
            )
            return preview_or_propose(ctx.env, payload, propose=propose)

        execute_command(ctx, "crm.email.send_template", "R3", _run, render_generic("CRM Email Template Governed Send"))

    @crm_group.command("campaigns")
    @pass_ctx
    def crm_campaigns_cmd(ctx: Any) -> None:
        """Campaign Manager: lista campanhas comerciais e métricas diárias (sales_campaigns) [R0]."""
        execute_command(ctx, "crm.campaigns", "R0", lambda: table_overview(ctx.backend, "sales_campaigns", ["id", "name", "status", "campaign_type", "source", "medium", "active"], limit=30, group_by_col="status"), render_generic("CRM Campaigns"))

    @crm_group.command("audiences")
    @pass_ctx
    def crm_audiences_cmd(ctx: Any) -> None:
        """Audience Engine: lista públicos segmentados em sales_audiences [R0]."""
        execute_command(ctx, "crm.audiences", "R0", lambda: table_overview(ctx.backend, "sales_audiences", ["id", "name", "kind", "active", "company_id"], limit=30), render_generic("CRM Audiences"))

    @crm_group.command("consent")
    @pass_ctx
    def crm_consent_cmd(ctx: Any) -> None:
        """Compliance LGPD comercial: opt-in/opt-out em sales_consents [R0]."""
        execute_command(ctx, "crm.consent", "R0", lambda: table_overview(ctx.backend, "sales_consents", ["id", "contact_id", "purpose", "lawful_basis", "granted", "granted_at", "revoked_at"], limit=30, group_by_col="purpose"), render_generic("CRM Consents (LGPD)"))

    @crm_group.command("whatsapp")
    @click.option("--limit", default=25, type=int)
    @pass_ctx
    def crm_whatsapp_cmd(ctx: Any, limit: int) -> None:
        """Omnichannel WhatsApp CRM: threads e mensagens em sales_whatsapp_threads/messages [R0]."""
        sql = f"""
        SELECT json_build_object(
          'threads_count', (SELECT COUNT(*) FROM sales_whatsapp_threads),
          'sales_messages_count', (SELECT COUNT(*) FROM sales_whatsapp_messages),
          'legacy_whatsapp_messages', (SELECT COUNT(*) FROM whatsapp_messages),
          'items', COALESCE((SELECT json_agg(row_to_json(t)) FROM (SELECT id, company_id, provider, status, last_intent, last_message_at FROM sales_whatsapp_threads ORDER BY last_message_at DESC NULLS LAST LIMIT {int(limit)}) t), '[]'::json)
        );
        """
        execute_command(ctx, "crm.whatsapp", "R0", lambda: query_obj(ctx.backend, sql), render_generic("CRM WhatsApp Omnichannel"))

    # ── Dedicated Pillar 03: avalia waha (WAHA WhatsApp Gateway) ──
    @cli.group("waha")
    def waha_group() -> None:
        """Gateway WhatsApp WAHA: saúde, sessões, chats, outbox, webhooks, onboarding e voice reviews [R0]."""

    @waha_group.command("doctor")
    @pass_ctx
    def waha_doctor_cmd(ctx: Any) -> None:
        """Diagnóstico do container ab0-waha e saúde de conectividade [R0]."""
        def run() -> Dict[str, Any]:
            cmd = "docker inspect ab0-waha --format '{{.State.Status}}|{{.State.Health.Status}}|{{.Config.Image}}' 2>/dev/null || echo 'not_found|unknown|unknown'"
            if ctx.env == "prod":
                p = subprocess.run(["ssh", "-o", "BatchMode=yes", "-o", "ConnectTimeout=8", DEFAULT_PROD_SSH_TARGET, cmd], capture_output=True, text=True, timeout=15, check=False)
            else:
                p = subprocess.run(["bash", "-lc", cmd], capture_output=True, text=True, timeout=10, check=False)
            parts = (p.stdout.strip() or "unknown|unknown|unknown").split("|")
            return {"env": ctx.env, "container": "ab0-waha", "state": parts[0], "health": parts[1] if len(parts) > 1 else "unknown", "image": parts[2] if len(parts) > 2 else "unknown"}

        execute_command(ctx, "waha.doctor", "R0", run, render_generic("WAHA Gateway Doctor"))

    @waha_group.command("sessions")
    @pass_ctx
    def waha_sessions_cmd(ctx: Any) -> None:
        """Lista sessões conversacionais ativas em company_onboarding_sessions e voice_review_sessions [R0]."""
        sql = """
        SELECT json_build_object(
          'onboarding_sessions', (SELECT COUNT(*) FROM company_onboarding_sessions),
          'voice_review_sessions', (SELECT COUNT(*) FROM voice_review_sessions),
          'whatsapp_threads', (SELECT COUNT(*) FROM sales_whatsapp_threads)
        );
        """
        execute_command(ctx, "waha.sessions", "R0", lambda: query_obj(ctx.backend, sql), render_generic("WAHA Sessions Summary"))

    @waha_group.command("messages")
    @click.option("--limit", default=25, type=int)
    @pass_ctx
    def waha_messages_cmd(ctx: Any, limit: int) -> None:
        """Lista mensagens recentes do gateway WhatsApp (whatsapp_messages + sales_whatsapp_messages) [R0]."""
        execute_command(ctx, "waha.messages", "R0", lambda: table_overview(ctx.backend, "whatsapp_messages", ["id", "company_id", "direction", "message_type", "status", "created_at"], limit=limit, group_by_col="status"), render_generic("WAHA Messages Log"))

    @waha_group.command("chats")
    @click.option("--limit", default=25, type=int)
    @pass_ctx
    def waha_chats_cmd(ctx: Any, limit: int) -> None:
        """Inbox WhatsApp: lista conversas por status e intenção [R0]."""
        execute_command(ctx, "waha.chats", "R0", lambda: table_overview(ctx.backend, "sales_whatsapp_threads", ["id", "company_id", "provider", "status", "last_intent", "last_message_at"], limit=limit, group_by_col="status"), render_generic("WAHA Chats Inbox"))

    @waha_group.command("outbox")
    @pass_ctx
    def waha_outbox_cmd(ctx: Any) -> None:
        """Audita fila de entrega WhatsApp e eventos de domínio pendentes [R0]."""
        sql = """
        SELECT json_build_object(
          'whatsapp_pending', (SELECT COUNT(*) FROM whatsapp_messages WHERE status IN ('pending', 'queued', 'failed')),
          'voice_messages_total', (SELECT COUNT(*) FROM voice_review_messages),
          'domain_events_total', (SELECT COUNT(*) FROM domain_events)
        );
        """
        execute_command(ctx, "waha.outbox", "R0", lambda: query_obj(ctx.backend, sql), render_generic("WAHA Outbox & Delivery Queue"))

    @waha_group.command("webhooks")
    @pass_ctx
    def waha_webhooks_cmd(ctx: Any) -> None:
        """Audita endpoints e entregas de webhooks comerciais/WAHA [R0]."""
        sql = """
        SELECT json_build_object(
          'sales_webhook_endpoints', (SELECT COUNT(*) FROM sales_webhook_endpoints),
          'sales_webhook_deliveries', (SELECT COUNT(*) FROM sales_webhook_deliveries),
          'company_webhooks', (SELECT COUNT(*) FROM company_webhooks)
        );
        """
        execute_command(ctx, "waha.webhooks", "R0", lambda: query_obj(ctx.backend, sql), render_generic("WAHA & Sales Webhooks Audit"))

    @waha_group.command("onboarding")
    @click.option("--limit", default=25, type=int)
    @pass_ctx
    def waha_onboarding_cmd(ctx: Any, limit: int) -> None:
        """Conversational Onboarding: audita abandono e etapas em company_onboarding_sessions [R0]."""
        execute_command(ctx, "waha.onboarding", "R0", lambda: table_overview(ctx.backend, "company_onboarding_sessions", ["id", "company_id", "provider", "state", "current_step", "created_at"], limit=limit, group_by_col="state"), render_generic("WAHA Conversational Onboarding"))

    @waha_group.command("reviews")
    @pass_ctx
    def waha_reviews_cmd(ctx: Any) -> None:
        """Voice Reviews via WAHA: resumo de sessões, transcrições e publicações [R0]."""
        execute_command(ctx, "waha.reviews", "R0", lambda: ctx.backend.ops_voice_reviews(), render_generic("WAHA Voice Reviews Engine"))

    @waha_group.command("analytics")
    @pass_ctx
    def waha_analytics_cmd(ctx: Any) -> None:
        """Métricas de conversão WhatsApp (cliques, mensagens recebidas vs enviadas) [R0]."""
        sql = """
        SELECT json_build_object(
          'daily_whatsapp_clicks_30d', COALESCE((SELECT SUM(whatsapp_clicks) FROM company_daily_stats WHERE day >= CURRENT_DATE - INTERVAL '30 days'), 0),
          'whatsapp_messages_total', (SELECT COUNT(*) FROM whatsapp_messages),
          'sales_whatsapp_threads', (SELECT COUNT(*) FROM sales_whatsapp_threads),
          'voice_invites_total', (SELECT COUNT(*) FROM voice_review_invites)
        );
        """
        execute_command(ctx, "waha.analytics", "R0", lambda: query_obj(ctx.backend, sql), render_generic("WAHA WhatsApp Analytics"))

    @waha_group.command("security")
    @pass_ctx
    def waha_security_cmd(ctx: Any) -> None:
        """Governança de mensagens: consentimentos de voz e compliance LGPD [R0]."""
        sql = """
        SELECT json_build_object(
          'voice_consents_total', (SELECT COUNT(*) FROM voice_review_consents),
          'sales_consents_total', (SELECT COUNT(*) FROM sales_consents),
          'revoked_consents', (SELECT COUNT(*) FROM sales_consents WHERE revoked_at IS NOT NULL)
        );
        """
        execute_command(ctx, "waha.security", "R0", lambda: query_obj(ctx.backend, sql), render_generic("WAHA Security & Consent Audit"))
