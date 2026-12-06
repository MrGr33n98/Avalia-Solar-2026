"""Native CLI commands for State-Level Company Onboarding, SEO Curation & Social Logo Attachment.

Registers under `avalia curation`:
- `avalia curation curate-state`  [R0] — Curate & enrich a Brazilian state CSV cohort (SEO + Receita + dedup).
- `avalia curation onboard-state` [R2] — End-to-end Plan/Apply onboarding (curate -> SQL -> CLI sync -> Spaces logos).
- `avalia curation attach-logos`  [R2] — Collect verified logos from websites/social profiles & attach to Spaces/ActiveStorage.
"""

from __future__ import annotations

import json
import tempfile
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

import click

from cli_anything.avalia.utils.avalia_backend import AvaliaValidationError, validate_reason
from cli_anything.avalia.utils.state_onboarding_engine import (
    UF_NAMES,
    attach_logos_to_spaces_and_db,
    build_import_sql,
    collect_verified_logos,
    curate_state_dataset,
    execute_sql_batch,
    read_csv_rows,
    write_curation_artifacts,
)


def _fetch_existing_identifiers(backend: Any) -> Dict[str, List[str]]:
    rows = backend.run_sql_json(
        """
        SELECT COALESCE(json_agg(row_to_json(c)), '[]'::json) FROM (
          SELECT COALESCE(cnpj, '') AS cnpj, COALESCE(slug, '') AS slug FROM companies
        ) c;
        """
    )
    slugs: List[str] = []
    cnpjs: List[str] = []
    for row in (rows if isinstance(rows, list) else []):
        if row.get("slug"):
            slugs.append(str(row["slug"]))
        if row.get("cnpj"):
            cnpjs.append(str(row["cnpj"]))
    return {"slugs": slugs, "cnpjs": cnpjs}


def _fetch_state_logo_targets_from_db(backend: Any, state: str, slug: Optional[str] = None) -> List[Dict[str, Any]]:
    uf = state.strip().upper()
    if uf not in UF_NAMES:
        raise AvaliaValidationError(f"UF inválida: '{state}'.")
    slug_clause = ""
    if slug:
        safe_slug = slug.replace("'", "''")
        slug_clause = f" AND c.slug = '{safe_slug}'"
    sql = f"""
    SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json) FROM (
      SELECT c.slug, c.name, c.city, c.state,
             COALESCE(c.website, '') AS website,
             COALESCE(c.instagram, '') AS instagram,
             COALESCE(c.facebook, '') AS facebook,
             COALESCE(c.linkedin, '') AS linkedin
      FROM companies c
      WHERE c.state = '{uf}'
        AND c.status = 'active'
        AND NOT EXISTS (
          SELECT 1 FROM active_storage_attachments a
          WHERE a.record_type = 'Company' AND a.record_id = c.id AND a.name = 'logo'
        )
        AND (
          COALESCE(c.website, '') <> '' OR
          COALESCE(c.instagram, '') <> '' OR
          COALESCE(c.facebook, '') <> '' OR
          COALESCE(c.linkedin, '') <> ''
        )
        {slug_clause}
      ORDER BY c.id ASC
    ) t;
    """
    rows = backend.run_sql_json(sql)
    return list(rows) if isinstance(rows, list) else []


