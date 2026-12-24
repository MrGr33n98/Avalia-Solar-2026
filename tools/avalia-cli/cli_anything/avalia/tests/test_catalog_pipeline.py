"""Pipeline V1.1: contrato, reconciliação com a fonte completa, plano imutável e 15 artefatos."""

import csv
import json
from pathlib import Path

import pytest

from cli_anything.avalia.modules import catalog_pipeline as pipeline
from cli_anything.avalia.modules.catalog_contract import (
    canonical_text, decimal_string, load_templates, map_specifications, template_schema_digest,
)
from cli_anything.avalia.modules.solar_panel_ingestion import EXPECTED_COLUMNS

REPO = Path(__file__).resolve().parents[5]
FIXTURES = REPO / 'AB0-1-back' / 'spec' / 'fixtures' / 'files' / 'catalog'
SEED_CONTRACT = FIXTURES / 'solar_panel_seed_contract.json'


def _row(sid, model, maker, power='450', eff='21.5', tech='Monocrystalline, TOPCon, N-type', weight='22.5 kg'):
    row = {c: '' for c in EXPECTED_COLUMNS}
    row.update({'ID': sid, 'Modelo': model, 'Fabricante': maker, 'Potencia_Wp': power, 'Eficiencia_Pct': eff,
                'Tecnologia': tech, 'Spec_Weight': weight, 'Spec_Product Warranty': '12 years'})
    return row


@pytest.fixture
def source(tmp_path):
    rows = [
        _row('3', 'ACME-450M', 'Acme Solar'),
        _row('1', 'ACME-455M', 'Acme Solar', power='455', eff='21.8'),
        _row('2', 'BETA 575-595W', 'Beta Energy', power='565', eff='22'),
        _row('10', 'GAMA 700~720', 'Gama PV', power='710', eff='23.18'),
    ]
    dataset = tmp_path / 'dataset.csv'
    with dataset.open('w', encoding='utf-8', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=EXPECTED_COLUMNS)
        writer.writeheader()
        writer.writerows(rows)
    provenance = tmp_path / 'prov.csv'
    with provenance.open('w', encoding='utf-8', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=['codigo_avalia_solar', 'id_externo_original', 'url_pdf_original',
                                                    'direitos_publicacao', 'status_validacao'])
        writer.writeheader()
        for r in rows:
            writer.writerow({'codigo_avalia_solar': f"AS-PV-X{r['ID']}", 'id_externo_original': r['ID'],
                             'url_pdf_original': '', 'direitos_publicacao': 'pendente', 'status_validacao': 'pendente'})
    full = tmp_path / 'full.csv'
    full.write_text('ID,Potencia,Eficiencia\n3,450 Wp,21.5 %\n1,455 Wp,21.8 %\n2,565 Wp,22 %\n'
                    '10,700 ~ 720 Wp,22.53 ~ 23.18 %\n', encoding='utf-8')
    decisions = tmp_path / 'decisions.json'
    decisions.write_text(json.dumps({
        'scope': 'test', 'category': {'category_id': 78, 'reviewer': 'revisor', 'evidence': 'slug exato'},
        'brands': [{'reported_entity': n, 'brand_id': i, 'reviewer': 'revisor', 'evidence': 'site oficial'}
                   for i, n in enumerate(['Acme Solar', 'Beta Energy', 'Gama PV'], start=1)]}), encoding='utf-8')
    pdfs = tmp_path / 'pdfs'
    pdfs.mkdir()
    (pdfs / '1.pdf').write_bytes(b'%PDF-1.4\n...\n%%EOF\n')
    (pdfs / '99.pdf').write_bytes(b'%PDF-1.4\n%%EOF')
    return {'dataset': dataset, 'provenance': provenance, 'full_source': full, 'decisions': decisions, 'pdfs_dir': pdfs,
            'templates': SEED_CONTRACT, 'seed_contract': SEED_CONTRACT}


def _plan(source, output, **overrides):
    return pipeline.build_plan(output=output, **{**source, **overrides})


def test_decimal_e_json_canonico_sem_float_binario():
    assert [decimal_string(v) for v in (450.0, 22.5, '0.10', -0.29, 1e-05)] == ['450', '22.5', '0.1', '-0.29', '0.00001']
    assert canonical_text({'b': 1, 'a': 'ç', 'c': [False, None]}) == '{"a":"ç","b":1,"c":[false,null]}'


