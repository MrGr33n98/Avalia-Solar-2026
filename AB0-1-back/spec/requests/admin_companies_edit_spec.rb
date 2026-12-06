require 'rails_helper'
require 'nokogiri'
require 'tempfile'

RSpec.describe 'Admin Companies Edit', type: :request do
  include Devise::Test::IntegrationHelpers

  let!(:admin_user) do
    AdminUser.find_or_create_by!(email: 'admin@example.com') do |admin|
      admin.password = 'password123'
      admin.password_confirmation = 'password123'
    end
  end

  let!(:plan) { create(:plan) }
  let!(:company) { create(:company, plan: plan, slug: 'test-company') }
  let!(:user_member) { create(:user, role: 'company') }

  before do
    sign_in admin_user
  end

  describe 'GET /admin/companies/:id/edit' do
    it 'loads edit page without errors for company without members' do
      get edit_admin_company_path(company)
      expect(response).to have_http_status(:success)
      expect(response.body).to include('Membros da Empresa')
    end

    it 'exposes three institutional banner slots with company-scoped upload links' do
      plan.update!(name: 'Plano Pro Hero', price: 1500,
                   features_json: PlanFeatureCatalog.defaults_for_tier('pro'))
      company.update!(plan: plan, plan_status: 'active')

      get edit_admin_company_path(company)
      expect(response).to have_http_status(:ok)
      page = Nokogiri::HTML(response.body)
      expect(page.text).to include('Carrossel institucional da Brand Page')
      expect(page.text).to include('Limite contratado: 3 de 3')
      upload_links = page.css('a').select { |link| link.text.include?('Enviar ou substituir banner') }
      expect(upload_links.size).to eq(3)
      [1, 2, 3].each do |slot|
        link = upload_links.find { |item| item.text.include?("banner #{slot}") }
        expect(link).to be_present
        parsed = URI.parse(link['href'])
        expect(parsed.path).to end_with('/admin/company_hero_slides/new')
        query = URI.decode_www_form(parsed.query.to_s).to_h
        expect(query).to include('company_id' => company.id.to_s, 'slot' => slot.to_s)
      end
    end

    it 'renders CNPJ field as optional' do
      get edit_admin_company_path(company)

      document = Nokogiri::HTML(response.body)
      cnpj_input = document.at_css('input#company_cnpj')

      expect(response).to have_http_status(:success)
      expect(cnpj_input).to be_present
      expect(cnpj_input['required']).to be_nil
    end

    it 'loads edit page without errors for company with members' do
      create(:company_member, company: company, user: user_member, role: :owner)

      get edit_admin_company_path(company)
      expect(response).to have_http_status(:success)
      expect(response.body).to include('Membros da Empresa')
      expect(Nokogiri::HTML(response.body).text).to include(user_member.display_name)
    end
  end

  describe 'PUT /admin/companies/:id/approve with pending company access' do
    it 'keeps the company and owner pending until the approved applicant confirms email' do
      company.update!(status: 'pending', moderation_status: 'pending_review')
      user_member.update!(status: :pending, role: 'company', approved_by_admin: false)
      user_member.update_columns(confirmed_at: nil)
      member = create(:company_member, company: company, user: user_member,
                       role: :owner, status: :pending)
      request = create(:company_access_request, company: company, user: user_member,
                        status: 'pending', message: 'Cadastro pelo aplicativo: titularidade pendente.')

      put approve_admin_company_path(company)

      expect(response).to redirect_to(admin_company_path(company))
      expect(request.reload.status).to eq('approved')
      expect(company.reload.status).to eq('pending')
      expect(member.reload.status).to eq('pending')
      expect(user_member.reload.approved_by_admin?).to be(true)
      expect(user_member.status).to eq('pending')

      user_member.confirm
      expect(user_member.reload).to be_confirmed
      expect(user_member).to be_active
      expect(company.reload.status).to eq('active')
      expect(member.reload.status).to eq('active')
    end

    it 'activates company and owner when a confirmed applicant is approved' do
      company.update!(status: 'pending', moderation_status: 'pending_review')
      user_member.update!(role: 'company', status: :active, approved_by_admin: false)
      user_member.update_columns(confirmed_at: Time.current)
      member = create(:company_member, company: company, user: user_member,
                       role: :owner, status: :pending)
      request = create(:company_access_request, company: company, user: user_member,
                        status: 'pending', message: 'Cadastro pelo aplicativo: titularidade pendente.')

      put approve_admin_company_path(company)

      expect(response).to redirect_to(admin_company_path(company))
      expect(request.reload.status).to eq('approved')
      expect(company.reload.status).to eq('active')
      expect(member.reload.status).to eq('active')
      expect(user_member.reload.approved_by_admin?).to be(true)
    end
  end

  describe 'GET /admin/companies/new' do
    it 'defaults the new company status to pending' do
      get new_admin_company_path

      document = Nokogiri::HTML(response.body)
      selected_status = document.at_css('#company_status option[selected]')&.[]('value')

      expect(response).to have_http_status(:success)
      expect(selected_status).to eq('pending')
    end
  end

  describe 'PATCH /admin/companies/:id' do
    it 'allows adding a member via nested form' do
      patch admin_company_path(company), params: {
        company: {
          company_members_attributes: {
            '0' => {
              user_id: user_member.id,
              role: 'owner'
            }
          }
        }
      }

      expect(response).to redirect_to(admin_company_path(company))
      expect(company.company_members.count).to eq(1)
      expect(company.company_members.first.user_id).to eq(user_member.id)
    end

    it 'uploads logo, banner and media assets successfully' do
      logo_file = Tempfile.new(['logo', '.svg'])
      banner_file = Tempfile.new(['banner', '.svg'])
      media_file = Tempfile.new(['media', '.svg'])
      svg_content = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="400"><rect width="1200" height="400"/></svg>'

      [logo_file, banner_file, media_file].each do |file|
        file.binmode
        file.write(svg_content)
        file.rewind
      end

      patch admin_company_path(company), params: {
        company: {
          logo: Rack::Test::UploadedFile.new(logo_file.path, 'image/svg+xml'),
          banner: Rack::Test::UploadedFile.new(banner_file.path, 'image/svg+xml'),
          media_assets: [Rack::Test::UploadedFile.new(media_file.path, 'image/svg+xml')]
        }
      }

      expect(response).to redirect_to(admin_company_path(company))
      company.reload
      expect(company.logo).to be_attached
      expect(company.banner).to be_attached
      expect(company.media_assets).to be_attached
    ensure
      [logo_file, banner_file, media_file].each do |file|
        file&.close
        file&.unlink
      end
    end

    it 'allows updating company with blank CNPJ' do
      company.update_column(:cnpj, '11222333000181')

      patch admin_company_path(company), params: {
        company: {
          cnpj: '',
          description: 'Descricao atualizada sem cnpj'
        }
      }

      expect(response).to redirect_to(admin_company_path(company))
      expect(company.reload.cnpj).to be_blank
    end

    it 'allows setting verified without CNPJ' do
      patch admin_company_path(company), params: {
        company: {
          verified: true,
          cnpj: '',
          description: 'Empresa verificada sem cnpj'
        }
      }

      expect(response).to redirect_to(admin_company_path(company))
      expect(company.reload.verified).to be(true)
      expect(company.reload.cnpj).to be_blank
    end

    it 'allows updating from the full ActiveAdmin form payload with blank CNPJ' do
      category = create(:category)

      patch admin_company_path(company), params: {
        company: {
          name: company.name,
          description: 'Descricao atualizada com payload completo',
          moderation_status: 'approved',
          rejected_reason: '',
          status: 'active',
          featured: '1',
          verified: '1',
          sponsored: '0',
          priority_score: '0',
          active_admin: '0',
          effect: '1',
          email: 'cliente@empresa.com',
          email_public: 'cliente@empresa.com',
          phone: '2139008070',
          phone_alt: '',
          whatsapp: '',
          address: 'Av. Paulista, 1000',
          state: 'SP',
          city: 'São Paulo',
          latitude: '',
          longitude: '',
          cnpj: '',
          founded_year: '',
          employees_count: '',
          project_types: ['', 'Residenciais', 'Comerciais'],
          niche_tags: [''],
          services_offered: [''],
          working_hours: 'Seg-Sex 9h-18h',
          payment_methods: 'Boleto, Transferência',
          minimum_ticket: '1000',
          maximum_ticket: '5000',
          response_time_sla: '24h',
          languages: 'Português',
          financing_enabled: '0',
          financing_tab_visible: '0',
          coverage_states: 'SP',
          coverage_cities: 'São Paulo',
          certifications: '',
          awards: '',
          partner_brands: '',
          website: 'https://empresa.com.br',
          facebook: '',
          instagram: '',
          linkedin: '',
          media_assets: [''],
          whatsapp_enabled: '0',
          whatsapp_url: '',
          social_proof_enabled: '0',
          sector_ratings_enabled: '0',
          plan_id: '',
          category_ids: ['', category.id.to_s],
          badge_ids: ['']
        }
      }

      expect(response).to redirect_to(admin_company_path(company))
      expect(company.reload.cnpj).to be_blank
      expect(company.description).to eq('Descricao atualizada com payload completo')
    end
  end

  describe 'POST /admin/companies' do
    it 'creates a company without CNPJ' do
      expect do
        post admin_companies_path, params: {
          company: {
            name: 'Empresa Sem CNPJ via Admin',
            description: 'Cadastro sem CNPJ no Active Admin',
            status: 'pending',
            cnpj: ''
          }
        }
      end.to change(Company, :count).by(1)

      created_company = Company.order(:id).last

      expect(response).to redirect_to(admin_company_path(created_company))
      expect(created_company.cnpj).to be_blank
      expect(created_company.status).to eq('pending')
      expect(created_company.country_code).to eq('BR')
      expect(created_company.state).to be_blank
      expect(created_company.city).to be_blank
    end

    it 'defaults status to pending when omitted' do
      expect do
        post admin_companies_path, params: {
          company: {
            name: 'Empresa Sem Status via Admin',
            description: 'Cadastro inicial sem preencher o status'
          }
        }
      end.to change(Company, :count).by(1)

      created_company = Company.order(:id).last

      expect(response).to redirect_to(admin_company_path(created_company))
      expect(created_company.status).to eq('pending')
      expect(created_company.country_code).to eq('BR')
      expect(created_company.state).to be_blank
      expect(created_company.city).to be_blank
    end
  end
end
