"""Pacote de ingestão a partir de um plano V1.1 verificado (R0).

Classifica cada item em apto, revisão ou quarentena, inventaria marcas e datasheets,
propõe o lote de homologação e os lotes progressivos e grava checksums. Não escreve em banco,
não aprova marcas e não autoriza importação: as decisões continuam sendo humanas.
"""
from __future__ import annotations

import csv
import hashlib
import json
import re
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

from cli_anything.avalia.modules import catalog_pipeline as pipeline

DECISION_REASONS = {'no_brand_decision', 'no_category_decision', 'decision_brand_not_in_snapshot'}
QUARANTINE_PREFIXES = ('quarantine', 'invalid_spec', 'missing_required', 'power_source_invalid_range',
                       'efficiency_source_invalid_range', 'power_source_unparseable', 'efficiency_source_unparseable',
                       'power_source_missing', 'efficiency_source_missing', 'source_unverified_without_full_dataset')
# Faixa de família remove o valor nominal; o campo obrigatório ausente decorre disso e vai para revisão editorial.
RANGE_EXPLAINS_MISSING = {'missing_required:potencia_wp': 'family_power_range',
                          'missing_required:eficiencia_pct': 'family_efficiency_range'}
STAGING_BATCH_SIZE = 20
PROGRESSIVE_BATCH_SIZE = 100


def disposition(entry: dict[str, Any]) -> str:
    """eligible | ready_pending_decision | review | quarantine | family_preserved."""
    if 'family_expanded_into_variants' in entry['reasons']:
        return 'family_preserved'
    raw = [r for r in entry['reasons'] if RANGE_EXPLAINS_MISSING.get(r) not in entry['reasons']]
    reasons = [r.split(':')[0] for r in raw]
    if entry['state'] == 'eligible':
        return 'eligible'
    if any(r.startswith(QUARANTINE_PREFIXES) for r in reasons):
        return 'quarantine'
    if set(reasons) <= DECISION_REASONS:
        return 'ready_pending_decision'
    return 'review'


def proposed_slug(name: str) -> str:
    text = unicodedata.normalize('NFKD', name).encode('ascii', 'ignore').decode('ascii').lower()
    return re.sub(r'[^a-z0-9]+', '-', text).strip('-')


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1 << 20), b''):
            digest.update(chunk)
    return digest.hexdigest()


def _write_csv(path: Path, fields: list[str], rows: list[dict[str, Any]]) -> None:
    with path.open('w', encoding='utf-8', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=fields, lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)


def _write_json(path: Path, data: Any) -> None:
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2, sort_keys=True) + '\n', encoding='utf-8')


def _read_csv(path: Path) -> list[dict[str, str]]:
    with path.open(encoding='utf-8', newline='') as stream:
        return list(csv.DictReader(stream))


def _decision_template(entities: list[str], category: dict[str, Any], scope: str) -> dict[str, Any]:
    return {
        'schema_version': '1.0', 'scope': scope,
        'instructions': 'Preencher brand_id (marca ativa existente no ambiente-alvo), reviewer e evidence. '
                        'Entradas sem brand_id devem ser removidas: o dry-run rejeita decisão incompleta.',
        'category': category,
        'brands': [{'reported_entity': name, 'brand_id': None, 'reviewer': None, 'evidence': None}
                   for name in entities],
    }


