# frozen_string_literal: true

require 'rails_helper'

RSpec.describe Sales::Messaging::UnsubscribeHeaders do
  let(:email_message) { instance_double(Sales::EmailMessage) }

  before do
    allow(Sales::Messaging::UnsubscribeToken).to receive(:generate).with(email_message).and_return('tok-123')
    allow(Sales::Messaging::TrackingHost).to receive(:origin).and_return('https://app.avaliasolar.com.br')
  end

  it 'monta os dois cabeçalhos de descadastro em um clique' do
    expect(described_class.for(email_message)).to eq(
      'List-Unsubscribe' => '<https://app.avaliasolar.com.br/t/email/unsubscribe/tok-123>',
      'List-Unsubscribe-Post' => 'List-Unsubscribe=One-Click'
    )
  end

  it 'é usado pelo provedor Brevo no payload' do
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with('BREVO_API_KEY').and_return('brevo-test')
    allow(Sales::Messaging::TrackingRewriter).to receive(:apply_tracking).and_return('<p>Oi</p>')
    message = instance_double(Sales::EmailMessage, participants: [], to_email: 'lead@exemplo.com.br', sender_user: nil,
                                                   from_email: 'growth@avaliasolar.com.br', subject: 'Oi', body_html: '<p>Oi</p>',
                                                   body_text: 'Oi', attachments: [])
    allow(Sales::Messaging::UnsubscribeToken).to receive(:generate).with(message).and_return('tok-9')
    sent_body = nil
    http = instance_double(Net::HTTP)
    allow(Net::HTTP).to receive(:new).and_return(http)
    allow(http).to receive(:use_ssl=)
    allow(http).to receive(:open_timeout=)
    allow(http).to receive(:read_timeout=)
    allow(http).to receive(:request) do |req|
      sent_body = JSON.parse(req.body)
      Net::HTTPSuccess.new('1.1', '201', 'Created').tap { |r| allow(r).to receive(:body).and_return('{"messageId":"m-1"}') }
    end

    Sales::Messaging::Providers::Brevo.new.send_message(message)

    expect(sent_body['headers']).to include('List-Unsubscribe-Post' => 'List-Unsubscribe=One-Click')
    expect(sent_body['headers']['List-Unsubscribe']).to include('/t/email/unsubscribe/tok-9')
  end
end
