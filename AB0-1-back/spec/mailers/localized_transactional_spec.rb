# frozen_string_literal: true

require 'rails_helper'

RSpec.describe UserMailer, type: :mailer do
  let(:user) { create(:user, name: 'Marina') }

  before do
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with('LOCALIZED_TRANSACTIONAL_EMAIL_ENABLED').and_return('true')
  end

  {
    'en' => ['Confirm your email', 'Password reset'],
    'es' => ['Confirma tu correo electrónico', 'Restablecimiento de contraseña'],
    'pt-PT' => ['Confirme o seu e-mail', 'Redefinição da palavra-passe'],
    'zh-CN' => ['确认您的电子邮件', '重置密码']
  }.each do |locale, (confirmation, reset)|
    it "localizes multipart security mail in #{locale} without changing links" do
      UserLocalePreference.create!(user: user, email_locale: locale)
      mail = described_class.email_confirmation(user, 'token-seguro')
      expect(mail.subject).to eq(confirmation)
      expect(mail.html_part.decoded).to include("lang=\"#{locale}\"", confirmation)
      expect(mail.text_part.decoded).to include(confirmation, '/confirm-email#token=token-seguro')
      password_mail = described_class.reset_password_instructions(user, 'reset-seguro')
      expect(password_mail.subject).to eq(reset)
      expect(password_mail.html_part.decoded).to include(reset)
      expect(password_mail.text_part.decoded).to include('/reset-password#token=reset-seguro')
    end
  end

  it 'localizes approval, rejection, welcome and account-change notices without exposing values' do
    UserLocalePreference.create!(user: user, email_locale: 'en')
    expect(described_class.approval_email(user).subject).to eq('Your account has been approved!')
    expect(described_class.rejection_email(user).subject).to eq('Update about your account')
    expect(described_class.welcome(user).subject).to eq('Welcome to Avalia Solar')
    mail = described_class.account_updated(user, { phone: ['old-private-number', 'new-private-number'] })
    expect(mail.subject).to eq('Your account details have been updated')
    expect(mail.html_part.decoded).to include('Phone')
    expect(mail.text_part.decoded).not_to include('old-private-number', 'new-private-number')
  end

  it 'retains the original language when disabled' do
    UserLocalePreference.create!(user: user, email_locale: 'en')
    allow(ENV).to receive(:[]).with('LOCALIZED_TRANSACTIONAL_EMAIL_ENABLED').and_return(nil)
    expect(described_class.email_confirmation(user, 'token').subject).to eq('Confirme seu e-mail')
  end
end
