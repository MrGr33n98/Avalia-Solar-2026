"""Pipeline offline V1.1: plano imutável de ingestão e os 15 artefatos de revisão.

Integra catalog_dump (leitura/proveniência), catalog_reconciliation (marcas e categoria),
catalog_spec_validation (tipos) e catalog_datasheets (PDFs locais). Somente leitura:
não escreve em banco, não aprova marcas e não autoriza importação.
"""

from __future__ import annotations

import csv
import json
import re
import time
import unicodedata
from collections import Counter, defaultdict
from decimal import Decimal
from pathlib import Path
from typing import Any

from cli_anything.avalia.modules import solar_panel_ingestion as ingestion
from cli_anything.avalia.modules import catalog_seo
from cli_anything.avalia.modules.catalog_contract import (
    PRODUCT_TYPE, SCHEMA_VERSION, build_item, canonical_text, contract_value, decimal_string, load_templates,
    map_specifications, missing_required, sha256_file, sha256_text, template_schema_digest,
)
from cli_anything.avalia.modules.catalog_datasheets import inspect_datasheet
from cli_anything.avalia.modules.catalog_reconciliation import reconcile_brands, resolve_category
from cli_anything.avalia.modules.catalog_spec_validation import validate_value

ARTIFACTS = (
    'plan.json', 'plan_items.jsonl', 'blocked_items.csv', 'power_mismatches.csv', 'identity_conflicts.csv',
    'entity_pareto.json', 'entity_pareto.csv', 'brand_reconciliation.json', 'category_resolution.json',
    'attribute_matrix.json', 'attribute_matrix.csv', 'spec_validation.json', 'datasheet_inventory.jsonl',
    'quality_report.json',
)  # + manifest.json = 15 artefatos

SOURCE_COLUMNS = {
    'potencia_wp': 'Potencia_Wp', 'eficiencia_pct': 'Eficiencia_Pct',
    'cell_architectures': 'Tecnologia', 'form_factors': 'Tecnologia', 'substrate_type': 'Tecnologia',
    'bifacial': 'Tecnologia', 'cell_material': 'Tecnologia',
    'garantia_produto_anos': 'Spec_Product Warranty', 'power_warranty_milestones': 'Spec_Power Warranty',
    'operating_temperature_c': 'Spec_Operating Temperature Range',
    'pmax_temp_coefficient_pct': 'Spec_Temperature Coefficient of Pmax',
    'voc_temp_coefficient_pct': 'Spec_Temperature Coefficient of Voc',
    'isc_temp_coefficient_pct': 'Spec_Temperature Coefficient of Isc',
    'max_system_voltage_v': 'Spec_Maximum System Voltage',
    'height_mm': 'Spec_Panel Dimension (H/W/D)', 'width_mm': 'Spec_Panel Dimension (H/W/D)',
    'depth_mm': 'Spec_Panel Dimension (H/W/D)', 'peso_kg': 'Spec_Weight',
}
CATEGORY_SLUG = 'paineis-solares'
_FULL_RANGE = re.compile(r'^\s*([+-]?\d+(?:[.,]\d+)?)\s*~\s*([+-]?\d+(?:[.,]\d+)?)\s*(?:wp|w|%)?\s*$', re.I)
_FULL_SINGLE = re.compile(r'^\s*([+-]?\d+(?:[.,]\d+)?)\s*(?:wp|w|%)?\s*$', re.I)
_FULL_FIELDS = (('Potencia', 'potencia_wp', 'power_range_wp', 'power'),
                ('Eficiencia', 'eficiencia_pct', 'efficiency_range_pct', 'efficiency'))


def read_full_source(path: Path) -> dict[str, dict[str, str]]:
    """Lê só ID/Potencia/Eficiencia do dataset completo (texto bruto, sem derivação)."""
    csv.field_size_limit(1 << 28)
    with path.open(encoding='utf-8-sig', newline='') as stream:
        reader = csv.DictReader(stream)
        if not {'ID', 'Potencia', 'Eficiencia'} <= set(reader.fieldnames or []):
            raise ValueError('Dataset completo sem colunas ID/Potencia/Eficiencia')
        return {(row['ID'] or '').strip(): {'Potencia': row['Potencia'] or '', 'Eficiencia': row['Eficiencia'] or ''}
                for row in reader}


def _dec(text: str) -> Decimal:
    return Decimal(text.replace(',', '.'))


def reconcile_with_full_source(specs: dict[str, Any], full_row: dict[str, str] | None):
    """Corrige potência/eficiência derivadas: faixa de família não vira valor nominal.

    Retorna (specs ajustadas, motivos de bloqueio). Sem fonte completa, bloqueia (fail-closed).
    """
    specs = dict(specs)
    if full_row is None:
        return specs, ['source_unverified_without_full_dataset']
    reasons = []
    for column, scalar_key, range_key, label in _FULL_FIELDS:
        raw = full_row.get(column, '').strip()
        ranged, single = _FULL_RANGE.match(raw), _FULL_SINGLE.match(raw)
        if ranged and _dec(ranged.group(1)) != _dec(ranged.group(2)):
            low, high = _dec(ranged.group(1)), _dec(ranged.group(2))
            specs.pop(scalar_key, None)
            if low <= high:
                specs[range_key] = {'min': decimal_string(low), 'max': decimal_string(high)}
                reasons.append(f'family_{label}_range')
            else:
                reasons.append(f'{label}_source_invalid_range')
        elif ranged or single:
            value = _dec((ranged or single).group(1))
            current = specs.get(scalar_key)
            if current is None or Decimal(decimal_string(current)) != value:
                reasons.append(f'{label}_source_mismatch')
                specs.pop(scalar_key, None)
        elif raw:
            reasons.append(f'{label}_source_unparseable')
            specs.pop(scalar_key, None)
        elif specs.get(scalar_key) is not None:
            reasons.append(f'{label}_source_missing')
            specs.pop(scalar_key, None)
    return specs, reasons


