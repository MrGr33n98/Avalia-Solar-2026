"""Exportação offline de painéis para revisão; não autoriza importação."""

import csv
import hashlib
import json
from collections import Counter
from pathlib import Path

from cli_anything.avalia.modules.solar_panel_ingestion import EXPECTED_COLUMNS, normalize_panel_row


def _sha(path):
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(chunk)
    return digest.hexdigest()


def validate_dump(directory: Path):
    """Valida arquivos e referências do contrato de revisão; nunca autoriza escrita."""
    manifest = json.loads((directory / 'manifest.json').read_text(encoding='utf-8'))
    required = {'products.jsonl', 'specifications.jsonl', 'brands.jsonl', 'quality_report.json'}
    if manifest.get('schema_version') != '1.1-review' or set(manifest.get('files', {})) != required:
        raise ValueError('Manifesto incompatível')
    if manifest.get('import_authorized') is not False:
        raise ValueError('Plano de revisão não pode autorizar importação')
    for name, expected in manifest['files'].items():
        path = directory / name
        if not path.is_file() or _sha(path) != expected:
            raise ValueError(f'Arquivo ausente ou checksum inválido: {name}')
    def read_jsonl(name):
        with (directory / name).open(encoding='utf-8') as stream:
            return [json.loads(line) for line in stream]
    products = read_jsonl('products.jsonl')
    specs = read_jsonl('specifications.jsonl')
    for product in products:
        if (product.get('status') != 'draft' or 'price' not in product or product['price'] is not None or
                product.get('price_mode') != 'hidden' or product.get('featured') is not False or
                product.get('eligible_for_draft_import') is not False):
            raise ValueError('Produto viola política comercial ou autorização de revisão')
    ids = [p['source_id'] for p in products]
    skus = [p['sku'] for p in products]
    spec_ids = [s['source_id'] for s in specs]
    if not all(ids) or not all(skus) or len(set(ids)) != len(ids) or len(set(skus)) != len(skus):
        raise ValueError('IDs ou SKUs ausentes ou duplicados')
    if len(set(spec_ids)) != len(spec_ids) or set(ids) != set(spec_ids):
        raise ValueError('Referências de especificações inconsistentes')
    counts = Counter(p['review_state'] for p in products)
    expected = {'total': len(products), 'eligible': 0, 'review': counts['review'], 'quarantine': counts['quarantine']}
    if set(counts) - {'review', 'quarantine'} or manifest['counts'] != expected:
        raise ValueError('Contagens inconsistentes')
    if json.loads((directory / 'quality_report.json').read_text(encoding='utf-8')) != expected:
        raise ValueError('Relatório inconsistente')
    return {'valid': True, 'counts': expected, 'manifest_sha256': _sha(directory / 'manifest.json')}


def build_dump(dataset: Path, provenance: Path, output: Path):
    """Gera dump integral determinístico sem criar decisões de identidade ou direitos."""
    mapping = {}
    codes = set()
    with provenance.open(encoding='utf-8-sig', newline='') as stream:
        for row in csv.DictReader(stream):
            source = (row.get('id_externo_original') or '').strip()
            code = (row.get('codigo_avalia_solar') or '').strip()
            if not source or not code or source in mapping or code in codes:
                raise ValueError('Proveniência com ID ou código ausente ou duplicado')
            mapping[source] = code
            codes.add(code)
    with dataset.open(encoding='utf-8-sig', newline='') as stream:
        reader = csv.DictReader(stream)
        if set(EXPECTED_COLUMNS) - set(reader.fieldnames or []):
            raise ValueError('Colunas obrigatórias ausentes')
        rows = list(reader)
    ids = [(row.get('ID') or '').strip() for row in rows]
    if not all(ids) or len(set(ids)) != len(ids) or set(ids) != set(mapping):
        raise ValueError('IDs do dataset e proveniência não correspondem')
    if output.exists():
        raise FileExistsError('Diretório de saída já existe')
    output.mkdir(mode=0o700, parents=True)
    counts = Counter()
    entities = set()
    with (output / 'products.jsonl').open('w', encoding='utf-8', newline='\n') as products, \
         (output / 'specifications.jsonl').open('w', encoding='utf-8', newline='\n') as specs:
        for row in sorted(rows, key=lambda item: item['ID']):
            item = normalize_panel_row(row, provenance_map=mapping)
            state = 'quarantine' if item['quarantine_reasons'] else 'review'
            counts[state] += 1
            entities.add(item['reported_entity'])
            item['review_state'] = state
            item['eligible_for_draft_import'] = False
            values = item.pop('specs')
            products.write(json.dumps(item, ensure_ascii=False, sort_keys=True, separators=(',', ':')) + '\n')
            specs.write(json.dumps({'source_id': item['source_id'], 'specifications': values}, ensure_ascii=False,
                                   sort_keys=True, separators=(',', ':')) + '\n')
    with (output / 'brands.jsonl').open('w', encoding='utf-8', newline='\n') as stream:
        for name in sorted(entities):
            stream.write(json.dumps({'reported_entity': name, 'status': 'unverified'}, ensure_ascii=False, sort_keys=True) + '\n')
    report = {'total': len(rows), 'eligible': 0, 'review': counts['review'], 'quarantine': counts['quarantine']}
    (output / 'quality_report.json').write_text(json.dumps(report, sort_keys=True) + '\n', encoding='utf-8')
    hashes = {name: _sha(output / name) for name in ('products.jsonl', 'specifications.jsonl', 'brands.jsonl', 'quality_report.json')}
    manifest = {'schema_version': '1.1-review', 'dataset_sha256': _sha(dataset),
                'provenance_sha256': _sha(provenance), 'files': hashes, 'counts': report,
                'import_authorized': False}
    (output / 'manifest.json').write_text(json.dumps(manifest, sort_keys=True, separators=(',', ':')) + '\n', encoding='utf-8')
    return manifest