def build_package(plan_dir: Path, output: Path, *, category_id: int | None = None,
                  category_evidence: str | None = None) -> dict[str, Any]:
    plan = pipeline.load_plan(plan_dir)  # revalida manifesto e digests antes de qualquer leitura
    if output.exists():
        raise FileExistsError(f'Diretório de pacote já existe: {output}')
    output.mkdir(parents=True)
    (output / 'batches').mkdir()

    payloads = {sid: json.loads(text) for sid, text in plan['payloads'].items()}
    pareto = {row['reported_entity']: row for row in _read_csv(plan_dir / 'entity_pareto.csv')}
    datasheets = {}
    for line in (plan_dir / 'datasheet_inventory.jsonl').read_text(encoding='utf-8').splitlines():
        if line.strip():
            record = json.loads(line)
            if record.get('source_id'):
                datasheets[record['source_id']] = record

    rows: dict[str, list[dict[str, Any]]] = defaultdict(list)
    per_entity: dict[str, Counter] = defaultdict(Counter)
    for position, entry in enumerate(plan['header']['items'], start=1):
        item = payloads[entry['source_id']]
        entity = item['identity']['reported_entity']
        kind = disposition(entry)
        sheet = datasheets.get(entry['source_id'], {})
        row = {'position': position, 'source_id': entry['source_id'], 'sku': entry['sku'],
               'reported_entity': entity, 'model': item['identity']['model'],
               'pareto_class': pareto.get(entity, {}).get('pareto_class', ''),
               'specifications': len(item['specifications']), 'datasheet_status': sheet.get('status', 'missing'),
               'reasons': '; '.join(entry['reasons'])}
        rows[kind].append(row)
        per_entity[entity][kind] += 1
        if sheet.get('status') == 'rights_pending':
            per_entity[entity]['datasheets_valid_pending_rights'] += 1

    fields = ['position', 'source_id', 'sku', 'reported_entity', 'model', 'pareto_class', 'specifications',
              'datasheet_status', 'reasons']
    ready = rows['eligible'] + rows['ready_pending_decision']
    _write_csv(output / 'ready_items.csv', fields, sorted(ready, key=lambda r: r['position']))
    _write_csv(output / 'review_items.csv', fields, rows['review'])
    _write_csv(output / 'quarantine_items.csv', fields, rows['quarantine'])
    _write_csv(output / 'family_records.csv', fields, rows['family_preserved'])

    brand_rows = []
    for entity, row in sorted(pareto.items(), key=lambda kv: int(kv[1]['rank'])):
        counts = per_entity[entity]
        existing = row.get('candidate_brand_ids') or ''
        brand_rows.append({
            'rank': row['rank'], 'reported_entity': entity, 'proposed_slug': proposed_slug(entity),
            'pareto_class': row['pareto_class'], 'product_count': row['product_count'],
            'ready': counts['eligible'] + counts['ready_pending_decision'], 'review': counts['review'],
            'quarantine': counts['quarantine'], 'datasheets_valid_pending_rights': counts['datasheets_valid_pending_rights'],
            'identity_conflicts': row['identity_conflicts'], 'existing_brand_candidates': existing,
            'proposed_action': 'link_existing_after_review' if existing else 'register_new_after_review',
            'decision_status': 'decided' if row.get('brand_decision') == 'True' else 'pending_human_review',
        })
    brand_fields = list(brand_rows[0]) if brand_rows else ['reported_entity']
    _write_csv(output / 'brand_inventory.csv', brand_fields, brand_rows)
    proposals = [r for r in brand_rows if r['ready'] > 0 and r['decision_status'] == 'pending_human_review']
    _write_json(output / 'brand_registration_proposal.json', {
        'note': 'Proposta de cadastro (status draft/pending) apenas com o nome declarado na fonte; site, logo e '
                'descrição não são inferidos. Cada entrada exige revisão humana antes de virar marca ativa.',
        'entities': [{'reported_entity': r['reported_entity'], 'proposed_slug': r['proposed_slug'],
                      'proposed_action': r['proposed_action'], 'ready_products': r['ready'],
                      'evidence': {'source_rows': r['product_count'], 'pareto_class': r['pareto_class'],
                                   'datasheets_valid_pending_rights': r['datasheets_valid_pending_rights']}}
                     for r in proposals],
    })

    # Lote de homologação: entidades com mais aptos primeiro (menos decisões de marca por lote).
    by_entity: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for row in sorted(ready, key=lambda r: r['position']):
        by_entity[row['reported_entity']].append(row)
    ranked = sorted(by_entity, key=lambda e: (-len(by_entity[e]), int(pareto.get(e, {}).get('rank', 10**9)), e))
    staging, staging_entities = [], []
    for entity in ranked:
        if len(staging) >= STAGING_BATCH_SIZE:
            break
        staging_entities.append(entity)
        staging += by_entity[entity][:STAGING_BATCH_SIZE - len(staging)]
    staging_ids = {r['source_id'] for r in staging}
    _write_csv(output / 'batches' / 'staging_batch_01.csv', fields, staging)
    remaining = [r for entity in ranked for r in by_entity[entity] if r['source_id'] not in staging_ids]
    batches = [{'batch': 'staging_batch_01', 'size': len(staging), 'entities': staging_entities,
                'file': 'batches/staging_batch_01.csv'}]
    for index in range(0, len(remaining), PROGRESSIVE_BATCH_SIZE):
        chunk = remaining[index:index + PROGRESSIVE_BATCH_SIZE]
        name = f'batch_{index // PROGRESSIVE_BATCH_SIZE + 1:03d}'
        _write_csv(output / 'batches' / f'{name}.csv', fields, chunk)
        batches.append({'batch': name, 'size': len(chunk), 'file': f'batches/{name}.csv',
                        'entities': sorted({r['reported_entity'] for r in chunk})})
    _write_json(output / 'batches.json', batches)

    category = {'category_id': category_id, 'reviewer': None, 'evidence': category_evidence}
    _write_json(output / 'decisions_staging_batch_01.TEMPLATE.json',
                _decision_template(staging_entities, category, 'staging_batch_01'))
    _write_json(output / 'decisions_all_ready.TEMPLATE.json',
                _decision_template([r['reported_entity'] for r in proposals], category, 'all_ready'))

    summary = {
        'plan_sha256': plan['plan_sha256'], 'plan_dir': plan_dir.name, 'import_authorized': False,
        'total': len(plan['header']['items']),
        'counts': {k: len(rows[k]) for k in ('eligible', 'ready_pending_decision', 'review', 'quarantine',
                                             'family_preserved')},
        'variant_counts': plan['header'].get('variant_counts', {}),
        'entities': len(pareto), 'entities_with_ready': len(proposals) + sum(
            1 for r in brand_rows if r['ready'] > 0 and r['decision_status'] == 'decided'),
        'staging_batch_01': {'size': len(staging), 'entities': staging_entities},
        'progressive_batches': len(batches) - 1,
        'reason_counts': dict(Counter(r.split(':')[0] for e in plan['header']['items'] for r in e['reasons'])),
    }
    _write_json(output / 'package_summary.json', summary)

    lines = []
    for base, label in ((plan_dir, f'../{plan_dir.name}'), (output, '.')):
        for path in sorted(p for p in base.rglob('*') if p.is_file() and p.name != 'SHA256SUMS'):
            lines.append(f'{_sha256(path)}  {label}/{path.relative_to(base).as_posix()}')
    (output / 'SHA256SUMS').write_text('\n'.join(lines) + '\n', encoding='utf-8')
    return summary
