"""Shared schema-safe SQL, statistical, UTM, QR/NFC, and rendering helpers for Spec 029 + 030 modules."""

from __future__ import annotations

import datetime
import hashlib
import math
import re
import urllib.parse
from typing import Any, Dict, List, Optional, Tuple

from cli_anything.avalia.utils.avalia_backend import (
    AvaliaBackend,
    AvaliaValidationError,
    sql_literal,
)
from cli_anything.avalia.utils.repl_skin import ReplSkin


def safe_ident(name: str) -> str:
    """Validate a PostgreSQL table/column identifier against SQL injection."""
    if not re.fullmatch(r"[a-zA-Z_][a-zA-Z0-9_]*", name or ""):
        raise AvaliaValidationError(f"Identificador SQL inválido: '{name}'")
    return name


def query_rows(backend: AvaliaBackend, sql: str) -> List[Dict[str, Any]]:
    """Run a JSON-returning SQL query and always return a list of dicts."""
    raw = backend.run_sql_json(sql)
    if isinstance(raw, list):
        return raw
    if isinstance(raw, dict):
        return [raw]
    return []


def query_obj(backend: AvaliaBackend, sql: str) -> Dict[str, Any]:
    """Run a JSON-returning SQL query and always return a dict."""
    raw = backend.run_sql_json(sql)
    return raw if isinstance(raw, dict) else {}


def table_overview(
    backend: AvaliaBackend,
    table: str,
    columns: List[str],
    where: str = "",
    order_by: str = "id DESC",
    limit: int = 30,
    group_by_col: Optional[str] = None,
) -> Dict[str, Any]:
    """Generic safe reader for any verified PostgreSQL table returning total count, breakdown and rows."""
    t = safe_ident(table)
    cols_sql = ", ".join(safe_ident(c) for c in columns)
    where_sql = f"WHERE {where}" if where else ""
    group_sql = ""
    if group_by_col:
        gc = safe_ident(group_by_col)
        group_sql = f""",
          'breakdown', COALESCE((
            SELECT json_agg(row_to_json(g)) FROM (
              SELECT COALESCE({gc}::text, 'N/D') as key, COUNT(*) as count
              FROM {t} {where_sql}
              GROUP BY {gc}
              ORDER BY count DESC
              LIMIT 15
            ) g
          ), '[]'::json)"""
    sql = f"""
    SELECT json_build_object(
      'table', '{t}',
      'total_count', (SELECT COUNT(*) FROM {t} {where_sql}){group_sql},
      'items', COALESCE((
        SELECT json_agg(row_to_json(r)) FROM (
          SELECT {cols_sql}
          FROM {t}
          {where_sql}
          ORDER BY {order_by}
          LIMIT {int(limit)}
        ) r
      ), '[]'::json)
    );
    """
    return query_obj(backend, sql)


def render_generic(title: str) -> Any:
    """Create a clean ReplSkin renderer for structured dict payloads (counts, breakdown, items, recommendations)."""
    def _render(data: Dict[str, Any], skin: ReplSkin) -> None:
        skin.section(title)
        if not isinstance(data, dict):
            skin.status("Resultado", str(data))
            return
        # Scalar summary fields first
        for k, v in data.items():
            if isinstance(v, (str, int, float, bool)) or v is None:
                skin.status(k.replace("_", " ").title(), str(v if v is not None else "—"))
        # Optional breakdown table
        bdown = data.get("breakdown")
        if isinstance(bdown, list) and bdown and isinstance(bdown[0], dict):
            cols = list(bdown[0].keys())[:4]
            skin.table([c.upper() for c in cols], [[str(r.get(c, "—"))[:35] for c in cols] for r in bdown[:12]])
        # Primary items / list table
        for list_key in ("items", "rows", "results", "opportunities", "campaigns", "subscriptions", "proposals", "tools", "checks", "recommendations", "alerts"):
            lst = data.get(list_key)
            if isinstance(lst, list) and lst:
                if isinstance(lst[0], dict):
                    cols = [c for c in lst[0].keys() if not isinstance(lst[0][c], (dict, list))][:6]
                    if cols:
                        skin.table(
                            [c.replace("_", " ").upper()[:18] for c in cols],
                            [[str(r.get(c) if r.get(c) is not None else "—")[:34] for c in cols] for r in lst[:20]],
                        )
                else:
                    for entry in lst[:12]:
                        skin.warning(f"• {entry}") if list_key == "alerts" else skin.status("•", str(entry))
                break
        if data.get("applied") is False and "applied" in data:
            skin.warning("Simulação validada (--dry-run). Para persistir, execute com '--apply --reason \"<motivo>\"'.")
        elif data.get("applied") is True:
            skin.success("Operação aplicada com sucesso e auditada.")
    return _render


