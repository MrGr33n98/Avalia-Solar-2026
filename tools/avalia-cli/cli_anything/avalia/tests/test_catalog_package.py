"""Pacote de ingestão: classificação, inventário de marcas, lotes e checksums (R0)."""

import csv
import json

import pytest

from cli_anything.avalia.modules import catalog_package
from cli_anything.avalia.tests.test_catalog_pipeline import _plan, source  # noqa: F401  (fixture)


def _csv(path):
    with path.open(encoding='utf-8') as stream:
        return list(csv.DictReader(stream))


def test_disposition_separa_apto_revisao_e_quarentena():
    d = catalog_package.disposition
    assert d({'state': 'eligible', 'reasons': []}) == 'eligible'
    assert d({'state': 'blocked', 'reasons': ['no_brand_decision', 'no_category_decision']}) == 'ready_pending_decision'
    assert d({'state': 'blocked', 'reasons': ['family_power_range', 'no_brand_decision']}) == 'review'
    assert d({'state': 'blocked', 'reasons': ['invalid_spec:peso_kg:x', 'family_power_range']}) == 'quarantine'
    assert d({'state': 'blocked', 'reasons': ['family_power_range', 'missing_required:potencia_wp']}) == 'review'
    assert d({'state': 'blocked', 'reasons': ['missing_required:potencia_wp']}) == 'quarantine'
    assert catalog_package.proposed_slug('Jinko Solar (Ação) ') == 'jinko-solar-acao'


def test_pacote_sem_decisoes_gera_lote_de_homologacao_e_checksums(source, tmp_path):  # noqa: F811
    plan_dir = tmp_path / 'plan'
    _plan(source, plan_dir, decisions=None)
    summary = catalog_package.build_package(plan_dir, tmp_path / 'pkg', category_id=78, category_evidence='slug exato')
    pkg = tmp_path / 'pkg'
    assert summary['import_authorized'] is False
    assert summary['counts'] == {'eligible': 0, 'ready_pending_decision': 2, 'review': 2, 'quarantine': 0,
                                 'family_preserved': 0}
    assert [r['source_id'] for r in _csv(pkg / 'ready_items.csv')] == ['1', '3']
    staging = _csv(pkg / 'batches' / 'staging_batch_01.csv')
    assert [r['source_id'] for r in staging] == ['1', '3'] and summary['staging_batch_01']['entities'] == ['Acme Solar']
    brands = {r['reported_entity']: r for r in _csv(pkg / 'brand_inventory.csv')}
    assert brands['Acme Solar']['ready'] == '2' and brands['Acme Solar']['decision_status'] == 'pending_human_review'
    template = json.loads((pkg / 'decisions_staging_batch_01.TEMPLATE.json').read_text(encoding='utf-8'))
    assert template['category']['category_id'] == 78 and template['brands'][0]['brand_id'] is None
    sums = (pkg / 'SHA256SUMS').read_text(encoding='utf-8').splitlines()
    assert any(line.endswith('../plan/plan.json') for line in sums) and any('./ready_items.csv' in l for l in sums)
    with pytest.raises(FileExistsError):
        catalog_package.build_package(plan_dir, pkg)


def test_pacote_recusa_plano_adulterado(source, tmp_path):  # noqa: F811
    plan_dir = tmp_path / 'plan'
    _plan(source, plan_dir, decisions=None)
    (plan_dir / 'plan_items.jsonl').write_text('{}\n', encoding='utf-8')
    with pytest.raises(ValueError, match='PLAN_STALE'):
        catalog_package.build_package(plan_dir, tmp_path / 'pkg')
