require 'rails_helper'

RSpec.describe Leads::LeadMatchingService, type: :service do
  let!(:category) { create(:category, name: 'Solar') }
  let!(:eligible) do
    create(:company, status: :active, active_admin: true, verified: true, state: 'SP', city: 'São Paulo').tap do |company|
      company.categories << category
    end
  end
  let!(:wrong_category) { create(:company, status: :active, active_admin: true, state: 'SP', city: 'São Paulo') }
  let!(:inactive) { create(:company, status: :inactive, active_admin: true, state: 'SP', city: 'São Paulo') }
  let!(:lead) do
    create(
      :lead,
      wizard_status: :verified,
      category: category,
      state: 'SP',
      city: 'São Paulo',
      name: 'Lead Teste',
      email: 'lead.matching@example.com',
      phone: '11999998888',
      product_vertical: 'residential',
      project_profile: 'residential',
      quote_type: 'standard',
      system_size_band: 'medium',
      decision_timeline: 'immediately',
      address_full: 'Rua Augusta, 100',
      consent_at: Time.current
    )
  end

  before do
    allow(eligible).to receive(:quote_feature_enabled?).and_return(true)
    allow(wrong_category).to receive(:quote_feature_enabled?).and_return(true)
    allow(inactive).to receive(:quote_feature_enabled?).and_return(true)
  end

  it 'retorna apenas empresas elegíveis por status, categoria, região e feature' do
    matches = described_class.call(lead)

    expect(matches.map { |match| match[:company] }).to include(eligible)
    expect(matches.map { |match| match[:company] }).not_to include(wrong_category, inactive)
  end

  it 'não duplica distribuição existente' do
    create(:lead_distribution, lead: lead, company: eligible, status: :sent)

    expect(described_class.call(lead).map { |match| match[:company] }).not_to include(eligible)
  end

  it 'limita match_score em no máximo 100 pontos e ignora empresas não aprovadas' do
    eligible.update!(rating_avg: 5.0)
    unapproved = create(:company, status: :active, moderation_status: 'pending_review', active_admin: true, verified: true, state: 'SP', city: 'São Paulo')
    unapproved.categories << category
    allow(unapproved).to receive(:quote_feature_enabled?).and_return(true)

    matches = described_class.call(lead, preferred_company_id: eligible.id)
    preferred_match = matches.find { |m| m[:company] == eligible }

    expect(preferred_match).to be_present
    expect(preferred_match[:match_score]).to be <= 100
    expect(matches.map { |m| m[:company] }).not_to include(unapproved)
  end
end