def brl(amount: Any) -> str:
    val = float(amount or 0)
    return f"R$ {val:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


def format_brl_cents(cents: Any) -> str:
    return brl(float(cents or 0) / 100.0)


def compute_ice_score(impact: float, confidence: float, ease: float) -> Dict[str, Any]:
    for name, val in (("impact", impact), ("confidence", confidence), ("ease", ease)):
        if not (1.0 <= val <= 10.0):
            raise AvaliaValidationError(f"{name} deve estar entre 1 e 10.")
    score = round((impact + confidence + ease) / 3.0, 2)
    tier = "P0_IMMEDIATE" if score >= 8.0 else ("P1_NEXT_SPRINT" if score >= 6.0 else "P2_BACKLOG")
    return {"impact": impact, "confidence": confidence, "ease": ease, "ice_score": score, "priority_tier": tier}


def compute_rice_score(reach: float, impact: float, confidence_pct: float, effort_weeks: float) -> Dict[str, Any]:
    if effort_weeks <= 0:
        raise AvaliaValidationError("effort_weeks deve ser maior que zero.")
    score = round((reach * impact * (confidence_pct / 100.0)) / effort_weeks, 2)
    return {"reach": reach, "impact": impact, "confidence_pct": confidence_pct, "effort_weeks": effort_weeks, "rice_score": score}


def compute_ab_sample_size(baseline_rate: float, mde_relative: float, alpha: float = 0.05, power: float = 0.80) -> Dict[str, Any]:
    """Two-proportion z-test sample size per variant (stdlib math only)."""
    if not (0 < baseline_rate < 1) or not (0 < mde_relative < 5):
        raise AvaliaValidationError("baseline_rate deve estar entre 0 e 1 (ex: 0.04) e mde_relative > 0 (ex: 0.20).")
    p1 = baseline_rate
    p2 = min(0.999, baseline_rate * (1.0 + mde_relative))
    z_alpha = 1.96 if abs(alpha - 0.05) < 0.01 else 2.576
    z_beta = 0.84 if abs(power - 0.80) < 0.05 else 1.28
    p_bar = (p1 + p2) / 2.0
    num = (z_alpha * math.sqrt(2 * p_bar * (1 - p_bar)) + z_beta * math.sqrt(p1 * (1 - p1) + p2 * (1 - p2))) ** 2
    n_per_variant = int(math.ceil(num / ((p2 - p1) ** 2)))
    return {
        "baseline_rate_pct": round(p1 * 100, 2),
        "target_rate_pct": round(p2 * 100, 2),
        "mde_relative_pct": round(mde_relative * 100, 1),
        "alpha": alpha,
        "power": power,
        "sample_per_variant": n_per_variant,
        "total_sample_required": n_per_variant * 2,
    }


