"""Catalog Snapshot Engine (ADR-0014): paginação verificável, completude e consistência."""

import hashlib
import json

import pytest

from cli_anything.avalia.modules import catalog_snapshot as snap


class FakeSource:
    """Fonte em memória com o mesmo contrato do PostgresSource."""

    def __init__(self, tables, environment='local'):
        self.tables = {name: sorted(rows, key=lambda r: snap.ENTITIES[name].key_of(r)) for name, rows in tables.items()}
        self.environment = environment
        self.on_page = None  # gancho para simular escrita concorrente
        self.served_duplicate = None

    def context(self):
        return {'environment': self.environment, 'database': 'avalia_teste', 'server_version': '14.23',
                'reference_time': '2026-12-11T12:00:00.000000+00:00', 'read_only': True}

    def exists(self, entity):
        return entity in self.tables

    def stats(self, entity):
        spec = snap.ENTITIES[entity]
        keys = [spec.key_text(r) for r in self.tables[entity]]
        return {'count': len(keys), 'keys_sha256': hashlib.sha256(','.join(keys).encode()).hexdigest()}

    def page(self, entity, after, limit):
        spec = snap.ENTITIES[entity]
        rows = [r for r in self.tables[entity] if after is None or spec.key_of(r) > tuple(after)][:limit]
        if self.on_page:
            self.on_page(entity, after)
        if self.served_duplicate == entity and after is not None and rows:
            rows = [self.tables[entity][0], *rows]  # registro já servido reaparece (uma vez)
            self.served_duplicate = None
        return [{c: r.get(c) for c in spec.columns} for r in rows]


def _tables(n_products=7):
    return {
        'brands': [{'id': i, 'name': f'Marca {i}', 'slug': f'marca-{i}', 'aliases': [], 'status': 'active'}
                   for i in (1, 2)],
        'categories': [{'id': 78, 'name': 'Painéis Solares', 'seo_url': 'paineis-solares', 'parent_id': 70,
                        'kind': 'sub', 'status': 'active'}],
        'products': [{'id': i, 'name': f'Painel {i}', 'sku': f'SKU-{i}', 'status': 'draft', 'brand_id': 1,
                      'company_id': None, 'featured': False, 'price_mode': 'hidden',
                      'created_at': '2026-12-01T00:00:00Z', 'updated_at': '2026-12-01T00:00:00Z'}
                     for i in range(1, n_products + 1)],
        'categories_products': [{'category_id': 78, 'product_id': i} for i in range(1, n_products + 1)],
        'spec_templates': [{'id': 1, 'product_type': 'solar.painel', 'key': 'potencia_wp', 'label': 'Potência',
                            'value_type': 'integer', 'unit': 'Wp', 'enum_values': None, 'filterable': True,
                            'sortable': True, 'comparable': True, 'seo_weight': 0, 'required': True}],
        'product_specifications': [{'id': i, 'product_id': i, 'spec_template_id': 1, 'value_string': None,
                                    'value_number': '450', 'value_boolean': None, 'value_json': None,
                                    'value_unit': 'Wp'} for i in range(1, n_products + 1)],
        'catalog_source_identities': [{'id': 1, 'source_system': 'catalog_dataset', 'source_id': '10#2',
                                       'product_id': 1, 'created_by_run_id': None}],
    }


def test_exporta_todas_as_entidades_paginando_e_comprova_completude(tmp_path):
    source = FakeSource(_tables())
    result = snap.export_snapshot(source, tmp_path / 's', page_size=3)
    manifest = json.loads((tmp_path / 's' / 'manifest.json').read_text(encoding='utf-8'))
    assert manifest['schema_version'] == snap.SCHEMA_VERSION and result['complete'] is True
    assert manifest['complete'] is True and manifest['environment'] == 'local'
    assert manifest['reference_time'] == '2026-12-11T12:00:00.000000+00:00' and manifest['read_only'] is True
    products = manifest['entities']['products']
    assert products['status'] == 'captured' and products['complete'] is True
    assert products['count'] == products['source_count'] == 7 and products['pages'] == 3  # + 1 consulta vazia
    assert products['sha256'] == hashlib.sha256((tmp_path / 's' / 'products.jsonl').read_bytes()).hexdigest()
    assert products['exported_keys_sha256'] == products['source_keys_sha256']
    assert set(manifest['entities']) == set(snap.ENTITIES)
    lines = (tmp_path / 's' / 'products.jsonl').read_text(encoding='utf-8').splitlines()
    assert [json.loads(line)['id'] for line in lines] == list(range(1, 8))


