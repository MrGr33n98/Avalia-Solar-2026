"""Paridade entre o validador Python e ProductSpecification (Rails) via fixture compartilhada."""

import json
from pathlib import Path

import pytest

from cli_anything.avalia.modules.catalog_spec_validation import validate_value

FIXTURES = Path(__file__).resolve().parents[5] / 'AB0-1-back' / 'spec' / 'fixtures' / 'files' / 'catalog'
CASES = json.loads((FIXTURES / 'spec_value_cases.json').read_text(encoding='utf-8'))['cases']


@pytest.mark.parametrize('case', CASES, ids=[case['name'] for case in CASES])
def test_python_aceita_exatamente_o_que_rails_aceita(case):
    result = validate_value(case['value'], case['template'])
    assert (result['status'] == 'compatible') is case['accepted']
    assert result['original'] == case['value']


def test_contrato_de_seeds_tem_chaves_unicas_por_fonte():
    contract = json.loads((FIXTURES / 'solar_panel_seed_contract.json').read_text(encoding='utf-8'))
    for source in ('enterprise_seed', 'structured_seed'):
        keys = [item['key'] for item in contract[source]]
        assert len(keys) == len(set(keys))
