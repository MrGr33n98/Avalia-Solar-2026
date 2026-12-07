# frozen_string_literal: true

require 'rails_helper'

RSpec.describe CategoryDiscovery::LocalSolarScope do
  let!(:solar_category) { create(:category, name: 'Energia Solar', seo_url: 'energia-solar', kind: 'main') }

  describe '.for_location' do
    it 'excludes mobility and finance segments on solar verticals to protect search intent' do
      installer = create(:company, name: 'Kaju Solar', status: 'active', state: 'SC', city: 'Florianópolis',
                                   segment: 'installer', categories: [solar_category])
      mobility = create(:company, name: 'Voltbras EV', status: 'active', state: 'SC', city: 'Florianópolis',
                                  segment: 'mobility', categories: [solar_category])
      finance = create(:company, name: 'Banco Solar', status: 'active', state: 'SC', city: 'Florianópolis',
                                 segment: 'finance', categories: [solar_category])

      result = described_class.for_location(state: 'SC', city: 'Florianópolis', vertical: 'energia-solar')

      expect(result).to include(installer)
      expect(result).not_to include(mobility, finance)
    end
  end

  describe '.organic_order_sql' do
    it 'ranks local installers with reviews ahead of sponsored suppliers' do
      sponsored_supplier = create(:company, name: 'Fabricante Patrocinado', status: 'active', state: 'SC',
                                            city: 'Florianópolis', segment: 'supplier', sponsored: true,
                                            featured: true, rating_avg: 0, rating_count: 0, categories: [solar_category])
      local_installer = create(:company, name: 'Instaladora Local', status: 'active', state: 'SC',
                                         city: 'Florianópolis', segment: 'installer', sponsored: false,
                                         featured: false, verified: true, rating_avg: 4.9, rating_count: 12,
                                         categories: [solar_category])

      ordered = described_class.for_location(state: 'SC', city: 'Florianópolis', vertical: 'energia-solar')
                               .reorder(described_class.organic_order_sql(state: 'SC', city: 'Florianópolis',
                                                                          vertical: 'energia-solar'))

      ordered_list = ordered.to_a
      expect(ordered_list.first).to eq(local_installer)
      expect(ordered_list.last).to eq(sponsored_supplier)
    end
  end

  describe '.discover_eligible_locations' do
    it 'discovers eligible non-capital municipalities dynamically and skips 1-company doorway cities' do
      3.times do |i|
        create(:company, name: "Campinas Solar #{i}", status: 'active', state: 'SP', city: 'Campinas',
                         segment: 'installer', categories: [solar_category])
      end
      create(:company, name: 'Cidade Unica Solar', status: 'active', state: 'SP', city: 'Itu',
                       segment: 'installer', categories: [solar_category])

      discovered = described_class.discover_eligible_locations(vertical: 'energia-solar')
      city_names = discovered[:cities].map { |entry| entry[:city] }

      expect(city_names).to include('Campinas')
      expect(city_names).not_to include('Itu')
    end
  end
end
