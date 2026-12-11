"""Curadoria de marcas do catálogo V1.1 — onda incremental (ex.: onda 5).

Reconcilia as entidades com produtos aptos de um pacote de ingestão contra:
  * as marcas já existentes (snapshot do banco);
  * as entidades das ondas anteriores (brand_curation.csv);
  * as demais entidades do próprio pacote;
  * a lista pública de fabricantes de um distribuidor brasileiro (corroboração de nome, opcional).

Nada é inventado: país, site oficial e fabricante só são preenchidos com evidência presente nas fontes;
caso contrário ficam vazios com o status ``not_in_source``. Entidades com qualquer sinal de duplicidade,
colisão de slug ou nome a revisar ficam fora do payload ``brand.create`` e vão para ``dedup_review.csv``.
"""
from __future__ import annotations

import collections
import csv
import hashlib
import json
import re
import unicodedata
from pathlib import Path
from urllib.parse import urlsplit

AGGREGATOR_HOSTS = {'cdn.enfsolar.com', 'www.enfsolar.com', 'enfsolar.com'}
SUFFIX = re.compile(
    r'\b(solar|energy|energia|new|power|technology|technologies|tech|pv|photovoltaic|co|ltd|inc|group|gmbh|'
    r'corp|corporation|limited|international|global|electric|module|modules)\b'
)
LEGAL_SUFFIX = re.compile(r'(\bco\.?,?\s*ltd\.?|\blimited\b|\bgmbh\b|\binc\.?$|\bcorp\.?$|\bs\.?a\.?$|\bltda\.?$|'
                          r'\bllc\b|\bpvt\b|\bs\.?r\.?l\.?$|\bag$|\bjsc\b)', re.I)
BLOCKING_FLAGS = ('possible_duplicate_entity', 'matches_prior_curation', 'matches_existing_brand',
                  'slug_collision', 'generic_name', 'legal_suffix_in_name', 'whitespace_normalized')
FIELDS = [
    'order', 'wave', 'reported_entity', 'proposed_name', 'proposed_slug', 'pareto_class', 'ready_products',
    'variant_products', 'family_records', 'cumulative_ready', 'review_products', 'quarantine_products',
    'pdf_source_domains', 'sample_models', 'sample_source_ids', 'dedup_flags', 'similar_prior_entities',
    'similar_package_entities', 'existing_brand_matches', 'distributor_listing_match', 'manufacturer_status',
    'country', 'country_evidence', 'official_site', 'official_site_evidence', 'proposed_aliases',
    'decision', 'decided_brand_id', 'reviewer', 'reviewed_at',
]


def slugify(name: str) -> str:
    ascii_name = unicodedata.normalize('NFKD', name).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', ascii_name).strip('-')


def name_core(name: str) -> str:
    ascii_name = unicodedata.normalize('NFKD', name).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]', '', SUFFIX.sub(' ', ascii_name))


VARIANT_SKU_SUFFIX = re.compile(r'-\d+(?:\.\d+)?W$')


def family_sku(item: dict) -> str:
    """Variantes (source_id ``familia:NNNwp``) herdam a proveniência do SKU da família."""
    sku = item.get('sku', '')
    return VARIANT_SKU_SUFFIX.sub('', sku) if ':' in item.get('source_id', '') else sku


def _read_csv(path: Path) -> list[dict]:
    with path.open(encoding='utf-8-sig', newline='') as stream:
        return list(csv.DictReader(stream))


def _read_jsonl(path: Path) -> list[dict]:
    with path.open(encoding='utf-8') as stream:
        return [json.loads(line) for line in stream if line.strip()]