def test_digest_de_templates_igual_ao_do_rails():
    expected = json.loads((FIXTURES / 'template_digest.json').read_text(encoding='utf-8'))
    assert template_schema_digest(load_templates(SEED_CONTRACT)) == expected['seed_contract_digest']


def test_mapper_registra_exclusoes_e_invalidos_sem_descartar():
    templates = {t['key']: t for t in load_templates(SEED_CONTRACT)}
    specs, excluded, invalid = map_specifications(
        {'potencia_wp': 262.5, 'eficiencia_pct': 21.5, 'height_mm': 1722.0, 'bifacial': False,
         'chave_sem_template': 'x'}, templates)
    assert specs == {'bifacial': False, 'eficiencia_pct': '21.5', 'height_mm': '1722'}
    assert excluded == [{'key': 'chave_sem_template', 'reason': 'no_target_template'}]
    assert invalid == [{'key': 'potencia_wp', 'status': 'type_conversion_required'}]


def test_faixa_de_familia_nao_vira_potencia_nominal():
    specs, reasons = pipeline.reconcile_with_full_source(
        {'potencia_wp': 710.0, 'eficiencia_pct': 23.18}, {'Potencia': '700 ~ 720 Wp', 'Eficiencia': '22.53 ~ 23.18 %'})
    assert 'potencia_wp' not in specs and 'eficiencia_pct' not in specs
    assert specs['power_range_wp'] == {'min': '700', 'max': '720'}
    assert specs['efficiency_range_pct'] == {'min': '22.53', 'max': '23.18'}
    assert reasons == ['family_power_range', 'family_efficiency_range']
    assert pipeline.reconcile_with_full_source({'potencia_wp': 450.0}, None)[1] == ['source_unverified_without_full_dataset']
    assert pipeline.reconcile_with_full_source({'potencia_wp': 451.0}, {'Potencia': '450 Wp', 'Eficiencia': ''})[1] \
        == ['power_source_mismatch']


def test_plano_deterministico_com_15_artefatos(source, tmp_path):
    first = _plan(source, tmp_path / 'a')
    second = _plan(source, tmp_path / 'b')
    assert first['plan_sha256'] == second['plan_sha256']
    files = sorted(p.name for p in (tmp_path / 'a').iterdir())
    assert len(files) == 15 and 'manifest.json' in files
    plan = json.loads((tmp_path / 'a' / 'plan.json').read_text(encoding='utf-8'))['plan']
    assert [e['source_id'] for e in plan['items']] == ['1', '2', '3', '10']
    states = {e['source_id']: (e['state'], e['reasons']) for e in plan['items']}
    assert states['1'] == ('eligible', []) and states['3'] == ('eligible', [])
    assert 'power_model_mismatch_review' in states['2'][1]  # 575–595 W vs 565 W bloqueado (W2-03)
    assert 'family_power_range' in states['10'][1]
    assert plan['import_authorized'] is False and first['counts'] == {'total': 4, 'eligible': 2, 'blocked': 2}


def test_artefatos_de_pareto_matriz_e_datasheets(source, tmp_path):
    _plan(source, tmp_path / 'p')
    out = tmp_path / 'p'
    pareto = json.loads((out / 'entity_pareto.json').read_text(encoding='utf-8'))
    assert pareto['total_entities'] == 3 and pareto['entities'][0]['reported_entity'] == 'Acme Solar'
    matrix = {m['key']: m for m in json.loads((out / 'attribute_matrix.json').read_text(encoding='utf-8'))['attributes']}
    assert matrix['potencia_wp']['status'] == 'mapped' and matrix['potencia_wp']['in_production_snapshot'] is False
    assert matrix['power_range_wp']['normalized_rows'] == 1
    inventory = [json.loads(line) for line in (out / 'datasheet_inventory.jsonl').read_text(encoding='utf-8').splitlines()]
    by_id = {r.get('source_id') or r.get('filename'): r for r in inventory}
    assert by_id['1']['status'] == 'rights_pending' and by_id['1']['approved'] is False
    assert by_id['3']['status'] == 'missing' and by_id['99.pdf']['status'] == 'orphan_no_source_id'


