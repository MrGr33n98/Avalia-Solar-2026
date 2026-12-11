"""ADR-09: família preservada e variantes só quando o datasheet comprova potência e eficiência."""

import csv
import json

from cli_anything.avalia.modules import catalog_package
from cli_anything.avalia.modules.catalog_contract import canonical_text, sha256_file, sha256_text
from cli_anything.avalia.tests.test_catalog_pipeline import _plan, source  # noqa: F401  (fixture)

POWERS = [700, 705, 710, 715, 720]
EFFS = ['22.53', '22.69', '22.85', '23.02', '23.18']


def _raw_row(dataset, sid):
    with dataset.open(encoding='utf-8') as stream:
        return next(r for r in csv.DictReader(stream) if r['ID'] == sid)


def _evidence(source, tmp_path, **overrides):
    pdf = source['pdfs_dir'] / '10.pdf'
    pdf.write_bytes(b'%PDF-1.4\nGAMA 700 705 710 715 720\n%%EOF\n')
    record = {'source_id': '10', 'row_sha256': sha256_text(canonical_text(_raw_row(source['dataset'], '10'))),
              'pdf_sha256': sha256_file(pdf), 'method': 'datasheet_power_class_row/v1',
              'power_line': 'Pmax (W) 700 705 710 715 720', 'efficiency_line': 'Module efficiency (%) ...',
              'variants': [{'power_wp': p, 'efficiency_pct': e} for p, e in zip(POWERS, EFFS)]}
    record.update(overrides)
    path = tmp_path / 'variants.jsonl'
    path.write_text(json.dumps(record) + '\n', encoding='utf-8')
    return path


def _items(plan_dir):
    header = json.loads((plan_dir / 'plan.json').read_text(encoding='utf-8'))['plan']
    payloads = [json.loads(line) for line in (plan_dir / 'plan_items.jsonl').read_text(encoding='utf-8').splitlines()]
    return header, {e['source_id']: (e, p) for e, p in zip(header['items'], payloads)}


def test_variantes_comprovadas_viram_itens_e_familia_e_preservada(source, tmp_path):  # noqa: F811
    _plan(source, tmp_path / 'p', variant_evidence=_evidence(source, tmp_path))
    header, items = _items(tmp_path / 'p')
    family_entry, family = items['10']
    assert family_entry['state'] == 'blocked' and 'family_expanded_into_variants' in family_entry['reasons']
    variants = [items[f'10:{p}wp'] for p in POWERS]
    assert [v[1]['specifications']['potencia_wp'] for v in variants] == [str(p) for p in POWERS]
    assert [v[1]['specifications']['eficiencia_pct'] for v in variants] == EFFS
    assert all(v[0]['state'] == 'eligible' for v in variants)
    first = variants[0][1]
    assert first['source']['family_source_id'] == '10' and first['source']['row_sha256'] == family['source']['row_sha256']
    assert first['identity']['sku'] == f"{family['identity']['sku']}-700W"
    assert first['specifications']['power_range_wp'] == {'min': '700', 'max': '720'}
    assert '700 Wp' in first['name'] and '700 Wp' in first['seo_title']
    assert header['variant_counts'] == {'families_expanded': 1, 'variants': 5}
    assert header['variant_evidence_sha256'] is not None


def test_evidencia_invalida_nao_gera_variantes(source, tmp_path):  # noqa: F811
    cases = {
        'range_endpoints_mismatch': {'variants': [{'power_wp': p, 'efficiency_pct': '22.6'} for p in (705, 710, 715)]},
        'row_mismatch': {'row_sha256': '0' * 64},
        'pdf_changed': {'pdf_sha256': '0' * 64},
        'efficiency_out_of_range': {'variants': [{'power_wp': p, 'efficiency_pct': '25.0'} for p in POWERS]},
        'insufficient_variants': {'variants': [{'power_wp': p, 'efficiency_pct': '22.6'} for p in (700, 720)]},
    }
    for index, (reason, override) in enumerate(cases.items()):
        out = tmp_path / f'p{index}'
        _plan(source, out, variant_evidence=_evidence(source, tmp_path, **override))
        header, items = _items(out)
        assert f'variant_evidence_rejected:{reason}' in items['10'][0]['reasons'], reason
        assert not any(sid.startswith('10:') for sid in items), reason
        assert header['variant_counts'] == {'families_rejected': 1}


def test_pacote_separa_registro_de_familia(source, tmp_path):  # noqa: F811
    _plan(source, tmp_path / 'p', decisions=None, variant_evidence=_evidence(source, tmp_path))
    summary = catalog_package.build_package(tmp_path / 'p', tmp_path / 'pkg')
    assert summary['counts']['family_preserved'] == 1
    assert summary['counts']['ready_pending_decision'] == 2 + len(POWERS)
    with (tmp_path / 'pkg' / 'family_records.csv').open(encoding='utf-8') as stream:
        assert [r['source_id'] for r in csv.DictReader(stream)] == ['10']
