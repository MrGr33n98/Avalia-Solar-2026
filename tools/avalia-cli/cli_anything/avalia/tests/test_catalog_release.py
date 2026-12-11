import csv
import json

import pytest

from cli_anything.avalia.modules import catalog_release as rel

POLICY = {'status': 'draft', 'price': None, 'featured': False, 'price_mode': 'hidden'}


def _item(sid, model, power, sku, policy=POLICY):
    return {'identity': {'reported_entity': 'Marca', 'model': model, 'sku': sku},
            'name': f'Painel Solar Marca {model} {power} Wp', 'policy': dict(policy),
            'specifications': {'potencia_wp': power}, 'fingerprint_sha256': 'f' * 64,
            'source': {'source_id': sid, 'row_sha256': 'r' * 64, 'dataset_sha256': 'd' * 64}}


@pytest.fixture()
def dirs(tmp_path):
    plan, package = tmp_path / 'plan', tmp_path / 'package'
    plan.mkdir()
    package.mkdir()
    items = [_item('1', 'A1', '400', 'S1'), _item('2:400wp', 'B', '400', 'S2-400W'),
             _item('3', 'DUP', '300', 'S3'), _item('4', 'DUP', '300', 'S4')]
    (plan / 'plan.json').write_text(json.dumps({'plan': {'import_authorized': False}, 'plan_sha256': 'p'}))
    (plan / 'plan_items.jsonl').write_text(''.join(json.dumps(i) + '\n' for i in items))
    (plan / 'identity_conflicts.csv').write_text('source_id\n')
    (package / 'batches').mkdir()
    (package / 'batches' / 'batch_001.csv').write_text('source_id,sku\n1,S1\n2:400wp,S2-400W\n3,S3\n')
    (package / 'batches' / 'batch_002.csv').write_text('source_id,sku\n4,S4\n')
    (package / 'batches.json').write_text(json.dumps([{'batch': 'batch_001', 'file': 'batches/batch_001.csv', 'size': 3},
                                                      {'batch': 'batch_002', 'file': 'batches/batch_002.csv', 'size': 1}]))
    for name in ('ready_items.csv', 'review_items.csv', 'quarantine_items.csv'):
        with (package / name).open('w', newline='') as stream:
            writer = csv.writer(stream)
            writer.writerow(['source_id'])
            if name == 'ready_items.csv':
                writer.writerows([[i['source']['source_id']] for i in items])
    return plan, package


def test_release_retem_duplicidade_e_aprova_gates(dirs, tmp_path):
    plan, package = dirs
    result = rel.build_release(plan_dir=plan, package_dir=package, output=tmp_path / 'out')
    assert result['counts']['released'] == 2 and result['counts']['held'] == 2
    assert result['release_ready'] is True
    held = [r['source_id'] for r in csv.DictReader((tmp_path / 'out' / 'products' / 'held_items.csv').open())]
    assert held == ['3', '4']
    batch = (tmp_path / 'out' / 'import' / 'batches' / 'batch_001.csv').read_text()
    assert '3,S3' not in batch and '1,S1' in batch
    assert not (tmp_path / 'out' / 'import' / 'batches' / 'batch_002.csv').exists()
    assert result['gates']['import_batches_exclude_held'] is True
    assert result['gates']['import_batches_cover_release_exactly'] is True
    assert result['gates']['import_batches_disjoint'] is True
    index = json.loads((tmp_path / 'out' / 'import' / 'batches.json').read_text())
    assert index == [{'batch': 'batch_001', 'file': 'batches/batch_001.csv', 'size': 2}]
    assert '3,S3' in (package / 'batches' / 'batch_001.csv').read_text()  # original intacto
    manifest = json.loads((tmp_path / 'out' / 'MANIFEST.json').read_text())
    assert 'reports/plan/identity_conflicts.csv' in manifest['files']
    sums = (tmp_path / 'out' / 'SHA256SUMS').read_text()
    assert 'MANIFEST.json' in sums and 'products/release_products.jsonl' in sums


def test_reprodutivel(dirs, tmp_path):
    plan, package = dirs
    rel.build_release(plan_dir=plan, package_dir=package, output=tmp_path / 'a')
    rel.build_release(plan_dir=plan, package_dir=package, output=tmp_path / 'b')
    assert (tmp_path / 'a' / 'SHA256SUMS').read_text() == (tmp_path / 'b' / 'SHA256SUMS').read_text()


def test_gate_reprova_item_publicado(dirs, tmp_path):
    plan, package = dirs
    lines = (plan / 'plan_items.jsonl').read_text().splitlines()
    bad = json.loads(lines[0])
    bad['policy']['status'] = 'active'
    (plan / 'plan_items.jsonl').write_text('\n'.join([json.dumps(bad)] + lines[1:]) + '\n')
    result = rel.build_release(plan_dir=plan, package_dir=package, output=tmp_path / 'out')
    assert result['release_ready'] is False
    assert 'all_draft_no_price_not_featured' in result['blocking_gates']


def test_lote_piloto_conta_na_cobertura_e_sobreposicao_reprova(dirs, tmp_path):
    plan, package = dirs
    (package / 'batches' / 'batch_001.csv').write_text('source_id,sku\n1,S1\n3,S3\n')
    (package / 'batches' / 'staging_batch_01.csv').write_text('source_id,sku\n2:400wp,S2-400W\n')
    ok = rel.build_release(plan_dir=plan, package_dir=package, output=tmp_path / 'ok')
    assert ok['gates']['import_batches_cover_release_exactly'] is True and ok['release_ready'] is True
    (package / 'batches' / 'staging_batch_01.csv').write_text('source_id,sku\n2:400wp,S2-400W\n1,S1\n')
    bad = rel.build_release(plan_dir=plan, package_dir=package, output=tmp_path / 'bad')
    assert 'import_batches_disjoint' in bad['blocking_gates']


def test_nunca_sobrescreve(dirs, tmp_path):
    plan, package = dirs
    rel.build_release(plan_dir=plan, package_dir=package, output=tmp_path / 'out')
    with pytest.raises(FileExistsError):
        rel.build_release(plan_dir=plan, package_dir=package, output=tmp_path / 'out')
