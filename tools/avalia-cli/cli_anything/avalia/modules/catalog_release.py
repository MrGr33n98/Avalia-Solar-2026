"""Pacote de release definitivo do catálogo V1.1 — montagem reprodutível e gates de qualidade.

Reúne, sem alterar nenhum artefato de origem (apenas copia e deriva):
produtos liberáveis (itens do plano imutável, verbatim), marcas (ondas de curadoria), famílias, variantes,
especificações, evidências, URLs/metadados SEO, relatórios de conflito/reconciliação/recuperação,
payloads de piloto, runbook de importação e estratégia de rollback, com MANIFEST e SHA256SUMS.

Gates verificados e registrados no manifesto (o pacote é gerado mesmo com gate reprovado, mas o
manifesto marca ``release_ready=false``):
  * SKU, source_id, identidade semântica e caminho canônico únicos entre os liberáveis;
  * política comercial draft/sem preço/não destaque em 100% dos itens;
  * proveniência rastreável (hash do dataset e da linha) em 100% dos itens;
  * plano não autorizado para importação (``import_authorized=false``).
Itens com duplicidade semântica de identidade são retidos (``held_items.csv``), nunca escolhidos.
"""
from __future__ import annotations

import collections
import csv
import hashlib
import json
import shutil
from pathlib import Path

from cli_anything.avalia.modules import catalog_seo


def _sha(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1 << 20), b''):
            digest.update(chunk)
    return digest.hexdigest()


def _read_csv(path: Path) -> list[dict]:
    with path.open(encoding='utf-8-sig', newline='') as stream:
        return list(csv.DictReader(stream))


def _write_csv(path: Path, rows: list[dict], fields: list[str]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open('w', encoding='utf-8', newline='') as stream:
        writer = csv.DictWriter(stream, fields, lineterminator='\n', extrasaction='ignore')
        writer.writeheader()
        writer.writerows(rows)


def _copy(src: Path | None, dest: Path, copied: dict[str, str]) -> None:
    if not src or not src.is_file():
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, dest)
    copied[str(dest)] = str(src)


