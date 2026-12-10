import csv
import json
from pathlib import Path

import pytest

from cli_anything.avalia.modules import catalog_brand_curation as curation


def _csv(path: Path, rows: list[dict]) -> Path:
    with path.open('w', encoding='utf-8', newline='') as stream:
        writer = csv.DictWriter(stream, list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    return path


@pytest.fixture()
def sources(tmp_path):
    package = tmp_path / 'package'
    package.mkdir()
    inventory = [
        {'rank': 1, 'reported_entity': 'Nova Solar', 'pareto_class': 'A', 'ready': 3, 'review': 0, 'quarantine': 0},
        {'rank': 2, 'reported_entity': 'Antiga Energy', 'pareto_class': 'A', 'ready': 2, 'review': 0, 'quarantine': 0},
        {'rank': 3, 'reported_entity': 'Antiga', 'pareto_class': 'B', 'ready': 1, 'review': 0, 'quarantine': 0},
        {'rank': 4, 'reported_entity': 'WEG', 'pareto_class': 'B', 'ready': 1, 'review': 0, 'quarantine': 0},
        {'rank': 5, 'reported_entity': 'Fabrica Co., Ltd.', 'pareto_class': 'C', 'ready': 1, 'review': 0, 'quarantine': 0},
        {'rank': 6, 'reported_entity': 'Gemea PV', 'pareto_class': 'C', 'ready': 1, 'review': 0, 'quarantine': 0},
        {'rank': 7, 'reported_entity': 'Gemea Power', 'pareto_class': 'C', 'ready': 1, 'review': 0, 'quarantine': 0},
        {'rank': 8, 'reported_entity': 'Sem Aptos', 'pareto_class': 'C', 'ready': 0, 'review': 2, 'quarantine': 0},
    ]
    _csv(package / 'brand_inventory.csv', inventory)
    ready = [{'source_id': f'{e["rank"]}0{i}' + (':400wp' if i == 0 else ''),
              'sku': f'S{e["rank"]}{i}' + ('-400W' if i == 0 else ''),
              'reported_entity': e['reported_entity'], 'model': f'M{i}'}
             for e in inventory for i in range(int(e['ready']))]
    _csv(package / 'ready_items.csv', ready)
    families = [r | {'sku': curation.family_sku(r)} for r in ready]
    prior = _csv(tmp_path / 'prior.csv', [{'reported_entity': 'Antiga', 'proposed_slug': 'antiga'}])
    brands = tmp_path / 'brands.jsonl'
    brands.write_text(json.dumps({'id': 1, 'name': 'WEG', 'slug': 'weg', 'status': 'active'}) + '\n')
    prov = _csv(tmp_path / 'prov.csv', [{'codigo_avalia_solar': r['sku'],
                                         'url_pdf_original': 'https://www.novasolar.example/ds.pdf'
                                         if r['reported_entity'] == 'Nova Solar' else 'https://cdn.enfsolar.com/x.pdf'}
                                        for r in families])
    listing = tmp_path / 'listing.json'
    listing.write_text(json.dumps({'manufacturers': [{'name': 'Nova', 'page_url': 'https://dist.example/nova'}]}))
    return {'package_dir': package, 'previous_curation': prior, 'existing_brands': brands, 'provenance': prov,
            'distributor_manufacturers': listing}


def test_onda_reconcilia_e_so_libera_entidades_limpas(sources, tmp_path):
    summary = curation.build_wave(output=tmp_path / 'out', **sources)
    rows = {r['reported_entity']: r for r in csv.DictReader((tmp_path / 'out' / 'brand_curation.csv').open())}

    assert set(rows) == {'Nova Solar', 'Antiga Energy', 'WEG', 'Fabrica Co., Ltd.', 'Gemea PV', 'Gemea Power'}
    assert 'matches_prior_curation' in rows['Antiga Energy']['dedup_flags']
    assert 'matches_existing_brand' in rows['WEG']['dedup_flags']
    assert rows['WEG']['existing_brand_matches'] == '1:WEG:active'
    assert 'legal_suffix_in_name' in rows['Fabrica Co., Ltd.']['dedup_flags']
    assert 'possible_duplicate_entity' in rows['Gemea PV']['dedup_flags']
    payload = json.loads((tmp_path / 'out' / 'wave_5_brand_create.json').read_text())
    assert payload == [{'name': 'Nova Solar', 'slug': 'nova-solar', 'status': 'active'}]
    assert summary['in_payload'] == 1 and summary['held_for_review'] == 5
    assert summary['variant_products'] == 6


def test_nao_inventa_pais_nem_site(sources, tmp_path):
    curation.build_wave(output=tmp_path / 'out', **sources)
    rows = {r['reported_entity']: r for r in csv.DictReader((tmp_path / 'out' / 'brand_curation.csv').open())}
    assert all(r['country'] == '' and r['country_evidence'] == 'not_in_source' for r in rows.values())
    assert all(r['official_site'] == '' for r in rows.values())
    assert rows['Nova Solar']['official_site_evidence'] == 'candidate_pdf_host:www.novasolar.example'
    assert rows['Nova Solar']['pdf_source_domains'] == 'www.novasolar.example(3)'
    assert rows['WEG']['official_site_evidence'] == 'not_in_source'
    assert rows['Nova Solar']['distributor_listing_match'] == 'Nova <https://dist.example/nova>'


def test_nunca_sobrescreve_e_e_deterministica(sources, tmp_path):
    first = curation.build_wave(output=tmp_path / 'a', **sources)
    second = curation.build_wave(output=tmp_path / 'b', **sources)
    assert first['payload_sha256'] == second['payload_sha256']
    assert (tmp_path / 'a' / 'brand_curation.csv').read_bytes() == (tmp_path / 'b' / 'brand_curation.csv').read_bytes()
    with pytest.raises(FileExistsError):
        curation.build_wave(output=tmp_path / 'a', **sources)
