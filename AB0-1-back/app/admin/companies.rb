require 'csv'

brazil_states = Locations::BrLocations.states.map do |state|
  [state['name'], state['acronym']]
end.freeze

brazil_capitals = Locations::CoverageNormalizer::BRAZIL_CAPITALS.map do |capital|
  ["#{capital[:city]} / #{capital[:state]}", capital[:city]]
end.freeze

ActiveAdmin.register Company do
  menu false
  # Scopes
  scope :all
  scope :pending_review
  scope :approved
  scope :rejected
  scope :suspended

  # Actions
  action_item :approve, only: :show, if: proc { resource.moderation_pending_review? || resource.moderation_draft? } do
    link_to 'Approve', approve_admin_company_path(resource), method: :put, class: 'member_link'
  end

  action_item :reject, only: :show, if: proc { resource.moderation_pending_review? || resource.moderation_approved? } do
    link_to 'Reject', reject_admin_company_path(resource), method: :put, class: 'member_link'
  end

  action_item :suspend, only: :show, if: proc { resource.moderation_approved? } do
    link_to 'Suspend', suspend_admin_company_path(resource), method: :put, class: 'member_link'
  end

  action_item :view_banners, only: :show do
    link_to 'Ver Anúncios', admin_banners_path(q: { company_id_eq: resource.id }), class: 'member_link'
  end

  action_item :manage_brand_hero, only: %i[show edit] do
    link_to 'Carrossel da Marca',
            admin_company_hero_slides_path(q: { company_id_eq: resource.id }),
            class: 'member_link'
  end

  action_item :view_plan, only: :show do
    link_to 'Ver Plano', resource.plan_id.present? ? admin_plan_path(resource.plan_id) : admin_plans_path, class: 'member_link'
  end

  action_item :view_contracts, only: :show do
    link_to 'Ver Contratos', admin_billing_company_subscriptions_path(q: { company_id_eq: resource.id }), class: 'member_link'
  end

  action_item :add_product, only: :show do
    link_to 'Adicionar Produto', new_admin_product_path(company_id: resource.id)
  end


  # === GEO: Ação de geocodificação manual ===
  member_action :geocodificar, method: :put do
    if ENV['SEARCH_GEO_ENABLED'] == 'true'
      GeocodeCompanyJob.perform_later(resource.id, force: true)
      resource.update_columns(geocoding_status: 'pending')
      redirect_to resource_path, notice: '✅ Geocodificação enfileirada! Aguarde alguns instantes e recarregue a página.'
    else
      redirect_to resource_path, alert: '⚠️ SEARCH_GEO_ENABLED está desativado. Ative nas variáveis de ambiente.'
    end
  end

  member_action :materials, method: :get do
    @company_materials = resource.company_materials.includes(:content_lead_form, :digital_assets, :content_moderation_decisions).order(updated_at: :desc)
    @company_materials = @company_materials.where(status: params[:status]) if CompanyMaterial::STATUSES.include?(params[:status])
    render 'admin/companies/materials'
  end

  action_item :geocodificar, only: :show do
    link_to '📍 Geocodificar', geocodificar_admin_company_path(resource), method: :put,
                                                                         data: { confirm: 'Enfileirar geocodificação para esta empresa?' }
  end

  member_action :suspend, method: :put do
    resource.update(moderation_status: :suspended)
    redirect_to resource_path, notice: 'Company suspended!'
  end

  batch_action :approve do |ids|
    batch_action_collection.find(ids).each do |company|
      company.approve!(current_admin_user)
    end
    redirect_to collection_path, alert: 'The companies have been approved.'
  end

  permit_params do
    permitted = [
      :name, :slug, :website, :phone, :address,
      :state, :city, :country_code, :banner, :logo, :verified_badge, :featured, :verified,
      :priority_score, :sponsored, :segment, :primary_category_id,
      :cnpj, :email, :whatsapp,
      :working_hours, :payment_methods,
      :quote_turnaround, :technical_visit, :financing_availability,
      :installation_terms, :maintenance_availability, :after_sales_support,
      :installation_team, :system_monitoring, :warranty_years, :warranty_confirmed,
      :certifications, :status, :founded_year, :employees_count,
      :awards, :partner_brands, :coverage_states, :coverage_cities,
      :latitude, :longitude, :minimum_ticket, :maximum_ticket,
      :response_time_sla, :languages,
      :email_public, :phone_alt, :facebook, :instagram,
      :linkedin, :description,
      :moderation_status, :rejected_reason, :financing_enabled, :financing_tab_visible,
      :active_admin, :p2p_chat_enabled, :seo_title, :seo_description, :meta_description, :seo_keywords,
      { project_types: [], services_offered: [], niche_tags: [], coverage_state_codes: [], coverage_city_names: [], category_ids: [], badge_ids: [], media_assets: [], financing_options_attributes: %i[id financial_institution_id credit_line target_audience max_term_months grace_period_months interest_rate_percent active _destroy],
        company_buttons_attributes: %i[id label url active position button_type _destroy],
        company_faqs_attributes: %i[id question answer status position _destroy],
        company_financing_partners_attributes: %i[id name partner_type website priority position active badge logo _destroy],
        company_members_attributes: %i[id user_id role _destroy],
        company_sector_questions_attributes: %i[id prompt weight order enabled _destroy],
        company_icp_profile_attributes: [:id, :min_monthly_bill, :max_monthly_bill, :min_system_kwp, :min_ev_chargers_count, :strictness_level, :auto_reject_out_of_icp, :notify_only_high_match, :nationwide, :target_cities_raw, :_destroy, { target_audiences: [], preferred_roof_types: [], ev_charger_types: [], target_states: [], target_cities: [] }] }
    ]
    permitted << :effect if Company.column_names.include?('effect')
    permitted << :plan_id if Company.column_names.include?('plan_id')
    permitted << :plan_status if Company.column_names.include?('plan_status')
    permitted << :social_proof_enabled if Company.column_names.include?('social_proof_enabled')
    permitted << :whatsapp_enabled
    permitted << :whatsapp_url
    permitted << :sector_ratings_enabled
    permitted << :voice_review_cta_enabled
    if Company.column_names.include?('whatsapp_button_style_json') || Company.new.respond_to?(:whatsapp_button_style_json)
      permitted + [{ whatsapp_button_style_json: %i[
        variant bg_color text_color border_color
        hover_bg_color icon_color rounded_px
      ] }]
    else
      permitted
    end
  end


  sidebar 'Diagnóstico de Selos & Badges', only: %i[show edit] do
    access = resource.feature_access || {}
    v_state = access.dig('verified_product', 'state') || 'locked'
    h_state = access.dig('highlight_badges', 'state') || 'locked'

    attributes_table_for resource do
      row('Verificada (Campo)') { status_tag(resource.verified? ? 'Ativo (Sim)' : 'Inativo (Não)', class: resource.verified? ? 'ok' : 'error') }
      row('Destaque (Campo)') { status_tag(resource.featured? ? 'Ativo (Sim)' : 'Inativo (Não)', class: resource.featured? ? 'ok' : 'warning') }
      row('Plano Atual') { resource.plan&.name || 'Sem plano (Free)' }
      row('Selo Verificado (Feature)') { status_tag(v_state, class: v_state == 'enabled' ? 'ok' : 'error') }
      row('Badge Destaque (Feature)') { status_tag(h_state, class: h_state == 'enabled' ? 'ok' : 'error') }
    end
    div class: 'inline-hints', style: 'margin-top: 10px; font-size: 11px; color: #64748b;' do
      '💡 Para exibir o selo no site: 1) Marque "Verified = Sim" E 2) Vincule um Plano Pago (Pro/Enterprise) que libere verified_product.'
    end
  end

  sidebar 'Social Proof status', only: %i[show edit] do
    plan_name = resource.plan&.name || 'No plan'
    plan_price = resource.plan&.price.to_f
    eligibility = resource.can_use_social_proof? ? 'Eligible' : 'Not eligible'

    attributes_table_for resource do
      row('Plan') { "#{plan_name} (#{plan_price.positive? ? "R$ #{format('%.2f', plan_price)}" : 'free'})" }
      row('Plan status') { resource.respond_to?(:plan_status) ? resource.plan_status.to_s : 'n/a' }
      row('Feature toggle') { resource.respond_to?(:social_proof_enabled) ? resource.social_proof_enabled : false }
      row('Eligibility') { eligibility }
    end
  end

  sidebar 'Plan access preview', only: %i[show edit] do
    group_labels = {
      'public_profile' => 'Perfil Publico',
      'conversion' => 'Conversao',
      'trust' => 'Prova Social e Destaque',
      'content' => 'Conteudo',
      'insights' => 'Inteligencia e Dados',
      'marketplace_behavior' => 'Experiencia Competitiva'
    }
    access = resource.feature_access || {}
    enabled_count = access.values.count { |entry| entry['state'] == 'enabled' }
    locked_count = access.values.count { |entry| entry['state'] == 'locked' }
    hidden_count = access.values.count { |entry| entry['state'] == 'hidden' }

    attributes_table_for resource do
      row('Plan') { resource.plan&.name || 'No plan' }
      row('Tier') { status_tag(resource.inferred_plan_tier) }
      row('Enabled') { enabled_count }
      row('Locked') { locked_count }
      row('Hidden') { hidden_count }
    end

    access.group_by { |_feature, entry| entry['group'] || 'other' }.each do |group_key, entries|
      panel(group_labels[group_key] || group_key.to_s.humanize) do
        table_for entries.sort_by(&:first) do
          column('Feature') { |(feature, _entry)| feature.to_s.humanize }
          column('State') { |(_feature, entry)| status_tag(entry['state']) }
          column('Value') do |(_feature, entry)|
            entry['value'].nil? ? status_tag('unset', class: 'warning') : entry['value'].inspect
          end
        end
      end
    end
  end

  form html: { multipart: true } do |f|
    f.semantic_errors(*f.object.errors.attribute_names)
    safe_preview = lambda do |attachment, max_width:, empty_text:|
      next content_tag(:span, empty_text) unless attachment.attached?

      begin
        image_tag(
          url_for(attachment),
          style: "max-width: #{max_width}px; display: block; margin-top: 10px"
        )
      rescue StandardError => e
        Rails.logger.warn("[Admin::Companies] Preview indisponivel attachment=#{attachment.name} company_id=#{f.object.id} error=#{e.class} #{e.message}")
        content_tag(:span, 'Arquivo anexado, mas pre-visualizacao indisponivel no momento.')
      end
    end

    f.inputs 'Basic Information' do
      f.input :name
      f.input :slug,
              hint: 'Identificador único na URL (slug). Cuidado ao alterar para não quebrar links externos indexados ou compartilhados.'
      f.input :description
      f.input :moderation_status, as: :select, collection: Company.moderation_statuses.keys
      f.input :segment, as: :select, collection: Company::SEGMENTS, hint: 'Define em qual guia (aba) a empresa aparece.'
      f.input :rejected_reason, input_html: { rows: 3 }
      f.input :status, as: :select, collection: %w[active inactive pending blocked]
      f.input :featured
      f.input :verified
      f.input :sponsored, label: 'Patrocinado (Topo do ranking)'
      f.input :priority_score, label: 'Score de Prioridade', hint: 'Maior score = topo do ranking'
      f.input :active_admin, as: :boolean, label: 'Ativar orçamentos (recurso pago)'
      f.input :p2p_chat_enabled, as: :boolean, label: 'Habilitar Chat com Clientes (estilo OLX)'
      if Company.column_names.include?('effect')
        f.input :effect, as: :boolean, label: 'Ativar efeito elétrico no card', input_html: {
          'data-controller': 'effect',
          'data-effect-target': 'checkbox',
          'data-action': 'change->effect#toggleFromCheckbox'
        }
      end

      if Company.column_names.include?('effect')
        f.inputs 'Visual Effects Preview' do
          li do
            div class: 'company-card admin-preview',
                data: { controller: 'effect', 'effect-active-value': f.object.effect } do
              ''
            end
          end
        end
      end
    end

    f.inputs 'SEO & Metadados' do
      seo_description_value = f.object.seo_description.presence || f.object.meta_description

      f.input :seo_title,
              label: 'Título SEO (Meta Title)',
              hint: "Ideal: 30-60 caracteres. Atual: #{f.object.seo_title&.length || 0}. Se vazio, usará o nome da empresa."
      f.input :seo_description,
              label: 'Descrição SEO (Meta Description)',
              as: :text,
              input_html: { rows: 3, value: seo_description_value },
              hint: "Ideal: 70-160 caracteres. Atual: #{seo_description_value&.length || 0}. Se vazio, o frontend usará a descrição institucional."
      f.input :seo_keywords,
              label: 'Palavras-chave (SEO Keywords)',
              hint: "Separe por vírgulas. Ex: energia solar, instalador, [cidade]"
    end

    f.inputs 'Contact & Location' do
      f.input :email
      f.input :email_public
      f.input :phone
      f.input :phone_alt
      f.input :whatsapp
      f.input :address
      f.input :country_code,
              label: 'País (ISO alpha-2)',
              hint: 'Código ISO 3166-1 alpha-2 (ex: BR, US, NL, DE, CN)',
              input_html: { maxlength: 2, value: f.object.country_code.presence || 'BR' }
      f.input :state,
              label: 'Estado',
              as: :select,
              include_blank: 'Selecione um estado',
              collection: brazil_states.map { |name, code| ["#{name} (#{code})", code] },
              input_html: { 'data-selected': f.object.state, required: true, 'aria-label': 'Estado' }
      f.input :city,
              label: 'Cidade',
              as: :select,
              include_blank: 'Selecione um estado primeiro',
              collection: [],
              input_html: { 'data-selected': f.object.city, required: true, disabled: true, 'aria-label': 'Cidade' }
      f.input :latitude, hint: 'Coordenada geográfica (preenchida automaticamente via geocoding)'
      f.input :longitude, hint: 'Coordenada geográfica (preenchida automaticamente via geocoding)'
      f.input :geocoding_status, as: :select,
                                 collection: Company::GEOCODING_STATUSES,
                                 hint: 'Status: pending | success | city_fallback | failed'
      f.input :geocoded_at, as: :string, input_html: { disabled: true },
                            hint: 'Data do último geocoding (automático)'
    end

    f.inputs 'Business Details' do
      columns do
        column do
          f.input :cnpj,
                  required: false,
                  input_html: { required: false, autocomplete: 'off', style: 'width: 90%' },
                  hint: 'Opcional'
          f.input :founded_year, input_html: { style: 'width: 90%' }
          f.input :employees_count, input_html: { style: 'width: 90%' }
        end
        column do
          f.input :working_hours, input_html: { placeholder: 'ex: Seg a Sex, 08h às 18h', style: 'width: 90%' }
          f.input :response_time_sla, label: 'SLA de Resposta',
                                      input_html: { placeholder: 'ex: 24h', style: 'width: 90%' }
          f.input :payment_methods, label: 'Formas de Pagamento',
                                    input_html: { placeholder: 'ex: Cartão, Pix, Boleto', style: 'width: 90%' }
          f.input :languages, as: :string, label: 'Idiomas',
                              input_html: { placeholder: 'ex: Português, Inglês', style: 'width: 90%' }
          columns do
            column do
              f.input :minimum_ticket, as: :number, label: 'Ticket Mínimo (R$)', input_html: { style: 'width: 80%' }
            end
            column do
              f.input :maximum_ticket, as: :number, label: 'Ticket Máximo (R$)', input_html: { style: 'width: 80%' }
            end
          end
        end
      end
    end

    f.inputs 'Perfil no Comparador (mesmo contrato do Dashboard)' do
      para 'Condições comerciais autodeclaradas. Campos em branco serão mostrados como Não informado. Verificação de documentos e avaliações não podem ser editadas aqui.'
      columns do
        column do
          f.input :quote_turnaround, as: :select, include_blank: 'Não informado',
                  collection: [['Até 24 horas', 'within_24h'], ['Até 3 dias', 'within_3_days'], ['Sob consulta', 'consult']],
                  label: 'Prazo do orçamento'
          f.input :technical_visit, as: :select, include_blank: 'Não informado',
                  collection: [['Gratuita', 'free'], ['Paga', 'paid'], ['Consultar', 'consult'], ['Não oferece', 'not_offered']],
                  label: 'Visita técnica'
          f.input :financing_availability, as: :select, include_blank: 'Não informado',
                  collection: [['Disponível', 'available'], ['Consultar', 'consult'], ['Não oferece', 'not_offered']],
                  label: 'Financiamento'
          f.input :installation_terms, as: :select, include_blank: 'Não informado',
                  collection: [['Inclusa no pacote', 'included'], ['Contratada à parte', 'separately_contracted'], ['Não oferece', 'not_offered']],
                  label: 'Instalação'
          f.input :maintenance_availability, as: :select, include_blank: 'Não informado',
                  collection: [['Oferece', 'offered'], ['Consultar', 'consult'], ['Não oferece', 'not_offered']],
                  label: 'Manutenção'
        end
        column do
          f.input :after_sales_support, as: :select, include_blank: 'Não informado',
                  collection: [['Oferece suporte', 'offered'], ['Consultar', 'consult'], ['Não oferece', 'not_offered']],
                  label: 'Pós-venda'
          f.input :installation_team, as: :select, include_blank: 'Não informado',
                  collection: [['Própria', 'in_house'], ['Terceirizada', 'outsourced'], ['Mista', 'mixed'], ['Não se aplica', 'not_applicable']],
                  label: 'Equipe instaladora'
          f.input :system_monitoring, as: :select, include_blank: 'Não informado',
                  collection: [['Aplicativo', 'app'], ['Portal web', 'web_portal'], ['Manual', 'manual'], ['Não oferece', 'not_offered']],
                  label: 'Acompanhamento do sistema'
          f.input :warranty_years, as: :number, label: 'Anos de garantia declarados',
                  input_html: { min: 1, max: 30 }
          f.input :warranty_confirmed, as: :boolean,
                  label: 'Empresa confirma a declaração da garantia',
                  hint: 'Esta confirmação NÃO equivale à verificação documental pela Avalia Solar.'
        end
      end
    end

    f.inputs 'Especialidades & Tags' do
      columns do
        column span: 1 do
          f.input :project_types,
                  as: :check_boxes,
                  collection: Company::PROJECT_TYPES,
                  label: 'Tipos de Projetos',
                  wrapper_html: { class: 'company-checkbox-group' }
        end
        column span: 1 do
          f.input :niche_tags,
                  as: :check_boxes,
                  collection: Company::NICHE_TAGS,
                  label: 'Tags de Nicho',
                  wrapper_html: { class: 'company-checkbox-group' }
        end
        column span: 2 do
          f.input :services_offered,
                  as: :check_boxes,
                  collection: Company::SERVICES_OFFERED,
                  label: 'Serviços Oferecidos',
                  wrapper_html: { class: 'company-checkbox-group' }
        end
      end
    end

    f.inputs 'Opções de Financiamento' do
      f.has_many :financing_options, allow_destroy: true, heading: false, new_record: 'Adicionar Opção' do |fo|
        fo.input :financial_institution_id, as: :select, collection: FinancialInstitution.ordered.map { |fi| [fi.name, fi.id] }, label: 'Instituição (banco com logo)'
        fo.input :credit_line, label: 'Linha de Crédito'
        fo.input :target_audience, as: :select, collection: %w[PF PJ Rural], label: 'Público Alvo'
        fo.input :interest_rate_percent, label: 'Taxa de Juros (%)', input_html: { step: 0.01 }
        fo.input :max_term_months, label: 'Prazo Máximo (meses)'
        fo.input :grace_period_months, label: 'Carência (meses)'
        fo.input :active, label: 'Ativo'
      end
    end

    f.inputs 'Parceiros de Financiamento' do
      f.has_many :company_financing_partners, allow_destroy: true, heading: false, new_record: 'Adicionar Parceiro' do |fp|
        fp.input :name, label: 'Nome do Banco/Parceiro'
        fp.input :website, label: 'Website'
        fp.input :logo, as: :file, label: 'Logo do Parceiro', hint: (fp.object.logo.attached? ? image_tag(url_for(fp.object.logo), style: 'max-width: 120px;') : 'Nenhuma imagem selecionada')
        fp.input :partner_type, label: 'Tipo'
        fp.input :badge, label: 'Selo'
        fp.input :priority, label: 'Prioridade'
        fp.input :position, label: 'Posição'
        fp.input :active, label: 'Ativo'
      end
    end

    f.inputs 'Financiamento (nova aba)' do
      f.input :financing_enabled, label: 'Habilitar Financiamento Premium'
      f.input :financing_tab_visible, label: 'Exibir aba de financiamento'
      f.template.concat(
        f.template.content_tag(:p, 'Configurações detalhadas (perfil, parceiros, ofertas) estão no menu Financiamento.')
      )
    end

    columns do
      column do
        f.inputs 'Área de Abrangência' do
          legacy_states = Locations::CoverageNormalizer.unrecognized_states(f.object.coverage_states)
          legacy_cities = Locations::CoverageNormalizer.unrecognized_cities(f.object.coverage_cities)
          if legacy_states.any? || legacy_cities.any?
            f.template.concat(
              f.template.content_tag(
                :p,
                "Entradas legadas preservadas: #{(legacy_states + legacy_cities).join(', ')}",
                class: 'inline-hints'
              )
            )
          end
          f.input :coverage_state_codes,
                  as: :check_boxes,
                  collection: brazil_states.map { |name, code| ["#{name} (#{code})", code] },
                  label: 'Estados atendidos',
                  hint: 'Salva UFs canônicas em coverage_states, sem alterar o estado principal.'
          f.input :coverage_city_names,
                  as: :select,
                  collection: brazil_capitals,
                  input_html: { multiple: true, class: 'select2-input' },
                  label: 'Capitais e cidades atendidas',
                  hint: 'Salva cidades canônicas em coverage_cities. Valores legados desconhecidos são preservados.'
        end
      end
      column do
        f.inputs 'Certifications & More' do
          f.input :certifications, input_html: { rows: 2 }
          f.input :awards, input_html: { rows: 2 }
          f.input :partner_brands, input_html: { rows: 2 }
        end
      end
    end

    f.inputs 'Social Media' do
      f.input :website
      f.input :facebook
      f.input :instagram
      f.input :linkedin
    end

    f.inputs 'Media & Visual Assets' do
      f.input :logo, as: :file,
                     hint: safe_preview.call(f.object.logo, max_width: 100, empty_text: 'PNG, JPG, SVG ou WEBP (Max 5MB)')

      f.input :banner, as: :file,
                       hint: safe_preview.call(f.object.banner, max_width: 300, empty_text: 'Recomendado: 1920x600, proporção 16:5 (Max 10MB)')

      f.input :verified_badge, as: :file,
                               hint: safe_preview.call(f.object.verified_badge, max_width: 100, empty_text: 'PNG, JPG ou WEBP (Max 2MB). Selo customizado exibido no widget e perfil.')

      f.input :media_assets, as: :file, input_html: { multiple: true },
                             hint: 'Envie uma ou mais imagens para a galeria. Formatos: JPG, PNG, SVG ou WEBP (Max 15MB por arquivo)'

      if f.object.media_assets.attached?
        f.template.concat(
          f.template.content_tag(:div, class: 'media-gallery-preview') do
            f.object.media_assets.map do |asset|
              f.template.content_tag(:div, style: 'display: inline-block; margin: 5px;') do
                f.template.image_tag(url_for(asset), style: 'max-width: 100px; height: auto; border: 1px solid #ddd;')
              rescue StandardError => e
                Rails.logger.warn("[Admin::Companies] Preview indisponivel media_asset=#{asset.id} company_id=#{f.object.id} error=#{e.class} #{e.message}")
                f.template.content_tag(:span, 'Preview indisponivel')
              end
            end.join.html_safe
          end
        )
      end
    end

    f.inputs 'Carrossel institucional da Brand Page (até 3 banners)' do
      if f.object.persisted?
        limit = BrandHero::Eligibility.limit(f.object)
        published_enabled = BrandHero::Eligibility.allowed?(f.object)
        slides = f.object.company_hero_slides.order(revision: :desc).to_a

        para "Plano: #{f.object.plan&.name || 'Free'} | Limite contratado: #{limit} de 3 imagens.",
             class: 'inline-hints'
        para(
          published_enabled ?
            'Exibição pública habilitada (imagens ainda precisam ser aprovadas).' :
            'Publicação pública indisponível. Empresas pagantes podem preparar imagens antes da ativação global.',
          class: 'inline-hints'
        )

        cards = (1..3).map do |slot|
          published = slides.find { |slide| slide.slot == slot && slide.status == 'published' }
          draft = slides.find do |slide|
            slide.slot == slot && %w[draft pending_review approved rejected].include?(slide.status)
          end
          current = draft || published

          details = [
            f.template.content_tag(:strong, "Banner #{slot}", style: 'display:block;margin-bottom:6px;'),
            f.template.content_tag(
              :p,
              current ? "Revisão #{current.revision} — #{current.status}" : 'Nenhuma imagem cadastrada',
              class: 'inline-hints'
            )
          ]
          if published&.image&.attached?
            details << f.template.image_tag(
              url_for(published.image),
              alt: "Prévia do banner #{slot}",
              style: 'display:block;max-width:100%;height:auto;max-height:85px;object-fit:contain;margin:8px 0;'
            )
          end
          if draft && published
            details << f.template.content_tag(:p, 'Banner publicado preservado durante a revisão.',
                                              class: 'inline-hints')
          end
          if slot <= limit
            details << f.template.link_to(
              "Enviar ou substituir banner #{slot}",
              new_admin_company_hero_slide_path(company_id: f.object.id, slot: slot),
              class: 'button',
              style: 'display:inline-block;margin-top:8px;'
            )
          else
            details << f.template.content_tag(:p, 'Slot bloqueado pelo plano.', class: 'inline-hints')
          end

          f.template.content_tag(
            :div,
            f.template.safe_join(details),
            style: 'flex:1 1 210px;min-width:180px;padding:12px;border:1px solid #e2e8f0;border-radius:10px;background:#fff;'
          )
        end

        # ActiveAdmin form capture does not automatically render raw SafeBuffers.
        # text_node explicitly inserts the slot cards/links into the form's content tree.
        text_node(
          f.template.content_tag(
            :li,
            f.template.content_tag(
              :div,
              f.template.safe_join(cards),
              style: 'display:flex;flex-wrap:wrap;gap:12px;margin:12px 0;'
            ),
            class: 'input hero-slide-slots'
          )
        )
        text_node(
          f.template.content_tag(
            :li,
            f.template.link_to(
              'Ver todas as revisões e aprovar banners',
              admin_company_hero_slides_path(q: { company_id_eq: f.object.id }),
              class: 'button'
            ),
            class: 'input'
          )
        )
        if limit.zero?
          text_node(
            f.template.content_tag(:li, 'Ative o recurso e defina a quantidade em Planos antes de enviar imagens.',
                                   class: 'input inline-hints')
          )
        end
      else
        para 'Salve a empresa antes de configurar seus banners institucionais.', class: 'inline-hints'
      end
    end

    f.inputs 'CTAs' do
      f.input :whatsapp_enabled, as: :boolean, label: 'Ativar botão WhatsApp'
      f.input :whatsapp_url, label: 'URL do WhatsApp (ex: https://wa.me/...)'
    end

    f.inputs 'Coleta de Avaliações' do
      f.input :voice_review_cta_enabled, as: :boolean,
              label: 'Exibir "Deixe sua avaliação pelo WhatsApp"',
              hint: 'Canal oficial do Avalia Solar, independente do WhatsApp comercial. Exige WAHA e avaliações por voz habilitados.'
    end

    if f.object.respond_to?(:whatsapp_button_style_json)
      f.inputs 'WhatsApp – Estilos do Botão' do
        styles = f.object.whatsapp_button_style_json || {}
        f.input :variant, as: :select,
                          input_html: { name: 'company[whatsapp_button_style_json][variant]' },
                          collection: [%w[Sólido solid], %w[Contorno outline]],
                          include_blank: false,
                          selected: styles['variant'] || 'solid',
                          label: 'Estilo'
        f.input :bg_color, as: :string,
                           input_html: { type: 'color', name: 'company[whatsapp_button_style_json][bg_color]', value: styles['bg_color'] || '#16a34a' },
                           label: 'Cor de fundo'
        f.input :hover_bg_color, as: :string,
                                 input_html: { type: 'color', name: 'company[whatsapp_button_style_json][hover_bg_color]', value: styles['hover_bg_color'] || '#15803d' },
                                 label: 'Cor de fundo (hover)'
        f.input :text_color, as: :string,
                             input_html: { type: 'color', name: 'company[whatsapp_button_style_json][text_color]', value: styles['text_color'] || '#ffffff' },
                             label: 'Cor do texto'
        f.input :border_color, as: :string,
                               input_html: { type: 'color', name: 'company[whatsapp_button_style_json][border_color]', value: styles['border_color'] || '#16a34a' },
                               label: 'Cor da borda'
        f.input :icon_color, as: :string,
                             input_html: { type: 'color', name: 'company[whatsapp_button_style_json][icon_color]', value: styles['icon_color'] || '#ffffff' },
                             label: 'Cor do ícone'
        f.input :rounded_px, as: :number,
                             input_html: { name: 'company[whatsapp_button_style_json][rounded_px]', value: styles['rounded_px'] || 12, min: 0, max: 32 },
                             label: 'Arredondamento (px)'
      end
    end

    if Company.column_names.include?('plan_id') || Company.column_names.include?('plan_status')
      f.inputs 'Plano' do
        if Company.column_names.include?('plan_id')
          f.input :plan_id, as: :select, collection: Plan.all.map { |p| [p.name, p.id] }, include_blank: true
        end
        if Company.column_names.include?('plan_status')
          f.input :plan_status, as: :select, collection: %w[active inactive trial expired]
        end

        if f.object.persisted?
          access = f.object.feature_access || {}
          enabled_count = access.values.count { |entry| entry['state'] == 'enabled' }
          locked_count = access.values.count { |entry| entry['state'] == 'locked' }
          hidden_count = access.values.count { |entry| entry['state'] == 'hidden' }

          f.template.concat(
            f.template.content_tag(:div, class: 'admin-plan-preview') do
              f.template.safe_join(
                [
                  f.template.content_tag(:p, "Tier resolvido: #{f.object.inferred_plan_tier}", class: 'inline-hints'),
                  f.template.content_tag(
                    :p,
                    "Enabled: #{enabled_count} | Locked: #{locked_count} | Hidden: #{hidden_count}",
                    class: 'inline-hints'
                  )
                ]
              )
            end
          )
        end
      end
    end

    if Company.column_names.include?('social_proof_enabled')
      f.inputs 'Configuracoes de Prova Social' do
        f.input :social_proof_enabled,
                as: :boolean,
                label: 'Habilitar prova social real'
        f.template.concat(
          f.template.content_tag(
            :p,
            'Disponivel apenas para empresas com plano pago elegivel.'
          )
        )
      end

      f.inputs 'Configurações de Avaliações Setoriais' do
        f.input :sector_ratings_enabled,
                as: :boolean,
                label: 'Habilitar perguntas customizadas para avalição setorial'
        f.has_many :company_sector_questions, allow_destroy: true, new_record: 'Adicionar pergunta' do |q|
          q.input :prompt
          q.input :weight
          q.input :order
          q.input :enabled
        end
      end
    end

    f.inputs 'FAQ da Empresa' do
      f.has_many :company_faqs, allow_destroy: true, new_record: 'Adicionar FAQ' do |cf|
        cf.input :question
        cf.input :answer
        cf.input :status, as: :select, collection: CompanyFaq.statuses.keys
        cf.input :position
      end
    end

    f.inputs 'Membros da Empresa' do
      f.has_many :company_members, allow_destroy: true, heading: false, new_record: 'Adicionar Membro' do |m|
        m.input :user, collection: User.where(role: 'company').order(:name)
        m.input :role, as: :select, collection: CompanyMember.roles.keys
      end
    end

    f.inputs 'Categories' do
      f.input :categories, as: :select, multiple: true, input_html: { class: 'select2-input' },
                           collection: Category.all.order(:name)
    end

    f.inputs 'Gestão de Selos, Verificação & Badges' do
      f.input :verified, label: 'Empresa Verificada (Ativa Selo Verde no Perfil)', hint: '💡 Ativa a tag visual. Para exibir publicamente, o Plano da empresa também deve liberar a funcionalidade verified_product (Ex: Plano Pro).'
      f.input :featured, label: 'Empresa em Destaque (Ativa Insígnia DESTAQUE PREMIUM)', hint: '💡 [Legado] Ativa a tag de topo. Para gerenciar agendamentos comerciais com vigência, estado e rotação, utilize Placements de Recomendação.'
      f.input :badges, as: :check_boxes, label: 'Medalhas & Reconhecimentos Globais da Plataforma', collection: Badge.active.order(:name)
    end

    f.inputs 'Botoes Personalizados' do
      f.has_many :company_buttons, allow_destroy: true, heading: false, sortable: :position, sortable_start: 1 do |cb|
        cb.input :label, label: 'Texto do Botão'
        cb.input :url, label: 'URL de Destino'
        cb.input :button_type, as: :select,
                               collection: [['Primário (Azul)', 'primary'], ['WhatsApp (Verde)', 'whatsapp'], ['Secundário (Outline)', 'secondary'], ['Custom', 'custom']], include_blank: false
        cb.input :active, label: 'Ativo'
      end
    end

    f.inputs 'Configuração do ICP (Ideal Customer Profile)', class: 'icp-compact-section inputs', for: [:company_icp_profile, f.object.company_icp_profile || f.object.build_company_icp_profile] do |icp|
      icp.template.concat('
        <style>
          .icp-grid-row-2 {
            display: grid !important;
            grid-template-columns: 1fr 1fr !important;
            gap: 20px !important;
            align-items: start !important;
          }
          .icp-grid-row-3 {
            display: grid !important;
            grid-template-columns: 1fr 1fr 1fr !important;
            gap: 15px !important;
            align-items: start !important;
          }
          .icp-toggles-col {
            display: flex !important;
            flex-direction: column !important;
            gap: 8px !important;
            justify-content: center !important;
            padding-top: 15px !important;
          }
          .icp-toggles-col li {
            padding: 0 !important;
            margin: 0 !important;
            list-style: none !important;
          }
          .icp-chips-group fieldset.choices {
            border: none !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          .icp-chips-group fieldset.choices legend.label {
            display: block !important;
            font-size: 11px !important;
            font-weight: 700 !important;
            text-transform: uppercase !important;
            letter-spacing: 0.04em !important;
            color: #8a92a3 !important;
            margin-bottom: 8px !important;
            border-bottom: none !important;
          }
          .icp-chips-group ol.choices-group {
            display: flex !important;
            flex-wrap: wrap !important;
            gap: 8px !important;
            list-style: none !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          .icp-chips-group ol.choices-group li.choice {
            margin: 0 !important;
            padding: 0 !important;
          }
          .icp-chips-group ol.choices-group li.choice label {
            display: inline-flex !important;
            align-items: center !important;
            padding: 6px 12px !important;
            border-radius: 20px !important;
            border: 1px solid #d7dce3 !important;
            font-size: 12.5px !important;
            color: #4b5567 !important;
            background: #fbfcfd !important;
            cursor: pointer !important;
            transition: all 0.12s ease !important;
            user-select: none !important;
            font-weight: 500 !important;
            line-height: 1 !important;
          }
          .icp-chips-group ol.choices-group li.choice label input[type="checkbox"] {
            margin-right: 6px !important;
            accent-color: #3b82f6 !important;
          }
          .icp-chips-group ol.choices-group li.choice label:has(input:checked) {
            background: #eaf1ff !important;
            border-color: #3b82f6 !important;
            color: #1451c9 !important;
            font-weight: 600 !important;
          }
          .icp-states-wrapper {
            margin-top: 15px !important;
          }
          .icp-states-details {
            border: 1px solid #d7dce3 !important;
            border-radius: 8px !important;
            background: #fbfcfd !important;
            margin-top: 10px !important;
          }
          .icp-states-details.disabled {
            opacity: 0.4 !important;
            pointer-events: none !important;
          }
          .icp-states-summary {
            cursor: pointer !important;
            padding: 10px 14px !important;
            font-weight: 600 !important;
            font-size: 13px !important;
            color: #1a2233 !important;
            outline: none !important;
            display: flex !important;
            align-items: center !important;
            justify-content: space-between !important;
            user-select: none;
          }
          .icp-states-summary::-webkit-details-marker {
            display: none !important;
          }
          .icp-states-details ol.choices-group {
            display: grid !important;
            grid-template-columns: repeat(4, 1fr) !important;
            gap: 8px 12px !important;
            padding: 12px 14px !important;
            list-style: none !important;
            border-top: 1px solid #e5e8ec !important;
            margin: 0 !important;
          }
          .icp-states-details ol.choices-group li.choice {
            display: flex !important;
            align-items: center !important;
            font-size: 12.5px !important;
            color: #3a4356 !important;
          }
          .icp-states-details ol.choices-group li.choice label {
            display: flex !important;
            align-items: center !important;
            gap: 6px !important;
            font-weight: 500 !important;
            cursor: pointer !important;
          }
          .icp-compact-section li.select select,
          .icp-compact-section li.string input,
          .icp-compact-section li.numeric input {
            width: 100% !important;
            height: 34px !important;
            border: 1px solid #d7dce3 !important;
            border-radius: 7px !important;
            padding: 0 10px !important;
            font-size: 13px !important;
            color: #1a2233 !important;
            background: #fbfcfd !important;
            box-shadow: none !important;
          }
          .icp-compact-section li.select select:focus,
          .icp-compact-section li.string input:focus,
          .icp-compact-section li.numeric input:focus {
            outline: none !important;
            border-color: #3b82f6 !important;
            background: #fff !important;
          }
        </style>
      '.html_safe)
      icp.template.concat('<div class="icp-grid-row-2">'.html_safe)
      icp.input :strictness_level, as: :select, collection: CompanyIcpProfile::STRICTNESS_LEVELS, include_blank: false, label: 'Nível de Rigor do Match'
      icp.template.concat('<div class="icp-toggles-col">'.html_safe)
      icp.input :auto_reject_out_of_icp, label: 'Rejeitar Automaticamente fora do ICP (Recurso Pago)'
      icp.input :notify_only_high_match, label: 'Notificar Apenas Leads de Alto Match (Recurso Pago)'
      icp.template.concat('</div></div>'.html_safe)
      icp.template.concat('<div class="icp-grid-row-3">'.html_safe)
      icp.input :min_monthly_bill, label: 'Conta de Energia Mensal Mínima (R$)'
      icp.input :max_monthly_bill, label: 'Conta de Energia Mensal Máxima (R$)'
      icp.input :min_system_kwp, label: 'Potência Mínima do Sistema (kWp)'
      icp.template.concat('</div>'.html_safe)
      icp.input :min_ev_chargers_count, label: 'Mínimo de Carregadores EV (Quantidade)'
      icp.input :target_audiences, as: :check_boxes, collection: CompanyIcpProfile::TARGET_AUDIENCES, label: 'Segmentos / Públicos-Alvo', wrapper_html: { class: 'icp-chips-group' }
      icp.input :preferred_roof_types, as: :check_boxes, collection: CompanyIcpProfile::ROOF_TYPES.map { |r| [r.humanize, r] }, label: 'Tipos de Telhado Preferidos', wrapper_html: { class: 'icp-chips-group' }
      icp.input :ev_charger_types, as: :check_boxes, collection: CompanyIcpProfile::EV_CHARGER_TYPES.map { |e| [e.humanize, e] }, label: 'Tipos de Carregadores EV Preferidos', wrapper_html: { class: 'icp-chips-group' }
      icp.template.concat('<div class="icp-states-wrapper">'.html_safe)
      icp.input :nationwide, label: 'Cobertura Nacional', wrapper_html: { class: 'icp-nationwide-checkbox' }
      icp.template.concat('
        <details class="icp-states-details" open>
          <summary class="icp-states-summary">
            <span>Estados Atendidos (Clique para expandir/minimizar)</span>
            <span class="chevron">▼</span>
          </summary>
      '.html_safe)
      icp.input :target_states, as: :check_boxes, collection: brazil_states.map { |name, code| [name, code] }, label: false
      icp.template.concat('</details></div>'.html_safe)
      icp.input :target_cities_raw, as: :string, label: 'Cidades Atendidas (separadas por vírgula)', placeholder: 'Ex: São Paulo, Campinas, Santos'
      icp.template.concat('
        <script>
          (function() {
            function setupIcpNationwide() {
              const nationwideCheckbox = document.querySelector(".icp-nationwide-checkbox input[type=\'checkbox\']");
              const statesDetails = document.querySelector(".icp-states-details");
              if (!nationwideCheckbox || !statesDetails) return;
              function updateStatesState() {
                if (nationwideCheckbox.checked) {
                  statesDetails.classList.add("disabled");
                  statesDetails.querySelectorAll("input[type=\'checkbox\']").forEach(function(el) {
                    el.disabled = true;
                  });
                } else {
                  statesDetails.classList.remove("disabled");
                  statesDetails.querySelectorAll("input[type=\'checkbox\']").forEach(function(el) {
                    el.disabled = false;
                  });
                }
              }
              nationwideCheckbox.addEventListener("change", updateStatesState);
              updateStatesState();
            }
            if (document.readyState === "loading") {
              document.addEventListener("DOMContentLoaded", setupIcpNationwide);
            } else {
              setupIcpNationwide();
            }
            document.addEventListener("turbolinks:load", setupIcpNationwide);
            document.addEventListener("ajaxComplete", setupIcpNationwide);
          })();
        </script>
      '.html_safe)
    end

    f.actions
  end

  show do
    panel 'Empresa 360' do
      overview_tabs = [
        ['Resumo', admin_company_path(resource)],
        ['Perfil', edit_admin_company_path(resource)],
        ['Produtos', admin_company_products_path(q: { company_id_eq: resource.id })],
        ['Projetos', admin_company_projects_path(q: { company_id_eq: resource.id })],
        ['Serviços', admin_company_services_path(q: { company_id_eq: resource.id })],
        ['Materiais', materials_admin_company_path(resource)],
        ['FAQs', admin_company_faqs_path(q: { company_id_eq: resource.id })],
        ['Financiamento', admin_company_financing_profiles_path(q: { company_id_eq: resource.id })],
        ['Membros', admin_company_members_path(q: { company_id_eq: resource.id })],
        ['Solicitações', admin_company_access_requests_path(q: { company_id_eq: resource.id })],
        ['Perguntas setoriais', admin_company_sector_questions_path(q: { company_id_eq: resource.id })]
      ]

      attributes_table_for resource do
        row('Empresa') { |company| company.name }
        row('Slug') { |company| company.slug }
        row('Status') { |company| status_tag company.status }
        row('Verificada') { |company| status_tag(company.verified? ? 'Sim' : 'Não') }
        row('Localização') { |company| [company.city, company.state].compact.join(', ') }
        row('Atualizada em') { |company| l(company.updated_at, format: :long) }
      end

      div class: 'company-360-tabs', style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;' do
        overview_tabs.each_with_index do |(label, path), index|
          link_to label, path, class: "button #{index.zero? ? 'primary' : ''}"
        end
        nil
      end
    end

    overview = CompanyAdminOverviewQuery.new(resource).call
    panel 'Resumo operacional' do
      columns do
        column { para "Produtos ativos: #{overview[:active_products]}" }
        column { para "Projetos publicados: #{overview[:published_projects]}" }
        column { para "Serviços: #{overview[:services]}" }
        column { para "Materiais: #{overview[:materials]}" }
        column { para "FAQs: #{overview[:faqs]}" }
        column { para "Membros: #{overview[:members]}" }
        column { para "Solicitações pendentes: #{overview[:pending_access_requests]}" }
        column { para "Leads últimos 30 dias: #{overview[:recent_leads]}" }
        column { para "Campanhas ativas: #{overview[:active_campaigns]}" }
        column { para "Avaliação média: #{overview[:average_rating]}" }
      end
    end

    panel 'Perfil público no Comparador' do
      para 'Dados comerciais da empresa, não verificados pela plataforma salvo indicação específica.'
      attributes_table_for resource do
        [
          ['Prazo do orçamento', :quote_turnaround],
          ['Visita técnica', :technical_visit],
          ['Financiamento', :financing_availability],
          ['Instalação', :installation_terms],
          ['Manutenção', :maintenance_availability],
          ['Pós-venda', :after_sales_support],
          ['Equipe', :installation_team],
          ['Acompanhamento', :system_monitoring]
        ].each do |label, field|
          row(label) { |company| company.comparison_profile[field].presence || 'Não informado' }
        end
        row('Garantia') do |company|
          profile = company.comparison_profile
          years = profile[:warranty_years]
          if years.present?
            "#{years} ano(s) — #{profile[:warranty_confirmed] ? 'Confirmada pela empresa' : 'Não confirmada'}"
          else
            'Não informado'
          end
        end
      end
    end

    panel 'Moderation Details' do
      attributes_table_for resource do
        row :moderation_status do |company|
          status_tag company.moderation_status, class: "status_#{company.moderation_status}"
        end
        row :submitted_at
        row :approved_at
        row :approved_by
        row :rejected_reason
      end
    end

    panel 'Analytics' do
      attributes_table_for resource do
        row :profile_views_count
        row :cta_clicks_count
        row :whatsapp_clicks_count
      end
    end

    panel 'Social Proof & Reviews 2.0' do
      # Calculate aggregates from reviews metadata cache
      # Map to hash explicitly to avoid nil issues
      stats = resource.reviews.approved.pluck(:metadata).map { |m| m || {} }
      total_reads = stats.sum { |m| m['read_count'].to_i }
      total_clicks = stats.sum { |m| m['cta_clicks'].to_i }

      attributes_table_for resource do
        row 'Total de Leituras de Mini Cases' do
          status_tag total_reads, class: 'info'
        end
        row 'Total de Cliques de Interesse (Review CTA)' do
          status_tag total_clicks, class: 'ok'
        end
        row 'Taxa de Conversão de Social Proof' do
          total_reads.positive? ? "#{(total_clicks.to_f / total_reads * 100).round(2)}%" : '0%'
        end
        row 'Score Médio de Prova Social' do
          resource.reviews.approved.average(:rating).to_f.round(2)
        end
      end
    end

    panel 'Configuração do ICP (Ideal Customer Profile)' do
      if resource.company_icp_profile.present?
        details class: 'icp-collapsible-details', open: true do
          summary style: 'cursor: pointer; font-weight: bold; padding: 6px 12px; outline: none; display: flex; align-items: center; gap: 8px; background: #f4f4f4; border: 1px solid #e2e2e2; border-radius: 4px; select-none: none;' do
            span '⚙️ Parâmetros Ativos de Qualificação (Clique para minimizar)'
          end
          
          div style: 'margin-top: 15px; border-top: 1px solid #e9e9e9; padding-top: 15px;' do
            attributes_table_for resource.company_icp_profile do
              row :strictness_level do |p|
                status_tag p.strictness_level, class: "status_#{p.strictness_level}"
              end
              row :auto_reject_out_of_icp do |p|
                status_tag (p.auto_reject_out_of_icp ? 'sim' : 'não'), class: (p.auto_reject_out_of_icp ? 'ok' : 'info')
              end
              row :notify_only_high_match do |p|
                status_tag (p.notify_only_high_match ? 'sim' : 'não'), class: (p.notify_only_high_match ? 'ok' : 'info')
              end
              row :min_monthly_bill do |p|
                number_to_currency(p.min_monthly_bill, unit: 'R$ ', separator: ',', delimiter: '.')
              end
              row :min_system_kwp do |p|
                "#{p.min_system_kwp} kWp" if p.min_system_kwp
              end
              row :min_ev_chargers_count
              row :target_audiences do |p|
                Array(p.target_audiences).join(', ')
              end
              row :preferred_roof_types do |p|
                Array(p.preferred_roof_types).join(', ')
              end
              row :ev_charger_types do |p|
                Array(p.ev_charger_types).join(', ')
              end
              row :nationwide do |p|
                status_tag (p.nationwide ? 'nacional' : 'regional'), class: (p.nationwide ? 'ok' : 'info')
              end
              row :target_states do |p|
                Array(p.target_states).join(', ')
              end
              row :target_cities do |p|
                Array(p.target_cities).join(', ')
              end
            end
          end
        end
      else
        div class: 'blank_slate_container' do
          span class: 'blank_slate' do
            'Esta empresa ainda não configurou as regras de ICP.'
          end
        end
      end
    end

    if Company.column_names.include?('effect')
      panel 'Visual Effect Preview' do
        div class: 'company-card admin-preview', 'data-controller': 'effect',
            'data-effect-active-value': resource.effect do
        end
      end
    end
    attributes_table do
      row :name
      row :cnpj
      row :email
      row :website
      row :phone
      row :whatsapp
      row :address
      row :state
      row :city
      row :working_hours
      row :payment_methods
      row :project_types do |company|
        if company.project_types.is_a?(Array)
          div style: 'display: flex; gap: 5px; flex-wrap: wrap;' do
            company.project_types.each do |pt|
              span pt, class: 'status_tag', style: 'background: #f0fdf4; color: #166534; border: 1px solid #bbf7d0;'
            end
          end
        else
          company.project_types
        end
      end
      row :services_offered do |company|
        services = Array(company.services_offered).select { |s| Company::SERVICES_OFFERED.include?(s) }
        if services.any?
          div style: 'display: flex; gap: 5px; flex-wrap: wrap;' do
            services.each do |service|
              span service, class: 'status_tag',
                            style: 'background: #eff6ff; color: #1e40af; border: 1px solid #bfdbfe;'
            end
          end
        else
          span 'Nenhum serviço selecionado ou válido', style: 'color: #999; font-style: italic;'
        end
      end
      row :featured
      row :verified
      row :social_proof_enabled if Company.column_names.include?('social_proof_enabled')
      row :status
      row :average_rating
      row :reviews_count
      row :categories do |company|
        company.categories.pluck(:name).join(', ')
      end
      row :badges do |company|
        div style: 'display: flex; gap: 10px; flex-wrap: wrap;' do
          company.badges.each do |badge|
            if badge.image.attached?
              div title: badge.name do
                image_tag url_for(badge.image), style: 'height: 40px; width: auto;'
              end
            else
              span badge.name
            end
          end
        end
      end
      row :banner do |company|
        if company.banner.attached?
          begin
            image_tag(url_for(company.banner), style: 'max-width: 300px')
          rescue StandardError
            content_tag(:span, 'Banner anexado, mas preview indisponivel')
          end
        else
          content_tag(:span, 'Sem banner')
        end
      end
      row :logo do |company|
        if company.logo.attached?
          begin
            image_tag(url_for(company.logo), style: 'max-width: 200px')
          rescue StandardError
            content_tag(:span, 'Logo anexado, mas preview indisponivel')
          end
        else
          content_tag(:span, 'Sem logo')
        end
      end
      row :verified_badge do |company|
        if company.verified_badge.attached?
          begin
            image_tag(url_for(company.verified_badge), style: 'max-width: 100px')
          rescue StandardError
            content_tag(:span, 'Selo anexado, mas preview indisponivel')
          end
        else
          content_tag(:span, 'Sem selo customizado')
        end
      end
    end

    panel 'Coverage & Certifications' do
      columns do
        column do
          attributes_table_for resource do
            row :coverage_states
            row :coverage_cities
          end
        end
        column do
          attributes_table_for resource do
            row :certifications do |c|
              simple_format(c.certifications) if c.certifications.present?
            end
            row :awards do |c|
              simple_format(c.awards) if c.awards.present?
            end
            row :partner_brands do |c|
              simple_format(c.partner_brands) if c.partner_brands.present?
            end
          end
        end
      end
    end

    panel 'Galeria' do
      columns do
        column do
          panel 'Imagens' do
            if resource.media_assets.attached?
              ul do
                resource.media_assets.each do |img|
                  li do
                    image_tag(url_for(img), style: 'max-width: 120px; height: auto;')
                  rescue StandardError
                    content_tag(:span, 'Preview indisponivel')
                  end
                end
              end
            else
              status_tag 'Sem imagens'
            end
          end
        end
        column do
          panel 'Vídeos' do
            vids = resource.company_videos.where(status: 'published')
            if vids.any?
              ul do
                vids.each do |v|
                  li do
                    if v.thumbnail_url.present?
                      span(image_tag(v.thumbnail_url, style: 'max-width: 120px; height: auto;'))
                    end
                    text_node " #{v.provider} – #{v.video_id}"
                  end
                end
              end
            else
              status_tag 'Sem vídeos'
            end
          end
        end
      end
    end

    panel 'Produtos' do
      table_for resource.products do
        column :id
        column :name
        column :price
        column :created_at
        column 'Ações' do |product|
          links = []
          links << link_to('Ver', admin_product_path(product))
          links << link_to('Editar', edit_admin_product_path(product))
          safe_join(links, ' | ')
        end
      end
      div class: 'mt-2' do
        link_to 'Adicionar Produto', new_admin_product_path(company_id: resource.id), class: 'button'
      end
    end

    panel 'Histórico de Alterações' do
      table_for resource.versions.reorder(created_at: :desc).limit(10) do
        column :event
        column :whodunnit do |v|
          if v.whodunnit
            user = User.find_by(id: v.whodunnit)
            user ? link_to(user.name, admin_user_path(user)) : v.whodunnit
          end
        end
        column :created_at
        column :changes do |v|
          v.changeset.map { |k, val| "#{k}: #{val[0]} -> #{val[1]}" }.join('<br>').html_safe if v.changeset
        end
        column :actions do |v|
          if v.event == 'update'
            link_to 'Rollback', rollback_admin_company_path(resource, version_id: v.id), method: :put,
                                                                                         data: { confirm: 'Deseja reverter para esta versão?' }
          end
        end
      end
    end

    active_admin_comments
  end

  member_action :rollback, method: :put do
    version = PaperTrail::Version.find(params[:version_id])
    if version.reify.save
      redirect_to resource_path, notice: "Empresa revertida para a versão de #{version.created_at}"
    else
      redirect_to resource_path, alert: 'Falha ao reverter versão.'
    end
  end

  filter :name
  filter :state
  filter :city
  filter :featured
  filter :verified
  filter :status
  filter :created_at
  filter :categories

  index do
    selectable_column
    id_column
    column :name
    column :cnpj
    column :state
    column :city
    column :status do |company|
      status_tag company.status
    end
    column :priority_score
    column :rating_avg
    column :reviews_count
    column :leads_count
    column :moderation_status do |company|
      status_tag company.moderation_status, class: "status_#{company.moderation_status}"
    end
    column :featured
    column :verified
    if Company.column_names.include?('effect')
      column(:effect) do |company|
        status_tag(company.effect ? 'On' : 'Off',
                   class: company.effect ? 'ok' : 'warning')
      end
    end
    column :plan_status if Company.column_names.include?('plan_status')
    column :plan if Company.reflect_on_association(:plan)
    column :created_at
    actions
  end

  scope('Pendentes') { |scope| scope.where(status: 'pending') }

  member_action :approve, method: :put do
    # Public WhatsApp and web applicants follow the same reviewed claim flow.
    # Approval alone never activates an owner whose mailbox is unconfirmed.
    pending_claims = resource.company_access_requests.pending.order(:requested_at, :id)
    if pending_claims.count > 1
      redirect_to resource_path(resource), alert: 'Existem múltiplas solicitações. Analise cada titularidade individualmente.' and return
    end

    pending_claim = pending_claims.first
    if pending_claim
      CompanyClaims::DecideRequest.call(
        request: pending_claim,
        admin: current_admin_user,
        note: 'Cadastro da empresa analisado pelo ActiveAdmin'
      )
      resource.reload
      if resource.active_status?
        begin
          CompanyMailer.registration_approved(resource).deliver_later
        rescue StandardError => e
          Rails.logger.warn("[Admin::Companies] approval email failed company_id=#{resource.id} error=#{e.class}")
        end
        redirect_to resource_path(resource), notice: 'Empresa e titularidade aprovadas. Acesso liberado após e-mail confirmado.'
      else
        redirect_to resource_path(resource), notice: 'Solicitação analisada. Aguardando a confirmação do e-mail do responsável.'
      end
    else
      unverified_claim = resource.company_access_requests.approved.includes(:user).any? do |claim|
        !claim.user&.confirmed? ||
          !resource.company_members.active.where(role: :owner, user_id: claim.user_id).exists?
      end
      if unverified_claim
        redirect_to resource_path(resource), alert: 'A titularidade está aprovada, mas o e-mail ou vínculo de proprietário ainda está pendente.' and return
      end

      # Preserve legacy/manual company approval, but fail closed if an owner
      # is not yet verified. Pending members are activated only after proof.
      owner_member = resource.company_members.find_by(role: :owner)
      if owner_member&.user && !owner_member.user.confirmed?
        redirect_to resource_path(resource), alert: 'Confirme o e-mail do proprietário antes de ativar a empresa.' and return
      end

      resource.transaction do
        raise ActiveRecord::RecordInvalid, resource unless resource.approve!(current_admin_user)
        resource.update!(status: 'active')
        if owner_member&.user
          owner_member.user.update!(status: 'active', approved_by_admin: true)
          owner_member.update!(status: :active) if owner_member.pending?
        end
      end

      begin
        CompanyMailer.registration_approved(resource).deliver_later
      rescue StandardError => e
        Rails.logger.warn("[Admin::Companies] approval email failed company_id=#{resource.id} error=#{e.class}")
      end
      redirect_to resource_path(resource), notice: 'Empresa aprovada com sucesso.'
    end
  rescue ActiveRecord::RecordInvalid => e
    redirect_to resource_path(resource), alert: "Não foi possível aprovar: #{e.record.errors.full_messages.join(', ')}"
  rescue Pundit::NotAuthorizedError
    redirect_to resource_path(resource), alert: 'Não autorizado a aprovar esta titularidade.'
  end

  member_action :reject, method: :put do
    # Simple rejection without reason for button click, or redirect to a form
    # Here we just reject. If reason is needed, we should probably have a form.
    # For now, let's assume rejection is generic or pass a param.
    # If the user wants a reason, we need an input.
    # We can use a simple input dialog via JS or a separate page.
    # Given the complexity, let's just reject.
    # User asked for: "Sistema de aprovação/reprovação com campo para justificativa"
    # ActiveAdmin doesn't support input in member_action easily without custom page.
    # We will just update status to blocked/rejected and maybe send a generic reason or "Motivo não informado".

    # Better approach: Redirect to a form or use input.
    # Let's try to grab a reason if passed, otherwise default.

    reason = params[:reason].presence || 'Informações inconsistentes'
    resource.transaction do
      raise ActiveRecord::RecordInvalid, resource unless resource.reject!(current_admin_user, reason)

      resource.update!(status: 'blocked') # or inactive
    end

    begin
      CompanyMailer.registration_rejected(resource, reason).deliver_later
    rescue StandardError => e
      Rails.logger.error("[Admin::Companies] registration_rejected failed company_id=#{resource.id} error=#{e.class} #{e.message}")
      flash[:alert] = 'Empresa reprovada, mas nao foi possivel enfileirar o email.'
    end
    redirect_to resource_path(resource), notice: 'Empresa reprovada. E-mail enviado.'
  rescue ActiveRecord::RecordInvalid => e
    redirect_to resource_path(resource), alert: "Não foi possível reprovar: #{e.record.errors.full_messages.join(', ')}"
  end

  action_item :approve, only: :show do
    if resource.status == 'pending'
      link_to 'Aprovar Cadastro', approve_admin_company_path(resource), method: :put, class: 'member_link'
    end
  end

  action_item :reject, only: :show do
    if resource.status == 'pending'
      # Using a simple prompt for reason via javascript would be ideal but hard in pure ruby
      # We will just link to the action
      link_to 'Reprovar Cadastro',
              reject_admin_company_path(resource),
              method: :put,
              class: 'member_link js-reject-company',
              data: {
                behavior: 'reject-company',
                url: reject_admin_company_path(resource),
                prompt: 'Motivo da reprovação:'
              }
    end
  end

  controller do
    after_action :invalidate_public_profile_after_visual_asset_update, only: :update

    def scoped_collection
      super.includes(:categories, :plan)
    end

    def build_new_resource
      super.tap do |company|
        apply_creation_defaults(company)
      end
    end

    def find_resource
      param_id = params[:id].to_s
      scope = scoped_collection
      company = if param_id.match?(%r{\A\d+\z})
                  scope.find_by(id: param_id) || scope.find_by(slug: param_id)
                else
                  scope.find_by(slug: param_id) || scope.find_by(id: param_id)
                end

      return company if company

      raise ActiveRecord::RecordNotFound, "Company not found: #{param_id}"
    end

    def create
      apply_pending_status_param!
      super
    rescue ActiveRecord::RecordNotUnique => e
      Rails.logger.error("[Admin::Companies] Create conflict: #{e.class}: #{e.message}")
      flash[:error] = 'Não foi possível cadastrar: CNPJ ou slug já cadastrado.'
      redirect_to new_admin_company_path
    rescue StandardError => e
      Rails.logger.error("[Admin::Companies] Create failed: #{e.class}: #{e.message}")
      Rails.logger.error(e.backtrace.first(10).join("\n"))
      flash[:error] = "Erro ao cadastrar empresa: #{e.message}"
      redirect_to new_admin_company_path
    end

    def update
      # Verificar se há upload de arquivos
      has_file_uploads = params[:company] && (
        params[:company][:banner].present? ||
        params[:company][:logo].present? ||
        params[:company][:verified_badge].present? ||
        params[:company][:media_assets].present?
      )

      if has_file_uploads
        # Verificar se storage está configurado corretamente
        begin
          service = ActiveStorage::Blob.service
          # Tenta acessar o serviço para garantir que está configurado
          service.class.name
        rescue ArgumentError => e
          if e.message.include?('missing keyword')
            flash[:error] =
              'Credenciais do storage não configuradas. Configure SPACES_ACCESS_KEY_ID e SPACES_SECRET_ACCESS_KEY no .env ou use ACTIVE_STORAGE_SERVICE=local'
            redirect_to edit_admin_company_path(params[:id]) and return
          end
          raise
        end
      end

      super
    rescue ArgumentError => e
      unless e.message.include?('unable to sign request') || e.message.include?('missing keyword') || e.message.include?('credentials')
        raise
      end

      Rails.logger.error "[Upload Error] Missing storage credentials: #{e.message}"
      flash[:error] =
        'Erro de credenciais: Configure SPACES_ACCESS_KEY_ID e SPACES_SECRET_ACCESS_KEY ou use storage local'
      redirect_to edit_admin_company_path(params[:id])
    rescue StandardError => e
      Rails.logger.error "[Company Update Error] #{e.class}: #{e.message}"
      Rails.logger.error e.backtrace.first(10).join("\n")

      flash[:error] = "Erro ao atualizar empresa: #{e.message}"
      redirect_to edit_admin_company_path(params[:id])
    end

    def destroy
      company = find_resource

      if company.destroy
        redirect_to collection_path, notice: 'Empresa excluida com sucesso.'
      else
        errors = company.errors.full_messages.presence || ['existem dependencias vinculadas']
        redirect_to resource_path(company), alert: "Nao foi possivel excluir a empresa: #{errors.join(', ')}"
      end
    rescue ActiveRecord::RecordNotFound
      redirect_to collection_path, alert: 'Empresa nao encontrada.'
    rescue ActiveRecord::InvalidForeignKey => e
      Rails.logger.error("[Admin::Companies] Destroy failed for company_id=#{params[:id]}: #{e.class} #{e.message}")
      redirect_to collection_path, alert: 'Nao foi possivel excluir a empresa porque existem registros vinculados.'
    rescue StandardError => e
      Rails.logger.error("[Admin::Companies] Unexpected destroy error for company_id=#{params[:id]}: #{e.class} #{e.message}")
      redirect_to collection_path, alert: 'Erro inesperado ao excluir a empresa.'
    end

    private

    def apply_creation_defaults(company)
      return unless company.new_record?

      company.status = 'pending' if company.status.blank? || company.status == 'active'
      company.moderation_status ||= 'draft' if company.respond_to?(:moderation_status)
    end

    def apply_pending_status_param!
      company_params = params[:company]
      return unless company_params.respond_to?(:[]=)

      company_params[:status] = 'pending' if company_params[:status].blank?
    end

    def invalidate_public_profile_after_visual_asset_update
      visual_asset_uploaded = params[:company]&.slice(:banner, :logo, :verified_badge, :media_assets)&.values&.any?(&:present?)
      return unless visual_asset_uploaded
      return if flash[:error].present?

      PublicProfileRevalidationJob.perform_later(resource.id)
    rescue StandardError => e
      Rails.logger.error("[Admin::Companies] Failed to enqueue public profile revalidation company_id=#{resource&.id}: #{e.message}")
    end
  end

  batch_action :ativar, confirm: 'Ativar empresas selecionadas?' do |ids|
    activated = 0
    errors = []

    batch_action_collection.where(id: ids).find_each do |company|
      owner_member = company.company_members.find_by(role: :owner)
      if company.company_access_requests.pending.exists? ||
         (owner_member && (!owner_member.active? || !owner_member.user&.confirmed?))
        errors << "#{company.id}: existe titularidade pendente de aprovação e/ou e-mail."
        next
      end

      company.update!(status: 'active')
      activated += 1
    rescue ActiveRecord::RecordInvalid => e
      errors << "#{company.id}: #{e.record.errors.full_messages.join(', ')}"
    end

    notice = "Empresas ativadas: #{activated}"
    if errors.any?
      redirect_to collection_path, notice: notice, alert: errors.take(10).join(' | ')
    else
      redirect_to collection_path, notice: notice
    end
  end

  batch_action :reject_with_reason, form: {
    reason: :text
  }, confirm: 'Rejeitar empresas selecionadas?' do |ids, inputs|
    companies = batch_action_collection.where(id: ids)
    rejected = 0
    errors = []
    reason = inputs[:reason].presence || 'Informações inconsistentes'

    companies.find_each do |company|
      company.update!(status: 'blocked')
      CompanyMailer.registration_rejected(company, reason).deliver_later
      rejected += 1
    rescue ActiveRecord::RecordInvalid => e
      errors << "#{company.id}: #{e.record.errors.full_messages.join(', ')}"
    end

    notice = "#{rejected} empresas reprovadas."
    if errors.any?
      redirect_to collection_path, notice: notice, alert: errors.take(10).join(' | ')
    else
      redirect_to collection_path, notice: notice
    end
  end

  action_item :import_csv, only: :index do
    link_to 'Importar CSV', import_csv_form_admin_companies_path
  end

  collection_action :import_csv_form, method: :get do
    form_html = <<~HTML
      <div class="panel">
        <h3>Importar Empresas via CSV</h3>
        <form action="#{import_csv_admin_companies_path}" method="post" enctype="multipart/form-data">
          <input type="hidden" name="authenticity_token" value="#{form_authenticity_token}">
          <p>
            <input type="file" name="csv_file" accept=".csv" required>
          </p>
          <p>
            <button type="submit" class="button">Importar</button>
          </p>
        </form>
      </div>
    HTML
    render html: form_html.html_safe
  end

  collection_action :import_csv, method: :post do
    file = params[:csv_file]
    redirect_to admin_companies_path, alert: 'Arquivo não enviado.' and return if file.nil?

    created = 0
    updated = 0
    invalid = 0
    errors = []

    begin
      # Detectar delimitador (, ou ;) e lidar com BOM UTF-8
      first_line = begin
        File.open(file.path, 'r:bom|utf-8', &:readline)
      rescue StandardError
        ''
      end
      col_sep = first_line.count(';') > first_line.count(',') ? ';' : ','

      # Normalizador de cabeçalho: minúsculas, sem acentos, espaços viram underline
      header_converter = lambda do |header|
        ActiveSupport::Inflector.transliterate(header.to_s.strip.downcase).gsub(/[\s\-]+/, '_')
      end

      # Helper de parsing para arrays (JSON ou lista separada por vírgula)
      parse_list = lambda do |raw|
        next [] if raw.blank?

        str = raw.to_s.strip
        if str.start_with?('[') && str.end_with?(']')
          begin
            Array(JSON.parse(str)).map(&:to_s).map(&:strip).reject(&:blank?)
          rescue JSON::ParserError
            str[1..-2].split(',').map { |s| s.gsub(/["']/, '').strip }.reject(&:blank?)
          end
        else
          str.split(',').map { |s| s.gsub(/["']/, '').strip }.reject(&:blank?)
        end
      end

      # Localizar o plano gratuito de forma segura sem consultar colunas virtuais
      default_free_plan = begin
        Plan.where('LOWER(name) IN (?)', ['plano gratuito', 'gratuito', 'free', 'planfree']).first ||
          Plan.where('price = 0 OR price IS NULL').first ||
          Plan.all.find { |p| p.respond_to?(:tier) && p.tier.to_s.downcase == 'free' }
      rescue StandardError => e
        Rails.logger.warn("[ImportCSV] Falha ao localizar plano gratuito: #{e.message}")
        nil
      end

      CSV.foreach(file.path, headers: true, col_sep: col_sep, header_converters: header_converter, encoding: 'bom|utf-8').with_index(2) do |row, line_number|
        begin
          raw_name = row['name'] || row['nome'] || row['company_name'] || row['razao_social'] || row['nome_fantasia']
          name = raw_name.to_s.strip
          if name.blank?
            errors << "linha #{line_number}: nome ausente"
            invalid += 1
            next
          end

          raw_state = row['state'] || row['uf'] || row['sigla_uf'] || row['estado']
          raw_city = row['city'] || row['cidade'] || row['municipio']
          state = raw_state.to_s.strip.upcase
          city = raw_city.to_s.strip.gsub(/\s+/, ' ')

          if state.present? && !Locations::BrLocations.valid_state?(state)
            errors << "linha #{line_number}: estado inválido (#{state})"
            invalid += 1
            next
          end

          if city.present? && !Locations::BrLocations.valid_city?(state, city)
            errors << "linha #{line_number}: cidade inválida para o estado #{state} (#{city})"
            invalid += 1
            next
          end

          cnpj_raw = (row['cnpj'] || row['documento']).to_s.strip
          cnpj_digits = cnpj_raw.gsub(/\D/, '')
          email_raw = (row['email'] || row['e_mail']).to_s.strip
          email = email_raw.downcase.presence
          email_public = (row['email_public'] || row['email_publico'] || row['public_email']).to_s.strip.downcase.presence

          phone_raw = (row['phone'] || row['telefone']).to_s.strip
          phone_digits = phone_raw.gsub(/\D/, '')
          phone_digits = phone_digits.sub(/\A55/, '') if phone_digits.length > 11 && phone_digits.start_with?('55')
          phone = phone_digits.presence

          phone_alt_raw = (row['phone_alt'] || row['telefone_alt'] || row['telefone_secundario']).to_s.strip
          phone_alt_digits = phone_alt_raw.gsub(/\D/, '')
          phone_alt_digits = phone_alt_digits.sub(/\A55/, '') if phone_alt_digits.length > 11 && phone_alt_digits.start_with?('55')
          phone_alt = phone_alt_digits.presence

          whatsapp_raw = (row['whatsapp'] || row['whatsapp_number']).to_s.strip
          whatsapp_digits = whatsapp_raw.gsub(/\D/, '')
          whatsapp_digits = whatsapp_digits.sub(/\A55/, '') if whatsapp_digits.length > 11 && whatsapp_digits.start_with?('55')
          whatsapp = whatsapp_digits.presence

          whatsapp_enabled = %w[true 1 yes sim].include?((row['whatsapp_enabled'] || '').to_s.downcase) || whatsapp.present?
          whatsapp_url = (row['whatsapp_url'] || row['url_whatsapp']).to_s.strip.presence
          if whatsapp_enabled && whatsapp_url.blank? && (whatsapp.present? || whatsapp_raw.present?)
            num = whatsapp_raw.gsub(/\D/, '')
            whatsapp_url = "https://wa.me/#{num}" if num.present?
          end

          force_pending = cnpj_digits.blank? && email.blank? && !(name.present? && state.present? && city.present?)

          company =
            if cnpj_digits.present?
              Company.find_by(cnpj: cnpj_digits) || Company.find_by(cnpj: cnpj_raw) || Company.new(cnpj: cnpj_digits)
            elsif email.present?
              Company.find_by(email: email) || Company.new(email: email)
            elsif name.present? && state.present? && city.present?
              Company.find_by(name: name, state: state, city: city) || Company.new
            else
              Company.new
            end

          was_new = company.new_record?

          raw_status = row['status'].to_s.strip.downcase
          status = Company.statuses.key?(raw_status) ? raw_status : 'pending'
          if raw_status.present? && status == 'pending'
            errors << "linha #{line_number}: status inválido, definido como pending"
          end
          status = 'pending' if force_pending

          # Parsing de segmento seguro com sinônimos PT-BR e fila pending quando desconhecido (G12)
          segment_raw = ActiveSupport::Inflector.transliterate((row['segment'] || row['segmento']).to_s.strip.downcase)
          segment_aliases = {
            'integrador' => 'integrator', 'integradora' => 'integrator',
            'instalador' => 'installer', 'instaladora' => 'installer',
            'distribuidor' => 'distributor', 'distribuidora' => 'distributor',
            'financeira' => 'finance', 'financiamento' => 'finance',
            'mobilidade' => 'mobility', 'fornecedor' => 'supplier', 'fabricante' => 'supplier'
          }
          matched_segment = Company::SEGMENTS.find { |s| segment_raw.include?(s) } ||
                            segment_aliases.find { |alias_key, _| segment_raw.include?(alias_key) }&.last
          if segment_raw.present? && matched_segment.nil?
            status = 'pending'
            errors << "linha #{line_number}: segmento '#{segment_raw}' não reconhecido; mantida em pending"
          end
          segment = matched_segment || (company.persisted? ? company.segment.presence : nil) || 'supplier'

          # Normalizador flexível de tags contra as constantes válidas do modelo
          normalize_tag = lambda do |raw_items, valid_constants|
            raw_items.map do |item|
              clean_item = ActiveSupport::Inflector.transliterate(item.to_s.strip.downcase).gsub(/[\s\-_]+/, '')
              valid_constants.find do |valid|
                ActiveSupport::Inflector.transliterate(valid.to_s.downcase).gsub(/[\s\-_]+/, '') == clean_item
              end
            end.compact.uniq
          end

          project_types = normalize_tag.call(parse_list.call(row['project_types'] || row['tipos_projeto']), Company::PROJECT_TYPES)
          services_offered = normalize_tag.call(parse_list.call(row['services_offered'] || row['servicos_oferecidos']), Company::SERVICES_OFFERED)
          niche_tags = normalize_tag.call(parse_list.call(row['niche_tags'] || row['tags_nicho']), Company::NICHE_TAGS)
          equipment_brands = parse_list.call(row['equipment_brands'] || row['marcas_equipamentos'])

          founded_year_num = (row['founded_year'] || row['ano_fundacao']).to_s.gsub(/\D/, '').to_i
          founded_year = founded_year_num.positive? ? founded_year_num : nil

          slug = (row['slug'] || row['slug_url']).to_s.strip.presence || name.parameterize

          plan_raw = (row['plan'] || row['plano'] || row['plan_name'] || row['nome_plano'] || row['plan_tier'] || row['intent_tier']).to_s.strip.downcase
          target_plan = default_free_plan
          intent_tier = 'free'

          if plan_raw.present? && !plan_raw.include?('free') && !plan_raw.include?('gratuit') && !plan_raw.include?('planfree')
            target_plan = Plan.where('LOWER(name) = :p', p: plan_raw).first ||
                          Plan.all.find { |p| p.respond_to?(:tier) && p.tier.to_s.downcase == plan_raw } ||
                          default_free_plan
            intent_tier = (target_plan.respond_to?(:tier) && target_plan&.tier) || 'free'
          else
            target_plan = default_free_plan
            intent_tier = 'free'
          end

          attrs = {
            name: name,
            slug: slug,
            description: row['description'] || row['descricao'] || 'Empresa importada',
            website: (row['website'] || row['site']).to_s.strip.presence,
            phone: phone,
            phone_alt: phone_alt,
            address: (row['address'] || row['endereco']).to_s.strip.presence,
            state: state.presence,
            city: city.presence,
            cnpj: cnpj_digits.presence,
            email: email,
            email_public: email_public,
            whatsapp: whatsapp,
            whatsapp_enabled: whatsapp_enabled,
            whatsapp_url: whatsapp_url,
            instagram: row['instagram'].to_s.strip.presence,
            facebook: row['facebook'].to_s.strip.presence,
            linkedin: row['linkedin'].to_s.strip.presence,
            working_hours: (row['working_hours'] || row['horario_funcionamento']).to_s.strip.presence,
            founded_year: founded_year,
            coverage_states: (row['coverage_states'] || row['estados_atuacao']).to_s.strip.presence,
            latitude: (row['latitude'] || row['lat']).to_s.strip.presence,
            longitude: (row['longitude'] || row['lng'] || row['long']).to_s.strip.presence,
            languages: (row['languages'] || row['idiomas']).to_s.strip.presence,
            segment: segment,
            project_types: project_types,
            services_offered: services_offered,
            equipment_brands: equipment_brands,
            niche_tags: niche_tags,
            seo_title: (row['seo_title'] || row['titulo_seo']).to_s.strip.presence,
            meta_description: (row['meta_description'] || row['descricao_meta']).to_s.strip.presence,
            seo_description: (row['seo_description'] || row['descricao_seo']).to_s.strip.presence,
            seo_keywords: (row['seo_keywords'] || row['palavras_chave_seo']).to_s.strip.presence,
            cta_primary_label: row['cta_primary_label'].to_s.strip.presence,
            cta_primary_type: row['cta_primary_type'].to_s.strip.presence,
            cta_primary_url: row['cta_primary_url'].to_s.strip.presence,
            moderation_status: (row['moderation_status'] || 'approved').to_s.strip.downcase.presence,
            business_verification_status: (row['business_verification_status'] || 'verified').to_s.strip.downcase.presence,
            status: status,
            featured: %w[true 1 yes sim].include?((row['featured'] || '').to_s.downcase),
            verified: %w[true 1 yes sim].include?((row['verified'] || '').to_s.downcase)
          }

          attrs[:plan_id] = target_plan.id if target_plan && (Company.column_names.include?('plan_id') || company.respond_to?(:plan_id=))
          attrs[:plan_status] = 'active' if Company.column_names.include?('plan_status') || company.respond_to?(:plan_status=)
          attrs[:intent_tier] = intent_tier if Company.column_names.include?('intent_tier') || company.respond_to?(:intent_tier=)

          cats = parse_list.call(row['categories'] || row['categorias'] || row['categoria'])
          existing_categories = if cats.any?
            Category.where('LOWER(name) IN (:names) OR LOWER(seo_url) IN (:names)', names: cats.map(&:downcase)).to_a
          else
            []
          end

          missing_categories = cats.map(&:downcase) - existing_categories.map { |c| c.name.to_s.downcase } - existing_categories.map { |c| c.seo_url.to_s.downcase }
          errors << "linha #{line_number}: categorias ausentes: #{missing_categories.join(', ')}" if missing_categories.any?

          if existing_categories.empty?
            default_cat = Category.find_by(seo_url: 'energia-solar') || Category.find_by(name: 'Energia Solar') || Category.first
            existing_categories = [default_cat].compact if default_cat
          end

          safe_attrs = attrs.select { |k, _v| company.respond_to?("#{k}=") }
          company.assign_attributes(safe_attrs)
          company.plan = target_plan if target_plan && company.respond_to?(:plan=)

          if attrs[:status] == 'active' && !company.ready_for_activation?
            company.status = 'pending'
            errors << "linha #{line_number}: status active inválido (#{company.errors.full_messages.join(', ')}), definido como pending"
          end

          if company.save
            company.category_ids = existing_categories.map(&:id) if existing_categories.any?
            was_new ? created += 1 : updated += 1
          else
            errors << "linha #{line_number}: #{company.errors.full_messages.join(', ')}"
            invalid += 1
          end
        rescue StandardError => row_err
          errors << "linha #{line_number}: erro ao processar (#{row_err.message})"
          invalid += 1
        end
      end
    rescue CSV::MalformedCSVError => e
      redirect_to admin_companies_path, alert: "Arquivo CSV com formatação inválida: #{e.message}" and return
    rescue StandardError => e
      redirect_to admin_companies_path, alert: "Erro no processamento da importação: #{e.message}" and return
    end

    notice_msg = "Importação concluída: #{created} criadas, #{updated} atualizadas, #{invalid} inválidas"
    if errors.any?
      redirect_to admin_companies_path, notice: notice_msg, alert: errors.take(10).join(' | ')
    else
      redirect_to admin_companies_path, notice: notice_msg
    end
  end
end

