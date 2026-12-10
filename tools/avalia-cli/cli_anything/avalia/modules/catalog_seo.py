"""Arquitetura SEO de produtos do catálogo — metadados individualizados e prévia de URLs.

Regras (ADR-10):
  * URL canônica = ``/products/{id}-{slug(nome)}``, idêntica à de ``AB0-1-front/lib/slug.ts``: o ID garante
    unicidade e persistência (renomear gera 308 para o novo slug, nunca 404); o slug dá a semântica.
  * ``seo_title``: ``{marca} {modelo} {potência} Wp | Avalia Solar`` sem repetir a potência já presente no
    modelo; acima de 60 caracteres o sufixo da marca do site sai; nunca passa de 70 (limite do contrato).
  * ``seo_description``: frases inteiras até 155 caracteres — nunca corta palavra no meio.
  * Duplicidade semântica (mesma marca + modelo + potência com ``source_id`` diferentes) é reportada para
    revisão; títulos/descrições repetidos também.
Nada aqui inventa atributo: só usa marca, modelo, potência, eficiência e tecnologia já presentes no item.
"""
from __future__ import annotations

import collections
import csv
import hashlib
import json
import re
import unicodedata
from pathlib import Path
from typing import Any

SITE_SUFFIX = ' | Avalia Solar'
TITLE_TARGET = 60
TITLE_HARD_LIMIT = 70
DESCRIPTION_LIMIT = 155
COMBINING_MARKS = re.compile('[̀-ͯ]')


def frontend_slugify(value: str) -> str:
    """Porta fiel de ``slugify`` em ``AB0-1-front/lib/slug.ts``."""
    lowered = unicodedata.normalize('NFD', value.lower())
    return re.sub(r'^-+|-+$', '', re.sub(r'[^a-z0-9]+', '-', COMBINING_MARKS.sub('', lowered)))


def canonical_path(product_id: int | str, name: str) -> str:
    """Porta fiel de ``buildProductPath``: ``/products/{id}-{slug}``."""
    base = frontend_slugify(name or str(product_id or 'produto'))
    return f'/products/{product_id}-{base}'


def _power_label(power: Any) -> str:
    if power in (None, ''):
        return ''
    number = float(power)
    return f'{int(number) if number.is_integer() else number:g} Wp'


def _model_has_power(model: str, power: Any) -> bool:
    if power in (None, ''):
        return False
    number = float(power)
    raw_token = str(int(number)) if number.is_integer() else f'{number:g}'
    # Outro número com cara de potência no modelo (ex.: "SPE 575 ~ SPE 580") torna a potência ambígua.
    power_like = {n for n in re.findall(r'(?<![0-9.])[0-9]{3,4}(?![0-9])', model) if 100 <= int(n) <= 1000}
    if power_like - {raw_token}:
        return False
    token = re.escape(raw_token)
    # Número que é extremo de faixa (ex.: "700~720", "360-380W") não identifica a variante.
    range_sep = r'\s*[-~–/]\s*'
    for match in re.finditer(rf'(?<![0-9.]){token}(?![0-9])', model):
        before, after = model[:match.start()], model[match.end():]
        if re.search(rf'[0-9]\s*[wW]?{range_sep}$', before) or re.match(rf'\s*[wW]?{range_sep}[0-9]', after):
            continue
        return True
    return False


def _squash(text: str) -> str:
    return re.sub(r'\s+', ' ', text).strip()


def build_seo_title(entity: str, model: str, power: Any) -> str:
    power_part = '' if _model_has_power(model, power) else _power_label(power)
    core = _squash(f'{entity} {model} {power_part}')
    if len(core) + len(SITE_SUFFIX) <= TITLE_TARGET:
        return core + SITE_SUFFIX
    if len(core) <= TITLE_HARD_LIMIT:
        return core
    # Trunca só o modelo: marca e potência da variante sempre ficam (senão as variantes colidem).
    room = TITLE_HARD_LIMIT - len(_squash(f'{entity} {power_part}')) - 1
    short_model = model[:max(room, 0)].rsplit(' ', 1)[0] if len(model) > room else model
    if short_model.count('(') > short_model.count(')'):
        short_model = short_model[:short_model.rfind('(')]
    short_model = short_model.rstrip(' -/,;:(')
    return _squash(f'{entity} {short_model} {power_part}')[:TITLE_HARD_LIMIT]


def build_seo_description(entity: str, model: str, power: Any = None, efficiency: Any = None,
                          technology: str | None = None) -> str:
    facts = []
    if power not in (None, ''):
        facts.append(f'potência de {_power_label(power)}')
    if efficiency not in (None, ''):
        facts.append(f'eficiência de {efficiency}%')
    if technology:
        facts.append(f'tecnologia {technology}')
    subject = _squash(f'Módulo fotovoltaico {entity} {model}')
    lead = f'{subject}: {", ".join(facts)}.' if facts else f'{subject}: especificações técnicas em curadoria.'
    for tail in (' Ficha técnica com dados elétricos, mecânicos e térmicos no Avalia Solar.',
                 ' Ficha técnica completa no Avalia Solar.', ''):
        candidate = _squash(lead + tail)
        if len(candidate) <= DESCRIPTION_LIMIT:
            return candidate
    # Sem frase inteira que caiba: corta no último espaço e fecha com reticências.
    return lead[:DESCRIPTION_LIMIT - 1].rsplit(' ', 1)[0].rstrip(',;:') + '…'


