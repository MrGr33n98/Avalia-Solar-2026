"""Pillar 10 — Identity, Privacy (LGPD), Notifications, Messaging, Chat, Reviewer, Social & Community (Spec 029).

Provides:
- avalia users (list, audit, roles)
- avalia privacy (consents, lgpd-audit)
- avalia notifications (list, unread, stats)
- avalia messaging (conversations, sla)
- avalia chat (sessions, messages, insights)
- avalia reviewer (profiles, publications, portfolio)
- avalia social (content, publications, analytics)
- avalia groups (list, memberships)
- avalia moderation (reports, forum)
"""

from __future__ import annotations

from typing import Any, Callable, Dict, Optional

import click

from cli_anything.avalia.modules.db_helpers import (
    query_obj,
    render_generic,
    table_overview,
)
from cli_anything.avalia.utils.avalia_backend import sql_literal


def register_identity_community_module(
    cli: click.Group,
    pass_ctx: Callable[..., Any],
    execute_command: Callable[..., None],
) -> None:
    """Register Pillar 10 Identity, LGPD Privacy, Messaging, Chat, Social & Community groups."""

    # ── avalia users ──
    @cli.group("users")
    def users_group() -> None:
        """Gestão de usuários, papéis, confirmação de e-mail e OAuth providers [R0]."""

    @users_group.command("list")
    @click.option("--role", default=None)
    @click.option("--status", default=None)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def users_list_cmd(ctx: Any, role: Optional[str], status: Optional[str], limit: int) -> None:
        """Lista usuários cadastrados (sem expor hashes ou tokens) [R0]."""
        def run() -> Dict[str, Any]:
            conds = []
            if role:
                conds.append(f"role = {sql_literal(role)}")
            if status:
                user_status_map = {"pending": 0, "active": 1, "rejected": 2, "blocked": 3}
                st_val = user_status_map.get(status.lower(), int(status) if status.isdigit() else 1)
                conds.append(f"status = {int(st_val)}")
            return table_overview(
                ctx.backend,
                "users",
                ["id", "name", "email", "role", "status", "provider", "company_id", "created_at"],
                where=" AND ".join(conds),
                limit=limit,
                group_by_col="role",
            )

        execute_command(ctx, "users.list", "R0", run, render_generic("Platform Users"))

    @users_group.command("audit")
    @pass_ctx
    def users_audit_cmd(ctx: Any) -> None:
        """Auditoria de identidade (OAuth providers, confirmações pendentes, termos aceitos) [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'total_users', (SELECT COUNT(*) FROM users),
              'confirmed_users', (SELECT COUNT(*) FROM users WHERE confirmed_at IS NOT NULL),
              'terms_accepted', (SELECT COUNT(*) FROM users WHERE terms_accepted IS TRUE),
              'oauth_users', (SELECT COUNT(*) FROM users WHERE provider IS NOT NULL AND provider <> ''),
              'breakdown', COALESCE((
                SELECT json_agg(row_to_json(g)) FROM (
                  SELECT COALESCE(NULLIF(provider,''), 'email_password') AS auth_method, COUNT(*) AS count
                  FROM users GROUP BY 1 ORDER BY count DESC
                ) g
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "users.audit", "R0", run, render_generic("User Identity & OAuth Audit"))

    # ── avalia privacy ──
    @cli.group("privacy")
    def privacy_group() -> None:
        """LGPD & Privacidade: consent_logs, opt-ins e auditoria de conformidade [R0]."""

    @privacy_group.command("consents")
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def privacy_consents_cmd(ctx: Any, limit: int) -> None:
        """Lista registros de consentimento LGPD (consent_logs) [R0]."""
        def run() -> Dict[str, Any]:
            return table_overview(
                ctx.backend,
                "consent_logs",
                ["id", "user_id", "consent_type", "consent_given", "policy_version", "consent_method", "created_at"],
                limit=limit,
                group_by_col="consent_type",
            )

        execute_command(ctx, "privacy.consents", "R0", run, render_generic("LGPD Consent Logs"))

    @privacy_group.command("lgpd-audit")
    @pass_ctx
    def privacy_lgpd_audit_cmd(ctx: Any) -> None:
        """Relatório de conformidade LGPD (consentimentos de leads, usuários, vendas e voz) [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'consent_logs_total', (SELECT COUNT(*) FROM consent_logs),
              'leads_with_lgpd_consent', (SELECT COUNT(*) FROM leads WHERE lgpd_consent_at IS NOT NULL OR consent_at IS NOT NULL),
              'leads_without_consent', (SELECT COUNT(*) FROM leads WHERE lgpd_consent_at IS NULL AND consent_at IS NULL),
              'sales_consents_total', (SELECT COUNT(*) FROM sales_consents),
              'voice_review_consents', (SELECT COUNT(*) FROM voice_review_consents),
              'users_lgpd_name_consent', (SELECT COUNT(*) FROM users WHERE lgpd_name_consent IS TRUE)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "privacy.lgpd-audit", "R0", run, render_generic("LGPD Compliance Audit"))

    # ── avalia notifications ──
    @cli.group("notifications")
    def notifications_group() -> None:
        """Central de Notificações (notifications + demand_notifications) [R0]."""

    @notifications_group.command("list")
    @click.option("--unread-only", is_flag=True, default=False)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def notifications_list_cmd(ctx: Any, unread_only: bool, limit: int) -> None:
        """Lista notificações enviadas aos usuários e empresas [R0]."""
        def run() -> Dict[str, Any]:
            where = "read_at IS NULL" if unread_only else ""
            return table_overview(
                ctx.backend,
                "notifications",
                ["id", "user_id", "notification_type", "title", "read_at", "sent_at", "created_at"],
                where=where,
                limit=limit,
                group_by_col="notification_type",
            )

        execute_command(ctx, "notifications.list", "R0", run, render_generic("Platform Notifications"))

    # ── avalia messaging ──
    @cli.group("messaging")
    def messaging_group() -> None:
        """Mensageria Direta P2P (conversations + direct_messages) e SLA [R0]."""

    @messaging_group.command("conversations")
    @click.option("--status", default=None)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def messaging_conversations_cmd(ctx: Any, status: Optional[str], limit: int) -> None:
        """Lista conversas P2P e alertas de SLA vencido [R0]."""
        def run() -> Dict[str, Any]:
            where = f"status = {sql_literal(status)}" if status else ""
            data = table_overview(
                ctx.backend,
                "conversations",
                ["id", "company_id", "user_id", "status", "company_unread_count", "sla_due_at", "last_message_at"],
                where=where,
                limit=limit,
                group_by_col="status",
            )
            extra = query_obj(
                ctx.backend,
                """
                SELECT json_build_object(
                  'direct_messages_total', (SELECT COUNT(*) FROM direct_messages),
                  'sla_breached_open', (SELECT COUNT(*) FROM conversations WHERE status = 'open' AND sla_due_at < NOW() AND company_unread_count > 0)
                );
                """,
            )
            data.update(extra)
            return data

        execute_command(ctx, "messaging.conversations", "R0", run, render_generic("P2P Messaging Conversations & SLA"))

    # ── avalia chat ──
    @cli.group("chat")
    def chat_group() -> None:
        """Chat IA & Handoff Humano (chat_sessions, chat_messages, chat_leads, chat_insights) [R0]."""

    @chat_group.command("sessions")
    @click.option("--mode", default=None)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def chat_sessions_cmd(ctx: Any, mode: Optional[str], limit: int) -> None:
        """Lista sessões de chat IA e takeover humano [R0]."""
        def run() -> Dict[str, Any]:
            where = f"mode = {sql_literal(mode)}" if mode else ""
            data = table_overview(
                ctx.backend,
                "chat_sessions",
                ["id", "company_id", "vertical", "mode", "inbox_status", "message_count", "last_message_at"],
                where=where,
                limit=limit,
                group_by_col="inbox_status",
            )
            extra = query_obj(
                ctx.backend,
                """
                SELECT json_build_object(
                  'chat_messages_total', (SELECT COUNT(*) FROM chat_messages),
                  'chat_leads_total', (SELECT COUNT(*) FROM chat_leads),
                  'chat_insights_total', (SELECT COUNT(*) FROM chat_insights)
                );
                """,
            )
            data.update(extra)
            return data

        execute_command(ctx, "chat.sessions", "R0", run, render_generic("AI & Human Chat Sessions"))

    # ── avalia reviewer ──
    @cli.group("reviewer")
    def reviewer_group() -> None:
        """Ecossistema de Reviewers: perfis públicos, publicações e portfólio [R0]."""

    @reviewer_group.command("profiles")
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def reviewer_profiles_cmd(ctx: Any, limit: int) -> None:
        """Lista perfis de avaliadores e estatísticas de publicações [R0]."""
        def run() -> Dict[str, Any]:
            data = table_overview(
                ctx.backend,
                "reviewer_profiles",
                ["id", "user_id", "profession", "company_name", "public_profile", "created_at"],
                limit=limit,
                group_by_col="public_profile",
            )
            extra = query_obj(
                ctx.backend,
                """
                SELECT json_build_object(
                  'publications_total', (SELECT COUNT(*) FROM reviewer_publications),
                  'portfolio_projects', (SELECT COUNT(*) FROM reviewer_portfolio_projects),
                  'brand_usages', (SELECT COUNT(*) FROM reviewer_brand_usages)
                );
                """,
            )
            data.update(extra)
            return data

        execute_command(ctx, "reviewer.profiles", "R0", run, render_generic("Reviewer Profiles & Ecosystem"))

    @reviewer_group.command("publications")
    @click.option("--status", default=None)
    @click.option("--limit", default=25, type=int)
    @pass_ctx
    def reviewer_publications_cmd(ctx: Any, status: Optional[str], limit: int) -> None:
        """Lista publicações de avaliadores e métricas de leitura/curtidas [R0]."""
        def run() -> Dict[str, Any]:
            where = f"status = {sql_literal(status)}" if status else ""
            return table_overview(
                ctx.backend,
                "reviewer_publications",
                ["id", "user_id", "title", "status", "moderation_status", "views_count", "likes_count", "shares_count"],
                where=where,
                limit=limit,
                group_by_col="status",
            )

        execute_command(ctx, "reviewer.publications", "R0", run, render_generic("Reviewer Publications"))

    # ── avalia social ──
    @cli.group("social")
    def social_group() -> None:
        """Distribuição Social (social_content_items, social_publications, social_post_analytics) [R0]."""

    @social_group.command("publications")
    @click.option("--platform", default=None)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def social_publications_cmd(ctx: Any, platform: Optional[str], limit: int) -> None:
        """Lista fila e histórico de publicações sociais (Instagram, LinkedIn, etc.) [R0]."""
        def run() -> Dict[str, Any]:
            where = f"platform = {sql_literal(platform)}" if platform else ""
            return table_overview(
                ctx.backend,
                "social_publications",
                ["id", "platform", "account_handle", "state", "published_at", "error_message"],
                where=where,
                limit=limit,
                group_by_col="state",
            )

        execute_command(ctx, "social.publications", "R0", run, render_generic("Social Media Publications"))

    @social_group.command("analytics")
    @click.option("--limit", default=25, type=int)
    @pass_ctx
    def social_analytics_cmd(ctx: Any, limit: int) -> None:
        """Métricas de alcance, engajamento, cliques e CTR social [R0]."""
        def run() -> Dict[str, Any]:
            return table_overview(
                ctx.backend,
                "social_post_analytics",
                ["id", "platform", "impressions", "engagements", "link_clicks", "saves", "shares", "ctr"],
                order_by="impressions DESC NULLS LAST",
                limit=limit,
                group_by_col="platform",
            )

        execute_command(ctx, "social.analytics", "R0", run, render_generic("Social Post Analytics"))

    # ── avalia groups & avalia moderation ──
    @cli.group("groups")
    def groups_group() -> None:
        """Grupos e Comunidades Solares (groups + group_memberships) [R0]."""

    @groups_group.command("list")
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def groups_list_cmd(ctx: Any, limit: int) -> None:
        """Lista grupos da comunidade, visibilidade e membros [R0]."""
        def run() -> Dict[str, Any]:
            data = table_overview(
                ctx.backend,
                "groups",
                ["id", "name", "slug", "visibility", "status", "official", "created_at"],
                limit=limit,
                group_by_col="status",
            )
            m = query_obj(ctx.backend, "SELECT json_build_object('total_memberships', (SELECT COUNT(*) FROM group_memberships));")
            data.update(m)
            return data

        execute_command(ctx, "groups.list", "R0", run, render_generic("Community Groups"))

    @cli.group("moderation")
    def moderation_group() -> None:
        """Trust & Safety: denúncias de conteúdo (content_reports) e fórum (forum_questions) [R0]."""

    @moderation_group.command("reports")
    @click.option("--status", default=None)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def moderation_reports_cmd(ctx: Any, status: Optional[str], limit: int) -> None:
        """Lista denúncias de conteúdo para revisão de Trust & Safety [R0]."""
        def run() -> Dict[str, Any]:
            where = f"status = {sql_literal(status)}" if status else ""
            return table_overview(
                ctx.backend,
                "content_reports",
                ["id", "reportable_type", "reportable_id", "reason", "status", "resolved_at", "created_at"],
                where=where,
                limit=limit,
                group_by_col="status",
            )

        execute_command(ctx, "moderation.reports", "R0", run, render_generic("Content Moderation Reports"))

    @moderation_group.command("forum")
    @click.option("--limit", default=25, type=int)
    @pass_ctx
    def moderation_forum_cmd(ctx: Any, limit: int) -> None:
        """Lista perguntas do fórum e posts comunitários (forum_questions + posts) [R0]."""
        def run() -> Dict[str, Any]:
            data = table_overview(
                ctx.backend,
                "forum_questions",
                ["id", "user_id", "product_id", "category_id", "subject", "status", "created_at"],
                limit=limit,
                group_by_col="status",
            )
            p = query_obj(ctx.backend, "SELECT json_build_object('community_posts_total', (SELECT COUNT(*) FROM posts));")
            data.update(p)
            return data

        execute_command(ctx, "moderation.forum", "R0", run, render_generic("Forum Questions & Community Posts"))
