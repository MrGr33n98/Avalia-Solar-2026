import pytest

from cli_anything.avalia.modules.catalog_spec_validation import validate_value


@pytest.mark.parametrize(('value', 'kind', 'expected'), [
    (450, 'integer', 'compatible'), (450.5, 'integer', 'type_conversion_required'),
    ('23.18', 'decimal', 'compatible'), ('1.1234567', 'decimal', 'invalid_value'),
    (False, 'boolean', 'compatible'), (0, 'boolean', 'invalid_value'),
    (None, 'decimal', 'compatible'), ({'min': '400', 'max': '500'}, 'range', 'compatible'),
    ({'min': 500, 'max': 400}, 'range', 'invalid_value'),
    ('topcon', 'enum', 'compatible'), ('unknown', 'enum', 'invalid_value'),
    (['topcon', 'hjt'], 'multienum', 'compatible'), (['topcon', 'topcon'], 'multienum', 'invalid_value'),
    ('módulo', 'string', 'compatible'), ({'a': False}, 'json', 'compatible'),
])
def test_valores_tipados_sem_perda(value, kind, expected):
    result = validate_value(value, {'value_type': kind, 'enum_values': ['topcon', 'hjt']})
    assert result['status'] == expected
    assert result['original'] == value


def test_unidade_incompativel_exige_revisao():
    assert validate_value('450', {'value_type': 'decimal', 'unit': 'Wp'}, source_unit='kW')['status'] == 'unit_conversion_required'


def test_enum_sem_valores_observados_exige_revisao():
    assert validate_value('topcon', {'value_type': 'enum'})['status'] == 'requires_review'


def test_valor_nulo_obrigatorio_invalido():
    assert validate_value(None, {'value_type': 'integer', 'required': True})['status'] == 'invalid_value'
