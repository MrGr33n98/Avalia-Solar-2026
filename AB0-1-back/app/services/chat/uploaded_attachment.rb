# frozen_string_literal: true
module Chat
  # Accept only multipart uploads from authenticated controller paths. Active Storage
  # computes its own checksum from the uploaded bytes; never synthesize a checksum.
  class UploadedAttachment
    class Invalid < StandardError; end
    def self.call(file, max_size:, allowed_types:)
      unless file.is_a?(ActionDispatch::Http::UploadedFile) && file.size.positive? && file.size <= max_size
        raise Invalid, 'Tamanho de arquivo inválido.'
      end
      detected = Marcel::MimeType.for(file.tempfile, name: file.original_filename)
      file.tempfile.rewind
      unless allowed_types.include?(detected)
        raise Invalid, 'Tipo de arquivo não permitido.'
      end
      { io: file.tempfile, filename: File.basename(file.original_filename), content_type: detected, identify: true }
    end
  end
end
