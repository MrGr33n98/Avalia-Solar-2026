"""Pillar 06 — Reviews, Reputation, Trust Score, Ranking & QR/NFC Collection (Spec 029).

Provides:
- avalia reviews (list, moderation, fraud, criteria, forms, invitations, voice, collection [qr, nfc, nfc-provision, nfc-assign, nfc-redirect, nfc-fulfillment, links, campaigns, analytics, entitlements, security])
- avalia trust (explain, leaderboard, audit)
- avalia ranking (audit, snapshots, leaderboard)
"""

from __future__ import annotations

from typing import Any, Callable, Dict, Optional

import click

from cli_anything.avalia.modules.db_helpers import (
    build_nfc_ndef_provision,
    build_utm_url,
    query_obj,
    render_generic,
    table_overview,
)
from cli_anything.avalia.utils.avalia_backend import AvaliaValidationError, sql_literal


def register_reviews_reputation_module(
    cli: click.Group,
    pass_ctx: Callable[..., Any],
    execute_command: Callable[..., None],
) -> None:
    """Register Pillar 06 Reviews, Collection QR/NFC, Trust & Ranking groups."""

    @cli.group("reviews")
    def reviews_group() -> None:
        """Gestão completa de Reviews, Moderação, Fraude, Voice Review e Coleta QR/NFC [R0/R2]."""

    @reviews_group.command("list")
    @click.option("--status", default=None, help="Filtrar por status (approved, pending, rejected).")
    @click.option("--company-id", default=None, type=int)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def reviews_list_cmd(ctx: Any, status: Optional[str], company_id: Optional[int], limit: int) -> None:
        """Lista avaliações com status de verificação, sentimento e NPS [R0]."""
        def run() -> Dict[str, Any]:
            conds = []
            if status:
                review_status_map = {"pending": 0, "approved": 1, "rejected": 2, "in_analysis": 3, "flagged": 4, "contested": 5, "archived": 6}
                st_val = review_status_map.get(status.lower(), int(status) if status.isdigit() else 1)
                conds.append(f"status = {int(st_val)}")
            if company_id:
                conds.append(f"company_id = {int(company_id)}")
            return table_overview(
                ctx.backend,
                "reviews",
                ["id", "company_id", "rating", "status", "verified", "verification_status", "nps_score", "capture_flow_source", "created_at"],
                where=" AND ".join(conds),
                limit=limit,
                group_by_col="status",
            )

        execute_command(ctx, "reviews.list", "R0", run, render_generic("Reviews Directory"))

    @reviews_group.command("moderation")
    @click.option("--limit", default=25, type=int)
    @pass_ctx
    def reviews_moderation_cmd(ctx: Any, limit: int) -> None:
        """Fila de moderação e logs de decisões recentes (reviews + review_decision_logs) [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'pending_reviews', (SELECT COUNT(*) FROM reviews WHERE status = 0),
              'approved_reviews', (SELECT COUNT(*) FROM reviews WHERE status = 1),
              'rejected_reviews', (SELECT COUNT(*) FROM reviews WHERE status = 2),
              'decision_logs_count', (SELECT COUNT(*) FROM review_decision_logs),
              'items', COALESCE((
                SELECT json_agg(row_to_json(r)) FROM (
                  SELECT id, company_id, rating, status, headline, capture_flow_source, created_at
                  FROM reviews WHERE status = 0
                  ORDER BY created_at ASC LIMIT {int(limit)}
                ) r
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "reviews.moderation", "R0", run, render_generic("Reviews Moderation Queue"))

    @reviews_group.command("fraud")
    @click.option("--days", default=30, type=int)
    @pass_ctx
    def reviews_fraud_cmd(ctx: Any, days: int) -> None:
        """Detecta anomalias de reviews (rajadas, mesmo IP hash em form_events, duplicatas) [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'window_days', {int(days)},
              'duplicate_user_company_pairs', (
                SELECT COUNT(*) FROM (
                  SELECT user_id, company_id FROM reviews
                  WHERE user_id IS NOT NULL AND company_id IS NOT NULL
                  GROUP BY user_id, company_id HAVING COUNT(*) > 1
                ) d
              ),
              'suspicious_ip_bursts', (
                SELECT COUNT(*) FROM (
                  SELECT ip_hash, company_id FROM review_form_events
                  WHERE ip_hash IS NOT NULL AND created_at >= NOW() - INTERVAL '{int(days)} days'
                  GROUP BY ip_hash, company_id HAVING COUNT(*) >= 5
                ) s
              ),
              'unverified_5star_ratio_pct', COALESCE((
                SELECT ROUND(100.0 * COUNT(*) FILTER (WHERE rating = 5 AND verified IS NOT TRUE) / NULLIF(COUNT(*), 0), 1)
                FROM reviews WHERE created_at >= NOW() - INTERVAL '{int(days)} days'
              ), 0),
              'items', COALESCE((
                SELECT json_agg(row_to_json(r)) FROM (
                  SELECT company_id, COUNT(*) AS reviews_in_window,
                         ROUND(AVG(rating)::numeric, 2) AS avg_rating,
                         COUNT(*) FILTER (WHERE verified IS TRUE) AS verified_count
                  FROM reviews
                  WHERE created_at >= NOW() - INTERVAL '{int(days)} days'
                  GROUP BY company_id
                  HAVING COUNT(*) >= 3
                  ORDER BY reviews_in_window DESC LIMIT 15
                ) r
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "reviews.fraud", "R0", run, render_generic(f"Review Fraud & Integrity Audit ({days}d)"))

    @reviews_group.command("criteria")
    @click.option("--limit", default=40, type=int)
    @pass_ctx
    def reviews_criteria_cmd(ctx: Any, limit: int) -> None:
        """Lista critérios granulares de avaliação por categoria (rating_criteria) [R0]."""
        def run() -> Dict[str, Any]:
            return table_overview(
                ctx.backend,
                "rating_criteria",
                ["id", "category_id", "slug", "title", "weight", "required", "active"],
                limit=limit,
                group_by_col="active",
            )

        execute_command(ctx, "reviews.criteria", "R0", run, render_generic("Granular Rating Criteria"))

    @reviews_group.command("forms")
    @click.option("--company-id", default=None, type=int)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def reviews_forms_cmd(ctx: Any, company_id: Optional[int], limit: int) -> None:
        """Lista formulários públicos e tokens de coleta de reviews (review_forms) [R0]."""
        def run() -> Dict[str, Any]:
            where = f"company_id = {int(company_id)}" if company_id else ""
            return table_overview(
                ctx.backend,
                "review_forms",
                ["id", "company_id", "name", "form_type", "slug", "token", "status", "is_default"],
                where=where,
                limit=limit,
                group_by_col="status",
            )

        execute_command(ctx, "reviews.forms", "R0", run, render_generic("Review Collection Forms"))

    @reviews_group.command("invitations")
    @click.option("--company-id", default=None, type=int)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def reviews_invitations_cmd(ctx: Any, company_id: Optional[int], limit: int) -> None:
        """Lista convites de coleta de reviews emitidos (voice_review_invites) [R0]."""
        def run() -> Dict[str, Any]:
            where = f"company_id = {int(company_id)}" if company_id else ""
            return table_overview(
                ctx.backend,
                "voice_review_invites",
                ["id", "company_id", "kind", "source", "claims_count", "max_claims", "status", "expires_at"],
                where=where,
                limit=limit,
                group_by_col="status",
            )

        execute_command(ctx, "reviews.invitations", "R0", run, render_generic("Review Invitations"))

    @reviews_group.command("voice")
    @click.option("--state", default=None)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def reviews_voice_cmd(ctx: Any, state: Optional[str], limit: int) -> None:
        """Audita sessões, transcrições e publicações de Voice Reviews [R0]."""
        def run() -> Dict[str, Any]:
            where = f"state = {sql_literal(state)}" if state else ""
            data = table_overview(
                ctx.backend,
                "voice_review_sessions",
                ["id", "company_id", "provider", "state", "confirmed_at", "published_review_id", "created_at"],
                where=where,
                limit=limit,
                group_by_col="state",
            )
            extras = query_obj(
                ctx.backend,
                """
                SELECT json_build_object(
                  'transcripts_count', (SELECT COUNT(*) FROM voice_review_transcripts),
                  'publications_count', (SELECT COUNT(*) FROM voice_review_publications),
                  'consents_count', (SELECT COUNT(*) FROM voice_review_consents)
                );
                """,
            )
            data.update(extras)
            return data

        execute_command(ctx, "reviews.voice", "R0", run, render_generic("Voice Review Engine Audit"))

    # ── avalia reviews collection (QR + NFC + Links + Campaigns + Analytics + Entitlements + Security) ──
    @reviews_group.group("collection")
    def collection_group() -> None:
        """Sistema Enterprise de Coleta de Avaliações (QR Code, NFC, Links, Campanhas e Anti-Fraude) [R0/R2]."""

    @collection_group.command("qr")
    @click.argument("company_id", type=int)
    @click.option("--campaign", default="qr_balcao", help="Nome da campanha UTM.")
    @pass_ctx
    def collection_qr_cmd(ctx: Any, company_id: int, campaign: str) -> None:
        """Gera payload oficial de QR Code + URL UTM para coleta de reviews da empresa [R0]."""
        def run() -> Dict[str, Any]:
            comp = query_obj(
                ctx.backend,
                f"SELECT row_to_json(c) FROM (SELECT id, name, slug, verified FROM companies WHERE id = {int(company_id)} LIMIT 1) c;",
            )
            if not comp:
                return {"found": False, "company_id": company_id}
            slug = comp.get("slug") or f"empresa-{company_id}"
            base_url = f"https://www.avaliasolar.com.br/empresas/{slug}/avaliar"
            tracked = build_utm_url(base_url, source="qr_code", medium="offline_print", campaign=campaign, content=f"company_{company_id}")["utm_url"]
            return {
                "company_id": company_id,
                "company_name": comp.get("name"),
                "target_url": tracked,
                "qr_svg_api": f"https://api.qrserver.com/v1/create-qr-code/?size=600x600&data={tracked}",
                "channel": "qr_code",
                "campaign": campaign,
            }

        execute_command(ctx, "reviews.collection.qr", "R0", run, render_generic(f"QR Code Review Collector #{company_id}"))

    @collection_group.command("nfc")
    @click.option("--company-id", default=None, type=int)
    @pass_ctx
    def collection_nfc_cmd(ctx: Any, company_id: Optional[int]) -> None:
        """Inspeciona inventário lógico de pontos NFC (via review_forms + voice_review_invites source=nfc) [R0]."""
        def run() -> Dict[str, Any]:
            where = f"company_id = {int(company_id)}" if company_id else "1=1"
            sql = f"""
            SELECT json_build_object(
              'nfc_review_events', (SELECT COUNT(*) FROM review_form_events WHERE {where} AND LOWER(COALESCE(source,'')) LIKE '%nfc%'),
              'nfc_voice_invites', (SELECT COUNT(*) FROM voice_review_invites WHERE {where} AND LOWER(COALESCE(source,'')) LIKE '%nfc%'),
              'active_review_forms', (SELECT COUNT(*) FROM review_forms WHERE {where} AND status = 'active'),
              'items', COALESCE((
                SELECT json_agg(row_to_json(r)) FROM (
                  SELECT id, company_id, name, slug, token, status FROM review_forms WHERE {where} ORDER BY id DESC LIMIT 20
                ) r
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "reviews.collection.nfc", "R0", run, render_generic("NFC Review Collection Inventory"))

    @collection_group.command("nfc-provision")
    @click.argument("company_id", type=int)
    @click.option("--device-uid", required=True, help="UID físico da tag/cartão NFC (ex: 04:A1:2B:99:1C).")
    @click.option("--campaign", default="nfc_instalacao", help="Campanha UTM gravada no NDEF.")
    @pass_ctx
    def collection_nfc_provision_cmd(ctx: Any, company_id: int, device_uid: str, campaign: str) -> None:
        """Gera payload NDEF/URI seguro e assinatura determinística para gravação de cartão/display NFC [R0]."""
        def run() -> Dict[str, Any]:
            comp = query_obj(
                ctx.backend,
                f"SELECT row_to_json(c) FROM (SELECT id, name, slug FROM companies WHERE id = {int(company_id)} LIMIT 1) c;",
            )
            slug = comp.get("slug") or f"empresa-{company_id}"
            return build_nfc_ndef_provision(company_id=company_id, company_slug=slug, device_uid=device_uid, campaign=campaign)

        execute_command(ctx, "reviews.collection.nfc-provision", "R0", run, render_generic("NFC NDEF Provisioning Payload"))

    @collection_group.command("nfc-assign")
    @click.argument("company_id", type=int)
    @click.option("--device-uid", required=True)
    @click.option("--label", default="Cartão Equipe Técnica")
    @click.option("--reason", default="", help="Motivo da vinculação [R2].")
    @click.option("--dry-run/--apply", default=True)
    @pass_ctx
    def collection_nfc_assign_cmd(ctx: Any, company_id: int, device_uid: str, label: str, reason: str, dry_run: bool) -> None:
        """Planeja vinculação segura de tag NFC à empresa e registra trilha auditável [R2]."""
        def run() -> Dict[str, Any]:
            if not dry_run and len(reason.strip()) < 10:
                raise AvaliaValidationError("Operação --apply exige --reason com no mínimo 10 caracteres.")
            comp = query_obj(ctx.backend, f"SELECT row_to_json(c) FROM (SELECT id, name, slug FROM companies WHERE id = {int(company_id)} LIMIT 1) c;")
            if not comp:
                raise AvaliaValidationError(f"Empresa #{company_id} não encontrada.")
            prov = build_nfc_ndef_provision(company_id=company_id, company_slug=comp.get("slug") or f"empresa-{company_id}", device_uid=device_uid)
            prov["label"] = label
            prov["applied"] = not dry_run
            prov["reason"] = reason
            return prov

        execute_command(ctx, "reviews.collection.nfc-assign", "R2", run, render_generic("NFC Device Assignment"), dry_run=dry_run)

    @collection_group.command("nfc-redirect")
    @click.argument("company_id", type=int)
    @click.option("--device-uid", required=True)
    @click.option("--target", default="review_form", type=click.Choice(["review_form", "voice_review", "storefront"]))
    @pass_ctx
    def collection_nfc_redirect_cmd(ctx: Any, company_id: int, device_uid: str, target: str) -> None:
        """Calcula rota de redirecionamento dinâmico para tag NFC sem regravar hardware [R0]."""
        def run() -> Dict[str, Any]:
            comp = query_obj(ctx.backend, f"SELECT row_to_json(c) FROM (SELECT id, slug, name FROM companies WHERE id = {int(company_id)} LIMIT 1) c;")
            slug = comp.get("slug") or f"empresa-{company_id}"
            dest_map = {
                "review_form": f"https://www.avaliasolar.com.br/empresas/{slug}/avaliar",
                "voice_review": f"https://www.avaliasolar.com.br/empresas/{slug}/avaliar-voz",
                "storefront": f"https://www.avaliasolar.com.br/empresas/{slug}",
            }
            prov = build_nfc_ndef_provision(company_id=company_id, company_slug=slug, device_uid=device_uid)
            return {
                "company_id": company_id,
                "device_uid": device_uid,
                "device_hash": prov["device_hash"],
                "redirect_mode": target,
                "destination_url": build_utm_url(dest_map[target], source="nfc_card", medium="physical_tap", campaign=target, content=prov["device_hash"])["utm_url"],
            }

        execute_command(ctx, "reviews.collection.nfc-redirect", "R0", run, render_generic("NFC Dynamic Redirect Resolution"))

    @collection_group.command("nfc-fulfillment")
    @click.option("--company-id", default=None, type=int)
    @pass_ctx
    def collection_nfc_fulfillment_cmd(ctx: Any, company_id: Optional[int]) -> None:
        """Audita elegibilidade de envio de kits físicos QR/NFC para empresas pagantes [R0]."""
        def run() -> Dict[str, Any]:
            where = f"s.company_id = {int(company_id)}" if company_id else "s.status IN ('active','trialing')"
            sql = f"""
            SELECT json_build_object(
              'eligible_active_subscriptions', (SELECT COUNT(*) FROM billing_company_subscriptions WHERE status IN ('active','trialing')),
              'items', COALESCE((
                SELECT json_agg(row_to_json(r)) FROM (
                  SELECT s.company_id, c.name, c.city, c.state, s.status AS subscription_status, c.reviews_count
                  FROM billing_company_subscriptions s
                  JOIN companies c ON c.id = s.company_id
                  WHERE {where}
                  ORDER BY s.id DESC LIMIT 20
                ) r
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "reviews.collection.nfc-fulfillment", "R0", run, render_generic("NFC Kit Fulfillment Eligibility"))

    @collection_group.command("links")
    @click.argument("company_id", type=int)
    @click.option("--campaign", default="pos_venda")
    @pass_ctx
    def collection_links_cmd(ctx: Any, company_id: int, campaign: str) -> None:
        """Gera links curtos/UTM rastreáveis por canal (WhatsApp, E-mail, QR, NFC) para coleta de reviews [R0]."""
        def run() -> Dict[str, Any]:
            comp = query_obj(ctx.backend, f"SELECT row_to_json(c) FROM (SELECT id, name, slug FROM companies WHERE id = {int(company_id)} LIMIT 1) c;")
            slug = comp.get("slug") or f"empresa-{company_id}"
            base = f"https://www.avaliasolar.com.br/empresas/{slug}/avaliar"
            channels = [
                {"channel": "whatsapp", "url": build_utm_url(base, "whatsapp", "direct", campaign)["utm_url"]},
                {"channel": "email", "url": build_utm_url(base, "email", "crm_sequence", campaign)["utm_url"]},
                {"channel": "qr_code", "url": build_utm_url(base, "qr_code", "offline_print", campaign)["utm_url"]},
                {"channel": "nfc_card", "url": build_utm_url(base, "nfc_card", "physical_tap", campaign)["utm_url"]},
            ]
            return {"company_id": company_id, "company_name": comp.get("name"), "campaign": campaign, "items": channels}

        execute_command(ctx, "reviews.collection.links", "R0", run, render_generic(f"Review Collection Links #{company_id}"))

    @collection_group.command("campaigns")
    @click.option("--limit", default=25, type=int)
    @pass_ctx
    def collection_campaigns_cmd(ctx: Any, limit: int) -> None:
        """Audita campanhas de coleta de reviews (campaign_reviews + voice_review_invites) [R0]."""
        def run() -> Dict[str, Any]:
            return table_overview(
                ctx.backend,
                "campaign_reviews",
                ["id", "company_id", "title", "status", "created_at"],
                limit=limit,
                group_by_col="status",
            )

        execute_command(ctx, "reviews.collection.campaigns", "R0", run, render_generic("Review Collection Campaigns"))

    @collection_group.command("analytics")
    @click.option("--days", default=30, type=int)
    @pass_ctx
    def collection_analytics_cmd(ctx: Any, days: int) -> None:
        """Funil de coleta de avaliações por fonte (review_form_events + reviews.capture_flow_source) [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'window_days', {int(days)},
              'form_events_total', (SELECT COUNT(*) FROM review_form_events WHERE created_at >= NOW() - INTERVAL '{int(days)} days'),
              'reviews_submitted', (SELECT COUNT(*) FROM reviews WHERE created_at >= NOW() - INTERVAL '{int(days)} days'),
              'voice_sessions', (SELECT COUNT(*) FROM voice_review_sessions WHERE created_at >= NOW() - INTERVAL '{int(days)} days'),
              'breakdown', COALESCE((
                SELECT json_agg(row_to_json(g)) FROM (
                  SELECT COALESCE(capture_flow_source, 'web_default') AS source, COUNT(*) AS count
                  FROM reviews WHERE created_at >= NOW() - INTERVAL '{int(days)} days'
                  GROUP BY capture_flow_source ORDER BY count DESC
                ) g
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "reviews.collection.analytics", "R0", run, render_generic(f"Review Collection Analytics ({days}d)"))

    @collection_group.command("entitlements")
    @click.argument("company_id", type=int)
    @pass_ctx
    def collection_entitlements_cmd(ctx: Any, company_id: int) -> None:
        """Verifica entitlements de coleta (Voice Review, QR, NFC, Social Proof) conforme plano da empresa [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'company_id', c.id,
              'name', c.name,
              'plan_id', c.plan_id,
              'voice_review_cta_enabled', c.voice_review_cta_enabled,
              'social_proof_enabled', c.social_proof_enabled,
              'sector_ratings_enabled', c.sector_ratings_enabled,
              'active_forms', (SELECT COUNT(*) FROM review_forms rf WHERE rf.company_id = c.id AND rf.status = 'active'),
              'subscription_status', (SELECT status FROM billing_company_subscriptions s WHERE s.company_id = c.id ORDER BY s.id DESC LIMIT 1)
            )
            FROM companies c WHERE c.id = {int(company_id)} LIMIT 1;
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "reviews.collection.entitlements", "R0", run, render_generic(f"Collection Entitlements #{company_id}"))

    @collection_group.command("security")
    @click.option("--days", default=30, type=int)
    @pass_ctx
    def collection_security_cmd(ctx: Any, days: int) -> None:
        """Audita segurança e anti-fraude de links/tokens/QR/NFC (review_audit_events + IP velocity) [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'window_days', {int(days)},
              'audit_events_count', (SELECT COUNT(*) FROM review_audit_events WHERE created_at >= NOW() - INTERVAL '{int(days)} days'),
              'unique_ip_hashes', (SELECT COUNT(DISTINCT ip_hash) FROM review_form_events WHERE created_at >= NOW() - INTERVAL '{int(days)} days'),
              'expired_voice_invites', (SELECT COUNT(*) FROM voice_review_invites WHERE expires_at < NOW() AND status = 'active'),
              'items', COALESCE((
                SELECT json_agg(row_to_json(r)) FROM (
                  SELECT id, review_id, actor_type, event_type, created_at
                  FROM review_audit_events ORDER BY id DESC LIMIT 15
                ) r
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "reviews.collection.security", "R0", run, render_generic("Review Collection Security Audit"))

    # ── avalia trust ──
    @cli.group("trust")
    def trust_group() -> None:
        """Motor de Trust Score: explicabilidade, ranking e integridade [R0]."""

    @trust_group.command("explain")
    @click.argument("company_id", type=int)
    @pass_ctx
    def trust_explain_cmd(ctx: Any, company_id: int) -> None:
        """Explica decomposição do Trust Score real de uma empresa (company_trust_score) [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'company_id', c.id,
              'name', c.name,
              'cached_trust_score', c.trust_score,
              'verified', c.verified,
              'rating_avg', c.rating_avg,
              'reviews_count', c.reviews_count,
              'table_score', t.score,
              'computed_at', t.computed_at,
              'components', t.components
            )
            FROM companies c
            LEFT JOIN company_trust_score t ON t.company_id = c.id
            WHERE c.id = {int(company_id)} LIMIT 1;
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "trust.explain", "R0", run, render_generic(f"Trust Score Explain #{company_id}"))

    @trust_group.command("leaderboard")
    @click.option("--limit", default=20, type=int)
    @pass_ctx
    def trust_leaderboard_cmd(ctx: Any, limit: int) -> None:
        """Top empresas por Trust Score calculado [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'total_scored', (SELECT COUNT(*) FROM company_trust_score),
              'items', COALESCE((
                SELECT json_agg(row_to_json(r)) FROM (
                  SELECT t.company_id, c.name, c.state, t.score, c.rating_avg, c.reviews_count, t.computed_at
                  FROM company_trust_score t
                  JOIN companies c ON c.id = t.company_id
                  ORDER BY t.score DESC NULLS LAST LIMIT {int(limit)}
                ) r
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "trust.leaderboard", "R0", run, render_generic("Trust Score Leaderboard"))

    # ── avalia ranking ──
    @cli.group("ranking")
    def ranking_group() -> None:
        """Auditoria de Ranking Orgânico e Snapshots Históricos [R0]."""

    @ranking_group.command("audit")
    @click.option("--limit", default=20, type=int)
    @pass_ctx
    def ranking_audit_cmd(ctx: Any, limit: int) -> None:
        """Audita pontuação de ranking atual vs snapshots históricos (company_ranking_score) [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'scored_companies', (SELECT COUNT(*) FROM company_ranking_score),
              'snapshots_total', (SELECT COUNT(*) FROM company_ranking_snapshots),
              'latest_snapshot_date', (SELECT MAX(snapshot_date) FROM company_ranking_snapshots),
              'items', COALESCE((
                SELECT json_agg(row_to_json(r)) FROM (
                  SELECT r.company_id, c.name, c.state, r.score, c.priority_score, r.computed_at
                  FROM company_ranking_score r
                  JOIN companies c ON c.id = r.company_id
                  ORDER BY r.score DESC NULLS LAST LIMIT {int(limit)}
                ) r
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "ranking.audit", "R0", run, render_generic("Organic Ranking Audit"))

    @ranking_group.command("snapshots")
    @click.option("--company-id", default=None, type=int)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def ranking_snapshots_cmd(ctx: Any, company_id: Optional[int], limit: int) -> None:
        """Lista histórico de posições e percentis em company_ranking_snapshots [R0]."""
        def run() -> Dict[str, Any]:
            where = f"company_id = {int(company_id)}" if company_id else ""
            return table_overview(
                ctx.backend,
                "company_ranking_snapshots",
                ["id", "company_id", "scope_type", "rank_position", "percentile", "score", "snapshot_date"],
                where=where,
                limit=limit,
                group_by_col="scope_type",
            )

        execute_command(ctx, "ranking.snapshots", "R0", run, render_generic("Ranking Historical Snapshots"))
