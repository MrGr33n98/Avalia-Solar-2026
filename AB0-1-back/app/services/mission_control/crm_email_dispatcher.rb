# frozen_string_literal: true

require 'cgi'
require 'securerandom'

module MissionControl
  # Governed CRM Email dispatcher (Zoho Mail API -> AWS SES -> Brevo via Sales::SendEmailJob).
  # Enforces @avaliasolar.com.br sender allowlist, tenant ownership, suppression list, and LGPD opt-out.
  class CRMEmailDispatcher
    ALLOWED_SENDER_DOMAIN = /\A[^@\s,;]+@avaliasolar\.com\.br\z/i
    EMAIL_FORMAT = /\A[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+\z/
    OPT_OUT_PURPOSES = %w[email marketing outreach commercial].freeze

    def self.preview(operation, record, input)
      spec = resolve_spec(operation, record, input)
      validate_delivery_policy!(spec)

      [
        { 'field' => 'company_id', 'before' => nil, 'after' => spec[:company_id] },
        { 'field' => 'from_email', 'before' => nil, 'after' => spec[:from_email] },
        { 'field' => 'to_email', 'before' => nil, 'after' => spec[:to_email] },
        { 'field' => 'cc', 'before' => nil, 'after' => spec[:cc] },
        { 'field' => 'subject', 'before' => nil, 'after' => spec[:subject] },
        { 'field' => 'provider_route', 'before' => nil, 'after' => spec[:provider_route] },
        { 'field' => 'sending_gate_enabled', 'before' => nil, 'after' => ::Sales::Messaging::SendingGate.enabled? },
        { 'field' => 'template_id', 'before' => nil, 'after' => spec[:template]&.id }
      ]
    end

    def self.apply!(operation, record, input, admin:)
      spec = resolve_spec(operation, record, input)
      validate_delivery_policy!(spec)

      email = persist_message!(spec, admin: admin)
      ::Sales::SendEmailJob.perform_later(email.id)
      email
    end

    def self.resolve_spec(operation, record, input)
      if operation == 'crm_email.send_template'
        resolve_template_spec(record, input)
      elsif operation == 'crm_email.send'
        resolve_direct_spec(input)
      else
        raise TypedAdapters::Invalid
      end
    end
    private_class_method :resolve_spec

    def self.resolve_direct_spec(input)
      company_id = input.fetch('company_id')
      raise TypedAdapters::Invalid unless Company.exists?(id: company_id)

      build_spec(
        company_id: company_id,
        input: input,
        subject: input.fetch('subject'),
        body_text: input.fetch('body_text'),
        body_html: input['body_html'].presence || plain_to_html(input.fetch('body_text')),
        body_json: {},
        template: nil
      )
    end
    private_class_method :resolve_direct_spec

    def self.resolve_template_spec(template, input)
      raise TypedAdapters::Invalid unless template.is_a?(::Sales::EmailTemplate) && template.status == 'active'

      build_spec(
        company_id: template.company_id,
        input: input,
        subject: template.subject_template,
        body_text: ActionController::Base.helpers.strip_tags(template.body_html.to_s).strip.presence || template.name,
        body_html: template.body_html,
        body_json: template.body_json || {},
        template: template
      )
    end
    private_class_method :resolve_template_spec

    def self.build_spec(company_id:, input:, subject:, body_text:, body_html:, body_json:, template:)
      mailbox = resolve_mailbox(company_id, input['sales_email_account_id'])
      from_email = resolve_from_email(input['from_email'], mailbox)
      to_email = input.fetch('to_email').to_s.strip.downcase
      cc = normalize_cc(input['cc'])

      {
        company_id: company_id,
        mailbox: mailbox,
        from_email: from_email,
        to_email: to_email,
        cc: cc,
        subject: sanitize_header(subject),
        body_text: body_text.to_s,
        body_html: body_html.to_s,
        body_json: body_json,
        sales_account_id: input['sales_account_id'],
        sales_contact_id: input['sales_contact_id'],
        sales_opportunity_id: input['sales_opportunity_id'],
        reason: input.fetch('reason').to_s,
        template: template,
        provider_route: mailbox&.zoho? && mailbox.connection_status == 'healthy' ? 'zoho_mail_api' : 'aws_ses_api'
      }
    end
    private_class_method :build_spec

    def self.resolve_mailbox(company_id, mailbox_id)
      if mailbox_id.present?
        mailbox = ::Sales::EmailAccount.find_by(id: mailbox_id, company_id: company_id)
        raise TypedAdapters::Invalid unless mailbox

        return mailbox
      end

      ::Sales::EmailAccount.connected.where(company_id: company_id, provider: 'zoho').order(id: :asc).first
    end
    private_class_method :resolve_mailbox

    def self.resolve_from_email(explicit_from, mailbox)
      candidate = explicit_from.presence ||
                  mailbox&.email.presence ||
                  ENV['SALES_EMAIL_FROM'].presence ||
                  'contato@avaliasolar.com.br'
      candidate.to_s.strip.downcase
    end
    private_class_method :resolve_from_email

    def self.normalize_cc(cc_list)
      Array(cc_list).map { |addr| addr.to_s.strip.downcase }.reject(&:blank?).uniq
    end
    private_class_method :normalize_cc

    def self.validate_delivery_policy!(spec)
      raise TypedAdapters::Invalid unless ALLOWED_SENDER_DOMAIN.match?(spec[:from_email])
      raise TypedAdapters::Invalid unless EMAIL_FORMAT.match?(spec[:to_email])
      raise TypedAdapters::Invalid unless spec[:cc].all? { |addr| EMAIL_FORMAT.match?(addr) }
      raise TypedAdapters::Invalid if spec[:subject].blank?

      validate_tenant_links!(spec)
      validate_suppression_and_consent!(spec)
    end
    private_class_method :validate_delivery_policy!

    def self.validate_tenant_links!(spec)
      cid = spec[:company_id]
      if spec[:sales_account_id].present?
        raise TypedAdapters::Invalid unless ::Sales::Account.exists?(id: spec[:sales_account_id], company_id: cid)
      end
      if spec[:sales_contact_id].present?
        contact_ok = ::Sales::Contact.joins(:account)
                                     .exists?(id: spec[:sales_contact_id], sales_accounts: { company_id: cid })
        raise TypedAdapters::Invalid unless contact_ok
      end
      return unless spec[:sales_opportunity_id].present?

      opp_ok = ::Sales::Opportunity.joins(:account)
                                   .exists?(id: spec[:sales_opportunity_id], sales_accounts: { company_id: cid })
      raise TypedAdapters::Invalid unless opp_ok
    end
    private_class_method :validate_tenant_links!

    def self.validate_suppression_and_consent!(spec)
      cid = spec[:company_id]
      recipients = [spec[:to_email], *spec[:cc]]
      recipients.each do |addr|
        raise TypedAdapters::Invalid if ::Sales::Messaging::SuppressionChecker.blocked?(company_id: cid, email: addr)
        raise TypedAdapters::Invalid if lgpd_revoked?(cid, addr)
      end
    end
    private_class_method :validate_suppression_and_consent!

    def self.lgpd_revoked?(company_id, email_address)
      contact_ids = ::Sales::Contact.joins(:account)
                                    .where(sales_accounts: { company_id: company_id })
                                    .where('LOWER(sales_contacts.email) = ?', email_address)
                                    .pluck(:id)
      return false if contact_ids.empty?

      ::Sales::Consent.where(contact_id: contact_ids, purpose: OPT_OUT_PURPOSES, granted: false)
                      .where.not(revoked_at: nil)
                      .exists?
    end
    private_class_method :lgpd_revoked?

    def self.persist_message!(spec, admin:)
      now = Time.current
      thread = ::Sales::EmailThread.create!(
        company_id: spec[:company_id],
        sales_account_id: spec[:sales_account_id],
        sales_contact_id: spec[:sales_contact_id],
        sales_opportunity_id: spec[:sales_opportunity_id],
        sales_email_account_id: spec[:mailbox]&.id,
        subject_normalized: spec[:subject].downcase.gsub(/\A(re|fwd):\s*/i, '').strip,
        first_message_at: now,
        last_message_at: now,
        message_count: 1,
        status: 'open'
      )

      email = ::Sales::EmailMessage.create!(
        company_id: spec[:company_id],
        sales_email_thread_id: thread.id,
        sales_account_id: spec[:sales_account_id],
        sales_contact_id: spec[:sales_contact_id],
        sales_opportunity_id: spec[:sales_opportunity_id],
        sales_email_account_id: spec[:mailbox]&.id,
        sender_user_id: spec[:mailbox]&.user_id,
        provider: spec[:provider_route] == 'zoho_mail_api' ? 'zoho' : 'aws_ses',
        message_id: "<#{SecureRandom.uuid}@avaliasolar.com.br>",
        direction: 'outbound',
        from_email: spec[:from_email],
        to_email: spec[:to_email],
        cc: spec[:cc].join(', ').presence,
        subject: spec[:subject],
        body_text: spec[:body_text],
        body_html: spec[:body_html],
        body_json: spec[:body_json],
        status: 'queued',
        metadata: {
          'source' => 'mission_control_cli',
          'admin_user_id' => admin.id,
          'reason' => spec[:reason],
          'template_id' => spec[:template]&.id
        }.compact
      )

      create_participants!(email, spec)
      email.register_event!(
        event_type: 'queued',
        source: 'sales_crm',
        dedupe_key: "mc-queued:#{email.id}",
        occurred_at: now
      )
      email
    end
    private_class_method :persist_message!

    def self.create_participants!(email, spec)
      { 'from' => [spec[:from_email]], 'to' => [spec[:to_email]], 'cc' => spec[:cc] }.each do |kind, list|
        list.each do |addr|
          email.participants.create!(company_id: email.company_id, email: addr, participant_type: kind)
        end
      end
    end
    private_class_method :create_participants!

    def self.plain_to_html(text)
      escaped = CGI.escapeHTML(text.to_s)
      "<p>#{escaped.gsub(/\r?\n/, '<br>')}</p>"
    end
    private_class_method :plain_to_html

    def self.sanitize_header(value)
      value.to_s.gsub(/[\r\n]/, ' ').strip
    end
    private_class_method :sanitize_header
  end
end

