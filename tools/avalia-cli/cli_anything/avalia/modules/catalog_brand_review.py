"""Fila de revisão humana das entidades de marca com produtos aptos (Wave D).

Somente leitura sobre os artefatos. A hipótese vem apenas de sinais encontrados nos artefatos;
o tipo de entidade (fabricante, distribuidor, revendedor, OEM) e a decisão ficam em branco para o revisor.
"""
from __future__ import annotations

import collections
import csv
import hashlib
import json
from pathlib import Path

DECISION_FIELDS = ('decision', 'canonical_name', 'entity_type', 'decided_brand_id', 'reviewer', 'reviewed_at',
                   'evidence_url')


def _rows(path: Path) -> list[dict]:
    if not path.is_file():
        return []
    with path.open(encoding='utf-8') as stream:
        return list(csv.DictReader(stream))


def _classify(inv: dict, cur: dict, dedup: dict | None, conflicts: collections.Counter,
              detected: collections.Counter) -> dict:
    signals = []
    hypothesis, confidence, action = 'nao_verificado', 'baixa', 'verificar_fabricante_e_site_oficial'
    if inv.get('existing_brand_candidates'):
        signals.append(f"marca_existente:{inv['existing_brand_candidates']}")
        hypothesis, confidence, action = 'marca_ja_cadastrada', 'media', 'confirmar_vinculo_com_marca_existente'
    if dedup or cur.get('dedup_flags'):
        similar = (dedup or {}).get('similar_entities') or cur.get('similar_entities') \
            or cur.get('similar_prior_entities') or ''
        signals.append(f'possivel_duplicata:{similar}')
        hypothesis, confidence, action = 'possivel_alias_ou_duplicata', 'media', 'decidir_alias_ou_entidade_distinta'
    if conflicts.get('reattribute_to_detected_manufacturer'):
        found = '; '.join(f'{name}({count})' for name, count in detected.most_common(3))
        signals.append(f"datasheet_cita_outro_fabricante:{conflicts['reattribute_to_detected_manufacturer']} itens [{found}]")
        hypothesis, confidence, action = 'possivel_revendedor_ou_oem', 'media', 'decidir_identidade_conflitante'
    if conflicts.get('same_brand_alias'):
        signals.append(f"grafia_alternativa_no_datasheet:{conflicts['same_brand_alias']}")
    if cur.get('distributor_listing_match'):
        signals.append(f"nome_em_lista_publica_de_fabricantes:{cur['distributor_listing_match']}")
        if hypothesis == 'nao_verificado':
            hypothesis = 'provavel_fabricante_nome_corroborado'
    return {'signals': ' | '.join(signals), 'hypothesis': hypothesis, 'confidence': confidence,
            'recommended_action': action}


def build_brand_review_queue(*, package_dir: Path, curation_dirs: list[Path], recovery_dir: Path | None,
                             output: Path) -> dict:
    output = Path(output)
    if output.exists():
        raise FileExistsError(f'{output} já existe; a fila nunca sobrescreve artefatos.')
    package_dir = Path(package_dir)
    inventory = [r for r in _rows(package_dir / 'brand_inventory.csv') if int(r.get('ready') or 0) > 0]
    if not inventory:
        raise ValueError('brand_inventory.csv sem entidades com produtos aptos.')
    summary = json.loads((package_dir / 'package_summary.json').read_text(encoding='utf-8'))
    pilot = set((summary.get('staging_batch_01') or {}).get('entities') or [])
    curation, dedup = {}, {}
    for directory in curation_dirs:
        curation.update({r['reported_entity']: r for r in _rows(Path(directory) / 'brand_curation.csv')})
        dedup.update({r['reported_entity']: r for r in _rows(Path(directory) / 'dedup_review.csv')})
    conflicts = collections.defaultdict(collections.Counter)
    detected = collections.defaultdict(collections.Counter)
    for r in _rows(Path(recovery_dir) / 'recovery_items.csv') if recovery_dir else []:
        if r.get('group') == 'identity_conflict':
            conflicts[r['reported_entity']][r['recovery_class']] += 1
            if r['recovery_class'] == 'reattribute_to_detected_manufacturer' and r.get('evidence_found'):
                detected[r['reported_entity']][r['evidence_found']] += 1
    rows = []
    for inv in inventory:
        entity = inv['reported_entity']
        cur = curation.get(entity, {})
        rows.append({'priority': 0, 'pilot': 'sim' if entity in pilot else 'nao', 'reported_entity': entity,
                     'proposed_slug': inv['proposed_slug'], 'ready_products': int(inv['ready']),
                     'review_products': inv.get('review', ''), 'quarantine_products': inv.get('quarantine', ''),
                     'identity_conflicts': inv.get('identity_conflicts', ''), 'curation_wave': cur.get('wave', ''),
                     'sample_models': cur.get('sample_models', ''),
                     'pdf_source_domains': cur.get('pdf_source_domains', ''),
                     **_classify(inv, cur, dedup.get(entity), conflicts[entity], detected[entity]),
                     **{field: '' for field in DECISION_FIELDS}})
    rows.sort(key=lambda r: (r['pilot'] != 'sim', -r['ready_products'], r['reported_entity']))
    for index, row in enumerate(rows, 1):
        row['priority'] = index
    output.mkdir(parents=True)
    with (output / 'brand_review_queue.csv').open('w', newline='', encoding='utf-8') as stream:
        writer = csv.DictWriter(stream, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    result = {'entities': len(rows), 'pilot_entities': sorted(pilot),
              'ready_products': sum(r['ready_products'] for r in rows),
              'hypothesis': dict(sorted(collections.Counter(r['hypothesis'] for r in rows).items())),
              'decisions_filled': 0,
              'note': 'Hipóteses derivadas só de sinais nos artefatos; tipo de entidade e decisão exigem revisão humana.'}
    (output / 'summary.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    (output / 'SHA256SUMS').write_text(''.join(
        f'{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.name}\n'
        for p in sorted(output.iterdir()) if p.name != 'SHA256SUMS'), encoding='utf-8')
    return {**result, 'output': str(output)}
