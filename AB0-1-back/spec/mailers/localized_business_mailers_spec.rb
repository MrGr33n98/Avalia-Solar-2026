# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Localized business and review mailers', type: :mailer do
  let(:user) { create(:user, name: 'Marina') }
  let(:company) { create(:company, name: 'Solar Exemplo', status: 'active', moderation_status: 'approved') }
  let(:review) { create(:review, user: user, company: company, rating: 4, reply: 'Resposta original') }

  before do
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with('LOCALIZED_TRANSACTIONAL_EMAIL_ENABLED').and_return('true')
    UserLocalePreference.create!(user: user, email_locale: 'en')
  end

  it 'localizes access messages without changing company identity or dashboard URL' do
    mail = CompanyAccessMailer.access_granted(user, company)
    expect(mail.subject).to eq('Company access granted')
    expect(mail.html_part.decoded).to include('Your access to Solar Exemplo has been approved.')
    expect(mail.text_part.decoded).to include("company_id=#{company.id}")
    rejected = CompanyAccessMailer.access_rejected(user, company, 'Documento original')
    expect(rejected.subject).to eq('Access request rejected')
    expect(rejected.text_part.decoded).to include('Reason: Documento original')
  end

  it 'localizes review notifications but keeps authored replies and notes unchanged' do
    mail = ReviewMailer.new_reply(review)
    expect(mail.subject).to eq('Your review received a reply')
    expect(mail.html_part.decoded).to include('Resposta original')
    expect(mail.text_part.decoded).to include('Solar Exemplo replied:')
    decision = ReviewDecisionMailer.with(review: review, new_status: 'approved', notes: 'Nota original').decision_notification
    expect(decision.subject).to eq('Your review has been approved')
    expect(decision.text_part.decoded).to include('Approved', 'Nota original')
  end

  it 'localizes system notification framing only' do
    mail = NotificationMailer.system_notification(user, 'new_follower', 'Conteúdo original')
    expect(mail.subject).to eq('You have a new follower!')
    expect(mail.html_part.decoded).to include('New notification', 'Conteúdo original')
    expect(mail.text_part.decoded).to include('Conteúdo original')
  end

  it 'retains Portuguese when the feature is disabled' do
    allow(ENV).to receive(:[]).with('LOCALIZED_TRANSACTIONAL_EMAIL_ENABLED').and_return(nil)
    expect(CompanyAccessMailer.access_granted(user, company).subject).to eq('Acesso liberado para a empresa')
  end
end
