# frozen_string_literal: true

require 'rails_helper'

RSpec.describe Recommendation::Engine do
  let!(:company1) do
    create(
      :company,
      status: 'active',
      moderation_status: 'approved',
      active_admin: false,
      plan: create(:plan, price: 0, features: {}),
      segment: 'installer',
      state: 'SC',
      city: 'Florianópolis',
      verified: true,
      rating_avg: 4.8,
      rating_count: 20
    )
  end

  let!(:company2) do
    create(
      :company,
      status: 'active',
      moderation_status: 'approved',
      active_admin: false,
      plan: create(:plan, price: 0, features: {}),
      segment: 'installer',
      state: 'SP',
      city: 'São Paulo',
      verified: false,
      rating_avg: 4.0,
      rating_count: 5
    )
  end

  describe '.call' do
    it 'returns ranked recommendation results sorted by organic score' do
      context = Recommendation::Context.new(city: 'Florianópolis', state: 'SC')
      results = described_class.call(context: context, limit: 10)

      expect(results).not_to be_empty
      expect(results.first.company).to eq(company1)
      expect(results.first.organic_score).to be > results.last.organic_score
      expect(results.first.primary_cta[:label]).to eq('Ver perfil')
    end

    it 'inserts active sponsored placements at top slots' do
      RecommendationPlacement.create!(
        active: true,
        company: company2,
        placement_type: 'sponsored',
        state_code: 'SC',
        slot_position: 1,
        starts_at: 1.day.ago,
        ends_at: 1.day.from_now
      )

      context = Recommendation::Context.new(city: 'Florianópolis', state: 'SC')
      results = described_class.call(context: context, limit: 10)

      expect(results.first.company).to eq(company2)
      expect(results.first.sponsored?).to be true
      expect(results.first.recommendation_reason[:code]).to eq('SPONSORED_PLACEMENT')
      expect(results.first.primary_cta[:type]).to eq('view_profile')
    end

    it 'labels and scores national out-of-state companies as NATIONAL_COVERAGE rather than LOCAL_COVERAGE' do
      CompanyServiceArea.create!(company: company2, coverage_type: 'national', is_active: true)
      context = Recommendation::Context.new(city: 'Palhoça', state: 'SC')

      results = described_class.call(context: context, limit: 10)
      sp_national = results.find { |r| r.company == company2 }

      expect(sp_national).to be_present
      expect(sp_national.recommendation_reason[:code]).to eq('NATIONAL_COVERAGE')
      expect(sp_national.score_breakdown[:geography]).to eq(10.0)
    end
  end
end
