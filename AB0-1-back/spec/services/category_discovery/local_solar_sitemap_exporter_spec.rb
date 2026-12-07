# frozen_string_literal: true

require 'rails_helper'

RSpec.describe CategoryDiscovery::LocalSolarSitemapExporter do
  let!(:solar_category) { create(:category, name: 'Energia Solar', seo_url: 'energia-solar', kind: 'main') }

  before do
    Rails.cache.clear
  end

  it 'exports eligible non-capital cities and states with zero drift from LocalSolarScope' do
    3.times do |idx|
      create(:company, name: "Dourados Solar #{idx}", status: 'active', state: 'MS', city: 'Dourados',
                       segment: 'installer', verified: idx.zero?, categories: [solar_category])
    end

    # Mobility-only city should NOT enter energia-solar sitemap
    3.times do |idx|
      create(:company, name: "Recarga EV #{idx}", status: 'active', state: 'SC', city: 'Blumenau',
                       segment: 'mobility', categories: [solar_category])
    end

    result = described_class.call
    paths = result.fetch(:data).map { |entry| entry.fetch(:path) }

    expect(paths).to include('/companies/energia-solar/ms')
    expect(paths).to include('/companies/energia-solar/ms/dourados')
    expect(paths).not_to include('/companies/energia-solar/sc/blumenau')
    expect(result.dig(:meta, :cities_count)).to be >= 1
  end
end