def build_wave(*, package_dir: Path, previous_curation: Path, existing_brands: Path, provenance: Path,
               output: Path, wave: int = 5, distributor_manufacturers: Path | None = None) -> dict:
    output = Path(output)
    if output.exists():
        raise FileExistsError(f'{output} já existe; a curadoria nunca sobrescreve artefatos.')

    inventory = _read_csv(package_dir / 'brand_inventory.csv')
    ready = _read_csv(package_dir / 'ready_items.csv')
    families_path = package_dir / 'family_records.csv'
    families = _read_csv(families_path) if families_path.exists() else []
    prior = _read_csv(previous_curation)
    snapshot = _read_jsonl(existing_brands)
    prov = {row['codigo_avalia_solar']: row for row in _read_csv(provenance)}
    listing = []
    if distributor_manufacturers:
        listing = json.loads(distributor_manufacturers.read_text(encoding='utf-8')).get('manufacturers', [])

    prior_names = {row['reported_entity'] for row in prior}
    ready_by_entity = collections.defaultdict(list)
    for item in ready:
        ready_by_entity[item['reported_entity']].append(item)
    family_count = collections.Counter(row.get('reported_entity', '') for row in families)

    candidates = [e for e in inventory if int(e['ready']) > 0 and e['reported_entity'] not in prior_names]
    candidates.sort(key=lambda e: (-int(e['ready']), int(e['rank'])))

    package_cores = collections.defaultdict(set)
    for entity in inventory:
        package_cores[name_core(entity['reported_entity'])].add(entity['reported_entity'])
    prior_cores = collections.defaultdict(set)
    for row in prior:
        prior_cores[name_core(row['reported_entity'])].add(row['reported_entity'])
    snapshot_cores = collections.defaultdict(list)
    for brand in snapshot:
        snapshot_cores[name_core(brand['name'])].append(f"{brand['id']}:{brand['name']}:{brand['status']}")
    listing_cores = {name_core(m['name']): m for m in listing if m.get('name')}
    taken_slugs = collections.Counter(slugify(e['reported_entity']) for e in inventory)
    taken_slugs.update(row['proposed_slug'] for row in prior)
    taken_slugs.update(brand['slug'] for brand in snapshot)

    rows, cumulative = [], 0
    for order, entity in enumerate(candidates, start=1):
        name = entity['reported_entity']
        proposed = re.sub(r'\s+', ' ', name).strip()
        core = name_core(name)
        items = ready_by_entity[name]
        cumulative += len(items)
        domains = collections.Counter()
        for item in items:
            url = prov.get(family_sku(item), {}).get('url_pdf_original', '')
            if url:
                domains[urlsplit(url).hostname or ''] += 1
        own_hosts = [host for host in domains if host and host not in AGGREGATOR_HOSTS]

        flags = []
        package_siblings = sorted(package_cores[core] - {name}) if core else []
        prior_siblings = sorted(prior_cores[core]) if core else []
        if package_siblings:
            flags.append('possible_duplicate_entity')
        if prior_siblings:
            flags.append('matches_prior_curation')
        if core and snapshot_cores.get(core):
            flags.append('matches_existing_brand')
        if taken_slugs[slugify(name)] > 1:
            flags.append('slug_collision')
        if not core:
            flags.append('generic_name')
        if LEGAL_SUFFIX.search(name):
            flags.append('legal_suffix_in_name')
        if proposed != name:
            flags.append('whitespace_normalized')

        listing_match = listing_cores.get(core) if core else None
        rows.append({
            'order': order, 'wave': wave, 'reported_entity': name, 'proposed_name': proposed,
            'proposed_slug': slugify(name), 'pareto_class': entity['pareto_class'],
            'ready_products': len(items), 'variant_products': sum(1 for i in items if ':' in i['source_id']),
            'family_records': family_count.get(name, 0), 'cumulative_ready': cumulative,
            'review_products': entity['review'], 'quarantine_products': entity['quarantine'],
            'pdf_source_domains': '; '.join(f'{host}({n})' for host, n in domains.most_common(3)),
            'sample_models': ' | '.join(i['model'] for i in items[:3]),
            'sample_source_ids': ' '.join(i['source_id'] for i in items[:5]),
            'dedup_flags': '; '.join(flags),
            'similar_prior_entities': '; '.join(prior_siblings),
            'similar_package_entities': '; '.join(package_siblings),
            'existing_brand_matches': '; '.join(snapshot_cores.get(core, [])) if core else '',
            'distributor_listing_match': f"{listing_match['name']} <{listing_match.get('page_url', '')}>"
            if listing_match else '',
            'manufacturer_status': 'reported_by_aggregator_unverified',
            'country': '', 'country_evidence': 'not_in_source',
            'official_site': '',
            'official_site_evidence': ('candidate_pdf_host:' + ','.join(sorted(own_hosts))) if own_hosts
            else 'not_in_source',
            'proposed_aliases': '',
            'decision': '', 'decided_brand_id': '', 'reviewer': '', 'reviewed_at': '',
        })

    output.mkdir(parents=True)
    with (output / 'brand_curation.csv').open('w', encoding='utf-8', newline='') as stream:
        writer = csv.DictWriter(stream, FIELDS, lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)

    clean = [r for r in rows if not any(flag in r['dedup_flags'] for flag in BLOCKING_FLAGS)]
    payload = [{'name': r['proposed_name'], 'slug': r['proposed_slug'], 'status': 'active'} for r in clean]
    payload_path = output / f'wave_{wave}_brand_create.json'
    payload_path.write_text(json.dumps(payload, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')

    held = [r for r in rows if r not in clean]
    with (output / 'dedup_review.csv').open('w', encoding='utf-8', newline='') as stream:
        writer = csv.DictWriter(stream, ['wave', 'reported_entity', 'proposed_slug', 'ready_products', 'dedup_flags',
                                         'similar_prior_entities', 'similar_package_entities',
                                         'existing_brand_matches'], lineterminator='\n', extrasaction='ignore')
        writer.writeheader()
        writer.writerows(held)

    summary = {
        'wave': wave,
        'candidates': len(rows),
        'ready_products': cumulative,
        'variant_products': sum(r['variant_products'] for r in rows),
        'in_payload': len(clean),
        'payload_ready_products': sum(r['ready_products'] for r in clean),
        'held_for_review': len(held),
        'flags': dict(collections.Counter(f for r in rows for f in r['dedup_flags'].split('; ') if f)),
        'distributor_listing_matches': sum(1 for r in rows if r['distributor_listing_match']),
        'official_site_candidates': sum(1 for r in rows if r['official_site_evidence'] != 'not_in_source'),
        'country_evidence': 'not_in_source',
        'payload_sha256': hashlib.sha256(payload_path.read_bytes()).hexdigest(),
        'inputs_sha256': {
            p.name: hashlib.sha256(p.read_bytes()).hexdigest()
            for p in [package_dir / 'brand_inventory.csv', package_dir / 'ready_items.csv', previous_curation,
                      existing_brands, provenance] + ([distributor_manufacturers] if distributor_manufacturers else [])
        },
    }
    (output / 'summary.json').write_text(json.dumps(summary, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    sums = '\n'.join(f'{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.name}' for p in sorted(output.iterdir()))
    (output / 'SHA256SUMS').write_text(sums + '\n', encoding='utf-8')
    return summary