def normalizer_version() -> str:
    return '1.1+' + sha256_file(Path(ingestion.__file__))[:12]


def _source_sort_key(source_id: str):
    return (0, int(source_id), '') if source_id.isdigit() else (1, 0, source_id)


def read_dataset(dataset: Path) -> list[dict[str, str]]:
    with dataset.open(encoding='utf-8-sig', newline='') as stream:
        reader = csv.DictReader(stream)
        missing = [c for c in ingestion.EXPECTED_COLUMNS if c not in (reader.fieldnames or [])]
        if missing:
            raise ValueError(f'Colunas obrigatórias ausentes: {", ".join(missing)}')
        return list(reader)


def read_provenance(provenance: Path) -> dict[str, dict[str, str]]:
    rows: dict[str, dict[str, str]] = {}
    codes = set()
    with provenance.open(encoding='utf-8-sig', newline='') as stream:
        for row in csv.DictReader(stream):
            source = (row.get('id_externo_original') or '').strip()
            code = (row.get('codigo_avalia_solar') or '').strip()
            if not source or not code or source in rows or code in codes:
                raise ValueError('Proveniência com ID ou código ausente ou duplicado')
            rows[source] = row
            codes.add(code)
    return rows


def validate_source(dataset: Path, provenance: Path | None = None) -> dict[str, Any]:
    """R0: validação integral da fonte; nunca deduplica silenciosamente."""
    rows = read_dataset(dataset)
    ids = [(row.get('ID') or '').strip() for row in rows]
    counts = Counter(ids)
    errors = []
    if '' in counts:
        errors.append({'code': 'MISSING_SOURCE_ID', 'count': counts['']})
    duplicates = sorted((sid for sid, n in counts.items() if sid and n > 1), key=_source_sort_key)
    if duplicates:
        errors.append({'code': 'DUPLICATE_SOURCE_ID', 'count': len(duplicates), 'sample': duplicates[:20]})
    result = {'dataset_sha256': sha256_file(dataset), 'total_rows': len(rows), 'unique_source_ids': len(set(ids) - {''})}
    if provenance is not None:
        mapping = read_provenance(provenance)
        missing = sorted(set(ids) - set(mapping) - {''}, key=_source_sort_key)
        extra = sorted(set(mapping) - set(ids), key=_source_sort_key)
        if missing:
            errors.append({'code': 'PROVENANCE_MISSING', 'count': len(missing), 'sample': missing[:20]})
        if extra:
            errors.append({'code': 'PROVENANCE_EXTRA', 'count': len(extra), 'sample': extra[:20]})
        result['provenance_sha256'] = sha256_file(provenance)
        result['provenance_rows'] = len(mapping)
    result['errors'] = errors
    result['valid'] = not errors
    return result


def preview(dataset: Path, limit: int) -> list[dict[str, Any]]:
    """Amostra determinística: primeiros N IDs em ordem numérica, mesma normalização do plano."""
    if not 1 <= limit <= 50:
        raise ValueError('--limit deve estar entre 1 e 50')
    rows = sorted(read_dataset(dataset), key=lambda r: _source_sort_key((r.get('ID') or '').strip()))
    return [ingestion.normalize_panel_row(row) for row in rows[:limit]]


def load_decisions(path: Path | None) -> dict[str, Any]:
    if path is None:
        return {'brands': {}, 'category_id': None, 'sha256': None, 'scope': None}
    data = json.loads(path.read_text(encoding='utf-8'))
    brands = {}
    for entry in data.get('brands', []):
        name = entry['reported_entity']
        if name in brands or not isinstance(entry.get('brand_id'), int) or not entry.get('reviewer') \
                or not entry.get('evidence'):
            raise ValueError(f'Decisão de marca inválida ou duplicada: {name}')
        brands[name] = entry
    category = data.get('category') or {}
    category_id = category.get('category_id')
    if category_id is not None and (not isinstance(category_id, int) or not category.get('reviewer')):
        raise ValueError('Decisão de categoria inválida')
    return {'brands': brands, 'category_id': category_id, 'sha256': sha256_file(path), 'scope': data.get('scope')}


def _read_jsonl(path: Path) -> list[dict[str, Any]]:
    return [json.loads(line) for line in path.read_text(encoding='utf-8').splitlines() if line.strip()]


def _fraction_digits(value: Any) -> int | None:
    try:
        exponent = Decimal(decimal_string(value)).as_tuple().exponent
    except (ValueError, TypeError, ArithmeticError):
        return None
    return max(0, -exponent) if isinstance(exponent, int) else None


