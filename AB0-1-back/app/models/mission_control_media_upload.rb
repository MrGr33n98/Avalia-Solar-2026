# frozen_string_literal: true

class MissionControlMediaUpload < ApplicationRecord
  STATUSES = %w[staged validated quarantined attached deleted].freeze

  belongs_to :uploaded_by, class_name: 'User'
  belongs_to :blob, class_name: 'ActiveStorage::Blob', optional: true

  validates :filename, presence: true, length: { maximum: 255 }
  validates :content_type, presence: true, length: { maximum: 120 }
  validates :byte_size, numericality: { only_integer: true, greater_than: 0 }
  validates :checksum_sha256, format: { with: /\A[0-9a-f]{64}\z/ }
  validates :status, inclusion: { in: STATUSES }

  def safe_summary
    {
      id: id,
      uploaded_by_id: uploaded_by_id,
      blob_id: blob_id,
      filename: filename,
      content_type: content_type,
      byte_size: byte_size,
      checksum_sha256: checksum_sha256,
      width: width,
      height: height,
      target_type: target_type,
      target_id: target_id,
      attachment_name: attachment_name,
      status: status,
      quarantine_reason: quarantine_reason,
      created_at: created_at.iso8601
    }
  end
end

