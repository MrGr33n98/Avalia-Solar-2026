"""Zero-Boot backend connector and business logic for cli-anything-avalia.

Executes parameterized SQL returning JSON directly via ab0-postgres (local Docker
or remote SSH) in ~20-80ms without booting a 300MB Rails process for R0/R1 reads,
and enforces Plan/Apply (--dry-run + mandatory --reason + audit records) for R2/R3 mutations.
"""

from __future__ import annotations

import datetime
import json
import os
import shlex
import subprocess
import time
import urllib.error
import urllib.request
from typing import Any, Callable, Dict, List, Optional


VERSION = "0.4.0"
VALID_IBGE_UFS = (
    "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG",
    "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
)
CITY_ACCENT_FIXES = {
    "cuiaba": "Cuiabá",
    "sao paulo": "São Paulo",
    "florianopolis": "Florianópolis",
    "goiania": "Goiânia",
    "belem": "Belém",
    "brasilia": "Brasília",
    "sao jose": "São José",
    "sao carlos": "São Carlos",
    "sao goncalo": "São Gonçalo",
    "teofilo otoni": "Teófilo Otoni",
    "jaragua do sul": "Jaraguá do Sul",
}
CANONICAL_SOLAR_BRANDS = ("WEG", "GoodWe", "Growatt", "Deye", "Fronius", "Sungrow", "Canadian", "Jinko", "Trina", "BYD", "Intelbras", "Solis", "Huawei", "Enphase")
DEFAULT_PROD_SSH_TARGET = os.environ.get("AVALIA_PROD_SSH", "root@64.225.59.107")
DEFAULT_LOCAL_API_URL = os.environ.get("AVALIA_LOCAL_API_URL", "http://127.0.0.1:3001")
DEFAULT_PROD_API_URL = os.environ.get("AVALIA_PROD_API_URL", "https://api.avaliasolar.com.br")


class AvaliaBackendError(RuntimeError):
    """Raised when a backend operation fails."""


class AvaliaValidationError(ValueError):
    """Raised when command arguments or safety gates fail validation."""


def validate_reason(reason: Optional[str]) -> str:
    """Enforce mandatory audit reason on R2/R3 mutations."""
    cleaned = (reason or "").strip()
    if len(cleaned) < 5:
        raise AvaliaValidationError(
            "Operações mutáveis (R2/R3) exigem --reason com pelo menos 5 caracteres para auditoria."
        )
    return cleaned


def sql_literal(val: Any) -> str:
    """Safely format a Python scalar as a PostgreSQL literal."""
    if val is None:
        return "NULL"
    if isinstance(val, bool):
        return "TRUE" if val else "FALSE"
    if isinstance(val, int):
        return str(val)
    if isinstance(val, float):
        return str(val)
    text = str(val).replace("'", "''")
    return f"'{text}'"


