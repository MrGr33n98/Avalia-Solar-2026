# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Canonical www origin defaults for public SEO URLs', type: :model do
  around do |example|
    original_frontend_url = ENV['FRONTEND_URL']
    original_app_host = ENV['APP_HOST']
    ENV.delete('FRONTEND_URL')
    ENV.delete('APP_HOST')
    example.run
  ensure
    ENV['FRONTEND_URL'] = original_frontend_url
    ENV['APP_HOST'] = original_app_host
  end

  it 'generates canonical https://www.avaliasolar.com.br URLs in Badge#verification_url by default' do
    badge = Badge.new(name: 'Top Solar 2026', public_slug: 'top-solar-2026')
    expect(badge.verification_url).to eq('https://www.avaliasolar.com.br/badges/top-solar-2026')
  end

  it 'uses https://www.avaliasolar.com.br as default fallback in Gamification::ReadModelService' do
    user = User.new(id: 1, name: 'Teste', email: 'teste@example.com')
    service = Gamification::ReadModelService.new(user: user)
    expect(service.instance_variable_get(:@base_url)).to eq('https://www.avaliasolar.com.br')
  end
end