def register_state_onboarding_module(
    curation_group: click.Group,
    pass_ctx: Callable[..., Any],
    execute_command: Callable[..., None],
) -> None:
    """Register state onboarding, SEO curation, and social logo commands under `curation`."""

    @curation_group.command("curate-state")
    @click.option("--state", required=True, type=str, help="Sigla da UF brasileira (ex: MS, GO, MG, SP).")
    @click.option("--file", "main_file", required=True, type=click.Path(exists=True), help="CSV principal das empresas do estado.")
    @click.option("--curadoria-file", type=click.Path(exists=True), default=None, help="CSV auxiliar de curadoria/Receita (opcional).")
    @click.option("--out-dir", type=click.Path(), default=None, help="Diretório de saída para CSV curado, SQL e manifesto de logos.")
    @click.option("--skip-db-dedup", is_flag=True, default=False, help="Não consultar o banco alvo para deduplicação (modo offline).")
    @pass_ctx
    def curation_curate_state_cmd(
        ctx: Any,
        state: str,
        main_file: str,
        curadoria_file: Optional[str],
        out_dir: Optional[str],
        skip_db_dedup: bool,
    ) -> None:
        """Curadoria completa + enriquecimento SEO de um lote estadual de empresas (gera CSV, SQL e alvos de logo) [R0]."""

        def run() -> Dict[str, Any]:
            main_rows = read_csv_rows(Path(main_file))
            cur_rows = read_csv_rows(Path(curadoria_file)) if curadoria_file else None
            existing = {"slugs": [], "cnpjs": []} if skip_db_dedup else _fetch_existing_identifiers(ctx.backend)
            bundle = curate_state_dataset(
                state=state,
                main_rows=main_rows,
                curadoria_rows=cur_rows,
                existing_slugs=existing["slugs"],
                existing_cnpjs=existing["cnpjs"],
            )
            artifacts: Dict[str, str] = {}
            if out_dir:
                artifacts = write_curation_artifacts(state=state, curated_bundle=bundle, out_dir=Path(out_dir))
            return {
                "summary": bundle["summary"],
                "artifacts": artifacts,
                "skipped_sample": bundle["skipped"][:10],
                "sample_curated": [
                    {
                        "slug": r["slug"],
                        "city": r["city"],
                        "seo_title": r["seo_title"],
                        "meta_len": len(r["meta_description"]),
                        "categories": r["category_ids"],
                        "founded_year": r["founded_year"],
                    }
                    for r in bundle["curated"][:5]
                ],
            }

        def render(data: Dict[str, Any], skin: Any) -> None:
            s = data["summary"]
            skin.section(f"State SEO Curation — {s['state_name']} ({s['state']})")
            skin.status("Entrada -> Curadas", f"{s['input_count']} -> {s['curated_count']} (ignoradas: {s['skipped_count']})")
            skin.status("Cidades distintas / >=3 (indexáveis)", f"{s['distinct_cities']} / {s['indexable_cities_gte_3']}")
            skin.status("SEO title max / meta max", f"{s['max_seo_title_len']} / {s['max_meta_description_len']} chars (reticências: {s['ellipsis_meta_count']})")
            skin.status("Candidatas a logo (site/redes)", str(s["logo_candidates_count"]))
            if data.get("artifacts"):
                for k, v in data["artifacts"].items():
                    skin.status(f"Artefato {k}", v)

        execute_command(ctx, "curation.curate-state", "R0", run, render, dry_run=False)

    @curation_group.command("attach-logos")
    @click.option("--state", type=str, default=None, help="UF das empresas ativas sem logo no banco (ex: MS, MT, GO).")
    @click.option("--manifest", type=click.Path(exists=True), default=None, help="JSON de alvos de logo gerado por curate-state.")
    @click.option("--slug", type=str, default=None, help="Filtrar por um único slug específico.")
    @click.option("--work-dir", type=click.Path(), default=None, help="Pasta temporária para download dos logos.")
    @click.option("--workers", type=int, default=8, show_default=True, help="Threads paralelas para download HTTP.")
    @click.option("--force", is_flag=True, default=False, help="Substituir logo já anexado.")
    @click.option("--reason", type=str, default=None, help="Motivo obrigatório ao usar --apply [R2].")
    @click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica no Spaces/DB (Apply).")
    @pass_ctx
    def curation_attach_logos_cmd(
        ctx: Any,
        state: Optional[str],
        manifest: Optional[str],
        slug: Optional[str],
        work_dir: Optional[str],
        workers: int,
        force: bool,
        reason: Optional[str],
        dry_run: bool,
    ) -> None:
        """Coleta logos verificados (sites/Instagram/LinkedIn/Facebook) e anexa no Spaces + ActiveStorage sem boot do Rails [R2]."""

        def run() -> Dict[str, Any]:
            if not dry_run:
                validate_reason(reason)
            if not manifest and not state:
                raise AvaliaValidationError("Informe --state <UF> ou --manifest <arquivo.json>.")

            if manifest:
                targets = json.loads(Path(manifest).read_text(encoding="utf-8"))
                if slug:
                    targets = [t for t in targets if t.get("slug") == slug]
            else:
                targets = _fetch_state_logo_targets_from_db(ctx.backend, state=state or "", slug=slug)

            target_dir = Path(work_dir) if work_dir else Path(tempfile.mkdtemp(prefix="avalia_logos_"))
            collected = collect_verified_logos(targets, out_dir=target_dir, max_workers=workers)
            attached = attach_logos_to_spaces_and_db(
                backend=ctx.backend,
                found_logos=collected["found"],
                force=force,
                dry_run=dry_run,
            )
            return {
                "targets_count": len(targets),
                "downloaded_count": len(collected["found"]),
                "rejected_generic_count": len(collected["rejected_generic"]),
                "missing_count": len(collected["missing"]),
                "by_source": collected["by_source"],
                "missing_sample": collected["missing"][:15],
                "attachment": attached,
                "work_dir": str(target_dir),
            }

        def render(data: Dict[str, Any], skin: Any) -> None:
            mode = "DRY-RUN" if dry_run else "APLICADO"
            skin.section(f"Attach Social/Website Logos ({mode})")
            skin.status("Alvos avaliados", str(data["targets_count"]))
            skin.status("Logos válidos baixados", f"{data['downloaded_count']} (genéricos rejeitados: {data['rejected_generic_count']}, ausentes: {data['missing_count']})")
            skin.status("Origens", json.dumps(data["by_source"], ensure_ascii=False))
            att = data["attachment"]
            if dry_run:
                skin.status("Prontos para upload Spaces", str(att.get("planned_attach", 0)))
            else:
                skin.status("Anexados no Spaces + ActiveStorage", f"{att.get('attached', 0)} (erros: {att.get('errors_count', 0)})")

        execute_command(ctx, "curation.attach-logos", "R2", run, render, dry_run=dry_run)

    @curation_group.command("onboard-state")
    @click.option("--state", required=True, type=str, help="Sigla da UF brasileira (ex: GO, MG, BA, SP).")
    @click.option("--file", "main_file", required=True, type=click.Path(exists=True), help="CSV principal das empresas do estado.")
    @click.option("--curadoria-file", type=click.Path(exists=True), default=None, help="CSV auxiliar de curadoria/Receita (opcional).")
    @click.option("--out-dir", type=click.Path(), default=None, help="Diretório para salvar artefatos gerados.")
    @click.option("--with-logos/--no-logos", default=True, show_default=True, help="Coletar e anexar logos reais de sites/redes sociais.")
    @click.option("--post-sync/--no-post-sync", default=True, show_default=True, help="Executar sync de coordenadas, categorias, scores e WhatsApp após import.")
    @click.option("--reason", type=str, default=None, help="Motivo obrigatório ao usar --apply [R2].")
    @click.option("--dry-run/--apply", default=True, show_default=True, help="Simula (Plan) ou aplica em produção/local (Apply).")
    @pass_ctx
    def curation_onboard_state_cmd(
        ctx: Any,
        state: str,
        main_file: str,
        curadoria_file: Optional[str],
        out_dir: Optional[str],
        with_logos: bool,
        post_sync: bool,
        reason: Optional[str],
        dry_run: bool,
    ) -> None:
        """Pipeline completo de onboarding estadual: curadoria SEO -> upload SQL -> sync CLI -> logos Spaces [R2]."""

        def run() -> Dict[str, Any]:
            validated_reason = validate_reason(reason) if not dry_run else (reason or "dry-run preview")
            main_rows = read_csv_rows(Path(main_file))
            cur_rows = read_csv_rows(Path(curadoria_file)) if curadoria_file else None
            existing = _fetch_existing_identifiers(ctx.backend)
            bundle = curate_state_dataset(
                state=state,
                main_rows=main_rows,
                curadoria_rows=cur_rows,
                existing_slugs=existing["slugs"],
                existing_cnpjs=existing["cnpjs"],
            )

            artifact_dir = Path(out_dir) if out_dir else Path(tempfile.mkdtemp(prefix=f"avalia_onboard_{state.lower()}_"))
            artifacts = write_curation_artifacts(state=state, curated_bundle=bundle, out_dir=artifact_dir)

            result: Dict[str, Any] = {
                "summary": bundle["summary"],
                "artifacts": artifacts,
                "applied": not dry_run,
                "post_sync": {},
                "logos": {},
            }

            if dry_run:
                return result

            if bundle["curated"]:
                execute_sql_batch(ctx.backend, build_import_sql(bundle["curated"]))

            if post_sync:
                sync_results: Dict[str, Any] = {}
                for key, fn in (
                    ("autofill_coords", lambda: ctx.backend.company_autofill_coords(reason=validated_reason, dry_run=False)),
                    ("sync_primary_category", lambda: ctx.backend.admin_companies_sync_primary_category(dry_run=False)),
                    ("sync_score_tables", lambda: ctx.backend.admin_companies_sync_score_tables(dry_run=False)),
                    ("normalize_locations", lambda: ctx.backend.curation_normalize_locations(reason=validated_reason, dry_run=False)),
                    ("normalize_whatsapp_links", lambda: ctx.backend.curation_normalize_whatsapp_links(reason=validated_reason, dry_run=False)),
                ):
                    try:
                        sync_results[key] = {"ok": True, "data": fn()}
                    except Exception as exc:
                        sync_results[key] = {"ok": False, "error": str(exc)}
                result["post_sync"] = sync_results

            if with_logos and bundle["logo_targets"]:
                collected = collect_verified_logos(bundle["logo_targets"], out_dir=artifact_dir / "logos")
                attached = attach_logos_to_spaces_and_db(
                    backend=ctx.backend,
                    found_logos=collected["found"],
                    force=False,
                    dry_run=False,
                )
                result["logos"] = {
                    "targets": len(bundle["logo_targets"]),
                    "downloaded": len(collected["found"]),
                    "rejected_generic": len(collected["rejected_generic"]),
                    "missing": len(collected["missing"]),
                    "by_source": collected["by_source"],
                    "attachment": attached,
                }

            return result

        def render(data: Dict[str, Any], skin: Any) -> None:
            s = data["summary"]
            mode = "DRY-RUN" if dry_run else "APLICADO"
            skin.section(f"State Onboarding — {s['state_name']} ({s['state']}) [{mode}]")
            skin.status("Empresas curadas", f"{s['curated_count']} (ignoradas/dup: {s['skipped_count']})")
            skin.status("Cidades / indexáveis (>=3)", f"{s['distinct_cities']} / {s['indexable_cities_gte_3']}")
            skin.status("Candidatas a logo", str(s["logo_candidates_count"]))
            if not dry_run and data.get("logos"):
                lg = data["logos"]
                skin.status("Logos anexados", f"{lg['attachment'].get('attached', 0)}/{lg['targets']} (erros: {lg['attachment'].get('errors_count', 0)})")

        execute_command(ctx, "curation.onboard-state", "R2", run, render, dry_run=dry_run)

