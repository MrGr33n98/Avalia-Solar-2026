# frozen_string_literal: true

module Api
  module V1
    class LocalizedContentController < BaseController
      PUBLIC_FIELDS = {
        'products' => ['Product', %w[description short_description]],
        'companies' => ['Company', %w[description]],
        'categories' => ['Category', %w[name description short_description]],
        'articles' => ['Article', %w[title excerpt]]
      }.freeze

      def show
        response.headers['Cache-Control'] = 'no-store'
        return head :not_found unless ENV['LOCALIZED_CONTENT_PUBLIC_PREVIEW_ENABLED'] == 'true'

        definition = PUBLIC_FIELDS[params[:resource]]
        locale = params[:locale]
        return head :not_found unless definition && ::LocalizedContent::Registry::LOCALES.include?(locale)
        return head :not_found unless params[:id].to_s.match?(/\A[1-9][0-9]{0,17}\z/)

        type, fields = definition
        record = ::LocalizedContent::Registry.scope(type).find(params[:id])
        translations = ::LocalizedContent::Reader.overlays([record], locale).fetch(record.id, {}).slice(*fields)
        render json: {
          resource: params[:resource], id: record.id, locale: locale,
          source_locale: 'pt-BR', fields: translations
        }
      end
    end
  end
end
