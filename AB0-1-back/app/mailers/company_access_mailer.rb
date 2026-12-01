class CompanyAccessMailer < ApplicationMailer
  def access_granted(user, company)
    @user = user
    @transactional_locale = UserLocalePreference.email_locale_for(user)
    @company = company
    @dashboard_url = frontend_url("/company-dashboard?company_id=#{company.id}")

    mail(
      to: @user.email,
      subject: transactional_text('Acesso liberado para a empresa')
    )
  end

  def access_rejected(user, company, reason)
    @user = user
    @transactional_locale = UserLocalePreference.email_locale_for(user)
    @company = company
    @reason = reason.presence || transactional_text('Motivo não informado')

    mail(
      to: @user.email,
      subject: transactional_text('Solicitação de acesso rejeitada')
    )
  end
end
