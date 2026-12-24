"""Contrato v1.1 de ingestão de painéis: JSON canônico, mapper norm→Rails e digests.

O Rails nunca recanoniza JSON: confere o SHA-256 dos bytes recebidos. Por isso cada
item do plano é serializado uma única vez aqui (``canonical_text``) e o mesmo texto
é usado no digest, no arquivo ``plan_items.jsonl`` e no transporte para o Rails.
"""

from __future__ import annotations

import hashlib
import json
from decimal import Decimal
from pathlib import Path
from typing import Any, Iterable

from cli_anything.avalia.modules.catalog_spec_validation import validate_value

SCHEMA_VERSION = '1.1'
SOURCE_SYSTEM = 'catalog_dataset'
PRODUCT_TYPE = 'solar.painel'
COMMERCIAL_POLICY = {'status': 'draft', 'price': None, 'price_mode': 'hidden', 'featured': False}


def canonical_text(value: Any) -> str:
    """JSON canônico: UTF-8, chaves ordenadas, sem espaços, sem NaN/Infinity."""
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':'), allow_nan=False)


def sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode('utf-8')).hexdigest()


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(chunk)
    return digest.hexdigest()


def decimal_string(value: Any) -> str:
    """Converte número em string decimal canônica sem notação científica nem zeros à direita."""
    if isinstance(value, bool):
        raise ValueError('booleano não é número')
    number = Decimal(repr(value)) if isinstance(value, float) else Decimal(str(value).strip())
    if not number.is_finite():
        raise ValueError('número não finito')
    if number == number.to_integral_value():
        return format(number.quantize(Decimal(1)), 'f')
    return format(number.normalize(), 'f')


def _template_line(template: dict[str, Any]) -> str:
    enum_values = template.get('enum_values')
    enums = '?' if enum_values is None and template.get('value_type') in ('enum', 'multienum') \
        else ','.join(sorted(enum_values or []))
    return '|'.join([template['key'], template['value_type'], template.get('unit') or '', enums,
                     '1' if template.get('required') else '0'])


def template_schema_digest(templates: Iterable[dict[str, Any]]) -> str:
    """Digest espelhado em SolarPanelIngestion::TemplateDigest (Ruby): linhas ordenadas por chave."""
    lines = sorted(_template_line(t) for t in templates)
    return sha256_text('\n'.join(lines))


def load_templates(path: Path) -> list[dict[str, Any]]:
    """Lê templates de ``spec_templates.jsonl`` (snapshot) ou do contrato de seeds (JSON)."""
    if path.suffix == '.jsonl':
        rows = [json.loads(line) for line in path.read_text(encoding='utf-8').splitlines() if line.strip()]
        rows = [{**row, 'enum_values': row.get('enum_values')} for row in rows]
    else:
        contract = json.loads(path.read_text(encoding='utf-8'))
        rows = [*contract['enterprise_seed'], *contract['structured_seed']]
    templates = [row for row in rows if row.get('product_type', PRODUCT_TYPE) == PRODUCT_TYPE]
    keys = [row['key'] for row in templates]
    if len(keys) != len(set(keys)):
        raise ValueError('Templates com chave duplicada')
    return sorted(templates, key=lambda row: row['key'])


def contract_value(value: Any, template: dict[str, Any]) -> Any:
    """Representa o valor normalizado no formato do contrato (decimais como string)."""
    kind = template['value_type']
    if kind in ('integer', 'decimal'):
        return decimal_string(value)
    if kind == 'range':
        return {'min': decimal_string(value['min']), 'max': decimal_string(value['max'])}
    if kind == 'multienum':
        return sorted(value) if isinstance(value, list) else value
    return value


def map_specifications(specs: dict[str, Any], templates_by_key: dict[str, dict[str, Any]]):
    """Retorna (specifications, excluded, invalid) sem descartar nada silenciosamente."""
    mapped: dict[str, Any] = {}
    excluded: list[dict[str, str]] = []
    invalid: list[dict[str, str]] = []
    for key in sorted(specs):
        template = templates_by_key.get(key)
        if template is None:
            excluded.append({'key': key, 'reason': 'no_target_template'})
            continue
        try:
            value = contract_value(specs[key], template)
        except (ValueError, TypeError, KeyError, ArithmeticError):
            invalid.append({'key': key, 'status': 'invalid_value'})
            continue
        status = validate_value(value, template)['status']
        if status != 'compatible':
            invalid.append({'key': key, 'status': status})
            continue
        mapped[key] = value
    return mapped, excluded, invalid


def missing_required(specifications: dict[str, Any], templates: Iterable[dict[str, Any]]) -> list[str]:
    return sorted(t['key'] for t in templates if t.get('required') and specifications.get(t['key']) is None)


def fingerprint(item: dict[str, Any]) -> str:
    technical = {key: item[key] for key in ('product_type', 'name', 'specifications')}
    technical['identity'] = {k: item['identity'][k] for k in ('reported_entity', 'model')}
    return sha256_text(canonical_text(technical))


def build_item(norm: dict[str, Any], *, raw_row: dict[str, str], source_digests: dict[str, str],
               specifications: dict[str, Any], excluded: list[dict[str, str]],
               brand_id: int | None, category_id: int | None) -> dict[str, Any]:
    item = {
        'schema_version': SCHEMA_VERSION,
        'source': {'system': SOURCE_SYSTEM, 'source_id': norm['source_id'],
                   'row_sha256': sha256_text(canonical_text(raw_row)), **source_digests},
        'identity': {'sku': norm['sku'], 'reported_entity': norm['reported_entity'], 'model': norm['model']},
        'brand_id': brand_id,
        'category_id': category_id,
        'product_type': PRODUCT_TYPE,
        'name': norm['name'],
        'specifications': specifications,
        'excluded_specifications': excluded,
        'seo_title': norm['seo']['seo_title'],
        'seo_description': norm['seo']['seo_description'],
        'visual': {'template_key': norm['visual']['template_key'], 'is_illustrative': True},
        'policy': dict(COMMERCIAL_POLICY),
    }
    item['fingerprint_sha256'] = fingerprint(item)
    return item
