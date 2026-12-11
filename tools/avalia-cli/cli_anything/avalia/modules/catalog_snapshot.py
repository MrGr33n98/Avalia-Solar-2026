"""Catalog Snapshot Engine (ADR-0014): exportação integral e verificável do catálogo do ambiente-alvo.

Cada entidade é lida por paginação por chave (keyset), em transações READ ONLY. Antes e depois da
paginação a origem informa a contagem e o sha256 da lista ordenada de chaves. O snapshot só é
``complete`` quando, para todas as entidades:

- a origem não mudou durante a leitura (consistência);
- as chaves exportadas são exatamente as da origem (sem ausentes, sem duplicadas, em ordem estrita);
- a contagem exportada é igual à contagem na origem.

Só colunas listadas são lidas: nada de preço, estoque, descrição livre, e-mail, telefone ou segredo.
O formato (``<entidade>.jsonl`` + ``manifest.json``) é o mesmo que o pipeline já consome.
"""

from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Optional, Protocol

SCHEMA_VERSION = 'catalog-snapshot/1.0'
MAX_PAGE_SIZE = 1000


@dataclass(frozen=True)
class Entity:
    table: str
    key: tuple[str, ...]
    columns: tuple[str, ...]
    excluded: tuple[str, ...] = field(default=())

    def key_of(self, row: dict[str, Any]) -> tuple:
        return tuple(row[k] for k in self.key)

    def key_text(self, row: dict[str, Any]) -> str:
        return ':'.join(str(row[k]) for k in self.key)


ENTITIES: dict[str, Entity] = {
    'brands': Entity('brands', ('id',), ('id', 'name', 'slug', 'aliases', 'status'),
                     ('featured', 'featured_position', 'partner_tier', 'created_at', 'updated_at')),
    'categories': Entity('categories', ('id',), ('id', 'name', 'seo_url', 'parent_id', 'kind', 'status'),
                         ('description', 'short_description', 'seo_title', 'seo_description', 'seo_keywords',
                          'permissions_config', 'published_by_id', 'companies_count', 'products_count',
                          'average_rating', 'average_price', 'views_count')),
    'products': Entity('products', ('id',),
                       ('id', 'name', 'sku', 'status', 'brand_id', 'company_id', 'featured', 'price_mode',
                        'created_at', 'updated_at'),
                       ('price', 'stock', 'description', 'short_description', 'seo_title', 'seo_description',
                        'meta_description', 'image_url')),
    'categories_products': Entity('categories_products', ('product_id', 'category_id'),
                                  ('product_id', 'category_id')),
    'spec_templates': Entity('spec_templates', ('id',),
                             ('id', 'product_type', 'key', 'label', 'value_type', 'unit', 'enum_values',
                              'filterable', 'sortable', 'comparable', 'seo_weight', 'required')),
    'product_specifications': Entity('product_specifications', ('id',),
                                     ('id', 'product_id', 'spec_template_id', 'value_string', 'value_number',
                                      'value_boolean', 'value_json', 'value_unit')),
    'catalog_source_identities': Entity('catalog_source_identities', ('id',),
                                        ('id', 'source_system', 'source_id', 'product_id', 'created_by_run_id')),
}


class Source(Protocol):
    def context(self) -> dict[str, Any]: ...
    def exists(self, entity: str) -> bool: ...
    def stats(self, entity: str) -> dict[str, Any]: ...
    def page(self, entity: str, after: Optional[list], limit: int) -> list[dict[str, Any]]: ...


def _canonical(row: dict[str, Any]) -> str:
    return json.dumps(row, ensure_ascii=False, sort_keys=True, separators=(',', ':'))


def _sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _absent_entity(name: str, directory: Path) -> dict[str, Any]:
    # Tabela inexistente na origem (ex.: ledger ainda não migrado): zero registros, comprovado pelo catálogo.
    path = directory / f'{name}.jsonl'
    path.write_text('', encoding='utf-8')
    empty = hashlib.sha256(b'').hexdigest()
    return {'status': 'absent', 'file': path.name, 'sha256': _sha256_file(path), 'count': 0,
            'fields': list(ENTITIES[name].columns), 'key': list(ENTITIES[name].key), 'pages': 0, 'page_size': None,
            'source_count': 0, 'source_keys_sha256': empty, 'exported_keys_sha256': empty, 'consistent': True,
            'duplicates': [], 'out_of_order': False, 'complete': True}


