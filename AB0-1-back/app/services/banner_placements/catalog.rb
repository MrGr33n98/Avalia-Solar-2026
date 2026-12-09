module BannerPlacements
  class Catalog
    Entry = Data.define(:key, :label, :routes, :dimensions, :commercial, :status)
    ENTRIES = {
      'home_hero' => Entry.new('home_hero', 'Hero Principal da Home', ['/'], [1330, 230], 'premium', 'active'),
      'home_top' => Entry.new('home_top', 'Topo da página inicial', ['/'], [1200, 160], 'premium', 'active'),
      'categories_top' => Entry.new('categories_top', 'Topo de categorias', ['/categories/*'], [1200, 300], 'premium', 'active'),
      'compare_hero' => Entry.new('compare_hero', 'Destaque no Comparador', ['/compare*'], [1200, 300], 'premium', 'active'),
      'compare_page_top' => Entry.new('compare_page_top', 'Topo do Comparador', ['/compare*', '/products*'], [1200, 160], 'premium', 'active'),
      'compare_page_inline' => Entry.new('compare_page_inline', 'Conteúdo no Comparador', ['/compare*'], [1200, 160], 'premium', 'active'),
      'compare_page_sidebar' => Entry.new('compare_page_sidebar', 'Lateral no Comparador', ['/compare*'], [300, 600], 'premium', 'active'),
      'company_profile_about_inline' => Entry.new('company_profile_about_inline', 'Sobre a Empresa', ['/companies/:id*'], [1200, 160], 'premium', 'active'),
      'company_profile_sidebar_sponsored' => Entry.new('company_profile_sidebar_sponsored', 'Lateral da Empresa', ['/companies/:id*'], [300, 600], 'premium', 'active'),
      'search_top' => Entry.new('search_top', 'Topo da Busca', ['/search*'], [1200, 180], 'premium', 'active'),
      'article_footer_cta' => Entry.new('article_footer_cta', 'Rodapé do Blog', ['/blog/*'], [1200, 160], 'premium', 'active'),
      'financing_simulator_micro_banner' => Entry.new('financing_simulator_micro_banner', 'Calculadora de Financiamento', ['/calculadora*'], [600, 200], 'premium', 'active'),
      'navbar' => Entry.new('navbar', 'Barra de navegação', ['/*'], [960, 100], 'premium', 'active'),
      'sidebar' => Entry.new('sidebar', 'Barra lateral', ['/companies/:id*', '/blog/*'], [150, 125], 'premium', 'active'),
      'companies_top' => Entry.new('companies_top', 'Topo do Catálogo de Empresas', ['/companies*'], [1200, 160], 'premium', 'active'),
      'companies_footer' => Entry.new('companies_footer', 'Rodapé do Catálogo de Empresas', ['/companies*'], [1200, 160], 'premium', 'active'),
      'search_mid' => Entry.new('search_mid', 'Meio da Busca', ['/search*'], [1200, 160], 'premium', 'active'),
      'categories_filter_sidebar' => Entry.new('categories_filter_sidebar', 'Filtro lateral de categoria', ['/categories/*'], [300, 250], 'premium', 'active'),
      'categories_right_rail' => Entry.new('categories_right_rail', 'Lateral direita de categoria', ['/categories/*'], [300, 600], 'premium', 'active'),
      'companies_right_rail' => Entry.new('companies_right_rail', 'Lateral direita de empresas', ['/companies*'], [300, 600], 'premium', 'active'),
      'pricing_advertise_section' => Entry.new('pricing_advertise_section', 'Página de Planos', ['/pricing*'], [1200, 160], 'premium', 'active'),
      'company_profile_related_carousel' => Entry.new('company_profile_related_carousel', 'Empresas Relacionadas', ['/companies/:id*'], [1200, 160], 'premium', 'active'),
      'compare_page_bottom' => Entry.new('compare_page_bottom', 'Rodapé do Comparador', ['/compare*'], [1200, 160], 'premium', 'active'),
      'comparison_floating_bar' => Entry.new('comparison_floating_bar', 'Barra flutuante do Comparador', ['/compare*'], [720, 120], 'premium', 'active'),
      'groups_right_rail' => Entry.new('groups_right_rail', 'Lateral de Comunidades', ['/groups/*'], [300, 600], 'premium', 'active'),
      'company_access_sidebar' => Entry.new('company_access_sidebar', 'Lateral de Acesso Empresarial', ['/select-company*'], [300, 250], 'premium', 'active'),
      'products_hero' => Entry.new('products_hero', 'Hero do Catálogo de Produtos', ['/products*'], [1440, 240], 'premium', 'active'),
      'products_category_top' => Entry.new('products_category_top', 'Topo de Categoria de Produtos', ['/products*'], [1200, 160], 'premium', 'active')
    }.freeze
    def self.keys
      ENTRIES.keys
    end

    def self.fetch(key)
      ENTRIES.fetch(key.to_s)
    end
    def self.all
      ENTRIES.values
    end
  end
end
