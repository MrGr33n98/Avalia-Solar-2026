import csv
import json

import pytest

from cli_anything.avalia.modules import catalog_recovery as rec


TEXTS = {
    '10': ('text', 'Canadian Solar MaxPower CS6U datasheet 330 W module efficiency 17.0%'),
    '20': ('text', 'Datasheet Classes 400 Wp 405 Wp 410 Wp Module efficiency table'),
    '30': ('text', 'Datasheet Classes 400 Wp 405 Wp 410 Wp temperature coefficients only'),
    '40': ('no_pdf', ''),
    '50': ('text', 'Pmax 300 W rated power and module efficiency'),
}


@pytest.fixture()
def sources(tmp_path):
    plan = tmp_path / 'plan'
    plan.mkdir()
    items = [
        {'source_id': '10:330wp', 'state': 'blocked', 'reasons': ['brand_model_mismatch:Canadian Solar']},
        {'source_id': '40:300wp', 'state': 'blocked', 'reasons': ['power_model_mismatch_review']},
        {'source_id': '99:300wp', 'state': 'eligible', 'reasons': []},
    ]
    (plan / 'plan.json').write_text(json.dumps({'plan': {'items': items}}))
    (plan / 'plan_items.jsonl').write_text(''.join(json.dumps(
        {'source': {'source_id': i['source_id']}, 'identity': {'reported_entity': 'Revenda X', 'model': 'CS6U'},
         'specifications': {'potencia_wp': i['source_id'].split(':')[1][:-2]}}) + '\n' for i in items))
    report = tmp_path / 'report.jsonl'
    report.write_text(''.join(json.dumps(r) + '\n' for r in [
        {'source_id': '20', 'status': 'proven', 'efficiency_status': 'not_proven_per_variant'},
        {'source_id': '30', 'status': 'proven', 'efficiency_status': 'not_proven_per_variant'},
        {'source_id': '31', 'status': 'proven', 'efficiency_status': 'proven_per_variant'},
    ]))
    package = tmp_path / 'package'
    package.mkdir()
    with (package / 'quarantine_items.csv').open('w', newline='') as stream:
        writer = csv.DictWriter(stream, ['source_id', 'sku', 'reported_entity', 'model', 'reasons'])
        writer.writeheader()
        writer.writerow({'source_id': '50', 'sku': 'S50', 'reported_entity': 'E', 'model': 'M',
                         'reasons': 'missing_required:eficiencia_pct; no_brand_decision'})
        writer.writerow({'source_id': '40', 'sku': 'S40', 'reported_entity': 'E', 'model': 'M',
                         'reasons': 'missing_required:potencia_wp; no_brand_decision'})
        writer.writerow({'source_id': '60', 'sku': 'S60', 'reported_entity': 'E', 'model': 'M',
                         'reasons': 'family_power_range; missing_required:potencia_wp; power_source_invalid_range'})
    return {'plan_dir': plan, 'package_dir': package, 'extraction_report': report,
            'reader': lambda sid: TEXTS.get(sid, ('no_pdf', ''))}


def test_classifica_por_evidencia_sem_preencher_valores(sources, tmp_path):
    summary = rec.build_recovery_report(output=tmp_path / 'out', **sources)
    rows = {(r['group'], r['source_id']): r for r in csv.DictReader((tmp_path / 'out' / 'recovery_items.csv').open())}

    assert rows[('identity_conflict', '10:330wp')]['recovery_class'] == 'reattribute_to_detected_manufacturer'
    assert rows[('identity_conflict', '40:300wp')]['recovery_outlook'] == rec.NEEDS_EVIDENCE
    assert rows[('efficiency_gap', '20')]['recovery_class'] == 'efficiency_table_needs_manual_reading'
    assert rows[('efficiency_gap', '30')]['recovery_class'] == 'efficiency_absent_in_datasheet'
    assert ('efficiency_gap', '31') not in rows
    assert rows[('quarantine', '50')]['recovery_class'] == 'missing_fields_cited_in_datasheet'
    assert rows[('quarantine', '40')]['recovery_class'] == 'missing_fields_no_pdf'
    assert rows[('quarantine', '60')]['recovery_class'] == 'source_value_invalid'
    assert summary['groups']['identity_conflict']['items'] == 2
    header = (tmp_path / 'out' / 'recovery_items.csv').read_text().splitlines()[0]
    assert 'eficiencia_pct_value' not in header and 'potencia_wp_value' not in header


def test_grafias_da_mesma_marca_viram_alias():
    verdict = rec.classify_identity('brand_model_mismatch:Qcells', 'Q Cells', '585', 'text', 'Qcells Q.PEAK')
    assert verdict['recovery_class'] == 'same_brand_alias'


def test_nunca_sobrescreve(sources, tmp_path):
    rec.build_recovery_report(output=tmp_path / 'out', **sources)
    with pytest.raises(FileExistsError):
        rec.build_recovery_report(output=tmp_path / 'out', **sources)


def test_falha_de_extracao_aborta_em_vez_de_classificar_no_text(tmp_path, monkeypatch):
    # Timeout do pdftotext sob carga não é evidência de "sem texto": abortar (fail-closed).
    import subprocess as sp
    from cli_anything.avalia.modules import catalog_recovery as rec
    (tmp_path / '1.pdf').write_bytes(b'%PDF-1.4')

    def slow(*args, **kwargs):
        raise sp.TimeoutExpired(cmd='pdftotext', timeout=kwargs.get('timeout'))

    monkeypatch.setattr(rec.subprocess, 'run', slow)
    with pytest.raises(rec.PdfExtractionError, match='1.pdf'):
        rec.pdftotext_reader(tmp_path)('1')


def test_pdf_ilegivel_continua_no_text(tmp_path, monkeypatch):
    import subprocess as sp
    from cli_anything.avalia.modules import catalog_recovery as rec
    (tmp_path / '2.pdf').write_bytes(b'%PDF-1.4')
    monkeypatch.setattr(rec.subprocess, 'run',
                        lambda *a, **k: sp.CompletedProcess(a, 0, stdout=b'  ', stderr=b''))
    assert rec.pdftotext_reader(tmp_path)('2') == ('no_text', '')
