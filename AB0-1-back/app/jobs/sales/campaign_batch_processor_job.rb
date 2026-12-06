# frozen_string_literal: true

module Sales
  class CampaignBatchProcessorJob < ApplicationJob
    # Fila própria: um disparo grande não atrasa importações, sync e e-mails transacionais.
    queue_as :campaigns

    PROVIDER_FAILURE_LIMIT = 3

    def perform(campaign_id, recipient_ids)
      campaign = ::Sales::Campaign.find_by(id: campaign_id)
      return unless campaign && campaign.status == 'dispatching'
      unless ::Sales::Messaging::SendingGate.enabled?
        campaign.update!(status: 'paused')
        return
      end

      recipients = ::Sales::CampaignRecipient.where(id: recipient_ids, sales_campaign_id: campaign_id, status: %w[pending failed])
      return if recipients.empty?

      template = campaign.email_template
      template_data = campaign.template_snapshot_present? ? campaign.template_snapshot : template_payload(template)
      unless template_data && (template_data['body_html'].present? || template_data['body_json'].present?)
        Rails.logger.error("[CampaignBatchProcessorJob] Abortando: Campanha ##{campaign.id} não possui template ou corpo configurado.")
        campaign.update!(status: 'failed')
        return
      end

      sender_id = campaign.user_id
      unless sender_id
        Rails.logger.error("[CampaignBatchProcessorJob] Abortando: Nenhum remetente válido (user_id ausente) na campanha ##{campaign.id}.")
        campaign.update!(status: 'failed')
        return
      end

      from_email = ENV['SALES_EMAIL_FROM'].presence || ENV['MAILER_FROM_EMAIL'].presence || campaign.company.try(:email).presence || 'growth@avaliasolar.com.br'

      consecutive_failures = 0
      recipients.each do |recipient|
        # Status lido por coluna (sem recarregar a campanha inteira) para respeitar pausa e cancelamento.
        break unless current_status(campaign) == 'dispatching'
        unless ::Sales::Messaging::SendingGate.enabled?
          campaign.update!(status: 'paused')
          break
        end

        begin
          recipient.with_lock do
            existing_message = recipient.email_message
            if existing_message.present?
              if existing_message.status == 'sent' || existing_message.status == 'delivered'
                recipient.mark_sent!(existing_message)
                next
              elsif existing_message.status == 'failed'
                err_msg = existing_message.metadata.is_a?(Hash) ? existing_message.metadata['error'] : nil
                recipient.mark_failed!(err_msg.presence || "Mensagem falhou em tentativa anterior")
                next
              end
            end

            email_message = existing_message || begin
              ::Sales::EmailMessage.create_or_find_by!(sales_campaign_recipient_id: recipient.id) do |msg|
                msg.company_id = campaign.company_id
                msg.sales_campaign_id = campaign.id
                msg.sales_account_id = recipient.sales_account_id
                msg.sales_contact_id = recipient.sales_contact_id
                msg.sender_user_id = sender_id
                msg.from_email = from_email
                msg.to_email = recipient.email
                msg.subject = template_data['subject_template'].presence || campaign.name
                msg.body_html = template_data['body_html']
                msg.body_json = template_data['body_json'] || {}
                msg.status = 'queued'
              end
            rescue ActiveRecord::RecordNotUnique
              ::Sales::EmailMessage.find_by!(sales_campaign_recipient_id: recipient.id)
            end

            # Send email
            throttle!
            ::Sales::SendEmailJob.perform_now(email_message.id)
            email_message.reload
            if email_message.status == 'sent' || email_message.status == 'delivered'
              consecutive_failures = 0
              recipient.mark_sent!(email_message)
            elsif current_status(campaign) != 'dispatching'
              next
            elsif email_message.status == 'failed' && email_message.metadata.is_a?(Hash) && email_message.metadata['error'] == 'SUPPRESSED_AT_SEND_TIME'
              recipient.update!(status: 'unsubscribed', error_message: 'SUPPRESSED_AT_SEND_TIME')
            else
              err_msg = email_message.metadata.is_a?(Hash) ? email_message.metadata['error'] : nil
              recipient.mark_failed!(err_msg.presence || "Envio falhou com status '#{email_message.status}'")
              consecutive_failures += 1
            end
          end
          if consecutive_failures >= PROVIDER_FAILURE_LIMIT
            pause_for_provider_failure!(campaign)
            break
          end
        rescue StandardError => e
          Rails.logger.error({ event: 'sales_campaign_recipient_send_failed', campaign_id: campaign.id,
                               recipient_id: recipient.id, error_class: e.class.name }.to_json)
          recipient.mark_failed!(e.class.name)
        end
      end
    end

    def current_status(campaign)
      ::Sales::Campaign.where(id: campaign.id).pick(:status)
    end

    # Falhas seguidas indicam problema no provedor: pausa em vez de trocar de provedor
    # no meio da campanha ou queimar a lista.
    def pause_for_provider_failure!(campaign)
      campaign.update!(status: 'paused')
      Rails.logger.error({ event: 'sales_campaign_paused_provider_failure', campaign_id: campaign.id,
                           consecutive_failures: PROVIDER_FAILURE_LIMIT }.to_json)
    end

    # Limite global de e-mails por segundo (todas as campanhas), via contador no cache.
    def throttle!
      limit = ENV.fetch('SALES_CAMPAIGN_MAX_PER_SECOND', '10').to_i
      return if limit <= 0

      5.times do
        second = Time.current.to_i
        count = Rails.cache.increment("sales:campaign_send_rate:#{second}", 1, expires_in: 5.seconds)
        return if count.nil? || count <= limit

        sleep([1.0 - (Time.current.to_f % 1), 0.05].max)
      end
    end

    def template_payload(template)
      return nil unless template

      {
        'subject_template' => template.subject_template,
        'body_html' => template.body_html,
        'body_json' => template.body_json
      }
    end
  end
end
