import csv
import json

import pytest
from click.testing import CliRunner

from cli_anything.avalia.avalia_cli import cli
from cli_anything.avalia.modules.catalog_dump import build_dump, validate_dump
from cli_anything.avalia.modules.solar_panel_ingestion import EXPECTED_COLUMNS


def test_dump_integral_deterministico_e_sem_autorizacao(tmp_path):
    dataset = tmp_path / 'source.csv'
    provenance = tmp_path / 'provenance.csv'
    with dataset.open('w', encoding='utf-8', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=EXPECTED_COLUMNS)
        writer.writeheader()
        writer.writerow({'ID': '2', 'Modelo': 'M2', 'Fabricante': 'Marca'})
        writer.writerow({'ID': '1', 'Modelo': 'M1', 'Fabricante': 'Marca'})
    provenance.write_text('id_externo_original,codigo_avalia_solar\n1,AS-PV-A\n2,AS-PV-B\n', encoding='utf-8')
    first = build_dump(dataset, provenance, tmp_path / 'first')
    second = build_dump(dataset, provenance, tmp_path / 'second')
    assert first == second
    assert first['counts'] == {'total': 2, 'eligible': 0, 'review': 2, 'quarantine': 0}
    products = [json.loads(line) for line in (tmp_path / 'first' / 'products.jsonl').read_text().splitlines()]
    assert [p['sku'] for p in products] == ['AS-PV-A', 'AS-PV-B']
    assert not first['import_authorized']
    assert validate_dump(tmp_path / 'first')['counts']['total'] == 2
    result = CliRunner().invoke(cli, ['--json', 'catalog', 'dump', 'validate', str(tmp_path / 'first')])
    assert result.exit_code == 0, result.output
    assert json.loads(result.output)['data']['valid'] is True
    (tmp_path / 'first' / 'products.jsonl').write_text('{}\n', encoding='utf-8')
    with pytest.raises(ValueError, match='checksum'):
        validate_dump(tmp_path / 'first')
    (tmp_path / 'second' / 'brands.jsonl').unlink()
    with pytest.raises(ValueError, match='ausente'):
        validate_dump(tmp_path / 'second')
    provenance.write_text('id_externo_original,codigo_avalia_solar\n1,AS-PV-A\n2,AS-PV-A\n', encoding='utf-8')
    with pytest.raises(ValueError):
        build_dump(dataset, provenance, tmp_path / 'invalid')