def test_reexportar_o_mesmo_estado_gera_arquivos_identicos(tmp_path):
    snap.export_snapshot(FakeSource(_tables()), tmp_path / 'a', page_size=3)
    snap.export_snapshot(FakeSource(_tables()), tmp_path / 'b', page_size=5)
    for name in snap.ENTITIES:
        assert (tmp_path / 'a' / f'{name}.jsonl').read_bytes() == (tmp_path / 'b' / f'{name}.jsonl').read_bytes()


def test_escrita_concorrente_durante_a_paginacao_marca_inconsistente(tmp_path):
    source = FakeSource(_tables())

    def insert(entity, after):
        if entity == 'products' and after == [3]:
            source.tables['products'].append({**source.tables['products'][0], 'id': 99, 'sku': 'SKU-99'})

    source.on_page = insert
    result = snap.export_snapshot(source, tmp_path / 's', page_size=3)
    products = json.loads((tmp_path / 's' / 'manifest.json').read_text())['entities']['products']
    assert products['consistent'] is False and products['complete'] is False
    assert result['complete'] is False and 'products' in result['incomplete_entities']


def test_registro_duplicado_entre_paginas_e_detectado(tmp_path):
    source = FakeSource(_tables())
    source.served_duplicate = 'products'
    snap.export_snapshot(source, tmp_path / 's', page_size=3)
    products = json.loads((tmp_path / 's' / 'manifest.json').read_text())['entities']['products']
    assert products['duplicates'] == ['1'] and products['complete'] is False


def test_registro_ausente_e_detectado(tmp_path):
    source = FakeSource(_tables())
    original = source.page

    def skipping(entity, after, limit):
        rows = original(entity, after, limit)
        return [r for r in rows if not (entity == 'products' and r['id'] == 5)]

    source.page = skipping
    snap.export_snapshot(source, tmp_path / 's', page_size=3)
    products = json.loads((tmp_path / 's' / 'manifest.json').read_text())['entities']['products']
    assert products['complete'] is False and products['count'] == 6 and products['source_count'] == 7
    assert products['exported_keys_sha256'] != products['source_keys_sha256']


def test_nao_exporta_colunas_fora_da_lista_e_nao_sobrescreve(tmp_path):
    tables = _tables()
    tables['products'][0]['price'] = '999.00'
    tables['products'][0]['description'] = 'texto livre'
    snap.export_snapshot(FakeSource(tables), tmp_path / 's', page_size=10)
    first = json.loads((tmp_path / 's' / 'products.jsonl').read_text(encoding='utf-8').splitlines()[0])
    assert 'price' not in first and 'description' not in first
    manifest = json.loads((tmp_path / 's' / 'manifest.json').read_text())
    assert 'price' in manifest['excluded_columns']['products']
    with pytest.raises(FileExistsError):
        snap.export_snapshot(FakeSource(_tables()), tmp_path / 's', page_size=10)


def test_verify_detecta_arquivo_adulterado(tmp_path):
    snap.export_snapshot(FakeSource(_tables()), tmp_path / 's', page_size=4)
    assert snap.verify_snapshot(tmp_path / 's') == {'valid': True, 'complete': True, 'errors': []}
    path = tmp_path / 's' / 'brands.jsonl'
    path.write_text(path.read_text(encoding='utf-8').replace('Marca 1', 'Marca X'), encoding='utf-8')
    report = snap.verify_snapshot(tmp_path / 's')
    assert report['valid'] is False and report['errors'] == ['brands: sha256 divergente']