def _export_entity(source: Source, name: str, directory: Path, page_size: int) -> dict[str, Any]:
    spec = ENTITIES[name]
    if not source.exists(name):
        return _absent_entity(name, directory)
    before = source.stats(name)
    keys: list[str] = []
    seen: set[str] = set()
    duplicates: list[str] = []
    out_of_order = False
    pages = 0
    last: Optional[tuple] = None
    path = directory / f'{name}.jsonl'
    with path.open('w', encoding='utf-8', newline='\n') as stream:
        after: Optional[list] = None
        while True:
            rows = source.page(name, after, page_size)
            if not rows:
                break
            pages += 1
            for row in rows:
                key = spec.key_of(row)
                text = spec.key_text(row)
                if text in seen:
                    duplicates.append(text)
                    continue
                if last is not None and key <= last:
                    out_of_order = True
                seen.add(text)
                keys.append(text)
                last = key
                stream.write(_canonical({c: row.get(c) for c in spec.columns}) + '\n')
            # Só uma página vazia encerra: uma página curta não prova o fim (ex.: registro removido no meio).
            after = list(spec.key_of(rows[-1]))
    after_stats = source.stats(name)
    exported_sha = hashlib.sha256(','.join(keys).encode('utf-8')).hexdigest()
    consistent = before == after_stats
    complete = (consistent and not duplicates and not out_of_order and len(keys) == before['count']
                and exported_sha == before['keys_sha256'])
    return {
        'status': 'captured', 'file': path.name, 'sha256': _sha256_file(path), 'count': len(keys),
        'fields': list(spec.columns), 'key': list(spec.key), 'pages': pages, 'page_size': page_size,
        'source_count': before['count'], 'source_keys_sha256': before['keys_sha256'],
        'exported_keys_sha256': exported_sha, 'consistent': consistent, 'duplicates': duplicates[:100],
        'out_of_order': out_of_order, 'complete': complete,
    }


def export_snapshot(source: Source, output: Optional[Path], *, page_size: int = 500,
                    entities: Optional[list[str]] = None) -> dict[str, Any]:
    """Exporta as entidades para um diretório novo e grava o manifesto versionado."""
    if not 1 <= page_size <= MAX_PAGE_SIZE:
        raise ValueError(f'page_size deve estar entre 1 e {MAX_PAGE_SIZE}')
    names = entities or list(ENTITIES)
    unknown = sorted(set(names) - set(ENTITIES))
    if unknown:
        raise ValueError(f'Entidades desconhecidas: {unknown}')
    if output is None or output.exists():
        raise FileExistsError(f'Diretório de saída já existe ou não informado: {output}')
    partial = output.with_name(output.name + '.partial')
    if partial.exists():
        raise FileExistsError(f'Export parcial anterior encontrado; revise e remova: {partial}')
    context = source.context()
    partial.mkdir(mode=0o700, parents=True)
    results = {name: _export_entity(source, name, partial, page_size) for name in names}
    incomplete = sorted(name for name, info in results.items() if not info['complete'])
    manifest = {
        'schema_version': SCHEMA_VERSION,
        'environment': context['environment'], 'database': context.get('database'),
        'server_version': context.get('server_version'), 'reference_time': context['reference_time'],
        'captured_at': context['reference_time'], 'read_only': context.get('read_only') is True,
        'page_size': page_size, 'complete': not incomplete, 'incomplete_entities': incomplete,
        'excluded_columns': {name: list(ENTITIES[name].excluded) for name in names},
        'absent_entities': sorted(name for name, info in results.items() if info['status'] == 'absent'),
        'entities': results,
    }
    (partial / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2, sort_keys=True) + '\n',
                                           encoding='utf-8')
    partial.rename(output)  # só um export que chegou ao fim ganha o nome final
    return {'output': str(output), 'complete': manifest['complete'], 'incomplete_entities': incomplete,
            'counts': {name: info['count'] for name, info in results.items()},
            'manifest_sha256': _sha256_file(output / 'manifest.json')}


