# frozen_string_literal: true

class MissionControlWorkflow < ApplicationRecord
  TRIGGER_TYPES = %w[manual schedule event].freeze

  belongs_to :created_by, class_name: 'User'
  has_many :mission_control_workflow_runs, dependent: :destroy
  has_many :mission_control_cron_jobs, dependent: :nullify

  validates :name, presence: true, length: { maximum: 120 },
                   format: { with: /\A[a-z0-9][a-z0-9_-]*\z/ }
  validates :version, numericality: { only_integer: true, greater_than: 0 },
                      uniqueness: { scope: :name }
  validates :trigger_type, inclusion: { in: TRIGGER_TYPES }
  validate :validate_dag_steps

  def safe_summary
    {
      id: id,
      name: name,
      version: version,
      enabled: enabled,
      trigger_type: trigger_type,
      trigger_config: trigger_config,
      steps_schema: steps_schema,
      created_by_id: created_by_id,
      created_at: created_at.iso8601
    }
  end

  private

  def validate_dag_steps
    unless steps_schema.is_a?(Array) && steps_schema.any?
      errors.add(:steps_schema, 'must be a non-empty array of steps')
      return
    end

    ids = {}
    steps_schema.each_with_index do |step, idx|
      unless step.is_a?(Hash) && step['id'].is_a?(String) && step['operation'].is_a?(String)
        errors.add(:steps_schema, "step #{idx} must declare string id and operation")
        return
      end
      if ids.key?(step['id'])
        errors.add(:steps_schema, "duplicate step id #{step['id']}")
        return
      end
      ids[step['id']] = Array(step['depends_on']).map(&:to_s)
    end

    ids.each do |step_id, deps|
      unknown = deps - ids.keys
      if unknown.any?
        errors.add(:steps_schema, "step #{step_id} depends on unknown steps: #{unknown.join(', ')}")
        return
      end
    end

    visiting = {}
    visited = {}
    has_cycle = lambda do |node|
      return true if visiting[node]
      return false if visited[node]

      visiting[node] = true
      ids.fetch(node, []).each { |dep| return true if has_cycle.call(dep) }
      visiting.delete(node)
      visited[node] = true
      false
    end

    errors.add(:steps_schema, 'contains a dependency cycle') if ids.keys.any? { |k| has_cycle.call(k) }
  end
end

