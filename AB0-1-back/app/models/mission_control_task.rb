# frozen_string_literal: true

class MissionControlTask < ApplicationRecord
  DEPARTMENTS = %w[companies products categories reviews crm content seo media analytics
                   localization infrastructure security billing other].freeze
  PRIORITIES = %w[p0 p1 p2 p3].freeze
  ENTERPRISE_STATUSES = %w[
    backlog planning ready assigned in_progress proposal_ready under_review
    approval_required approved queued executing done failed blocked cancelled
    compensation_required compensated
  ].freeze
  STATUSES = ENTERPRISE_STATUSES
  UUID_FORMAT = /\A[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\z/i

  belongs_to :created_by, class_name: 'User'
  belongs_to :owner, class_name: 'User', optional: true
  belongs_to :parent_task, class_name: 'MissionControlTask', optional: true
  has_many :subtasks, class_name: 'MissionControlTask', foreign_key: :parent_task_id, dependent: :nullify
  has_many :mission_control_task_events, dependent: :destroy
  has_many :mission_control_task_dependencies, foreign_key: :task_id, dependent: :destroy
  has_many :dependencies, through: :mission_control_task_dependencies, source: :depends_on_task
  has_one :mission_control_assignment, dependent: :destroy

  validates :request_id, format: { with: UUID_FORMAT }
  validates :title, presence: true, length: { maximum: 160 }
  validates :description, length: { maximum: 4000 }
  validates :department, inclusion: { in: DEPARTMENTS }
  validates :priority, inclusion: { in: PRIORITIES }
  validates :status, inclusion: { in: STATUSES }
  validates :status, inclusion: { in: ['backlog'] }, on: :create
  validates :retry_count, :max_retries, numericality: { only_integer: true, greater_than_or_equal_to: 0 }

  def dependencies_satisfied?
    !dependencies.where.not(status: %w[done compensated]).exists?
  end

  def sla_breached?
    due_at.present? && due_at < Time.current && !%w[done cancelled compensated].include?(status)
  end

  def safe_summary
    {
      id: id,
      request_id: request_id,
      title: title,
      department: department,
      priority: priority,
      status: status,
      lock_version: lock_version,
      parent_task_id: parent_task_id,
      owner_id: owner_id,
      due_at: due_at&.iso8601,
      sla_minutes: sla_minutes,
      sla_breached: sla_breached?,
      retry_count: retry_count,
      max_retries: max_retries,
      created_at: created_at.iso8601
    }
  end
end