def test_page_size_fora_do_intervalo_falha():
    with pytest.raises(ValueError):
        snap.export_snapshot(FakeSource(_tables()), None, page_size=0)


def test_manifesto_e_lido_pelo_pipeline_como_completo(tmp_path):
    from cli_anything.avalia.modules import catalog_pipeline
    from cli_anything.avalia.modules.catalog_reconciliation import load_snapshot

    snap.export_snapshot(FakeSource(_tables()), tmp_path / 's', page_size=3)
    status, products = catalog_pipeline.existing_catalog_status(tmp_path / 's')
    assert status == 'complete' and len(products) == 7
    assert len(load_snapshot(tmp_path / 's')['products']) == 7


def test_cli_exporta_com_runner_e_exige_confirmacao_em_producao(tmp_path, monkeypatch):
    from click.testing import CliRunner

    from cli_anything.avalia.avalia_cli import cli
    from cli_anything.avalia.utils import avalia_backend

    tables = _tables()
    fake = FakeSource(tables)

    def runner(env, sql):
        assert 'READ ONLY' in sql  # toda consulta em transação somente leitura
        if 'current_database()' in sql:
            return fake.context()
        if 'to_regclass' in sql:
            return {'exists': True}
        name = next(n for n in sorted(snap.ENTITIES, key=len, reverse=True) if f'FROM {snap.ENTITIES[n].table}' in sql)
        if 'string_agg' in sql:
            return fake.stats(name)
        after = None
        if ' WHERE (' in sql:
            after = [int(v) for v in sql.split(') > (')[1].split(')')[0].split(', ')]
        return fake.page(name, after, int(sql.rsplit('LIMIT ', 1)[1].split(')')[0]))

    original = avalia_backend.AvaliaBackend.__init__

    def init(self, env='local', runner_arg=None):
        original(self, env=env, runner=runner)

    monkeypatch.setattr(avalia_backend.AvaliaBackend, '__init__', init)
    result = CliRunner().invoke(cli, ['--json', 'products', 'solar-panels', 'snapshot-export',
                                      '--output', str(tmp_path / 's'), '--page-size', '4'])
    assert result.exit_code == 0, result.output
    assert json.loads(result.output)['data']['complete'] is True
    result = CliRunner().invoke(cli, ['--json', 'products', 'solar-panels', 'snapshot-verify', '--dir', str(tmp_path / 's')])
    assert result.exit_code == 0 and json.loads(result.output)['data']['valid'] is True
    result = CliRunner().invoke(cli, ['--json', '--env', 'prod', 'products', 'solar-panels', 'snapshot-export',
                                      '--output', str(tmp_path / 'p')])
    assert result.exit_code == 2 and '--confirm-prod-read-only' in json.loads(result.output)['data']['message']
    assert not (tmp_path / 'p').exists()


def test_tabela_ausente_na_origem_vira_entidade_absent(tmp_path):
    tables = _tables()
    del tables['catalog_source_identities']
    result = snap.export_snapshot(FakeSource(tables), tmp_path / 's', page_size=3)
    manifest = json.loads((tmp_path / 's' / 'manifest.json').read_text())
    assert manifest['absent_entities'] == ['catalog_source_identities'] and result['complete'] is True
    assert manifest['entities']['catalog_source_identities']['status'] == 'absent'
    assert snap.verify_snapshot(tmp_path / 's')['valid'] is True


def test_falha_no_meio_deixa_so_diretorio_parcial(tmp_path):
    source = FakeSource(_tables())

    def broken(entity, after, limit):
        raise RuntimeError('conexão perdida')

    source.page = broken
    with pytest.raises(RuntimeError):
        snap.export_snapshot(source, tmp_path / 's', page_size=3)
    assert not (tmp_path / 's').exists() and (tmp_path / 's.partial').is_dir()
    with pytest.raises(FileExistsError):
        snap.export_snapshot(FakeSource(_tables()), tmp_path / 's', page_size=3)
