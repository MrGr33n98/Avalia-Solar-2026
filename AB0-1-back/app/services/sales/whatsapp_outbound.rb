# frozen_string_literal: true

module Sales
  # Resposta de WhatsApp enviada de dentro do CRM. Desligada por padrão
  # (WHATSAPP_CRM_OUTBOUND_ENABLED). Só responde quem escreveu primeiro: o telefone do
  # contato precisa gerar o mesmo hash da conversa e a última mensagem recebida precisa
  # estar dentro da janela de 24 h do WhatsApp. Como no restante do módulo, o texto
  # enviado não é gravado; o histórico guarda só os metadados.
  class WhatsappOutbound
    REPLY_WINDOW = 24.hours
    MAX_LENGTH = 4096

    class NotAllowed < StandardError
      attr_reader :code, :status

      def initialize(code, message, status: :unprocessable_entity)
        @code = code
        @status = status
        super(message)
      end
    end

    def self.enabled?
      ENV.fetch('WHATSAPP_CRM_OUTBOUND_ENABLED', 'false') == 'true'
    end

    def initialize(thread:, contact:, gateway: WahaGateway.new)
      @thread = thread
      @contact = contact
      @gateway = gateway
    end

    def call(text)
      phone = validate!(text.to_s.strip)
      provider_id = @gateway.send_text(phone: phone, text: text.to_s.strip, session: @thread.provider_session)

      Sales::WhatsappMessage.transaction do
        message = @thread.messages.create!(
          provider_message_id: provider_id.presence || "crm-#{SecureRandom.uuid}",
          direction: 'outbound', message_type: 'text', intent: 'crm_reply', occurred_at: Time.current
        )
        @thread.update!(last_message_at: message.occurred_at)
        message
      end
    end

    private

    def validate!(text)
      raise NotAllowed.new('WHATSAPP_OUTBOUND_DISABLED', 'Envio de WhatsApp pelo CRM está desligado.', status: :forbidden) unless self.class.enabled?
      raise NotAllowed.new('INVALID_MESSAGE', 'Mensagem vazia ou acima de 4096 caracteres.') if text.blank? || text.length > MAX_LENGTH

      phone = recipient_phone
      raise NotAllowed.new('NO_RECIPIENT', 'Contato sem WhatsApp válido para esta conversa.') unless phone
      raise NotAllowed.new('NO_OPT_IN', 'O contato não escreveu nas últimas 24 h; não é possível iniciar conversa.') unless reply_window_open?

      phone
    end

    def recipient_phone
      return nil unless @contact

      phone = Sales::WhatsappIngestionJob.normalized_phone(@contact.whatsapp.presence || @contact.phone)
      return nil unless phone
      return nil unless ActiveSupport::SecurityUtils.secure_compare(
        Sales::WhatsappIngestionJob.contact_hash(phone), @thread.contact_hash
      )

      phone
    end

    def reply_window_open?
      last_inbound = @thread.messages.where(direction: 'inbound').maximum(:occurred_at)
      last_inbound.present? && last_inbound >= REPLY_WINDOW.ago
    end

    # Envio pelo WAHA, a mesma instância usada pela ingestão.
    class WahaGateway
      def send_text(phone:, text:, session:)
        api_key = VoiceReviews::Config.waha_api_key
        raise NotAllowed.new('PROVIDER_NOT_CONFIGURED', 'WAHA não configurado.', status: :service_unavailable) if api_key.blank?

        response = HTTParty.post(
          "#{VoiceReviews::Config.waha_base_url}/api/sendText",
          headers: { 'X-Api-Key' => api_key, 'Content-Type' => 'application/json' },
          body: { session: session.presence || VoiceReviews::Config.waha_session,
                  chatId: "#{phone.delete_prefix('+')}@c.us", text: text }.to_json,
          timeout: 15
        )
        raise NotAllowed.new('PROVIDER_ERROR', "Falha ao enviar pelo WAHA (#{response.code}).", status: :bad_gateway) unless response.success?

        extract_id(response.parsed_response)
      rescue HTTParty::Error, Net::OpenTimeout, Net::ReadTimeout, SocketError, Errno::ECONNREFUSED => e
        raise NotAllowed.new('PROVIDER_ERROR', "Falha de conexão com o WAHA: #{e.class}.", status: :bad_gateway)
      end

      private

      def extract_id(body)
        return nil unless body.is_a?(Hash)

        id = body['id']
        id = id['_serialized'] || id['id'] if id.is_a?(Hash)
        id&.to_s
      end
    end
  end
end
