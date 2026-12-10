import pytest

from cli_anything.avalia.modules.catalog_datasheets import inspect_datasheet


def test_pdf_exige_revisao_e_nao_informa_integridade_completa(tmp_path):
    (tmp_path / '1.pdf').write_bytes(b'%PDF-1.4\nexample\n%%EOF\n')
    result = inspect_datasheet(tmp_path, '1')
    assert result['status'] == 'rights_pending'
    assert result['integrity'] == 'markers_only'
    assert result['technical_match'] == 'unverified'
    assert result['approved'] is False


def test_pdf_ausente_invalido_e_path_traversal(tmp_path):
    assert inspect_datasheet(tmp_path, '1')['status'] == 'missing'
    (tmp_path / '2.pdf').write_bytes(b'not a pdf')
    assert inspect_datasheet(tmp_path, '2')['status'] == 'rejected'
    with pytest.raises(ValueError):
        inspect_datasheet(tmp_path, '../2')
