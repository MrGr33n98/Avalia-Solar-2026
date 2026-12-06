# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Sales WhatsApp outbound', type: :request do
  let(:tenant) { create(:company) }
  let(:admin) { create(:user, role: 'admin', company: tenant) }
  let(:phone) { '+5565999998888' }
  let(:account) { Sales::Account.create!(company: tenant, owner: admin, name: 'Conta WhatsApp') }
  let(:contact) { Sales::Contact.create!(first_name: 'Ana', whatsapp: phone, account: account) }
  let!(:thread) do
    Sales::WhatsappThread.create!(
      company: tenant, provider: 'waha', provider_session: 'official',
      contact_hash: Sales::WhatsappIngestionJob.contact_hash(phone), contact: contact, account: account
    )
  end
  let(:gateway) { instance_double(Sales::WhatsappOutbound::WahaGateway, send_text: 'wamid-1') }

  def auth_headers(user)
    token = JWT.encode(
      { user_id: user.id, typ: 'access', exp: 24.hours.from_now.to_i, jti: SecureRandom.uuid },
      Rails.application.secret_key_base, 'HS256'
    )
    { 'Authorization' => "Bearer #{token}", 'Accept' => 'application/json' }
  end

  def inbound_at(time)
    thread.messages.create!(provider_message_id: SecureRandom.uuid, direction: 'inbound',
                            message_type: 'text', intent: 'human_requested', occurred_at: time)
  end

  def post_message(text = 'Olá, Ana!')
    post "/api/v1/sales/whatsapp_threads/#{thread.id}/messages", params: { text: text }, headers: auth_headers(admin)
  end

  before do
    allow(Sales::WhatsappOutbound::WahaGateway).to receive(:new).and_return(gateway)
    allow(ENV).to receive(:fetch).and_call_original
  end

  context 'com a flag desligada (padrão)' do
    it 'recusa com 403 e não chama o provedor' do
      inbound_at(1.hour.ago)
      post_message

      expect(response).to have_http_status(:forbidden)
      expect(JSON.parse(response.body).to_s).to include('WHATSAPP_OUTBOUND_DISABLED')
      expect(gateway).not_to have_received(:send_text)
    end
  end

  context 'com a flag ligada' do
    before { allow(ENV).to receive(:fetch).with('WHATSAPP_CRM_OUTBOUND_ENABLED', 'false').and_return('true') }

    it 'envia dentro da janela de 24 h e registra só os metadados' do
      inbound_at(2.hours.ago)

      expect { post_message }.to change { thread.messages.where(direction: 'outbound').count }.by(1)
      expect(response).to have_http_status(:created)
      expect(gateway).to have_received(:send_text).with(phone: phone, text: 'Olá, Ana!', session: 'official')

      sent = thread.messages.find_by(direction: 'outbound')
      expect(sent.provider_message_id).to eq('wamid-1')
      expect(sent.attributes.values.map(&:to_s)).not_to include('Olá, Ana!')
    end

    it 'recusa com 422 quando o contato não escreveu nas últimas 24 h' do
      inbound_at(2.days.ago)
      post_message

      expect(response).to have_http_status(:unprocessable_entity)
      expect(JSON.parse(response.body).to_s).to include('NO_OPT_IN')
      expect(gateway).not_to have_received(:send_text)
    end

    it 'recusa quando o telefone do contato não é o da conversa' do
      contact.update!(whatsapp: '+5565911112222')
      inbound_at(1.hour.ago)
      post_message

      expect(response).to have_http_status(:unprocessable_entity)
      expect(JSON.parse(response.body).to_s).to include('NO_RECIPIENT')
    end

    it 'recusa mensagem vazia' do
      inbound_at(1.hour.ago)
      post_message('   ')

      expect(response).to have_http_status(:unprocessable_entity)
      expect(JSON.parse(response.body).to_s).to include('INVALID_MESSAGE')
    end

    it 'não envia para conversa de outra empresa' do
      other = Sales::WhatsappThread.create!(company: create(:company), provider: 'waha',
                                            provider_session: 'official', contact_hash: 'c' * 64)
      post "/api/v1/sales/whatsapp_threads/#{other.id}/messages", params: { text: 'oi' }, headers: auth_headers(admin)

      expect(response).to have_http_status(:not_found)
    end
  end
end