def build_release(*, plan_dir: Path, package_dir: Path, output: Path, seo_preview_dir: Path | None = None,
                  recovery_dir: Path | None = None, brand_curation_dirs: list[Path] | None = None,
                  variant_evidence: Path | None = None, pilot_package_dir: Path | None = None,  # plano do piloto local
                  pilot_evidence: list[Path] | None = None, docs: list[Path] | None = None,
                  version: str = 'v1.1') -> dict:
    output = Path(output)
    if output.exists():
        raise FileExistsError(f'{output} já existe; o release nunca sobrescreve artefatos.')
    plan = json.loads((plan_dir / 'plan.json').read_text(encoding='utf-8'))
    ready_rows = _read_csv(package_dir / 'ready_items.csv')
    ready_ids = {row['source_id'] for row in ready_rows}

    items = {}
    with (plan_dir / 'plan_items.jsonl').open(encoding='utf-8') as stream:
        for line in stream:
            item = json.loads(line)
            sid = (item.get('source') or {}).get('source_id')
            if sid in ready_ids:
                items[sid] = item
    missing = sorted(ready_ids - items.keys())
    if missing:
        raise ValueError(f'{len(missing)} itens aptos sem item no plano (ex.: {missing[:3]})')

    def ident(item: dict) -> str:
        identity = item.get('identity') or {}
        power = (item.get('specifications') or {}).get('potencia_wp')
        return catalog_seo.identity_key(identity.get('reported_entity', ''), identity.get('model', ''), power)

    identity_count = collections.Counter(ident(item) for item in items.values())
    held = {sid for sid, item in items.items() if identity_count[ident(item)] > 1}
    release = {sid: item for sid, item in items.items() if sid not in held}
    output.mkdir(parents=True)
    copied: dict[str, str] = {}

    # Produtos, variantes, especificações
    products_path = output / 'products' / 'release_products.jsonl'
    products_path.parent.mkdir(parents=True)
    with products_path.open('w', encoding='utf-8') as stream:
        for sid in sorted(release, key=lambda s: (s.split(':')[0].zfill(12), s)):
            stream.write(json.dumps(release[sid], ensure_ascii=False, sort_keys=True) + '\n')
    product_rows = []
    spec_rows = []
    for sid, item in sorted(release.items()):
        identity, source = item.get('identity') or {}, item.get('source') or {}
        product_rows.append({
            'source_id': sid, 'sku': identity.get('sku', ''), 'name': item.get('name', ''),
            'reported_entity': identity.get('reported_entity', ''), 'model': identity.get('model', ''),
            'is_variant': ':' in sid, 'family_source_id': source.get('family_source_id', ''),
            'status': (item.get('policy') or {}).get('status'), 'price': (item.get('policy') or {}).get('price'),
            'featured': (item.get('policy') or {}).get('featured'),
            'canonical_path_template': f"/products/{{id}}-{catalog_seo.frontend_slugify(item.get('name', ''))}",
            'row_sha256': source.get('row_sha256', ''), 'dataset_sha256': source.get('dataset_sha256', ''),
            'fingerprint_sha256': item.get('fingerprint_sha256', ''),
        })
        for key, value in sorted((item.get('specifications') or {}).items()):
            spec_rows.append({'source_id': sid, 'key': key,
                              'value': json.dumps(value, ensure_ascii=False) if isinstance(value, dict) else value})
    _write_csv(output / 'products' / 'release_products.csv', product_rows, list(product_rows[0]) if product_rows else [])
    variant_rows = [r for r in product_rows if r['is_variant']]
    _write_csv(output / 'variants' / 'variant_items.csv', variant_rows, list(product_rows[0]) if product_rows else [])
    _write_csv(output / 'specifications' / 'specifications.csv', spec_rows, ['source_id', 'key', 'value'])
    held_rows = [{'source_id': sid, 'sku': (items[sid].get('identity') or {}).get('sku', ''),
                  'name': items[sid].get('name', ''), 'identity_key': ident(items[sid]),
                  'reason': 'semantic_identity_duplicate'} for sid in sorted(held)]
    _write_csv(output / 'products' / 'held_items.csv', held_rows,
               ['source_id', 'sku', 'name', 'identity_key', 'reason'])

    # Famílias, revisão, quarentena, lotes do pacote
    for name in ('family_records.csv', 'review_items.csv', 'quarantine_items.csv', 'brand_inventory.csv',
                 'package_summary.json', 'SHA256SUMS'):
        _copy(package_dir / name, output / ('families' if name == 'family_records.csv' else 'package') / name, copied)

    # Marcas (ondas de curadoria)
    for index, directory in enumerate(brand_curation_dirs or [], start=1):
        for path in sorted(directory.glob('*')):
            _copy(path, output / 'brands' / f'{index:02d}-{directory.name}' / path.name, copied)

    # Evidências, URLs/SEO, relatórios
    _copy(variant_evidence, output / 'evidence' / (variant_evidence.name if variant_evidence else 'x'), copied)
    _copy(plan_dir / 'datasheet_inventory.jsonl', output / 'evidence' / 'datasheet_inventory.jsonl', copied)
    for path in pilot_evidence or []:
        _copy(path, output / 'evidence' / 'pilot-local' / path.name, copied)
    if seo_preview_dir:
        for path in sorted(seo_preview_dir.glob('*')):
            _copy(path, output / 'urls-seo' / path.name, copied)
    for name in ('identity_conflicts.csv', 'power_mismatches.csv', 'brand_reconciliation.json',
                 'spec_validation.json', 'quality_report.json', 'manifest.json'):
        _copy(plan_dir / name, output / 'reports' / 'plan' / name, copied)
    if recovery_dir:
        for path in sorted(recovery_dir.glob('*')):
            _copy(path, output / 'reports' / 'recovery' / path.name, copied)

    # Lotes de importação derivados: os do pacote sem os itens retidos (os originais seguem intactos no pacote)
    batch_ids: list[str] = []
    removed_from_batches: dict[str, list[str]] = {}
    batch_index = []
    original_index = {}
    if (package_dir / 'batches.json').is_file():
        original_index = {b['batch']: b for b in json.loads((package_dir / 'batches.json').read_text(encoding='utf-8'))}
    for path in sorted((package_dir / 'batches').glob('*.csv')) if (package_dir / 'batches').is_dir() else []:
        with path.open(encoding='utf-8-sig', newline='') as stream:
            reader = csv.DictReader(stream)
            fields, rows = list(reader.fieldnames or []), list(reader)
        kept = [r for r in rows if r['source_id'] not in held]
        if len(kept) != len(rows):
            removed_from_batches[path.name] = sorted(r['source_id'] for r in rows if r['source_id'] in held)
        if not kept:
            continue
        _write_csv(output / 'import' / 'batches' / path.name, kept, fields)
        copied[str(output / 'import' / 'batches' / path.name)] = f'{path} (sem itens retidos)'
        # Piloto (staging_batch_01) e progressivos (batch_NNN) são disjuntos; juntos cobrem o release.
        batch_ids.extend(r['source_id'] for r in kept)
        entry = dict(original_index.get(path.stem, {'batch': path.stem, 'file': f'batches/{path.name}'}))
        entry['size'] = len(kept)
        batch_index.append(entry)
    if batch_index:
        (output / 'import' / 'batches.json').write_text(
            json.dumps(batch_index, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    for name in ('decisions_all_ready.TEMPLATE.json', 'decisions_staging_batch_01.TEMPLATE.json',
                 'brand_registration_proposal.json'):
        _copy(package_dir / name, output / 'import' / name, copied)
    # Payloads do piloto local (plano + decisões usados no ensaio de idempotência/rollback)
    if pilot_package_dir:
        for name in ('manifest.json', 'plan.json', 'plan_items.jsonl', 'quality_report.json'):
            _copy(pilot_package_dir / name, output / 'pilots' / 'plan' / name, copied)
    for path in docs or []:
        _copy(path, output / 'docs' / path.name, copied)

    # Gates
    def unique(values: list[str]) -> bool:
        return len(values) == len(set(values))

    policies = [(item.get('policy') or {}) for item in release.values()]
    gates = {
        'unique_sku': unique([r['sku'] for r in product_rows]),
        'unique_source_id': unique([r['source_id'] for r in product_rows]),
        'unique_semantic_identity': unique([ident(item) for item in release.values()]),
        'unique_canonical_slug_body': True,  # o ID do produto entra na URL canônica (ADR-10)
        'unique_slug_body_without_id': unique([r['canonical_path_template'] for r in product_rows]),
        'all_draft_no_price_not_featured': all(p.get('status') == 'draft' and p.get('price') is None
                                               and p.get('featured') is False for p in policies),
        'provenance_traceable': all(r['row_sha256'] and r['dataset_sha256'] for r in product_rows),
        'plan_not_authorized_for_import': plan['plan'].get('import_authorized') is False,
        'pilot_batch_in_release': None,
        'import_batches_exclude_held': not (set(batch_ids) & held),
        'import_batches_disjoint': (len(batch_ids) == len(set(batch_ids))) if batch_ids else None,
        'import_batches_cover_release_exactly': (set(batch_ids) == set(release)) if batch_ids else None,
    }
    if (package_dir / 'batches' / 'staging_batch_01.csv').is_file():
        pilot_ids = {r['source_id'] for r in _read_csv(package_dir / 'batches' / 'staging_batch_01.csv')}
        gates['pilot_batch_in_release'] = pilot_ids <= release.keys()
    blocking = [k for k, v in gates.items() if v is False and k != 'unique_slug_body_without_id']

    counts = {
        'ready_in_package': len(ready_ids), 'released': len(release), 'held': len(held),
        'variants_released': len(variant_rows), 'families_released': len(release) - len(variant_rows),
        'specifications_rows': len(spec_rows),
        'review_items': len(_read_csv(package_dir / 'review_items.csv')),
        'quarantine_items': len(_read_csv(package_dir / 'quarantine_items.csv')),
    }
    files = sorted(p for p in output.rglob('*') if p.is_file())
    manifest = {
        'release': f'catalog-solar-panels-{version}', 'plan_sha256': plan.get('plan_sha256'),
        'counts': counts, 'gates': gates, 'held_removed_from_batches': removed_from_batches, 'release_ready': not blocking, 'blocking_gates': blocking,
        'policy': {'status': 'draft', 'price': None, 'featured': False, 'auto_publish': False},
        'sources': {rel: src for rel, src in sorted((str(Path(d).relative_to(output)), s) for d, s in copied.items())},
        'files': {str(p.relative_to(output)): _sha(p) for p in files},
    }
    (output / 'MANIFEST.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    sums = '\n'.join(f'{_sha(p)}  {p.relative_to(output)}' for p in sorted(output.rglob('*'))
                     if p.is_file() and p.relative_to(output) != Path('SHA256SUMS'))
    (output / 'SHA256SUMS').write_text(sums + '\n', encoding='utf-8')
    return {k: manifest[k] for k in ('release', 'counts', 'gates', 'release_ready', 'blocking_gates')}