def identity_key(entity: str, model: str, power: Any) -> str:
    return '|'.join([frontend_slugify(entity), frontend_slugify(model), _power_label(power)])


def _spec(item: dict, key: str) -> Any:
    specs = item.get('specifications') or []
    if isinstance(specs, dict):
        return specs.get(key)
    for spec in specs:
        if isinstance(spec, dict) and spec.get('key') == key:
            return spec.get('value')
    return None


def build_url_preview(*, plan_dir: Path, ready_items: Path, output: Path,
                      category_label: str = 'Painéis Solares') -> dict:
    """Prévia das URLs e metadados SEO dos itens aptos. Nunca sobrescreve a saída."""
    output = Path(output)
    if output.exists():
        raise FileExistsError(f'{output} já existe; a prévia nunca sobrescreve artefatos.')
    with ready_items.open(encoding='utf-8', newline='') as stream:
        ready = {row['source_id'] for row in csv.DictReader(stream)}

    rows = []
    with (plan_dir / 'plan_items.jsonl').open(encoding='utf-8') as stream:
        for line in stream:
            item = json.loads(line)
            source = item.get('source') or {}
            if source.get('source_id') not in ready:
                continue
            identity = item.get('identity') or {}
            entity, model = identity.get('reported_entity', ''), identity.get('model', '')
            power = _spec(item, 'potencia_wp')
            title = build_seo_title(entity, model, power)
            description = build_seo_description(entity, model, power, _spec(item, 'eficiencia_pct'),
                                                _spec(item, 'tecnologia'))
            slug = frontend_slugify(item['name'])
            rows.append({
                'source_id': source['source_id'], 'sku': identity.get('sku', ''), 'name': item['name'],
                'reported_entity': entity, 'model': model, 'power_wp': power if power is not None else '',
                'family_source_id': source.get('family_source_id', ''),
                'canonical_path_template': f'/products/{{id}}-{slug}',
                'semantic_path_candidate': f'/products/{slug}',
                'slug_length': len(slug),
                'seo_title': title, 'seo_title_length': len(title),
                'seo_description': description, 'seo_description_length': len(description),
                'plan_seo_title': item.get('seo_title', ''), 'plan_seo_description': item.get('seo_description', ''),
                'breadcrumb': f'Início > Produtos > {category_label} > {item["name"]}',
                'schema_type': 'Product',
                'product_group_candidate': source.get('family_source_id', ''),
                'identity_key': identity_key(entity, model, power),
                'flags': '',
            })

    def counter(field: str) -> collections.Counter:
        return collections.Counter(row[field] for row in rows)

    identities, titles, descriptions = counter('identity_key'), counter('seo_title'), counter('seo_description')
    semantic = counter('semantic_path_candidate')
    for row in rows:
        flags = []
        if identities[row['identity_key']] > 1:
            flags.append('semantic_identity_duplicate')
        if semantic[row['semantic_path_candidate']] > 1:
            flags.append('semantic_path_collision_without_id')
        if titles[row['seo_title']] > 1:
            flags.append('duplicate_seo_title')
        if descriptions[row['seo_description']] > 1:
            flags.append('duplicate_seo_description')
        if row['plan_seo_description'] and not row['plan_seo_description'].rstrip().endswith(('.', '…')):
            flags.append('plan_description_truncated')
        if len(row['plan_seo_title']) > TITLE_TARGET:
            flags.append('plan_title_over_60')
        row['flags'] = '; '.join(flags)

    output.mkdir(parents=True)
    fields = list(rows[0]) if rows else ['source_id']
    with (output / 'seo_url_preview.csv').open('w', encoding='utf-8', newline='') as stream:
        writer = csv.DictWriter(stream, fields, lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)
    duplicates = sorted((row for row in rows if 'semantic_identity_duplicate' in row['flags']),
                        key=lambda row: (row['identity_key'], row['source_id']))
    with (output / 'semantic_identity_duplicates.csv').open('w', encoding='utf-8', newline='') as stream:
        writer = csv.DictWriter(stream, ['identity_key', 'source_id', 'sku', 'family_source_id', 'name'],
                                lineterminator='\n', extrasaction='ignore')
        writer.writeheader()
        writer.writerows(duplicates)

    flag_counts = collections.Counter(f for row in rows for f in row['flags'].split('; ') if f)
    summary = {
        'items': len(rows),
        'unique_canonical_paths_with_id': len(rows),
        'unique_semantic_paths_without_id': len(semantic),
        'semantic_identity_duplicate_items': flag_counts.get('semantic_identity_duplicate', 0),
        'semantic_identity_duplicate_groups': sum(1 for c in identities.values() if c > 1),
        'flags': dict(sorted(flag_counts.items())),
        'seo_title_max_length': max((r['seo_title_length'] for r in rows), default=0),
        'seo_title_over_60': sum(1 for r in rows if r['seo_title_length'] > TITLE_TARGET),
        'seo_description_max_length': max((r['seo_description_length'] for r in rows), default=0),
        'plan_sha256': hashlib.sha256((plan_dir / 'plan.json').read_bytes()).hexdigest()
        if (plan_dir / 'plan.json').exists() else None,
    }
    (output / 'summary.json').write_text(json.dumps(summary, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    sums = '\n'.join(f'{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.name}' for p in sorted(output.iterdir()))
    (output / 'SHA256SUMS').write_text(sums + '\n', encoding='utf-8')
    return summary
