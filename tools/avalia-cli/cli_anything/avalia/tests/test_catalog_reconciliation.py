from cli_anything.avalia.modules.catalog_reconciliation import brand_coverage, reconcile_brands, reconcile_specs, resolve_category


def test_categoria_exata_nao_e_aprovada_sem_validar_consumidores():
    categories = [{'id': 78, 'seo_url': 'paineis-solares', 'status': 'active'}]
    assert resolve_category(categories, 'paineis-solares', 'solar.painel')['status'] == 'requires_review'
    assert resolve_category(categories * 2, 'paineis-solares', 'solar.painel')['status'] == 'ambiguous'
    assert resolve_category(categories, 'paineis-solares', 'solar.inversor')['status'] == 'requires_review'


def test_marca_exata_e_candidata_nao_aprovada_e_ausencia_nao_prova_inexistencia():
    brands = [{'id': 1, 'name': 'Marca'}, {'id': 2, 'name': 'Duplicada'}, {'id': 3, 'name': 'DUPLICADA'}]
    results = {item['reported_entity']: item for item in reconcile_brands(['marca', 'duplicada', 'outra'], brands)}
    assert results['marca']['status'] == 'matched_candidate'
    assert results['duplicada']['status'] == 'ambiguous'
    assert results['outra']['status'] == 'unavailable'
    assert all(not item['approved'] for item in results.values())


def test_atributos_sem_template_nao_sao_descartados():
    specs = [{'specifications': {'bifacial': False, 'potencia_wp': 450, 'desconhecido': None}}]
    templates = [{'id': 1, 'key': 'potencia_wp', 'product_type': 'solar.painel'}]
    result = {item['canonical_key']: item for item in reconcile_specs(specs, templates)}
    assert result['bifacial']['status'] == 'missing_template'
    assert result['desconhecido']['coverage'] == 1
    assert result['potencia_wp']['status'] == 'requires_review'


def test_pareto_conta_entidades_sem_inventar_papel():
    products = [{'reported_entity': 'A', 'quarantine_reasons': ['brand_model_mismatch:Trina']},
                {'reported_entity': 'A', 'quarantine_reasons': []},
                {'reported_entity': 'B', 'quarantine_reasons': []}]
    result = brand_coverage(products, [])
    assert result['total_products'] == 3
    assert result['top']['10']['products'] == 3
    assert result['entities'][0]['identity_conflicts'] == 1
    assert result['entities'][0]['entity_role'] == 'unknown'
