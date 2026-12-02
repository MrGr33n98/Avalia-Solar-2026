# frozen_string_literal: true

class MissionControlTask < ApplicationRecord
  DEPARTMENTS = %w[companies products categories reviews crm content seo media analytics
                   localization infrastructure security billing other].freeze
  PRIORITIES = %w[p0 p1 p2 p3].freeze
  STATUSES = %w[backlog planning ready blocked cancelled done].freeze
  UUID_FORMAT = /\A[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\z/i

  belongs_to :created_by, class_name: 'User'
  has_many :mission_control_task_events
  validates :request_id, format: { with: UUID_FORMAT }
  validates :title, presence: true, length: { maximum: 160 }
  validates :description, length: { maximum: 4000 }
  validates :department, inclusion: { in: DEPARTMENTS }
  validates :priority, inclusion: { in: PRIORITIES }
  validates :status, inclusion: { in: STATUSES }
  validates :status, inclusion: { in: ['backlog'] }, on: :create

  def safe_summary
    { id: id, request_id: request_id, title: title, department: department,
      priority: priority, status: status, lock_version: lock_version, created_at: created_at.iso8601 }
  end
end