class AvaliaBackend:
    """Zero-Boot connector for Avalia Solar local and production environments."""

    def __init__(
        self,
        env: str = "local",
        runner: Optional[Callable[[str, str], str]] = None,
    ) -> None:
        if env not in ("local", "prod"):
            raise AvaliaValidationError(f"Ambiente inválido: {env}. Use 'local' ou 'prod'.")
        self.env = env
        self._custom_runner = runner

    def run_sql_json(self, sql_expr: str) -> Any:
        """Wrap a SQL query or JSON expression and parse its JSON result."""
        if self._custom_runner is not None:
            raw = self._custom_runner(self.env, sql_expr)
            return json.loads(raw) if isinstance(raw, str) else raw

        psql_script = (
            'DB_USER="${POSTGRES_USER:-postgres}"; '
            'DB_NAME="${POSTGRES_DB:-ab0_development}"; '
            'psql -v ON_ERROR_STOP=1 -U "$DB_USER" -d "$DB_NAME" -t -A'
        )
        if self.env == "local":
            cmd = ["docker", "exec", "-i", "ab0-postgres", "sh", "-c", psql_script]
        else:
            remote_cmd = f"docker exec -i ab0-postgres sh -c {shlex.quote(psql_script)}"
            cmd = [
                "ssh",
                "-o",
                "BatchMode=yes",
                "-o",
                "ConnectTimeout=10",
                DEFAULT_PROD_SSH_TARGET,
                remote_cmd,
            ]

        proc = subprocess.run(
            cmd,
            input=sql_expr,
            text=True,
            capture_output=True,
            timeout=30,
            check=False,
        )
        if proc.returncode != 0:
            err = (proc.stderr or proc.stdout or "").strip()
            raise AvaliaBackendError(f"Falha ao executar SQL no ambiente '{self.env}': {err}")

        lines = [line.strip() for line in (proc.stdout or "").splitlines() if line.strip()]
        if not lines:
            return {}
        for line in reversed(lines):
            if line.startswith("{") or line.startswith("["):
                return json.loads(line)
        return json.loads(lines[-1])

    # -------------------------------------------------------------------------
    # 1. FOUNDER BRIEFING (R0)
    # -------------------------------------------------------------------------
    def founder_briefing(self) -> Dict[str, Any]:
        sql = """
        SELECT json_build_object(
          'queues', json_build_object(
            'pending_claims', (SELECT COUNT(*) FROM company_access_requests WHERE status = 'pending'),
            'pending_reviews', (SELECT COUNT(*) FROM reviews WHERE status = 0),
            'pending_changes', (SELECT COUNT(*) FROM pending_changes WHERE status = 'pending'),
            'leads_last_24h', (SELECT COUNT(*) FROM leads WHERE created_at >= NOW() - INTERVAL '24 hours'),
            'leads_total', (SELECT COUNT(*) FROM leads)
          ),
          'companies', json_build_object(
            'total', (SELECT COUNT(*) FROM companies),
            'active', (SELECT COUNT(*) FROM companies WHERE status = 'active'),
            'verified', (SELECT COUNT(*) FROM companies WHERE verified = TRUE),
            'with_paid_plan', (SELECT COUNT(*) FROM companies c JOIN plans p ON p.id = c.plan_id WHERE p.price > 0)
          ),
          'plans_distribution', COALESCE((
            SELECT json_agg(row_to_json(t)) FROM (
              SELECT COALESCE(p.name, 'Sem Plano (NULL)') AS plan_name,
                     p.id AS plan_id,
                     COUNT(c.id) AS companies_count
              FROM companies c
              LEFT JOIN plans p ON p.id = c.plan_id
              GROUP BY p.id, p.name
              ORDER BY companies_count DESC
            ) t
          ), '[]'::json)
        )::text;
        """
        data = self.run_sql_json(sql)
        queues = data.get("queues", {})
        action_items: List[str] = []
        if queues.get("pending_claims", 0) > 0:
            action_items.append(
                f"Aprovar/analisar {queues['pending_claims']} reivindicação(ões) de empresa (avalia company claims-list)"
            )
        if queues.get("pending_reviews", 0) > 0:
            action_items.append(
                f"Moderar {queues['pending_reviews']} avaliação(ões) na fila (avalia reputation queue)"
            )
        if queues.get("pending_changes", 0) > 0:
            action_items.append(
                f"Revisar {queues['pending_changes']} alteração(ões) cadastral(is) pendente(s)"
            )
        if not action_items:
            action_items.append("Filas críticas zeradas. Focar em conversão Free -> Pago (avalia revenue upgrade-candidates).")
        data["recommended_founder_actions"] = action_items
        return data

    # -------------------------------------------------------------------------
    # 2. SYSTEM DOCTOR & GLOBAL COUNTER SYNC (R0 / R2)
    # -------------------------------------------------------------------------
    def system_doctor(self) -> Dict[str, Any]:
        t0 = time.monotonic()
        sql = """
        SELECT json_build_object(
          'postgres_ok', TRUE,
          'database_name', current_database(),
          'server_version', version(),
          'active_connections', (SELECT COUNT(*) FROM pg_stat_activity),
          'companies_count', (SELECT COUNT(*) FROM companies),
          'plans_count', (SELECT COUNT(*) FROM plans)
        )::text;
        """
        db_info = self.run_sql_json(sql)
        db_latency_ms = round((time.monotonic() - t0) * 1000, 1)

        api_url = DEFAULT_LOCAL_API_URL if self.env == "local" else DEFAULT_PROD_API_URL
        api_ok = False
        api_status = None
        try:
            req = urllib.request.Request(f"{api_url}/api/v1/billing/plans", method="GET")
            with urllib.request.urlopen(req, timeout=5) as resp:
                api_status = resp.status
                api_ok = 200 <= resp.status < 300
        except Exception:
            api_ok = False

        return {
            "status": "healthy" if db_info.get("postgres_ok") else "degraded",
            "database": {
                **db_info,
                "query_latency_ms": db_latency_ms,
            },
            "http_api": {
                "url": api_url,
                "reachable": api_ok,
                "http_status": api_status,
            },
        }

    def system_sync_all_counters(self, reason: str, dry_run: bool = True) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        audit_sql = """
        SELECT json_build_object(
          'categories_drifted', (
            SELECT COUNT(*) FROM categories cat
            WHERE COALESCE(cat.companies_count, 0) <> (
              SELECT COUNT(*) FROM categories_companies cc WHERE cc.category_id = cat.id
            )
          ),
          'companies_reviews_drifted', (
            SELECT COUNT(*) FROM companies c
            WHERE COALESCE(c.reviews_count, 0) <> (
              SELECT COUNT(*) FROM reviews r WHERE r.company_id = c.id AND r.status = 1
            )
          ),
          'companies_leads_drifted', (
            SELECT COUNT(*) FROM companies c
            WHERE COALESCE(c.leads_count, 0) <> (
              SELECT COUNT(*) FROM leads l WHERE l.company_id = c.id
            )
          )
        )::text;
        """
        counts = self.run_sql_json(audit_sql)
        preview = {
            "action": "system.sync-all-counters",
            "drifted_counts": counts,
            "total_drifted_records": sum(int(v or 0) for v in counts.values()),
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or preview["total_drifted_records"] == 0:
            return preview

        mutate_sql = """
        BEGIN;
        UPDATE categories cat
        SET companies_count = (SELECT COUNT(*) FROM categories_companies cc WHERE cc.category_id = cat.id),
            updated_at = NOW()
        WHERE COALESCE(cat.companies_count, 0) <> (
          SELECT COUNT(*) FROM categories_companies cc WHERE cc.category_id = cat.id
        );

        UPDATE companies c
        SET reviews_count = (SELECT COUNT(*) FROM reviews r WHERE r.company_id = c.id AND r.status = 1),
            rating_avg = COALESCE((SELECT ROUND(AVG(r.rating)::numeric, 2) FROM reviews r WHERE r.company_id = c.id AND r.status = 1), 0),
            updated_at = NOW()
        WHERE COALESCE(c.reviews_count, 0) <> (
          SELECT COUNT(*) FROM reviews r WHERE r.company_id = c.id AND r.status = 1
        );

        UPDATE companies c
        SET leads_count = (SELECT COUNT(*) FROM leads l WHERE l.company_id = c.id),
            updated_at = NOW()
        WHERE COALESCE(c.leads_count, 0) <> (
          SELECT COUNT(*) FROM leads l WHERE l.company_id = c.id
        );
        COMMIT;
        SELECT json_build_object('synced_all', TRUE)::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    # -------------------------------------------------------------------------
    # 3. BILLING DRIFT AUDIT, PLANS, BACKFILL & ENTITLEMENTS (R0 / R2 / R3)
    # -------------------------------------------------------------------------
    def billing_plans_list(self, public_only: bool = False) -> Dict[str, Any]:
        where_clause = "WHERE is_public = TRUE" if public_only else ""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT id, name, price::float AS price, is_public, display_order,
                 stripe_product_id, stripe_price_id_monthly, stripe_price_id_yearly,
                 (SELECT COUNT(*) FROM companies c WHERE c.plan_id = plans.id) AS companies_count
          FROM plans
          {where_clause}
          ORDER BY id ASC
        ) t;
        """
        plans = self.run_sql_json(sql)
        return {"plans": plans, "count": len(plans)}

    def billing_drift_audit(self) -> Dict[str, Any]:
        sql = """
        SELECT json_build_object(
          'plans', COALESCE((
            SELECT json_agg(row_to_json(p)) FROM (
              SELECT id, name, price::float AS price, is_public,
                     stripe_product_id, stripe_price_id_monthly, stripe_price_id_yearly
              FROM plans ORDER BY id ASC
            ) p
          ), '[]'::json),
          'paid_companies_without_stripe_sub', COALESCE((
            SELECT json_agg(row_to_json(c)) FROM (
              SELECT comp.id, comp.name, comp.plan_id, pl.name AS plan_name
              FROM companies comp
              JOIN plans pl ON pl.id = comp.plan_id
              LEFT JOIN billing_company_subscriptions bcs
                ON bcs.company_id = comp.id AND bcs.status IN ('active', 'trialing')
              WHERE pl.price > 0 AND bcs.id IS NULL
              ORDER BY comp.id ASC
            ) c
          ), '[]'::json)
        )::text;
        """
        raw = self.run_sql_json(sql)
        plans = raw.get("plans", [])
        paid_without_sub = raw.get("paid_companies_without_stripe_sub", [])

        issues: List[Dict[str, Any]] = []
        seen_prices: Dict[str, int] = {}

        for p in plans:
            pid = p["id"]
            is_pub = p.get("is_public", False)
            price_val = float(p.get("price") or 0)
            m_id = (p.get("stripe_price_id_monthly") or "").strip()
            y_id = (p.get("stripe_price_id_yearly") or "").strip()

            if is_pub and price_val > 0:
                if not m_id or not y_id:
                    issues.append({
                        "severity": "high",
                        "code": "MISSING_STRIPE_PRICE_ID",
                        "plan_id": pid,
                        "message": f"Plano público pago '{p['name']}' (ID {pid}) está sem stripe_price_id_monthly ou yearly.",
                    })
                elif m_id == y_id:
                    issues.append({
                        "severity": "critical",
                        "code": "IDENTICAL_6M_12M_PRICE_ID",
                        "plan_id": pid,
                        "message": f"Plano '{p['name']}' (ID {pid}) usa o mesmo Stripe Price ID ({m_id}) para 6m e 12m.",
                    })

            for label, val in (("monthly", m_id), ("yearly", y_id)):
                if val:
                    if val in seen_prices and seen_prices[val] != pid:
                        issues.append({
                            "severity": "critical",
                            "code": "DUPLICATE_STRIPE_PRICE_ACROSS_PLANS",
                            "plan_id": pid,
                            "message": f"Stripe Price ID {val} ({label}) duplicado entre os planos {seen_prices[val]} e {pid}.",
                        })
                    seen_prices[val] = pid

        return {
            "status": "healthy" if not issues else "drift_detected",
            "issues_count": len(issues),
            "issues": issues,
            "public_plans_count": sum(1 for p in plans if p.get("is_public")),
            "plans": plans,
            "paid_companies_without_stripe_subscription": paid_without_sub,
        }

    def billing_grant_plan(
        self,
        company_id: int,
        plan_id: int,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        check_sql = f"""
        SELECT json_build_object(
          'company', (SELECT row_to_json(c) FROM (SELECT id, name, plan_id, status FROM companies WHERE id = {int(company_id)}) c),
          'target_plan', (SELECT row_to_json(p) FROM (SELECT id, name, price::float AS price FROM plans WHERE id = {int(plan_id)}) p)
        )::text;
        """
        state = self.run_sql_json(check_sql)
        comp = state.get("company")
        tplan = state.get("target_plan")
        if not comp:
            raise AvaliaValidationError(f"Empresa ID {company_id} não encontrada.")
        if not tplan:
            raise AvaliaValidationError(f"Plano ID {plan_id} não encontrado.")

        plan_preview = {
            "action": "billing.grant-plan",
            "company_id": comp["id"],
            "company_name": comp["name"],
            "before": {"plan_id": comp.get("plan_id"), "status": comp.get("status")},
            "after": {"plan_id": tplan["id"], "plan_name": tplan["name"], "status": comp.get("status") or "active"},
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return plan_preview

        mutate_sql = f"""
        BEGIN;
        UPDATE companies
        SET plan_id = {int(plan_id)},
            updated_at = NOW()
        WHERE id = {int(company_id)};
        COMMIT;
        SELECT json_build_object('updated_company_id', {int(company_id)}, 'new_plan_id', {int(plan_id)})::text;
        """
        self.run_sql_json(mutate_sql)
        return plan_preview

    def billing_backfill_free_plan(
        self,
        reason: str,
        batch_size: int = 200,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = f"""
        SELECT json_build_object(
          'free_plan', (SELECT row_to_json(p) FROM (SELECT id, name, price::float AS price FROM plans WHERE COALESCE(price, 0) = 0 ORDER BY id ASC LIMIT 1) p),
          'total_null_plan_companies', (SELECT COUNT(*) FROM companies WHERE plan_id IS NULL),
          'sample_ids', COALESCE((
            SELECT json_agg(id) FROM (
              SELECT id FROM companies WHERE plan_id IS NULL ORDER BY id ASC LIMIT {int(batch_size)}
            ) s
          ), '[]'::json)
        )::text;
        """
        info = self.run_sql_json(sql)
        free_plan = info.get("free_plan")
        if not free_plan:
            raise AvaliaValidationError("Nenhum Plano Free (price = 0) encontrado na tabela plans.")

        target_ids = info.get("sample_ids") or []
        preview = {
            "action": "billing.backfill-free-plan",
            "free_plan_id": free_plan["id"],
            "free_plan_name": free_plan["name"],
            "total_null_plan_companies": info.get("total_null_plan_companies", 0),
            "batch_size": batch_size,
            "companies_to_update_in_batch": len(target_ids),
            "sample_company_ids": target_ids[:15],
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not target_ids:
            return preview

        mutate_sql = f"""
        BEGIN;
        UPDATE companies
        SET plan_id = {int(free_plan['id'])},
            updated_at = NOW()
        WHERE id IN (
          SELECT id FROM companies WHERE plan_id IS NULL ORDER BY id ASC LIMIT {int(batch_size)}
        );
        COMMIT;
        SELECT json_build_object('backfilled_count', {len(target_ids)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def billing_check_entitlements(self, company_id: int) -> Dict[str, Any]:
        sql = f"""
        SELECT COALESCE((
          SELECT row_to_json(t) FROM (
            SELECT c.id, c.name, c.status, c.verified, c.social_proof_enabled,
                   c.cta_whatsapp_enabled, c.financing_enabled, c.p2p_chat_enabled,
                   c.plan_id,
                   p.name AS plan_name, COALESCE(p.price, 0)::float AS plan_price,
                   p.features AS plan_features_raw,
                   (SELECT COUNT(*) FROM company_projects cp WHERE cp.company_id = c.id AND cp.status = 'published') AS published_projects_count,
                   (SELECT COUNT(*) FROM reviews r WHERE r.company_id = c.id AND r.status = 1) AS approved_reviews_count,
                   (SELECT COUNT(*) FROM billing_company_subscriptions bcs WHERE bcs.company_id = c.id AND bcs.status IN ('active', 'trialing')) AS active_stripe_subs_count
            FROM companies c
            LEFT JOIN plans p ON p.id = c.plan_id
            WHERE c.id = {int(company_id)}
          ) t
        ), '{{}}'::json)::text;
        """
        c = self.run_sql_json(sql)
        if not c or not c.get("id"):
            raise AvaliaValidationError(f"Empresa ID {company_id} não encontrada.")

        features: Dict[str, Any] = {}
        if isinstance(c.get("plan_features_json"), dict) and c["plan_features_json"]:
            features = c["plan_features_json"]
        elif c.get("plan_features_raw"):
            try:
                raw_f = c["plan_features_raw"]
                features = json.loads(raw_f) if isinstance(raw_f, str) else (raw_f or {})
            except Exception:
                features = {}

        warnings: List[str] = []
        if features.get("verified_product") and not c.get("verified"):
            warnings.append(
                "Plano inclui 'verified_product', mas company.verified = FALSE (aguardando verificação documental)."
            )
        if features.get("social_proof") and not c.get("social_proof_enabled"):
            warnings.append(
                "Plano inclui 'social_proof', mas company.social_proof_enabled = FALSE na empresa."
            )
        if features.get("projects_showcase") and int(c.get("published_projects_count") or 0) == 0:
            warnings.append(
                "Plano libera vitrine de projetos ('projects_showcase'), mas a empresa possui 0 projetos publicados."
            )
        if float(c.get("plan_price") or 0) > 0 and int(c.get("active_stripe_subs_count") or 0) == 0:
            warnings.append(
                "Empresa está em plano pago sem assinatura ativa em billing_company_subscriptions (cortesia/manual)."
            )

        return {
            "company_id": c["id"],
            "company_name": c["name"],
            "plan_id": c.get("plan_id"),
            "plan_name": c.get("plan_name") or "Free / Sem Plano",
            "plan_price": c.get("plan_price", 0.0),
            "company_flags": {
                "status": c.get("status"),
                "verified": bool(c.get("verified")),
                "social_proof_enabled": bool(c.get("social_proof_enabled")),
                "cta_whatsapp_enabled": bool(c.get("cta_whatsapp_enabled")),
                "financing_enabled": bool(c.get("financing_enabled")),
                "p2p_chat_enabled": bool(c.get("p2p_chat_enabled")),
            },
            "usage_counts": {
                "published_projects": c.get("published_projects_count", 0),
                "approved_reviews": c.get("approved_reviews_count", 0),
                "active_stripe_subscriptions": c.get("active_stripe_subs_count", 0),
            },
            "enabled_plan_features": [k for k, v in features.items() if v is True or (isinstance(v, int) and v > 0)],
            "plan_features_raw": features,
            "entitlement_warnings": warnings,
        }

    # -------------------------------------------------------------------------
    # 4. COMPANY HEALTH & CLAIMS (R0 / R2)
    # -------------------------------------------------------------------------
    def company_health(self, company_id: int, with_actions: bool = True) -> Dict[str, Any]:
        sql = f"""
        SELECT COALESCE((
          SELECT row_to_json(t) FROM (
            SELECT c.id, c.name, c.slug, c.status, c.verified, c.description,
                   c.website, c.phone, c.whatsapp, c.email_public, c.cnpj,
                   c.state, c.city, c.address, c.latitude, c.longitude,
                   c.working_hours, c.payment_methods, c.certifications,
                   c.founded_year, c.employees_count, c.social_proof_enabled,
                   c.cta_whatsapp_enabled, c.ga4_property_id, c.plan_id,
                   p.name AS plan_name,
                   COALESCE(c.reviews_count, 0) AS reviews_count,
                   COALESCE(c.rating_avg, 0)::float AS rating_avg,
                   (SELECT COUNT(*) FROM categories_companies cc WHERE cc.company_id = c.id) AS categories_count,
                   (SELECT COUNT(*) FROM reviews r WHERE r.company_id = c.id AND r.reply IS NULL) AS unreplied_reviews_count,
                   (SELECT COUNT(*) FROM active_storage_attachments a WHERE a.record_type = 'Company' AND a.record_id = c.id AND a.name = 'logo') AS has_logo,
                   (SELECT COUNT(*) FROM active_storage_attachments a WHERE a.record_type = 'Company' AND a.record_id = c.id AND a.name = 'banner') AS has_banner
            FROM companies c
            LEFT JOIN plans p ON p.id = c.plan_id
            WHERE c.id = {int(company_id)}
          ) t
        ), '{{}}'::json)::text;
        """
        c = self.run_sql_json(sql)
        if not c or not c.get("id"):
            raise AvaliaValidationError(f"Empresa ID {company_id} não encontrada.")

        profile_checks = [
            ("profile_name_present", bool(c.get("name"))),
            ("profile_description_present", bool(c.get("description"))),
            ("profile_logo_present", (c.get("has_logo") or 0) > 0),
            ("profile_banner_present", (c.get("has_banner") or 0) > 0),
            ("profile_contact_present", any(bool(c.get(k)) for k in ("website", "phone", "whatsapp", "email_public"))),
            ("profile_address_present", bool(c.get("city")) and bool(c.get("state"))),
            ("profile_cnpj_present", bool(c.get("cnpj"))),
            ("profile_categories_present", (c.get("categories_count") or 0) > 0),
        ]
        profile_score = round((sum(1 for _, ok in profile_checks if ok) / len(profile_checks)) * 100)

        rev_count = int(c.get("reviews_count") or 0)
        rating_avg = float(c.get("rating_avg") or 0.0)
        reputation_pts = (
            (35 if rev_count >= 1 else 0)
            + (25 if rev_count >= 5 else 0)
            + (20 if rating_avg >= 4.0 else 0)
            + (20 if c.get("verified") else 0)
        )

        discoverability_pts = (
            (40 if (c.get("categories_count") or 0) > 0 else 0)
            + (30 if bool(c.get("city")) and bool(c.get("state")) else 0)
            + (30 if c.get("latitude") is not None and c.get("longitude") is not None else 0)
        )

        integration_pts = (
            (50 if c.get("cta_whatsapp_enabled") or bool(c.get("whatsapp")) else 0)
            + (50 if bool(c.get("ga4_property_id")) else 0)
        )

        content_pts = (
            (50 if bool(c.get("description")) and len(str(c.get("description"))) >= 60 else 0)
            + (50 if bool(c.get("working_hours")) or bool(c.get("certifications")) else 0)
        )

        dimensions = {
            "profile": profile_score,
            "reputation": reputation_pts,
            "content": content_pts,
            "discoverability": discoverability_pts,
            "integration": integration_pts,
        }
        overall_score = round(sum(dimensions.values()) / 5.0)
        missing_items = [name.replace("_present", "_missing") for name, ok in profile_checks if not ok]

        actions: List[Dict[str, Any]] = []
        if with_actions:
            if (c.get("categories_count") or 0) == 0:
                actions.append({"id": "add_categories", "priority": 95, "severity": "high", "title": "Associe a empresa a categorias"})
            if not any(bool(c.get(k)) for k in ("website", "phone", "whatsapp", "email_public")):
                actions.append({"id": "add_contact_info", "priority": 90, "severity": "high", "title": "Adicione canais de contato (WhatsApp/Telefone)"})
            if (c.get("unreplied_reviews_count") or 0) > 0:
                actions.append({"id": "reply_to_reviews", "priority": 85, "severity": "medium", "title": f"Responda a {c['unreplied_reviews_count']} avaliação(ões) pendente(s)"})
            if not c.get("description"):
                actions.append({"id": "add_description", "priority": 80, "severity": "medium", "title": "Escreva uma descrição institucional da empresa"})
            if (c.get("has_logo") or 0) == 0:
                actions.append({"id": "add_logo", "priority": 75, "severity": "medium", "title": "Adicione a logo da empresa"})
            if rev_count < 5:
                actions.append({"id": "invite_reviews", "priority": 70, "severity": "medium", "title": "Convide clientes para atingir 5 avaliações verificadas"})

        return {
            "company_id": c["id"],
            "name": c["name"],
            "city": c.get("city"),
            "state": c.get("state"),
            "plan_id": c.get("plan_id"),
            "plan_name": c.get("plan_name") or "Free / Sem Plano",
            "verified": bool(c.get("verified")),
            "score": overall_score,
            "max_score": 100,
            "dimensions": dimensions,
            "missing_items": missing_items,
            "next_best_actions": actions,
        }

    def company_claims_list(self, status: str = "pending") -> Dict[str, Any]:
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT car.id, car.company_id, c.name AS company_name, car.user_id,
                 u.email AS user_email, u.name AS user_name, car.status,
                 car.message, car.created_at
          FROM company_access_requests car
          LEFT JOIN companies c ON c.id = car.company_id
          LEFT JOIN users u ON u.id = car.user_id
          WHERE car.status = {sql_literal(status)}
          ORDER BY car.created_at DESC
          LIMIT 50
        ) t;
        """
        claims = self.run_sql_json(sql)
        return {"status_filter": status, "count": len(claims), "claims": claims}

    def company_approve_claim(
        self,
        claim_id: int,
        reason: str,
        verify_badge: bool = False,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = f"""
        SELECT COALESCE((
          SELECT row_to_json(t) FROM (
            SELECT car.id, car.company_id, c.name AS company_name, c.verified AS company_verified,
                   car.user_id, u.email AS user_email, car.status
            FROM company_access_requests car
            LEFT JOIN companies c ON c.id = car.company_id
            LEFT JOIN users u ON u.id = car.user_id
            WHERE car.id = {int(claim_id)}
          ) t
        ), '{{}}'::json)::text;
        """
        claim = self.run_sql_json(sql)
        if not claim or not claim.get("id"):
            raise AvaliaValidationError(f"CompanyAccessRequest ID {claim_id} não encontrada.")

        preview = {
            "action": "company.approve-claim",
            "claim_id": claim["id"],
            "company_id": claim.get("company_id"),
            "company_name": claim.get("company_name"),
            "user_id": claim.get("user_id"),
            "user_email": claim.get("user_email"),
            "before": {"status": claim.get("status"), "company_verified": claim.get("company_verified")},
            "after": {
                "status": "approved",
                "company_verified": True if verify_badge else claim.get("company_verified"),
            },
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        verify_sql = (
            f"UPDATE companies SET verified = TRUE, updated_at = NOW() WHERE id = {int(claim['company_id'])};"
            if verify_badge and claim.get("company_id")
            else ""
        )
        mutate_sql = f"""
        BEGIN;
        UPDATE company_access_requests
        SET status = 'approved',
            admin_note = {sql_literal(cleaned_reason)},
            reviewed_at = NOW(),
            updated_at = NOW()
        WHERE id = {int(claim_id)};
        {verify_sql}
        COMMIT;
        SELECT json_build_object('approved_claim_id', {int(claim_id)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    # -------------------------------------------------------------------------
    # 5. REPUTATION & REVIEWS (R0 / R2)
    # -------------------------------------------------------------------------
    def reputation_queue(self, limit: int = 20) -> Dict[str, Any]:
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT r.id, r.company_id, c.name AS company_name, r.rating::float AS rating,
                 r.headline, LEFT(COALESCE(r.comment, ''), 200) AS comment_excerpt,
                 r.status, r.verified, r.capture_flow_source, r.created_at
          FROM reviews r
          LEFT JOIN companies c ON c.id = r.company_id
          WHERE r.status = 0
          ORDER BY r.created_at DESC
          LIMIT {int(limit)}
        ) t;
        """
        reviews = self.run_sql_json(sql)
        return {"pending_count": len(reviews), "reviews": reviews}

    def reputation_moderate(
        self,
        review_id: int,
        action: str,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        if action not in ("approve", "reject"):
            raise AvaliaValidationError("Ação inválida: use 'approve' ou 'reject'.")
        cleaned_reason = validate_reason(reason)
        new_status = "approved" if action == "approve" else "rejected"
        new_status_int = 1 if action == "approve" else 2

        sql = f"""
        SELECT COALESCE((
          SELECT row_to_json(t) FROM (
            SELECT r.id, r.company_id, c.name AS company_name, r.rating::float AS rating,
                   r.status, LEFT(COALESCE(r.comment, ''), 140) AS comment_excerpt
            FROM reviews r
            LEFT JOIN companies c ON c.id = r.company_id
            WHERE r.id = {int(review_id)}
          ) t
        ), '{{}}'::json)::text;
        """
        rev = self.run_sql_json(sql)
        if not rev or not rev.get("id"):
            raise AvaliaValidationError(f"Review ID {review_id} não encontrada.")

        preview = {
            "action": f"reputation.{action}",
            "review_id": rev["id"],
            "company_id": rev.get("company_id"),
            "company_name": rev.get("company_name"),
            "before": {"status": rev.get("status")},
            "after": {"status": new_status, "status_code": new_status_int},
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        mutate_sql = f"""
        BEGIN;
        UPDATE reviews
        SET status = {new_status_int},
            moderation_notes = {sql_literal(cleaned_reason)},
            moderated_at = NOW(),
            updated_at = NOW()
        WHERE id = {int(review_id)};
        COMMIT;
        SELECT json_build_object('moderated_review_id', {int(review_id)}, 'status', {sql_literal(new_status)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    # -------------------------------------------------------------------------
    # 6. REVENUE UPGRADE CANDIDATES (R1)
    # -------------------------------------------------------------------------
    def revenue_upgrade_candidates(
        self,
        limit: int = 10,
        state: Optional[str] = None,
    ) -> Dict[str, Any]:
        state_filter = f"AND c.state = {sql_literal(state.upper())}" if state else ""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT c.id, c.name, c.city, c.state, c.verified,
                 COALESCE(p.name, 'Free / Sem Plano') AS current_plan,
                 COALESCE(c.profile_views_count, 0) AS profile_views,
                 COALESCE(c.cta_clicks_count, 0) AS cta_clicks,
                 COALESCE(c.whatsapp_clicks_count, 0) AS whatsapp_clicks,
                 COALESCE(c.leads_count, 0) AS leads_count,
                 COALESCE(c.reviews_count, 0) AS reviews_count,
                 COALESCE((SELECT MAX(total_score) FROM intent_scores i WHERE i.company_id = c.id), 0)::float AS max_intent_score,
                 (COALESCE(c.profile_views_count, 0) + COALESCE(c.cta_clicks_count, 0) * 5 + COALESCE(c.reviews_count, 0) * 10) AS commercial_heat_score
          FROM companies c
          LEFT JOIN plans p ON p.id = c.plan_id
          WHERE (c.plan_id IS NULL OR COALESCE(p.price, 0) = 0)
            AND c.status = 'active'
            {state_filter}
          ORDER BY commercial_heat_score DESC, c.reviews_count DESC NULLS LAST, c.id ASC
          LIMIT {int(limit)}
        ) t;
        """
        candidates = self.run_sql_json(sql)
        return {"count": len(candidates), "state_filter": state, "candidates": candidates}

    # -------------------------------------------------------------------------
    # 7. LEADS STUCK (R0)
    # -------------------------------------------------------------------------
    def leads_stuck(self, older_than_hours: int = 2, limit: int = 20) -> Dict[str, Any]:
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT l.id, l.name, l.city, l.state, l.monthly_kwh, l.bill_value,
                 l.company_id, c.name AS target_company_name,
                 l.wizard_status, l.created_at
          FROM leads l
          LEFT JOIN companies c ON c.id = l.company_id
          WHERE l.created_at <= NOW() - INTERVAL '{int(older_than_hours)} hours'
            AND COALESCE(l.wizard_status, 'pending') NOT IN ('converted', 'closed', 'archived')
          ORDER BY l.created_at DESC
          LIMIT {int(limit)}
        ) t;
        """
        leads = self.run_sql_json(sql)
        return {"older_than_hours": older_than_hours, "count": len(leads), "leads": leads}

    # -------------------------------------------------------------------------
    # 8. CURATION AUDIT, PENDING CHANGES, DEDUPLICATION & MERGE (R0 / R1 / R2 / R3)
    # -------------------------------------------------------------------------
    def curation_audit(
        self,
        state: Optional[str] = None,
        detect_duplicates: bool = True,
    ) -> Dict[str, Any]:
        state_where = f"WHERE state = {sql_literal(state.upper())}" if state else ""
        sql = f"""
        SELECT json_build_object(
          'summary', (
            SELECT row_to_json(s) FROM (
              SELECT COUNT(*) AS total_companies,
                     COUNT(*) FILTER (WHERE phone IS NULL AND whatsapp IS NULL) AS missing_phone_or_whatsapp,
                     COUNT(*) FILTER (WHERE description IS NULL OR description = '') AS missing_description,
                     COUNT(*) FILTER (WHERE city IS NULL OR state IS NULL) AS missing_location,
                     COUNT(*) FILTER (WHERE cnpj IS NULL OR cnpj = '') AS missing_cnpj
              FROM companies
              {state_where}
            ) s
          ),
          'duplicate_names', COALESCE((
            SELECT json_agg(row_to_json(d)) FROM (
              SELECT LOWER(TRIM(name)) AS normalized_name,
                     COUNT(*) AS occurrences,
                     json_agg(json_build_object('id', id, 'name', name, 'city', city, 'state', state)) AS records
              FROM companies
              {state_where}
              GROUP BY LOWER(TRIM(name))
              HAVING COUNT(*) > 1
              ORDER BY COUNT(*) DESC
              LIMIT 25
            ) d
          ), '[]'::json)
        )::text;
        """
        res = self.run_sql_json(sql)
        if not detect_duplicates:
            res.pop("duplicate_names", None)
        return res

    def curation_pending_changes(self, status: str = "pending", limit: int = 30) -> Dict[str, Any]:
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT pc.id, pc.company_id, c.name AS company_name, pc.user_id,
                 pc.change_type, pc.status, pc.data, pc.created_at
          FROM pending_changes pc
          LEFT JOIN companies c ON c.id = pc.company_id
          WHERE pc.status = {sql_literal(status)}
          ORDER BY pc.created_at DESC
          LIMIT {int(limit)}
        ) t;
        """
        changes = self.run_sql_json(sql)
        return {"status_filter": status, "count": len(changes), "pending_changes": changes}

    def curation_resolve_change(
        self,
        change_id: int,
        action: str,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        if action not in ("approve", "reject"):
            raise AvaliaValidationError("Ação inválida: use 'approve' ou 'reject'.")
        cleaned_reason = validate_reason(reason)
        new_status = "approved" if action == "approve" else "rejected"

        sql = f"""
        SELECT COALESCE((
          SELECT row_to_json(t) FROM (
            SELECT pc.id, pc.company_id, c.name AS company_name,
                   pc.change_type, pc.status, pc.data
            FROM pending_changes pc
            LEFT JOIN companies c ON c.id = pc.company_id
            WHERE pc.id = {int(change_id)}
          ) t
        ), '{{}}'::json)::text;
        """
        pc = self.run_sql_json(sql)
        if not pc or not pc.get("id"):
            raise AvaliaValidationError(f"PendingChange ID {change_id} não encontrada.")

        preview = {
            "action": f"curation.resolve-change.{action}",
            "change_id": pc["id"],
            "company_id": pc.get("company_id"),
            "company_name": pc.get("company_name"),
            "change_type": pc.get("change_type"),
            "before": {"status": pc.get("status")},
            "after": {"status": new_status},
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        ts_col = "approved_at = NOW()" if action == "approve" else f"rejected_at = NOW(), rejection_reason = {sql_literal(cleaned_reason)}"
        mutate_sql = f"""
        BEGIN;
        UPDATE pending_changes
        SET status = {sql_literal(new_status)},
            {ts_col},
            updated_at = NOW()
        WHERE id = {int(change_id)};
        COMMIT;
        SELECT json_build_object('resolved_change_id', {int(change_id)}, 'status', {sql_literal(new_status)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def curation_clean_stale_changes(
        self,
        reason: str,
        company_id: Optional[int] = None,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        comp_filter = f"AND pc.company_id = {int(company_id)}" if company_id else ""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT id, company_id, change_type, data, created_at, kept_newest_id
          FROM (
            SELECT pc.id, pc.company_id, pc.change_type, pc.data, pc.created_at,
                   FIRST_VALUE(pc.id) OVER (
                     PARTITION BY pc.company_id, pc.change_type, COALESCE(pc.data::text, '')
                     ORDER BY pc.created_at DESC, pc.id DESC
                   ) AS kept_newest_id,
                   ROW_NUMBER() OVER (
                     PARTITION BY pc.company_id, pc.change_type, COALESCE(pc.data::text, '')
                     ORDER BY pc.created_at DESC, pc.id DESC
                   ) AS rn
            FROM pending_changes pc
            WHERE pc.status = 'pending' {comp_filter}
          ) ranked
          WHERE rn > 1
          ORDER BY id ASC
        ) t;
        """
        stale = self.run_sql_json(sql)
        stale_ids = [int(item["id"]) for item in stale]
        preview = {
            "action": "curation.clean-stale-changes",
            "company_filter": company_id,
            "stale_duplicates_count": len(stale_ids),
            "stale_change_ids": stale_ids,
            "stale_changes": stale,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not stale_ids:
            return preview

        id_list = ", ".join(str(i) for i in stale_ids)
        mutate_sql = f"""
        BEGIN;
        UPDATE pending_changes
        SET status = 'rejected',
            rejected_at = NOW(),
            rejection_reason = {sql_literal(cleaned_reason)},
            updated_at = NOW()
        WHERE id IN ({id_list});
        COMMIT;
        SELECT json_build_object('cleaned_count', {len(stale_ids)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def curation_deactivate_duplicate(
        self,
        duplicate_id: int,
        keep_id: int,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        if int(duplicate_id) == int(keep_id):
            raise AvaliaValidationError("O ID duplicado e o ID mantido (--keep) devem ser diferentes.")
        cleaned_reason = validate_reason(reason)

        sql = f"""
        SELECT json_build_object(
          'duplicate', (SELECT row_to_json(d) FROM (SELECT id, name, city, state, status, reviews_count FROM companies WHERE id = {int(duplicate_id)}) d),
          'master', (SELECT row_to_json(m) FROM (SELECT id, name, city, state, status, reviews_count FROM companies WHERE id = {int(keep_id)}) m)
        )::text;
        """
        pair = self.run_sql_json(sql)
        dup = pair.get("duplicate")
        master = pair.get("master")
        if not dup:
            raise AvaliaValidationError(f"Empresa duplicada ID {duplicate_id} não encontrada.")
        if not master:
            raise AvaliaValidationError(f"Empresa principal (--keep) ID {keep_id} não encontrada.")

        preview = {
            "action": "curation.deactivate-duplicate",
            "duplicate_company": dup,
            "keep_master_company": master,
            "before": {"duplicate_status": dup.get("status")},
            "after": {"duplicate_status": "inactive"},
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        mutate_sql = f"""
        BEGIN;
        UPDATE companies
        SET status = 'inactive',
            rejected_reason = {sql_literal(f"Duplicata de ID {keep_id}: {cleaned_reason}")},
            updated_at = NOW()
        WHERE id = {int(duplicate_id)};
        COMMIT;
        SELECT json_build_object('deactivated_id', {int(duplicate_id)}, 'kept_id', {int(keep_id)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def curation_merge_duplicates(
        self,
        keep_id: int,
        merge_id: int,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        if int(keep_id) == int(merge_id):
            raise AvaliaValidationError("Os IDs --keep e --merge devem ser diferentes.")
        cleaned_reason = validate_reason(reason)

        sql = f"""
        SELECT json_build_object(
          'master', (SELECT row_to_json(m) FROM (SELECT id, name, city, state, status FROM companies WHERE id = {int(keep_id)}) m),
          'duplicate', (SELECT row_to_json(d) FROM (SELECT id, name, city, state, status FROM companies WHERE id = {int(merge_id)}) d),
          'relations_to_transfer', json_build_object(
            'reviews', (SELECT COUNT(*) FROM reviews WHERE company_id = {int(merge_id)}),
            'leads', (SELECT COUNT(*) FROM leads WHERE company_id = {int(merge_id)}),
            'categories', (SELECT COUNT(*) FROM categories_companies WHERE company_id = {int(merge_id)}),
            'projects', (SELECT COUNT(*) FROM company_projects WHERE company_id = {int(merge_id)})
          )
        )::text;
        """
        info = self.run_sql_json(sql)
        master = info.get("master")
        dup = info.get("duplicate")
        if not master:
            raise AvaliaValidationError(f"Empresa master (--keep) ID {keep_id} não encontrada.")
        if not dup:
            raise AvaliaValidationError(f"Empresa duplicada (--merge) ID {merge_id} não encontrada.")

        preview = {
            "action": "curation.merge-duplicates",
            "keep_master_company": master,
            "merge_duplicate_company": dup,
            "relations_to_transfer": info.get("relations_to_transfer", {}),
            "after": {
                "master_status": master.get("status"),
                "duplicate_status": "inactive",
            },
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        mutate_sql = f"""
        BEGIN;
        INSERT INTO categories_companies (company_id, category_id)
        SELECT {int(keep_id)}, cc.category_id
        FROM categories_companies cc
        WHERE cc.company_id = {int(merge_id)}
          AND NOT EXISTS (
            SELECT 1 FROM categories_companies existing
            WHERE existing.company_id = {int(keep_id)} AND existing.category_id = cc.category_id
          );

        DELETE FROM categories_companies WHERE company_id = {int(merge_id)};
        UPDATE reviews SET company_id = {int(keep_id)}, updated_at = NOW() WHERE company_id = {int(merge_id)};
        UPDATE leads SET company_id = {int(keep_id)}, updated_at = NOW() WHERE company_id = {int(merge_id)};
        UPDATE company_projects SET company_id = {int(keep_id)}, updated_at = NOW() WHERE company_id = {int(merge_id)};

        UPDATE companies
        SET status = 'inactive',
            rejected_reason = {sql_literal(f"Merged into ID {keep_id}: {cleaned_reason}")},
            updated_at = NOW()
        WHERE id = {int(merge_id)};

        UPDATE companies
        SET reviews_count = (SELECT COUNT(*) FROM reviews r WHERE r.company_id = {int(keep_id)} AND r.status = 1),
            rating_avg = COALESCE((SELECT ROUND(AVG(r.rating)::numeric, 2) FROM reviews r WHERE r.company_id = {int(keep_id)} AND r.status = 1), 0),
            leads_count = (SELECT COUNT(*) FROM leads l WHERE l.company_id = {int(keep_id)}),
            updated_at = NOW()
        WHERE id = {int(keep_id)};
        COMMIT;
        SELECT json_build_object('merged_from', {int(merge_id)}, 'into_master', {int(keep_id)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    # -------------------------------------------------------------------------
    # 8B. CATEGORIES MANAGEMENT & AUTO-CLASSIFICATION (R0 / R2)
    # -------------------------------------------------------------------------
    def category_list(self, empty_only: bool = False) -> Dict[str, Any]:
        sql = """
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT cat.id, cat.name, cat.seo_url, cat.parent_id, cat.kind,
                 cat.status, cat.featured,
                 COALESCE(cat.companies_count, 0) AS cached_companies_count,
                 (SELECT COUNT(*) FROM categories_companies cc WHERE cc.category_id = cat.id) AS actual_companies_count,
                 (SELECT COUNT(*) FROM companies c WHERE c.primary_category_id = cat.id) AS primary_companies_count,
                 (cat.seo_title IS NOT NULL AND cat.seo_title <> '') AS has_seo_title
          FROM categories cat
          ORDER BY cat.parent_id NULLS FIRST, cat.id ASC
        ) t;
        """
        cats = self.run_sql_json(sql)
        if empty_only:
            cats = [c for c in cats if int(c.get("actual_companies_count") or 0) == 0]
        drift_count = sum(
            1 for c in cats if int(c.get("cached_companies_count") or 0) != int(c.get("actual_companies_count") or 0)
        )
        return {
            "count": len(cats),
            "empty_only": empty_only,
            "counter_cache_drift_count": drift_count,
            "categories": cats,
        }

    def category_uncategorized_companies(
        self,
        state: Optional[str] = None,
        limit: int = 30,
    ) -> Dict[str, Any]:
        state_filter = f"AND c.state = {sql_literal(state.upper())}" if state else ""
        sql = f"""
        SELECT json_build_object(
          'total_uncategorized_active', (
            SELECT COUNT(*)
            FROM companies c
            LEFT JOIN categories_companies cc ON cc.company_id = c.id
            WHERE c.status = 'active' AND cc.category_id IS NULL {state_filter}
          ),
          'companies', COALESCE((
            SELECT json_agg(row_to_json(t)) FROM (
              SELECT c.id, c.name, c.city, c.state, c.primary_category_id, c.verified
              FROM companies c
              LEFT JOIN categories_companies cc ON cc.company_id = c.id
              WHERE c.status = 'active' AND cc.category_id IS NULL {state_filter}
              ORDER BY c.verified DESC, c.id ASC
              LIMIT {int(limit)}
            ) t
          ), '[]'::json)
        )::text;
        """
        return self.run_sql_json(sql)

    def category_assign(
        self,
        company_id: int,
        category_id: int,
        reason: str,
        set_primary: bool = True,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = f"""
        SELECT json_build_object(
          'company', (SELECT row_to_json(c) FROM (SELECT id, name, city, state, primary_category_id FROM companies WHERE id = {int(company_id)}) c),
          'category', (SELECT row_to_json(cat) FROM (SELECT id, name, seo_url, status FROM categories WHERE id = {int(category_id)}) cat),
          'already_linked', EXISTS(SELECT 1 FROM categories_companies WHERE company_id = {int(company_id)} AND category_id = {int(category_id)})
        )::text;
        """
        info = self.run_sql_json(sql)
        comp = info.get("company")
        cat = info.get("category")
        if not comp:
            raise AvaliaValidationError(f"Empresa ID {company_id} não encontrada.")
        if not cat:
            raise AvaliaValidationError(f"Categoria ID {category_id} não encontrada.")

        already = bool(info.get("already_linked"))
        preview = {
            "action": "category.assign",
            "company_id": comp["id"],
            "company_name": comp["name"],
            "category_id": cat["id"],
            "category_name": cat["name"],
            "before": {
                "already_linked": already,
                "primary_category_id": comp.get("primary_category_id"),
            },
            "after": {
                "linked": True,
                "primary_category_id": cat["id"] if set_primary else comp.get("primary_category_id"),
            },
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        insert_link_sql = (
            ""
            if already
            else f"INSERT INTO categories_companies (company_id, category_id) VALUES ({int(company_id)}, {int(category_id)});"
        )
        primary_sql = (
            f"UPDATE companies SET primary_category_id = {int(category_id)}, updated_at = NOW() WHERE id = {int(company_id)};"
            if set_primary
            else ""
        )
        sync_counter_sql = f"""
        UPDATE categories
        SET companies_count = (SELECT COUNT(*) FROM categories_companies WHERE category_id = {int(category_id)}),
            updated_at = NOW()
        WHERE id = {int(category_id)};
        """
        mutate_sql = f"""
        BEGIN;
        {insert_link_sql}
        {primary_sql}
        {sync_counter_sql}
        COMMIT;
        SELECT json_build_object('assigned', TRUE, 'company_id', {int(company_id)}, 'category_id', {int(category_id)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def category_sync_counters(self, reason: str, dry_run: bool = True) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        listing = self.category_list(empty_only=False)
        drifted = [
            {
                "id": c["id"],
                "name": c["name"],
                "cached_companies_count": c["cached_companies_count"],
                "actual_companies_count": c["actual_companies_count"],
            }
            for c in listing.get("categories", [])
            if int(c.get("cached_companies_count") or 0) != int(c.get("actual_companies_count") or 0)
        ]
        preview = {
            "action": "category.sync-counters",
            "drifted_categories_count": len(drifted),
            "drifted_categories": drifted,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not drifted:
            return preview

        mutate_sql = """
        BEGIN;
        UPDATE categories cat
        SET companies_count = (SELECT COUNT(*) FROM categories_companies cc WHERE cc.category_id = cat.id),
            updated_at = NOW()
        WHERE COALESCE(cat.companies_count, 0) <> (SELECT COUNT(*) FROM categories_companies cc WHERE cc.category_id = cat.id);
        COMMIT;
        SELECT json_build_object('synced', TRUE)::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def category_auto_classify(
        self,
        reason: str,
        state: Optional[str] = None,
        default_category_id: int = 70,
        limit: int = 100,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        state_filter = f"AND c.state = {sql_literal(state.upper())}" if state else ""
        sql = f"""
        SELECT json_build_object(
          'default_category', (SELECT row_to_json(cat) FROM (SELECT id, name FROM categories WHERE id = {int(default_category_id)}) cat),
          'uncategorized', COALESCE((
            SELECT json_agg(row_to_json(t)) FROM (
              SELECT c.id, c.name, c.city, c.state
              FROM companies c
              LEFT JOIN categories_companies cc ON cc.company_id = c.id
              WHERE c.status = 'active' AND cc.category_id IS NULL {state_filter}
              ORDER BY c.id ASC
              LIMIT {int(limit)}
            ) t
          ), '[]'::json)
        )::text;
        """
        info = self.run_sql_json(sql)
        def_cat = info.get("default_category")
        if not def_cat:
            raise AvaliaValidationError(f"Categoria padrão ID {default_category_id} não encontrada.")

        orphans = info.get("uncategorized") or []
        company_ids = [int(c["id"]) for c in orphans]
        preview = {
            "action": "category.auto-classify",
            "target_category_id": def_cat["id"],
            "target_category_name": def_cat["name"],
            "state_filter": state,
            "companies_to_classify_count": len(company_ids),
            "sample_companies": orphans[:15],
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not company_ids:
            return preview

        id_list = ", ".join(str(i) for i in company_ids)
        mutate_sql = f"""
        BEGIN;
        INSERT INTO categories_companies (company_id, category_id)
        SELECT c.id, {int(default_category_id)}
        FROM companies c
        WHERE c.id IN ({id_list})
          AND NOT EXISTS (
            SELECT 1 FROM categories_companies cc
            WHERE cc.company_id = c.id AND cc.category_id = {int(default_category_id)}
          );

        UPDATE companies
        SET primary_category_id = COALESCE(primary_category_id, {int(default_category_id)}),
            updated_at = NOW()
        WHERE id IN ({id_list});

        UPDATE categories
        SET companies_count = (SELECT COUNT(*) FROM categories_companies WHERE category_id = {int(default_category_id)}),
            updated_at = NOW()
        WHERE id = {int(default_category_id)};
        COMMIT;
        SELECT json_build_object('classified_count', {len(company_ids)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    # -------------------------------------------------------------------------
    # 9. STOREFRONT ASSETS: PROJECTS & MATERIALS (R0 / R2)
    # -------------------------------------------------------------------------
    def storefront_pending_assets(self, company_id: Optional[int] = None) -> Dict[str, Any]:
        comp_where = f"AND company_id = {int(company_id)}" if company_id else ""
        sql = f"""
        SELECT json_build_object(
          'pending_projects', COALESCE((
            SELECT json_agg(row_to_json(p)) FROM (
              SELECT cp.id, cp.company_id, c.name AS company_name, cp.title,
                     cp.city, cp.state, cp.capacity_value::float AS capacity_value,
                     cp.capacity_unit, cp.status, cp.created_at
              FROM company_projects cp
              LEFT JOIN companies c ON c.id = cp.company_id
              WHERE cp.status IN ('pending', 'draft') {comp_where.replace('company_id', 'cp.company_id')}
              ORDER BY cp.created_at DESC
              LIMIT 30
            ) p
          ), '[]'::json),
          'pending_materials', COALESCE((
            SELECT json_agg(row_to_json(m)) FROM (
              SELECT cm.id, cm.company_id, c.name AS company_name, cm.title,
                     cm.material_type, cm.status, cm.created_at
              FROM company_materials cm
              LEFT JOIN companies c ON c.id = cm.company_id
              WHERE cm.status IN ('pending', 'draft') {comp_where.replace('company_id', 'cm.company_id')}
              ORDER BY cm.created_at DESC
              LIMIT 30
            ) m
          ), '[]'::json)
        )::text;
        """
        res = self.run_sql_json(sql)
        res["total_pending_assets"] = len(res.get("pending_projects", [])) + len(res.get("pending_materials", []))
        return res

    def storefront_approve_asset(
        self,
        asset_type: str,
        asset_id: int,
        action: str,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        if asset_type not in ("project", "material"):
            raise AvaliaValidationError("Tipo inválido: use 'project' ou 'material'.")
        if action not in ("approve", "reject"):
            raise AvaliaValidationError("Ação inválida: use 'approve' ou 'reject'.")
        cleaned_reason = validate_reason(reason)

        table = "company_projects" if asset_type == "project" else "company_materials"
        new_status = "published" if action == "approve" else "rejected"

        sql = f"""
        SELECT COALESCE((
          SELECT row_to_json(t) FROM (
            SELECT a.id, a.company_id, c.name AS company_name, a.title, a.status
            FROM {table} a
            LEFT JOIN companies c ON c.id = a.company_id
            WHERE a.id = {int(asset_id)}
          ) t
        ), '{{}}'::json)::text;
        """
        asset = self.run_sql_json(sql)
        if not asset or not asset.get("id"):
            raise AvaliaValidationError(f"Ativo {asset_type} ID {asset_id} não encontrado.")

        preview = {
            "action": f"storefront.{action}-{asset_type}",
            "asset_type": asset_type,
            "asset_id": asset["id"],
            "title": asset.get("title"),
            "company_id": asset.get("company_id"),
            "company_name": asset.get("company_name"),
            "before": {"status": asset.get("status")},
            "after": {"status": new_status},
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        pub_col = "published_at = NOW(), moderation_reason = NULL" if action == "approve" else f"moderation_reason = {sql_literal(cleaned_reason)}"
        mutate_sql = f"""
        BEGIN;
        UPDATE {table}
        SET status = {sql_literal(new_status)},
            {pub_col},
            updated_at = NOW()
        WHERE id = {int(asset_id)};
        COMMIT;
        SELECT json_build_object('updated_asset_id', {int(asset_id)}, 'status', {sql_literal(new_status)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    # -------------------------------------------------------------------------
    # 10. SEO & AEO METADATA AUDIT & AUTOFILL (R0 / R2)
    # -------------------------------------------------------------------------
    def aeo_validate_storefront(self, company_id: Optional[int] = None) -> Dict[str, Any]:
        target_filter = f"WHERE c.id = {int(company_id)}" if company_id else "WHERE c.status = 'active'"
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT c.id, c.name, c.slug, c.city, c.state, c.verified,
                 p.name AS plan_name,
                 (c.seo_title IS NOT NULL AND c.seo_title <> '') AS has_seo_title,
                 (c.meta_description IS NOT NULL AND c.meta_description <> '') AS has_meta_description,
                 COALESCE(c.reviews_count, 0) AS reviews_count,
                 COALESCE(c.rating_avg, 0)::float AS rating_avg
          FROM companies c
          LEFT JOIN plans p ON p.id = c.plan_id
          {target_filter}
          ORDER BY c.verified DESC, c.reviews_count DESC NULLS LAST
          LIMIT 5
        ) t;
        """
        samples = self.run_sql_json(sql)
        return {
            "storefront_ready": len(samples) > 0,
            "evaluated_profiles_count": len(samples),
            "profiles": samples,
        }

    def seo_audit_metadata(self, state: Optional[str] = None, limit: int = 20) -> Dict[str, Any]:
        state_filter = f"AND state = {sql_literal(state.upper())}" if state else ""
        sql = f"""
        SELECT json_build_object(
          'companies_summary', (
            SELECT row_to_json(s) FROM (
              SELECT COUNT(*) AS total_active,
                     COUNT(*) FILTER (WHERE seo_title IS NULL OR TRIM(seo_title) = '') AS missing_seo_title,
                     COUNT(*) FILTER (WHERE meta_description IS NULL OR TRIM(meta_description) = '') AS missing_meta_description,
                     COUNT(*) FILTER (WHERE slug IS NULL OR TRIM(slug) = '') AS missing_slug
              FROM companies
              WHERE status = 'active' {state_filter}
            ) s
          ),
          'categories_summary', (
            SELECT row_to_json(cs) FROM (
              SELECT COUNT(*) AS total_active,
                     COUNT(*) FILTER (WHERE seo_title IS NULL OR TRIM(seo_title) = '') AS missing_seo_title,
                     COUNT(*) FILTER (WHERE seo_description IS NULL OR TRIM(seo_description) = '') AS missing_seo_description
              FROM categories
              WHERE status = 'active'
            ) cs
          ),
          'seo_landing_pages_count', (SELECT COUNT(*) FROM seo_landing_pages),
          'sample_companies_missing_meta', COALESCE((
            SELECT json_agg(row_to_json(t)) FROM (
              SELECT id, name, city, state, slug, seo_title, meta_description
              FROM companies
              WHERE status = 'active'
                AND (seo_title IS NULL OR TRIM(seo_title) = '' OR meta_description IS NULL OR TRIM(meta_description) = '')
                {state_filter}
              ORDER BY verified DESC, id ASC
              LIMIT {int(limit)}
            ) t
          ), '[]'::json)
        )::text;
        """
        return self.run_sql_json(sql)

    def seo_autofill_metadata(
        self,
        target: str,
        reason: str,
        state: Optional[str] = None,
        limit: int = 100,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        if target not in ("companies", "categories"):
            raise AvaliaValidationError("Alvo inválido: use 'companies' ou 'categories'.")
        cleaned_reason = validate_reason(reason)

        if target == "companies":
            state_filter = f"AND state = {sql_literal(state.upper())}" if state else ""
            sql = f"""
            SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
              SELECT id, name, city, state,
                     CONCAT(name, ' - Energia Solar', CASE WHEN city IS NOT NULL AND city <> '' THEN CONCAT(' em ', city, COALESCE(CONCAT(', ', state), '')) ELSE '' END, ' | Avalia Solar') AS generated_seo_title,
                     LEFT(CONCAT('Confira avaliações, projetos, telefone e solicite orçamento de energia solar com ', name, CASE WHEN city IS NOT NULL AND city <> '' THEN CONCAT(' em ', city, '/', COALESCE(state, '')) ELSE '' END, ' no Avalia Solar.'), 160) AS generated_meta_description
              FROM companies
              WHERE status = 'active'
                AND (seo_title IS NULL OR TRIM(seo_title) = '' OR meta_description IS NULL OR TRIM(meta_description) = '')
                {state_filter}
              ORDER BY id ASC
              LIMIT {int(limit)}
            ) t;
            """
            rows = self.run_sql_json(sql)
            target_ids = [int(r["id"]) for r in rows]
            preview = {
                "action": "seo.autofill-metadata.companies",
                "state_filter": state,
                "records_to_update_count": len(target_ids),
                "sample_previews": rows[:10],
                "reason": cleaned_reason,
                "applied": not dry_run,
            }
            if dry_run or not target_ids:
                return preview

            id_list = ", ".join(str(i) for i in target_ids)
            mutate_sql = f"""
            BEGIN;
            UPDATE companies
            SET seo_title = COALESCE(NULLIF(TRIM(seo_title), ''), CONCAT(name, ' - Energia Solar', CASE WHEN city IS NOT NULL AND city <> '' THEN CONCAT(' em ', city, COALESCE(CONCAT(', ', state), '')) ELSE '' END, ' | Avalia Solar')),
                meta_description = COALESCE(NULLIF(TRIM(meta_description), ''), LEFT(CONCAT('Confira avaliações, projetos, telefone e solicite orçamento de energia solar com ', name, CASE WHEN city IS NOT NULL AND city <> '' THEN CONCAT(' em ', city, '/', COALESCE(state, '')) ELSE '' END, ' no Avalia Solar.'), 160)),
                seo_description = COALESCE(NULLIF(TRIM(seo_description), ''), LEFT(CONCAT('Confira avaliações, projetos, telefone e solicite orçamento de energia solar com ', name, CASE WHEN city IS NOT NULL AND city <> '' THEN CONCAT(' em ', city, '/', COALESCE(state, '')) ELSE '' END, ' no Avalia Solar.'), 160)),
                updated_at = NOW()
            WHERE id IN ({id_list});
            COMMIT;
            SELECT json_build_object('updated_companies_seo', {len(target_ids)})::text;
            """
            self.run_sql_json(mutate_sql)
            return preview

        # target == 'categories'
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT id, name,
                 CONCAT(name, ' - Melhores Empresas e Orçamentos | Avalia Solar') AS generated_seo_title,
                 LEFT(CONCAT('Compare as melhores empresas e soluções de ', name, ' no Avalia Solar. Veja avaliações verificadas, preços e peça orçamento gratuito.'), 160) AS generated_seo_description
          FROM categories
          WHERE status = 'active'
            AND (seo_title IS NULL OR TRIM(seo_title) = '' OR seo_description IS NULL OR TRIM(seo_description) = '')
          ORDER BY id ASC
          LIMIT {int(limit)}
        ) t;
        """
        rows = self.run_sql_json(sql)
        target_ids = [int(r["id"]) for r in rows]
        preview = {
            "action": "seo.autofill-metadata.categories",
            "records_to_update_count": len(target_ids),
            "sample_previews": rows[:10],
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not target_ids:
            return preview

        id_list = ", ".join(str(i) for i in target_ids)
        mutate_sql = f"""
        BEGIN;
        UPDATE categories
        SET seo_title = COALESCE(NULLIF(TRIM(seo_title), ''), CONCAT(name, ' - Melhores Empresas e Orçamentos | Avalia Solar')),
            seo_description = COALESCE(NULLIF(TRIM(seo_description), ''), LEFT(CONCAT('Compare as melhores empresas e soluções de ', name, ' no Avalia Solar. Veja avaliações verificadas, preços e peça orçamento gratuito.'), 160)),
            updated_at = NOW()
        WHERE id IN ({id_list});
        COMMIT;
        SELECT json_build_object('updated_categories_seo', {len(target_ids)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview


    # -------------------------------------------------------------------------
    # 11. WAVE 3 COMMANDS (#33 to #46) — 100% DOMAIN COVERAGE
    # -------------------------------------------------------------------------
    def company_sync_pro_flags(
        self,
        reason: str,
        company_id: Optional[int] = None,
        verify_companies: bool = False,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        comp_filter = f"AND c.id = {int(company_id)}" if company_id else ""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT c.id, c.name, c.plan_id, p.name AS plan_name, p.price::float AS plan_price,
                 COALESCE(c.verified, FALSE) AS verified,
                 COALESCE(c.social_proof_enabled, FALSE) AS social_proof_enabled,
                 COALESCE(c.cta_whatsapp_enabled, FALSE) AS cta_whatsapp_enabled,
                 COALESCE(c.p2p_chat_enabled, FALSE) AS p2p_chat_enabled
          FROM companies c
          JOIN plans p ON p.id = c.plan_id
          WHERE COALESCE(p.price, 0) > 0
            {comp_filter}
          ORDER BY c.id ASC
        ) t;
        """
        paid_companies = self.run_sql_json(sql)
        to_update = [
            c
            for c in paid_companies
            if not c.get("social_proof_enabled")
            or not c.get("p2p_chat_enabled")
            or (verify_companies and not c.get("verified"))
        ]
        target_ids = [int(c["id"]) for c in to_update]
        preview = {
            "action": "company.sync-pro-flags",
            "paid_companies_evaluated": len(paid_companies),
            "companies_needing_sync_count": len(target_ids),
            "verify_flag_included": verify_companies,
            "companies": [
                {
                    "id": c["id"],
                    "name": c["name"],
                    "plan_name": c["plan_name"],
                    "before": {
                        "verified": c["verified"],
                        "social_proof_enabled": c["social_proof_enabled"],
                        "p2p_chat_enabled": c["p2p_chat_enabled"],
                    },
                    "after": {
                        "verified": True if verify_companies else c["verified"],
                        "social_proof_enabled": True,
                        "p2p_chat_enabled": True,
                    },
                }
                for c in to_update
            ],
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not target_ids:
            return preview

        id_list = ", ".join(str(i) for i in target_ids)
        verify_set = ", verified = TRUE" if verify_companies else ""
        mutate_sql = f"""
        BEGIN;
        UPDATE companies
        SET social_proof_enabled = TRUE,
            p2p_chat_enabled = TRUE
            {verify_set},
            updated_at = NOW()
        WHERE id IN ({id_list});
        COMMIT;
        SELECT json_build_object('synced_pro_companies', {len(target_ids)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def company_geo_audit(self, state: Optional[str] = None, limit: int = 20) -> Dict[str, Any]:
        state_filter = f"AND state = {sql_literal(state.upper())}" if state else ""
        sql = f"""
        SELECT json_build_object(
          'summary', (
            SELECT row_to_json(s) FROM (
              SELECT COUNT(*) AS total_active,
                     COUNT(*) FILTER (WHERE latitude IS NOT NULL AND longitude IS NOT NULL) AS with_coordinates,
                     COUNT(*) FILTER (WHERE latitude IS NULL OR longitude IS NULL) AS missing_coordinates,
                     COUNT(*) FILTER (WHERE city IS NULL OR TRIM(city) = '' OR state IS NULL OR TRIM(state) = '') AS missing_city_or_state
              FROM companies
              WHERE status = 'active' {state_filter}
            ) s
          ),
          'by_state', COALESCE((
            SELECT json_agg(row_to_json(st)) FROM (
              SELECT COALESCE(NULLIF(TRIM(state), ''), 'SEM_UF') AS state,
                     COUNT(*) AS active_companies,
                     COUNT(*) FILTER (WHERE latitude IS NOT NULL AND longitude IS NOT NULL) AS geocoded_companies
              FROM companies
              WHERE status = 'active' {state_filter}
              GROUP BY COALESCE(NULLIF(TRIM(state), ''), 'SEM_UF')
              ORDER BY active_companies DESC
            ) st
          ), '[]'::json),
          'sample_missing_coordinates', COALESCE((
            SELECT json_agg(row_to_json(m)) FROM (
              SELECT id, name, city, state, address
              FROM companies
              WHERE status = 'active' AND (latitude IS NULL OR longitude IS NULL) {state_filter}
              ORDER BY verified DESC, id ASC
              LIMIT {int(limit)}
            ) m
          ), '[]'::json)
        )::text;
        """
        return self.run_sql_json(sql)

    def leads_unassigned(self, state: Optional[str] = None, limit: int = 25) -> Dict[str, Any]:
        state_filter = f"AND l.state = {sql_literal(state.upper())}" if state else ""
        sql = f"""
        SELECT json_build_object(
          'total_unassigned', (SELECT COUNT(*) FROM leads l WHERE l.company_id IS NULL {state_filter}),
          'leads', COALESCE((
            SELECT json_agg(row_to_json(t)) FROM (
              SELECT l.id, l.name, l.city, l.state, l.monthly_kwh, l.bill_value,
                     l.product_vertical, l.wizard_status, l.created_at,
                     (
                       SELECT COUNT(*) FROM companies c
                       WHERE c.status = 'active' AND UPPER(TRIM(c.state)) = UPPER(TRIM(l.state))
                     ) AS active_companies_in_state
              FROM leads l
              WHERE l.company_id IS NULL {state_filter}
              ORDER BY l.created_at DESC
              LIMIT {int(limit)}
            ) t
          ), '[]'::json)
        )::text;
        """
        return self.run_sql_json(sql)

    def leads_assign(
        self,
        lead_id: int,
        company_id: int,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = f"""
        SELECT json_build_object(
          'lead', (SELECT row_to_json(l) FROM (SELECT id, name, city, state, company_id, wizard_status FROM leads WHERE id = {int(lead_id)}) l),
          'company', (SELECT row_to_json(c) FROM (SELECT id, name, city, state, status FROM companies WHERE id = {int(company_id)}) c)
        )::text;
        """
        info = self.run_sql_json(sql)
        lead = info.get("lead")
        comp = info.get("company")
        if not lead:
            raise AvaliaValidationError(f"Lead ID {lead_id} não encontrado.")
        if not comp:
            raise AvaliaValidationError(f"Empresa ID {company_id} não encontrada.")

        preview = {
            "action": "leads.assign",
            "lead_id": lead["id"],
            "lead_name": lead.get("name"),
            "lead_location": f"{lead.get('city') or '-'}/{lead.get('state') or '-'}",
            "target_company_id": comp["id"],
            "target_company_name": comp["name"],
            "before": {"company_id": lead.get("company_id")},
            "after": {"company_id": comp["id"]},
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        mutate_sql = f"""
        BEGIN;
        UPDATE leads
        SET company_id = {int(company_id)},
            updated_at = NOW()
        WHERE id = {int(lead_id)};

        UPDATE companies
        SET leads_count = (SELECT COUNT(*) FROM leads WHERE company_id = {int(company_id)}),
            updated_at = NOW()
        WHERE id = {int(company_id)};
        COMMIT;
        SELECT json_build_object('assigned_lead_id', {int(lead_id)}, 'company_id', {int(company_id)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def market_supply_demand_gaps(self, min_leads: int = 1, limit: int = 25) -> Dict[str, Any]:
        sql = f"""
        WITH grouped_leads AS (
          SELECT COALESCE(NULLIF(UPPER(TRIM(state)), ''), 'SEM_UF') AS norm_state,
                 COALESCE(NULLIF(INITCAP(TRIM(city)), ''), 'Sem Cidade') AS norm_city,
                 COUNT(id) AS leads_demand_count
          FROM leads
          GROUP BY 1, 2
          HAVING COUNT(id) >= {int(min_leads)}
        )
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT gl.norm_state AS state,
                 gl.norm_city AS city,
                 gl.leads_demand_count,
                 (
                   SELECT COUNT(*) FROM companies c
                   WHERE c.status = 'active'
                     AND UPPER(TRIM(COALESCE(c.state, ''))) = gl.norm_state
                     AND INITCAP(TRIM(COALESCE(c.city, ''))) = gl.norm_city
                 ) AS active_companies_in_city,
                 (
                   SELECT COUNT(*) FROM companies c
                   WHERE c.status = 'active'
                     AND UPPER(TRIM(COALESCE(c.state, ''))) = gl.norm_state
                 ) AS active_companies_in_state
          FROM grouped_leads gl
          ORDER BY active_companies_in_city ASC, gl.leads_demand_count DESC
          LIMIT {int(limit)}
        ) t;
        """
        gaps = self.run_sql_json(sql)
        zero_supply = [g for g in gaps if int(g.get("active_companies_in_city") or 0) == 0]
        return {
            "evaluated_locations_count": len(gaps),
            "zero_city_supply_locations_count": len(zero_supply),
            "locations": gaps,
        }

    def catalog_overview(self) -> Dict[str, Any]:
        sql = """
        SELECT json_build_object(
          'brands_total', (SELECT COUNT(*) FROM brands),
          'brands_active', (SELECT COUNT(*) FROM brands WHERE status = 'active'),
          'products_total', (SELECT COUNT(*) FROM products),
          'products_active', (SELECT COUNT(*) FROM products WHERE status = 'active'),
          'products_missing_brand', (SELECT COUNT(*) FROM products WHERE brand_id IS NULL),
          'products_missing_price', (SELECT COUNT(*) FROM products WHERE COALESCE(price, 0) <= 0),
          'company_products_links', (SELECT COUNT(*) FROM company_products),
          'top_brands', COALESCE((
            SELECT json_agg(row_to_json(b)) FROM (
              SELECT br.id, br.name, br.slug, br.status,
                     (SELECT COUNT(*) FROM products p WHERE p.brand_id = br.id) AS products_count
              FROM brands br
              ORDER BY products_count DESC, br.id ASC
              LIMIT 15
            ) b
          ), '[]'::json)
        )::text;
        """
        return self.run_sql_json(sql)

    def catalog_sync_review_brands(self, reason: str, dry_run: bool = True) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        brand_patterns = "|".join(CANONICAL_SOLAR_BRANDS)
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT c.id AS company_id, c.name AS company_name,
                 r.id AS review_id, LEFT(COALESCE(r.comment, ''), 160) AS review_excerpt
          FROM reviews r
          JOIN companies c ON c.id = r.company_id
          WHERE r.status = 1
            AND COALESCE(r.comment, '') ~* '({brand_patterns})'
          ORDER BY r.id DESC
          LIMIT 50
        ) t;
        """
        matches = self.run_sql_json(sql)
        detected_by_company: Dict[int, Dict[str, Any]] = {}
        for row in matches:
            cid = int(row["company_id"])
            excerpt = str(row.get("review_excerpt") or "")
            found = [
                b for b in CANONICAL_SOLAR_BRANDS if b.lower() in excerpt.lower()
            ]
            if not found:
                continue
            entry = detected_by_company.setdefault(
                cid,
                {"company_id": cid, "company_name": row["company_name"], "detected_brands": set()},
            )
            entry["detected_brands"].update(found)

        summary_list = [
            {
                "company_id": item["company_id"],
                "company_name": item["company_name"],
                "detected_brands": sorted(list(item["detected_brands"])),
            }
            for item in detected_by_company.values()
        ]
        return {
            "action": "catalog.sync-review-brands",
            "companies_with_brand_mentions_count": len(summary_list),
            "companies": summary_list,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }

    def ads_inventory(self) -> Dict[str, Any]:
        sql = """
        SELECT json_build_object(
          'banners_summary', (
            SELECT row_to_json(bs) FROM (
              SELECT COUNT(*) AS total,
                     COUNT(*) FILTER (WHERE active = TRUE) AS active,
                     COUNT(*) FILTER (WHERE moderation_status = 'pending') AS pending_moderation,
                     COUNT(*) FILTER (WHERE active = TRUE AND end_date IS NOT NULL AND end_date < NOW()) AS expired_still_active,
                     COUNT(*) FILTER (WHERE active = TRUE AND (link IS NULL OR TRIM(link) = '')) AS active_missing_link
              FROM banners
            ) bs
          ),
          'campaigns_count', (SELECT COUNT(*) FROM campaigns),
          'banners', COALESCE((
            SELECT json_agg(row_to_json(b)) FROM (
              SELECT b.id, b.title, b.banner_type, b.position, b.slot_key,
                     b.active, b.moderation_status, b.company_id, c.name AS company_name,
                     b.start_date, b.end_date
              FROM banners b
              LEFT JOIN companies c ON c.id = b.company_id
              ORDER BY b.active DESC, b.id DESC
              LIMIT 25
            ) b
          ), '[]'::json)
        )::text;
        """
        return self.run_sql_json(sql)

    def ads_moderate_banner(
        self,
        banner_id: int,
        action: str,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        if action not in ("approve", "reject", "pause"):
            raise AvaliaValidationError("Ação inválida: use 'approve', 'reject' ou 'pause'.")
        cleaned_reason = validate_reason(reason)

        sql = f"""
        SELECT COALESCE((
          SELECT row_to_json(b) FROM (
            SELECT id, title, active, moderation_status, company_id
            FROM banners WHERE id = {int(banner_id)}
          ) b
        ), '{{}}'::json)::text;
        """
        banner = self.run_sql_json(sql)
        if not banner or not banner.get("id"):
            raise AvaliaValidationError(f"Banner ID {banner_id} não encontrado.")

        new_active = True if action == "approve" else False
        new_mod = "approved" if action == "approve" else ("rejected" if action == "reject" else banner.get("moderation_status"))
        preview = {
            "action": f"ads.moderate-banner.{action}",
            "banner_id": banner["id"],
            "title": banner.get("title"),
            "before": {"active": banner.get("active"), "moderation_status": banner.get("moderation_status")},
            "after": {"active": new_active, "moderation_status": new_mod},
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        mutate_sql = f"""
        BEGIN;
        UPDATE banners
        SET active = {sql_literal(new_active)},
            moderation_status = {sql_literal(new_mod)},
            rejected_reason = {sql_literal(cleaned_reason if action == 'reject' else None)},
            updated_at = NOW()
        WHERE id = {int(banner_id)};
        COMMIT;
        SELECT json_build_object('updated_banner_id', {int(banner_id)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def badge_list(self) -> Dict[str, Any]:
        sql = """
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT b.id, b.name, b.public_slug, b.category_label, b.year, b.edition, b.active,
                 (SELECT COUNT(*) FROM company_badges cb WHERE cb.badge_id = b.id) AS awarded_companies_count
          FROM badges b
          ORDER BY b.id ASC
        ) t;
        """
        badges = self.run_sql_json(sql)
        return {"count": len(badges), "badges": badges}

    def badge_grant(
        self,
        company_id: int,
        badge_id: int,
        reason: str,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = f"""
        SELECT json_build_object(
          'company', (SELECT row_to_json(c) FROM (SELECT id, name FROM companies WHERE id = {int(company_id)}) c),
          'badge', (SELECT row_to_json(b) FROM (SELECT id, name, public_slug FROM badges WHERE id = {int(badge_id)}) b),
          'already_granted', EXISTS(SELECT 1 FROM company_badges WHERE company_id = {int(company_id)} AND badge_id = {int(badge_id)})
        )::text;
        """
        info = self.run_sql_json(sql)
        comp = info.get("company")
        badge = info.get("badge")
        if not comp:
            raise AvaliaValidationError(f"Empresa ID {company_id} não encontrada.")
        if not badge:
            raise AvaliaValidationError(f"Badge ID {badge_id} não encontrado.")

        already = bool(info.get("already_granted"))
        preview = {
            "action": "badge.grant",
            "company_id": comp["id"],
            "company_name": comp["name"],
            "badge_id": badge["id"],
            "badge_name": badge["name"],
            "before": {"already_granted": already},
            "after": {"granted": True},
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or already:
            return preview

        mutate_sql = f"""
        BEGIN;
        INSERT INTO company_badges (company_id, badge_id, created_at, updated_at)
        VALUES ({int(company_id)}, {int(badge_id)}, NOW(), NOW());
        COMMIT;
        SELECT json_build_object('granted', TRUE)::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def financing_audit_rates(self) -> Dict[str, Any]:
        sql = """
        SELECT json_build_object(
          'institutions_count', (SELECT COUNT(*) FROM financial_institutions),
          'institutions_active', (SELECT COUNT(*) FROM financial_institutions WHERE active = TRUE),
          'options_count', (SELECT COUNT(*) FROM financing_options),
          'options_active', (SELECT COUNT(*) FROM financing_options WHERE active = TRUE),
          'avg_interest_rate_pf', (SELECT ROUND(AVG(interest_rate_percent)::numeric, 2)::float FROM financing_options WHERE active = TRUE AND target_audience = 'PF'),
          'avg_interest_rate_pj', (SELECT ROUND(AVG(interest_rate_percent)::numeric, 2)::float FROM financing_options WHERE active = TRUE AND target_audience = 'PJ'),
          'options', COALESCE((
            SELECT json_agg(row_to_json(o)) FROM (
              SELECT id, institution_name, credit_line, target_audience,
                     interest_rate_percent::float AS interest_rate_percent,
                     max_term_months, grace_period_months, active
              FROM financing_options
              ORDER BY active DESC, interest_rate_percent ASC NULLS LAST
              LIMIT 25
            ) o
          ), '[]'::json)
        )::text;
        """
        return self.run_sql_json(sql)

    def financing_simulate(
        self,
        monthly_consumption_kwh: float,
        tariff_brl_per_kwh: float = 0.95,
        peak_sun_hours: float = 4.8,
        performance_ratio: float = 0.80,
        system_cost_brl_per_kwp: float = 4200.0,
        monthly_interest_rate_pct: float = 1.49,
    ) -> Dict[str, Any]:
        if monthly_consumption_kwh <= 0 or peak_sun_hours <= 0 or tariff_brl_per_kwh <= 0:
            raise AvaliaValidationError("Consumo (kWh), horas de sol e tarifa devem ser maiores que zero.")
        if not (0 < performance_ratio <= 1.0):
            raise AvaliaValidationError("performance_ratio deve estar entre 0 e 1.")

        system_kwp = round(monthly_consumption_kwh / (peak_sun_hours * 30.0 * performance_ratio), 3)
        estimated_generation_kwh = round(system_kwp * peak_sun_hours * 30.0 * performance_ratio, 2)
        monthly_savings_brl = round(monthly_consumption_kwh * tariff_brl_per_kwh, 2)
        estimated_cost_brl = round(system_kwp * system_cost_brl_per_kwp, 2)
        payback_months = round(estimated_cost_brl / monthly_savings_brl, 1) if monthly_savings_brl > 0 else 0.0

        r = monthly_interest_rate_pct / 100.0
        installments: Dict[str, Any] = {}
        for months in (36, 48, 60, 72):
            if r > 0:
                pmt = estimated_cost_brl * (r * ((1 + r) ** months)) / (((1 + r) ** months) - 1)
            else:
                pmt = estimated_cost_brl / months
            pmt_rounded = round(pmt, 2)
            installments[f"{months}m"] = {
                "installment_brl": pmt_rounded,
                "cash_flow_positive_day_1": pmt_rounded <= monthly_savings_brl,
                "monthly_net_delta_brl": round(monthly_savings_brl - pmt_rounded, 2),
            }

        return {
            "inputs": {
                "monthly_consumption_kwh": monthly_consumption_kwh,
                "tariff_brl_per_kwh": tariff_brl_per_kwh,
                "peak_sun_hours": peak_sun_hours,
                "performance_ratio": performance_ratio,
                "system_cost_brl_per_kwp": system_cost_brl_per_kwp,
                "monthly_interest_rate_pct": monthly_interest_rate_pct,
            },
            "engineering_estimate": {
                "system_kwp": system_kwp,
                "estimated_generation_kwh": estimated_generation_kwh,
                "estimated_panels_550w": max(1, round((system_kwp * 1000) / 550)),
            },
            "financial_estimate": {
                "estimated_cost_brl": estimated_cost_brl,
                "monthly_savings_brl": monthly_savings_brl,
                "annual_savings_brl": round(monthly_savings_brl * 12, 2),
                "simple_payback_months": payback_months,
                "simple_payback_years": round(payback_months / 12.0, 1),
                "financing_simulations": installments,
            },
        }

    def ai_inbox_summary(self, days: int = 30) -> Dict[str, Any]:
        sql = f"""
        SELECT json_build_object(
          'window_days', {int(days)},
          'sessions_total', (SELECT COUNT(*) FROM chat_sessions),
          'sessions_in_window', (SELECT COUNT(*) FROM chat_sessions WHERE created_at >= NOW() - INTERVAL '{int(days)} days'),
          'human_takeover_requested', (SELECT COUNT(*) FROM chat_sessions WHERE human_requested_at IS NOT NULL),
          'chat_leads_total', (SELECT COUNT(*) FROM chat_leads),
          'chat_insights_total', (SELECT COUNT(*) FROM chat_insights),
          'recent_chat_leads', COALESCE((
            SELECT json_agg(row_to_json(cl)) FROM (
              SELECT id, name, city, state, vertical, intent, lead_temperature, sales_status, created_at
              FROM chat_leads
              ORDER BY created_at DESC
              LIMIT 10
            ) cl
          ), '[]'::json)
        )::text;
        """
        return self.run_sql_json(sql)



    # -------------------------------------------------------------------------
    # 12. WAVE 4 COMMANDS (#47 to #56) — AUTOPILOT HYGIENE & DATA SANITIZATION
    # -------------------------------------------------------------------------
    def curation_normalize_locations(
        self,
        reason: str,
        fix_accents: bool = True,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        valid_ufs_sql = ", ".join(sql_literal(uf) for uf in VALID_IBGE_UFS)
        accent_keys_sql = ", ".join(sql_literal(k) for k in CITY_ACCENT_FIXES.keys())

        sql = f"""
        SELECT json_build_object(
          'invalid_uf_companies', COALESCE((
            SELECT json_agg(row_to_json(c)) FROM (
              SELECT id, name, city, state
              FROM companies
              WHERE status = 'active'
                AND (state IS NULL OR TRIM(state) = '' OR UPPER(TRIM(state)) NOT IN ({valid_ufs_sql}))
              ORDER BY id ASC
            ) c
          ), '[]'::json),
          'unaccented_leads_count', (
            SELECT COUNT(*) FROM leads WHERE LOWER(TRIM(COALESCE(city, ''))) IN ({accent_keys_sql})
          ),
          'unaccented_companies_count', (
            SELECT COUNT(*) FROM companies WHERE LOWER(TRIM(COALESCE(city, ''))) IN ({accent_keys_sql})
          )
        )::text;
        """
        audit = self.run_sql_json(sql)
        invalid_ufs = audit.get("invalid_uf_companies", [])
        leads_to_fix = int(audit.get("unaccented_leads_count") or 0)
        comps_to_fix = int(audit.get("unaccented_companies_count") or 0)

        preview = {
            "action": "curation.normalize-locations",
            "fix_accents": fix_accents,
            "unaccented_leads_to_fix": leads_to_fix,
            "unaccented_companies_to_fix": comps_to_fix,
            "invalid_uf_active_companies_count": len(invalid_ufs),
            "invalid_uf_companies_sample": invalid_ufs[:15],
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not fix_accents or (leads_to_fix == 0 and comps_to_fix == 0):
            return preview

        stmts: List[str] = ["BEGIN;"]
        for raw_city, canonical_city in CITY_ACCENT_FIXES.items():
            stmts.append(
                f"UPDATE leads SET city = {sql_literal(canonical_city)}, updated_at = NOW() WHERE LOWER(TRIM(COALESCE(city, ''))) = {sql_literal(raw_city)};"
            )
            stmts.append(
                f"UPDATE companies SET city = {sql_literal(canonical_city)}, updated_at = NOW() WHERE LOWER(TRIM(COALESCE(city, ''))) = {sql_literal(raw_city)};"
            )
        stmts.append("COMMIT;")
        stmts.append("SELECT json_build_object('normalized', TRUE)::text;")
        self.run_sql_json("\n".join(stmts))
        return preview

    def catalog_seed_solar_brands(
        self,
        reason: str,
        remove_placeholders: bool = True,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = """
        SELECT COALESCE(json_agg(row_to_json(b)), '[]'::json)::text FROM (
          SELECT id, name, slug, status FROM brands ORDER BY id ASC
        ) b;
        """
        existing = self.run_sql_json(sql)
        existing_names = {str(b.get("name") or "").strip().lower() for b in existing}
        placeholders = [
            b for b in existing if "placeholder" in str(b.get("name") or "").lower()
        ]
        missing_brands = [
            name for name in CANONICAL_SOLAR_BRANDS if name.lower() not in existing_names
        ]

        preview = {
            "action": "catalog.seed-solar-brands",
            "existing_brands_count": len(existing),
            "placeholder_brands_found": placeholders,
            "remove_placeholders": remove_placeholders,
            "missing_canonical_brands_to_seed": missing_brands,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or (not missing_brands and not (remove_placeholders and placeholders)):
            return preview

        stmts: List[str] = ["BEGIN;"]
        if remove_placeholders and placeholders:
            ph_ids = ", ".join(str(int(b["id"])) for b in placeholders)
            stmts.append(f"DELETE FROM brands WHERE id IN ({ph_ids}) AND NOT EXISTS (SELECT 1 FROM products p WHERE p.brand_id = brands.id);")
        for bname in missing_brands:
            bslug = bname.lower().replace(" ", "-")
            stmts.append(
                f"INSERT INTO brands (name, slug, status, created_at, updated_at) "
                f"SELECT {sql_literal(bname)}, {sql_literal(bslug)}, 'active', NOW(), NOW() "
                f"WHERE NOT EXISTS (SELECT 1 FROM brands WHERE LOWER(name) = {sql_literal(bname.lower())} OR slug = {sql_literal(bslug)});"
            )
        stmts.append("COMMIT;")
        stmts.append("SELECT json_build_object('seeded_brands', TRUE)::text;")
        self.run_sql_json("\n".join(stmts))
        return preview

    def ads_auto_clean_expired(self, reason: str, dry_run: bool = True) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = """
        SELECT json_build_object(
          'expired_active_banners', COALESCE((
            SELECT json_agg(row_to_json(b)) FROM (
              SELECT id, title, position, company_id, start_date, end_date
              FROM banners
              WHERE active = TRUE AND end_date IS NOT NULL AND end_date < NOW()
              ORDER BY id ASC
            ) b
          ), '[]'::json),
          'active_missing_link_banners', COALESCE((
            SELECT json_agg(row_to_json(m)) FROM (
              SELECT id, title, position, company_id
              FROM banners
              WHERE active = TRUE AND (link IS NULL OR TRIM(link) = '')
              ORDER BY id ASC
            ) m
          ), '[]'::json)
        )::text;
        """
        info = self.run_sql_json(sql)
        expired = info.get("expired_active_banners", [])
        expired_ids = [int(b["id"]) for b in expired]

        preview = {
            "action": "ads.auto-clean-expired",
            "expired_active_count": len(expired_ids),
            "expired_active_banners": expired,
            "active_missing_link_banners": info.get("active_missing_link_banners", []),
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not expired_ids:
            return preview

        id_list = ", ".join(str(i) for i in expired_ids)
        mutate_sql = f"""
        BEGIN;
        UPDATE banners
        SET active = FALSE,
            updated_at = NOW()
        WHERE id IN ({id_list});
        COMMIT;
        SELECT json_build_object('deactivated_expired_banners', {len(expired_ids)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def financing_sanitize_options(self, reason: str, dry_run: bool = True) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        sql = """
        SELECT COALESCE(json_agg(row_to_json(o)), '[]'::json)::text FROM (
          SELECT id, institution_name, credit_line, target_audience,
                 interest_rate_percent::float AS interest_rate_percent, active
          FROM financing_options
          WHERE active = TRUE
            AND (
              institution_name IS NULL
              OR TRIM(institution_name) = ''
              OR COALESCE(interest_rate_percent, 0) < 0.20
              OR (UPPER(TRIM(institution_name)) = 'BB' AND LOWER(TRIM(credit_line)) = 'bradesco')
            )
          ORDER BY id ASC
        ) o;
        """
        anomalous = self.run_sql_json(sql)
        bad_ids = [int(o["id"]) for o in anomalous]
        preview = {
            "action": "financing.sanitize-options",
            "anomalous_active_options_count": len(bad_ids),
            "anomalous_options": anomalous,
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or not bad_ids:
            return preview

        id_list = ", ".join(str(i) for i in bad_ids)
        mutate_sql = f"""
        BEGIN;
        UPDATE financing_options
        SET active = FALSE,
            updated_at = NOW()
        WHERE id IN ({id_list});
        COMMIT;
        SELECT json_build_object('deactivated_options', {len(bad_ids)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def company_members_list(self, company_id: Optional[int] = None) -> Dict[str, Any]:
        comp_where = f"WHERE cm.company_id = {int(company_id)}" if company_id else ""
        sql = f"""
        SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text FROM (
          SELECT cm.id, cm.company_id, c.name AS company_name,
                 cm.user_id, u.email AS user_email, u.name AS user_name,
                 cm.role, cm.status, cm.created_at
          FROM company_members cm
          LEFT JOIN companies c ON c.id = cm.company_id
          LEFT JOIN users u ON u.id = cm.user_id
          {comp_where}
          ORDER BY cm.created_at DESC
          LIMIT 50
        ) t;
        """
        members = self.run_sql_json(sql)
        return {"company_filter": company_id, "count": len(members), "members": members}

    def company_grant_member(
        self,
        company_id: int,
        user_email: str,
        reason: str,
        role: str = "owner",
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        clean_email = (user_email or "").strip().lower()
        if "@" not in clean_email:
            raise AvaliaValidationError("Forneça um e-mail de usuário válido (--email).")

        sql = f"""
        SELECT json_build_object(
          'company', (SELECT row_to_json(c) FROM (SELECT id, name FROM companies WHERE id = {int(company_id)}) c),
          'user', (SELECT row_to_json(u) FROM (SELECT id, email, name, company_id FROM users WHERE LOWER(TRIM(email)) = {sql_literal(clean_email)} LIMIT 1) u),
          'existing_member', (
            SELECT row_to_json(cm) FROM (
              SELECT cm.id, cm.role, cm.status
              FROM company_members cm
              JOIN users u ON u.id = cm.user_id
              WHERE cm.company_id = {int(company_id)} AND LOWER(TRIM(u.email)) = {sql_literal(clean_email)}
              LIMIT 1
            ) cm
          )
        )::text;
        """
        info = self.run_sql_json(sql)
        comp = info.get("company")
        usr = info.get("user")
        existing = info.get("existing_member")
        if not comp:
            raise AvaliaValidationError(f"Empresa ID {company_id} não encontrada.")
        if not usr:
            raise AvaliaValidationError(f"Usuário com e-mail '{clean_email}' não encontrado na tabela users.")

        preview = {
            "action": "company.grant-member",
            "company_id": comp["id"],
            "company_name": comp["name"],
            "user_id": usr["id"],
            "user_email": usr["email"],
            "role": role,
            "before": {"existing_member": existing},
            "after": {"role": role, "status": "active"},
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run:
            return preview

        uid = int(usr["id"])
        mutate_sql = f"""
        BEGIN;
        INSERT INTO company_members (company_id, user_id, role, status, created_at, updated_at)
        SELECT {int(company_id)}, {uid}, {sql_literal(role)}, 'active', NOW(), NOW()
        WHERE NOT EXISTS (
          SELECT 1 FROM company_members WHERE company_id = {int(company_id)} AND user_id = {uid}
        );

        UPDATE company_members
        SET status = 'active', role = {sql_literal(role)}, updated_at = NOW()
        WHERE company_id = {int(company_id)} AND user_id = {uid};

        UPDATE company_access_requests
        SET status = 'approved',
            admin_note = {sql_literal(cleaned_reason)},
            reviewed_at = NOW(),
            updated_at = NOW()
        WHERE company_id = {int(company_id)} AND user_id = {uid} AND status = 'pending';
        COMMIT;
        SELECT json_build_object('granted_member_user_id', {uid}, 'company_id', {int(company_id)})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def reputation_trust_leaderboard(
        self,
        state: Optional[str] = None,
        limit: int = 20,
    ) -> Dict[str, Any]:
        state_filter = f"AND c.state = {sql_literal(state.upper())}" if state else ""
        sql = f"""
        SELECT json_build_object(
          'zero_trust_score_active_count', (
            SELECT COUNT(*) FROM companies c
            WHERE c.status = 'active' AND COALESCE(c.trust_score, 0) <= 0 {state_filter}
          ),
          'leaderboard', COALESCE((
            SELECT json_agg(row_to_json(t)) FROM (
              SELECT c.id, c.name, c.city, c.state, c.verified,
                     COALESCE(p.name, 'Free / Sem Plano') AS plan_name,
                     COALESCE(c.trust_score, 0)::float AS trust_score,
                     COALESCE(c.rating_avg, 0)::float AS rating_avg,
                     COALESCE(c.reviews_count, 0) AS reviews_count
              FROM companies c
              LEFT JOIN plans p ON p.id = c.plan_id
              WHERE c.status = 'active' {state_filter}
              ORDER BY COALESCE(c.trust_score, 0) DESC, c.verified DESC, COALESCE(c.rating_avg, 0) DESC, COALESCE(c.reviews_count, 0) DESC
              LIMIT {int(limit)}
            ) t
          ), '[]'::json)
        )::text;
        """
        return self.run_sql_json(sql)

    def reputation_recalculate_trust(
        self,
        reason: str,
        company_id: Optional[int] = None,
        dry_run: bool = True,
    ) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        comp_filter = f"AND c.id = {int(company_id)}" if company_id else ""
        formula_expr = """
        (
          (CASE WHEN COALESCE(c.verified, FALSE) THEN 35 ELSE 0 END) +
          (CASE WHEN COALESCE(c.reviews_count, 0) >= 1 THEN 20 ELSE 0 END) +
          (CASE WHEN COALESCE(c.reviews_count, 0) >= 5 THEN 15 ELSE 0 END) +
          (CASE WHEN COALESCE(c.rating_avg, 0) >= 4.0 THEN 15 ELSE 0 END) +
          (CASE WHEN (c.phone IS NOT NULL OR c.whatsapp IS NOT NULL) AND c.description IS NOT NULL AND c.city IS NOT NULL THEN 15 ELSE 0 END)
        )
        """
        sql = f"""
        SELECT json_build_object(
          'drifted_count', (
            SELECT COUNT(*) FROM companies c
            WHERE c.status = 'active'
              AND COALESCE(ROUND(c.trust_score::numeric, 0), -1) <> {formula_expr}
              {comp_filter}
          ),
          'sample_updates', COALESCE((
            SELECT json_agg(row_to_json(t)) FROM (
              SELECT c.id, c.name, c.verified, COALESCE(c.reviews_count, 0) AS reviews_count,
                     COALESCE(c.trust_score, 0)::float AS current_trust_score,
                     {formula_expr} AS calculated_trust_score
              FROM companies c
              WHERE c.status = 'active'
                AND COALESCE(ROUND(c.trust_score::numeric, 0), -1) <> {formula_expr}
                {comp_filter}
              ORDER BY {formula_expr} DESC, c.id ASC
              LIMIT 15
            ) t
          ), '[]'::json)
        )::text;
        """
        info = self.run_sql_json(sql)
        drifted = int(info.get("drifted_count") or 0)
        preview = {
            "action": "reputation.recalculate-trust",
            "company_filter": company_id,
            "companies_to_update_count": drifted,
            "sample_updates": info.get("sample_updates", []),
            "reason": cleaned_reason,
            "applied": not dry_run,
        }
        if dry_run or drifted == 0:
            return preview

        mutate_sql = f"""
        BEGIN;
        UPDATE companies c
        SET trust_score = {formula_expr},
            updated_at = NOW()
        WHERE c.status = 'active'
          AND COALESCE(ROUND(c.trust_score::numeric, 0), -1) <> {formula_expr}
          {comp_filter};
        COMMIT;
        SELECT json_build_object('recalculated_trust_count', {drifted})::text;
        """
        self.run_sql_json(mutate_sql)
        return preview

    def system_audit_trail(self, limit: int = 20) -> Dict[str, Any]:
        sql = f"""
        SELECT json_build_object(
          'admin_users', COALESCE((
            SELECT json_agg(row_to_json(au)) FROM (
              SELECT id, email, name, billing_role, created_at
              FROM admin_users ORDER BY id ASC
            ) au
          ), '[]'::json),
          'recent_reviewed_claims', COALESCE((
            SELECT json_agg(row_to_json(rc)) FROM (
              SELECT id, company_id, user_id, status, admin_note, reviewed_at
              FROM company_access_requests
              WHERE reviewed_at IS NOT NULL
              ORDER BY reviewed_at DESC
              LIMIT {int(limit)}
            ) rc
          ), '[]'::json),
          'recent_resolved_changes', COALESCE((
            SELECT json_agg(row_to_json(pc)) FROM (
              SELECT id, company_id, change_type, status, rejection_reason, updated_at
              FROM pending_changes
              WHERE status <> 'pending'
              ORDER BY updated_at DESC
              LIMIT {int(limit)}
            ) pc
          ), '[]'::json)
        )::text;
        """
        return self.run_sql_json(sql)

    def founder_autopilot_hygiene(self, reason: str, dry_run: bool = True) -> Dict[str, Any]:
        cleaned_reason = validate_reason(reason)
        counters_res = self.system_sync_all_counters(reason=cleaned_reason, dry_run=dry_run)
        stale_res = self.curation_clean_stale_changes(reason=cleaned_reason, dry_run=dry_run)
        ads_res = self.ads_auto_clean_expired(reason=cleaned_reason, dry_run=dry_run)
        loc_res = self.curation_normalize_locations(reason=cleaned_reason, fix_accents=True, dry_run=dry_run)

        return {
            "action": "founder.autopilot-hygiene",
            "applied": not dry_run,
            "reason": cleaned_reason,
            "steps": {
                "1_sync_all_counters": {
                    "total_drifted_records": counters_res.get("total_drifted_records", 0),
                    "drifted_counts": counters_res.get("drifted_counts", {}),
                },
                "2_clean_stale_changes": {
                    "stale_duplicates_count": stale_res.get("stale_duplicates_count", 0),
                    "stale_change_ids": stale_res.get("stale_change_ids", []),
                },
                "3_auto_clean_expired_ads": {
                    "expired_active_count": ads_res.get("expired_active_count", 0),
                },
                "4_normalize_locations": {
                    "unaccented_leads_to_fix": loc_res.get("unaccented_leads_to_fix", 0),
                    "unaccented_companies_to_fix": loc_res.get("unaccented_companies_to_fix", 0),
                    "invalid_uf_active_companies_count": loc_res.get("invalid_uf_active_companies_count", 0),
                },
            },
        }


def build_envelope(
    command: str,
    env: str,
    risk_tier: str,
    data: Any,
    dry_run: bool = False,
    ok: bool = True,
    duration_ms: int = 0,
) -> Dict[str, Any]:
    """Build the canonical CLI-Anything JSON output envelope."""
    return {
        "ok": ok,
        "command": command,
        "env": env,
        "risk_tier": risk_tier,
        "dry_run": dry_run,
        "data": data,
        "meta": {
            "duration_ms": duration_ms,
            "timestamp": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "version": VERSION,
        },
    }