def verify_snapshot(directory: Path) -> dict[str, Any]:
    """Revalida arquivos (sha256, contagem, chaves) contra o manifesto; não acessa a origem."""
    manifest = json.loads((directory / 'manifest.json').read_text(encoding='utf-8'))
    errors: list[str] = []
    if manifest.get('schema_version') != SCHEMA_VERSION:
        errors.append(f'schema_version incompatível: {manifest.get("schema_version")}')
    for name, info in sorted(manifest.get('entities', {}).items()):
        path = directory / info['file']
        if not path.is_file():
            errors.append(f'{name}: arquivo ausente')
            continue
        if _sha256_file(path) != info['sha256']:
            errors.append(f'{name}: sha256 divergente')
            continue
        rows = [json.loads(line) for line in path.read_text(encoding='utf-8').splitlines() if line.strip()]
        spec = ENTITIES[name]
        keys = ','.join(spec.key_text(r) for r in rows)
        if len(rows) != info['count'] or hashlib.sha256(keys.encode('utf-8')).hexdigest() != info['exported_keys_sha256']:
            errors.append(f'{name}: contagem ou chaves divergentes')
    return {'valid': not errors, 'complete': not errors and manifest.get('complete') is True, 'errors': errors}


class PostgresSource:
    """Lê via ``AvaliaBackend.run_sql_json`` com transação READ ONLY em cada consulta.

    O SQL é montado só com identificadores fixos de ENTITIES; o cursor de paginação é numérico.
    """

    def __init__(self, backend: Any):
        self.backend = backend

    def _query(self, select: str) -> Any:
        sql = ('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;\n'
               f'{select};\nCOMMIT;')
        return self.backend.run_sql_json(sql)

    def context(self) -> dict[str, Any]:
        row = self._query(
            "SELECT json_build_object('database', current_database(), "
            "'server_version', current_setting('server_version'), "
            "'reference_time', to_char(clock_timestamp() AT TIME ZONE 'UTC', "
            "'YYYY-MM-DD\"T\"HH24:MI:SS.US\"+00:00\"'), "
            "'read_only', current_setting('transaction_read_only') = 'on')")
        return {'environment': self.backend.env, **row}

    def exists(self, entity: str) -> bool:
        table = ENTITIES[entity].table
        return self._query(f"SELECT json_build_object('exists', to_regclass('public.{table}') IS NOT NULL)")['exists']

    @staticmethod
    def _key_expr(spec: Entity) -> str:
        return " || ':' || ".join(f'{k}::text' for k in spec.key)

    def stats(self, entity: str) -> dict[str, Any]:
        spec = ENTITIES[entity]
        order = ', '.join(spec.key)
        return self._query(
            f"SELECT json_build_object('count', COUNT(*), 'keys_sha256', "
            f"encode(sha256(convert_to(COALESCE(string_agg({self._key_expr(spec)}, ',' ORDER BY {order}), ''), "
            f"'UTF8')), 'hex')) FROM {spec.table}")

    def page(self, entity: str, after: Optional[list], limit: int) -> list[dict[str, Any]]:
        spec = ENTITIES[entity]
        if not 1 <= int(limit) <= MAX_PAGE_SIZE:
            raise ValueError('limit fora do intervalo')
        where = ''
        if after is not None:
            values = ', '.join(str(int(v)) for v in after)  # chaves são inteiras
            where = f" WHERE ({', '.join(spec.key)}) > ({values})"
        order = ', '.join(spec.key)
        rows = self._query(
            f"SELECT COALESCE(json_agg(row_to_json(t) ORDER BY {order}), '[]'::json) FROM ("
            f"SELECT {', '.join(spec.columns)} FROM {spec.table}{where} ORDER BY {order} LIMIT {int(limit)}) t")
        return rows if isinstance(rows, list) else []
