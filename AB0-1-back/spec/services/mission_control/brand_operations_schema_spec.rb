require 'rails_helper'

# O schema tipado das operações de marca precisa aceitar só status que o model Brand aceita;
# caso contrário o lote passa no preview e falha na execução.
RSpec.describe 'MissionControl brand operations schema' do
  def brand_input(status)
    { 'operation' => 'brand.create', 'name' => 'Marca X', 'status' => status }
  end

  %w[brand.create brand.update_aliases].each do |operation|
    it "#{operation} só aceita status válidos de Brand" do
      allowed = MissionControl::TypedAdapters.spec(operation)[:schema][:status][:in]
      expect(allowed - Brand::STATUSES).to eq([])
    end
  end

  it 'rejeita status inactive e cria marca disabled' do
    expect do
      MissionControl::TypedAdapters.validate_input!(brand_input('inactive'))
    end.to raise_error(MissionControl::TypedAdapters::Invalid)

    MissionControl::TypedAdapters.validate_input!(brand_input('disabled'))
    expect(Brand.create!(name: 'Marca X', slug: 'marca-x-schema', status: 'disabled')).to be_persisted
  end
end
