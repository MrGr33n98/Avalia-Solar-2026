# frozen_string_literal: true

require 'rails_helper'
require 'nokogiri'

RSpec.describe CompanyAccessMailer, type: :mailer do
  let(:user) { create(:user, role: 'company', status: :active, company: nil, confirmed_at: Time.current) }
  # Long Unicode name with apostrophe and ampersand exercises MIME wrapping
  # and HTML escaping without relying on random factory names.
  let(:company) do
    create(:company, name: "D'Amore & Energia Solar São João Equipamentos Fotovoltaicos", status: 'active',
           moderation_status: 'approved')
  end

  def expect_company_in_both_parts(mail)
    expect(mail).to be_multipart
    expect(mail.text_part).to be_present
    expect(mail.html_part).to be_present
    expect(mail.text_part.body.decoded).to include(company.name)
    html = Nokogiri::HTML(mail.html_part.body.decoded)
    expect(html.text).to include(company.name)
    html
  end

  it 'renders access_granted email in both MIME parts' do
    mail = described_class.access_granted(user, company)

    expect(mail.subject).to eq('Acesso liberado para a empresa')
    expect(mail.to).to eq([user.email])
    html = expect_company_in_both_parts(mail)
    expect(mail.text_part.body.decoded).to include('foi aprovado.')
    expect(html.text).to include('foi aprovado.')
  end

  it 'renders access_rejected email in both MIME parts without losing company name or reason' do
    reason = "Não autorizado: revisão & documentação pendente"
    mail = described_class.access_rejected(user, company, reason)

    expect(mail.subject).to eq('Solicitação de acesso rejeitada')
    expect(mail.to).to eq([user.email])
    html = expect_company_in_both_parts(mail)
    expect(mail.text_part.body.decoded).to include('não foi aprovada.', reason)
    expect(html.text).to include('não foi aprovada.', reason)
  end

  it 'renders a safe fallback reason when the rejection has no reason' do
    mail = described_class.access_rejected(user, company, nil)

    html = expect_company_in_both_parts(mail)
    expect(mail.text_part.body.decoded).to include('Motivo não informado')
    expect(html.text).to include('Motivo não informado')
  end
end
