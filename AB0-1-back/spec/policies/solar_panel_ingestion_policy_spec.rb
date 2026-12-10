require 'rails_helper'

RSpec.describe SolarPanelIngestionPolicy do
  %i[create? approve? apply? rollback? show?].each do |action|
    it "#{action} permite somente AdminUser explícito" do
      expect(described_class.new(build(:admin_user), Product).public_send(action)).to be(true)
      expect(described_class.new(nil, Product).public_send(action)).to be(false)
      expect(described_class.new(build(:user), Product).public_send(action)).to be(false)
    end
  end
end