def _attribute_matrix(rows_specs, raw_rows, target, seed_contract, snapshot_templates):
    observed: dict[str, list[Any]] = defaultdict(list)
    for specs in rows_specs:
        for key, value in specs.items():
            observed[key].append(value)
    enterprise = {t['key']: t for t in (seed_contract or {}).get('enterprise_seed', [])}
    structured = {t['key']: t for t in (seed_contract or {}).get('structured_seed', [])}
    prod = {t['key']: t for t in (snapshot_templates or [])}
    target_by_key = {t['key']: t for t in target}
    keys = sorted(set(observed) | set(enterprise) | set(structured) | set(prod) | set(target_by_key))
    matrix = []
    for key in keys:
        values = observed.get(key, [])
        template = target_by_key.get(key)
        outcomes: Counter[str] = Counter()
        digits = Counter()
        numeric = []
        for value in values:
            if template:
                try:
                    outcomes[validate_value(contract_value(value, template), template)['status']] += 1
                except (ValueError, TypeError, KeyError, ArithmeticError):
                    outcomes['invalid_value'] += 1
            if isinstance(value, (int, float)) and not isinstance(value, bool):
                numeric.append(Decimal(decimal_string(value)))
                fd = _fraction_digits(value)
                if fd is not None:
                    digits[fd] += 1
        source_column = SOURCE_COLUMNS.get(key)
        non_empty = sum(1 for r in raw_rows if (r.get(source_column) or '').strip()) if source_column else None
        if values and template:
            status = 'mapped'
        elif values:
            status = 'no_target_template'
        else:
            status = 'template_without_data'
        matrix.append({
            'key': key, 'status': status, 'source_column': source_column, 'source_non_empty_rows': non_empty,
            'normalized_rows': len(values),
            'in_enterprise_seed': key in enterprise, 'in_structured_seed': key in structured,
            'in_production_snapshot': key in prod, 'in_target_templates': template is not None,
            'value_type': (template or enterprise.get(key) or structured.get(key) or prod.get(key) or {}).get('value_type'),
            'unit': (template or enterprise.get(key) or structured.get(key) or prod.get(key) or {}).get('unit'),
            'required': bool((template or {}).get('required')),
            'validation': dict(sorted(outcomes.items())),
            'max_fraction_digits': max(digits) if digits else None,
            'exceeds_rails_scale': any(d > 6 for d in digits),
            'min': decimal_string(min(numeric)) if numeric else None,
            'max': decimal_string(max(numeric)) if numeric else None,
        })
    consumed = set(SOURCE_COLUMNS.values()) | {'ID', 'Modelo', 'Fabricante'}
    unconsumed = [{'column': col, 'non_empty_rows': sum(1 for r in raw_rows if (r.get(col) or '').strip())}
                  for col in sorted(ingestion.EXPECTED_COLUMNS) if col not in consumed]
    return matrix, unconsumed


def _write_csv(path: Path, fieldnames: list[str], rows: list[dict[str, Any]]) -> None:
    with path.open('w', encoding='utf-8', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=fieldnames, lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)


def _write_json(path: Path, data: Any) -> None:
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2, sort_keys=True) + '\n', encoding='utf-8')


# --- Arquitetura híbrida família/variantes (ADR-09) -------------------------------------------
# A família comercial é preservada no plano; só vira variante a potência nominal listada no datasheet
# (sequência contínua com os dois extremos da faixa) com eficiência da mesma linha de classes.
RANGE_DERIVED_REASONS = {'family_power_range', 'family_efficiency_range', 'missing_required:potencia_wp',
                         'missing_required:eficiencia_pct'}
VARIANT_STEPS = {5, 10, 15, 20, 25}


def load_variant_evidence(path: Path | None) -> dict[str, Any]:
    if path is None:
        return {'records': {}, 'sha256': None}
    records = {}
    for line in path.read_text(encoding='utf-8').splitlines():
        if line.strip():
            record = json.loads(line)
            if record['source_id'] in records:
                raise ValueError(f'Evidência de variantes duplicada: {record["source_id"]}')
            records[record['source_id']] = record
    return {'records': records, 'sha256': sha256_file(path)}


def check_variant_evidence(record: dict[str, Any], raw: dict[str, str], source_specs: dict[str, Any],
                           reasons: list[str], pdfs_dir: Path | None) -> str | None:
    """Retorna o motivo de rejeição ou None. Nunca aceita evidência fora da faixa ou desvinculada da linha."""
    if 'family_power_range' not in reasons:
        return 'not_a_family_range'
    if record.get('row_sha256') != sha256_text(canonical_text(raw)):
        return 'row_mismatch'
    power_range = source_specs.get('power_range_wp') or {}
    powers = [int(v['power_wp']) for v in record.get('variants', [])]
    if len(powers) < 3 or powers != sorted(set(powers)):
        return 'insufficient_variants'
    steps = {b - a for a, b in zip(powers, powers[1:])}
    if len(steps) != 1 or next(iter(steps)) not in VARIANT_STEPS:
        return 'irregular_step'
    if Decimal(str(powers[0])) != Decimal(power_range.get('min', '-1')) or \
            Decimal(str(powers[-1])) != Decimal(power_range.get('max', '-1')):
        return 'range_endpoints_mismatch'
    eff_range = source_specs.get('efficiency_range_pct')
    effs = [Decimal(v['efficiency_pct']) for v in record['variants']]
    if eff_range:
        low, high = Decimal(eff_range['min']) - Decimal('0.05'), Decimal(eff_range['max']) + Decimal('0.05')
        if any(e < low or e > high for e in effs):
            return 'efficiency_out_of_range'
    if effs != sorted(effs):
        return 'efficiency_not_monotonic'
    if pdfs_dir is not None:
        pdf = pdfs_dir / f"{record['source_id']}.pdf"
        if not pdf.is_file():
            return 'pdf_missing'
        if sha256_file(pdf) != record.get('pdf_sha256'):
            return 'pdf_changed'
    return None


