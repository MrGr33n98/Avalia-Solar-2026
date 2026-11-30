class MarketplaceProposalTerm < ApplicationRecord
  # Chaves com este prefixo guardam configurações de apresentação do Proposal Studio
  # (modelo, cores, notas internas, desconto). São de uso exclusivo da empresa e
  # nunca devem ser exibidas ao comprador nem contar como condição comercial.
  INTERNAL_KEY_PREFIX = 'studio_'.freeze

  belongs_to :version, class_name: 'MarketplaceProposalVersion'
  validates :key, :label, :value, presence: true

  def internal?
    key.to_s.start_with?(INTERNAL_KEY_PREFIX)
  end
end
