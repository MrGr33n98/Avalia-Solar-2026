# frozen_string_literal: true

require 'nokogiri'

module LocalizedContent
  # Manual only. Reject structural changes instead of trusting generated markup.
  module ArticleBody
    MAX_BYTES = 32_000
    TRANSLATABLE_ATTRIBUTES = %w[alt title aria-label].freeze
    module_function

    def field?(type, field)
      type == 'Article' && field == 'content'
    end

    def enabled?
      ENV['LOCALIZED_CONTENT_ARTICLE_HTML_ENABLED'] == 'true'
    end

    def document(text)
      return unless text.is_a?(String) && text.valid_encoding? && text.present? && text.bytesize <= MAX_BYTES

      Nokogiri::HTML::DocumentFragment.parse(text)
    end

    def signature(node, include_text:)
      node.children.filter_map do |child|
        if child.element?
          attrs = child.attribute_nodes.sort_by(&:name).map do |attr|
            [attr.name, !include_text && TRANSLATABLE_ATTRIBUTES.include?(attr.name) ? nil : attr.value]
          end
          [child.name, attrs, signature(child, include_text: include_text)]
        elsif child.text? && child.text.strip.present?
          include_text ? ['text', child.text] : ['text']
        elsif !child.text?
          ['unsupported', child.type, child.to_s]
        end
      end
    end

    def safe_document(text)
      parsed = document(text)
      return unless parsed
      return if parsed.css('*').any? { |node| !Articles::ContentSanitizer::ALLOWED_TAGS.include?(node.name) }
      return if parsed.xpath('.//comment()').any?

      sanitized = document(Articles::ContentSanitizer.call(text))
      return unless sanitized && signature(parsed, include_text: true) == signature(sanitized, include_text: true)

      sanitized
    end

    def safe?(text)
      safe_document(text).present?
    end

    def validate!(source, translation)
      raise ArgumentError, 'HTML de artigo desativado' unless enabled?

      original = safe_document(source)
      translated = safe_document(translation)
      raise ArgumentError, 'HTML inválido ou acima do limite' unless original && translated
      unless signature(original, include_text: false) == signature(translated, include_text: false)
        raise ArgumentError, 'Estrutura ou atributos do artigo divergentes'
      end
      unless Registry.numbers(original.text) == Registry.numbers(translated.text)
        raise ArgumentError, 'Números divergentes'
      end
      translated.to_html
    end

    def published_body(record, translation)
      return unless enabled? && translation.present?

      validate!(record.content, translation)
    rescue ArgumentError
      nil
    end
  end
end
