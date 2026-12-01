# frozen_string_literal: true

require 'rails_helper'

RSpec.describe LocalizedContent::Workflow do
  let(:registry) { LocalizedContent::Registry }

  it 'não permite alteração de números ou HTML' do
    source = 'Potência de 10 kW'
    expect do
      described_class.validate_pair!(source, 'Rated power 12 kW', registry.digest(source))
    end.to raise_error(ArgumentError, 'Números divergentes')
    expect do
      described_class.validate_pair!(source, '<script>10</script>', registry.digest(source))
    end.to raise_error(ArgumentError)
    expect do
      described_class.validate_pair!(source, 'Rated power 10 kW', registry.digest(source))
    end.not_to raise_error
  end

  it 'rejeita conteúdo desatualizado' do
    expect do
      described_class.validate_pair!('Novo', 'New', registry.digest('Antigo'))
    end.to raise_error(ArgumentError, 'Origem alterada')
  end

  it 'não permite campos de identidade e especificações' do
    expect(LocalizedContent::Registry::FIELDS.fetch('Product')).not_to include('sku', 'name', 'price', 'specifications')
    expect(LocalizedContent::Registry::FIELDS.fetch('Company')).not_to include('cnpj', 'name', 'email')
    expect { registry.scope('User') }.to raise_error(ArgumentError)
  end

  it 'não consulta o banco para o idioma original' do
    expect(LocalizedContentEntry).not_to receive(:where)
    expect(LocalizedContent::Reader.overlays([], 'pt-BR')).to eq({})
  end
end