def _variant_item(norm, raw, source_specs, family_reasons, variant, record, targets_by_key, target, digests,
                  brand_id, category_id):
    power = int(variant['power_wp'])
    efficiency = variant['efficiency_pct']
    entity, model = norm['reported_entity'], norm['model']
    specs = dict(source_specs)
    specs['potencia_wp'] = power
    specs['eficiencia_pct'] = Decimal(efficiency)
    specifications, excluded, invalid = map_specifications(specs, targets_by_key)
    reasons = [r for r in family_reasons if r not in RANGE_DERIVED_REASONS
               and not r.startswith(('invalid_spec:', 'missing_required:'))]
    reasons += [f"invalid_spec:{b['key']}:{b['status']}" for b in invalid]
    reasons += [f'missing_required:{key}' for key in missing_required(specifications, target)]
    name = f'Painel Solar {entity} {model} {power} Wp'.replace('  ', ' ').strip()
    v_norm = dict(norm)
    v_norm.update({
        'source_id': f"{norm['source_id']}:{power}wp", 'sku': f"{norm['sku']}-{power}W", 'name': name,
        'seo': {**norm['seo'],
                'seo_title': catalog_seo.build_seo_title(entity, model, power),
                'seo_description': catalog_seo.build_seo_description(entity, model, power, efficiency)},
    })
    item = build_item(v_norm, raw_row=raw, source_digests=digests, specifications=specifications,
                      excluded=excluded, brand_id=brand_id, category_id=category_id)
    item['source']['family_source_id'] = norm['source_id']
    item['source']['variant_evidence'] = {
        'pdf_sha256': record.get('pdf_sha256'), 'method': record.get('method'),
        'power_line': record.get('power_line'), 'efficiency_line': record.get('efficiency_line')}
    text = canonical_text(item)
    reasons = sorted(set(reasons))
    entry = {'source_id': item['source']['source_id'], 'sku': v_norm['sku'],
             'state': 'blocked' if reasons else 'eligible', 'reasons': reasons, 'item_sha256': sha256_text(text)}
    return entry, text, reasons


SEMANTIC_DUPLICATE = 'semantic_identity_duplicate'
EXISTING_SKU = 'existing_product_sku'
EXISTING_MODEL = 'existing_product_model_review'


def _block_item(index: int, code: str, detail: str, entries, items_text, blocked_rows, conflict_rows,
                reason_counts, entity_eligible) -> None:
    """Bloqueia um item já planejado sem alterar o conteúdo (item_sha256); só estado e motivos."""
    entry = entries[index]
    identity = json.loads(items_text[index]).get('identity') or {}
    conflict_rows.append({'source_id': entry['source_id'], 'reported_entity': identity.get('reported_entity', ''),
                          'model': identity.get('model', ''), 'reason': f'{code}:{detail}'})
    reason_counts[code] += 1
    was_eligible = entry['state'] == 'eligible'
    entry['reasons'] = sorted(set(entry['reasons'] + [code]))
    entry['state'] = 'blocked'
    if was_eligible:
        entity_eligible[identity.get('reported_entity', '')] -= 1
    row = next((r for r in blocked_rows if r['source_id'] == entry['source_id']), None)
    if row is not None:
        row['reasons'] = '; '.join(entry['reasons'])
    elif was_eligible:
        blocked_rows.append({'source_id': entry['source_id'], 'sku': entry['sku'],
                             'reported_entity': identity.get('reported_entity', ''),
                             'model': identity.get('model', ''), 'reasons': '; '.join(entry['reasons'])})


def _compact(text: str) -> str:
    return re.sub(r'[^0-9a-z]', '', unicodedata.normalize('NFKD', str(text or '')).casefold())


def existing_catalog_status(snapshot_dir: Path | None) -> tuple[str, list[dict[str, Any]] | None]:
    """'unavailable' sem products.jsonl; 'complete' só se o manifesto do snapshot comprovar (complete=true)."""
    path = snapshot_dir / 'products.jsonl' if snapshot_dir is not None else None
    if path is None or not path.is_file():
        return 'unavailable', None
    manifest_path = snapshot_dir / 'manifest.json'
    manifest = json.loads(manifest_path.read_text(encoding='utf-8')) if manifest_path.is_file() else {}
    complete = ((manifest.get('entities') or {}).get('products') or {}).get('complete') is True
    return ('complete' if complete else 'incomplete'), _read_jsonl(path)


def _flag_existing_catalog_matches(products: list[dict[str, Any]], entries, items_text, blocked_rows,
                                   conflict_rows, reason_counts, entity_eligible) -> dict[str, int]:
    """Bloqueia para revisão itens que coincidem com produtos já existentes no catálogo (snapshot).

    SKU igual (sem diferenciar caixa) → EXISTING_SKU. Modelo compacto (≥ 5 caracteres alfanuméricos) contido no
    nome ou igual ao SKU de um produto existente → EXISTING_MODEL. Nada é fundido nem escolhido: falha fechado
    para revisão humana; falso positivo custa uma revisão, falso negativo custaria um produto duplicado.
    """
    by_sku: dict[str, int] = {}
    compact_products = []
    for product in sorted(products, key=lambda p: int(p['id'])):
        by_sku.setdefault(str(product.get('sku') or '').strip().casefold(), int(product['id']))
        compact_products.append((int(product['id']), _compact(product.get('name')), _compact(product.get('sku'))))
    by_sku.pop('', None)
    matches = {'sku_matches': 0, 'model_review_matches': 0}
    for index, (entry, text) in enumerate(zip(entries, items_text)):
        if 'family_expanded_into_variants' in entry['reasons']:
            continue
        identity = json.loads(text).get('identity') or {}
        sku_hit = by_sku.get(str(identity.get('sku') or entry['sku']).strip().casefold())
        if sku_hit is not None:
            _block_item(index, EXISTING_SKU, str(sku_hit), entries, items_text, blocked_rows, conflict_rows,
                        reason_counts, entity_eligible)
            matches['sku_matches'] += 1
            continue
        model = _compact(identity.get('model'))
        if len(model) < 5:
            continue
        hit = next((pid for pid, name, sku in compact_products if model in name or model == sku), None)
        if hit is not None:
            _block_item(index, EXISTING_MODEL, str(hit), entries, items_text, blocked_rows, conflict_rows,
                        reason_counts, entity_eligible)
            matches['model_review_matches'] += 1
    return matches


