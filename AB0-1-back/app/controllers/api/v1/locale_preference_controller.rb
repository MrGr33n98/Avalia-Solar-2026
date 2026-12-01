# frozen_string_literal: true

module Api
  module V1
    class LocalePreferenceController < BaseController
      before_action :authenticate_api_user

      def show
        response.headers['Cache-Control'] = 'no-store'
        return head :not_found unless ENV['LOCALIZED_TRANSACTIONAL_EMAIL_ENABLED'] == 'true'

        render json: { email_locale: UserLocalePreference.email_locale_for(current_user) }
      end

      def update
        response.headers['Cache-Control'] = 'no-store'
        return head :not_found unless ENV['LOCALIZED_TRANSACTIONAL_EMAIL_ENABLED'] == 'true'

        locale = params[:email_locale]
        return render_error('Unsupported locale') unless UserLocalePreference::LOCALES.include?(locale)

        preference = UserLocalePreference.create_or_find_by!(user_id: current_user.id)
        preference.update!(email_locale: locale)
        render json: { email_locale: preference.email_locale }
      end
    end
  end
end
