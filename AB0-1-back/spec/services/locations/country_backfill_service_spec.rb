# frozen_string_literal: true

require 'rails_helper'

RSpec.describe Locations::CountryBackfillService do
  let(:report_path) { Rails.root.join('tmp/test_company_country_backfill.csv').to_s }

  after do
    FileUtils.rm_f(report_path)
  end

  it 'extrai pais de city no formato "Cidade (Pais)" em dry-run e aplica quando dry_run: false' do
    intl = create(:company, country_code: 'BR', state: 'SP', city: 'São Paulo')
    intl.update_columns(state: nil, city: 'Amsterdã (Holanda)', country_code: 'BR')

    br = create(:company, state: 'SP', city: 'São Paulo', country_code: 'BR')

    ambiguous = create(:company, state: 'SP', city: 'São Paulo')
    ambiguous.update_columns(state: nil, city: 'Zurique', country_code: 'BR')

    dry_stats = described_class.new(dry_run: true, report_path: report_path).call
    expect(dry_stats[:updated_intl]).to eq(1)
    expect(dry_stats[:ambiguous].map { |r| r[:id] }).to contain_exactly(ambiguous.id)
    expect(intl.reload.city).to eq('Amsterdã (Holanda)')
    expect(File.exist?(report_path)).to be(true)

    live_stats = described_class.new(dry_run: false, report_path: report_path).call
    expect(live_stats[:updated_intl]).to eq(1)
    expect(intl.reload.country_code).to eq('NL')
    expect(intl.city).to eq('Amsterdã')
    expect(br.reload.country_code).to eq('BR')
    expect(ambiguous.reload.city).to eq('Zurique')
  end
end
