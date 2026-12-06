# frozen_string_literal: true

module Sales
  module Messaging
    # Cabeçalhos de descadastro em um clique (RFC 8058), exigidos por Gmail e Yahoo
    # para envio em massa. Fonte única para todos os provedores.
    module UnsubscribeHeaders
      module_function

      def url_for(email_message)
        token = ::Sales::Messaging::UnsubscribeToken.generate(email_message)
        "#{::Sales::Messaging::TrackingHost.origin}/t/email/unsubscribe/#{token}"
      end

      def for(email_message)
        {
          'List-Unsubscribe' => "<#{url_for(email_message)}>",
          'List-Unsubscribe-Post' => 'List-Unsubscribe=One-Click'
        }
      end
    end
  end
end
