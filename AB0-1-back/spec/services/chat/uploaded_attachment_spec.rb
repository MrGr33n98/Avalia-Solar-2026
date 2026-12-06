# frozen_string_literal: true
require 'rails_helper'
RSpec.describe Chat::UploadedAttachment do
  def upload(bytes, name, content_type)
    tempfile = Tempfile.new(['attachment', File.extname(name)])
    tempfile.binmode
    tempfile.write(bytes)
    tempfile.rewind
    ActionDispatch::Http::UploadedFile.new(tempfile: tempfile, filename: name, type: content_type)
  end
  it 'uses detected PDF content and rewinds the upload' do
    file = upload("%PDF-1.4\n", 'proposal.pdf', 'application/pdf')
    result = described_class.call(file, max_size: 1024, allowed_types: ['application/pdf'])
    expect(result[:content_type]).to eq('application/pdf')
    expect(result[:io].pos).to eq(0)
  ensure
    file&.tempfile&.close!
  end
  it 'rejects oversized files' do
    file = upload("%PDF-1.4\n", 'proposal.pdf', 'application/pdf')
    expect { described_class.call(file, max_size: 1, allowed_types: ['application/pdf']) }.to raise_error(described_class::Invalid)
  ensure
    file&.tempfile&.close!
  end
end
