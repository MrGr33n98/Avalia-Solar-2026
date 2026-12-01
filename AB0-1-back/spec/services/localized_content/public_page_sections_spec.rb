# frozen_string_literal: true

require 'rails_helper'

RSpec.describe LocalizedContent::PublicPageSections do
  let(:category) { create(:category, status: 'active', name: 'Inversores') }

  def publish(record, field, text)
    entry = LocalizedContent::Workflow.stage!(
      type: record.class.name, id: record.id, field: field, locale: 'en',
      text: text, expected_digest: LocalizedContent::Registry.digest(record[field])
    )
    LocalizedContent::Workflow.publish!(entry, reviewer: 'spec')
  end

  it 'requires both current fields and excludes unpublished FAQs' do
    faq = CategoryFaq.create!(category: category, question: 'Como funciona?', answer: 'Converte energia.',
                              status: 'published', position: 1)
    publish(faq, 'question', 'How does it work?')
    expect(described_class.faqs(category, 'en')).to eq([])
    publish(faq, 'answer', 'Converts energy.')
    expect(described_class.faqs(category, 'en')).to eq(
      [{ id: faq.id, question: 'How does it work?', answer: 'Converts energy.' }]
    )
    expect(described_class.faqs(category, 'es')).to eq([])
    faq.update!(answer: 'Novo texto.')
    expect(described_class.faqs(category, 'en')).to eq([])
    publish(faq, 'answer', 'New text.')
    faq.update!(status: 'draft')
    expect(described_class.faqs(category, 'en')).to eq([])
  end
end
