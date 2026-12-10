#!/usr/bin/env python3
"""Avalia Solar Agent-Native CLI (cli-anything-avalia / avalia).

Follows the HKUDS/CLI-Anything 7-Phase methodology:
- Subcommand CLI + stateful interactive REPL (ReplSkin) when invoked with no subcommand
- Dual output mode: human-readable tables/status by default, strict JSON with --json
- Risk-tier governance (R0..R3) with mandatory --reason and --dry-run (Plan/Apply)
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import time
from pathlib import Path
from typing import Any, Callable, Dict, Optional, Tuple

import click

from cli_anything.avalia import __version__
from cli_anything.avalia.ui.components import ascli_execution_summary
from cli_anything.avalia.ui.menus import render_command_tree, render_group_menu, render_welcome
from cli_anything.avalia.ui.registry import build_tree, stats as registry_stats
from cli_anything.avalia.ui.smart_shell import run_smart_shell
from cli_anything.avalia.ui.theme import get_console
from cli_anything.avalia.utils.avalia_backend import (
    AvaliaBackend,
    AvaliaBackendError,
    AvaliaValidationError,
    build_envelope,
)
from cli_anything.avalia.utils.repl_skin import ReplSkin


REPL_COMMANDS_HELP: Dict[str, str] = {
    "founder briefing": "Resumo matinal do Founder (filas pendentes, empresas e planos) [R0]",
    "system doctor": "Diagnóstico de saúde do PostgreSQL, conexões e API HTTP [R0]",
    "system sync-all-counters": "Sincroniza todos os counter caches (categorias e empresas) [R2]",
    "billing drift-audit": "Audita integridade dos Stripe Price IDs e planos públicos [R0]",
    "billing plans-list": "Lista catálogo de planos e contagem de empresas [R0]",
    "billing grant-plan": "Atribui plano a uma empresa com Plan/Apply (--dry-run) [R3]",
    "billing backfill-free-plan": "Preenche Plano Free (ID 1) em empresas com plan_id NULL [R2]",
    "billing check-entitlements <id>": "Inspeciona feature flags, limites e travas do plano da empresa [R0]",
    "company health <id>": "Calcula Profile Health Score (0-100) e Next Best Actions [R0]",
    "company claims-list": "Lista solicitações de reivindicação de empresa [R0]",
    "company approve-claim <id>": "Aprova reivindicação de empresa com Plan/Apply [R2]",
    "reputation queue": "Lista avaliações pendentes de moderação [R0]",
    "reputation moderate <id>": "Aprova ou rejeita avaliação com Plan/Apply [R2]",
    "revenue upgrade-candidates": "Lista empresas Free mais quentes para upgrade comercial [R1]",
    "leads stuck": "Lista leads do marketplace aguardando atendimento [R0]",
    "curation audit": "Audita dados faltantes e duplicidades cadastrais [R1]",
    "curation pending-changes": "Lista alterações cadastrais pendentes (PendingChange) [R0]",
    "curation resolve-change <id>": "Aprova ou rejeita uma PendingChange com Plan/Apply [R2]",
    "curation clean-stale-changes": "Limpa PendingChanges duplicadas antigas mantendo a mais recente [R2]",
    "curation deactivate-duplicate <id>": "Desativa empresa duplicada mantendo a principal [R2]",
    "curation merge-duplicates": "Funde duplicata transferindo reviews, leads, categorias e projetos [R3]",
    "category list": "Lista categorias e detecta drift em companies_count [R0]",
    "category sync-counters": "Sincroniza companies_count das categorias defasadas [R2]",
    "category uncategorized-companies": "Lista empresas ativas sem nenhuma categoria [R0]",
    "category assign": "Vincula empresa a uma categoria com Plan/Apply [R2]",
    "category auto-classify": "Classifica em lote empresas ativas sem categoria [R2]",
    "storefront pending-assets": "Lista projetos e materiais ricos pendentes de aprovação [R0]",
    "storefront approve-asset": "Aprova ou rejeita projeto ou material rico da vitrine [R2]",
    "seo audit-metadata": "Audita seo_title, meta_description e slugs faltantes [R0]",
    "seo autofill-metadata": "Gera e preenche seo_title e meta_description em lote [R2]",
    "aeo validate-storefront": "Valida prontidão de vitrines para descoberta por IA [R0]",
    "help": "Exibe esta ajuda interativa",
    "exit / quit": "Encerra o REPL interativo",
}


class CliContext:
    """Shared context passed across Click command groups."""

    def __init__(self, env: str = "local", as_json: bool = False) -> None:
        self.env = env
        self.as_json = as_json
        self.backend = AvaliaBackend(env=env)


pass_ctx = click.make_pass_decorator(CliContext)


def _suggested_recovery(command_name: str, error_msg: str) -> str:
    low = (error_msg or "").lower()
    if "--reason" in low or "motivo" in low:
        return f"avalia {command_name.replace('.', ' ')} --apply --reason \"<descreva o motivo operacional>\""
    if "ssh" in low or "psql" in low or "docker" in low:
        return "avalia system doctor"
    top = command_name.split(".")[0] if "." in command_name else command_name
    return f"avalia {top} --help"


def execute_command(
    ctx: CliContext,
    command_name: str,
    risk_tier: str,
    fn: Callable[[], Dict[str, Any]],
    human_renderer: Callable[[Dict[str, Any], ReplSkin], None],
    dry_run: bool = False,
) -> None:
    """Execute a backend operation, measure duration, and render JSON or human output."""
    t0 = time.monotonic()
    skin = ReplSkin("avalia", version=__version__)
    try:
        data = fn()
        successful = (bool(data.get('all_endpoints_healthy')) if command_name == 'seo.verify-live-urls'
                      else bool(data.get('ok')) if command_name == 'seo.metadata-inspect' else True)
        duration_ms = round((time.monotonic() - t0) * 1000)
        if ctx.as_json:
            envelope = build_envelope(
                command=command_name,
                env=ctx.env,
                risk_tier=risk_tier,
                data=data,
                dry_run=dry_run,
                ok=successful,
                duration_ms=duration_ms,
            )
            click.echo(json.dumps(envelope, ensure_ascii=False, indent=2))
        else:
            human_renderer(data, skin)
            get_console().print()
            get_console().print(
                ascli_execution_summary(
                    command=command_name,
                    duration_ms=duration_ms,
                    env=ctx.env,
                    risk_tier=risk_tier,
                    dry_run=dry_run,
                    ok=successful,
                )
            )
        if not successful:
            sys.exit(1)
    except AvaliaValidationError as exc:
        duration_ms = round((time.monotonic() - t0) * 1000)
        if ctx.as_json:
            envelope = build_envelope(
                command=command_name,
                env=ctx.env,
                risk_tier=risk_tier,
                data={"error": "validation_error", "message": str(exc)},
                dry_run=dry_run,
                ok=False,
                duration_ms=duration_ms,
            )
            click.echo(json.dumps(envelope, ensure_ascii=False, indent=2))
        else:
            get_console(stderr=True).print(
                ascli_execution_summary(
                    command=command_name,
                    duration_ms=duration_ms,
                    env=ctx.env,
                    risk_tier=risk_tier,
                    dry_run=dry_run,
                    ok=False,
                    error_message=str(exc),
                    suggestion=_suggested_recovery(command_name, str(exc)),
                )
            )
        sys.exit(2)
    except (AvaliaBackendError, Exception) as exc:
        duration_ms = round((time.monotonic() - t0) * 1000)
        if ctx.as_json:
            envelope = build_envelope(
                command=command_name,
                env=ctx.env,
                risk_tier=risk_tier,
                data={"error": "backend_error", "message": str(exc)},
                dry_run=dry_run,
                ok=False,
                duration_ms=duration_ms,
            )
            click.echo(json.dumps(envelope, ensure_ascii=False, indent=2))
        else:
            get_console(stderr=True).print(
                ascli_execution_summary(
                    command=command_name,
                    duration_ms=duration_ms,
                    env=ctx.env,
                    risk_tier=risk_tier,
                    dry_run=dry_run,
                    ok=False,
                    error_message=str(exc),
                    suggestion=_suggested_recovery(command_name, str(exc)),
                )
            )
        sys.exit(1)


@click.group(invoke_without_command=True)
@click.option(
    "--env",
    type=click.Choice(["local", "prod"]),
    default="local",
    show_default=True,
    help="Ambiente alvo de execução (local Docker ou prod via SSH).",
)
@click.option(
    "--json",
    "as_json",
    is_flag=True,
    default=False,
    help="Emite saída determinística em JSON estruturado para consumo por agentes de IA.",
)
@click.option(
    "--no-color",
    "no_color",
    is_flag=True,
    default=False,
    help="Desativa cores ANSI e usa bordas ASCII simples (compatível com NO_COLOR).",
)
@click.option(
    "--theme",
    type=click.Choice(["dark", "light", "mono"], case_sensitive=False),
    default=None,
    help="Tema visual da CLI (dark, light ou mono).",
)
@click.version_option(version=__version__, prog_name="cli-anything-avalia")
@click.pass_context
def cli(
    click_ctx: click.Context,
    env: str,
    as_json: bool,
    no_color: bool,
    theme: Optional[str],
) -> None:
    """Avalia Solar 2026 — Agent-Native Enterprise & Growth Operating System CLI."""
    if no_color:
        os.environ["AVALIA_NO_COLOR"] = "1"
    else:
        os.environ.pop("AVALIA_NO_COLOR", None)
    if theme:
        os.environ["AVALIA_THEME"] = theme.lower()

    click_ctx.obj = CliContext(env=env, as_json=as_json)
    if click_ctx.invoked_subcommand is None:
        if as_json:
            st = registry_stats(build_tree(cli))
            payload = build_envelope(
                command="avalia.welcome",
                env=env,
                risk_tier="R0",
                data={
                    "version": __version__,
                    "commands": st.commands,
                    "unique_commands": st.unique,
                    "groups": st.groups,
                    "subgroups": st.subgroups,
                    "risk_breakdown": st.risk,
                },
                dry_run=False,
                ok=True,
                duration_ms=0,
            )
            click.echo(json.dumps(payload, ensure_ascii=False, indent=2))
        else:
            render_welcome(cli, version=__version__, env=env)


@cli.command("shell")
@pass_ctx
def shell_cmd(ctx: CliContext) -> None:
    """Inicia o Avalia Solar Smart Shell com autocomplete em tempo real [R0]."""
    run_smart_shell(cli, version=__version__, initial_env=ctx.env)


@cli.command("repl")
@pass_ctx
def repl(ctx: CliContext) -> None:
    """Alias do Avalia Solar Smart Shell com autocomplete ao vivo [R0]."""
    run_smart_shell(cli, version=__version__, initial_env=ctx.env)


@cli.command("menu")
@click.argument("path", nargs=-1)
@pass_ctx
def menu_cmd(ctx: CliContext, path: Tuple[str, ...]) -> None:
    """Exibe a Welcome Screen ou o menu contextual de qualquer domínio/subdomínio [R0]."""
    if not path:
        render_welcome(cli, version=__version__, env=ctx.env)
        return
    if not render_group_menu(cli, path=path, env=ctx.env):
        get_console(stderr=True).print(f"[as.error]Domínio não encontrado: {' '.join(path)}[/as.error]")
        sys.exit(2)


@cli.command("tree")
@click.argument("domain", required=False, default=None)
@click.option("--depth", default=3, type=int, show_default=True, help="Profundidade máxima da árvore.")
def tree_cmd(domain: Optional[str], depth: int) -> None:
    """Exibe a árvore hierárquica de grupos e comandos registrados [R0]."""
    render_command_tree(cli, domain=domain, max_depth=depth)


@cli.command("completion")
@click.argument("shell_type", type=click.Choice(["bash", "zsh", "fish"], case_sensitive=False))
@click.option("--install-hint", is_flag=True, default=False, help="Mostra apenas o comando de instalação no shell.")
def completion_cmd(shell_type: str, install_hint: bool) -> None:
    """Gera script nativo de autocomplete do Click para Bash, Zsh ou Fish [R0]."""
    sh = shell_type.lower()
    if install_hint:
        hints = {
            "bash": 'eval "$(_AVALIA_COMPLETE=bash_source avalia)"  # adicione ao ~/.bashrc',
            "zsh": 'eval "$(_AVALIA_COMPLETE=zsh_source avalia)"    # adicione ao ~/.zshrc',
            "fish": "_AVALIA_COMPLETE=fish_source avalia | source   # adicione ao ~/.config/fish/completions/avalia.fish",
        }
        click.echo(hints[sh])
        return
    env_map = os.environ.copy()
    env_map["_AVALIA_COMPLETE"] = f"{sh}_source"
    proc = subprocess.run(
        [sys.executable, "-m", "cli_anything.avalia"],
        env=env_map,
        capture_output=True,
        text=True,
        check=False,
    )
    if proc.returncode != 0 or not proc.stdout.strip():
        click.echo(f"# Adicione ao seu perfil de shell ({sh}):\neval \"$(_AVALIA_COMPLETE={sh}_source avalia)\"")
        return
    click.echo(proc.stdout)


# =============================================================================
# 1. FOUNDER GROUP
# =============================================================================
@cli.group("founder")
def founder_group() -> None:
    """Ritual diário do Founder e visão executiva 360 [R0]."""


@founder_group.command("briefing")
@pass_ctx
def founder_briefing_cmd(ctx: CliContext) -> None:
    """Resumo executivo matinal de filas pendentes, empresas e planos [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Founder Daily Briefing ({ctx.env.upper()})")
        q = data.get("queues", {})
        c = data.get("companies", {})
        skin.table(
            ["Fila Operacional", "Pendentes"],
            [
                ["Reivindicações de Empresa (Claims)", str(q.get("pending_claims", 0))],
                ["Avaliações Aguardando Moderação", str(q.get("pending_reviews", 0))],
                ["Alterações Cadastrais (PendingChanges)", str(q.get("pending_changes", 0))],
                ["Leads (Últimas 24h / Total)", f"{q.get('leads_last_24h', 0)} / {q.get('leads_total', 0)}"],
            ],
        )
        skin.status("Empresas (Ativas / Total)", f"{c.get('active', 0)} / {c.get('total', 0)}")
        skin.status("Empresas Verificadas / Pagantes", f"{c.get('verified', 0)} / {c.get('with_paid_plan', 0)}")
        skin.section("Próximas Ações Recomendadas")
        for item in data.get("recommended_founder_actions", []):
            skin.info(item)

    execute_command(ctx, "founder.briefing", "R0", ctx.backend.founder_briefing, render)


# =============================================================================
# 2. SYSTEM GROUP
# =============================================================================
@cli.group("system")
def system_group() -> None:
    """Diagnóstico de saúde da infraestrutura, banco e sincronização global [R0/R2]."""


@system_group.command("doctor")
@pass_ctx
def system_doctor_cmd(ctx: CliContext) -> None:
    """Verifica conectividade e latência do PostgreSQL e API HTTP [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"System Doctor ({ctx.env.upper()})")
        db = data.get("database", {})
        api = data.get("http_api", {})
        skin.success(f"Status Geral: {data.get('status', 'unknown').upper()}")
        skin.status("Banco de Dados", f"{db.get('database_name')} ({db.get('query_latency_ms')} ms)")
        skin.status("Conexões Ativas PG", str(db.get("active_connections", 0)))
        skin.status("API HTTP", f"{api.get('url')} (reachable={api.get('reachable')})")

    execute_command(ctx, "system.doctor", "R0", ctx.backend.system_doctor, render)


@system_group.command("sync-all-counters")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def system_sync_all_counters_cmd(ctx: CliContext, reason: str, dry_run: bool) -> None:
    """Audita e recalcula todos os counter caches (categorias, reviews e leads) [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Sync All Counter Caches ({'DRY-RUN' if dry_run else 'APLICADO'})")
        dc = data.get("drifted_counts", {})
        skin.status("Categorias Defasadas", str(dc.get("categories_drifted", 0)))
        skin.status("Empresas (reviews_count) Defasadas", str(dc.get("companies_reviews_drifted", 0)))
        skin.status("Empresas (leads_count) Defasadas", str(dc.get("companies_leads_drifted", 0)))
        skin.status("Total de Registros Defasados", str(data.get("total_drifted_records", 0)))

    execute_command(
        ctx,
        "system.sync-all-counters",
        "R2",
        lambda: ctx.backend.system_sync_all_counters(reason=reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


# =============================================================================
# 3. BILLING GROUP
# =============================================================================
@cli.group("billing")
def billing_group() -> None:
    """Auditoria de planos, reconciliação Stripe, backfill e entitlements [R0/R2/R3]."""


@billing_group.command("drift-audit")
@pass_ctx
def billing_drift_audit_cmd(ctx: CliContext) -> None:
    """Audita unicidade dos Stripe Price IDs, planos públicos e cortesias Pro [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Billing & Stripe Drift Audit ({ctx.env.upper()})")
        if data.get("status") == "healthy":
            skin.success("Nenhum drift comercial detectado nos planos públicos.")
        else:
            skin.warning(f"Foram detectadas {data.get('issues_count', 0)} divergência(s)!")
            for issue in data.get("issues", []):
                skin.error(f"[{issue['code']}] {issue['message']}")

        rows = [
            [
                str(p["id"]),
                str(p["name"]),
                f"R$ {p['price']:.2f}",
                "SIM" if p["is_public"] else "NÃO",
                str(p.get("stripe_price_id_monthly") or "-"),
                str(p.get("stripe_price_id_yearly") or "-"),
            ]
            for p in data.get("plans", [])
        ]
        skin.table(["ID", "Plano", "Preço Ref", "Público", "Stripe 6m", "Stripe 12m"], rows)

    execute_command(ctx, "billing.drift-audit", "R0", ctx.backend.billing_drift_audit, render)


@billing_group.command("plans-list")
@click.option("--public-only", is_flag=True, default=False, help="Filtra apenas planos exibidos no /pricing.")
@pass_ctx
def billing_plans_list_cmd(ctx: CliContext, public_only: bool) -> None:
    """Lista os planos cadastrados e quantidade de empresas vinculadas [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        rows = [
            [
                str(p["id"]),
                str(p["name"]),
                f"R$ {p['price']:.2f}",
                "SIM" if p["is_public"] else "NÃO",
                str(p.get("companies_count", 0)),
            ]
            for p in data.get("plans", [])
        ]
        skin.table(["ID", "Plano", "Preço", "Público", "Empresas"], rows)

    execute_command(
        ctx,
        "billing.plans-list",
        "R0",
        lambda: ctx.backend.billing_plans_list(public_only=public_only),
        render,
    )


@billing_group.command("grant-plan")
@click.option("--company", "company_id", type=int, required=True, help="ID da empresa.")
@click.option("--plan", "plan_id", type=int, required=True, help="ID do plano (ex: 1=Free, 2=Essential, 3=Pro).")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para trilha de auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply) a alteração.")
@pass_ctx
def billing_grant_plan_cmd(ctx: CliContext, company_id: int, plan_id: int, reason: str, dry_run: bool) -> None:
    """Atribui plano a uma empresa com governança Plan/Apply [R3]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        mode = "DRY-RUN (Simulação)" if dry_run else "APLICADO"
        skin.section(f"Grant Plan [{mode}]")
        skin.status("Empresa", f"{data['company_name']} (ID {data['company_id']})")
        skin.status("Antes", json.dumps(data["before"], ensure_ascii=False))
        skin.status("Depois", json.dumps(data["after"], ensure_ascii=False))
        skin.status("Motivo", data["reason"])

    execute_command(
        ctx,
        "billing.grant-plan",
        "R3",
        lambda: ctx.backend.billing_grant_plan(company_id, plan_id, reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@billing_group.command("backfill-free-plan")
@click.option("--batch-size", type=int, default=200, show_default=True, help="Tamanho do lote de empresas a atualizar.")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def billing_backfill_free_plan_cmd(ctx: CliContext, batch_size: int, reason: str, dry_run: bool) -> None:
    """Faz o backfill de empresas com plan_id NULL para o Plano Free (ID 1) em lote [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Backfill Free Plan ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Plano Free Alvo", f"{data['free_plan_name']} (ID {data['free_plan_id']})")
        skin.status("Total sem Plano no Banco", str(data["total_null_plan_companies"]))
        skin.status("Empresas neste Lote", str(data["companies_to_update_in_batch"]))

    execute_command(
        ctx,
        "billing.backfill-free-plan",
        "R2",
        lambda: ctx.backend.billing_backfill_free_plan(reason=reason, batch_size=batch_size, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@billing_group.command("check-entitlements")
@click.argument("company_id", type=int)
@pass_ctx
def billing_check_entitlements_cmd(ctx: CliContext, company_id: int) -> None:
    """Inspeciona feature flags do plano vs flags reais da empresa (Promessa vs Entrega) [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Entitlements: {data['company_name']} (ID {data['company_id']})")
        skin.status("Plano Atual", f"{data['plan_name']} (ID {data.get('plan_id') or '-'}) - R$ {data['plan_price']:.2f}")
        skin.status("Flags na Empresa", json.dumps(data["company_flags"], ensure_ascii=False))
        skin.status("Uso Real", json.dumps(data["usage_counts"], ensure_ascii=False))
        skin.status("Features Ativas no Plano", str(len(data.get("enabled_plan_features", []))))
        for w in data.get("entitlement_warnings", []):
            skin.warning(w)

    execute_command(
        ctx,
        "billing.check-entitlements",
        "R0",
        lambda: ctx.backend.billing_check_entitlements(company_id),
        render,
    )


# =============================================================================
# 4. COMPANY GROUP
# =============================================================================
@cli.group("company")
def company_group() -> None:
    """Onboarding, Profile Health Score e aprovação de reivindicações [R0/R2]."""


@company_group.command("health")
@click.argument("company_id", type=int)
@click.option("--with-actions/--no-actions", default=True, show_default=True, help="Inclui recomendações NextBestAction.")
@pass_ctx
def company_health_cmd(ctx: CliContext, company_id: int, with_actions: bool) -> None:
    """Calcula o Profile Health Score (0-100) nas 5 dimensões e Next Best Actions [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Company Health: {data['name']} (ID {data['company_id']})")
        skin.status("Localização", f"{data.get('city') or '-'} / {data.get('state') or '-'}")
        skin.status("Plano / Verificada", f"{data['plan_name']} / verified={data['verified']}")
        skin.status("Health Score Geral", f"{data['score']} / 100")
        dims = data.get("dimensions", {})
        skin.table(
            ["Dimensão", "Score (0-100)"],
            [[k.capitalize(), str(v)] for k, v in dims.items()],
        )
        if data.get("next_best_actions"):
            skin.section("Next Best Actions (Priorizadas)")
            for act in data["next_best_actions"]:
                skin.info(f"[P{act['priority']} - {act['severity'].upper()}] {act['title']}")

    execute_command(
        ctx,
        "company.health",
        "R0",
        lambda: ctx.backend.company_health(company_id, with_actions=with_actions),
        render,
    )


@company_group.command("claims-list")
@click.option("--status", default="pending", show_default=True, help="Filtro de status (pending, approved, rejected).")
@pass_ctx
def company_claims_list_cmd(ctx: CliContext, status: str) -> None:
    """Lista solicitações de reivindicação de perfil de empresa [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        rows = [
            [
                str(item["id"]),
                str(item.get("company_id") or "-"),
                str(item.get("company_name") or "-"),
                str(item.get("user_email") or "-"),
                str(item.get("status") or "-"),
            ]
            for item in data.get("claims", [])
        ]
        skin.table(["Claim ID", "Company ID", "Empresa", "Usuário", "Status"], rows)

    execute_command(
        ctx,
        "company.claims-list",
        "R0",
        lambda: ctx.backend.company_claims_list(status=status),
        render,
    )


@company_group.command("approve-claim")
@click.argument("claim_id", type=int)
@click.option("--reason", type=str, required=True, help="Motivo de auditoria da aprovação.")
@click.option("--verify-badge", is_flag=True, default=False, help="Ativa também o selo verified na empresa.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def company_approve_claim_cmd(ctx: CliContext, claim_id: int, reason: str, verify_badge: bool, dry_run: bool) -> None:
    """Aprova reivindicação de titularidade de empresa com Plan/Apply [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Approve Claim ID {claim_id} ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Empresa", f"{data.get('company_name')} (ID {data.get('company_id')})")
        skin.status("Solicitante", str(data.get("user_email")))
        skin.status("Antes", json.dumps(data["before"], ensure_ascii=False))
        skin.status("Depois", json.dumps(data["after"], ensure_ascii=False))

    execute_command(
        ctx,
        "company.approve-claim",
        "R2",
        lambda: ctx.backend.company_approve_claim(claim_id, reason, verify_badge=verify_badge, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


# =============================================================================
# 5. REPUTATION GROUP
# =============================================================================
@cli.group("reputation")
def reputation_group() -> None:
    """Fila e moderação assistida de avaliações (Reviews) [R0/R2]."""


@reputation_group.command("queue")
@click.option("--limit", type=int, default=20, show_default=True, help="Limite de avaliações listadas.")
@pass_ctx
def reputation_queue_cmd(ctx: CliContext, limit: int) -> None:
    """Lista avaliações pendentes de moderação [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        rows = [
            [
                str(r["id"]),
                str(r.get("company_name") or r.get("company_id")),
                f"{r.get('rating', 0):.1f}",
                str(r.get("comment_excerpt") or "")[:60],
            ]
            for r in data.get("reviews", [])
        ]
        skin.table(["Review ID", "Empresa", "Nota", "Trecho"], rows)

    execute_command(
        ctx,
        "reputation.queue",
        "R0",
        lambda: ctx.backend.reputation_queue(limit=limit),
        render,
    )


@reputation_group.command("moderate")
@click.argument("review_id", type=int)
@click.option("--action", type=click.Choice(["approve", "reject"]), required=True, help="Ação de moderação.")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def reputation_moderate_cmd(ctx: CliContext, review_id: int, action: str, reason: str, dry_run: bool) -> None:
    """Aprova ou rejeita uma avaliação com Plan/Apply [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Moderação de Review ID {review_id} ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Empresa", str(data.get("company_name")))
        skin.status("Antes -> Depois", f"{data['before']['status']} -> {data['after']['status']}")
        skin.status("Motivo", data["reason"])

    execute_command(
        ctx,
        "reputation.moderate",
        "R2",
        lambda: ctx.backend.reputation_moderate(review_id, action, reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


# =============================================================================
# 6. REVENUE GROUP
# =============================================================================
@cli.group("revenue")
def revenue_group() -> None:
    """Inteligência comercial e candidatos de upgrade Free -> Pago [R1]."""


@revenue_group.command("upgrade-candidates")
@click.option("--limit", type=int, default=10, show_default=True, help="Quantidade de empresas retornadas.")
@click.option("--state", type=str, default=None, help="Filtro opcional por UF (ex: SC, SP, MG).")
@pass_ctx
def revenue_upgrade_candidates_cmd(ctx: CliContext, limit: int, state: Optional[str]) -> None:
    """Lista empresas Free com maior atividade, reviews e sinais de intenção [R1]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        rows = [
            [
                str(c["id"]),
                str(c["name"])[:32],
                f"{c.get('city') or '-'}/{c.get('state') or '-'}",
                str(c.get("reviews_count", 0)),
                str(c.get("profile_views", 0)),
                str(c.get("commercial_heat_score", 0)),
            ]
            for c in data.get("candidates", [])
        ]
        skin.table(["ID", "Empresa", "Cidade/UF", "Reviews", "Views", "Heat Score"], rows)

    execute_command(
        ctx,
        "revenue.upgrade-candidates",
        "R1",
        lambda: ctx.backend.revenue_upgrade_candidates(limit=limit, state=state),
        render,
    )


# =============================================================================
# 7. LEADS GROUP
# =============================================================================
@cli.group("leads")
def leads_group() -> None:
    """Monitoramento de leads do marketplace [R0]."""


@leads_group.command("stuck")
@click.option("--older-than", "older_than_hours", type=int, default=2, show_default=True, help="Horas sem conclusão.")
@click.option("--limit", type=int, default=20, show_default=True)
@pass_ctx
def leads_stuck_cmd(ctx: CliContext, older_than_hours: int, limit: int) -> None:
    """Lista leads pendentes aguardando atendimento além da janela [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        rows = [
            [
                str(l["id"]),
                str(l.get("name") or "-"),
                f"{l.get('city') or '-'}/{l.get('state') or '-'}",
                str(l.get("target_company_name") or "Pool Regional"),
                str(l.get("wizard_status") or "pending"),
            ]
            for l in data.get("leads", [])
        ]
        skin.table(["Lead ID", "Cliente", "Cidade/UF", "Empresa Alvo", "Status"], rows)

    execute_command(
        ctx,
        "leads.stuck",
        "R0",
        lambda: ctx.backend.leads_stuck(older_than_hours=older_than_hours, limit=limit),
        render,
    )


# =============================================================================
# 8. CURATION GROUP
# =============================================================================
@cli.group("curation")
def curation_group() -> None:
    """Curadoria JEV 2.0, higiene cadastral, deduplicação e fusão segura [R0/R1/R2/R3]."""


@curation_group.command("audit")
@click.option("--state", type=str, default=None, help="Filtra por UF (ex: SC, SP, MG).")
@click.option("--detect-duplicates/--no-duplicates", default=True, show_default=True)
@pass_ctx
def curation_audit_cmd(ctx: CliContext, state: Optional[str], detect_duplicates: bool) -> None:
    """Audita completude da base de empresas e detecta nomes duplicados [R1]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        s = data.get("summary", {})
        skin.section(f"Curation Quality Audit ({state or 'BRASIL'})")
        skin.status("Total de Empresas", str(s.get("total_companies", 0)))
        skin.status("Sem Telefone/WhatsApp", str(s.get("missing_phone_or_whatsapp", 0)))
        skin.status("Sem Descrição", str(s.get("missing_description", 0)))
        skin.status("Sem CNPJ", str(s.get("missing_cnpj", 0)))
        dups = data.get("duplicate_names", [])
        skin.status("Grupos de Nomes Duplicados", str(len(dups)))

    execute_command(
        ctx,
        "curation.audit",
        "R1",
        lambda: ctx.backend.curation_audit(state=state, detect_duplicates=detect_duplicates),
        render,
    )


@curation_group.command("pending-changes")
@click.option("--status", default="pending", show_default=True, help="Status (pending, approved, rejected).")
@click.option("--limit", type=int, default=30, show_default=True)
@pass_ctx
def curation_pending_changes_cmd(ctx: CliContext, status: str, limit: int) -> None:
    """Lista alterações cadastrais pendentes de aprovação (PendingChange) [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        rows = [
            [
                str(pc["id"]),
                str(pc.get("company_id") or "-"),
                str(pc.get("company_name") or "-")[:28],
                str(pc.get("change_type") or "-"),
                str(pc.get("status") or "-"),
            ]
            for pc in data.get("pending_changes", [])
        ]
        skin.table(["Change ID", "Company ID", "Empresa", "Tipo de Alteração", "Status"], rows)

    execute_command(
        ctx,
        "curation.pending-changes",
        "R0",
        lambda: ctx.backend.curation_pending_changes(status=status, limit=limit),
        render,
    )


@curation_group.command("resolve-change")
@click.argument("change_id", type=int)
@click.option("--action", type=click.Choice(["approve", "reject"]), required=True, help="Aprovar ou rejeitar alteração.")
@click.option("--reason", type=str, required=True, help="Justificativa obrigatória para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def curation_resolve_change_cmd(ctx: CliContext, change_id: int, action: str, reason: str, dry_run: bool) -> None:
    """Aprova ou rejeita uma PendingChange cadastral com Plan/Apply [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Resolve PendingChange ID {change_id} ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Empresa", f"{data.get('company_name')} (ID {data.get('company_id')})")
        skin.status("Tipo", str(data.get("change_type")))
        skin.status("Antes -> Depois", f"{data['before']['status']} -> {data['after']['status']}")
        skin.status("Motivo", data["reason"])

    execute_command(
        ctx,
        "curation.resolve-change",
        "R2",
        lambda: ctx.backend.curation_resolve_change(change_id, action, reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@curation_group.command("clean-stale-changes")
@click.option("--company", "company_id", type=int, default=None, help="Filtra opcionalmente por empresa.")
@click.option("--reason", type=str, required=True, help="Justificativa obrigatória para limpeza.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def curation_clean_stale_changes_cmd(ctx: CliContext, company_id: Optional[int], reason: str, dry_run: bool) -> None:
    """Rejeita em lote PendingChanges duplicadas idênticas mantendo a mais recente [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Clean Stale PendingChanges ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Duplicatas Obsoletas Encontradas", str(data.get("stale_duplicates_count", 0)))
        skin.status("IDs a Rejeitar", str(data.get("stale_change_ids", [])))

    execute_command(
        ctx,
        "curation.clean-stale-changes",
        "R2",
        lambda: ctx.backend.curation_clean_stale_changes(reason=reason, company_id=company_id, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@curation_group.command("deactivate-duplicate")
@click.argument("duplicate_id", type=int)
@click.option("--keep", "keep_id", type=int, required=True, help="ID da empresa principal que será mantida ativa.")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para desativação da duplicata.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def curation_deactivate_duplicate_cmd(
    ctx: CliContext,
    duplicate_id: int,
    keep_id: int,
    reason: str,
    dry_run: bool,
) -> None:
    """Desativa um registro de empresa duplicado mantendo a empresa master ativa [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Deactivate Duplicate ID {duplicate_id} -> Keep Master ID {keep_id}")
        dup = data["duplicate_company"]
        mst = data["keep_master_company"]
        skin.status("Duplicata (Desativar)", f"ID {dup['id']} - {dup['name']} ({dup.get('city')}/{dup.get('state')})")
        skin.status("Master (Manter)", f"ID {mst['id']} - {mst['name']} ({mst.get('city')}/{mst.get('state')})")
        skin.status("Antes -> Depois", f"{data['before']['duplicate_status']} -> {data['after']['duplicate_status']}")

    execute_command(
        ctx,
        "curation.deactivate-duplicate",
        "R2",
        lambda: ctx.backend.curation_deactivate_duplicate(duplicate_id, keep_id, reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@curation_group.command("merge-duplicates")
@click.option("--keep", "keep_id", type=int, required=True, help="ID da empresa principal (master) que receberá os vínculos.")
@click.option("--merge", "merge_id", type=int, required=True, help="ID da empresa duplicada que será absorvida e inativada.")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria da fusão.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def curation_merge_duplicates_cmd(ctx: CliContext, keep_id: int, merge_id: int, reason: str, dry_run: bool) -> None:
    """Funde empresa duplicada transferindo reviews, leads, categorias e projetos [R3]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Merge Duplicate ID {merge_id} -> Master ID {keep_id} ({'DRY-RUN' if dry_run else 'APLICADO'})")
        mst = data["keep_master_company"]
        dup = data["merge_duplicate_company"]
        skin.status("Master (Manter)", f"ID {mst['id']} - {mst['name']}")
        skin.status("Duplicata (Absorver)", f"ID {dup['id']} - {dup['name']}")
        skin.status("Vínculos a Transferir", json.dumps(data["relations_to_transfer"], ensure_ascii=False))

    execute_command(
        ctx,
        "curation.merge-duplicates",
        "R3",
        lambda: ctx.backend.curation_merge_duplicates(keep_id=keep_id, merge_id=merge_id, reason=reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


# =============================================================================
# 8B. CATEGORY GROUP (TAXONOMIA & VÍNCULO DE EMPRESAS)
# =============================================================================
@cli.group("category")
def category_group() -> None:
    """Taxonomia de categorias, auditoria de vínculos e atribuição em lote [R0/R2]."""


@category_group.command("list")
@click.option("--empty-only", is_flag=True, default=False, help="Filtra apenas categorias com 0 empresas vinculadas.")
@pass_ctx
def category_list_cmd(ctx: CliContext, empty_only: bool) -> None:
    """Lista todas as categorias, contagem real vs cacheada de empresas e SEO [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Catálogo de Categorias (Total: {data['count']} | Drift de Cache: {data['counter_cache_drift_count']})")
        rows = [
            [
                str(c["id"]),
                str(c.get("parent_id") or "-"),
                str(c["name"])[:30],
                str(c.get("seo_url") or "-")[:26],
                f"{c.get('actual_companies_count', 0)} (cache={c.get('cached_companies_count', 0)})",
                str(c.get("status") or "-"),
            ]
            for c in data.get("categories", [])
        ]
        skin.table(["ID", "Parent", "Nome", "Slug / SEO URL", "Empresas Reais", "Status"], rows)

    execute_command(
        ctx,
        "category.list",
        "R0",
        lambda: ctx.backend.category_list(empty_only=empty_only),
        render,
    )


@category_group.command("uncategorized-companies")
@click.option("--state", type=str, default=None, help="Filtra por UF (ex: SC, SP, MG).")
@click.option("--limit", type=int, default=30, show_default=True)
@pass_ctx
def category_uncategorized_companies_cmd(ctx: CliContext, state: Optional[str], limit: int) -> None:
    """Lista empresas ativas que não possuem nenhuma categoria vinculada [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Empresas Ativas Sem Categoria (Total: {data.get('total_uncategorized_active', 0)})")
        rows = [
            [
                str(c["id"]),
                str(c["name"])[:35],
                f"{c.get('city') or '-'}/{c.get('state') or '-'}",
                "SIM" if c.get("verified") else "NÃO",
            ]
            for c in data.get("companies", [])
        ]
        skin.table(["ID", "Empresa", "Cidade/UF", "Verificada"], rows)

    execute_command(
        ctx,
        "category.uncategorized-companies",
        "R0",
        lambda: ctx.backend.category_uncategorized_companies(state=state, limit=limit),
        render,
    )


@category_group.command("assign")
@click.option("--company", "company_id", type=int, required=True, help="ID da empresa.")
@click.option("--category", "category_id", type=int, required=True, help="ID da categoria.")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--set-primary/--no-primary", default=True, show_default=True, help="Define também como primary_category_id.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def category_assign_cmd(
    ctx: CliContext,
    company_id: int,
    category_id: int,
    reason: str,
    set_primary: bool,
    dry_run: bool,
) -> None:
    """Vincula uma empresa a uma categoria e sincroniza o counter cache com Plan/Apply [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Assign Category ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Empresa", f"{data['company_name']} (ID {data['company_id']})")
        skin.status("Categoria", f"{data['category_name']} (ID {data['category_id']})")
        skin.status("Antes", json.dumps(data["before"], ensure_ascii=False))
        skin.status("Depois", json.dumps(data["after"], ensure_ascii=False))

    execute_command(
        ctx,
        "category.assign",
        "R2",
        lambda: ctx.backend.category_assign(
            company_id,
            category_id,
            reason,
            set_primary=set_primary,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@category_group.command("sync-counters")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para sincronizar os contadores.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def category_sync_counters_cmd(ctx: CliContext, reason: str, dry_run: bool) -> None:
    """Sincroniza companies_count cacheado de todas as categorias com categories_companies [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Sync Category Counters ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Categorias Defasadas", str(data.get("drifted_categories_count", 0)))
        rows = [
            [
                str(c["id"]),
                str(c["name"])[:32],
                str(c["cached_companies_count"]),
                str(c["actual_companies_count"]),
            ]
            for c in data.get("drifted_categories", [])
        ]
        if rows:
            skin.table(["ID", "Categoria", "Cache Antes", "Real (Depois)"], rows)

    execute_command(
        ctx,
        "category.sync-counters",
        "R2",
        lambda: ctx.backend.category_sync_counters(reason=reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@category_group.command("auto-classify")
@click.option("--state", type=str, default=None, help="Filtra opcionalmente por UF.")
@click.option("--default-category", "default_category_id", type=int, default=70, show_default=True, help="ID da categoria padrão (70=Energia Solar).")
@click.option("--limit", type=int, default=100, show_default=True)
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def category_auto_classify_cmd(
    ctx: CliContext,
    state: Optional[str],
    default_category_id: int,
    limit: int,
    reason: str,
    dry_run: bool,
) -> None:
    """Vincula em lote empresas ativas sem categoria à categoria padrão [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Auto-Classify Uncategorized Companies ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Categoria Alvo", f"{data['target_category_name']} (ID {data['target_category_id']})")
        skin.status("Empresas a Classificar", str(data["companies_to_classify_count"]))

    execute_command(
        ctx,
        "category.auto-classify",
        "R2",
        lambda: ctx.backend.category_auto_classify(
            reason=reason,
            state=state,
            default_category_id=default_category_id,
            limit=limit,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


# =============================================================================
# 9. STOREFRONT GROUP (VITRINE: PROJETOS & MATERIAIS)
# =============================================================================
@cli.group("storefront")
def storefront_group() -> None:
    """Moderação de projetos e materiais ricos da vitrine de empresas [R0/R2]."""


@storefront_group.command("pending-assets")
@click.option("--company", "company_id", type=int, default=None, help="Filtra por ID da empresa.")
@pass_ctx
def storefront_pending_assets_cmd(ctx: CliContext, company_id: Optional[int]) -> None:
    """Lista projetos (CompanyProject) e materiais (CompanyMaterial) aguardando publicação [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Storefront Pending Assets (Total: {data.get('total_pending_assets', 0)})")
        p_rows = [
            [str(p["id"]), str(p.get("company_name") or p.get("company_id")), str(p.get("title") or "")[:35], str(p.get("status"))]
            for p in data.get("pending_projects", [])
        ]
        if p_rows:
            skin.table(["Project ID", "Empresa", "Título do Projeto", "Status"], p_rows)
        m_rows = [
            [str(m["id"]), str(m.get("company_name") or m.get("company_id")), str(m.get("title") or "")[:35], str(m.get("status"))]
            for m in data.get("pending_materials", [])
        ]
        if m_rows:
            skin.table(["Material ID", "Empresa", "Título do Material", "Status"], m_rows)

    execute_command(
        ctx,
        "storefront.pending-assets",
        "R0",
        lambda: ctx.backend.storefront_pending_assets(company_id=company_id),
        render,
    )


@storefront_group.command("approve-asset")
@click.option("--type", "asset_type", type=click.Choice(["project", "material"]), required=True, help="Tipo de ativo.")
@click.option("--id", "asset_id", type=int, required=True, help="ID do projeto ou material.")
@click.option("--action", type=click.Choice(["approve", "reject"]), default="approve", show_default=True)
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def storefront_approve_asset_cmd(
    ctx: CliContext,
    asset_type: str,
    asset_id: int,
    action: str,
    reason: str,
    dry_run: bool,
) -> None:
    """Publica ou rejeita um projeto ou material da vitrine com Plan/Apply [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Storefront {action.upper()} {asset_type} ID {asset_id} ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Empresa", f"{data.get('company_name')} (ID {data.get('company_id')})")
        skin.status("Título", str(data.get("title")))
        skin.status("Antes -> Depois", f"{data['before']['status']} -> {data['after']['status']}")

    execute_command(
        ctx,
        "storefront.approve-asset",
        "R2",
        lambda: ctx.backend.storefront_approve_asset(asset_type, asset_id, action, reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


# =============================================================================
# 10. SEO & AEO GROUPS
# =============================================================================
@cli.group("seo")
def seo_group() -> None:
    """Auditoria e preenchimento programático de metadados SEO/AEO [R0/R2]."""


@seo_group.command("audit-metadata")
@click.option("--state", type=str, default=None, help="Filtra empresas por UF.")
@click.option("--limit", type=int, default=20, show_default=True)
@pass_ctx
def seo_audit_metadata_cmd(ctx: CliContext, state: Optional[str], limit: int) -> None:
    """Audita seo_title, meta_description e slugs ausentes em empresas e categorias [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        cs = data.get("companies_summary", {})
        cats = data.get("categories_summary", {})
        skin.section(f"SEO Metadata Audit ({state or 'BRASIL'})")
        skin.status(
            "Empresas Ativas (Sem SEO Title / Sem Meta Desc)",
            f"{cs.get('missing_seo_title', 0)} / {cs.get('missing_meta_description', 0)} (de {cs.get('total_active', 0)})",
        )
        skin.status(
            "Categorias Ativas (Sem SEO Title / Sem SEO Desc)",
            f"{cats.get('missing_seo_title', 0)} / {cats.get('missing_seo_description', 0)} (de {cats.get('total_active', 0)})",
        )
        skin.status("SEO Landing Pages Locais", str(data.get("seo_landing_pages_count", 0)))

    execute_command(
        ctx,
        "seo.audit-metadata",
        "R0",
        lambda: ctx.backend.seo_audit_metadata(state=state, limit=limit),
        render,
    )


@seo_group.command("autofill-metadata")
@click.option("--target", type=click.Choice(["companies", "categories"]), default="companies", show_default=True)
@click.option("--state", type=str, default=None, help="Filtra empresas por UF.")
@click.option("--limit", type=int, default=100, show_default=True)
@click.option("--with-gsc", is_flag=True, default=False, help="Consulta queries/páginas do GSC, se credenciais disponíveis.")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def seo_autofill_metadata_cmd(
    ctx: CliContext,
    target: str,
    state: Optional[str],
    limit: int,
    reason: str,
    dry_run: bool,
    with_gsc: bool,
) -> None:
    """Gera manifesto SEO V2 para revisão (publicação direta bloqueada) [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"SEO Autofill [{target.upper()}] ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Propostas para revisão", str(data.get("records_to_update_count", 0)))
        skin.status("Publicáveis automaticamente", str(data.get("publishable_count", 0)))
        skin.info("Use --json para exportar o manifesto completo.")

    execute_command(
        ctx,
        "seo.autofill-metadata",
        "R2",
        lambda: ctx.backend.seo_autofill_metadata(target=target, reason=reason, state=state, limit=limit, dry_run=dry_run, with_gsc=with_gsc),
        render,
        dry_run=dry_run,
    )


@cli.group("aeo")
def aeo_group() -> None:
    """Validação de Storefront e Answer Engine Optimization (AEO) [R0]."""


@aeo_group.command("validate-storefront")
@click.option("--company", "company_id", type=int, default=None, help="ID opcional da empresa a validar.")
@pass_ctx
def aeo_validate_storefront_cmd(ctx: CliContext, company_id: Optional[int]) -> None:
    """Valida metadados SEO/AEO e prontidão de vitrines para agentes de IA [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        rows = [
            [
                str(p["id"]),
                str(p["name"])[:30],
                str(p.get("plan_name") or "Free"),
                "OK" if p.get("has_seo_title") else "MISSING",
                str(p.get("reviews_count", 0)),
            ]
            for p in data.get("profiles", [])
        ]
        skin.table(["ID", "Empresa", "Plano", "SEO Title", "Reviews"], rows)

    execute_command(
        ctx,
        "aeo.validate-storefront",
        "R0",
        lambda: ctx.backend.aeo_validate_storefront(company_id=company_id),
        render,
    )


# =============================================================================
# 11. WAVE 3 COMMANDS (#33 to #46) — 100% DOMAIN COVERAGE
# =============================================================================
@company_group.command("sync-pro-flags")
@click.option("--company", "company_id", type=int, default=None, help="ID opcional da empresa.")
@click.option("--verify/--no-verify", default=False, show_default=True, help="Ativa também verified=TRUE.")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def company_sync_pro_flags_cmd(
    ctx: CliContext,
    company_id: Optional[int],
    verify: bool,
    reason: str,
    dry_run: bool,
) -> None:
    """Sincroniza social_proof_enabled e p2p_chat_enabled nos clientes de planos pagos [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Sync Pro Flags ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Empresas Pagas Avaliadas", str(data.get("paid_companies_evaluated", 0)))
        skin.status("Empresas a Sincronizar", str(data.get("companies_needing_sync_count", 0)))
        for c in data.get("companies", []):
            skin.info(f"ID {c['id']} ({c['name']} - {c['plan_name']}): {c['before']} -> {c['after']}")

    execute_command(
        ctx,
        "company.sync-pro-flags",
        "R2",
        lambda: ctx.backend.company_sync_pro_flags(
            reason=reason,
            company_id=company_id,
            verify_companies=verify,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@company_group.command("geo-audit")
@click.option("--state", type=str, default=None, help="Filtra por UF.")
@click.option("--limit", type=int, default=20, show_default=True)
@pass_ctx
def company_geo_audit_cmd(ctx: CliContext, state: Optional[str], limit: int) -> None:
    """Audita empresas ativas sem coordenadas GPS (latitude/longitude) para o mapa [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        s = data.get("summary", {})
        skin.section(f"Company Geo Audit ({state or 'BRASIL'})")
        skin.status("Empresas Ativas", str(s.get("total_active", 0)))
        skin.status("Com Coordenadas GPS", str(s.get("with_coordinates", 0)))
        skin.status("Sem Coordenadas GPS", str(s.get("missing_coordinates", 0)))
        skin.status("Sem Cidade ou UF", str(s.get("missing_city_or_state", 0)))

    execute_command(
        ctx,
        "company.geo-audit",
        "R0",
        lambda: ctx.backend.company_geo_audit(state=state, limit=limit),
        render,
    )


@leads_group.command("unassigned")
@click.option("--state", type=str, default=None, help="Filtra por UF.")
@click.option("--limit", type=int, default=25, show_default=True)
@pass_ctx
def leads_unassigned_cmd(ctx: CliContext, state: Optional[str], limit: int) -> None:
    """Lista leads sem empresa atribuída (company_id NULL) e oferta estadual [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Unassigned Marketplace Leads (Total: {data.get('total_unassigned', 0)})")
        rows = [
            [
                str(l["id"]),
                str(l.get("name") or "-")[:25],
                f"{l.get('city') or '-'}/{l.get('state') or '-'}",
                str(l.get("monthly_kwh") or "-"),
                str(l.get("active_companies_in_state", 0)),
            ]
            for l in data.get("leads", [])
        ]
        skin.table(["Lead ID", "Cliente", "Cidade/UF", "kWh/mês", "Integradoras na UF"], rows)

    execute_command(
        ctx,
        "leads.unassigned",
        "R0",
        lambda: ctx.backend.leads_unassigned(state=state, limit=limit),
        render,
    )


@leads_group.command("assign")
@click.option("--lead", "lead_id", type=int, required=True, help="ID do lead.")
@click.option("--company", "company_id", type=int, required=True, help="ID da empresa destino.")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def leads_assign_cmd(ctx: CliContext, lead_id: int, company_id: int, reason: str, dry_run: bool) -> None:
    """Atribui ou redireciona um lead para uma integradora com Plan/Apply [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Assign Lead ID {lead_id} -> Company ID {company_id} ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Lead", f"{data.get('lead_name')} ({data.get('lead_location')})")
        skin.status("Empresa Destino", f"{data.get('target_company_name')} (ID {data.get('target_company_id')})")
        skin.status("Antes -> Depois", f"{data['before']['company_id']} -> {data['after']['company_id']}")

    execute_command(
        ctx,
        "leads.assign",
        "R2",
        lambda: ctx.backend.leads_assign(lead_id=lead_id, company_id=company_id, reason=reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@cli.group("market")
def market_group() -> None:
    """Inteligência de mercado, liquidez regional e lacunas oferta vs demanda [R1]."""


@market_group.command("supply-demand-gaps")
@click.option("--min-leads", type=int, default=1, show_default=True, help="Mínimo de leads na cidade.")
@click.option("--limit", type=int, default=25, show_default=True)
@pass_ctx
def market_supply_demand_gaps_cmd(ctx: CliContext, min_leads: int, limit: int) -> None:
    """Cruza demanda de leads por cidade/UF contra oferta de integradoras ativas [R1]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Supply vs Demand Gaps (Cidades com 0 Oferta Local: {data.get('zero_city_supply_locations_count', 0)})")
        rows = [
            [
                f"{g['city']}/{g['state']}",
                str(g["leads_demand_count"]),
                str(g["active_companies_in_city"]),
                str(g["active_companies_in_state"]),
            ]
            for g in data.get("locations", [])
        ]
        skin.table(["Cidade/UF", "Leads (Demanda)", "Empresas na Cidade", "Empresas na UF"], rows)

    execute_command(
        ctx,
        "market.supply-demand-gaps",
        "R1",
        lambda: ctx.backend.market_supply_demand_gaps(min_leads=min_leads, limit=limit),
        render,
    )


@cli.group("catalog")
def catalog_group() -> None:
    """Catálogo técnico de produtos, marcas e prova de instalação [R0/R2]."""


@catalog_group.group('dump')
def catalog_dump_group() -> None:
    """Exportação offline de revisão sem autorização de importação [R0]."""


@catalog_dump_group.command('build')
@click.option('--dataset', required=True, type=click.Path(exists=True, dir_okay=False, path_type=Path))
@click.option('--provenance', required=True, type=click.Path(exists=True, dir_okay=False, path_type=Path))
@click.option('--output', required=True, type=click.Path(path_type=Path))
@pass_ctx
def catalog_dump_build_cmd(ctx, dataset, provenance, output):
    from cli_anything.avalia.modules.catalog_dump import build_dump

    execute_command(ctx, 'catalog.dump.build', 'R0', lambda: build_dump(dataset, provenance, output),
                    lambda data, skin: click.echo(json.dumps(data, ensure_ascii=False)))


@catalog_dump_group.command('validate')
@click.argument('directory', type=click.Path(exists=True, file_okay=False, path_type=Path))
@pass_ctx
def catalog_dump_validate_cmd(ctx, directory):
    from cli_anything.avalia.modules.catalog_dump import validate_dump

    execute_command(ctx, 'catalog.dump.validate', 'R0', lambda: validate_dump(directory),
                    lambda data, skin: click.echo(json.dumps(data, ensure_ascii=False)))


@catalog_group.command("overview")
@pass_ctx
def catalog_overview_cmd(ctx: CliContext) -> None:
    """Resumo técnico de marcas (Brands), produtos (Products) e vínculos [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Catalog & Brands Overview")
        skin.status("Marcas (Ativas / Total)", f"{data.get('brands_active', 0)} / {data.get('brands_total', 0)}")
        skin.status("Produtos (Ativos / Total)", f"{data.get('products_active', 0)} / {data.get('products_total', 0)}")
        skin.status("Produtos sem Marca / sem Preço", f"{data.get('products_missing_brand', 0)} / {data.get('products_missing_price', 0)}")

    execute_command(ctx, "catalog.overview", "R0", ctx.backend.catalog_overview, render)


@catalog_group.command("sync-review-brands")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True)
@pass_ctx
def catalog_sync_review_brands_cmd(ctx: CliContext, reason: str, dry_run: bool) -> None:
    """Detecta marcas solares citadas em avaliações aprovadas (Proof-of-Installation) [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Proof-of-Installation Brand Mentions")
        skin.status("Empresas com Marcas Citadas em Reviews", str(data.get("companies_with_brand_mentions_count", 0)))
        for item in data.get("companies", []):
            skin.info(f"ID {item['company_id']} ({item['company_name']}): {', '.join(item['detected_brands'])}")

    execute_command(
        ctx,
        "catalog.sync-review-brands",
        "R2",
        lambda: ctx.backend.catalog_sync_review_brands(reason=reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@cli.group("ads")
def ads_group() -> None:
    """Inventário de publicidade, banners patrocinados e campanhas [R0/R2]."""


@ads_group.command("inventory")
@pass_ctx
def ads_inventory_cmd(ctx: CliContext) -> None:
    """Lista banners ativos, pendentes, expirados e total de campanhas [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        bs = data.get("banners_summary", {})
        skin.section("Advertising & Banners Inventory")
        skin.status("Banners (Ativos / Total)", f"{bs.get('active', 0)} / {bs.get('total', 0)}")
        skin.status("Aguardando Moderação", str(bs.get("pending_moderation", 0)))
        skin.status("Expirados Ainda Ativos", str(bs.get("expired_still_active", 0)))
        skin.status("Campanhas Totais", str(data.get("campaigns_count", 0)))

    execute_command(ctx, "ads.inventory", "R0", ctx.backend.ads_inventory, render)


@ads_group.command("moderate-banner")
@click.argument("banner_id", type=int)
@click.option("--action", type=click.Choice(["approve", "reject", "pause"]), required=True)
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True)
@pass_ctx
def ads_moderate_banner_cmd(ctx: CliContext, banner_id: int, action: str, reason: str, dry_run: bool) -> None:
    """Aprova, rejeita ou pausa um banner publicitário com Plan/Apply [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Banner ID {banner_id} [{action.upper()}] ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Título", str(data.get("title")))
        skin.status("Antes -> Depois", f"{data['before']} -> {data['after']}")

    execute_command(
        ctx,
        "ads.moderate-banner",
        "R2",
        lambda: ctx.backend.ads_moderate_banner(banner_id=banner_id, action=action, reason=reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@cli.group("badge")
def badge_group() -> None:
    """Catálogo de selos oficiais (Badges) e concessão auditada [R0/R2]."""


@badge_group.command("list")
@pass_ctx
def badge_list_cmd(ctx: CliContext) -> None:
    """Lista selos oficiais cadastrados e empresas premiadas [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        rows = [
            [
                str(b["id"]),
                str(b.get("name") or "-"),
                str(b.get("public_slug") or "-"),
                "SIM" if b.get("active") else "NÃO",
                str(b.get("awarded_companies_count", 0)),
            ]
            for b in data.get("badges", [])
        ]
        skin.table(["Badge ID", "Nome", "Slug", "Ativo", "Empresas"], rows)

    execute_command(ctx, "badge.list", "R0", ctx.backend.badge_list, render)


@badge_group.command("grant")
@click.option("--company", "company_id", type=int, required=True, help="ID da empresa.")
@click.option("--badge", "badge_id", type=int, required=True, help="ID do selo.")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True)
@pass_ctx
def badge_grant_cmd(ctx: CliContext, company_id: int, badge_id: int, reason: str, dry_run: bool) -> None:
    """Concede um selo oficial (Badge) a uma empresa com Plan/Apply [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Grant Badge ID {badge_id} -> Company ID {company_id} ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Empresa", str(data.get("company_name")))
        skin.status("Selo", str(data.get("badge_name")))
        skin.status("Antes -> Depois", f"{data['before']} -> {data['after']}")

    execute_command(
        ctx,
        "badge.grant",
        "R2",
        lambda: ctx.backend.badge_grant(company_id=company_id, badge_id=badge_id, reason=reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@cli.group("financing")
def financing_group() -> None:
    """Auditoria de taxas de financiamento e simulador solar determinístico [R0]."""


@financing_group.command("audit-rates")
@pass_ctx
def financing_audit_rates_cmd(ctx: CliContext) -> None:
    """Lista instituições financeiras, linhas de crédito e taxas médias PF/PJ [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Financing Institutions & Credit Lines Audit")
        skin.status("Instituições (Ativas / Total)", f"{data.get('institutions_active', 0)} / {data.get('institutions_count', 0)}")
        skin.status("Opções de Crédito (Ativas / Total)", f"{data.get('options_active', 0)} / {data.get('options_count', 0)}")
        skin.status("Taxa Média Mensal (PF / PJ)", f"{data.get('avg_interest_rate_pf') or '-'}% / {data.get('avg_interest_rate_pj') or '-'}%")

    execute_command(ctx, "financing.audit-rates", "R0", ctx.backend.financing_audit_rates, render)


@financing_group.command("simulate")
@click.option("--kwh", "monthly_consumption_kwh", type=float, required=True, help="Consumo mensal em kWh.")
@click.option("--tariff", "tariff_brl_per_kwh", type=float, default=0.95, show_default=True, help="Tarifa em R$/kWh.")
@click.option("--sun-hours", "peak_sun_hours", type=float, default=4.8, show_default=True, help="Horas de sol pico/dia.")
@click.option("--cost-per-kwp", "system_cost_brl_per_kwp", type=float, default=4200.0, show_default=True)
@click.option("--rate", "monthly_interest_rate_pct", type=float, default=1.49, show_default=True, help="Taxa de juros mensal (%).")
@pass_ctx
def financing_simulate_cmd(
    ctx: CliContext,
    monthly_consumption_kwh: float,
    tariff_brl_per_kwh: float,
    peak_sun_hours: float,
    system_cost_brl_per_kwp: float,
    monthly_interest_rate_pct: float,
) -> None:
    """Simula dimensionamento solar (kWp), payback e parcelas de financiamento [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        eng = data["engineering_estimate"]
        fin = data["financial_estimate"]
        skin.section("Simulação Técnica & Financeira Solar")
        skin.status("Potência Recomendada", f"{eng['system_kwp']} kWp (~{eng['estimated_panels_550w']} módulos 550W)")
        skin.status("Geração Estimada", f"{eng['estimated_generation_kwh']} kWh/mês")
        skin.status("Investimento Estimado", f"R$ {fin['estimated_cost_brl']:.2f}")
        skin.status("Economia Mensal / Anual", f"R$ {fin['monthly_savings_brl']:.2f} / R$ {fin['annual_savings_brl']:.2f}")
        skin.status("Payback Simples", f"{fin['simple_payback_months']} meses ({fin['simple_payback_years']} anos)")

    execute_command(
        ctx,
        "financing.simulate",
        "R0",
        lambda: ctx.backend.financing_simulate(
            monthly_consumption_kwh=monthly_consumption_kwh,
            tariff_brl_per_kwh=tariff_brl_per_kwh,
            peak_sun_hours=peak_sun_hours,
            system_cost_brl_per_kwp=system_cost_brl_per_kwp,
            monthly_interest_rate_pct=monthly_interest_rate_pct,
        ),
        render,
    )


@cli.group("ai")
def ai_group() -> None:
    """Monitoramento de sessões de chat de IA, leads conversacionais e insights [R0]."""


@ai_group.command("inbox-summary")
@click.option("--days", type=int, default=30, show_default=True, help="Janela em dias.")
@pass_ctx
def ai_inbox_summary_cmd(ctx: CliContext, days: int) -> None:
    """Resume sessões de chat de IA, pedidos de atendente humano e leads extraídos [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"AI & Conversational Inbox Summary ({days}d)")
        skin.status("Sessões de Chat (Janela / Total)", f"{data.get('sessions_in_window', 0)} / {data.get('sessions_total', 0)}")
        skin.status("Pedidos de Transbordo Humano", str(data.get("human_takeover_requested", 0)))
        skin.status("Leads Capturados pela IA", str(data.get("chat_leads_total", 0)))
        skin.status("Insights Conversacionais", str(data.get("chat_insights_total", 0)))

    execute_command(
        ctx,
        "ai.inbox-summary",
        "R0",
        lambda: ctx.backend.ai_inbox_summary(days=days),
        render,
    )


# =============================================================================
# 12. WAVE 4 COMMANDS (#47 to #56) — AUTOPILOT HYGIENE & DATA SANITIZATION
# =============================================================================
@curation_group.command("normalize-locations")
@click.option("--fix-accents/--no-fix-accents", default=True, show_default=True, help="Normaliza acentuação de cidades em leads e companies.")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def curation_normalize_locations_cmd(ctx: CliContext, fix_accents: bool, reason: str, dry_run: bool) -> None:
    """Padroniza acentuação de cidades (ex: Cuiaba -> Cuiabá) e audita UFs inválidas [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Normalize Locations ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Leads com Cidade sem Acento", str(data.get("unaccented_leads_to_fix", 0)))
        skin.status("Empresas com Cidade sem Acento", str(data.get("unaccented_companies_to_fix", 0)))
        skin.status("Empresas Ativas com UF Inválida/Fora IBGE", str(data.get("invalid_uf_active_companies_count", 0)))

    execute_command(
        ctx,
        "curation.normalize-locations",
        "R2",
        lambda: ctx.backend.curation_normalize_locations(reason=reason, fix_accents=fix_accents, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@catalog_group.command("seed-solar-brands")
@click.option("--remove-placeholders/--keep-placeholders", default=True, show_default=True, help="Remove marcas Placeholder de teste.")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def catalog_seed_solar_brands_cmd(ctx: CliContext, remove_placeholders: bool, reason: str, dry_run: bool) -> None:
    """Remove marcas Placeholder e popula as 14 marcas oficiais do setor solar [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Seed Canonical Solar Brands ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Placeholders Encontrados", str(len(data.get("placeholder_brands_found", []))))
        skin.status("Marcas Oficiais Faltantes a Inserir", str(len(data.get("missing_canonical_brands_to_seed", []))))
        if data.get("missing_canonical_brands_to_seed"):
            skin.info(", ".join(data["missing_canonical_brands_to_seed"]))

    execute_command(
        ctx,
        "catalog.seed-solar-brands",
        "R2",
        lambda: ctx.backend.catalog_seed_solar_brands(
            reason=reason,
            remove_placeholders=remove_placeholders,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@ads_group.command("auto-clean-expired")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def ads_auto_clean_expired_cmd(ctx: CliContext, reason: str, dry_run: bool) -> None:
    """Desativa em lote todos os banners expirados que ainda estão com active=TRUE [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Auto-Clean Expired Banners ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Banners Expirados Ativos", str(data.get("expired_active_count", 0)))
        skin.status("Banners Ativos sem Link", str(len(data.get("active_missing_link_banners", []))))

    execute_command(
        ctx,
        "ads.auto-clean-expired",
        "R2",
        lambda: ctx.backend.ads_auto_clean_expired(reason=reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@financing_group.command("sanitize-options")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def financing_sanitize_options_cmd(ctx: CliContext, reason: str, dry_run: bool) -> None:
    """Desativa linhas de financiamento mockadas ou com institution_name inválido [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Sanitize Financing Options ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Linhas Anômalas/Mockadas Ativas", str(data.get("anomalous_active_options_count", 0)))

    execute_command(
        ctx,
        "financing.sanitize-options",
        "R2",
        lambda: ctx.backend.financing_sanitize_options(reason=reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@company_group.command("members-list")
@click.option("--company", "company_id", type=int, default=None, help="Filtra por ID da empresa.")
@pass_ctx
def company_members_list_cmd(ctx: CliContext, company_id: Optional[int]) -> None:
    """Lista membros e proprietários vinculados às empresas (company_members) [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        rows = [
            [
                str(m["id"]),
                str(m.get("company_name") or m.get("company_id")),
                str(m.get("user_email") or "-"),
                str(m.get("role") or "-"),
                str(m.get("status") or "-"),
            ]
            for m in data.get("members", [])
        ]
        skin.table(["Member ID", "Empresa", "E-mail Usuário", "Role", "Status"], rows)

    execute_command(
        ctx,
        "company.members-list",
        "R0",
        lambda: ctx.backend.company_members_list(company_id=company_id),
        render,
    )


@company_group.command("grant-member")
@click.option("--company", "company_id", type=int, required=True, help="ID da empresa.")
@click.option("--email", "user_email", type=str, required=True, help="E-mail do usuário já cadastrado.")
@click.option("--role", type=str, default="owner", show_default=True, help="Papel na empresa (owner, admin, member).")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def company_grant_member_cmd(ctx: CliContext, company_id: int, user_email: str, role: str, reason: str, dry_run: bool) -> None:
    """Vincula diretamente um usuário por e-mail ao painel B2B de uma empresa [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Grant Company Member ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Empresa", f"{data.get('company_name')} (ID {data.get('company_id')})")
        skin.status("Usuário", f"{data.get('user_email')} (ID {data.get('user_id')})")
        skin.status("Role", str(data.get("role")))

    execute_command(
        ctx,
        "company.grant-member",
        "R2",
        lambda: ctx.backend.company_grant_member(
            company_id=company_id,
            user_email=user_email,
            reason=reason,
            role=role,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@reputation_group.command("trust-leaderboard")
@click.option("--state", type=str, default=None, help="Filtra por UF.")
@click.option("--limit", type=int, default=20, show_default=True)
@pass_ctx
def reputation_trust_leaderboard_cmd(ctx: CliContext, state: Optional[str], limit: int) -> None:
    """Exibe o ranking oficial de Trust Score e aponta empresas com score zerado [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Trust Score Leaderboard (Ativas com Score 0: {data.get('zero_trust_score_active_count', 0)})")
        rows = [
            [
                str(c["id"]),
                str(c["name"])[:30],
                f"{c.get('city') or '-'}/{c.get('state') or '-'}",
                str(c.get("plan_name")),
                f"{c.get('trust_score', 0):.1f}",
                f"{c.get('rating_avg', 0):.1f} ({c.get('reviews_count', 0)})",
            ]
            for c in data.get("leaderboard", [])
        ]
        skin.table(["ID", "Empresa", "Cidade/UF", "Plano", "Trust Score", "Nota (Reviews)"], rows)

    execute_command(
        ctx,
        "reputation.trust-leaderboard",
        "R0",
        lambda: ctx.backend.reputation_trust_leaderboard(state=state, limit=limit),
        render,
    )


@reputation_group.command("recalculate-trust")
@click.option("--company", "company_id", type=int, default=None, help="ID opcional da empresa.")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def reputation_recalculate_trust_cmd(ctx: CliContext, company_id: Optional[int], reason: str, dry_run: bool) -> None:
    """Recalcula e sincroniza o Trust Score determinístico das empresas ativas [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Recalculate Trust Scores ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Empresas com Trust Score Defasado", str(data.get("companies_to_update_count", 0)))

    execute_command(
        ctx,
        "reputation.recalculate-trust",
        "R2",
        lambda: ctx.backend.reputation_recalculate_trust(reason=reason, company_id=company_id, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@system_group.command("audit-trail")
@click.option("--limit", type=int, default=20, show_default=True)
@pass_ctx
def system_audit_trail_cmd(ctx: CliContext, limit: int) -> None:
    """Consolida administradores, reivindicações revisadas e alterações resolvidas [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("System Audit Trail")
        skin.status("Admin Users Cadastrados", str(len(data.get("admin_users", []))))
        skin.status("Claims Revisadas Recentes", str(len(data.get("recent_reviewed_claims", []))))
        skin.status("PendingChanges Resolvidas Recentes", str(len(data.get("recent_resolved_changes", []))))

    execute_command(
        ctx,
        "system.audit-trail",
        "R0",
        lambda: ctx.backend.system_audit_trail(limit=limit),
        render,
    )


@founder_group.command("autopilot-hygiene")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para o ciclo de manutenção.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def founder_autopilot_hygiene_cmd(ctx: CliContext, reason: str, dry_run: bool) -> None:
    """Meta-workflow semanal: contadores + stale changes + banners expirados + cidades [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Founder Autopilot Hygiene ({'DRY-RUN' if dry_run else 'APLICADO'})")
        st = data.get("steps", {})
        skin.status("1. Contadores Defasados", str(st.get("1_sync_all_counters", {}).get("total_drifted_records", 0)))
        skin.status("2. PendingChanges Duplicadas", str(st.get("2_clean_stale_changes", {}).get("stale_duplicates_count", 0)))
        skin.status("3. Banners Expirados Ativos", str(st.get("3_auto_clean_expired_ads", {}).get("expired_active_count", 0)))
        loc = st.get("4_normalize_locations", {})
        skin.status(
            "4. Cidades sem Acento (Leads / Empresas)",
            f"{loc.get('unaccented_leads_to_fix', 0)} / {loc.get('unaccented_companies_to_fix', 0)}",
        )

    execute_command(
        ctx,
        "founder.autopilot-hygiene",
        "R2",
        lambda: ctx.backend.founder_autopilot_hygiene(reason=reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


# =============================================================================
# 13. WAVE 5 COMMANDS (#57 to #66) — GEO, WHATSAPP, ROUTING, SEO PAGES & READINESS
# =============================================================================
@company_group.command("autofill-coords")
@click.option("--state", type=str, default=None, help="Filtra por UF.")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def company_autofill_coords_cmd(ctx: CliContext, state: Optional[str], reason: str, dry_run: bool) -> None:
    """Preenche latitude/longitude ausentes usando centroides municipais/estaduais [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Autofill GPS Coordinates ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Empresas Sem GPS Avaliadas", str(data.get("missing_coords_evaluated", 0)))
        skin.status("Empresas Geocodificáveis Agora", str(data.get("resolvable_companies_count", 0)))

    execute_command(
        ctx,
        "company.autofill-coords",
        "R2",
        lambda: ctx.backend.company_autofill_coords(reason=reason, state=state, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@curation_group.command("resolve-invalid-ufs")
@click.option("--quarantine-foreign/--keep-foreign", default=True, show_default=True, help="Inativa registros com siglas estrangeiras (HO, EU, CH, etc.).")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def curation_resolve_invalid_ufs_cmd(ctx: CliContext, quarantine_foreign: bool, reason: str, dry_run: bool) -> None:
    """Isola ou corrige empresas ativas com UFs vazias ou siglas estrangeiras [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Resolve Invalid UFs ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Total de Empresas com UF Inválida", str(data.get("total_invalid_active", 0)))
        skin.status("Com Sigla Estrangeira (HO/EU/CH/IT...)", str(data.get("foreign_code_active_count", 0)))
        skin.status("Sem UF Preenchida (SEM_UF)", str(data.get("empty_uf_active_count", 0)))

    execute_command(
        ctx,
        "curation.resolve-invalid-ufs",
        "R2",
        lambda: ctx.backend.curation_resolve_invalid_ufs(
            reason=reason,
            quarantine_foreign=quarantine_foreign,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@curation_group.command("normalize-whatsapp-links")
@click.option("--state", type=str, default=None, help="Filtra por UF.")
@click.option("--limit", type=int, default=200, show_default=True)
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def curation_normalize_whatsapp_links_cmd(
    ctx: CliContext,
    state: Optional[str],
    limit: int,
    reason: str,
    dry_run: bool,
) -> None:
    """Gera links https://wa.me/55... para empresas ativas com telefone/WhatsApp [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Normalize WhatsApp Links ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Empresas a Atualizar com Link wa.me", str(data.get("companies_to_update_count", 0)))

    execute_command(
        ctx,
        "curation.normalize-whatsapp-links",
        "R2",
        lambda: ctx.backend.curation_normalize_whatsapp_links(
            reason=reason,
            state=state,
            limit=limit,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@leads_group.command("auto-route")
@click.option("--state", type=str, default=None, help="Filtra por UF.")
@click.option("--limit", type=int, default=50, show_default=True)
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def leads_auto_route_cmd(ctx: CliContext, state: Optional[str], limit: int, reason: str, dry_run: bool) -> None:
    """Roteia automaticamente leads órfãos para a melhor integradora da cidade/UF [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Auto-Route Unassigned Leads ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Leads Roteáveis Encontrados", str(data.get("routable_leads_count", 0)))
        rows = [
            [
                str(p["lead_id"]),
                f"{p.get('lead_city') or '-'}/{p.get('lead_state') or '-'}",
                f"{p['matched_company_name']} (ID {p['matched_company_id']})",
                str(p.get("match_scope")),
            ]
            for p in data.get("pairings", [])
        ]
        if rows:
            skin.table(["Lead ID", "Origem Lead", "Integradora Destino", "Escopo Match"], rows)

    execute_command(
        ctx,
        "leads.auto-route",
        "R2",
        lambda: ctx.backend.leads_auto_route(reason=reason, state=state, limit=limit, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@seo_group.command("generate-landing-pages")
@click.option("--category", "category_id", type=int, default=70, show_default=True, help="ID da categoria principal (70=Energia Solar).")
@click.option("--limit", type=int, default=30, show_default=True)
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def seo_generate_landing_pages_cmd(ctx: CliContext, category_id: int, limit: int, reason: str, dry_run: bool) -> None:
    """Gera seo_landing_pages programáticas para os principais polos solares [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Generate SEO Landing Pages ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Novas Landing Pages Locais a Criar", str(data.get("pages_to_generate_count", 0)))

    execute_command(
        ctx,
        "seo.generate-landing-pages",
        "R2",
        lambda: ctx.backend.seo_generate_landing_pages(
            reason=reason,
            category_id=category_id,
            limit=limit,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@cli.group("content")
def content_group() -> None:
    """Inventário editorial de artigos, FAQs, fórum e comunidades [R0]."""


@content_group.command("inventory")
@pass_ctx
def content_inventory_cmd(ctx: CliContext) -> None:
    """Resumo editorial de artigos (Blog), FAQs, fórum e grupos [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Content & Community Inventory")
        skin.status("Artigos (Publicados / Total)", f"{data.get('articles_published', 0)} / {data.get('articles_total', 0)}")
        skin.status("FAQs (Globais / Empresas)", f"{data.get('faqs_global', 0)} / {data.get('faqs_companies', 0)}")
        skin.status("Perguntas no Fórum / Grupos", f"{data.get('forum_questions', 0)} / {data.get('community_groups', 0)}")
        skin.status("SEO Landing Pages Locais", str(data.get("seo_landing_pages", 0)))

    execute_command(ctx, "content.inventory", "R0", ctx.backend.content_inventory, render)


@cli.group("crm")
def crm_group() -> None:
    """Funil comercial B2B interno (Sales Accounts, Opportunities & Tasks) [R0]."""


@crm_group.command("pipeline-summary")
@pass_ctx
def crm_pipeline_summary_cmd(ctx: CliContext) -> None:
    """Resumo de contas B2B, oportunidades e tarefas comerciais [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("B2B Sales CRM Pipeline Summary")
        skin.status("Contas B2B (Sales::Account)", str(data.get("sales_accounts_total", 0)))
        skin.status("Oportunidades (Sales::Opportunity)", str(data.get("sales_opportunities_total", 0)))
        skin.status("Valor em Pipeline", f"R$ {data.get('sales_opportunities_pipeline_brl', 0.0):.2f}")
        skin.status("Tarefas Pendentes / Total", f"{data.get('sales_tasks_pending', 0)} / {data.get('sales_tasks_total', 0)}")

    execute_command(ctx, "crm.pipeline-summary", "R0", ctx.backend.crm_pipeline_summary, render)


@cli.group("ops")
def ops_group() -> None:
    """Saúde de telemetria, coletores de eventos, Buyer Intent e webhooks [R0]."""


@ops_group.command("telemetry-health")
@click.option("--days", type=int, default=7, show_default=True, help="Janela em dias.")
@pass_ctx
def ops_telemetry_health_cmd(ctx: CliContext, days: int) -> None:
    """Audita ingestão de analytics_events, buyer_intent_activities e webhooks Stripe [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Telemetry & Event Collectors Health ({days}d)")
        ae = data.get("analytics_events", {})
        bi = data.get("buyer_intent_activities", {})
        st = data.get("billing_stripe_events", {})
        skin.status("Analytics Events (Janela / Total)", f"{ae.get('in_window', 0)} / {ae.get('total', 0)} (último: {ae.get('latest_at')})")
        skin.status("Buyer Intent Signals (Janela / Total)", f"{bi.get('in_window', 0)} / {bi.get('total', 0)} (último: {bi.get('latest_at')})")
        skin.status("Stripe Events (Janela / Total)", f"{st.get('in_window', 0)} / {st.get('total', 0)} (último: {st.get('latest_at')})")

    execute_command(
        ctx,
        "ops.telemetry-health",
        "R0",
        lambda: ctx.backend.ops_telemetry_health(days=days),
        render,
    )


@founder_group.command("snapshot")
@click.option("--output", "output_path", type=str, default=None, help="Caminho opcional de arquivo JSON para salvar o backup.")
@pass_ctx
def founder_snapshot_cmd(ctx: CliContext, output_path: Optional[str]) -> None:
    """Exporta snapshot JSON do estado de planos, empresas Pro e contadores [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Founder Operational Snapshot ({ctx.env.upper()})")
        skin.status("Timestamp", str(data.get("snapshot_created_at")))
        if data.get("saved_to_file"):
            skin.success(f"Snapshot salvo em: {data['saved_to_file']}")

    execute_command(
        ctx,
        "founder.snapshot",
        "R0",
        lambda: ctx.backend.founder_snapshot(output_path=output_path),
        render,
    )


@founder_group.command("launch-readiness")
@pass_ctx
def founder_launch_readiness_cmd(ctx: CliContext) -> None:
    """Scorecard de 10 Pilares de Prontidão Comercial e Operacional (0-100%) [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(
            f"Launch Readiness Scorecard: {data['readiness_score_pct']}% ({data['passed_pillars_count']}/{data['total_pillars_count']} Pilares PASS)"
        )
        rows = [
            [
                "PASS" if p["passed"] else "WARN/FIX",
                p["title"],
                p["metric"],
                "-" if p["passed"] else p["fix_command"],
            ]
            for p in data.get("pillars", [])
        ]
        skin.table(["Status", "Pilar de Produção", "Métrica Atual", "Comando de Correção"], rows)

    execute_command(
        ctx,
        "founder.launch-readiness",
        "R0",
        ctx.backend.founder_launch_readiness,
        render,
    )


# =============================================================================
# 14. WAVE 6 COMMANDS (#67 to #76) — DDD UF RECOVERY, GEO-FIX, BATCH DEDUP & LAUNCH PLAYBOOK
# =============================================================================
@curation_group.command("infer-uf-from-ddd")
@click.option("--fill-city/--no-fill-city", default=True, show_default=True, help="Preenche cidade polo regional caso city esteja vazio.")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def curation_infer_uf_from_ddd_cmd(ctx: CliContext, fill_city: bool, reason: str, dry_run: bool) -> None:
    """Recupera a UF (e polo regional) de empresas sem estado via DDD ANATEL ou sufixo [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Infer UF from ANATEL DDD ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Empresas Sem UF Avaliadas", str(data.get("evaluated_missing_uf_count", 0)))
        skin.status("Empresas Recuperáveis por DDD/Nome", str(data.get("inferred_count", 0)))
        skin.status("Sem DDD Identificável", str(data.get("unresolved_count", 0)))
        rows = [
            [
                str(c["id"]),
                c["name"],
                str(c.get("ddd") or "-"),
                str(c["inferred_state"]),
                str(c.get("inferred_city") or "-"),
                str(c["source"]),
            ]
            for c in data.get("inferred_companies", [])
        ]
        if rows:
            skin.table(["ID", "Empresa", "DDD", "UF Inferida", "Polo Regional", "Fonte"], rows)

    execute_command(
        ctx,
        "curation.infer-uf-from-ddd",
        "R2",
        lambda: ctx.backend.curation_infer_uf_from_ddd(
            reason=reason,
            fill_regional_city=fill_city,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@company_group.command("fix-corrupted-coords")
@click.option("--quarantine-outside-brazil/--keep-outside-brazil", default=True, show_default=True, help="Inativa empresas estrangeiras com coordenadas na Europa/EUA/Ásia.")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def company_fix_corrupted_coords_cmd(ctx: CliContext, quarantine_outside_brazil: bool, reason: str, dry_run: bool) -> None:
    """Corrige lat/lng invertidas ou corrompidas e isola coordenadas fora do Brasil [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Fix Corrupted GPS Coordinates ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Anomalias Fora do Bounding Box do Brasil", str(data.get("anomalies_evaluated", 0)))
        skin.status("Coordenadas Brasileiras Corrigidas (Swap/Centroide)", str(data.get("coords_fixed_count", 0)))
        skin.status("Empresas Estrangeiras em Quarentena", str(data.get("foreign_quarantined_count", 0)))

    execute_command(
        ctx,
        "company.fix-corrupted-coords",
        "R2",
        lambda: ctx.backend.company_fix_corrupted_coords(
            reason=reason,
            quarantine_outside_brazil=quarantine_outside_brazil,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@curation_group.command("batch-deduplicate")
@click.option("--state", type=str, default=None, help="Filtra por UF.")
@click.option("--limit", type=int, default=50, show_default=True)
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def curation_batch_deduplicate_cmd(
    ctx: CliContext,
    state: Optional[str],
    limit: int,
    reason: str,
    dry_run: bool,
) -> None:
    """Funde e desativa em lote todos os grupos de empresas duplicadas (Nome + UF) [R3]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Batch Deduplicate Companies ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Grupos Duplicados Encontrados", str(data.get("duplicate_groups_count", 0)))
        skin.status("Cópias Redundantes a Desativar", str(data.get("companies_to_deactivate_count", 0)))

    execute_command(
        ctx,
        "curation.batch-deduplicate",
        "R3",
        lambda: ctx.backend.curation_batch_deduplicate(
            reason=reason,
            state=state,
            limit=limit,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@badge_group.command("auto-award-eligible")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def badge_auto_award_eligible_cmd(ctx: CliContext, reason: str, dry_run: bool) -> None:
    """Concede automaticamente selo ativo para empresas Pro, verificadas ou Top Rated [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Auto-Award Eligible Badges ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Selo Oficial", f"{data.get('badge_name')} (ID {data.get('badge_id')})")
        skin.status("Empresas Elegíveis Sem Selo", str(data.get("eligible_companies_count", 0)))

    execute_command(
        ctx,
        "badge.auto-award-eligible",
        "R2",
        lambda: ctx.backend.badge_auto_award_eligible(reason=reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@content_group.command("publish-article")
@click.argument("article_id", type=int)
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def content_publish_article_cmd(ctx: CliContext, article_id: int, reason: str, dry_run: bool) -> None:
    """Publica um artigo do blog (status = published) [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Publish Article #{article_id} ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Título", str(data.get("title")))
        skin.status("Slug", str(data.get("slug")))
        skin.status("Status", f"{data['before']['status']} -> {data['after']['status']}")

    execute_command(
        ctx,
        "content.publish-article",
        "R2",
        lambda: ctx.backend.content_publish_article(article_id=article_id, reason=reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@content_group.command("faqs-audit")
@click.option("--limit", type=int, default=25, show_default=True)
@pass_ctx
def content_faqs_audit_cmd(ctx: CliContext, limit: int) -> None:
    """Audita FAQs globais e FAQs de empresas para cobertura SEO/AEO [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("FAQs & AEO Knowledge Audit")
        skin.status("FAQs Globais (faqs)", str(data.get("global_faqs_count", 0)))
        skin.status("FAQs de Empresas (Publicadas / Total)", f"{data.get('company_faqs_published', 0)} / {data.get('company_faqs_count', 0)}")
        skin.status("Empresas com FAQs Cadastradas", str(data.get("companies_with_faqs_count", 0)))

    execute_command(
        ctx,
        "content.faqs-audit",
        "R0",
        lambda: ctx.backend.content_faqs_audit(limit=limit),
        render,
    )


@reputation_group.command("sync-ratings")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def reputation_sync_ratings_cmd(ctx: CliContext, reason: str, dry_run: bool) -> None:
    """Recalcula reviews_count e rating_avg a partir das avaliações aprovadas [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Sync Company Ratings & Review Counters ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Empresas com Contador/Média Defasados", str(data.get("drifted_companies_count", 0)))

    execute_command(
        ctx,
        "reputation.sync-ratings",
        "R2",
        lambda: ctx.backend.reputation_sync_ratings(reason=reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@catalog_group.command("seed-company-products")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def catalog_seed_company_products_cmd(ctx: CliContext, reason: str, dry_run: bool) -> None:
    """Gera kits solares padrão em products para empresas Pro com vitrine vazia [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Seed Pro Company Solar Products ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Empresas Pro Sem Produtos", str(data.get("pro_companies_without_products_count", 0)))
        skin.status("Kits Solares a Criar", str(data.get("products_to_create_count", 0)))

    execute_command(
        ctx,
        "catalog.seed-company-products",
        "R2",
        lambda: ctx.backend.catalog_seed_company_products(reason=reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@crm_group.command("sync-pro-accounts")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def crm_sync_pro_accounts_cmd(ctx: CliContext, reason: str, dry_run: bool) -> None:
    """Sincroniza clientes de planos pagos (Pro/Essential) na tabela sales_accounts [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Sync Pro Accounts to CRM ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Clientes Pagos Ausentes em sales_accounts", str(data.get("pro_companies_missing_sales_account_count", 0)))

    execute_command(
        ctx,
        "crm.sync-pro-accounts",
        "R2",
        lambda: ctx.backend.crm_sync_pro_accounts(reason=reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@founder_group.command("execute-launch-plan")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica (Apply).")
@pass_ctx
def founder_execute_launch_plan_cmd(ctx: CliContext, reason: str, dry_run: bool) -> None:
    """Master Go-Live Playbook: executa os 12 passos de remediação dos 10 pilares [R3]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Master Go-Live Launch Playbook ({'DRY-RUN' if dry_run else 'APLICADO'})")
        for step_key, metrics in data.get("playbook_steps", {}).items():
            skin.status(step_key, json.dumps(metrics, ensure_ascii=False))

    execute_command(
        ctx,
        "founder.execute-launch-plan",
        "R3",
        lambda: ctx.backend.founder_execute_launch_plan(reason=reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


# =============================================================================
# 15. WAVE 7 COMMANDS (#77 to #86) — REVENUE INTELLIGENCE, ANEEL TARIFFS & LIVE VERIFY
# =============================================================================
@revenue_group.command("traffic-leaders")
@click.option("--days", type=int, default=30, show_default=True)
@click.option("--only-free/--all-plans", default=True, show_default=True)
@click.option("--limit", type=int, default=20, show_default=True)
@pass_ctx
def revenue_traffic_leaders_cmd(ctx: CliContext, days: int, only_free: bool, limit: int) -> None:
    """Ranqueia empresas Free com maior tráfego e cliques reais em company_daily_stats [R1]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Traffic & Click Leaders ({days}d)")
        rows = [
            [
                str(r["id"]),
                r["name"],
                f"{r.get('city') or '-'}/{r.get('state') or '-'}",
                str(r["profile_views"]),
                str(r["whatsapp_clicks"]),
                str(r["cta_clicks"]),
                str(r["quote_clicks"]),
            ]
            for r in data.get("leaders", [])
        ]
        skin.table(["ID", "Empresa", "Cidade/UF", "Views", "WhatsApp", "CTA", "Orçamento"], rows)

    execute_command(
        ctx,
        "revenue.traffic-leaders",
        "R1",
        lambda: ctx.backend.revenue_traffic_leaders(days=days, only_free=only_free, limit=limit),
        render,
    )


@revenue_group.command("generate-roi-pitch")
@click.argument("company_id", type=int)
@click.option("--days", type=int, default=30, show_default=True)
@pass_ctx
def revenue_generate_roi_pitch_cmd(ctx: CliContext, company_id: int, days: int) -> None:
    """Gera dossiê comercial e pitch de Outbound para upgrade Pro com métricas reais [R1]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        c = data["company"]
        tr = data["traffic_metrics"]
        skin.section(f"B2B Outbound ROI Dossier: {c['name']} (ID {c['id']})")
        skin.status("Views / WhatsApp / CTA (30d)", f"{tr.get('profile_views', 0)} / {tr.get('whatsapp_clicks', 0)} / {tr.get('cta_clicks', 0)}")
        skin.status("Leads Abertos na UF", str(data.get("regional_leads_in_state", 0)))
        skin.info(data["outbound_whatsapp_pitch"])

    execute_command(
        ctx,
        "revenue.generate-roi-pitch",
        "R1",
        lambda: ctx.backend.revenue_generate_roi_pitch(company_id=company_id, days=days),
        render,
    )


@revenue_group.command("intent-radar")
@click.option("--level", type=str, default=None, help="Filtra por intent_level (hot, warm, etc.).")
@click.option("--limit", type=int, default=25, show_default=True)
@pass_ctx
def revenue_intent_radar_cmd(ctx: CliContext, level: Optional[str], limit: int) -> None:
    """Audita sinais quentes de intenção de compra em intent_scores [R1]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Buyer Intent Radar (intent_scores)")
        skin.status("Total de Sessões Pontuadas", str(data.get("total_intent_records", 0)))
        rows = [
            [
                str(r.get("company_id") or "-"),
                str(r.get("company_name") or "Sem Empresa"),
                str(r.get("intent_sessions", 0)),
                str(r.get("peak_score", 0)),
                str(r.get("hot_signals_sum", 0)),
                str(r.get("recommended_action") or "-"),
            ]
            for r in data.get("top_companies_by_intent", [])
        ]
        if rows:
            skin.table(["Company ID", "Empresa", "Sessões", "Peak Score", "Hot Signals", "Ação Recomendada"], rows)

    execute_command(
        ctx,
        "revenue.intent-radar",
        "R1",
        lambda: ctx.backend.revenue_intent_radar(level=level, limit=limit),
        render,
    )


@crm_group.command("generate-upgrade-opportunities")
@click.option("--limit", type=int, default=10, show_default=True)
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True)
@pass_ctx
def crm_generate_upgrade_opportunities_cmd(ctx: CliContext, limit: int, reason: str, dry_run: bool) -> None:
    """Cria sales_accounts e sales_opportunities (R$ 1.500) para líderes de tráfego Free [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Generate CRM Upgrade Opportunities ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Oportunidades a Gerar", str(data.get("candidates_count", 0)))
        skin.status("Pipeline Adicional Estimado", f"R$ {data.get('total_pipeline_to_generate_brl', 0.0):.2f}")

    execute_command(
        ctx,
        "crm.generate-upgrade-opportunities",
        "R2",
        lambda: ctx.backend.crm_generate_upgrade_opportunities(reason=reason, limit=limit, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@leads_group.command("distribution-funnel")
@pass_ctx
def leads_distribution_funnel_cmd(ctx: CliContext) -> None:
    """Audita o funil de distribuição de leads (lead_distributions) [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Lead Distribution Funnel")
        skin.status("Total de Distribuições", str(data.get("total_distributions", 0)))
        ft = data.get("funnel_timestamps") or {}
        skin.status(
            "Assigned / Sent / Viewed / Accepted / Converted",
            f"{ft.get('assigned_count', 0)} / {ft.get('sent_count', 0)} / {ft.get('viewed_count', 0)} / {ft.get('accepted_count', 0)} / {ft.get('converted_count', 0)}",
        )

    execute_command(ctx, "leads.distribution-funnel", "R0", ctx.backend.leads_distribution_funnel, render)


@financing_group.command("seed-aneel-tariffs")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True)
@pass_ctx
def financing_seed_aneel_tariffs_cmd(ctx: CliContext, reason: str, dry_run: bool) -> None:
    """Popula external_tariffs_caches com tarifas B1 residenciais da ANEEL por faixa de CEP [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Seed ANEEL Solar Tariffs Cache ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Prefixos de CEP já em Cache", str(data.get("existing_cached_prefixes_count", 0)))
        skin.status("Novas Tarifas ANEEL a Inserir", str(data.get("tariffs_to_seed_count", 0)))

    execute_command(
        ctx,
        "financing.seed-aneel-tariffs",
        "R2",
        lambda: ctx.backend.financing_seed_aneel_tariffs(reason=reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@content_group.command("seed-global-faqs")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True)
@pass_ctx
def content_seed_global_faqs_cmd(ctx: CliContext, reason: str, dry_run: bool) -> None:
    """Popula a tabela faqs com as Perguntas Frequentes Globais Canônicas (Lei 14.300/AEO) [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Seed Global Solar FAQs ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("FAQs Globais Existentes", str(data.get("existing_global_faqs_count", 0)))
        skin.status("FAQs Canônicas a Inserir", str(data.get("faqs_to_seed_count", 0)))

    execute_command(
        ctx,
        "content.seed-global-faqs",
        "R2",
        lambda: ctx.backend.content_seed_global_faqs(reason=reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@storefront_group.command("seed-pro-portfolio")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True)
@pass_ctx
def storefront_seed_pro_portfolio_cmd(ctx: CliContext, reason: str, dry_run: bool) -> None:
    """Gera projetos solares de engenharia (company_projects) para clientes Pro sem portfólio [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Seed Pro Engineering Portfolio ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Empresas Pro Sem Projetos Publicados", str(data.get("pro_companies_without_portfolio_count", 0)))

    execute_command(
        ctx,
        "storefront.seed-pro-portfolio",
        "R2",
        lambda: ctx.backend.storefront_seed_pro_portfolio(reason=reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@curation_group.command("sanitize-strings-and-cities")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True)
@pass_ctx
def curation_sanitize_strings_and_cities_cmd(ctx: CliContext, reason: str, dry_run: bool) -> None:
    """Remove espaços nas bordas dos nomes, recupera cidades via DDD e isola seeds órfãos [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Sanitize Strings & Empty Cities ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Nomes com Espaços nas Bordas (TRIM)", str(data.get("untrimmed_names_count", 0)))
        skin.status("Cidades Recuperadas via DDD ANATEL", str(data.get("cities_recovered_via_ddd_count", 0)))
        skin.status("Seeds Estrangeiros Órfãos em Quarentena", str(data.get("orphan_foreign_seeds_to_quarantine_count", 0)))

    execute_command(
        ctx,
        "curation.sanitize-strings-and-cities",
        "R2",
        lambda: ctx.backend.curation_sanitize_strings_and_cities(reason=reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@seo_group.command("metadata-inspect")
@click.option("--path", required=True, help="Rota pública relativa (/companies/..., /categories/..., /products/...).")
@pass_ctx
def seo_metadata_inspect_cmd(ctx: CliContext, path: str) -> None:
    """Inspeciona title, description, canonical e robots do HTML público [R0]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Public HTML Metadata")
        skin.status("HTTP", str(data.get("status_code") or "-"))
        skin.info(json.dumps(data.get("metadata"), ensure_ascii=False, indent=2))
    execute_command(ctx, "seo.metadata-inspect", "R0",
                    lambda: ctx.backend.seo_inspect_metadata(path), render)


@seo_group.command("verify-live-urls")
@pass_ctx
def seo_verify_live_urls_cmd(ctx: CliContext) -> None:
    """Executa smoke test HTTP ao vivo nos endpoints públicos da API/Storefront [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Live Storefront & API Endpoint Verification")
        skin.status("Todos os Endpoints Saudáveis", "SIM" if data.get("all_endpoints_healthy") else "NÃO")
        rows = [
            [
                r["endpoint"],
                "OK" if r.get("ok") else "FAIL",
                str(r.get("status_code") or "-"),
                f"{r.get('latency_ms', 0)} ms",
            ]
            for r in data.get("endpoints", [])
        ]
        skin.table(["Endpoint", "Status", "HTTP Code", "Latência"], rows)

    execute_command(ctx, "seo.verify-live-urls", "R0", ctx.backend.seo_verify_live_urls, render)


# =============================================================================
# 16. WAVE 8 COMMANDS (#87 to #96) — DEEP CURATION FOR ALL FAQS, CATEGORIES & ARTICLES
# =============================================================================
@content_group.command("curate-company-faqs")
@click.option("--company", "company_id", type=int, default=None, help="Filtra por ID de empresa.")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True)
@pass_ctx
def content_curate_company_faqs_cmd(ctx: CliContext, company_id: Optional[str], reason: str, dry_run: bool) -> None:
    """Higieniza company_faqs: remove duplicatas, espaços sobrando e expande perguntas truncadas [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Curate Company FAQs ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("FAQs Publicadas Avaliadas", str(data.get("evaluated_published_faqs", 0)))
        skin.status("FAQs com Espaços nas Bordas (TRIM)", str(data.get("untrimmed_faqs_count", 0)))
        skin.status("FAQs Duplicadas na Mesma Empresa", str(data.get("duplicate_faqs_to_archive_count", 0)))
        skin.status("Perguntas Curtas/Truncadas Expandidas", str(data.get("malformed_short_questions_to_expand_count", 0)))

    execute_command(
        ctx,
        "content.curate-company-faqs",
        "R2",
        lambda: ctx.backend.content_curate_company_faqs(reason=reason, company_id=company_id, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@content_group.command("generate-company-faqs")
@click.option("--company", "company_id", type=int, default=None, help="ID específico de empresa.")
@click.option("--only-pro-or-verified/--all-active", default=True, show_default=True)
@click.option("--limit", type=int, default=15, show_default=True)
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True)
@pass_ctx
def content_generate_company_faqs_cmd(
    ctx: CliContext,
    company_id: Optional[int],
    only_pro_or_verified: bool,
    limit: int,
    reason: str,
    dry_run: bool,
) -> None:
    """Gera 4 FAQs AEO localizadas para empresas Pro/Verificadas que estão sem FAQs [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Generate Localized Company FAQs ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Empresas Alvo Sem FAQs", str(data.get("companies_without_faqs_count", 0)))
        skin.status("Total de FAQs a Gerar", str(data.get("total_faqs_to_generate", 0)))

    execute_command(
        ctx,
        "content.generate-company-faqs",
        "R2",
        lambda: ctx.backend.content_generate_company_faqs(
            reason=reason,
            company_id=company_id,
            only_pro_or_verified=only_pro_or_verified,
            limit=limit,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@content_group.command("moderate-faq")
@click.option("--type", "faq_type", type=click.Choice(["global", "company"]), required=True)
@click.option("--id", "faq_id", type=int, required=True)
@click.option("--action", type=click.Choice(["publish", "archive"]), required=True)
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True)
@pass_ctx
def content_moderate_faq_cmd(ctx: CliContext, faq_type: str, faq_id: int, action: str, reason: str, dry_run: bool) -> None:
    """Publica ou arquiva qualquer FAQ global (faqs) ou de empresa (company_faqs) [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Moderate FAQ ({faq_type} #{faq_id}) ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Pergunta", str(data.get("question")))
        skin.status("Ação", action.upper())

    execute_command(
        ctx,
        "content.moderate-faq",
        "R2",
        lambda: ctx.backend.content_moderate_faq(
            faq_type=faq_type,
            faq_id=faq_id,
            action=action,
            reason=reason,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@category_group.command("audit-tree")
@pass_ctx
def category_audit_tree_cmd(ctx: CliContext) -> None:
    """Audita a árvore hierárquica de categorias (raízes, filhas, vazias e descrições) [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        s = data.get("summary") or {}
        skin.section("Category Hierarchy & Quality Tree Audit")
        skin.status("Total / Ativas / Featured", f"{s.get('total_categories', 0)} / {s.get('active_categories', 0)} / {s.get('featured_categories', 0)}")
        skin.status("Raízes / Subcategorias", f"{s.get('root_categories', 0)} / {s.get('child_categories', 0)}")
        skin.status("Categorias Folha Vazias (0 empresas)", str(s.get("empty_leaf_categories", 0)))
        skin.status("Categorias Sem Descrição Completa", str(s.get("missing_descriptions_count", 0)))

    execute_command(ctx, "category.audit-tree", "R0", ctx.backend.category_audit_tree, render)


@category_group.command("curate-hierarchy")
@click.option("--fill-descriptions/--no-fill-descriptions", default=True, show_default=True)
@click.option("--deactivate-empty/--keep-empty", default=False, show_default=True)
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True)
@pass_ctx
def category_curate_hierarchy_cmd(
    ctx: CliContext,
    fill_descriptions: bool,
    deactivate_empty: bool,
    reason: str,
    dry_run: bool,
) -> None:
    """Enriquece descrições/SEO de todas as categorias ativas e higieniza categorias vazias [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Curate Category Hierarchy ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Categorias a Enriquecer (Descrição/SEO)", str(data.get("categories_to_enrich_count", 0)))
        skin.status("Categorias Vazias a Desativar", str(data.get("empty_categories_to_deactivate_count", 0)))

    execute_command(
        ctx,
        "category.curate-hierarchy",
        "R2",
        lambda: ctx.backend.category_curate_hierarchy(
            reason=reason,
            deactivate_empty=deactivate_empty,
            fill_descriptions=fill_descriptions,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@category_group.command("merge")
@click.option("--keep", "keep_id", type=int, required=True, help="ID da categoria canônica a manter.")
@click.option("--drop", "drop_id", type=int, required=True, help="ID da categoria redundante a fundir/desativar.")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True)
@pass_ctx
def category_merge_cmd(ctx: CliContext, keep_id: int, drop_id: int, reason: str, dry_run: bool) -> None:
    """Funde duas categorias transferindo empresas, artigos e subcategorias com segurança [R3]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        k = data["keep_category"]
        d = data["drop_category"]
        rel = data["relations_to_transfer"]
        skin.section(f"Merge Category #{drop_id} -> #{keep_id} ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Manter", f"{k['name']} (ID {k['id']})")
        skin.status("Desativar", f"{d['name']} (ID {d['id']})")
        skin.status("Vínculos a Transferir", f"Empresas: {rel['companies']} | Artigos: {rel['articles']} | Subcategorias: {rel['child_categories']}")

    execute_command(
        ctx,
        "category.merge",
        "R3",
        lambda: ctx.backend.category_merge(keep_id=keep_id, drop_id=drop_id, reason=reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@category_group.command("recommend-featured")
@click.option("--top", "top_n", type=int, default=6, show_default=True)
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True)
@pass_ctx
def category_recommend_featured_cmd(ctx: CliContext, top_n: int, reason: str, dry_run: bool) -> None:
    """Destaca (featured = true) as Top N categorias com maior densidade de empresas ativas [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Recommend & Promote Featured Categories ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Novas Categorias a Destacar", str(data.get("newly_promoted_count", 0)))

    execute_command(
        ctx,
        "category.recommend-featured",
        "R2",
        lambda: ctx.backend.category_recommend_featured(reason=reason, top_n=top_n, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@content_group.command("audit-articles")
@pass_ctx
def content_audit_articles_cmd(ctx: CliContext) -> None:
    """Audita todos os artigos do blog: categoria, SEO, excerpt, tamanho e views [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        s = data.get("summary") or {}
        skin.section("Blog Articles Editorial & SEO Audit")
        skin.status("Total / Publicados / Rascunhos", f"{s.get('total_articles', 0)} / {s.get('published_articles', 0)} / {s.get('draft_articles', 0)}")
        skin.status("Sem Categoria / Sem Excerpt / Sem SEO", f"{s.get('missing_category_count', 0)} / {s.get('missing_excerpt_count', 0)} / {s.get('missing_seo_count', 0)}")

    execute_command(ctx, "content.audit-articles", "R0", ctx.backend.content_audit_articles, render)


@content_group.command("curate-articles")
@click.option("--category", "default_category_id", type=int, default=70, show_default=True)
@click.option("--publish-drafts/--keep-drafts", default=True, show_default=True)
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True)
@pass_ctx
def content_curate_articles_cmd(
    ctx: CliContext,
    default_category_id: int,
    publish_drafts: bool,
    reason: str,
    dry_run: bool,
) -> None:
    """Preenche categoria, excerpt, meta_title, seo_title e meta_description nos artigos [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Curate Blog Articles ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Artigos Avaliados", str(data.get("articles_evaluated", 0)))
        skin.status("Artigos a Enriquecer/Publicar", str(data.get("articles_to_curate_count", 0)))

    execute_command(
        ctx,
        "content.curate-articles",
        "R2",
        lambda: ctx.backend.content_curate_articles(
            reason=reason,
            default_category_id=default_category_id,
            publish_drafts=publish_drafts,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@content_group.command("seed-regional-articles")
@click.option("--category", "category_id", type=int, default=70, show_default=True)
@click.option("--limit", type=int, default=5, show_default=True)
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True)
@pass_ctx
def content_seed_regional_articles_cmd(
    ctx: CliContext,
    category_id: int,
    limit: int,
    reason: str,
    dry_run: bool,
) -> None:
    """Gera guias regionais de energia solar otimizados para SEO/AEO nos principais polos [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Seed Regional Solar Guide Articles ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Novos Guias Regionais a Publicar", str(data.get("articles_to_seed_count", 0)))

    execute_command(
        ctx,
        "content.seed-regional-articles",
        "R2",
        lambda: ctx.backend.content_seed_regional_articles(
            reason=reason,
            category_id=category_id,
            limit=limit,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


# =============================================================================
# 17. WAVE 9 COMMANDS (#97 to #100) — CATEGORY FAQS (category_faqs) AUDIT, CURATION & CRUD
# =============================================================================
@category_group.command("faqs-audit")
@click.option("--category", "category_id", type=int, default=None, help="Filtra por ID de categoria.")
@pass_ctx
def category_faqs_audit_cmd(ctx: CliContext, category_id: Optional[int]) -> None:
    """Audita as FAQs de Categorias (category_faqs): cobertura, lacunas e anomalias [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Category FAQs (category_faqs) Audit")
        skin.status("Total / Publicadas", f"{data.get('total_category_faqs', 0)} / {data.get('published_category_faqs', 0)}")
        skin.status("Categorias com FAQs Cadastradas", str(data.get("categories_with_faqs_count", 0)))
        anom = data.get("anomalies") or {}
        skin.status(
            "Anomalias (Espaços/Início Truncado | Duplicadas)",
            f"{len(anom.get('untrimmed_or_broken_start', []))} | {len(anom.get('duplicate_questions', []))}",
        )
        rows = [
            [
                str(c["category_id"]),
                str(c.get("category_name") or "-"),
                str(c.get("seo_url") or "-"),
                f"{c.get('published_count', 0)}/{c.get('faqs_count', 0)}",
            ]
            for c in data.get("by_category", [])
        ]
        if rows:
            skin.table(["Cat ID", "Categoria", "Slug", "FAQs (Pub/Total)"], rows)

    execute_command(
        ctx,
        "category.faqs-audit",
        "R0",
        lambda: ctx.backend.category_faqs_audit(category_id=category_id),
        render,
    )


@category_group.command("curate-faqs")
@click.option("--category", "category_id", type=int, default=None, help="Filtra por ID de categoria.")
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True)
@pass_ctx
def category_curate_faqs_cmd(ctx: CliContext, category_id: Optional[int], reason: str, dry_run: bool) -> None:
    """Higieniza category_faqs: corrige respostas truncadas, TRIM, duplicatas e reordena position [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Curate Category FAQs ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("FAQs Avaliadas", str(data.get("evaluated_faqs_count", 0)))
        skin.status("Correções de Texto/TRIM/Capitalização", str(data.get("text_fixes_count", 0)))
        skin.status("FAQs Duplicadas na Mesma Categoria", str(data.get("duplicates_to_remove_count", 0)))

    execute_command(
        ctx,
        "category.curate-faqs",
        "R2",
        lambda: ctx.backend.category_curate_faqs(reason=reason, category_id=category_id, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@category_group.command("generate-faqs")
@click.option("--category", "category_id", type=int, default=None, help="ID específico de categoria.")
@click.option("--limit", type=int, default=10, show_default=True)
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True)
@pass_ctx
def category_generate_faqs_cmd(
    ctx: CliContext,
    category_id: Optional[int],
    limit: int,
    reason: str,
    dry_run: bool,
) -> None:
    """Gera 4 FAQs técnicas AEO em category_faqs para as categorias principais sem FAQ [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Generate Category Technical FAQs ({'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Categorias sem FAQ a Popular", str(data.get("categories_to_populate_count", 0)))
        skin.status("Total de category_faqs a Inserir", str(data.get("total_faqs_to_insert", 0)))

    execute_command(
        ctx,
        "category.generate-faqs",
        "R2",
        lambda: ctx.backend.category_generate_faqs(
            reason=reason,
            category_id=category_id,
            limit=limit,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@category_group.command("upsert-faq")
@click.option("--id", "faq_id", type=int, default=None, help="ID da category_faq existente (para atualizar).")
@click.option("--category", "category_id", type=int, required=True, help="ID da categoria.")
@click.option("--question", type=str, required=True, help="Texto da pergunta.")
@click.option("--answer", type=str, required=True, help="Texto da resposta.")
@click.option("--status", type=click.Choice(["published", "draft", "archived"]), default="published", show_default=True)
@click.option("--position", type=int, default=1, show_default=True)
@click.option("--reason", type=str, required=True, help="Motivo obrigatório para auditoria.")
@click.option("--dry-run/--apply", default=True, show_default=True)
@pass_ctx
def category_upsert_faq_cmd(
    ctx: CliContext,
    faq_id: Optional[int],
    category_id: int,
    question: str,
    answer: str,
    status: str,
    position: int,
    reason: str,
    dry_run: bool,
) -> None:
    """Cria ou atualiza uma FAQ de categoria (category_faqs) [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Upsert Category FAQ ({data['operation'].upper()} — {'DRY-RUN' if dry_run else 'APLICADO'})")
        skin.status("Categoria", f"{data['category_name']} (ID {data['category_id']})")
        skin.status("Pergunta", data["question"])
        skin.status("Status / Position", f"{data['status']} / #{data['position']}")

    execute_command(
        ctx,
        "category.upsert-faq",
        "R2",
        lambda: ctx.backend.category_upsert_faq(
            category_id=category_id,
            question=question,
            answer=answer,
            reason=reason,
            faq_id=faq_id,
            status=status,
            position=position,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )



# -------------------------------------------------------------------------
# ACTIVEADMIN PARITY: ADMIN GROUP (WAVE 10)
# -------------------------------------------------------------------------

@cli.group("admin")
def admin_group() -> None:
    """ActiveAdmin 100% parity operations for Companies, Products, and Categories."""
    pass


@admin_group.group("companies")
def admin_companies_group() -> None:
    """ActiveAdmin Companies administration (app/admin/companies.rb parity)."""
    pass


@admin_group.group("categories")
def admin_categories_group() -> None:
    """ActiveAdmin Categories administration (app/admin/categories.rb parity)."""
    pass


@admin_group.group("products")
def admin_products_group() -> None:
    """ActiveAdmin Products & Catalog administration (app/admin/products.rb parity)."""
    pass


# -------------------------------------------------------------------------
# ADMIN COMPANIES COMMANDS
# -------------------------------------------------------------------------

@admin_companies_group.command("moderation-queue")
@click.option("--limit", default=50, show_default=True, type=int, help="Limite de empresas na fila.")
@click.option("--state", default=None, type=str, help="Filtrar por UF (ex: SP, SC).")
@pass_ctx
def admin_companies_moderation_queue_cmd(ctx: CliContext, limit: int, state: Optional[str]) -> None:
    """Fila de moderação de empresas (ActiveAdmin scope :pending_review) [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Fila de Moderação de Empresas (Total: {data.get('pending_count', 0)})")
        companies = data.get("companies", [])
        if not companies:
            skin.success("Nenhuma empresa pendente de moderação na fila.")
            return

        headers = ["ID", "Nome da Empresa", "UF", "Cidade", "Segmento", "Contatos", "Reivindicações"]
        rows = []
        for c in companies:
            contacts = c.get("phone") or c.get("email") or "—"
            rows.append([
                str(c["id"]),
                c["name"][:28],
                c.get("state") or "—",
                (c.get("city") or "—")[:15],
                c.get("segment") or "integrador",
                contacts[:20],
                f"{c.get('pending_claims_count', 0)} pendente(s)",
            ])
        skin.table(headers, rows)

    execute_command(
        ctx,
        "admin.companies.moderation-queue",
        "R0",
        lambda: ctx.backend.admin_companies_moderation_queue(limit=limit, state=state),
        render,
    )


@admin_companies_group.command("moderate")
@click.option("--id", "company_id", required=True, type=int, help="ID da empresa.")
@click.option(
    "--action",
    "action",
    required=True,
    type=click.Choice(["approve", "reject", "suspend", "reinstate"]),
    help="Ação de moderação.",
)
@click.option("--reason", default=None, type=str, help="Justificativa (obrigatória para reject/suspend).")
@click.option("--dry-run/--apply", default=True, help="Executar em modo preview ou aplicar mutação.")
@pass_ctx
def admin_companies_moderate_cmd(
    ctx: CliContext, company_id: int, action: str, reason: Optional[str], dry_run: bool
) -> None:
    """Modera empresa (approve, reject, suspend, reinstate) [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        title = f"Moderação de Empresa ({data['action'].upper()} — {'DRY-RUN' if dry_run else 'APLICADO'})"
        skin.section(title)
        skin.status("Empresa", f"{data['company_name']} (ID {data['company_id']})")
        skin.status("Ação Executada", data["action"])
        skin.status("Status Anterior", f"mod={data.get('previous_moderation_status')} / st={data.get('previous_status')}")
        if data.get("reason"):
            skin.status("Justificativa", data["reason"])
        if not dry_run:
            skin.success(f"Empresa {data['company_id']} atualizada com sucesso no banco de dados.")

    execute_command(
        ctx,
        "admin.companies.moderate",
        "R2",
        lambda: ctx.backend.admin_companies_moderate(
            company_id=company_id, action=action, reason=reason, dry_run=dry_run
        ),
        render,
        dry_run=dry_run,
    )


@admin_companies_group.command("show")
@click.option("--id", "company_id", default=None, type=int, help="ID da empresa.")
@click.option("--slug", "slug", default=None, type=str, help="Slug da empresa.")
@pass_ctx
def admin_companies_show_cmd(ctx: CliContext, company_id: Optional[int], slug: Optional[str]) -> None:
    """Visão 360° integral da empresa (ActiveAdmin Empresa 360: 14 painéis) [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        ident = data.get("identity", {})
        skin.section(f"Empresa 360: {ident.get('name')} (ID {ident.get('id')})")
        skin.status("Slug / CNPJ", f"{ident.get('slug')} / {ident.get('cnpj') or '—'}")
        skin.status(
            "Status / Moderação",
            f"{ident.get('status')} / {ident.get('moderation_status')}",
        )
        skin.status(
            "Badges & Flags",
            f"Verificada={ident.get('verified')} | Destaque={ident.get('featured')} | Patrocinada={ident.get('sponsored')}",
        )
        skin.status(
            "Scores",
            f"Trust Score={ident.get('trust_score') or 0} | Priority={ident.get('priority_score') or 0}",
        )

        ops = data.get("operations", {})
        skin.section("Resumo Operacional & Localização")
        skin.status("Contatos", f"Email: {ops.get('email') or '—'} | Tel: {ops.get('phone') or '—'} | WhatsApp: {ops.get('whatsapp') or '—'}")
        skin.status("Endereço", f"{ops.get('city') or '—'}/{ops.get('state') or '—'} — {ops.get('address') or '—'}")
        skin.status("Geolocalização", f"Lat={ops.get('latitude') or '—'}, Lng={ops.get('longitude') or '—'} (Status: {ops.get('geocoding_status') or '—'})")

        comp = data.get("comparator_profile", {})
        skin.section("Perfil Comercial & Comparador Solar")
        skin.status("Garantia & Seguro", f"{comp.get('warranty_years') or '—'} anos (Instalação: {comp.get('installation_warranty_years') or '—'} anos) | Seguro Eng: {comp.get('engineering_insurance') or '—'}")
        skin.status("Ticket Comercial", f"Min: R$ {comp.get('minimum_ticket') or 0} | Max: R$ {comp.get('maximum_ticket') or 0}")
        skin.status("Instalação & Suporte", f"Financiamento: {comp.get('financing_enabled')} | Pós-venda: {comp.get('post_sales_support') or '—'}")

        cats = [c["name"] for c in data.get("categories", [])]
        skin.status("Categorias Vinculadas", ", ".join(cats) if cats else "Nenhuma categoria")
        skin.status("Associações", f"FAQs: {data.get('faqs_count', 0)} | Botões CTA: {len(data.get('buttons', []))} | Produtos: {len(data.get('products', []))} | Membros: {data.get('members_count', 0)}")

    execute_command(
        ctx,
        "admin.companies.show",
        "R0",
        lambda: ctx.backend.admin_companies_show(company_id=company_id, slug=slug),
        render,
    )


@admin_companies_group.command("update")
@click.option("--id", "company_id", required=True, type=int, help="ID da empresa.")
@click.option("--name", default=None, type=str, help="Nome da empresa.")
@click.option("--slug", default=None, type=str, help="Slug canônico.")
@click.option("--email", default=None, type=str, help="Email institucional.")
@click.option("--phone", default=None, type=str, help="Telefone.")
@click.option("--whatsapp", default=None, type=str, help="WhatsApp.")
@click.option("--website", default=None, type=str, help="Website.")
@click.option("--city", default=None, type=str, help="Cidade.")
@click.option("--state", default=None, type=str, help="UF.")
@click.option("--status", default=None, type=click.Choice(["active", "inactive", "blocked", "suspended"]), help="Status.")
@click.option("--verified", default=None, type=bool, help="Selo Verificada.")
@click.option("--featured", default=None, type=bool, help="Destaque.")
@click.option("--primary-category-id", default=None, type=int, help="ID da categoria primária.")
@click.option("--reason", required=True, type=str, help="Justificativa da alteração.")
@click.option("--dry-run/--apply", default=True, help="Executar em modo preview ou aplicar mutação.")
@pass_ctx
def admin_companies_update_cmd(
    ctx: CliContext,
    company_id: int,
    name: Optional[str],
    slug: Optional[str],
    email: Optional[str],
    phone: Optional[str],
    whatsapp: Optional[str],
    website: Optional[str],
    city: Optional[str],
    state: Optional[str],
    status: Optional[str],
    verified: Optional[bool],
    featured: Optional[bool],
    primary_category_id: Optional[int],
    reason: str,
    dry_run: bool,
) -> None:
    """Atualiza campos de perfil da empresa (paridade com formulário ActiveAdmin) [R2]."""
    fields: Dict[str, Any] = {}
    if name: fields["name"] = name
    if slug: fields["slug"] = slug
    if email: fields["email"] = email
    if phone: fields["phone"] = phone
    if whatsapp: fields["whatsapp"] = whatsapp
    if website: fields["website"] = website
    if city: fields["city"] = city
    if state: fields["state"] = state
    if status: fields["status"] = status
    if verified is not None: fields["verified"] = verified
    if featured is not None: fields["featured"] = featured
    if primary_category_id is not None: fields["primary_category_id"] = primary_category_id

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        title = f"Atualização de Empresa ({DRY-RUN if dry_run else APLICADO})"
        skin.section(title)
        skin.status("Empresa", f"{data[company_name]} (ID {data[company_id]})")
        skin.status("Campos Atualizados", json.dumps(data["fields_to_update"], ensure_ascii=False))
        skin.status("Justificativa", data["reason"])
        if not dry_run:
            skin.success("Campos atualizados com sucesso no banco de dados.")

    execute_command(
        ctx,
        "admin.companies.update",
        "R2",
        lambda: ctx.backend.admin_companies_update(
            company_id=company_id, fields=fields, reason=reason, dry_run=dry_run
        ),
        render,
        dry_run=dry_run,
    )


@admin_companies_group.command("sync-primary-category")
@click.option("--dry-run/--apply", default=True, help="Executar em modo preview ou aplicar mutação.")
@pass_ctx
def admin_companies_sync_primary_category_cmd(ctx: CliContext, dry_run: bool) -> None:
    """Preenche primary_category_id em empresas a partir de categories_companies [R1]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        title = f"Sincronização de Categoria Primária ({DRY-RUN if dry_run else APLICADO})"
        skin.section(title)
        skin.status("Empresas Elegíveis", str(data.get("candidates_count", 0)))
        sample = data.get("sample_mappings", [])
        if sample:
            headers = ["ID", "Nome da Empresa", "Categoria Atribuída"]
            rows = [[str(s["id"]), s["name"][:30], str(s["assigned_category_id"])] for s in sample[:10]]
            skin.table(headers, rows)
        if not dry_run:
            skin.success("Categorias primárias sincronizadas com sucesso.")

    execute_command(
        ctx,
        "admin.companies.sync-primary-category",
        "R1",
        lambda: ctx.backend.admin_companies_sync_primary_category(dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@admin_companies_group.command("sync-score-tables")
@click.option("--dry-run/--apply", default=True, help="Executar em modo preview ou aplicar mutação.")
@pass_ctx
def admin_companies_sync_score_tables_cmd(ctx: CliContext, dry_run: bool) -> None:
    """Sincroniza read-models de trust_score e ranking_score para tabela companies [R1]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        title = f"Sincronização de Tabelas de Score ({DRY-RUN if dry_run else APLICADO})"
        skin.section(title)
        skin.status("Empresas com Desvio de Score", str(data.get("drift_count", 0)))
        sample = data.get("sample", [])
        if sample:
            headers = ["ID", "Nome", "Trust Atual -> Alvo", "Priority Atual -> Alvo"]
            rows = [
                [
                    str(s["id"]),
                    s["name"][:25],
                    f"{s.get('current_trust_score') or 0} -> {s.get('target_trust_score') or 0}",
                    f"{s.get('current_priority_score') or 0} -> {s.get('target_priority_score') or 0}",
                ]
                for s in sample[:10]
            ]
            skin.table(headers, rows)
        if not dry_run:
            skin.success("Scores sincronizados na tabela companies com sucesso.")

    execute_command(
        ctx,
        "admin.companies.sync-score-tables",
        "R1",
        lambda: ctx.backend.admin_companies_sync_score_tables(dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@admin_companies_group.command("icp")
@click.option("--id", "company_id", required=True, type=int, help="ID da empresa.")
@click.option("--min-bill", default=None, type=float, help="Fatura mensal mínima (R$).")
@click.option("--max-bill", default=None, type=float, help="Fatura mensal máxima (R$).")
@click.option("--min-kwp", default=None, type=float, help="Potência mínima do sistema (kWp).")
@click.option("--strictness", default=None, type=click.Choice(["flexible", "moderate", "strict"]), help="Rigor.")
@click.option("--nationwide/--regional", default=None, help="Atende nacionalmente ou regionalmente.")
@click.option("--dry-run/--apply", default=True, help="Executar em modo preview ou aplicar mutação.")
@pass_ctx
def admin_companies_icp_cmd(
    ctx: CliContext,
    company_id: int,
    min_bill: Optional[float],
    max_bill: Optional[float],
    min_kwp: Optional[float],
    strictness: Optional[str],
    nationwide: Optional[bool],
    dry_run: bool,
) -> None:
    """Gerencia configuração de ICP (Ideal Customer Profile) da empresa [R2]."""
    icp_data: Optional[Dict[str, Any]] = None
    if any(x is not None for x in [min_bill, max_bill, min_kwp, strictness, nationwide]):
        icp_data = {}
        if min_bill is not None: icp_data["min_monthly_bill"] = min_bill
        if max_bill is not None: icp_data["max_monthly_bill"] = max_bill
        if min_kwp is not None: icp_data["min_system_kwp"] = min_kwp
        if strictness is not None: icp_data["strictness_level"] = strictness
        if nationwide is not None: icp_data["nationwide"] = nationwide

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"ICP Profile: {data['company_name']} (ID {data['company_id']})")
        if "icp" in data:
            icp = data["icp"]
            skin.status("Fatura Mensal Alvo", f"R$ {icp.get('min_monthly_bill') or 0} até R$ {icp.get('max_monthly_bill') or 0}")
            skin.status("Potência Mínima", f"{icp.get('min_system_kwp') or 0} kWp")
            skin.status("Nível de Rigor", icp.get("strictness_level") or "flexible")
            skin.status("Abrangência", "Nacional" if icp.get("nationwide") else "Regional")
        else:
            skin.status("Dados Aplicados", json.dumps(data.get("icp_data", {}), ensure_ascii=False))
            if not dry_run:
                skin.success("ICP salvo com sucesso no banco de dados.")

    execute_command(
        ctx,
        "admin.companies.icp",
        "R2" if icp_data else "R0",
        lambda: ctx.backend.admin_companies_icp(company_id=company_id, icp_data=icp_data, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@admin_companies_group.command("buttons")
@click.option("--id", "company_id", required=True, type=int, help="ID da empresa.")
@click.option("--action", default="list", type=click.Choice(["list", "add", "remove"]), help="Ação.")
@click.option("--label", default=None, type=str, help="Texto do botão CTA.")
@click.option("--url", default=None, type=str, help="Link do botão.")
@click.option("--button-type", default="whatsapp", type=str, help="Tipo do botão (whatsapp, quote, custom).")
@click.option("--button-id", default=None, type=int, help="ID do botão (para remoção).")
@click.option("--position", default=1, type=int, help="Posição visual.")
@click.option("--dry-run/--apply", default=True, help="Executar em modo preview ou aplicar mutação.")
@pass_ctx
def admin_companies_buttons_cmd(
    ctx: CliContext,
    company_id: int,
    action: str,
    label: Optional[str],
    url: Optional[str],
    button_type: Optional[str],
    button_id: Optional[int],
    position: int,
    dry_run: bool,
) -> None:
    """Gerencia botões CTA da empresa (company_buttons) [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Botões CTA da Empresa ID {company_id}")
        buttons = data.get("buttons", [])
        if buttons:
            headers = ["ID", "Label", "Tipo", "URL", "Posição", "Ativo"]
            rows = [[str(b["id"]), b["label"], b["button_type"], b["url"][:30], str(b["position"]), "Sim" if b["active"] else "Não"] for b in buttons]
            skin.table(headers, rows)
        else:
            skin.status("Ação / Status", f"{data.get('action')} — {'DRY-RUN' if dry_run else 'APLICADO'}")

    execute_command(
        ctx,
        "admin.companies.buttons",
        "R2" if action != "list" else "R0",
        lambda: ctx.backend.admin_companies_buttons(
            company_id=company_id, action=action, button_id=button_id, label=label,
            url=url, button_type=button_type, position=position, dry_run=dry_run
        ),
        render,
        dry_run=dry_run,
    )


# -------------------------------------------------------------------------
# ADMIN CATEGORIES COMMANDS
# -------------------------------------------------------------------------

@admin_categories_group.command("show")
@click.option("--id", "category_id", default=None, type=int, help="ID da categoria.")
@click.option("--slug", "slug", default=None, type=str, help="Slug ou seo_url.")
@pass_ctx
def admin_categories_show_cmd(ctx: CliContext, category_id: Optional[int], slug: Optional[str]) -> None:
    """Visão 360° da categoria + SEO Health Advisory (Indexability Policy) [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        det = data.get("details", {})
        skin.section(f"Categoria 360: {det.get('name')} (ID {det.get('id')})")
        skin.status("Slug / SEO URL", f"{det.get('slug')} / {det.get('seo_url')}")
        skin.status("Kind / Status", f"{det.get('kind')} / {det.get('status')} (Destaque: {det.get('featured')})")
        skin.status("Métricas", f"Empresas: {det.get('companies_count', 0)} | Produtos: {det.get('products_count', 0)} | Views: {det.get('views_count', 0)}")

        seo = data.get("seo_advisory", {})
        skin.section("SEO Health Advisory & Preview SERP (Shadow Mode)")
        idx_status = "Indexable (Elegível)" if seo.get("indexable") else "Hold / Thin (Bloqueada)"
        skin.status("Decisão de Indexação", idx_status)
        skin.status("Reason Codes", ", ".join(seo.get("reason_codes", [])))
        skin.status("Palavras na Descrição", str(seo.get("word_count", 0)))
        skin.status("FAQs Publicadas", str(seo.get("published_faqs_count", 0)))
        skin.status("Tipos de Soluções Ativos", str(seo.get("active_solution_types_count", 0)))
        skin.status("Empresas Ativas Elegíveis", str(seo.get("eligible_companies_count", 0)))
        skin.status("SERP Canonical URL", seo.get("serp_url_canonical") or "—")

        sols = data.get("solution_types", [])
        skin.section(f"Tipos de Soluções Cadastrados ({len(sols)})")
        if sols:
            headers = ["ID", "Nome", "Slug", "Família", "Ativo", "Destaque"]
            rows = [[str(s["id"]), s["name"][:30], s["slug"], s.get("technology_family") or "—", "Sim" if s["active"] else "Não", "Sim" if s["featured"] else "Não"] for s in sols]
            skin.table(headers, rows)
        else:
            skin.warning("Nenhum tipo de solução cadastrado. Use 'avalia admin categories solution-types --action seed_defaults' para popular.")

    execute_command(
        ctx,
        "admin.categories.show",
        "R0",
        lambda: ctx.backend.admin_categories_show(category_id=category_id, slug=slug),
        render,
    )


@admin_categories_group.command("upsert")
@click.option("--id", "category_id", default=None, type=int, help="ID da categoria (omitir para criar).")
@click.option("--name", default=None, type=str, help="Nome da categoria.")
@click.option("--slug", default=None, type=str, help="Slug canônico.")
@click.option("--description", default=None, type=str, help="Descrição longa SEO.")
@click.option("--short-desc", default=None, type=str, help="Descrição curta.")
@click.option("--kind", default="service", type=str, help="Tipo (service, product, financial).")
@click.option("--parent-id", default=None, type=int, help="ID da categoria pai.")
@click.option("--status", default="active", type=click.Choice(["active", "inactive", "archived"]), help="Status.")
@click.option("--featured/--not-featured", default=False, help="Destaque na home.")
@click.option("--reason", required=True, type=str, help="Justificativa da alteração.")
@click.option("--dry-run/--apply", default=True, help="Executar em modo preview ou aplicar mutação.")
@pass_ctx
def admin_categories_upsert_cmd(
    ctx: CliContext,
    category_id: Optional[int],
    name: Optional[str],
    slug: Optional[str],
    description: Optional[str],
    short_desc: Optional[str],
    kind: str,
    parent_id: Optional[int],
    status: str,
    featured: bool,
    reason: str,
    dry_run: bool,
) -> None:
    """Cria ou atualiza categoria com redirecionamento automático de SEO [R2]."""
    data = {
        "name": name,
        "slug": slug,
        "description": description,
        "short_description": short_desc,
        "kind": kind,
        "parent_id": parent_id,
        "status": status,
        "featured": featured,
    }

    def render(res: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Upsert Categoria ({DRY-RUN if dry_run else APLICADO})")
        skin.status("Nome / Slug", f"{res['name']} / {res['slug']}")
        skin.status("Status / Kind", f"{res['status']} / {res['kind']}")
        if not dry_run:
            skin.success("Categoria gravada com sucesso.")

    execute_command(
        ctx,
        "admin.categories.upsert",
        "R2",
        lambda: ctx.backend.admin_categories_upsert(
            category_id=category_id, data=data, reason=reason, dry_run=dry_run
        ),
        render,
        dry_run=dry_run,
    )


@admin_categories_group.command("unassign")
@click.option("--company-id", required=True, type=int, help="ID da empresa.")
@click.option("--category-id", required=True, type=int, help="ID da categoria.")
@click.option("--reason", required=True, type=str, help="Justificativa da desvinculação.")
@click.option("--dry-run/--apply", default=True, help="Executar em modo preview ou aplicar mutação.")
@pass_ctx
def admin_categories_unassign_cmd(
    ctx: CliContext, company_id: int, category_id: int, reason: str, dry_run: bool
) -> None:
    """Desvincula empresa de uma categoria em categories_companies [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Desvinculação Categoria-Empresa ({DRY-RUN if dry_run else APLICADO})")
        skin.status("Empresa ID", str(data["company_id"]))
        skin.status("Categoria ID", str(data["category_id"]))
        skin.status("Justificativa", data["reason"])
        if not dry_run:
            skin.success("Desvinculação concluída e contador atualizado.")

    execute_command(
        ctx,
        "admin.categories.unassign",
        "R2",
        lambda: ctx.backend.admin_categories_unassign(
            company_id=company_id, category_id=category_id, reason=reason, dry_run=dry_run
        ),
        render,
        dry_run=dry_run,
    )


@admin_categories_group.command("solution-types")
@click.option("--category-id", required=True, type=int, help="ID da categoria.")
@click.option("--action", default="list", type=click.Choice(["list", "seed_defaults", "create", "delete"]), help="Ação.")
@click.option("--name", default=None, type=str, help="Nome do tipo de solução.")
@click.option("--slug", default=None, type=str, help="Slug da solução.")
@click.option("--family", default=None, type=str, help="Família tecnológica.")
@click.option("--solution-id", default=None, type=int, help="ID da solução (para delete).")
@click.option("--dry-run/--apply", default=True, help="Executar em modo preview ou aplicar mutação.")
@pass_ctx
def admin_categories_solution_types_cmd(
    ctx: CliContext,
    category_id: int,
    action: str,
    name: Optional[str],
    slug: Optional[str],
    family: Optional[str],
    solution_id: Optional[int],
    dry_run: bool,
) -> None:
    """Gerencia tipos de soluções da categoria (category_solution_types) [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Tipos de Soluções da Categoria ID {category_id}")
        solutions = data.get("solutions", [])
        if solutions:
            headers = ["ID", "Nome", "Slug", "Família", "Ativo", "Destaque"]
            rows = [[str(s["id"]), s["name"][:30], s["slug"], s.get("technology_family") or "—", "Sim" if s["active"] else "Não", "Sim" if s["featured"] else "Não"] for s in solutions]
            skin.table(headers, rows)
        else:
            skin.status("Ação Executada", f"{data.get('action')} — {'DRY-RUN' if dry_run else 'APLICADO'}")
            if not dry_run:
                skin.success("Operação de tipos de soluções concluída.")

    execute_command(
        ctx,
        "admin.categories.solution-types",
        "R2" if action != "list" else "R0",
        lambda: ctx.backend.admin_categories_solution_types(
            category_id=category_id, action=action, name=name, slug=slug,
            technology_family=family, solution_id=solution_id, dry_run=dry_run
        ),
        render,
        dry_run=dry_run,
    )


@admin_categories_group.command("wizard-audit")
@click.option("--category-id", required=True, type=int, help="ID da categoria.")
@pass_ctx
def admin_categories_wizard_audit_cmd(ctx: CliContext, category_id: int) -> None:
    """Audita Lead Wizard e Lead Wizard Versions da categoria [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Lead Wizard Audit: Categoria {data.get('category_name')} (ID {data.get('category_id')})")
        lw = data.get("legacy_wizard")
        skin.status("Wizard Legado JSON", "Presente" if lw else "Ausente (usa padrão global)")
        vers = data.get("wizard_versions", [])
        skin.status("Versões Normalizadas", f"{len(vers)} versão(ões) registrada(s)")
        if vers:
            headers = ["ID", "Versão", "Template", "Status", "Escopo", "Atualizado"]
            rows = [[str(v["id"]), str(v["version_number"]), f"{v['template_key']}@{v['template_version']}", v["status"], v.get("scope_label") or "—", str(v.get("updated_at") or "")[:16]] for v in vers]
            skin.table(headers, rows)

    execute_command(
        ctx,
        "admin.categories.wizard-audit",
        "R0",
        lambda: ctx.backend.admin_categories_wizard_audit(category_id=category_id),
        render,
    )


@admin_categories_group.command("editorial-revisions")
@click.option("--category-id", required=True, type=int, help="ID da categoria.")
@click.option("--action", default="list", type=click.Choice(["list", "publish", "rollback"]), help="Ação.")
@click.option("--revision-id", default=None, type=int, help="ID da revisão.")
@click.option("--reason", default="", type=str, help="Justificativa da ação editorial.")
@click.option("--dry-run/--apply", default=True, help="Executar em modo preview ou aplicar mutação.")
@pass_ctx
def admin_categories_editorial_revisions_cmd(
    ctx: CliContext,
    category_id: int,
    action: str,
    revision_id: Optional[int],
    reason: str,
    dry_run: bool,
) -> None:
    """Gerencia revisões editoriais da categoria (publicação e rollback) [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Revisões Editoriais da Categoria ID {category_id}")
        revs = data.get("revisions", [])
        if revs:
            headers = ["ID", "Versão", "Status", "Motivo", "Publicado Em", "Data"]
            rows = [[str(r["id"]), str(r["version_number"]), r["status"], (r.get("change_reason") or "—")[:25], str(r.get("published_at") or "—")[:16], str(r.get("updated_at") or "")[:16]] for r in revs]
            skin.table(headers, rows)
        else:
            skin.status("Ação Executada", f"{data.get('action')} — {'DRY-RUN' if dry_run else 'APLICADO'}")
            if not dry_run:
                skin.success("Revisão editorial atualizada com sucesso.")

    execute_command(
        ctx,
        "admin.categories.editorial-revisions",
        "R2" if action != "list" else "R0",
        lambda: ctx.backend.admin_categories_editorial_revisions(
            category_id=category_id, action=action, revision_id=revision_id, reason=reason, dry_run=dry_run
        ),
        render,
        dry_run=dry_run,
    )


# -------------------------------------------------------------------------
# ADMIN PRODUCTS COMMANDS
# -------------------------------------------------------------------------

@admin_products_group.command("list")
@click.option("--category-id", default=None, type=int, help="Filtrar por categoria.")
@click.option("--status", default=None, type=str, help="Filtrar por status.")
@click.option("--brand-id", default=None, type=int, help="Filtrar por marca.")
@click.option("--limit", default=50, show_default=True, type=int, help="Limite de produtos.")
@pass_ctx
def admin_products_list_cmd(
    ctx: CliContext,
    category_id: Optional[int],
    status: Optional[str],
    brand_id: Optional[int],
    limit: int,
) -> None:
    """Listagem de produtos do catálogo mestre com filtros ActiveAdmin [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Produtos do Catálogo (Total: {data.get('total_count', 0)})")
        products = data.get("products", [])
        if not products:
            skin.warning("Nenhum produto encontrado com os filtros selecionados.")
            return

        headers = ["ID", "Nome do Produto", "SKU", "Preço Ref.", "Status", "Marca", "Empresas", "Ofertas"]
        rows = []
        for p in products:
            price_str = f"R$ {float(p.get('price') or 0):,.2f}"
            rows.append([
                str(p["id"]),
                p["name"][:30],
                p.get("sku") or "—",
                price_str,
                p.get("status") or "active",
                p.get("brand_name") or "—",
                str(p.get("linked_companies_count", 0)),
                str(p.get("offers_count", 0)),
            ])
        skin.table(headers, rows)

    execute_command(
        ctx,
        "admin.products.list",
        "R0",
        lambda: ctx.backend.admin_products_list(
            category_id=category_id, status=status, brand_id=brand_id, limit=limit
        ),
        render,
    )


@admin_products_group.command("get")
@click.option("--id", "product_id", default=None, type=int, help="ID do produto.")
@click.option("--sku", default=None, type=str, help="SKU do produto.")
@pass_ctx
def admin_products_get_cmd(ctx: CliContext, product_id: Optional[int], sku: Optional[str]) -> None:
    """Detalhes completos do produto do catálogo [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Produto: {data.get('name')} (ID {data.get('id')})")
        skin.status("SKU / Marca", f"{data.get('sku') or '—'} / {data.get('brand_name') or '—'}")
        skin.status("Preço de Referência", f"R$ {float(data.get('price') or 0):,.2f} ({data.get('price_mode') or 'fixed'})")
        skin.status("Estoque / Status", f"{data.get('stock') or 0} unidades / {data.get('status')} (Destaque={data.get('featured')})")
        cats = [c["name"] for c in data.get("categories", [])]
        skin.status("Categorias", ", ".join(cats) if cats else "Nenhuma")
        if data.get("short_description"):
            skin.status("Descrição Curta", data["short_description"])

    execute_command(
        ctx,
        "admin.products.get",
        "R0",
        lambda: ctx.backend.admin_products_get(product_id=product_id, sku=sku),
        render,
    )


@admin_products_group.command("create")
@click.option("--name", required=True, type=str, help="Nome comercial do produto.")
@click.option("--sku", required=True, type=str, help="Código SKU único.")
@click.option("--price", default=0.0, type=float, help="Preço de referência.")
@click.option("--stock", default=0, type=int, help="Estoque inicial.")
@click.option("--status", default="active", type=click.Choice(["active", "inactive", "draft"]), help="Status.")
@click.option("--price-mode", default="fixed", type=str, help="Modo de preço (fixed, quote, range).")
@click.option("--image-url", default=None, type=str, help="URL da imagem principal.")
@click.option("--brand-id", default=None, type=int, help="ID da marca fabricante.")
@click.option("--category-ids", default="", type=str, help="IDs de categorias separados por vírgula.")
@click.option("--reason", required=True, type=str, help="Justificativa da criação.")
@click.option("--dry-run/--apply", default=True, help="Executar em modo preview ou aplicar mutação.")
@pass_ctx
def admin_products_create_cmd(
    ctx: CliContext,
    name: str,
    sku: str,
    price: float,
    stock: int,
    status: str,
    price_mode: str,
    image_url: Optional[str],
    brand_id: Optional[int],
    category_ids: str,
    reason: str,
    dry_run: bool,
) -> None:
    """Cria produto no catálogo mestre (ActiveAdmin form parity) [R2]."""
    cat_id_list = [int(c.strip()) for c in category_ids.split(",") if c.strip().isdigit()]
    data = {
        "name": name,
        "sku": sku,
        "price": price,
        "stock": stock,
        "status": status,
        "price_mode": price_mode,
        "image_url": image_url,
        "brand_id": brand_id,
        "category_ids": cat_id_list,
    }

    def render(res: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Criação de Produto ({DRY-RUN if dry_run else APLICADO})")
        skin.status("Nome / SKU", f"{res['name']} / {res['sku']}")
        skin.status("Preço / Estoque", f"R$ {res['price']:,.2f} / {res['stock']} un")
        if not dry_run:
            skin.success("Produto criado no catálogo com sucesso.")

    execute_command(
        ctx,
        "admin.products.create",
        "R2",
        lambda: ctx.backend.admin_products_create(data=data, reason=reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@admin_products_group.command("update")
@click.option("--id", "product_id", required=True, type=int, help="ID do produto.")
@click.option("--name", default=None, type=str, help="Nome do produto.")
@click.option("--sku", default=None, type=str, help="SKU.")
@click.option("--price", default=None, type=float, help="Preço de referência.")
@click.option("--stock", default=None, type=int, help="Estoque.")
@click.option("--status", default=None, type=click.Choice(["active", "inactive", "archived"]), help="Status.")
@click.option("--featured/--not-featured", default=None, help="Destaque.")
@click.option("--reason", required=True, type=str, help="Justificativa da alteração.")
@click.option("--dry-run/--apply", default=True, help="Executar em modo preview ou aplicar mutação.")
@pass_ctx
def admin_products_update_cmd(
    ctx: CliContext,
    product_id: int,
    name: Optional[str],
    sku: Optional[str],
    price: Optional[float],
    stock: Optional[int],
    status: Optional[str],
    featured: Optional[bool],
    reason: str,
    dry_run: bool,
) -> None:
    """Atualiza campos do produto no catálogo [R2]."""
    data: Dict[str, Any] = {}
    if name: data["name"] = name
    if sku: data["sku"] = sku
    if price is not None: data["price"] = price
    if stock is not None: data["stock"] = stock
    if status: data["status"] = status
    if featured is not None: data["featured"] = featured

    def render(res: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Atualização de Produto ({DRY-RUN if dry_run else APLICADO})")
        skin.status("Produto", f"{res['product_name']} (ID {res['product_id']})")
        skin.status("Campos Atualizados", json.dumps(res["fields_to_update"], ensure_ascii=False))
        if not dry_run:
            skin.success("Produto atualizado com sucesso no catálogo.")

    execute_command(
        ctx,
        "admin.products.update",
        "R2",
        lambda: ctx.backend.admin_products_update(
            product_id=product_id, data=data, reason=reason, dry_run=dry_run
        ),
        render,
        dry_run=dry_run,
    )


@admin_products_group.command("archive")
@click.option("--id", "product_id", required=True, type=int, help="ID do produto.")
@click.option("--reason", required=True, type=str, help="Justificativa do arquivamento.")
@click.option("--dry-run/--apply", default=True, help="Executar em modo preview ou aplicar mutação.")
@pass_ctx
def admin_products_archive_cmd(
    ctx: CliContext, product_id: int, reason: str, dry_run: bool
) -> None:
    """Arquiva produto do catálogo [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Arquivamento de Produto ({DRY-RUN if dry_run else APLICADO})")
        skin.status("Produto", f"{data['product_name']} (ID {data['product_id']})")
        skin.status("Novo Status", data["new_status"])
        if not dry_run:
            skin.success("Produto arquivado com sucesso.")

    execute_command(
        ctx,
        "admin.products.archive",
        "R2",
        lambda: ctx.backend.admin_products_archive(product_id=product_id, reason=reason, dry_run=dry_run),
        render,
        dry_run=dry_run,
    )


@admin_products_group.command("overview-360")
@click.option("--id", "product_id", required=True, type=int, help="ID do produto.")
@pass_ctx
def admin_products_overview_360_cmd(ctx: CliContext, product_id: int) -> None:
    """Visão agregada de Produto 360 (ActiveAdmin app/admin/product_360.rb) [R0]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        p = data.get("product", {})
        skin.section(f"Produto 360: {p.get('name')} (ID {p.get('id')})")
        skin.status("SKU / Marca", f"{p.get('sku') or '—'} / {p.get('brand_name') or '—'}")
        skin.status("Preço de Referência", f"R$ {float(p.get('price') or 0):,.2f}")

        comps = data.get("linked_companies", [])
        skin.section(f"Empresas Vinculadas ({len(comps)})")
        if comps:
            headers = ["ID", "Empresa", "UF/Cidade", "Papel", "Autorizada", "Status"]
            rows = [[str(c["company_id"]), c["company_name"][:25], f"{c.get('state') or '—'}/{c.get('city') or '—'}", c["relationship_type"], "Sim" if c["authorized"] else "Não", c["status"]] for c in comps]
            skin.table(headers, rows)
        else:
            skin.warning("Nenhuma empresa comercial vinculada a este produto.")

        offers = data.get("offers", [])
        skin.section(f"Ofertas Comerciais Ativas ({len(offers)})")
        if offers:
            headers = ["ID", "Empresa", "Preço Oferta", "Estoque", "Prazo (Dias)", "Instalação"]
            rows = [[str(o["id"]), o["company_name"][:25], f"R$ {float(o['price']):,.2f}", str(o["stock"]), str(o.get("lead_time_days") or "—"), "Sim" if o["installation_available"] else "Não"] for o in offers]
            skin.table(headers, rows)
        else:
            skin.warning("Nenhuma oferta comercial registrada para este produto.")

    execute_command(
        ctx,
        "admin.products.overview-360",
        "R0",
        lambda: ctx.backend.admin_products_overview_360(product_id=product_id),
        render,
    )


@admin_products_group.command("offers")
@click.option("--product-id", required=True, type=int, help="ID do produto.")
@click.option("--action", default="list", type=click.Choice(["list", "create", "archive"]), help="Ação.")
@click.option("--company-id", default=None, type=int, help="ID da empresa.")
@click.option("--price", default=None, type=float, help="Preço ofertado.")
@click.option("--stock", default=None, type=int, help="Estoque disponível.")
@click.option("--lead-time", default=None, type=int, help="Prazo de entrega em dias.")
@click.option("--installation/--no-installation", default=False, help="Instalação inclusa.")
@click.option("--offer-id", default=None, type=int, help="ID da oferta (para archive).")
@click.option("--dry-run/--apply", default=True, help="Executar em modo preview ou aplicar mutação.")
@pass_ctx
def admin_products_offers_cmd(
    ctx: CliContext,
    product_id: int,
    action: str,
    company_id: Optional[int],
    price: Optional[float],
    stock: Optional[int],
    lead_time: Optional[int],
    installation: bool,
    offer_id: Optional[int],
    dry_run: bool,
) -> None:
    """Gerencia ofertas comerciais do produto (app/admin/product_offers.rb) [R2]."""

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Ofertas Comerciais do Produto ID {product_id}")
        offers = data.get("offers", [])
        if offers:
            headers = ["ID", "Empresa", "Preço", "Estoque", "Prazo", "Instalação", "Status"]
            rows = [[str(o["id"]), o["company_name"][:25], f"R$ {float(o['price']):,.2f}", str(o["stock"]), f"{o.get('lead_time_days') or '—'} d", "Sim" if o["installation_available"] else "Não", o["status"]] for o in offers]
            skin.table(headers, rows)
        else:
            skin.status("Ação Executada", f"{data.get('action')} — {'DRY-RUN' if dry_run else 'APLICADO'}")
            if not dry_run:
                skin.success("Oferta comercial salva com sucesso.")

    execute_command(
        ctx,
        "admin.products.offers",
        "R2" if action != "list" else "R0",
        lambda: ctx.backend.admin_products_offers(
            product_id=product_id, action=action, company_id=company_id, price=price,
            stock=stock, lead_time_days=lead_time, installation_available=installation,
            offer_id=offer_id, dry_run=dry_run
        ),
        render,
        dry_run=dry_run,
    )


# -------------------------------------------------------------------------
# ADMIN PRODUCTS MEDIA SUBCOMMANDS (Enterprise Media / ActiveStorage)
# -------------------------------------------------------------------------

@admin_products_group.group("media")
def admin_products_media_group() -> None:
    """Enterprise Media & ActiveStorage digital asset management for products [R0/R2]."""
    pass


@admin_products_media_group.command("list")
@click.option("--product-id", default=None, type=int, help="Filtrar anexos por ID do produto.")
@pass_ctx
def admin_products_media_list_cmd(ctx: CliContext, product_id: Optional[int]) -> None:
    """Listar anexos do ActiveStorage e URLs dos produtos [R0]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Enterprise Media: Anexos ActiveStorage de Produtos")
        skin.status("Total de Anexos", str(data.get("total_attachments", 0)))
        if data.get("product_id"):
            skin.status("Filtro Produto", f"ID #{data.get('product_id')}")

        atts = data.get("attachments", [])
        if not atts:
            skin.warning("Nenhum anexo de imagem encontrado no ActiveStorage para os critérios.")
        else:
            headers = ["ID Anexo", "ID Prod", "Produto", "SKU", "Arquivo", "Tamanho", "Principal?", "Criado em"]
            rows = [
                [
                    str(a.get("attachment_id")),
                    str(a.get("product_id")),
                    (a.get("product_name") or "—")[:20],
                    a.get("product_sku") or "—",
                    (a.get("filename") or "—")[:25],
                    a.get("formatted_size") or "—",
                    "★ SIM" if a.get("is_primary") else "Não",
                    str(a.get("created_at") or "")[:10],
                ]
                for a in atts
            ]
            skin.table(headers, rows)

    execute_command(
        ctx,
        "admin.products.media.list",
        "R0",
        lambda: ctx.backend.admin_products_media_list(product_id=product_id),
        render,
    )


@admin_products_media_group.command("get")
@click.option("--attachment-id", required=True, type=int, help="ID do anexo em active_storage_attachments.")
@pass_ctx
def admin_products_media_get_cmd(ctx: CliContext, attachment_id: int) -> None:
    """Inspecionar metadados detalhados de blob e anexo do ActiveStorage [R0]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Enterprise Media Inspector: Anexo #{data.get('attachment_id')}")
        skin.status("Produto", f"#{data.get('product_id')} — {data.get('product_name')} (SKU: {data.get('product_sku')})")
        skin.status("Arquivo", f"{data.get('filename')} ({data.get('formatted_size')})")
        skin.status("MIME Type", data.get("content_type") or "—")
        skin.status("Serviço de Storage", data.get("service_name") or "—")
        skin.status("Spaces Key", data.get("blob_key") or "—")
        skin.status("URL Direta Spaces", data.get("direct_url") or "—")
        skin.status("Imagem Principal?", "★ SIM" if data.get("is_primary") else "Não")
        skin.status("Checksum (MD5)", data.get("checksum") or "—")
        skin.status("Data de Criação", str(data.get("attached_at") or "—"))

    execute_command(
        ctx,
        "admin.products.media.get",
        "R0",
        lambda: ctx.backend.admin_products_media_get(attachment_id=attachment_id),
        render,
    )


@admin_products_media_group.command("upload")
@click.option("--product-id", required=True, type=int, help="ID do produto.")
@click.option("--file", "file_path", required=True, type=click.Path(exists=True), help="Caminho do arquivo local (JPG, PNG, WEBP).")
@click.option("--set-primary", is_flag=True, default=False, help="Definir como imagem principal (image_url).")
@click.option("--reason", default="", help="Motivo da alteração (obrigatório em modo --apply, min 10 chars).")
@click.option("--dry-run/--apply", default=True, help="Simular (--dry-run) ou aplicar alteração (--apply).")
@pass_ctx
def admin_products_media_upload_cmd(
    ctx: CliContext,
    product_id: int,
    file_path: str,
    set_primary: bool,
    reason: str,
    dry_run: bool,
) -> None:
    """Upload de imagem local para DigitalOcean Spaces e anexo no ActiveStorage [R2]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Enterprise Media Upload: Produto #{data.get('product_id')} — {data.get('product_name')}")
        skin.status("Arquivo", f"{data.get('filename')} ({data.get('formatted_size')})")
        skin.status("MIME Type", data.get("content_type") or "—")
        skin.status("Slots Disponíveis", f"{data.get('current_image_count')}/{data.get('max_allowed')} (Restantes: {data.get('slots_remaining')})")
        skin.status("Definir Primária?", "SIM" if data.get("set_primary") else "Não")
        skin.status("Spaces Key", data.get("key") or "—")
        skin.status("URL Direta", data.get("direct_url") or "—")
        skin.status("Execução", "DRY-RUN (Simulação)" if dry_run else "APLICADO COM SUCESSO")
        if not dry_run:
            skin.success("Upload concluído e anexo ActiveStorage registrado.")

    execute_command(
        ctx,
        "admin.products.media.upload",
        "R2",
        lambda: ctx.backend.admin_products_media_upload(
            product_id=product_id,
            file_path=file_path,
            set_primary=set_primary,
            reason=reason,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@admin_products_media_group.command("import-url")
@click.option("--product-id", required=True, type=int, help="ID do produto.")
@click.option("--url", required=True, type=str, help="URL pública da imagem.")
@click.option("--set-primary/--no-set-primary", default=True, help="Definir como imagem principal do produto.")
@click.option("--reason", default="", help="Motivo da importação (obrigatório em modo --apply, min 10 chars).")
@click.option("--dry-run/--apply", default=True, help="Simular (--dry-run) ou aplicar importação (--apply).")
@pass_ctx
def admin_products_media_import_url_cmd(
    ctx: CliContext,
    product_id: int,
    url: str,
    set_primary: bool,
    reason: str,
    dry_run: bool,
) -> None:
    """Baixar imagem de URL externa, persistir no Spaces e vincular ao produto [R2]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Enterprise Media Import URL: Produto #{data.get('product_id')} — {data.get('product_name')}")
        skin.status("URL Origem", data.get("source_url") or "—")
        skin.status("Arquivo Inferido", data.get("inferred_filename") or "—")
        skin.status("Definir Primária?", "SIM" if data.get("set_primary") else "Não")
        skin.status("Slots Disponíveis", f"{data.get('current_image_count')}/{data.get('max_allowed')} (Restantes: {data.get('slots_remaining')})")
        skin.status("Execução", "DRY-RUN (Simulação)" if dry_run else "APLICADO COM SUCESSO")
        if not dry_run:
            skin.success(f"Imagem baixada, gravada no Spaces ({data.get('key')}) e anexada ao produto.")

    execute_command(
        ctx,
        "admin.products.media.import-url",
        "R2",
        lambda: ctx.backend.admin_products_media_import_url(
            product_id=product_id,
            url=url,
            set_primary=set_primary,
            reason=reason,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@admin_products_media_group.command("bulk-upload")
@click.option("--dir", "dir_path", required=True, type=click.Path(exists=True, file_okay=False, dir_okay=True), help="Diretório com imagens locais.")
@click.option("--match-by", type=click.Choice(["sku", "id"], case_sensitive=False), default="sku", show_default=True, help="Método de correspondência com o catálogo.")
@click.option("--set-primary", is_flag=True, default=False, help="Definir imagens carregadas como primárias.")
@click.option("--reason", default="", help="Motivo do upload em massa (obrigatório em modo --apply).")
@click.option("--dry-run/--apply", default=True, help="Simular correspondências (--dry-run) ou enviar (--apply).")
@pass_ctx
def admin_products_media_bulk_upload_cmd(
    ctx: CliContext,
    dir_path: str,
    match_by: str,
    set_primary: bool,
    reason: str,
    dry_run: bool,
) -> None:
    """Varredura de pasta, matching por SKU/ID e upload em lote de imagens [R2]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Enterprise Media Bulk Upload: {data.get('dir_path')}")
        skin.status("Arquivos Encontrados", str(data.get("total_files_found", 0)))
        skin.status("Correspondências Encontradas", str(data.get("matched_files", 0)))
        skin.status("Elegíveis para Upload", str(data.get("eligible_for_upload", 0)))
        skin.status("Não Identificados", str(data.get("unmatched_files", 0)))
        skin.status("Modo", "DRY-RUN (Simulação)" if dry_run else f"APLICADO ({data.get('uploaded_count', 0)} enviados)")

        matches = data.get("matches", [])
        if matches:
            headers = ["Arquivo", "ID Prod", "SKU", "Produto", "Slots", "Elegível?"]
            rows = [
                [
                    m.get("filename")[:25],
                    str(m.get("product_id")),
                    m.get("product_sku") or "—",
                    (m.get("product_name") or "—")[:20],
                    f"{m.get('current_count')}/{m.get('limit')}",
                    "✓ SIM" if m.get("eligible") else "BLOQUEADO",
                ]
                for m in matches
            ]
            skin.table(headers, rows)

    execute_command(
        ctx,
        "admin.products.media.bulk-upload",
        "R2",
        lambda: ctx.backend.admin_products_media_bulk_upload(
            dir_path=dir_path,
            match_by=match_by,
            set_primary=set_primary,
            reason=reason,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@admin_products_media_group.command("remove")
@click.option("--attachment-id", required=True, type=int, help="ID do anexo a remover.")
@click.option("--reason", default="", help="Motivo da remoção (obrigatório em modo --apply).")
@click.option("--dry-run/--apply", default=True, help="Simular (--dry-run) ou remover anexo (--apply).")
@pass_ctx
def admin_products_media_remove_cmd(
    ctx: CliContext,
    attachment_id: int,
    reason: str,
    dry_run: bool,
) -> None:
    """Remover anexo de imagem do produto e purgar blob órfão do Spaces [R2]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Enterprise Media Removal: Anexo #{data.get('attachment_id')}")
        skin.status("Produto", f"#{data.get('product_id')} — {data.get('product_name')}")
        skin.status("Arquivo", data.get("filename") or "—")
        skin.status("Spaces Key", data.get("blob_key") or "—")
        skin.status("Blob Órfão (Expurgar do Spaces)?", "SIM" if data.get("is_orphan_after_delete") else "NÃO (compartilhado)")
        skin.status("Execução", "DRY-RUN (Simulação)" if dry_run else "REMOVIDO COM SUCESSO")
        if not dry_run:
            skin.success("Anexo ActiveStorage removido com sucesso.")

    execute_command(
        ctx,
        "admin.products.media.remove",
        "R2",
        lambda: ctx.backend.admin_products_media_remove(
            attachment_id=attachment_id,
            reason=reason,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@admin_products_media_group.command("primary")
@click.option("--product-id", required=True, type=int, help="ID do produto.")
@click.option("--attachment-id", required=True, type=int, help="ID do anexo a promover como principal.")
@click.option("--reason", default="", help="Motivo da definição da imagem principal.")
@click.option("--dry-run/--apply", default=True, help="Simular (--dry-run) ou aplicar (--apply).")
@pass_ctx
def admin_products_media_primary_cmd(
    ctx: CliContext,
    product_id: int,
    attachment_id: int,
    reason: str,
    dry_run: bool,
) -> None:
    """Definir imagem anexa específica como imagem principal (image_url) do produto [R2]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(f"Enterprise Media Primary Image: Produto #{data.get('product_id')}")
        skin.status("Anexo Promovido", f"#{data.get('attachment_id')} — {data.get('filename')}")
        skin.status("URL Anterior", (data.get("old_image_url") or "—")[:40])
        skin.status("Nova URL Principal", data.get("new_image_url") or "—")
        skin.status("Execução", "DRY-RUN (Simulação)" if dry_run else "APLICADO COM SUCESSO")
        if not dry_run:
            skin.success("Coluna image_url do produto atualizada com sucesso.")

    execute_command(
        ctx,
        "admin.products.media.primary",
        "R2",
        lambda: ctx.backend.admin_products_media_primary(
            product_id=product_id,
            attachment_id=attachment_id,
            reason=reason,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@admin_products_media_group.command("optimize")
@click.option("--product-id", default=None, type=int, help="Filtrar por ID do produto ou auditar todo o catálogo.")
@pass_ctx
def admin_products_media_optimize_cmd(ctx: CliContext, product_id: Optional[int]) -> None:
    """Auditar imagens e calcular economia potencial de conversão WebP e compressão [R0]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Enterprise Media Optimizer: Auditoria de Compressão e Formato")
        skin.status("Imagens Analisadas", str(data.get("total_images_scanned", 0)))
        skin.status("Candidatas à Otimização", str(data.get("optimization_candidates_count", 0)))
        skin.status("Economia Potencial de Armazenamento", f"{data.get('potential_storage_saved_mb', 0)} MB")

        cands = data.get("candidates", [])
        if not cands:
            skin.success("Todas as imagens analisadas estão em formatos otimizados.")
        else:
            headers = ["ID Anexo", "ID Prod", "Produto", "Arquivo", "Tamanho", "Economia Est.", "Diagnóstico"]
            rows = [
                [
                    str(c.get("attachment_id")),
                    str(c.get("product_id")),
                    (c.get("product_name") or "—")[:18],
                    (c.get("filename") or "—")[:20],
                    c.get("formatted_size") or "—",
                    f"{c.get('estimated_savings_kb')} KB",
                    "; ".join(c.get("issues", [])),
                ]
                for c in cands
            ]
            skin.table(headers, rows)

    execute_command(
        ctx,
        "admin.products.media.optimize",
        "R0",
        lambda: ctx.backend.admin_products_media_optimize(product_id=product_id),
        render,
    )


@admin_products_media_group.command("duplicates")
@pass_ctx
def admin_products_media_duplicates_cmd(ctx: CliContext) -> None:
    """Detectar imagens idênticas em produtos por checksum MD5 no ActiveStorage [R0]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Enterprise Media Duplicates: Detecção por Checksum MD5")
        skin.status("Clusters Duplicados", str(data.get("duplicate_clusters_count", 0)))
        skin.status("Armazenamento Desperdiçado", f"{data.get('wasted_storage_mb', 0)} MB")

        clusters = data.get("clusters", [])
        if not clusters:
            skin.success("Nenhuma duplicidade de imagem encontrada no ActiveStorage de produtos.")
        else:
            headers = ["MD5 Checksum", "Arquivo", "Tamanho", "Ocorrências", "Produtos"]
            rows = []
            for cl in clusters:
                apps = cl.get("appearances", [])
                prods_summary = ", ".join([f"#{a.get('product_id')} ({a.get('sku') or 'sem sku'})" for a in apps[:3]])
                rows.append([
                    (cl.get("checksum") or "—")[:16],
                    (cl.get("filename") or "—")[:22],
                    f"{cl.get('byte_size', 0) / 1024:.1f} KB",
                    str(cl.get("attachment_count", 0)),
                    prods_summary,
                ])
            skin.table(headers, rows)

    execute_command(
        ctx,
        "admin.products.media.duplicates",
        "R0",
        lambda: ctx.backend.admin_products_media_duplicates(),
        render,
    )


@admin_products_media_group.command("missing")
@pass_ctx
def admin_products_media_missing_cmd(ctx: CliContext) -> None:
    """Auditar produtos sem nenhuma imagem cadastrada (ActiveStorage ou URL) [R0]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Enterprise Media Missing Audit: Catálogo de Produtos")
        skin.status("Total de Produtos", str(data.get("total_products", 0)))
        skin.status("Com Mídia", str(data.get("covered_products", 0)))
        skin.status("Sem Mídia", str(data.get("missing_products", 0)))
        skin.status("Taxa de Cobertura Visual", f"{data.get('coverage_percentage', 0)}%")

        missing = data.get("missing", [])
        if not missing:
            skin.success("Excelente! 100% dos produtos do catálogo possuem imagens cadastradas.")
        else:
            headers = ["ID Prod", "Nome do Produto", "SKU", "Status", "Empresa"]
            rows = [
                [
                    str(m.get("id")),
                    (m.get("name") or "—")[:30],
                    m.get("sku") or "—",
                    m.get("status") or "—",
                    (m.get("company_name") or "—")[:20],
                ]
                for m in missing
            ]
            skin.table(headers, rows)

    execute_command(
        ctx,
        "admin.products.media.missing",
        "R0",
        lambda: ctx.backend.admin_products_media_missing(),
        render,
    )


@admin_products_media_group.command("doctor")
@pass_ctx
def admin_products_media_doctor_cmd(ctx: CliContext) -> None:
    """Diagnóstico de saúde da infraestrutura ActiveStorage, Spaces e cobertura [R0]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Enterprise Media Doctor: ActiveStorage & Spaces Infrastructure")
        skin.status("Status Geral", data.get("status", "HEALTHY"))
        skin.status("Bucket Spaces", f"{data.get('spaces_bucket')} ({data.get('spaces_region')})")
        skin.status("Total de Blobs", str(data.get("total_blobs", 0)))
        skin.status("Total de Anexos", str(data.get("total_attachments", 0)))
        skin.status("Blobs Órfãos", str(data.get("orphan_blobs", 0)))
        skin.status("Cobertura Produtos", f"{data.get('product_media_coverage_pct', 0)}% ({data.get('products_with_media')}/{data.get('products_total')})")
        skin.status("Cobertura Logos Empresas", f"{data.get('company_logo_coverage_pct', 0)}% ({data.get('companies_with_logo')}/{data.get('companies_total')})")

        services = data.get("services", [])
        if services:
            headers = ["Serviço", "Blobs", "Armazenamento"]
            rows = [
                [
                    s.get("service_name") or "—",
                    str(s.get("count", 0)),
                    f"{(s.get('bytes') or 0) / (1024*1024):.2f} MB",
                ]
                for s in services
            ]
            skin.table(headers, rows)

        recs = data.get("recommendations", [])
        if recs:
            skin.status("Recomendações", "")
            for r in recs:
                skin.warning(f"• {r}")
        else:
            skin.success("Nenhuma anomalia de mídia ou ActiveStorage detectada.")

    execute_command(
        ctx,
        "admin.products.media.doctor",
        "R0",
        lambda: ctx.backend.admin_products_media_doctor(),
        render,
    )



@admin_products_media_group.command("import-csv")
@click.option("--file", "--csv-path", "csv_path", required=True, type=click.Path(exists=True), help="Caminho do arquivo CSV de mapeamento.")
@click.option("--reason", default="", help="Motivo da importação em massa [R2].")
@click.option("--dry-run/--apply", default=True, help="Executar em modo simulação (padrão) ou aplicar mutação.")
@pass_ctx
def admin_products_media_import_csv_cmd(
    ctx: CliContext,
    csv_path: str,
    reason: str,
    dry_run: bool,
) -> None:
    """Importar fotos em lote mapeadas em planilha CSV para produtos [R2]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Enterprise Media: Importação em Lote via Planilha CSV")
        skin.status("Arquivo CSV", data.get("csv_path", ""))
        skin.status("Linhas Totais", str(data.get("total_rows", 0)))
        skin.status("Linhas Válidas", str(len(data.get("valid_rows", []))))
        skin.status("Modo de Execução", "SIMULAÇÃO (DRY-RUN)" if not data.get("applied") else "APLICADO EM PRODUÇÃO")

        valid = data.get("valid_rows", [])
        if valid:
            headers = ["Linha", "ID Prod", "SKU", "Origem", "Primária?", "Alt Text"]
            rows = [
                [
                    str(v.get("line")),
                    str(v.get("product_id") or "—"),
                    v.get("sku") or "—",
                    (v.get("url_or_path") or "—")[:35],
                    "Sim" if v.get("set_primary") else "Não",
                    (v.get("alt_text") or "—")[:20],
                ]
                for v in valid[:10]
            ]
            skin.table(headers, rows)
            if len(valid) > 10:
                skin.status("Mais linhas...", f"+{len(valid) - 10} itens válidos a importar")

        if data.get("applied"):
            skin.status("Sucessos", str(data.get("success_count", 0)))
            skin.status("Erros", str(data.get("error_count", 0)))
            skin.success("Importação de CSV concluída com sucesso!")
        else:
            skin.warning("Planejamento validado com sucesso. Para persistir no catálogo, execute com '--apply --reason '<motivo>''.")

    execute_command(
        ctx,
        "admin.products.media.import-csv",
        "R2",
        lambda: ctx.backend.admin_products_media_import_csv(
            csv_path=csv_path,
            reason=reason,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@admin_products_media_group.command("replace")
@click.argument("product_id", type=int)
@click.argument("attachment_id", type=int)
@click.option("--file", "file_path", default=None, help="Caminho do novo arquivo local.")
@click.option("--url", "url", default=None, help="URL da nova imagem oficial.")
@click.option("--reason", default="", help="Motivo da substituição da imagem [R2].")
@click.option("--dry-run/--apply", default=True, help="Executar em modo simulação (padrão) ou aplicar mutação.")
@pass_ctx
def admin_products_media_replace_cmd(
    ctx: CliContext,
    product_id: int,
    attachment_id: int,
    file_path: Optional[str],
    url: Optional[str],
    reason: str,
    dry_run: bool,
) -> None:
    """Substituir imagem existente do produto por nova foto local ou URL [R2]."""
    source = (file_path or url or "").strip()
    if not source:
        raise click.UsageError("É necessário especificar --file <caminho> ou --url <link>.")

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Enterprise Media: Substituição de Imagem no Catálogo")
        skin.status("Produto", f"#{data.get('product_id')} - {data.get('product_name')}")
        skin.status("Anexo Substituído", f"ID #{data.get('attachment_id')} (Blob #{data.get('old_blob_id')})")
        skin.status("Arquivo Anterior", data.get("old_filename", "—"))
        skin.status("Nova Origem", data.get("new_source", "—"))
        if data.get("applied"):
            skin.status("Novo Key Spaces", data.get("new_key", "—"))
            skin.status("URL Pública", data.get("new_direct_url", "—"))
            skin.status("Tamanho", f"{data.get('new_byte_size', 0) / 1024:.1f} KB")
            skin.success("Imagem substituída com sucesso no ActiveStorage!")
        else:
            skin.warning("Planejamento validado com sucesso. Para persistir no catálogo, execute com '--apply --reason '<motivo>''.")

    execute_command(
        ctx,
        "admin.products.media.replace",
        "R2",
        lambda: ctx.backend.admin_products_media_replace(
            product_id=product_id,
            attachment_id=attachment_id,
            file_path_or_url=source,
            reason=reason,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@admin_products_media_group.command("reorder")
@click.argument("product_id", type=int)
@click.option("--order", required=True, help="Lista de IDs de anexos ordenados separados por vírgula (ex: 465,335).")
@click.option("--reason", default="", help="Motivo da reordenação da galeria [R2].")
@click.option("--dry-run/--apply", default=True, help="Executar em modo simulação (padrão) ou aplicar mutação.")
@pass_ctx
def admin_products_media_reorder_cmd(
    ctx: CliContext,
    product_id: int,
    order: str,
    reason: str,
    dry_run: bool,
) -> None:
    """Reordenar galeria de fotos do produto e definir nova foto de capa [R2]."""
    try:
        att_ids = [int(x.strip()) for x in order.split(",") if x.strip()]
    except ValueError:
        raise click.UsageError("--order deve conter números inteiros separados por vírgula.")

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Enterprise Media: Reordenação da Galeria do Produto")
        skin.status("Produto ID", str(data.get("product_id")))
        skin.status("Nova Capa (Principal)", data.get("new_primary_url") or "—")

        order_list = data.get("new_order", [])
        if order_list:
            headers = ["Posição", "ID Anexo", "Arquivo", "Key Spaces"]
            rows = [
                [
                    str(o.get("position")),
                    str(o.get("attachment_id")),
                    o.get("filename") or "—",
                    (o.get("key") or "—")[:20],
                ]
                for o in order_list
            ]
            skin.table(headers, rows)

        if data.get("applied"):
            skin.success("Galeria reordenada e capa atualizada com sucesso no banco de dados!")
        else:
            skin.warning("Planejamento validado com sucesso. Para persistir no catálogo, execute com '--apply --reason '<motivo>''.")

    execute_command(
        ctx,
        "admin.products.media.reorder",
        "R2",
        lambda: ctx.backend.admin_products_media_reorder(
            product_id=product_id,
            attachment_ids=att_ids,
            reason=reason,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@admin_products_media_group.command("broken")
@click.option("--timeout", default=5, type=int, help="Timeout HTTP em segundos por verificação.")
@pass_ctx
def admin_products_media_broken_cmd(ctx: CliContext, timeout: int) -> None:
    """Escanear links de imagens quebrados (404/inacessíveis) no catálogo [R0]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Enterprise Media: Auditoria de Links Quebrados (404)")
        skin.status("Total Testado", str(data.get("total_tested", 0)))
        skin.status("Links Saudáveis (200 OK)", str(data.get("healthy_count", 0)))
        skin.status("Links Quebrados", str(data.get("broken_count", 0)))
        skin.status("Status", data.get("status", "HEALTHY"))

        broken = data.get("broken_items", [])
        if not broken:
            skin.success("Nenhum link quebrado encontrado. Todas as imagens testadas estão acessíveis.")
        else:
            headers = ["ID Prod", "Produto", "Tipo", "Status", "Erro / Diagnóstico", "Recomendação"]
            rows = [
                [
                    str(b.get("product_id")),
                    (b.get("product_name") or "—")[:22],
                    b.get("type") or "—",
                    str(b.get("status_code") or "ERR"),
                    (b.get("error") or "—")[:30],
                    (b.get("recommendation") or "—")[:35],
                ]
                for b in broken
            ]
            skin.table(headers, rows)

    execute_command(
        ctx,
        "admin.products.media.broken",
        "R0",
        lambda: ctx.backend.admin_products_media_broken(timeout_seconds=timeout),
        render,
    )


@admin_products_media_group.command("low-resolution")
@click.option("--min-width", default=800, type=int, help="Largura mínima desejada em pixels.")
@click.option("--min-height", default=800, type=int, help="Altura mínima desejada em pixels.")
@pass_ctx
def admin_products_media_low_resolution_cmd(ctx: CliContext, min_width: int, min_height: int) -> None:
    """Auditar imagens com resolução abaixo do padrão de e-commerce (<800x800 ou <30KB) [R0]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Enterprise Media: Auditoria de Resolução e Qualidade Visual")
        skin.status("Total de Imagens", str(data.get("total_images_checked", 0)))
        skin.status("Abaixo do Padrão", str(data.get("low_resolution_count", 0)))
        skin.status("Resolução Alvo", f"{data.get('min_width')}x{data.get('min_height')} px")

        items = data.get("items", [])
        if not items:
            skin.success("Todas as imagens atendem ao padrão visual de catálogo.")
        else:
            headers = ["ID Prod", "Produto", "Anexo", "Arquivo", "Tamanho", "Problemas Detectados"]
            rows = [
                [
                    str(it.get("product_id")),
                    (it.get("product_name") or "—")[:20],
                    str(it.get("attachment_id")),
                    (it.get("filename") or "—")[:18],
                    f"{it.get('byte_size', 0) / 1024:.1f} KB",
                    "; ".join(it.get("reasons", [])),
                ]
                for it in items
            ]
            skin.table(headers, rows)

    execute_command(
        ctx,
        "admin.products.media.low-resolution",
        "R0",
        lambda: ctx.backend.admin_products_media_low_resolution(min_width=min_width, min_height=min_height),
        render,
    )


@admin_products_media_group.command("alt-text")
@click.argument("product_id", type=int)
@click.option("--attachment-id", default=None, type=int, help="ID do anexo específico (opcional).")
@click.option("--text", "alt_text", default=None, help="Novo texto alternativo para SEO e acessibilidade.")
@click.option("--reason", default="", help="Motivo da atualização [R2].")
@click.option("--dry-run/--apply", default=True, help="Executar em modo simulação (padrão) ou aplicar mutação.")
@pass_ctx
def admin_products_media_alt_text_cmd(
    ctx: CliContext,
    product_id: int,
    attachment_id: Optional[int],
    alt_text: Optional[str],
    reason: str,
    dry_run: bool,
) -> None:
    """Inspecionar, auditar ou atualizar texto alternativo (SEO/WCAG) de imagens [R1/R2]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Enterprise Media: Texto Alternativo e Acessibilidade (SEO/AEO)")
        skin.status("Produto ID", str(data.get("product_id")))

        if alt_text is None:
            skin.status("Imagens sem Alt-Text", str(data.get("missing_alt_count", 0)))
            atts = data.get("attachments", [])
            headers = ["ID Anexo", "Arquivo", "Alt-Text Atual", "Acessível?"]
            rows = [
                [
                    str(a.get("attachment_id")),
                    (a.get("filename") or "—")[:22],
                    (a.get("current_alt_text") or "—")[:35],
                    "Sim" if a.get("has_alt_text") else "NÃO",
                ]
                for a in atts
            ]
            skin.table(headers, rows)
        else:
            skin.status("Novo Alt-Text", data.get("new_alt_text", "—"))
            if data.get("applied"):
                skin.success("Texto alternativo gravado com sucesso no metadado do ActiveStorage!")
            else:
                skin.warning("Planejamento validado com sucesso. Para persistir no catálogo, execute com '--apply --reason '<motivo>''.")

    execute_command(
        ctx,
        "admin.products.media.alt-text",
        "R1" if alt_text is None else "R2",
        lambda: ctx.backend.admin_products_media_alt_text(
            product_id=product_id,
            attachment_id=attachment_id,
            alt_text=alt_text,
            reason=reason,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run if alt_text is not None else False,
    )


@admin_products_media_group.command("convert")
@click.argument("product_id", type=int)
@click.argument("attachment_id", type=int)
@click.option("--format", "target_format", default="webp", type=click.Choice(["webp", "jpeg", "png"], case_sensitive=False), help="Formato de destino.")
@click.option("--quality", default=85, type=int, help="Qualidade de compressão (1-100).")
@click.option("--reason", default="", help="Motivo da conversão [R2].")
@click.option("--dry-run/--apply", default=True, help="Executar em modo simulação (padrão) ou aplicar mutação.")
@pass_ctx
def admin_products_media_convert_cmd(
    ctx: CliContext,
    product_id: int,
    attachment_id: int,
    target_format: str,
    quality: int,
    reason: str,
    dry_run: bool,
) -> None:
    """Converter formato de imagem para WebP ou JPEG de alta performance [R2]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Enterprise Media: Conversão de Formato de Imagem")
        skin.status("Produto ID", str(data.get("product_id")))
        skin.status("Anexo ID", str(data.get("attachment_id")))
        skin.status("Formato Original", data.get("original_format", "—"))
        skin.status("Formato Destino", f"{data.get('target_format', '').upper()} ({data.get('target_mime')})")
        skin.status("Tamanho Original", f"{data.get('original_byte_size', 0) / 1024:.1f} KB")
        skin.status("Novo Tamanho", f"{data.get('new_byte_size', 0) / 1024:.1f} KB")
        skin.status("Economia Estimada", f"{data.get('savings_pct', 0)}%")
        skin.status("Dimensões", data.get("dimensions", "—"))

        if data.get("applied"):
            skin.status("Novo Key Spaces", data.get("new_key", "—"))
            skin.status("URL Pública", data.get("new_direct_url", "—"))
            skin.success("Imagem convertida e atualizada no ActiveStorage com sucesso!")
        else:
            skin.warning("Planejamento validado com sucesso. Para persistir no catálogo, execute com '--apply --reason '<motivo>''.")

    execute_command(
        ctx,
        "admin.products.media.convert",
        "R2",
        lambda: ctx.backend.admin_products_media_convert(
            product_id=product_id,
            attachment_id=attachment_id,
            target_format=target_format,
            quality=quality,
            reason=reason,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@admin_products_media_group.command("compress")
@click.argument("product_id", type=int)
@click.argument("attachment_id", type=int)
@click.option("--quality", default=80, type=int, help="Qualidade de compressão (1-100).")
@click.option("--reason", default="", help="Motivo da compressão [R2].")
@click.option("--dry-run/--apply", default=True, help="Executar em modo simulação (padrão) ou aplicar mutação.")
@pass_ctx
def admin_products_media_compress_cmd(
    ctx: CliContext,
    product_id: int,
    attachment_id: int,
    quality: int,
    reason: str,
    dry_run: bool,
) -> None:
    """Comprimir imagem do produto otimizando payload sem perda visível de fidelidade [R2]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Enterprise Media: Recompressão Otimizada de Imagem")
        skin.status("Produto ID", str(data.get("product_id")))
        skin.status("Anexo ID", str(data.get("attachment_id")))
        skin.status("Qualidade Aplicada", f"{data.get('quality')}/100")
        skin.status("Tamanho Original", f"{data.get('original_byte_size', 0) / 1024:.1f} KB")
        skin.status("Tamanho Comprimido", f"{data.get('compressed_byte_size', 0) / 1024:.1f} KB")
        skin.status("Economia de Bytes", f"{data.get('savings_pct', 0)}%")

        if data.get("applied"):
            skin.success("Imagem recomprimida com sucesso no Spaces e ActiveStorage!")
        else:
            skin.warning("Planejamento validado com sucesso. Para persistir no catálogo, execute com '--apply --reason '<motivo>''.")

    execute_command(
        ctx,
        "admin.products.media.compress",
        "R2",
        lambda: ctx.backend.admin_products_media_compress(
            product_id=product_id,
            attachment_id=attachment_id,
            quality=quality,
            reason=reason,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@admin_products_media_group.command("resize")
@click.argument("product_id", type=int)
@click.argument("attachment_id", type=int)
@click.option("--width", required=True, type=int, help="Largura final em pixels.")
@click.option("--height", required=True, type=int, help="Altura final em pixels.")
@click.option("--reason", default="", help="Motivo do redimensionamento [R2].")
@click.option("--dry-run/--apply", default=True, help="Executar em modo simulação (padrão) ou aplicar mutação.")
@pass_ctx
def admin_products_media_resize_cmd(
    ctx: CliContext,
    product_id: int,
    attachment_id: int,
    width: int,
    height: int,
    reason: str,
    dry_run: bool,
) -> None:
    """Redimensionar imagem para dimensões padronizadas de catálogo [R2]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Enterprise Media: Redimensionamento de Imagem")
        skin.status("Produto ID", str(data.get("product_id")))
        skin.status("Anexo ID", str(data.get("attachment_id")))
        skin.status("Dimensões Alvo", data.get("target_dimensions", "—"))
        skin.status("Tamanho Original", f"{data.get('original_byte_size', 0) / 1024:.1f} KB")
        skin.status("Novo Tamanho", f"{data.get('new_byte_size', 0) / 1024:.1f} KB")

        if data.get("applied"):
            skin.status("URL Atualizada", data.get("direct_url", "—"))
            skin.success("Imagem redimensionada e atualizada com sucesso!")
        else:
            skin.warning("Planejamento validado com sucesso. Para persistir no catálogo, execute com '--apply --reason '<motivo>''.")

    execute_command(
        ctx,
        "admin.products.media.resize",
        "R2",
        lambda: ctx.backend.admin_products_media_resize(
            product_id=product_id,
            attachment_id=attachment_id,
            width=width,
            height=height,
            reason=reason,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@admin_products_media_group.command("crop")
@click.argument("product_id", type=int)
@click.argument("attachment_id", type=int)
@click.option("--aspect-ratio", default="1:1", help="Proporção de corte (padrão 1:1 quadrado e-commerce).")
@click.option("--reason", default="", help="Motivo do recorte [R2].")
@click.option("--dry-run/--apply", default=True, help="Executar em modo simulação (padrão) ou aplicar mutação.")
@pass_ctx
def admin_products_media_crop_cmd(
    ctx: CliContext,
    product_id: int,
    attachment_id: int,
    aspect_ratio: str,
    reason: str,
    dry_run: bool,
) -> None:
    """Recortar imagem para proporção de catálogo 1:1 quadrada [R2]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Enterprise Media: Recorte de Proporção (Aspect Ratio)")
        skin.status("Produto ID", str(data.get("product_id")))
        skin.status("Anexo ID", str(data.get("attachment_id")))
        skin.status("Proporção Alvo", data.get("aspect_ratio", "1:1"))
        skin.status("Dimensões Finais", data.get("resulting_dimensions", "—"))

        if data.get("applied"):
            skin.success("Imagem recortada com sucesso para padrão 1:1!")
        else:
            skin.warning("Planejamento validado com sucesso. Para persistir no catálogo, execute com '--apply --reason '<motivo>''.")

    execute_command(
        ctx,
        "admin.products.media.crop",
        "R2",
        lambda: ctx.backend.admin_products_media_crop(
            product_id=product_id,
            attachment_id=attachment_id,
            aspect_ratio=aspect_ratio,
            reason=reason,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@admin_products_media_group.command("background")
@click.argument("product_id", type=int)
@click.argument("attachment_id", type=int)
@click.option("--color", default="white", help="Cor de fundo sólida (white, black, etc.).")
@click.option("--reason", default="", help="Motivo da normalização de fundo [R2].")
@click.option("--dry-run/--apply", default=True, help="Executar em modo simulação (padrão) ou aplicar mutação.")
@pass_ctx
def admin_products_media_background_cmd(
    ctx: CliContext,
    product_id: int,
    attachment_id: int,
    color: str,
    reason: str,
    dry_run: bool,
) -> None:
    """Normalizar fundo de PNG transparente para fundo de estúdio branco [R2]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Enterprise Media: Normalização de Fundo de Catálogo")
        skin.status("Produto ID", str(data.get("product_id")))
        skin.status("Anexo ID", str(data.get("attachment_id")))
        skin.status("Cor de Fundo", data.get("background_color", "white"))
        skin.status("Dimensões", data.get("dimensions", "—"))

        if data.get("applied"):
            skin.success("Fundo normalizado para estúdio com sucesso!")
        else:
            skin.warning("Planejamento validado com sucesso. Para persistir no catálogo, execute com '--apply --reason '<motivo>''.")

    execute_command(
        ctx,
        "admin.products.media.background",
        "R2",
        lambda: ctx.backend.admin_products_media_background(
            product_id=product_id,
            attachment_id=attachment_id,
            color=color,
            reason=reason,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run,
    )


@admin_products_media_group.command("hash")
@click.option("--product-id", default=None, type=int, help="Filtrar por produto específico.")
@click.option("--attachment-id", default=None, type=int, help="Filtrar por anexo específico.")
@pass_ctx
def admin_products_media_hash_cmd(
    ctx: CliContext,
    product_id: Optional[int],
    attachment_id: Optional[int],
) -> None:
    """Calcular dHash perceptual de 64 bits para detecção de duplicidades visuais [R0]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Enterprise Media: Perceptual dHash (Diferencial 64-bit)")
        skin.status("Total de Imagens Calculadas", str(data.get("total_computed", 0)))

        dups = data.get("duplicate_pairs", [])
        if dups:
            skin.warning(f"{len(dups)} par(es) de duplicatas visuais detectado(s) por proximidade Hamming!")
            headers = ["Item 1 (Prod / Anexo)", "Item 2 (Prod / Anexo)", "Dist. Hamming", "Similaridade"]
            rows = [
                [
                    f"#{d['item1']['product_id']} / #{d['item1']['attachment_id']}",
                    f"#{d['item2']['product_id']} / #{d['item2']['attachment_id']}",
                    str(d.get("hamming_distance")),
                    f"{d.get('similarity_pct')}%",
                ]
                for d in dups
            ]
            skin.table(headers, rows)
        else:
            skin.success("Nenhuma duplicidade perceptual encontrada no conjunto analisado.")

        items = data.get("items", [])
        if items:
            headers = ["ID Prod", "Anexo", "Arquivo", "64-bit dHash", "MD5 Checksum"]
            rows = [
                [
                    str(it.get("product_id")),
                    str(it.get("attachment_id")),
                    (it.get("filename") or "—")[:18],
                    it.get("dhash") or "—",
                    (it.get("md5_checksum") or "—")[:16],
                ]
                for it in items[:15]
            ]
            skin.table(headers, rows)

    execute_command(
        ctx,
        "admin.products.media.hash",
        "R0",
        lambda: ctx.backend.admin_products_media_hash(
            product_id=product_id,
            attachment_id=attachment_id,
        ),
        render,
    )


@admin_products_media_group.command("download")
@click.argument("product_id", type=int)
@click.option("--output-dir", default=None, help="Diretório local para download (padrão: ./downloads/product_<id>).")
@click.option("--attachment-id", default=None, type=int, help="Baixar anexo específico (opcional).")
@pass_ctx
def admin_products_media_download_cmd(
    ctx: CliContext,
    product_id: int,
    output_dir: Optional[str],
    attachment_id: Optional[int],
) -> None:
    """Descarregar arquivos de mídia do produto para diretório local [R0]."""
    out_dir = output_dir or f"./downloads/product_{product_id}"

    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Enterprise Media: Download Local de Arquivos")
        skin.status("Produto ID", str(data.get("product_id")))
        skin.status("Diretório Destino", data.get("output_dir", "—"))
        skin.status("Total Descarregado", str(data.get("total_files", 0)))

        files = data.get("downloaded_files", [])
        if files:
            headers = ["ID Anexo", "Arquivo", "Caminho Local", "Tamanho"]
            rows = [
                [
                    str(f.get("attachment_id")),
                    f.get("filename") or "—",
                    f.get("saved_path") or "—",
                    f"{f.get('bytes', 0) / 1024:.1f} KB",
                ]
                for f in files
            ]
            skin.table(headers, rows)
            skin.success("Download de mídia concluído com sucesso!")

    execute_command(
        ctx,
        "admin.products.media.download",
        "R0",
        lambda: ctx.backend.admin_products_media_download(
            product_id=product_id,
            output_dir=out_dir,
            attachment_id=attachment_id,
        ),
        render,
    )


@admin_products_media_group.command("metadata")
@click.argument("attachment_id", type=int)
@pass_ctx
def admin_products_media_metadata_cmd(ctx: CliContext, attachment_id: int) -> None:
    """Inspecionar metadados técnicos profundos (EXIF, dimensões, Spaces) do anexo [R0]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Enterprise Media: Metadados Técnicos do Anexo")
        skin.status("Anexo ID", str(data.get("attachment_id")))
        skin.status("Produto", f"#{data.get('product_id')} - {data.get('product_name')} (SKU: {data.get('sku') or '—'})")
        skin.status("Blob ID", str(data.get("blob_id")))
        skin.status("Nome do Arquivo", data.get("filename", "—"))
        skin.status("MIME Type", data.get("content_type", "—"))
        skin.status("Tamanho", f"{data.get('byte_size', 0) / 1024:.1f} KB ({data.get('byte_size', 0)} bytes)")
        skin.status("Key Spaces", data.get("key", "—"))
        skin.status("URL Direta", data.get("direct_url", "—"))
        skin.status("Checksum MD5", data.get("checksum", "—"))
        skin.status("Criado em", str(data.get("attached_at", "—")))

        parsed = data.get("metadata_parsed", {})
        if parsed:
            skin.status("Metadados Extras", json.dumps(parsed, ensure_ascii=False))

    execute_command(
        ctx,
        "admin.products.media.metadata",
        "R0",
        lambda: ctx.backend.admin_products_media_metadata(attachment_id=attachment_id),
        render,
    )


@admin_products_media_group.command("sources")
@click.option("--product-id", default=None, type=int, help="Filtrar por produto específico.")
@pass_ctx
def admin_products_media_sources_cmd(ctx: CliContext, product_id: Optional[int]) -> None:
    """Auditar domínios de origem e proveniência de fotos no catálogo [R0]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Enterprise Media: Auditoria de Origem e Proveniência")
        skin.status("Total de Itens", str(data.get("total_items", 0)))

        sources = data.get("sources", {})
        for stype, sinfo in sources.items():
            skin.status(f"Fonte: {stype}", f"{sinfo.get('count', 0)} imagens (Domínios: {', '.join(sinfo.get('domains', [])) or 'local'})")

    execute_command(
        ctx,
        "admin.products.media.sources",
        "R0",
        lambda: ctx.backend.admin_products_media_sources(product_id=product_id),
        render,
    )


@admin_products_media_group.command("licenses")
@click.argument("product_id", type=int)
@click.option("--attachment-id", default=None, type=int, help="ID do anexo específico (opcional).")
@click.option("--license", "license_type", default=None, help="Tipo de licença (ex: OEM_OFFICIAL, CC-BY, PROPRIETARY, FAIR_USE).")
@click.option("--copyright-holder", default=None, help="Detentor dos direitos autorais (ex: WEG Solar, GoodWe).")
@click.option("--reason", default="", help="Motivo da atualização de conformidade [R2].")
@click.option("--dry-run/--apply", default=True, help="Executar em modo simulação (padrão) ou aplicar mutação.")
@pass_ctx
def admin_products_media_licenses_cmd(
    ctx: CliContext,
    product_id: int,
    attachment_id: Optional[int],
    license_type: Optional[str],
    copyright_holder: Optional[str],
    reason: str,
    dry_run: bool,
) -> None:
    """Auditar ou registrar licença autoral e conformidade jurídica de fotos [R1/R2]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Enterprise Media: Licenças Autorais e Conformidade Jurídica")
        skin.status("Produto ID", str(data.get("product_id")))

        if license_type is None:
            skin.status("Conformidade Completa", "SIM" if data.get("compliant") else "NÃO (Licenças não documentadas)")
            lics = data.get("licenses", [])
            headers = ["ID Anexo", "Arquivo", "Licença", "Detentor Direitos"]
            rows = [
                [
                    str(l.get("attachment_id")),
                    (l.get("filename") or "—")[:22],
                    l.get("license") or "UNKNOWN",
                    l.get("copyright_holder") or "—",
                ]
                for l in lics
            ]
            skin.table(headers, rows)
        else:
            skin.status("Nova Licença", data.get("new_license", "—"))
            skin.status("Detentor", data.get("new_copyright_holder", "—"))
            if data.get("applied"):
                skin.success("Licença registrada com sucesso no metadado do ActiveStorage!")
            else:
                skin.warning("Planejamento validado com sucesso. Para persistir no catálogo, execute com '--apply --reason '<motivo>''.")

    execute_command(
        ctx,
        "admin.products.media.licenses",
        "R1" if license_type is None else "R2",
        lambda: ctx.backend.admin_products_media_licenses(
            product_id=product_id,
            attachment_id=attachment_id,
            license_type=license_type,
            copyright_holder=copyright_holder,
            reason=reason,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run if license_type is not None else False,
    )


@admin_products_media_group.command("validate")
@click.argument("product_id", type=int)
@pass_ctx
def admin_products_media_validate_cmd(ctx: CliContext, product_id: int) -> None:
    """Validação profunda e scorecard (0-100) de mídia e qualidade visual do produto [R0]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Enterprise Media: Validação e Scorecard de Qualidade Visual")
        skin.status("Produto", f"#{data.get('product_id')} - {data.get('product_name')}")
        skin.status("SKU", data.get("product_sku") or "—")
        skin.status("Score de Qualidade", f"{data.get('score')}/100")
        skin.status("Status Geral", data.get("status", "FAIL"))
        skin.status("Total de Anexos", str(data.get("total_attachments", 0)))

        checks = data.get("checks", [])
        if checks:
            headers = ["Código", "Requisito de Catálogo", "Peso", "Atendido?"]
            rows = [
                [
                    c.get("code") or "—",
                    c.get("title") or "—",
                    str(c.get("weight", 0)),
                    "SIM" if c.get("passed") else "NÃO",
                ]
                for c in checks
            ]
            skin.table(headers, rows)

        if data.get("status") == "PASS":
            skin.success("Produto atende integralmente aos critérios visuais do Avalia Solar.")
        else:
            skin.warning("Produto possui pontos de atenção na suíte de mídia. Corrija para elevar o índice de conversão.")

    execute_command(
        ctx,
        "admin.products.media.validate",
        "R0",
        lambda: ctx.backend.admin_products_media_validate(product_id=product_id),
        render,
    )


@admin_products_media_group.command("match")
@click.option("--file", "query_file", required=True, type=click.Path(exists=True), help="Caminho da imagem local de referência.")
@click.option("--max-results", default=5, type=int, help="Número máximo de sugestões.")
@pass_ctx
def admin_products_media_match_cmd(ctx: CliContext, query_file: str, max_results: int) -> None:
    """Identificar produto no catálogo por similaridade visual perceptual (dHash) [R0]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section("Enterprise Media: Busca Perceptual por Imagem")
        skin.status("Imagem de Consulta", data.get("query_image", "—"))
        skin.status("dHash da Consulta", data.get("query_dhash", "—"))

        matches = data.get("top_matches", [])
        if not matches:
            skin.warning("Nenhum produto correspondente encontrado no catálogo.")
        else:
            headers = ["Rank", "ID Prod", "Nome do Produto", "Similaridade", "Dist. Hamming"]
            rows = [
                [
                    str(idx),
                    str(m.get("product_id")),
                    (m.get("product_name") or "—")[:30],
                    f"{m.get('similarity_pct')}%",
                    str(m.get("hamming_distance")),
                ]
                for idx, m in enumerate(matches, start=1)
            ]
            skin.table(headers, rows)

    execute_command(
        ctx,
        "admin.products.media.match",
        "R0",
        lambda: ctx.backend.admin_products_media_match(
            query_image_path=query_file,
            max_results=max_results,
        ),
        render,
    )


@admin_products_group.command("documents")
@click.argument("product_id", type=int)
@click.option("--action", default="list", type=click.Choice(["list", "upload", "remove"], case_sensitive=False), help="Ação de DAM.")
@click.option("--file", "file_path", default=None, help="Caminho do arquivo PDF local para upload.")
@click.option("--title", default=None, help="Título do documento (ex: Datasheet Oficial, Manual do Usuário).")
@click.option("--doc-type", default="datasheet", help="Tipo documental (datasheet, manual, warranty).")
@click.option("--document-id", default=None, type=int, help="ID do documento para remoção.")
@click.option("--reason", default="", help="Motivo da alteração de documento [R2].")
@click.option("--dry-run/--apply", default=True, help="Executar em modo simulação (padrão) ou aplicar mutação.")
@pass_ctx
def admin_products_documents_cmd(
    ctx: CliContext,
    product_id: int,
    action: str,
    file_path: Optional[str],
    title: Optional[str],
    doc_type: str,
    document_id: Optional[int],
    reason: str,
    dry_run: bool,
) -> None:
    """Digital Asset Management (DAM): Gerenciar datasheets, manuais e garantias em PDF [R1/R2]."""
    def render(data: Dict[str, Any], skin: ReplSkin) -> None:
        act = data.get("action", action)
        skin.section("Enterprise DAM: Gestão de Documentos Técnicos (PDF)")
        skin.status("Produto ID", str(data.get("product_id")))
        skin.status("Ação", act.upper())

        if act == "list":
            skin.status("Documentos Cadastrados", str(data.get("total_documents", 0)))
            docs = data.get("documents", [])
            if not docs:
                skin.warning("Nenhum documento técnico vinculado a este produto.")
            else:
                headers = ["ID Doc", "Título", "Tipo", "Arquivo", "Tamanho", "URL Spaces"]
                rows = [
                    [
                        str(d.get("id")),
                        (d.get("title") or "—")[:25],
                        d.get("kind") or "—",
                        (d.get("filename") or "—")[:20],
                        f"{d.get('byte_size', 0) / 1024:.1f} KB" if d.get("byte_size") else "—",
                        (d.get("direct_url") or "—")[:30],
                    ]
                    for d in docs
                ]
                skin.table(headers, rows)
        elif act == "upload":
            skin.status("Título", data.get("title", "—"))
            skin.status("Tipo", data.get("doc_type", "—"))
            skin.status("Arquivo", data.get("filename", "—"))
            skin.status("Tamanho", f"{data.get('byte_size', 0) / 1024:.1f} KB")
            if data.get("applied"):
                skin.status("URL Spaces", data.get("direct_url", "—"))
                skin.success("Documento técnico vinculado ao produto com sucesso!")
            else:
                skin.warning("Planejamento validado com sucesso. Para persistir no catálogo, execute com '--apply --reason '<motivo>''.")
        elif act == "remove":
            skin.status("ID Documento Removido", str(data.get("document_id")))
            if data.get("applied"):
                skin.success("Documento desvinculado e removido do catálogo com sucesso!")
            else:
                skin.warning("Planejamento validado com sucesso. Para persistir no catálogo, execute com '--apply --reason '<motivo>''.")

    execute_command(
        ctx,
        "admin.products.documents",
        "R1" if action == "list" else "R2",
        lambda: ctx.backend.admin_products_documents(
            product_id=product_id,
            action=action.lower(),
            file_path=file_path,
            doc_type=doc_type,
            title=title,
            document_id=document_id,
            reason=reason,
            dry_run=dry_run,
        ),
        render,
        dry_run=dry_run if action != "list" else False,
    )


# Cross-register into company_group, category_group, catalog_group, and top-level products_group
company_group.add_command(admin_companies_moderation_queue_cmd, "moderation-queue")
company_group.add_command(admin_companies_moderate_cmd, "moderate")
company_group.add_command(admin_companies_show_cmd, "show")
company_group.add_command(admin_companies_update_cmd, "update")
company_group.add_command(admin_companies_sync_primary_category_cmd, "sync-primary-category")
company_group.add_command(admin_companies_sync_score_tables_cmd, "sync-score-tables")
company_group.add_command(admin_companies_icp_cmd, "icp")
company_group.add_command(admin_companies_buttons_cmd, "buttons")

category_group.add_command(admin_categories_show_cmd, "show")
category_group.add_command(admin_categories_upsert_cmd, "upsert")
category_group.add_command(admin_categories_unassign_cmd, "unassign")
category_group.add_command(admin_categories_solution_types_cmd, "solution-types")
category_group.add_command(admin_categories_wizard_audit_cmd, "wizard-audit")
category_group.add_command(admin_categories_editorial_revisions_cmd, "editorial-revisions")

catalog_group.add_command(admin_products_list_cmd, "list")
catalog_group.add_command(admin_products_get_cmd, "get")
catalog_group.add_command(admin_products_create_cmd, "create")
catalog_group.add_command(admin_products_update_cmd, "update")
catalog_group.add_command(admin_products_archive_cmd, "archive")
catalog_group.add_command(admin_products_overview_360_cmd, "overview-360")
catalog_group.add_command(admin_products_offers_cmd, "offers")
catalog_group.add_command(admin_products_media_group, "media")
catalog_group.add_command(admin_products_documents_cmd, "documents")

# Root alias group: `avalia products ...`
@cli.group("products")
def root_products_group() -> None:
    """Atalho de alto nível para produtos e catálogo (paridade admin products) [R0/R2]."""
    pass

root_products_group.add_command(admin_products_list_cmd, "list")
root_products_group.add_command(admin_products_get_cmd, "get")
root_products_group.add_command(admin_products_create_cmd, "create")
root_products_group.add_command(admin_products_update_cmd, "update")
root_products_group.add_command(admin_products_archive_cmd, "archive")
root_products_group.add_command(admin_products_overview_360_cmd, "overview-360")
root_products_group.add_command(admin_products_offers_cmd, "offers")
root_products_group.add_command(admin_products_media_group, "media")
root_products_group.add_command(admin_products_documents_cmd, "documents")

# Register Zero-Cost Intelligence, SEO/AEO, GSC, Research, News, Knowledge, Ops & MCP CLIs (v0.13.0)
from cli_anything.avalia.intel_cli import register_intel_commands

register_intel_commands(
    cli=cli,
    seo_group=seo_group,
    aeo_group=aeo_group,
    content_group=content_group,
    market_group=market_group,
    ops_group=ops_group,
    pass_ctx=pass_ctx,
    execute_command=execute_command,
)

# Register Enterprise Operating System & Growth System CLIs (Spec 029 + Spec 030, v0.14.0)
from cli_anything.avalia.modules import register_enterprise_modules

register_enterprise_modules(
    cli=cli,
    crm_group=crm_group,
    company_group=company_group,
    category_group=category_group,
    storefront_group=storefront_group,
    root_products_group=root_products_group,
    billing_group=billing_group,
    leads_group=leads_group,
    ops_group=ops_group,
    curation_group=curation_group,
    seo_group=seo_group,
    pass_ctx=pass_ctx,
    execute_command=execute_command,
)

from cli_anything.avalia.ui.mission import register_mission
from cli_anything.avalia.ui.mission_agents_mgmt import register_agents_management_commands
from cli_anything.avalia.ui.mission_bulk import register_bulk_commands
from cli_anything.avalia.ui.mission_media import register_media_commands
from cli_anything.avalia.ui.mission_workflows import register_workflow_and_cron_commands

register_mission(cli, pass_ctx)
register_media_commands(cli, pass_ctx)
register_bulk_commands(cli, pass_ctx)
register_agents_management_commands(cli, pass_ctx)
register_workflow_and_cron_commands(cli, pass_ctx)

# Attach Spec 035 Rich CLI Design System (contextual group menus + premium --help)
from cli_anything.avalia.ui.help_formatter import attach_rich_ui_to_tree

attach_rich_ui_to_tree(cli)


def main() -> None:
    """Main console_scripts entrypoint."""
    cli(prog_name="avalia")


if __name__ == "__main__":
    main()