def compute_ab_significance(ctrl_vis: int, ctrl_conv: int, var_vis: int, var_conv: int, alpha: float = 0.05) -> Dict[str, Any]:
    """Two-proportion z-test for A/B test statistical significance (stdlib math)."""
    if ctrl_vis <= 0 or var_vis <= 0:
        raise AvaliaValidationError("Visitantes devem ser maiores que zero.")
    p1 = ctrl_conv / ctrl_vis
    p2 = var_conv / var_vis
    p_pool = (ctrl_conv + var_conv) / (ctrl_vis + var_vis)
    se = math.sqrt(p_pool * (1 - p_pool) * (1 / ctrl_vis + 1 / var_vis)) if 0 < p_pool < 1 else 0.0
    z = (p2 - p1) / se if se > 0 else 0.0
    p_value = math.erfc(abs(z) / math.sqrt(2.0))
    lift_pct = round(((p2 - p1) / p1) * 100, 2) if p1 > 0 else 0.0
    significant = p_value < alpha
    return {
        "control_rate_pct": round(p1 * 100, 3),
        "variant_rate_pct": round(p2 * 100, 3),
        "relative_lift_pct": lift_pct,
        "z_score": round(z, 3),
        "p_value": round(p_value, 5),
        "alpha": alpha,
        "statistically_significant_95": significant,
        "verdict": "WINNER_VARIANT" if (significant and p2 > p1) else ("WINNER_CONTROL" if (significant and p1 > p2) else "INCONCLUSIVE"),
    }


def build_utm_url(
    base_url: str,
    source: str,
    medium: str,
    campaign: str,
    content: Optional[str] = "",
    term: Optional[str] = "",
) -> Dict[str, Any]:
    parsed = urllib.parse.urlparse(base_url.strip())
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise AvaliaValidationError("base_url inválida (use https://...).")
    qs = urllib.parse.parse_qs(parsed.query)
    qs["utm_source"] = [source.strip().lower()]
    qs["utm_medium"] = [medium.strip().lower()]
    qs["utm_campaign"] = [campaign.strip().lower()]
    if content:
        qs["utm_content"] = [content.strip().lower()]
    if term:
        qs["utm_term"] = [term.strip().lower()]
    encoded = urllib.parse.urlencode({k: v[0] for k, v in qs.items()})
    final_url = urllib.parse.urlunparse(parsed._replace(query=encoded))
    return {"base_url": base_url, "utm_url": final_url, "params": {k: v[0] for k, v in qs.items()}}


def build_nfc_ndef_provision(
    company_id: int,
    company_slug: str = "",
    device_uid: Optional[str] = None,
    campaign: str = "review_collection",
    batch_prefix: str = "AS-NFC",
    count: int = 1,
    channel: str = "nfc",
) -> Dict[str, Any]:
    """Generate deterministic NDEF / Smart QR provisioning serials & review collection links."""
    if count < 1 or count > 500:
        raise AvaliaValidationError("count deve estar entre 1 e 500.")
    now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%d")
    if device_uid:
        dev_hash = hashlib.sha256(f"{company_id}:{device_uid.strip().upper()}".encode("utf-8")).hexdigest()[:12].upper()
        slug = company_slug or f"empresa-{company_id}"
        base = f"https://www.avaliasolar.com.br/empresas/{slug}/avaliar"
        tracked = build_utm_url(base, source="nfc_card", medium="physical_tap", campaign=campaign, content=dev_hash)["utm_url"]
        return {
            "company_id": int(company_id),
            "device_uid": device_uid.strip().upper(),
            "device_hash": dev_hash,
            "serial": f"{batch_prefix}-{company_id}-{dev_hash[:10]}",
            "ndef_record_type": "URI",
            "ndef_uri": tracked,
            "campaign": campaign,
        }
    devices: List[Dict[str, Any]] = []
    for idx in range(1, count + 1):
        seed = f"{company_id}:{batch_prefix}:{now}:{idx}"
        digest = hashlib.sha256(seed.encode("utf-8")).hexdigest()[:10].upper()
        serial = f"{batch_prefix}-{company_id}-{digest}"
        target_url = f"https://www.avaliasolar.com.br/r/{serial}?utm_source={channel}&utm_medium=physical_tag&utm_campaign={campaign}"
        devices.append({
            "serial": serial,
            "company_id": int(company_id),
            "channel": channel,
            "ndef_record_type": "URI",
            "ndef_uri": target_url,
        })
    return {"company_id": int(company_id), "batch_date": now, "count": len(devices), "devices": devices}
