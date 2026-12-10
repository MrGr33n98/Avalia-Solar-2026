require 'rails_helper'

RSpec.describe EmailInterceptor do
  around do |example|
    previous = ENV.fetch('SAFE_EMAIL_DOMAINS', nil)
    ENV['SAFE_EMAIL_DOMAINS'] = 'avaliasolar.test'
    example.run
  ensure
    ENV['SAFE_EMAIL_DOMAINS'] = previous
  end

  def message(to:, cc: nil)
    Mail.new.tap do |mail|
      mail.to = to
      mail.cc = cc
      mail.from = 'no-reply@avaliasolar.test'
    end
  end

  it 'remove destinatários externos e mantém só os seguros' do
    mail = message(to: %w[ops@avaliasolar.test cliente@gmail.com], cc: %w[x@evilavaliasolar.test])
    described_class.delivering_email(mail)
    expect(mail.to).to eq(%w[ops@avaliasolar.test])
    expect(mail.cc).to be_blank
    expect(mail.perform_deliveries).to be(true)
  end

  it 'bloqueia a entrega quando nenhum destinatário é seguro' do
    mail = message(to: %w[cliente@gmail.com])
    described_class.delivering_email(mail)
    expect(mail.perform_deliveries).to be(false)
  end

  it 'aceita subdomínio do domínio seguro, mas não sufixo parecido' do
    expect(described_class.safe_address?('a@qa.avaliasolar.test')).to be(true)
    expect(described_class.safe_address?('a@evilavaliasolar.test')).to be(false)
  end
end
