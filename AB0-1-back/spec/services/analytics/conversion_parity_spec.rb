# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Analytics conversion event parity (GA4 <-> company_daily_stats)' do
  it 'maps whatsapp_cta_clicked, quote_requested, lead_form_submitted, and review_submitted in EventTaxonomy' do
    expect(Analytics::EventTaxonomy.canonical('whatsapp_cta_clicked')).to eq('cta_click')
    expect(Analytics::EventTaxonomy.cta_type('whatsapp_cta_clicked')).to eq('whatsapp')
    expect(Analytics::EventTaxonomy.canonical('quote_requested')).to eq('lead_created')
    expect(Analytics::EventTaxonomy.canonical('lead_form_submitted')).to eq('lead_created')
    expect(Analytics::EventTaxonomy.canonical('review_submitted')).to eq('review_created')
  end

  it 'includes all GA4 key events in AggregationWorker and BackfillWorker rollups' do
    expect(Analytics::AggregationWorker::WHATSAPP_CLICK_EVENTS).to include('whatsapp_cta_clicked', 'whatsapp_click')
    expect(Analytics::AggregationWorker::QUOTE_CLICK_EVENTS).to include('quote_requested', 'quote_click')
    expect(Analytics::AggregationWorker::LEAD_EVENTS).to include('lead_created', 'lead_form_submitted', 'quote_requested')
    expect(Analytics::AggregationWorker::REVIEW_EVENTS).to include('review_created', 'review_submitted')

    expect(Analytics::BackfillWorker::WHATSAPP_CLICK_EVENTS).to include('whatsapp_cta_clicked', 'whatsapp_click')
    expect(Analytics::BackfillWorker::LEAD_EVENTS).to include('lead_created', 'lead_form_submitted', 'quote_requested')
    expect(Analytics::BackfillWorker::REVIEW_EVENTS).to include('review_created', 'review_submitted')
  end
end