def _input_record(path: Path | None) -> dict[str, Any] | None:
    if path is None:
        return None
    return {'filename': path.name, 'sha256': sha256_file(path), 'bytes': path.stat().st_size}


def plan_inputs(*, dataset, provenance, templates, snapshot_dir=None, seed_contract=None, pdfs_dir=None,
                decisions=None, full_source=None, target_environment='local', variant_evidence=None) -> dict[str, Any]:
    """Digests de todos os insumos do plano, sem caminhos locais (reprodutível em outro checkout)."""
    snapshot = None
    if snapshot_dir is not None:
        snapshot = {'files': {p.name: sha256_file(p) for p in sorted(snapshot_dir.iterdir())
                              if p.is_file() and p.suffix in ('.jsonl', '.json')}}
    pdfs = None
    if pdfs_dir is not None:
        pdfs = {'files': sum(1 for p in pdfs_dir.iterdir() if p.suffix == '.pdf'),
                'inventory_artifact': 'datasheet_inventory.jsonl'}
    return {
        'dataset': _input_record(dataset), 'provenance': _input_record(provenance),
        'templates': _input_record(templates), 'seed_contract': _input_record(seed_contract),
        'decisions': _input_record(decisions), 'full_source': _input_record(full_source),
        'variant_evidence': _input_record(variant_evidence), 'snapshot': snapshot, 'pdfs': pdfs,
        'target_environment': target_environment, 'normalizer_version': normalizer_version(),
    }


def verify_plan_inputs(directory: Path, **paths: Any) -> list[str]:
    """Recalcula os digests dos insumos e devolve os nomes divergentes (lista vazia = mesmos insumos)."""
    recorded = json.loads((directory / 'manifest.json').read_text(encoding='utf-8')).get('inputs') or {}
    current = plan_inputs(**paths)
    return sorted(name for name in set(recorded) | set(current) if recorded.get(name) != current.get(name))


def _flag_semantic_identity_duplicates(entries: list[dict[str, Any]], items_text: list[str],
                                       blocked_rows: list[dict[str, Any]], conflict_rows: list[dict[str, Any]],
                                       reason_counts: Counter[str], entity_eligible: Counter[str]) -> None:
    """Bloqueia itens com a mesma marca + modelo + potência em source_ids diferentes.

    O ledger deduplica por source_id/SKU; uma linha repetida na fonte com outro ID passaria como produto novo.
    Nenhum dos itens é escolhido: todos vão para revisão. Famílias expandidas em variantes não são importadas e
    ficam fora da comparação. O conteúdo dos itens (item_sha256) não muda; só estado e motivos.
    """
    groups: dict[str, list[int]] = defaultdict(list)
    for index, (entry, text) in enumerate(zip(entries, items_text)):
        if 'family_expanded_into_variants' in entry['reasons']:
            continue
        item = json.loads(text)
        identity = item.get('identity') or {}
        power = (item.get('specifications') or {}).get('potencia_wp')
        groups[catalog_seo.identity_key(identity.get('reported_entity', ''), identity.get('model', ''), power)].append(index)
    for key, indexes in sorted(groups.items()):
        if len(indexes) < 2:
            continue
        for index in indexes:
            _block_item(index, SEMANTIC_DUPLICATE, key, entries, items_text, blocked_rows, conflict_rows,
                        reason_counts, entity_eligible)


