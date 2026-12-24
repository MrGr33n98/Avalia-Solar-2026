import csv
import json

import pytest

from cli_anything.avalia.modules import catalog_seo as seo


@pytest.mark.parametrize('model,power,expected', [
    ('Mega 100', 100, 'Rich Mega 100 | Avalia Solar'),
    ('GAMA 700~720', 700, 'Rich GAMA 700~720 700 Wp | Avalia Solar'),
    ('JT SHh 360-380W', 380, 'Rich JT SHh 360-380W 380 Wp | Avalia Solar'),
    ('X 5500', 550, 'Rich X 5500 550 Wp | Avalia Solar'),
    ('TOPCon SPE 575 ~ SPE 580 ~ SPE 585', 580, 'Rich TOPCon SPE 575 ~ SPE 580 ~ SPE 585 580 Wp'),
    ('M-60 Series 250W-275W', 250, 'Rich M-60 Series 250W-275W 250 Wp | Avalia Solar'),
    ('M-60 Series 250W-275W', 275, 'Rich M-60 Series 250W-275W 275 Wp | Avalia Solar'),
])
def test_titulo_nao_repete_potencia_do_modelo_mas_mantem_a_da_variante(model, power, expected):
    assert seo.build_seo_title('Rich', model, power) == expected


def test_titulo_longo_perde_sufixo_e_nunca_passa_de_70():
    title = seo.build_seo_title('Fabricante Com Nome Bem Comprido', 'Modelo Extenso ABC-123456 Bifacial Dual Glass', 550)
    assert 'Avalia Solar' not in title
    assert len(title) <= 70


def test_titulo_longo_preserva_potencia_da_variante():
    model = 'SPV540-560-PG12-110 (Dual Glass/Transparent Backsheet available)'
    titles = {seo.build_seo_title('SpolarPV', model, p) for p in (540, 545, 550)}
    assert len(titles) == 3
    assert all(t.endswith(' Wp') and len(t) <= 70 and '(' not in t for t in titles)


def test_descricao_tem_frases_inteiras_ate_155():
    text = seo.build_seo_description('Rich Solar', 'Mega 100', 100, '19.8')
    assert len(text) <= 155 and text.endswith('.')
    long_text = seo.build_seo_description('X' * 60, 'Y' * 60, 550, '22.1', 'TOPCon bifacial')
    assert len(long_text) <= 155 and not long_text.endswith(' ')


def test_slug_e_paridade_com_o_frontend():
    assert seo.frontend_slugify('Painel Solar Ação² Módulo 550 Wp') == 'painel-solar-acao-modulo-550-wp'
    assert seo.canonical_path(42, 'Painel Solar Rich Mega 100') == '/products/42-painel-solar-rich-mega-100'


def test_preview_sinaliza_duplicidade_semantica_e_nao_sobrescreve(tmp_path):
    plan = tmp_path / 'plan'
    plan.mkdir()
    items = [
        {'name': 'Painel Solar CNBM JT 360-380W 360 Wp', 'identity': {'reported_entity': 'CNBM', 'model': 'JT 360-380W',
         'sku': 'A-360W'}, 'source': {'source_id': '1:360wp', 'family_source_id': '1'},
         'specifications': {'potencia_wp': '360'}, 'seo_title': 'x' * 65, 'seo_description': 'corta no Av'},
        {'name': 'Painel Solar CNBM JT 360-380W 360 Wp', 'identity': {'reported_entity': 'CNBM', 'model': 'JT 360-380W',
         'sku': 'B-360W'}, 'source': {'source_id': '2:360wp', 'family_source_id': '2'},
         'specifications': {'potencia_wp': '360'}, 'seo_title': 't', 'seo_description': 'ok.'},
        {'name': 'Fora', 'identity': {}, 'source': {'source_id': '9'}, 'specifications': {}},
    ]
    (plan / 'plan_items.jsonl').write_text(''.join(json.dumps(i) + '\n' for i in items))
    ready = tmp_path / 'ready.csv'
    ready.write_text('source_id\n1:360wp\n2:360wp\n')

    summary = seo.build_url_preview(plan_dir=plan, ready_items=ready, output=tmp_path / 'out')
    rows = list(csv.DictReader((tmp_path / 'out' / 'seo_url_preview.csv').open()))
    assert summary['items'] == 2 and summary['semantic_identity_duplicate_groups'] == 1
    assert rows[0]['canonical_path_template'] == '/products/{id}-painel-solar-cnbm-jt-360-380w-360-wp'
    assert 'plan_description_truncated' in rows[0]['flags'] and 'plan_title_over_60' in rows[0]['flags']
    assert 'semantic_path_collision_without_id' in rows[1]['flags']
    assert len(list(csv.DictReader((tmp_path / 'out' / 'semantic_identity_duplicates.csv').open()))) == 2
    with pytest.raises(FileExistsError):
        seo.build_url_preview(plan_dir=plan, ready_items=ready, output=tmp_path / 'out')
