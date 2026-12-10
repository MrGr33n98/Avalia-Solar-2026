# frozen_string_literal: true

module Seo
  # URL canônica de produto. Port fiel de `slugify`/`buildProductPath` em AB0-1-front/lib/slug.ts:
  # o sitemap e as integrações (MCP/API) precisam publicar exatamente a URL que a página considera
  # canônica; qualquer divergência vira 308 no crawler. `String#parameterize` NÃO serve (preserva "_",
  # translitera "ß"/"²"), por isso a regra é replicada aqui e coberta por vetores de paridade.
  module ProductPath
    COMBINING_MARKS = /[̀-ͯ]/

    module_function

    def slugify(value)
      value.to_s.downcase.unicode_normalize(:nfd).gsub(COMBINING_MARKS, '')
           .gsub(/[^a-z0-9]+/, '-').gsub(/\A-+|-+\z/, '')
    end

    def slug(id, name)
      base = slugify(name.presence || (id.presence || 'produto').to_s)
      "#{id}-#{base}"
    end

    def path(id, name)
      "/products/#{slug(id, name)}"
    end
  end
end
