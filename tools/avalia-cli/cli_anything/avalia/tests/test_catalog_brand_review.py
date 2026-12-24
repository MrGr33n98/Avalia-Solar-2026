import csv
import json

import pytest

from cli_anything.avalia.modules import catalog_brand_review as review


def _csv(path, rows):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open('w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)


@pytest.fixture()
def inputs(tmp_path):
    pkg = tmp_path / 'pkg'
    inv = [
        {'reported_entity': 'Alfa Solar', 'proposed_slug': 'alfa-solar', 'ready': '5', 'review': '0',
         'quarantine': '0', 'identity_conflicts': '0', 'existing_brand_candidates': ''},
        {'reported_entity': 'Beta PV', 'proposed_slug': 'beta-pv', 'ready': '50', 'review': '1',
         'quarantine': '0', 'identity_conflicts': '2', 'existing_brand_candidates': ''},
        {'reported_entity': 'Gama', 'proposed_slug': 'gama', 'ready': '9', 'review': '0',
         'quarantine': '0', 'identity_conflicts': '0', 'existing_brand_candidates': 'Gama Energy'},
        {'reported_entity': 'Sem Aptos', 'proposed_slug': 'sem-aptos', 'ready': '0', 'review': '3',
         'quarantine': '0', 'identity_conflicts': '0', 'existing_brand_candidates': ''},
    ]
    _csv(pkg / 'brand_inventory.csv', inv)
    (pkg / 'package_summary.json').write_text(json.dumps({'staging_batch_01': {'entities': ['Alfa Solar']}}))
    cur = tmp_path / 'cur'
    _csv(cur / 'brand_curation.csv', [
        {'reported_entity': 'Alfa Solar', 'wave': '5', 'sample_models': 'A1', 'pdf_source_domains': 'x(5)',
         'dedup_flags': '', 'distributor_listing_match': 'Alfa Solar Co'},
        {'reported_entity': 'Gama', 'wave': '4', 'sample_models': 'G1', 'pdf_source_domains': 'x(9)',
         'dedup_flags': 'possible_duplicate_entity', 'distributor_listing_match': ''},
    ])
    _csv(cur / 'dedup_review.csv', [{'reported_entity': 'Gama', 'similar_entities': 'Gama Power'}])
    rec = tmp_path / 'rec'
    _csv(rec / 'recovery_items.csv', [
        {'group': 'identity_conflict', 'reported_entity': 'Beta PV',
         'recovery_class': 'reattribute_to_detected_manufacturer', 'evidence_found': 'Omega Ltd'},
        {'group': 'identity_conflict', 'reported_entity': 'Beta PV',
         'recovery_class': 'same_brand_alias', 'evidence_found': ''},
    ])
    return pkg, [cur], rec


def test_fila_prioriza_piloto_e_nao_decide(inputs, tmp_path):
    pkg, curs, rec = inputs
    result = review.build_brand_review_queue(package_dir=pkg, curation_dirs=curs, recovery_dir=rec,
                                             output=tmp_path / 'out')
    rows = list(csv.DictReader((tmp_path / 'out' / 'brand_review_queue.csv').open()))
    assert [r['reported_entity'] for r in rows] == ['Alfa Solar', 'Beta PV', 'Gama']
    assert rows[0]['pilot'] == 'sim' and rows[0]['priority'] == '1'
    assert all(r[f] == '' for r in rows for f in review.DECISION_FIELDS)
    assert result['entities'] == 3 and result['decisions_filled'] == 0


def test_hipoteses_vem_so_de_sinais(inputs, tmp_path):
    pkg, curs, rec = inputs
    review.build_brand_review_queue(package_dir=pkg, curation_dirs=curs, recovery_dir=rec, output=tmp_path / 'o')
    rows = {r['reported_entity']: r for r in csv.DictReader((tmp_path / 'o' / 'brand_review_queue.csv').open())}
    assert rows['Alfa Solar']['hypothesis'] == 'provavel_fabricante_nome_corroborado'
    assert rows['Beta PV']['hypothesis'] == 'possivel_revendedor_ou_oem'
    assert 'Omega Ltd' in rows['Beta PV']['signals']
    assert rows['Gama']['hypothesis'] == 'possivel_alias_ou_duplicata'
    assert 'marca_existente:Gama Energy' in rows['Gama']['signals']


def test_nunca_sobrescreve_e_gera_hashes(inputs, tmp_path):
    pkg, curs, rec = inputs
    out = tmp_path / 'o'
    review.build_brand_review_queue(package_dir=pkg, curation_dirs=curs, recovery_dir=rec, output=out)
    assert (out / 'SHA256SUMS').read_text().count('  ') == 2
    first = (out / 'brand_review_queue.csv').read_bytes()
    with pytest.raises(FileExistsError):
        review.build_brand_review_queue(package_dir=pkg, curation_dirs=curs, recovery_dir=rec, output=out)
    review.build_brand_review_queue(package_dir=pkg, curation_dirs=curs, recovery_dir=rec, output=tmp_path / 'o2')
    assert (tmp_path / 'o2' / 'brand_review_queue.csv').read_bytes() == first


def test_cli(inputs, tmp_path):
    from click.testing import CliRunner
    from cli_anything.avalia.avalia_cli import cli
    pkg, curs, rec = inputs
    res = CliRunner().invoke(cli, ['--json', 'products', 'solar-panels', 'brand-review-queue', '--package', str(pkg),
                                   '--brand-curation', str(curs[0]), '--recovery', str(rec),
                                   '--output', str(tmp_path / 'cli')])
    assert res.exit_code == 0, res.output
    assert json.loads(res.output)['data']['entities'] == 3
