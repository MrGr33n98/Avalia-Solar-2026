# frozen_string_literal: true

require 'rails_helper'

RSpec.describe LocalizedContent::ProductSearch do
  before { allow(ENV).to receive(:[]).and_call_original }

  it 'preserva busca sem tabela de tradução quando a flag está desligada' do
    allow(ENV).to receive(:[]).with('LOCALIZED_CONTENT_PRODUCT_API_ENABLED').and_return(nil)
    sql = described_class.apply(Product.all, query: 'inversor', locale: 'en').to_sql
    expect(sql).not_to include('localized_content_entries')
    expect(sql).to include('products.name ILIKE')
  end

  it 'busca somente traduções atuais publicadas quando ativada' do
    allow(ENV).to receive(:[]).with('LOCALIZED_CONTENT_PRODUCT_API_ENABLED').and_return('true')
    sql = described_class.apply(Product.all, query: 'solar inverter', locale: 'en').to_sql
    expect(sql).to include('localized_content_entries', "translations.status = 'published'", 'source_digest', 'sha256')
    expect(sql).to include('solar inverter')
  end
end
