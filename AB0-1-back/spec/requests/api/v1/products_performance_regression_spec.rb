# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Api::V1::Products performance regression', type: :request do
  def count_sql_queries(&block)
    queries = []
    callback = lambda do |_name, _start, _finish, _id, payload|
      sql = payload[:sql].to_s
      next if payload[:name] == 'SCHEMA' || sql.start_with?('BEGIN', 'COMMIT', 'SAVEPOINT', 'RELEASE')

      queries << sql
    end
    ActiveSupport::Notifications.subscribed(callback, 'sql.active_record', &block)
    queries
  end

  it 'keeps GET /api/v1/products/filters query count bounded across multiple filterable templates' do
    company = create(:company, status: :active)
    brand = Brand.create!(name: 'SolarMax Brand', slug: 'solarmax-brand', status: 'active')
    category = create(:category, name: 'Painéis Solares', seo_url: 'paineis-solares')

    templates = (1..8).map do |idx|
      SpecTemplate.create!(
        product_type: 'solar.painel',
        key: "attr_#{idx}",
        label: "Atributo #{idx}",
        value_type: idx.even? ? 'enum' : 'decimal',
        enum_values: idx.even? ? %w[topcon perc hjt] : [],
        unit: idx.even? ? nil : 'Wp',
        filterable: true,
        comparable: true,
        seo_weight: idx
      )
    end

    5.times do |i|
      product = create(:product, name: "Módulo #{i}", status: :active, company: company, brand: brand, price: 800 + i)
      product.categories << category
      templates.each do |tmpl|
        spec = ProductSpecification.new(product: product, spec_template: tmpl, value_unit: tmpl.unit)
        spec.assign_typed_value(tmpl.numeric? ? (500 + i * 10) : 'topcon')
        spec.save!
      end
    end

    Rails.cache.clear
    queries = count_sql_queries { get '/api/v1/products/filters' }

    expect(response).to have_http_status(:ok)
    json = JSON.parse(response.body)
    expect(json['filters'].size).to eq(8)
    # Com batching agrupado por tipo, o total independe do número de templates (antes: N*2..3 + N+1 empresas).
    expect(queries.size).to be <= 16
  end

  it 'avoids N+1 SQL queries when serializing company_relationships and offers in GET /api/v1/products' do
    company = create(:company, status: :active, name: 'Distribuidor Oficial')
    brand = Brand.create!(name: 'Marca Oficial', slug: 'marca-oficial', status: 'active')

    6.times do |i|
      product = create(:product, name: "Inversor #{i}", status: :active, company: company, brand: brand)
      cp = CompanyProduct.find_or_create_by!(company: company, product: product) do |rel|
        rel.relationship_type = 'distributor'
        rel.status = 'active'
      end
      cp.update!(authorized: true, status: 'active')
      ProductOffer.create!(company_product: cp, status: 'active', price: 1500 + i)
    end

    queries = count_sql_queries { get '/api/v1/products', params: { per_page: 10, include_specs: true } }

    expect(response).to have_http_status(:ok)
    json = JSON.parse(response.body)
    expect(json['data'].size).to eq(6)
    expect(json['data'].first['company_relationships']).not_to be_empty
    expect(queries.size).to be <= 18
  end
end
