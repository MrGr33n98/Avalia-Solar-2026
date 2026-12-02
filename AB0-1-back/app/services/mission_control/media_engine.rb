# frozen_string_literal: true

require 'digest'
require 'stringio'

module MissionControl
  # Secure administrative media staging, validation, quarantine, deduplication, and ActiveStorage attachment.
  class MediaEngine
    class InvalidMedia < StandardError; end
    class QuarantineError < StandardError; end

    ALLOWED_TYPES = {
      'image/jpeg' => { exts: %w[.jpg .jpeg], max_bytes: 5 * 1024 * 1024 },
      'image/png' => { exts: %w[.png], max_bytes: 5 * 1024 * 1024 },
      'image/webp' => { exts: %w[.webp], max_bytes: 5 * 1024 * 1024 },
      'application/pdf' => { exts: %w[.pdf], max_bytes: 20 * 1024 * 1024 }
    }.freeze

    MAX_IMAGE_DIMENSION = 8192
    MAX_IMAGE_PIXELS = 40_000_000 # decompression bomb guard

    ATTACHABLE_TARGETS = {
      'Company' => { model: -> { Company }, attachments: %w[logo banner] },
      'Product' => { model: -> { Product }, attachments: %w[images datasheet] },
      'Category' => { model: -> { Category }, attachments: %w[icon banner home_carousel_banner] },
      'Article' => { model: -> { Article }, attachments: %w[banner] }
    }.freeze

    def self.stage!(actor:, filename:, bytes:, declared_content_type: nil)
      raise InvalidMedia unless actor&.admin? && bytes.is_a?(String) && bytes.bytesize.positive?

      clean_name = sanitize_filename(filename)
      ext = File.extname(clean_name).downcase
      detected_mime = detect_mime_from_magic(bytes)

      if detected_mime.nil? || !ALLOWED_TYPES.key?(detected_mime)
        return quarantine_upload!(actor: actor, filename: clean_name, content_type: declared_content_type || 'application/octet-stream',
                                  bytes: bytes, reason: 'disallowed_or_unrecognized_magic_bytes')
      end

      spec = ALLOWED_TYPES.fetch(detected_mime)
      unless spec[:exts].include?(ext)
        return quarantine_upload!(actor: actor, filename: clean_name, content_type: detected_mime,
                                  bytes: bytes, reason: "extension_mismatch:#{ext}")
      end

      if bytes.bytesize > spec[:max_bytes]
        return quarantine_upload!(actor: actor, filename: clean_name, content_type: detected_mime,
                                  bytes: bytes, reason: 'exceeds_max_byte_size')
      end

      width, height = extract_dimensions(detected_mime, bytes)
      if width && height && (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION || (width * height) > MAX_IMAGE_PIXELS)
        return quarantine_upload!(actor: actor, filename: clean_name, content_type: detected_mime,
                                  bytes: bytes, reason: 'image_dimensions_exceed_safe_limit')
      end

      checksum = Digest::SHA256.hexdigest(bytes)
      blob = ActiveStorage::Blob.create_and_upload!(
        io: StringIO.new(bytes),
        filename: clean_name,
        content_type: detected_mime
      )

      upload = MissionControlMediaUpload.create!(
        uploaded_by: actor,
        blob: blob,
        filename: clean_name,
        content_type: detected_mime,
        byte_size: bytes.bytesize,
        checksum_sha256: checksum,
        width: width,
        height: height,
        status: 'validated'
      )
      AuditLogger.log!(action: 'media.stage', actor: actor, resource: upload, risk_tier: 'R2',
                       details: { filename: clean_name, mime: detected_mime, checksum: checksum })
      upload
    end

    def self.attach!(upload:, target_type:, target_id:, attachment_name:)
      raise InvalidMedia unless upload.status == 'validated' && upload.blob.present?

      target_cfg = ATTACHABLE_TARGETS.fetch(target_type.to_s) { raise InvalidMedia }
      raise InvalidMedia unless target_cfg[:attachments].include?(attachment_name.to_s)

      record = target_cfg[:model].call.find(target_id)
      check_entitlement!(record, attachment_name)

      attachment = record.public_send(attachment_name)
      attachment.attach(upload.blob)

      upload.update!(target_type: target_type, target_id: record.id,
                     attachment_name: attachment_name, status: 'attached')
      upload
    end

    def self.duplicates
      dups = MissionControlMediaUpload.where.not(status: 'deleted')
                                      .group(:checksum_sha256)
                                      .having('COUNT(*) > 1')
                                      .count
      dups.map do |checksum, count|
        {
          checksum_sha256: checksum,
          count: count,
          upload_ids: MissionControlMediaUpload.where(checksum_sha256: checksum).pluck(:id)
        }
      end
    end

    def self.orphans
      attached_blob_ids = ActiveStorage::Attachment.distinct.pluck(:blob_id)
      ActiveStorage::Blob.where.not(id: attached_blob_ids).limit(200).map do |blob|
        { id: blob.id, filename: blob.filename.to_s, byte_size: blob.byte_size, content_type: blob.content_type, created_at: blob.created_at.iso8601 }
      end
    end

    def self.cleanup_orphans!(actor:, dry_run: true)
      raise InvalidMedia unless actor&.admin?

      attached_blob_ids = ActiveStorage::Attachment.distinct.pluck(:blob_id)
      scope = ActiveStorage::Blob.where.not(id: attached_blob_ids).where('created_at < ?', 1.hour.ago)
      count = scope.count
      return { dry_run: true, candidate_count: count, purged_count: 0 } if dry_run

      purged = 0
      scope.limit(100).find_each do |blob|
        MissionControlMediaUpload.where(blob_id: blob.id).update_all(status: 'deleted', blob_id: nil)
        blob.purge
        purged += 1
      end
      AuditLogger.log!(action: 'media.cleanup_orphans', actor: actor, risk_tier: 'R3',
                       details: { purged_count: purged })
      { dry_run: false, candidate_count: count, purged_count: purged }
    end

    def self.sanitize_filename(filename)
      base = File.basename(filename.to_s.tr('\\', '/')).gsub(/[^a-zA-Z0-9._-]/, '_')
      raise InvalidMedia if base.blank? || base.start_with?('.') || base.length > 200

      base
    end

    def self.detect_mime_from_magic(bytes)
      head = bytes.byteslice(0, 16)
      return nil if head.nil?

      if head.start_with?("\xFF\xD8\xFF".b)
        'image/jpeg'
      elsif head.start_with?("\x89PNG\r\n\x1A\n".b)
        'image/png'
      elsif head.byteslice(0, 4) == 'RIFF'.b && head.byteslice(8, 4) == 'WEBP'.b
        'image/webp'
      elsif head.start_with?('%PDF-'.b)
        'application/pdf'
      end
    end

    def self.extract_dimensions(mime, bytes)
      case mime
      when 'image/png'
        return [nil, nil] if bytes.bytesize < 24

        w, h = bytes.byteslice(16, 8).unpack('NN')
        [w, h]
      when 'image/jpeg'
        parse_jpeg_dimensions(bytes)
      else
        [nil, nil]
      end
    end

    def self.parse_jpeg_dimensions(bytes)
      idx = 2
      len = bytes.bytesize
      while idx + 9 < len
        break unless bytes.getbyte(idx) == 0xFF

        marker = bytes.getbyte(idx + 1)
        idx += 2
        next if marker == 0xFF || marker == 0x00
        break if marker == 0xD9 || marker == 0xDA # EOI / SOS

        seg_len = bytes.byteslice(idx, 2)&.unpack1('n')
        break if seg_len.nil? || seg_len < 2

        if [0xC0, 0xC1, 0xC2].include?(marker) && idx + 7 < len
          h, w = bytes.byteslice(idx + 3, 4).unpack('nn')
          return [w, h]
        end
        idx += seg_len
      end
      [nil, nil]
    end

    def self.check_entitlement!(record, attachment_name)
      if record.is_a?(Product) && attachment_name.to_s == 'images' && record.respond_to?(:can_upload_more_images?)
        raise InvalidMedia unless record.can_upload_more_images?
      end
    end

    def self.quarantine_upload!(actor:, filename:, content_type:, bytes:, reason:)
      upload = MissionControlMediaUpload.create!(
        uploaded_by: actor,
        filename: filename,
        content_type: content_type.to_s.slice(0, 120),
        byte_size: bytes.bytesize,
        checksum_sha256: Digest::SHA256.hexdigest(bytes),
        status: 'quarantined',
        quarantine_reason: reason.to_s.slice(0, 255)
      )
      AuditLogger.log!(action: 'media.quarantine', actor: actor, resource: upload, risk_tier: 'R2',
                       status: 'quarantined', details: { reason: reason })
      upload
    end
  end
end

