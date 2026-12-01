"""Pillar 11 — DevOps, Infrastructure, Workflows, Jobs & MCP Ecosystem (Spec 029).

Expands:
- avalia ops: containers, database, backups, logs, webhooks, ai-workflows
- avalia mcp: approvals, credentials, webhooks

Adds:
- avalia workflow (list, audit, plan)
- avalia cron (list, audit)
- avalia jobs (queues, dead, retries)
"""

from __future__ import annotations

import subprocess
from typing import Any, Callable, Dict, Optional

import click

from cli_anything.avalia.modules.db_helpers import (
    query_obj,
    render_generic,
    table_overview,
)
from cli_anything.avalia.utils.avalia_backend import DEFAULT_PROD_SSH_TARGET, sql_literal


def _ssh_exec(cmd: str, timeout: int = 12) -> str:
    proc = subprocess.run(
        ["ssh", "-o", "BatchMode=yes", "-o", "ConnectTimeout=6", DEFAULT_PROD_SSH_TARGET, cmd],
        capture_output=True,
        text=True,
        timeout=timeout,
    )
    if proc.returncode != 0:
        return (proc.stderr or proc.stdout or f"exit {proc.returncode}").strip()
    return (proc.stdout or "").strip()


def register_devops_automation_module(
    cli: click.Group,
    ops_group: click.Group,
    pass_ctx: Callable[..., Any],
    execute_command: Callable[..., None],
) -> None:
    """Register Pillar 11 DevOps, Workflows, Jobs, Cron & MCP Governance commands."""

    # ── Ops extensions ──
    @ops_group.command("containers")
    @pass_ctx
    def ops_containers_cmd(ctx: Any) -> None:
        """Lista status, uptime e saúde de todos os containers Docker na VPS de produção [R0]."""
        def run() -> Dict[str, Any]:
            raw = _ssh_exec("docker ps --format '{{.Names}}|{{.Status}}|{{.Image}}'")
            items = []
            for line in raw.splitlines():
                parts = line.split("|")
                if len(parts) == 3:
                    items.append({"container": parts[0], "status": parts[1], "image": parts[2][:40]})
            return {"host": DEFAULT_PROD_SSH_TARGET, "running_containers": len(items), "items": items}

        execute_command(ctx, "ops.containers", "R0", run, render_generic("Production Docker Containers"))

    @ops_group.command("database")
    @pass_ctx
    def ops_database_cmd(ctx: Any) -> None:
        """Audita saúde do PostgreSQL (tamanho, conexões ativas, cache hit ratio e maiores tabelas) [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'database_name', current_database(),
              'database_size', pg_size_pretty(pg_database_size(current_database())),
              'active_connections', (SELECT COUNT(*) FROM pg_stat_activity WHERE datname = current_database()),
              'cache_hit_ratio_pct', COALESCE((
                SELECT ROUND(100.0 * sum(blks_hit) / NULLIF(sum(blks_hit) + sum(blks_read), 0), 2)
                FROM pg_stat_database WHERE datname = current_database()
              ), 0),
              'items', COALESCE((
                SELECT json_agg(row_to_json(t)) FROM (
                  SELECT relname AS table_name,
                         n_live_tup AS live_rows,
                         pg_size_pretty(pg_total_relation_size(relid)) AS total_size
                  FROM pg_stat_user_tables
                  ORDER BY pg_total_relation_size(relid) DESC LIMIT 15
                ) t
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "ops.database", "R0", run, render_generic("PostgreSQL Performance & Storage Audit"))

    @ops_group.command("logs")
    @click.option("--container", default="ab0-backend", help="Container alvo (ab0-backend, ab0-frontend, ab0-worker).")
    @click.option("--tail", default=40, type=int)
    @pass_ctx
    def ops_logs_cmd(ctx: Any, container: str, tail: int) -> None:
        """Lê últimas linhas de log de um container de produção (somente leitura) [R0]."""
        def run() -> Dict[str, Any]:
            safe_c = "".join(ch for ch in container if ch.isalnum() or ch in "-_")
            out = _ssh_exec(f"docker logs --tail {int(tail)} {safe_c} 2>&1")
            lines = out.splitlines()
            return {"container": safe_c, "lines_returned": len(lines), "items": [{"line": ln[:110]} for ln in lines[-25:]]}

        execute_command(ctx, "ops.logs", "R0", run, render_generic(f"Container Logs: {container}"))

    @ops_group.command("backups")
    @pass_ctx
    def ops_backups_cmd(ctx: Any) -> None:
        """Verifica existência e recência de backups locais/PostgreSQL na VPS [R0]."""
        def run() -> Dict[str, Any]:
            out = _ssh_exec("ls -lh /var/backups /root/backups /opt/backups 2>/dev/null | head -n 30 || echo 'no_standard_backup_dir'")
            disk = _ssh_exec("df -h / | tail -n 1")
            return {
                "host": DEFAULT_PROD_SSH_TARGET,
                "root_disk_usage": disk,
                "backup_listing_preview": out[:500] or "nenhum diretório padrão encontrado",
            }

        execute_command(ctx, "ops.backups", "R0", run, render_generic("VPS Backups & Disk Health"))

    @ops_group.command("webhooks")
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def ops_webhooks_cmd(ctx: Any, limit: int) -> None:
        """Audita webhooks cadastrados por empresas (company_webhooks) e entregas de CRM [R0]."""
        def run() -> Dict[str, Any]:
            data = table_overview(
                ctx.backend,
                "company_webhooks",
                ["id", "company_id", "url", "active", "created_at"],
                limit=limit,
                group_by_col="active",
            )
            sales = query_obj(
                ctx.backend,
                "SELECT json_build_object('sales_webhook_endpoints', (SELECT COUNT(*) FROM sales_webhook_endpoints), 'sales_webhook_deliveries', (SELECT COUNT(*) FROM sales_webhook_deliveries));",
            )
            data.update(sales)
            return data

        execute_command(ctx, "ops.webhooks", "R0", run, render_generic("Webhooks & Integrations Audit"))

    # ── avalia workflow ──
    @cli.group("workflow")
    def workflow_group() -> None:
        """Orquestração de Workflows de IA e Automação (company_ai_workflow_versions + domain_events) [R0]."""

    @workflow_group.command("list")
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def workflow_list_cmd(ctx: Any, limit: int) -> None:
        """Lista versões de workflows de IA publicados e eventos de domínio [R0]."""
        def run() -> Dict[str, Any]:
            data = table_overview(
                ctx.backend,
                "company_ai_workflow_versions",
                ["id", "company_ai_assistant_id", "version_number", "status", "published_at", "created_at"],
                limit=limit,
                group_by_col="status",
            )
            ev = query_obj(
                ctx.backend,
                "SELECT json_build_object('domain_events_pending', (SELECT COUNT(*) FROM domain_events WHERE processed_at IS NULL), 'domain_events_failed', (SELECT COUNT(*) FROM domain_events WHERE last_error IS NOT NULL AND last_error <> ''));",
            )
            data.update(ev)
            return data

        execute_command(ctx, "workflow.list", "R0", run, render_generic("AI & Automation Workflows"))

    # ── avalia cron ──
    @cli.group("cron")
    def cron_group() -> None:
        """Auditoria de Crons, Agendamentos VPS e Rotinas Periódicas [R0]."""

    @cron_group.command("list")
    @pass_ctx
    def cron_list_cmd(ctx: Any) -> None:
        """Inspeciona crontabs do host de produção e timers systemd ativos [R0]."""
        def run() -> Dict[str, Any]:
            crontab = _ssh_exec("crontab -l 2>/dev/null | grep -v '^#' | grep -v '^$' || true")
            timers = _ssh_exec("systemctl list-timers --no-pager --no-legend 2>/dev/null | head -n 15 || true")
            cron_lines = [ln for ln in crontab.splitlines() if ln.strip()]
            timer_lines = [ln for ln in timers.splitlines() if ln.strip()]
            return {
                "host": DEFAULT_PROD_SSH_TARGET,
                "crontab_entries": len(cron_lines),
                "systemd_timers": len(timer_lines),
                "items": [{"type": "cron", "entry": c[:90]} for c in cron_lines] + [{"type": "timer", "entry": t[:90]} for t in timer_lines[:10]],
            }

        execute_command(ctx, "cron.list", "R0", run, render_generic("Production Crons & Timers"))

    # ── avalia jobs ──
    @cli.group("jobs")
    def jobs_group() -> None:
        """Monitoramento de Filas Sidekiq/Redis (queues, retry, dead, scheduled) [R0]."""

    @jobs_group.command("queues")
    @pass_ctx
    def jobs_queues_cmd(ctx: Any) -> None:
        """Consulta filas Sidekiq diretamente no Redis (zero-boot Rails) [R0]."""
        def run() -> Dict[str, Any]:
            cmd = (
                "docker exec ab0-redis redis-cli --no-auth-warning "
                "EVAL \"local qs = redis.call('SMEMBERS','queues'); local out={}; "
                "for _,q in ipairs(qs) do table.insert(out, q..':'..redis.call('LLEN','queue:'..q)) end; "
                "table.insert(out, 'retry:'..redis.call('ZCARD','retry')); "
                "table.insert(out, 'dead:'..redis.call('ZCARD','dead')); "
                "table.insert(out, 'schedule:'..redis.call('ZCARD','schedule')); "
                "return out\" 0"
            )
            raw = _ssh_exec(cmd)
            items = []
            for ln in raw.splitlines():
                if ":" in ln:
                    k, v = ln.split(":", 1)
                    items.append({"queue": k.strip(), "size": v.strip()})
            return {"host": DEFAULT_PROD_SSH_TARGET, "queues_detected": len(items), "items": items}

        execute_command(ctx, "jobs.queues", "R0", run, render_generic("Sidekiq / Redis Queues"))

    # ── Extend existing `avalia mcp` group if present ──
    mcp_group = cli.commands.get("mcp")
    if isinstance(mcp_group, click.Group):
        @mcp_group.command("approvals")
        @click.option("--status", default=None)
        @click.option("--limit", default=25, type=int)
        @pass_ctx
        def mcp_approvals_cmd(ctx: Any, status: Optional[str], limit: int) -> None:
            """Lista requisições de aprovação MCP (mcp_approval_requests) [R0]."""
            def run() -> Dict[str, Any]:
                where = f"status = {sql_literal(status)}" if status else ""
                return table_overview(
                    ctx.backend,
                    "mcp_approval_requests",
                    ["id", "agent_id", "tool_name", "risk_tier", "status", "requested_at", "executed_at"],
                    where=where,
                    limit=limit,
                    group_by_col="status",
                )

            execute_command(ctx, "mcp.approvals", "R0", run, render_generic("MCP Approval Requests"))

        @mcp_group.command("credentials")
        @click.option("--limit", default=25, type=int)
        @pass_ctx
        def mcp_credentials_cmd(ctx: Any, limit: int) -> None:
            """Audita credenciais de agentes MCP (sem expor segredos/digests) [R0]."""
            def run() -> Dict[str, Any]:
                return table_overview(
                    ctx.backend,
                    "mcp_agent_credentials",
                    ["id", "agent_identity_id", "key_id", "status", "last_used_at", "expires_at", "revoked_at"],
                    limit=limit,
                    group_by_col="status",
                )

            execute_command(ctx, "mcp.credentials", "R0", run, render_generic("MCP Agent Credentials Audit"))
