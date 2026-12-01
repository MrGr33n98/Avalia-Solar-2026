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
  it 'only returns current published comments from approved company reviews and respects the kill switch' do
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with('LOCALIZED_CONTENT_REVIEW_PREVIEW_ENABLED').and_return('true')
    company = create(:company, status: 'active')
    review = create(:review, company: company, status: :approved, rating: 5, comment: 'Bom atendimento.')
    entry = LocalizedContent::Workflow.stage!(
      type: 'Review', id: review.id, field: 'comment', locale: 'en',
      text: 'Good service.', expected_digest: LocalizedContent::Registry.digest(review.comment)
    )
    expect(described_class.reviews(company, 'en')).to eq([])
    LocalizedContent::Workflow.publish!(entry, reviewer: 'spec')
    expect(described_class.reviews(company, 'en')).to eq(
      [{ id: review.id, rating: review.rating.to_i, original: 'Bom atendimento.', translated: 'Good service.' }]
    )
    expect(described_class.reviews(company, 'es')).to eq([])
    expect(described_class.reviews(create(:company), 'en')).to eq([])
    review.update_column(:comment, 'Outro comentário.')
    expect(described_class.reviews(company, 'en')).to eq([])
    review.update_column(:comment, 'Bom atendimento.')
    review.update_column(:status, Review.statuses.fetch('pending'))
    expect(described_class.reviews(company, 'en')).to eq([])
    review.update_column(:status, Review.statuses.fetch('approved'))
    LocalizedContent::Workflow.revoke!(entry, reviewer: 'spec')
    expect(described_class.reviews(company, 'en')).to eq([])
    allow(ENV).to receive(:[]).with('LOCALIZED_CONTENT_REVIEW_PREVIEW_ENABLED').and_return('false')
    expect(LocalizedContent::Registry.scope('Review')).to be_empty
    expect(described_class.reviews(company, 'en')).to eq([])
  end

  it 'does not allow automatic generation or backfill of review text' do
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with('LOCALIZED_CONTENT_GENERATION_ENABLED').and_return('true')
    expect(Chat::LlmGateway).not_to receive(:call)
    expect { LocalizedContent::Generator.call(type: 'Review', id: 1, field: 'comment', locale: 'en') }.to raise_error(ArgumentError, 'Tipo fora do piloto de IA')
    expect { LocalizedContent::BatchPlan.call(type: 'Review', locale: 'en') }.to raise_error(ArgumentError, 'Tipo fora do piloto de IA')
  end
end
