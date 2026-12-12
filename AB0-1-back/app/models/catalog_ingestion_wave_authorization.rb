# Permissão temporária para aplicar/retomar um conjunto exato de itens de uma execução aprovada.
class CatalogIngestionWaveAuthorization < ApplicationRecord
  TOKEN_PATTERN = /\Acgw_[0-9a-f]{64}\z/
  ACTIONS = %w[apply resume].freeze
  MAX_ITEMS = 100
  TTL = 30.minutes

  belongs_to :run, class_name: 'CatalogIngestionRun', inverse_of: :wave_authorizations
  belongs_to :approver, class_name: 'AdminUser'
  belongs_to :operator, class_name: 'AdminUser'
  belongs_to :revoked_by, class_name: 'AdminUser', optional: true

  validates :environment_key, :plan_sha256, :token_digest, :expires_at, presence: true
  validates :plan_sha256, :token_digest, format: { with: /\A[0-9a-f]{64}\z/ }
  validate :valid_scope

  def self.digest(token)
    Digest::SHA256.hexdigest(token)
  end

  def self.authenticate!(token:, actor:, run:, action:, source_ids:)
    unless token.is_a?(String) && TOKEN_PATTERN.match?(token)
      raise SolarPanelIngestion::Error.new('WAVE_AUTHORIZATION_REJECTED',
                                           'Autorização de onda inválida ou inativa')
    end

    authorization = find_by(token_digest: digest(token))
    authorization&.authorize!(token: token, actor: actor, run: run, action: action, source_ids: source_ids)
    authorization || raise(SolarPanelIngestion::Error.new('WAVE_AUTHORIZATION_REJECTED',
                                                          'Autorização de onda inválida ou inativa'))
  end

  def active?
    revoked_at.nil? && expires_at > Time.current
  end

  def claimed?
    claimed_at.present?
  end

  def authorize!(token:, actor:, run:, action:, source_ids:)
    unless token_matches?(token) && actor_matches?(actor, run) && action_and_scope_match?(action, source_ids)
      raise SolarPanelIngestion::Error.new('WAVE_AUTHORIZATION_REJECTED',
                                           'Autorização de onda inválida ou inativa')
    end

    self
  end

  private

  def valid_scope
    validate_source_ids
    validate_allowed_actions
    validate_segregation
    validate_run_context
  end

  def token_matches?(token)
    TOKEN_PATTERN.match?(token.to_s) &&
      ActiveSupport::SecurityUtils.secure_compare(token_digest, self.class.digest(token))
  end

  def actor_matches?(actor, run)
    actor.is_a?(AdminUser) && operator_id == actor.id && approver_id != actor.id &&
      run_context_matches?(run) && active?
  end

  def run_context_matches?(run)
    run_id == run.id && environment_key == SolarPanelIngestion::Environment.key &&
      environment_key == run.environment_key && plan_sha256 == run.plan_sha256
  end

  def action_and_scope_match?(action, source_ids)
    Array(allowed_actions).include?(action) && (Array(source_ids).map(&:to_s) - self.source_ids).empty?
  end

  def validate_source_ids
    valid = source_ids.is_a?(Array) && source_ids.length.between?(1, MAX_ITEMS) &&
            source_ids.all? { |id| id.is_a?(String) && id.present? } && source_ids.uniq.length == source_ids.length
    errors.add(:source_ids, 'deve conter entre 1 e 100 IDs distintos') unless valid
  end

  def validate_allowed_actions
    valid = allowed_actions.is_a?(Array) && allowed_actions.present? && (allowed_actions - ACTIONS).empty?
    errors.add(:allowed_actions, 'contém uma ação não permitida') unless valid
  end

  def validate_segregation
    return unless operator_id.present? && operator_id == approver_id

    errors.add(:operator, 'deve ser diferente do aprovador')
  end

  def validate_run_context
    return unless run && (run.plan_sha256 != plan_sha256 || run.environment_key != environment_key)

    errors.add(:run, 'digest ou ambiente não corresponde')
  end
end