def test_sem_decisoes_nada_e_elegivel(source, tmp_path):
    result = _plan(source, tmp_path / 'p', decisions=None)
    assert result['counts']['eligible'] == 0


def test_plano_adulterado_vira_stale(source, tmp_path):
    _plan(source, tmp_path / 'p')
    loaded = pipeline.load_plan(tmp_path / 'p')
    assert set(loaded['payloads']) == {'1', '2', '3', '10'}
    items = tmp_path / 'p' / 'plan_items.jsonl'
    items.write_text(items.read_text(encoding='utf-8').replace('ACME-455M', 'ACME-999M'), encoding='utf-8')
    with pytest.raises(ValueError, match='PLAN_STALE'):
        pipeline.load_plan(tmp_path / 'p')


def test_saida_existente_e_fonte_invalida_falham(source, tmp_path):
    (tmp_path / 'p').mkdir()
    with pytest.raises(FileExistsError):
        _plan(source, tmp_path / 'p')
    source['dataset'].write_text(source['dataset'].read_text(encoding='utf-8') +
                                 source['dataset'].read_text(encoding='utf-8').splitlines()[1] + '\n', encoding='utf-8')
    result = pipeline.validate_source(source['dataset'], source['provenance'])
    assert not result['valid'] and result['errors'][0]['code'] == 'DUPLICATE_SOURCE_ID'


def test_duplicidade_semantica_de_identidade_bloqueia_todos_sem_escolher(source, tmp_path):
    # Mesma marca + modelo + potência com outro source_id (fonte repetida) — o ledger não pegaria por SKU.
    with source['dataset'].open('a', encoding='utf-8', newline='') as stream:
        csv.DictWriter(stream, fieldnames=EXPECTED_COLUMNS).writerow(_row('4', 'ACME-450M', 'Acme Solar'))
    with source['provenance'].open('a', encoding='utf-8', newline='') as stream:
        stream.write('AS-PV-X4,4,,pendente,pendente\n')
    with source['full_source'].open('a', encoding='utf-8') as stream:
        stream.write('4,450 Wp,21.5 %\n')
    result = _plan(source, tmp_path / 'p')
    out = tmp_path / 'p'
    plan = json.loads((out / 'plan.json').read_text(encoding='utf-8'))['plan']
    states = {e['source_id']: (e['state'], e['reasons']) for e in plan['items']}
    for sid in ('3', '4'):
        assert states[sid][0] == 'blocked' and pipeline.SEMANTIC_DUPLICATE in states[sid][1]
    assert states['1'] == ('eligible', [])
    assert result['counts'] == {'total': 5, 'eligible': 1, 'blocked': 4}
    conflicts = [r for r in csv.DictReader((out / 'identity_conflicts.csv').open(encoding='utf-8'))
                 if r['reason'].startswith(pipeline.SEMANTIC_DUPLICATE)]
    assert sorted(r['source_id'] for r in conflicts) == ['3', '4']
    assert conflicts[0]['reason'] == f'{pipeline.SEMANTIC_DUPLICATE}:acme-solar|acme-450m|450 Wp'
    blocked = {r['source_id']: r['reasons'] for r in csv.DictReader((out / 'blocked_items.csv').open(encoding='utf-8'))}
    assert pipeline.SEMANTIC_DUPLICATE in blocked['3'] and pipeline.SEMANTIC_DUPLICATE in blocked['4']
    pareto = {e['reported_entity']: e for e in json.loads((out / 'entity_pareto.json').read_text())['entities']}
    assert pareto['Acme Solar']['eligible_rows'] == 1
    # determinístico
    assert _plan(source, tmp_path / 'q')['plan_sha256'] == result['plan_sha256']


def _snapshot(tmp_path, products, complete='não comprovado'):
    snap = tmp_path / 'snap'
    snap.mkdir()
    (snap / 'products.jsonl').write_text(''.join(json.dumps(p) + '\n' for p in products), encoding='utf-8')
    (snap / 'brands.jsonl').write_text('', encoding='utf-8')
    (snap / 'manifest.json').write_text(json.dumps({'entities': {'products': {'complete': complete,
                                                                              'count': len(products)}}}),
                                        encoding='utf-8')
    return snap


