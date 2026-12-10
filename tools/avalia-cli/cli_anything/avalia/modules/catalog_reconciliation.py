"""Reconciliação offline conservadora; correspondência não representa aprovação."""

import hashlib
import json
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

from cli_anything.avalia.modules.catalog_spec_validation import validate_value


def _name(value):
    return ' '.join(unicodedata.normalize('NFKC', value or '').casefold().split())


def load_snapshot(directory: Path):
    manifest = json.loads((directory / 'manifest.json').read_text(encoding='utf-8'))
    result = {}
    for entity in ('brands', 'categories', 'spec_templates', 'products'):
        info = manifest['entities'][entity]
        path = directory / (entity + '.jsonl')
        if info.get('status') != 'captured' or hashlib.sha256(path.read_bytes()).hexdigest() != info.get('sha256'):
            raise ValueError(f'Snapshot inválido: {entity}')
        rows = [json.loads(line) for line in path.read_text(encoding='utf-8').splitlines()]
        if len(rows) != info.get('count'):
            raise ValueError(f'Contagem inválida: {entity}')
        result[entity] = rows
    return result


def resolve_category(categories, slug, product_type):
    if product_type != 'solar.painel':
        return {'status': 'requires_review', 'reason': 'família incompatível'}
    matches = [c for c in categories if c.get('seo_url') == slug and c.get('status') == 'active']
    if len(matches) != 1:
        return {'status': 'ambiguous' if matches else 'requires_review', 'reason': 'categoria não resolvida'}
    return {'status': 'requires_review', 'candidate_id': matches[0]['id'],
            'reason': 'compatibilidade com filtros e comparador não comprovada'}


def reconcile_brands(names, brands):
    index = defaultdict(list)
    for brand in brands:
        index[_name(brand.get('name'))].append(brand['id'])
    result = []
    for name in sorted(set(names)):
        matches = index[_name(name)]
        status = 'matched_candidate' if len(matches) == 1 else 'ambiguous' if matches else 'unavailable'
        result.append({'reported_entity': name, 'status': status, 'candidate_brand_ids': sorted(matches),
                       'approved': False})
    return result


def brand_coverage(products, brands):
    """Conta produtos por entidade declarada sem inferir seu papel comercial."""
    counts = Counter()
    conflicts = Counter()
    for product in products:
        name = product.get('reported_entity') or ''
        counts[name] += 1
        if any(str(reason).startswith('brand_model_mismatch') for reason in product.get('quarantine_reasons', [])):
            conflicts[name] += 1
    candidates = {row['reported_entity']: row for row in reconcile_brands(counts, brands)}
    ordered = sorted(counts, key=lambda name: (-counts[name], name))
    entities = [{**candidates[name], 'entity_role': 'unknown', 'product_count': counts[name],
                 'identity_conflicts': conflicts[name]} for name in ordered]
    top = {str(size): {'entities': min(size, len(ordered)),
                       'products': sum(counts[name] for name in ordered[:size])}
           for size in (10, 25, 50, 100)}
    return {'total_products': len(products), 'total_entities': len(entities), 'top': top, 'entities': entities}


def reconcile_specs(spec_rows, templates):
    templates_by_key = defaultdict(list)
    for template in templates:
        if template.get('product_type') == 'solar.painel':
            templates_by_key[template['key']].append(template)
    coverage = Counter()
    values_by_key = defaultdict(list)
    for row in spec_rows:
        coverage.update(row['specifications'].keys())
        for key, value in row['specifications'].items():
            values_by_key[key].append(value)
    result = []
    for key, count in sorted(coverage.items()):
        matches = templates_by_key[key]
        status = 'missing_template' if not matches else 'requires_review'
        outcomes = Counter()
        if len(matches) == 1:
            outcomes.update(validate_value(value, matches[0])['status'] for value in values_by_key[key])
        result.append({'canonical_key': key, 'coverage': count, 'status': status,
                       'template_ids': [item['id'] for item in matches],
                       'value_validation': dict(outcomes),
                       'reason': 'unidade de origem e definições do código exigem conferência'})
    return result
