# frozen_string_literal: true

module Mcp
  module Public
    # Read-only, DB-backed service for Spec 032 Intelligence, Company Dashboard, and Commerce UI SDKs.
    class SdkV2Service
      B = SdkV2Builders

      # Metodologia pública e determinística do quadrante (MI01). Sem ela o widget trata o
      # posicionamento como não aprovado e mostra só "amostra insuficiente", sem plot nem logos.
      MARKET_QUADRANT_METHODOLOGY = {
        id: 'market-quadrant-approved-reviews',
        version: '1.0.0',
        label: 'Volume e nota de avaliações aprovadas',
        approved: true
      }.freeze

      def call(name:, arguments:)
        args = InputValidator.normalize(name, arguments)
        case name
        when 'get_market_radar' then market_radar(args)
        when 'get_reputation_intelligence' then reputation_intelligence(args)
        when 'get_company_copilot' then company_copilot(args)
        when 'get_company_operations' then company_operations(args)
        when 'get_enterprise_analytics' then enterprise_analytics(args)
        when 'get_enterprise_simulator' then enterprise_simulator(args)
        when 'get_enterprise_review' then enterprise_review(args)
        when 'smart_company_match' then smart_company_match(args)
        when 'analyze_solar_quote' then analyze_solar_quote(args)
        else raise InputValidator::Invalid, 'Unknown v2 SDK tool.'
        end
      end

      private

      def market_radar(args)
        scope = filtered_company_scope(args)
        companies = scope.order(Arel.sql('companies.rating_avg DESC NULLS LAST, companies.rating_count DESC NULLS LAST'))
                         .limit(args['limit'] || 12)
        points = quadrant_points(companies)
        segments = Category.where(status: 'active').order(:name).limit(6).map do |cat|
          { id: cat.seo_url, label: cat.name }
        end
        build_response('MI01', 'platform_derived', {
          xAxisLabel: 'Volume de avaliações',
          yAxisLabel: 'Nota média',
          xMid: median(points.filter_map { |pt| pt[:eligible] ? pt[:x] : nil }),
          yMid: median(points.filter_map { |pt| pt[:eligible] ? pt[:y] : nil }),
          points: points,
          segments: segments
        }, [
          'Posicionamento baseado apenas em avaliações aprovadas e contagem pública.',
          'Volume em escala logarítmica relativa à maior empresa do recorte; nota de 0 a 5 convertida para 0 a 100.',
          'Patrocínio nunca altera coordenadas do quadrante.'
        ], scope_info: { region: args['state'], segment_id: args['category_slug'] }.compact,
           methodology: MARKET_QUADRANT_METHODOLOGY)
      end

      def reputation_intelligence(args)
        company = B.find_company!(args)
        cohort = B.cohort_for(company, limit: 4)
        stats = B.review_stats(company)
        entities = ([company] + cohort).map { |row| B.company_identity(row) }
        metrics = [
          B.metric(id: 'rating', label: 'Nota média', value: stats[:avg], unit: 'score'),
          B.metric(id: 'reviews', label: 'Avaliações aprovadas', value: stats[:total], unit: 'count'),
          B.metric(id: 'verified', label: 'Selo verificado', value: company.verified? ? 1 : 0, unit: 'count')
        ]
        rows = [
          comparison_row('rating', 'Nota média', 'score', true, [company] + cohort) { |c| B.review_stats(c)[:avg] },
          comparison_row('reviews', 'Avaliações aprovadas', 'count', true, [company] + cohort) { |c| B.review_stats(c)[:total] }
        ]
        build_response('MI09', 'review_aggregate', {
          company: B.company_identity(company),
          cohortName: company.primary_category&.name || company.categories.first&.name || 'Mercado Solar',
          metrics: metrics,
          rows: rows,
          cohortEntities: entities
        }, ['Comparação restrita a empresas ativas da mesma coorte pública.'])
      end

      def company_copilot(args)
        company = B.find_company!(args)
        stats = B.review_stats(company)
        products_count = company.products.size
        faqs_count = company.company_faqs.size
        actions = build_profile_actions(company, stats[:total], products_count, faqs_count)
        summary = "#{company.name}: #{stats[:total]} avaliações aprovadas, #{products_count} produtos e #{faqs_count} FAQs públicas."
        build_response('CD00', 'platform_derived', {
          company: B.company_identity(company),
          briefingSummary: summary,
          suggestions: [
            'Comparar reputação com concorrentes da categoria',
            'Auditar lacunas de catálogo e FAQ',
            'Simular impacto de conversão no funil'
          ],
          actions: actions
        }, ['Recomendações derivadas exclusivamente de metadados públicos do catálogo.'])
      end

      def company_operations(args)
        company = B.find_company!(args)
        stats = B.review_stats(company)
        leads_count = company.leads.count
        products_count = company.products.size
        metrics = [
          B.metric(id: 'leads', label: 'Leads registrados', value: leads_count, unit: 'count'),
          B.metric(id: 'products', label: 'Produtos no catálogo', value: products_count, unit: 'count'),
          B.metric(id: 'reviews', label: 'Avaliações aprovadas', value: stats[:total], unit: 'count')
        ]
        cohorts = [{
          id: "company-#{company.id}",
          label: company.name,
          x: products_count,
          y: leads_count,
          company: B.company_identity(company),
          eligible: true,
          summary: "#{leads_count} leads · #{products_count} produtos"
        }]
        build_response('CD07', 'platform_derived', {
          company: B.company_identity(company),
          metrics: metrics,
          cohorts: cohorts
        }, ['Contagens agregadas sem exposição de dados pessoais de leads.'])
      end

      def enterprise_analytics(args)
        company = B.find_company!(args)
        peers = B.cohort_for(company, limit: 3)
        all = [company] + peers
        rows = [
          comparison_row('rating', 'Nota média', 'score', true, all) { |c| B.review_stats(c)[:avg] },
          comparison_row('products', 'Produtos ativos', 'count', true, all) { |c| c.products.count }
        ]
        gaps = build_profile_actions(company, B.review_stats(company)[:total], company.products.size, company.company_faqs.size)
        build_response('EI06', 'platform_derived', {
          focalCompany: B.company_identity(company),
          companies: all.map { |row| B.company_identity(row) },
          rows: rows,
          gaps: gaps
        }, ['Análise de lacunas calculada sobre atributos públicos disponíveis.'])
      end

      def enterprise_simulator(args)
        company = B.find_company!(args)
        leads_count = company.leads.count
        build_response('EI16', 'platform_derived', {
          company: B.company_identity(company),
          initialVisits: [leads_count * 20, 100].max,
          initialConversionRatePct: nil,
          initialCloseRatePct: nil,
          initialAverageTicketBrl: nil
        }, ['Parâmetros financeiros privados não inferidos automaticamente; ajuste no simulador.'])
      end

      def enterprise_review(args)
        company = B.find_company!(args)
        stats = B.review_stats(company)
        leads_count = company.leads.count
        build_response('EI46', 'platform_derived', {
          company: B.company_identity(company),
          headlineMetric: B.metric(id: 'leads', label: 'Leads acumulados', value: leads_count, unit: 'count'),
          kpis: [
            B.metric(id: 'reviews', label: 'Avaliações aprovadas', value: stats[:total], unit: 'count'),
            B.metric(id: 'rating', label: 'Nota média', value: stats[:avg], unit: 'score'),
            B.metric(id: 'products', label: 'Produtos publicados', value: company.products.size, unit: 'count')
          ],
          trend: B.monthly_review_trend(company)
        }, ['Série histórica baseada em avaliações públicas aprovadas nos últimos 6 meses.'])
      end

      def smart_company_match(args)
        companies = filtered_company_scope(args)
                    .order(Arel.sql('companies.rating_avg DESC NULLS LAST, companies.rating_count DESC NULLS LAST'))
                    .limit(args['limit'] || 8)
        candidates = companies.map do |company|
          {
            company: B.company_identity(company),
            regionCoverage: [company.city, company.state].compact.join(' / ').presence || 'Não informado',
            criteriaMatched: matched_criteria(company, args),
            scoreOrReason: format_reason(company),
            missingCriteria: missing_criteria(company)
          }
        end
        query_label = [args['query'], args['category_slug'], args['state'], args['headquarters_city']].compact.join(' · ')
        build_response('PC01', 'platform_derived', {
          criteriaQuery: query_label.presence || 'Integradores solares',
          candidates: candidates
        }, ['Correspondência determinística por filtros públicos; sem pontuação paga.'])
      end

      def analyze_solar_quote(args)
        companies = if args['query'].present?
                      term = "%#{ActiveRecord::Base.sanitize_sql_like(args['query'].to_s)}%"
                      Company.active.where('companies.name ILIKE ?', term).limit(5)
                    else
                      Company.none
                    end
        checklist = [
          { id: 'brand', label: 'Marca identificada no catálogo', status: companies.any? ? 'ok' : 'unknown',
            detail: companies.any? ? "#{companies.size} empresa(s) encontrada(s)" : 'Informe a marca para validar' },
          { id: 'power', label: 'Potência em kWp informada', status: args['power_kwp'] ? 'ok' : 'warning',
            detail: args['power_kwp'] ? "#{args['power_kwp']} kWp" : 'Potência não informada' },
          { id: 'price', label: 'Valor total informado', status: args['total_value_brl'] ? 'ok' : 'warning',
            detail: args['total_value_brl'] ? "R$ #{args['total_value_brl']}" : 'Valor não informado' }
        ]
        build_response('PC03', 'platform_derived', {
          identifiedBrands: companies.map { |row| B.company_identity(row) },
          initialTotalValueBrl: args['total_value_brl'],
          initialPowerKwp: args['power_kwp'],
          initialRawNotes: args['raw_notes'].to_s,
          checklist: checklist
        }, ['Validação preliminar baseada apenas nos dados informados e catálogo público.'])
      end

      def build_response(widget, source_type, props, limitations, scope_info: nil, methodology: nil)
        meta = B.meta_block(source_type: source_type, limitations: limitations, scope: scope_info,
                            methodology: methodology)
        B.envelope(widget: widget, meta: meta, props: props, limitations: limitations, source_type: source_type)
      end

      def filtered_company_scope(args)
        scope = Company.active.preload(:categories)
        if args['query'].present?
          term = "%#{ActiveRecord::Base.sanitize_sql_like(args['query'])}%"
          scope = scope.where('companies.name ILIKE :t OR companies.description ILIKE :t', t: term)
        end
        scope = scope.joins(:categories).where(categories: { seo_url: args['category_slug'] }).distinct if args['category_slug'].present?
        scope = scope.where('LOWER(companies.state) = LOWER(?)', args['state']) if args['state'].present?
        if args['headquarters_city'].present?
          scope = scope.where('LOWER(companies.city) = LOWER(?)', args['headquarters_city'])
        end
        scope
      end

      # O plot do SDK (MatrixPlotView) desenha em 0–100 nos dois eixos. Antes o backend
      # mandava a contagem bruta (x) e a nota 0–5 (y), e todos os pontos colapsavam na base.
      def quadrant_points(companies)
        stats = companies.to_h { |company| [company.id, B.review_stats(company)] }
        max_total = stats.values.map { |row| row[:total].to_i }.max.to_i
        companies.map { |company| market_point(company, stats.fetch(company.id), max_total) }
      end

      def market_point(company, stats, max_total)
        total = stats[:total].to_i
        avg = stats[:avg]
        {
          id: "co-#{company.id}",
          label: company.name,
          x: log_share(total, max_total),
          y: avg.nil? ? nil : (avg.to_f * 20).round(1),
          company: B.company_identity(company),
          eligible: !avg.nil? && total.positive?,
          summary: market_summary(total, avg)
        }
      end

      def log_share(value, max_value)
        return 0.0 unless max_value.positive?

        (Math.log(1 + value) / Math.log(1 + max_value) * 100).round(1)
      end

      def market_summary(total, avg)
        reviews = total == 1 ? '1 avaliação aprovada' : "#{total} avaliações aprovadas"
        return reviews if avg.nil?

        "#{reviews} · nota #{format('%.1f', avg).tr('.', ',')}"
      end

      def median(values)
        return nil if values.empty?

        sorted = values.sort
        mid = sorted.length / 2
        (sorted.length.odd? ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2.0).round(1)
      end

      def comparison_row(id, label, unit, higher_is_better, companies)
        values = companies.each_with_object({}) do |company, acc|
          val = yield(company)
          acc[company.id.to_s] = { value: val, status: val.nil? ? 'unknown' : 'observed' }
        end
        { id: id, label: label, unit: unit, higherIsBetter: higher_is_better, values: values }
      end

      def build_profile_actions(company, reviews_count, products_count, faqs_count)
        items = []
        if reviews_count.zero?
          items << B.action_item(id: 'act-reviews', title: 'Coletar primeiras avaliações verificadas', priority: 'P0',
                                 reason: 'Nenhuma avaliação pública aprovada encontrada.', company: company)
        end
        if products_count.zero?
          items << B.action_item(id: 'act-products', title: 'Publicar catálogo de produtos', priority: 'P1',
                                 reason: 'Nenhum produto ativo vinculado à empresa.', company: company)
        end
        if faqs_count.zero?
          items << B.action_item(id: 'act-faqs', title: 'Adicionar FAQs técnicas', priority: 'P2',
                                 reason: 'Perguntas frequentes melhoram resposta em assistentes de IA.', company: company)
        end
        items
      end

      def matched_criteria(company, args)
        matched = []
        matched << "Estado #{company.state}" if args['state'].present?
        matched << "Cidade #{company.city}" if args['headquarters_city'].present?
        matched << "Categoria #{args['category_slug']}" if args['category_slug'].present?
        matched << 'Selo verificado' if company.verified?
        matched.presence || ['Empresa ativa no diretório']
      end

      def missing_criteria(company)
        missing = []
        missing << 'Sem avaliações aprovadas' if B.review_stats(company)[:total].zero?
        missing << 'Sem produtos vinculados' if company.products.empty?
        missing
      end

      def format_reason(company)
        stats = B.review_stats(company)
        return "Nota #{stats[:avg]} (#{stats[:total]} avaliações)" if stats[:avg]

        'Perfil ativo sem avaliações aprovadas ainda'
      end
    end
  end
end
