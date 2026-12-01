# frozen_string_literal: true

require 'rails_helper'

RSpec.describe LocalizedContent::Workflow do
  let(:category) { create(:category, status: 'active', name: 'Inversores', description: 'Potência 10 kW') }
  let(:entry) do
    described_class.stage!(
      type: 'Category', id: category.id, field: 'description', locale: 'en',
      text: 'Power 10 kW', expected_digest: LocalizedContent::Registry.digest(category.description)
    )
  end

  it 'permite revisão de rascunho e impede sobrescrita concorrente' do
    digest = LocalizedContent::Registry.digest(entry.translated_text)
    described_class.revise!(entry, text: 'Rated power 10 kW', reviewer: 'spec', expected_digest: digest)
    expect(entry.reload.translated_text).to eq('Rated power 10 kW')
    expect(entry.status).to eq('draft')
    expect do
      described_class.revise!(entry, text: 'Output 10 kW', reviewer: 'spec', expected_digest: digest)
    end.to raise_error(ArgumentError, 'Rascunho alterado por outro operador')
  end

  it 'não permite alteração de texto já publicado' do
    described_class.publish!(entry, reviewer: 'spec')
    expect do
      described_class.revise!(entry, text: 'Rated power 10 kW', reviewer: 'spec',
                              expected_digest: LocalizedContent::Registry.digest(entry.translated_text))
    end.to raise_error(ArgumentError, 'Somente rascunhos podem ser editados')
  end
end