def build_plan(*, dataset: Path, provenance: Path, templates: Path, output: Path,
               snapshot_dir: Path | None = None, seed_contract: Path | None = None,
               pdfs_dir: Path | None = None, decisions: Path | None = None, full_source: Path | None = None,
               target_environment: str = 'local', variant_evidence: Path | None = None) -> dict[str, Any]:
    """Gera o plano imutável (não autorizado) e os 15 artefatos. Falha se a saída já existir."""
    started = time.monotonic()
    if output.exists():
        raise FileExistsError(f'Diretório de saída já existe: {output}')
    source = validate_source(dataset, provenance)
    if not source['valid']:
        raise ValueError(f'Fonte inválida: {source["errors"]}')
    raw_rows = sorted(read_dataset(dataset), key=lambda r: _source_sort_key(r['ID'].strip()))
    provenance_rows = read_provenance(provenance)
    code_map = {sid: row['codigo_avalia_solar'].strip() for sid, row in provenance_rows.items()}
    target = load_templates(templates)
    targets_by_key = {t['key']: t for t in target}
    contract = json.loads(seed_contract.read_text(encoding='utf-8')) if seed_contract else None
    snapshot = {}
    if snapshot_dir is not None:
        for name in ('brands', 'categories', 'spec_templates'):
            path = snapshot_dir / f'{name}.jsonl'
            snapshot[name] = _read_jsonl(path) if path.is_file() else None
    decision = load_decisions(decisions)
    snapshot_brand_ids = {b['id'] for b in snapshot.get('brands') or []} if snapshot.get('brands') is not None else None
    digests = {'dataset_sha256': source['dataset_sha256'], 'provenance_sha256': source['provenance_sha256']}
    full_rows = read_full_source(full_source) if full_source is not None else None
    full_digest = sha256_file(full_source) if full_source is not None else None
    full_extra = sorted(set(full_rows) - {r['ID'].strip() for r in raw_rows}, key=_source_sort_key) if full_rows else []
    evidence = load_variant_evidence(variant_evidence)
    variant_counts: Counter[str] = Counter()

    output.mkdir(mode=0o700, parents=True)
    norms, items_text, entries, blocked_rows, mismatch_rows, conflict_rows = [], [], [], [], [], []
    reason_counts: Counter[str] = Counter()
    sku_counts = Counter(code_map[r['ID'].strip()] for r in raw_rows)
    entity_counts: Counter[str] = Counter()
    entity_conflicts: Counter[str] = Counter()
    entity_eligible: Counter[str] = Counter()
    spec_outcomes: dict[str, Counter[str]] = defaultdict(Counter)
    spec_examples: dict[str, list[dict[str, Any]]] = defaultdict(list)
    excluded_counts: Counter[str] = Counter()

    for raw in raw_rows:
        norm = ingestion.normalize_panel_row(raw, provenance_map=code_map)
        norms.append(norm)
        sid = norm['source_id']
        entity = norm['reported_entity']
        entity_counts[entity] += 1
        source_specs, source_reasons = reconcile_with_full_source(
            norm['specs'], None if full_rows is None else full_rows.get(sid, {}))
        norm['specs'] = source_specs
        specifications, excluded, invalid = map_specifications(source_specs, targets_by_key)
        for entry in excluded:
            excluded_counts[entry['key']] += 1
        for key in specifications:
            spec_outcomes[key]['compatible'] += 1
        for bad in invalid:
            spec_outcomes[bad['key']][bad['status']] += 1
            if len(spec_examples[bad['key']]) < 10:
                spec_examples[bad['key']].append({'source_id': sid, 'value': norm['specs'][bad['key']],
                                                  'status': bad['status']})
        reasons = [str(r) for r in norm['quarantine_reasons']] + source_reasons
        if any(r.startswith('brand_model_mismatch') for r in reasons):
            entity_conflicts[entity] += 1
            conflict_rows.append({'source_id': sid, 'reported_entity': entity, 'model': norm['model'],
                                  'reason': next(r for r in reasons if r.startswith('brand_model_mismatch'))})
        for issue in norm['issues']:
            if issue.startswith('power_model_mismatch'):
                reasons.append('power_model_mismatch_review')
                mismatch_rows.append({'source_id': sid, 'reported_entity': entity, 'model': norm['model'],
                                      'potencia_wp': norm['specs'].get('potencia_wp'), 'issue': issue})
        if sku_counts[norm['sku']] > 1:
            reasons.append('duplicate_sku')
        reasons += [f"invalid_spec:{b['key']}:{b['status']}" for b in invalid]
        reasons += [f'missing_required:{key}' for key in missing_required(specifications, target)]
        brand_decision = decision['brands'].get(entity)
        brand_id = brand_decision['brand_id'] if brand_decision else None
        if brand_decision is None:
            reasons.append('no_brand_decision')
        elif snapshot_brand_ids is not None and brand_id not in snapshot_brand_ids:
            reasons.append('decision_brand_not_in_snapshot')
        if decision['category_id'] is None:
            reasons.append('no_category_decision')
        item = build_item(norm, raw_row=raw, source_digests=digests, specifications=specifications,
                          excluded=excluded, brand_id=brand_id, category_id=decision['category_id'])
        text = canonical_text(item)
        items_text.append(text)
        state = 'blocked' if reasons else 'eligible'
        if state == 'eligible':
            entity_eligible[entity] += 1
        reason_counts.update(r.split(':')[0] for r in set(reasons))
        entries.append({'source_id': sid, 'sku': norm['sku'], 'state': state, 'reasons': sorted(set(reasons)),
                        'item_sha256': sha256_text(text)})
        if reasons:
            blocked_rows.append({'source_id': sid, 'sku': norm['sku'], 'reported_entity': entity,
                                 'model': norm['model'], 'reasons': '; '.join(sorted(set(reasons)))})
        if sid in evidence['records']:
            rejection = check_variant_evidence(evidence['records'][sid], raw, source_specs, reasons, pdfs_dir)
            variant_counts['families_rejected' if rejection else 'families_expanded'] += 1
            extra = f'variant_evidence_rejected:{rejection}' if rejection else 'family_expanded_into_variants'
            entries[-1]['reasons'] = sorted(set(reasons + [extra]))
            entries[-1]['state'] = 'blocked'
            blocked_rows[-1]['reasons'] = '; '.join(entries[-1]['reasons'])
            reason_counts[extra.split(':')[0]] += 1
            if rejection:
                continue
            for variant in evidence['records'][sid]['variants']:
                v_entry, v_text, v_reasons = _variant_item(
                    norm, raw, source_specs, reasons, variant, evidence['records'][sid], targets_by_key, target,
                    digests, brand_id, decision['category_id'])
                items_text.append(v_text)
                entries.append(v_entry)
                variant_counts['variants'] += 1
                reason_counts.update(r.split(':')[0] for r in set(v_reasons))
                if v_entry['state'] == 'eligible':
                    entity_eligible[entity] += 1
                else:
                    blocked_rows.append({'source_id': v_entry['source_id'], 'sku': v_entry['sku'],
                                         'reported_entity': entity, 'model': norm['model'],
                                         'reasons': '; '.join(v_entry['reasons'])})

    _flag_semantic_identity_duplicates(entries, items_text, blocked_rows, conflict_rows, reason_counts, entity_eligible)
    catalog_status, existing_products = existing_catalog_status(snapshot_dir)
    existing_check = {'status': catalog_status,
                      'products_in_snapshot': None if existing_products is None else len(existing_products),
                      'sku_matches': 0, 'model_review_matches': 0}
    if existing_products:
        existing_check.update(_flag_existing_catalog_matches(existing_products, entries, items_text, blocked_rows,
                                                             conflict_rows, reason_counts, entity_eligible))
    states = Counter(e['state'] for e in entries)
    counts = {'total': len(entries), 'eligible': states['eligible'], 'blocked': states['blocked']}
    header = {
        'schema_version': SCHEMA_VERSION, 'normalizer_version': normalizer_version(),
        'product_type': PRODUCT_TYPE, 'source_system': 'catalog_dataset',
        'template_schema_digest': template_schema_digest(target), **digests,
        'decisions_sha256': decision['sha256'], 'decisions_scope': decision['scope'],
        'full_source_sha256': full_digest,
        'variant_evidence_sha256': evidence['sha256'], 'variant_counts': dict(variant_counts),
        'target_environment': target_environment, 'import_authorized': False,
        'counts': counts, 'items': entries,
    }
    plan_text = canonical_text(header)
    plan_sha = sha256_text(plan_text)
    (output / 'plan.json').write_text(json.dumps({'plan': header, 'plan_sha256': plan_sha}, ensure_ascii=False,
                                                 sort_keys=True, separators=(',', ':')) + '\n', encoding='utf-8')
    (output / 'plan_items.jsonl').write_text('\n'.join(items_text) + '\n', encoding='utf-8')
    _write_csv(output / 'blocked_items.csv', ['source_id', 'sku', 'reported_entity', 'model', 'reasons'], blocked_rows)
    _write_csv(output / 'power_mismatches.csv', ['source_id', 'reported_entity', 'model', 'potencia_wp', 'issue'],
               mismatch_rows)
    _write_csv(output / 'identity_conflicts.csv', ['source_id', 'reported_entity', 'model', 'reason'], conflict_rows)

    # Pareto das entidades declaradas (fabricante informado na fonte; papel comercial desconhecido).
    reconciliation = {r['reported_entity']: r for r in reconcile_brands(entity_counts, snapshot.get('brands') or [])}
    ordered = sorted(entity_counts, key=lambda name: (-entity_counts[name], name))
    cumulative = 0
    pareto = []
    for rank, name in enumerate(ordered, start=1):
        cumulative += entity_counts[name]
        share = Decimal(cumulative) / Decimal(len(entries)) * 100
        pareto.append({
            'rank': rank, 'reported_entity': name, 'product_count': entity_counts[name],
            'cumulative_products': cumulative, 'cumulative_pct': decimal_string(share.quantize(Decimal('0.01'))),
            'pareto_class': 'A' if share <= 80 else 'B' if share <= 95 else 'C',
            'identity_conflicts': entity_conflicts[name], 'eligible_rows': entity_eligible[name],
            'brand_candidate_status': reconciliation[name]['status'],
            'candidate_brand_ids': reconciliation[name]['candidate_brand_ids'],
            'brand_decision': name in decision['brands'],
        })
    classes = Counter(p['pareto_class'] for p in pareto)
    pareto_summary = {
        'total_entities': len(pareto), 'total_products': len(entries),
        'classes': {c: {'entities': classes[c],
                        'products': sum(p['product_count'] for p in pareto if p['pareto_class'] == c)}
                    for c in ('A', 'B', 'C')},
        'top': {str(n): {'entities': min(n, len(ordered)),
                         'products': sum(entity_counts[x] for x in ordered[:n])} for n in (10, 25, 50, 100, 250)},
        'single_product_entities': sum(1 for p in pareto if p['product_count'] == 1),
        'entities': pareto,
    }
    _write_json(output / 'entity_pareto.json', pareto_summary)
    _write_csv(output / 'entity_pareto.csv',
               ['rank', 'reported_entity', 'product_count', 'cumulative_products', 'cumulative_pct', 'pareto_class',
                'identity_conflicts', 'eligible_rows', 'brand_candidate_status', 'candidate_brand_ids', 'brand_decision'],
               [{**p, 'candidate_brand_ids': ','.join(map(str, p['candidate_brand_ids']))} for p in pareto])
    _write_json(output / 'brand_reconciliation.json', {
        'snapshot_brands': None if snapshot.get('brands') is None else len(snapshot['brands']),
        'status': dict(Counter(r['status'] for r in reconciliation.values())),
        'decisions_loaded': len(decision['brands']),
        'note': 'correspondência textual não aprova marca; decisões exigem revisor e evidência',
        'entities': [reconciliation[n] for n in ordered],
    })
    category = (resolve_category(snapshot['categories'], CATEGORY_SLUG, PRODUCT_TYPE)
                if snapshot.get('categories') is not None else {'status': 'unavailable', 'reason': 'snapshot ausente'})
    _write_json(output / 'category_resolution.json', {'slug': CATEGORY_SLUG, 'resolution': category,
                                                       'decided_category_id': decision['category_id']})
    matrix, unconsumed = _attribute_matrix([n['specs'] for n in norms], raw_rows, target, contract,
                                           snapshot.get('spec_templates'))
    _write_json(output / 'attribute_matrix.json', {'attributes': matrix, 'unconsumed_source_columns': unconsumed,
                                                    'target_templates': str(templates.name)})
    _write_csv(output / 'attribute_matrix.csv',
               ['key', 'status', 'source_column', 'source_non_empty_rows', 'normalized_rows', 'in_enterprise_seed',
                'in_structured_seed', 'in_production_snapshot', 'in_target_templates', 'value_type', 'unit',
                'required', 'validation', 'max_fraction_digits', 'exceeds_rails_scale', 'min', 'max'],
               [{**m, 'validation': json.dumps(m['validation'], sort_keys=True)} for m in matrix])
    _write_json(output / 'spec_validation.json', {
        'outcomes': {k: dict(sorted(v.items())) for k, v in sorted(spec_outcomes.items())},
        'invalid_examples': dict(sorted(spec_examples.items())),
        'excluded_no_target_template': dict(sorted(excluded_counts.items())),
    })
    datasheet_counts: Counter[str] = Counter()
    with (output / 'datasheet_inventory.jsonl').open('w', encoding='utf-8', newline='\n') as stream:
        known = set()
        for entry in entries:
            sid = entry['source_id']
            if sid not in provenance_rows:  # variante (ADR-09): o PDF pertence à linha da família
                continue
            known.add(f'{sid}.pdf')
            prov = provenance_rows[sid]
            record = (inspect_datasheet(pdfs_dir, sid) if pdfs_dir is not None
                      else {'source_id': sid, 'status': 'not_inspected', 'rights': 'unknown', 'approved': False})
            record['provenance_rights'] = (prov.get('direitos_publicacao') or '').strip() or None
            record['provenance_validation'] = (prov.get('status_validacao') or '').strip() or None
            record['has_source_url'] = bool((prov.get('url_pdf_original') or '').strip())
            datasheet_counts[record['status']] += 1
            stream.write(canonical_text(record) + '\n')
        orphans = sorted(p.name for p in pdfs_dir.iterdir() if p.suffix == '.pdf' and p.name not in known) \
            if pdfs_dir is not None else []
        for name in orphans:
            stream.write(canonical_text({'filename': name, 'status': 'orphan_no_source_id', 'approved': False}) + '\n')
    rights = Counter((provenance_rows[e['source_id']].get('direitos_publicacao') or '').strip() or 'vazio'
                     for e in entries if e['source_id'] in provenance_rows)
    quality = {
        'counts': counts, 'blocked_reasons_overlapping': dict(sorted(reason_counts.items())),
        'power_model_mismatches': len(mismatch_rows), 'identity_conflicts': len(conflict_rows),
        'entities': len(entity_counts), 'datasheets': dict(sorted(datasheet_counts.items())),
        'orphan_pdfs': len(orphans), 'full_source_ids_not_in_dataset': len(full_extra), 'provenance_rights': dict(sorted(rights.items())),
        'plan_sha256': plan_sha,
        'import_authorized': False, 'existing_catalog_check': existing_check,
    }
    _write_json(output / 'quality_report.json', quality)
    manifest = {
        'schema_version': SCHEMA_VERSION, 'plan_sha256': plan_sha, 'import_authorized': False,
        'files': {name: sha256_file(output / name) for name in ARTIFACTS}, 'counts': counts,
        'existing_catalog_check': existing_check,
        'inputs': plan_inputs(dataset=dataset, provenance=provenance, templates=templates, snapshot_dir=snapshot_dir,
                              seed_contract=seed_contract, pdfs_dir=pdfs_dir, decisions=decisions,
                              full_source=full_source, target_environment=target_environment,
                              variant_evidence=variant_evidence),
    }
    _write_json(output / 'manifest.json', manifest)
    # A duração fica fora dos artefatos: o plano é reprodutível byte a byte a partir dos mesmos insumos.
    return {'output': str(output), 'plan_sha256': plan_sha, 'counts': counts, 'quality': quality,
            'duration_seconds': round(time.monotonic() - started, 2)}


