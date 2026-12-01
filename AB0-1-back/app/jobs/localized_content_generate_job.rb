# frozen_string_literal: true

class LocalizedContentGenerateJob < ApplicationJob
  queue_as :default
  discard_on ArgumentError

  def perform(type, id, field, locale, digest)
    LocalizedContent::Generator.call(type: type, id: id, field: field,
                                    locale: locale, expected_digest: digest)
  end
end