def test_manifesto_registra_todos_os_insumos_sem_caminho_local(source, tmp_path):
    snap = _snapshot(tmp_path, [])
    _plan(source, tmp_path / 'p', snapshot_dir=snap, target_environment='staging')
    manifest = json.loads((tmp_path / 'p' / 'manifest.json').read_text(encoding='utf-8'))
    inputs = manifest['inputs']
    for name in ('dataset', 'provenance', 'full_source', 'templates', 'seed_contract', 'decisions'):
        assert inputs[name]['sha256'] == pipeline.sha256_file(source[name])
        assert inputs[name]['filename'] == source[name].name and str(tmp_path) not in json.dumps(inputs[name])
    assert inputs['variant_evidence'] is None
    assert inputs['snapshot']['files']['products.jsonl'] == pipeline.sha256_file(snap / 'products.jsonl')
    assert inputs['snapshot']['files']['manifest.json'] == pipeline.sha256_file(snap / 'manifest.json')
    assert inputs['pdfs'] == {'files': 2, 'inventory_artifact': 'datasheet_inventory.jsonl'}
    assert inputs['target_environment'] == 'staging' and inputs['normalizer_version'] == pipeline.normalizer_version()
    # reprodutível: mesmos insumos → manifesto idêntico, byte a byte
    _plan(source, tmp_path / 'q', snapshot_dir=snap, target_environment='staging')
    assert (tmp_path / 'p' / 'manifest.json').read_bytes() == (tmp_path / 'q' / 'manifest.json').read_bytes()
    assert pipeline.verify_plan_inputs(tmp_path / 'p', snapshot_dir=snap, target_environment='staging', **source) == []
    source['decisions'].write_text(source['decisions'].read_text(encoding='utf-8') + ' ', encoding='utf-8')
    assert pipeline.verify_plan_inputs(tmp_path / 'p', snapshot_dir=snap, target_environment='staging', **source) == ['decisions']


def test_produto_existente_por_sku_ou_modelo_bloqueia_para_revisao(source, tmp_path):
    snap = _snapshot(tmp_path, [
        {'id': 41, 'name': 'Painel Acme ACME-455M bifacial', 'sku': 'ZZZ-1', 'status': 'active', 'brand_id': None},
        {'id': 42, 'name': 'Outro produto', 'sku': 'as-pv-x3', 'status': 'draft', 'brand_id': None},
        {'id': 43, 'name': 'Inversor GW5000-MS', 'sku': 'GW5000-MS', 'status': 'active', 'brand_id': None},
    ])
    result = _plan(source, tmp_path / 'p', snapshot_dir=snap)
    out = tmp_path / 'p'
    plan = json.loads((out / 'plan.json').read_text(encoding='utf-8'))['plan']
    states = {e['source_id']: (e['state'], e['reasons']) for e in plan['items']}
    assert states['1'][0] == 'blocked' and pipeline.EXISTING_MODEL in states['1'][1]
    assert states['3'][0] == 'blocked' and pipeline.EXISTING_SKU in states['3'][1]
    assert result['counts']['eligible'] == 0
    conflicts = {r['source_id']: r['reason'] for r in csv.DictReader((out / 'identity_conflicts.csv').open())
                 if r['reason'].startswith('existing_product')}
    assert conflicts == {'1': f'{pipeline.EXISTING_MODEL}:41', '3': f'{pipeline.EXISTING_SKU}:42'}
    check = json.loads((out / 'manifest.json').read_text(encoding='utf-8'))['existing_catalog_check']
    assert check == {'status': 'incomplete', 'products_in_snapshot': 3, 'sku_matches': 1, 'model_review_matches': 1}
    quality = json.loads((out / 'quality_report.json').read_text(encoding='utf-8'))
    assert quality['existing_catalog_check'] == check


def test_sem_snapshot_de_produtos_a_verificacao_fica_indisponivel(source, tmp_path):
    _plan(source, tmp_path / 'p')
    check = json.loads((tmp_path / 'p' / 'manifest.json').read_text(encoding='utf-8'))['existing_catalog_check']
    assert check['status'] == 'unavailable' and check['products_in_snapshot'] is None
    snap = _snapshot(tmp_path, [], complete=True)
    _plan(source, tmp_path / 'q', snapshot_dir=snap)
    assert json.loads((tmp_path / 'q' / 'manifest.json').read_text())['existing_catalog_check']['status'] == 'complete'