def load_plan(directory: Path) -> dict[str, Any]:
    """Revalida manifesto, digest do plano e de cada item. Lança ValueError('PLAN_STALE...')."""
    manifest = json.loads((directory / 'manifest.json').read_text(encoding='utf-8'))
    if manifest.get('import_authorized') is not False or set(manifest.get('files', {})) != set(ARTIFACTS):
        raise ValueError('PLAN_STALE: manifesto incompatível')
    for name, expected in manifest['files'].items():
        if sha256_file(directory / name) != expected:
            raise ValueError(f'PLAN_STALE: checksum divergente em {name}')
    wrapper = json.loads((directory / 'plan.json').read_text(encoding='utf-8'))
    header = wrapper['plan']
    plan_text = canonical_text(header)
    if sha256_text(plan_text) != wrapper['plan_sha256'] or wrapper['plan_sha256'] != manifest['plan_sha256']:
        raise ValueError('PLAN_STALE: digest do plano divergente')
    texts = (directory / 'plan_items.jsonl').read_text(encoding='utf-8').splitlines()
    if len(texts) != len(header['items']):
        raise ValueError('PLAN_STALE: quantidade de itens divergente')
    payloads = {}
    for entry, text in zip(header['items'], texts):
        if sha256_text(text) != entry['item_sha256']:
            raise ValueError(f'PLAN_STALE: item {entry["source_id"]} divergente')
        payloads[entry['source_id']] = text
    return {'header': header, 'plan_text': plan_text, 'plan_sha256': wrapper['plan_sha256'], 'payloads': payloads}
