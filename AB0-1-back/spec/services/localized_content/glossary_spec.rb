# frozen_string_literal: true

require 'rails_helper'

RSpec.describe LocalizedContent::Glossary do
  it 'fornece terminologia para os quatro idiomas adicionais' do
    expect(described_class.for_locale('en')['inversor solar']).to eq('solar inverter')
    expect(described_class.for_locale('zh-CN')['módulo fotovoltaico']).to eq('光伏组件')
    expect(described_class.for_locale('es')['bateria']).to eq('batería')
    expect(described_class.for_locale('pt-PT')['potência nominal']).to eq('potência nominal')
    expect { described_class.for_locale('fr') }.to raise_error(ArgumentError)
  end
end
