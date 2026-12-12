require 'rails_helper'

RSpec.describe 'Admin::TwoFactor', type: :request do
  let(:admin) do
    AdminUser.create!(email: 'mfa-admin@example.com', password: 'Senha-forte-123!',
                      password_confirmation: 'Senha-forte-123!')
  end

  it 'exige login de administrador' do
    get '/admin/two_factor'

    expect(response).to have_http_status(:redirect)
  end

  context 'com administrador autenticado' do
    before { sign_in admin, scope: :admin_user }

    it 'exibe a página de ativação e gera o segredo TOTP' do
      get '/admin/two_factor'

      expect(response).to have_http_status(:ok)
      expect(admin.reload.otp_secret).to be_present
      expect(response.body).to include('<svg')
    end

    it 'ativa o TOTP com código válido e devolve códigos de recuperação' do
      get '/admin/two_factor'
      code = admin.reload.current_otp

      post '/admin/two_factor/enable', params: { code: code }

      expect(response).to have_http_status(:ok)
      expect(admin.reload.otp_required_for_login).to be(true)
      expect(admin.otp_backup_codes.size).to eq(10)
    end

    it 'habilita o operador a passar no OperatorMfa depois da ativação' do
      get '/admin/two_factor'
      post '/admin/two_factor/enable', params: { code: admin.reload.current_otp }
      admin.update_columns(consumed_timestep: nil)

      expect do
        MissionControl::OperatorMfa.verify_admin!(admin: admin.reload, password: 'Senha-forte-123!',
                                                  otp: admin.current_otp)
      end.not_to raise_error
    end

    it 'mantém o TOTP desativado com código inválido' do
      get '/admin/two_factor'

      post '/admin/two_factor/enable', params: { code: '000000' }

      expect(admin.reload.otp_required_for_login).to be(false)
    end
  end
end

RSpec.describe AdminUser, '#validate_and_consume_otp_backup_code!' do
  let(:admin) do
    described_class.create!(email: 'backup-admin@example.com', password: 'Senha-forte-123!',
                            password_confirmation: 'Senha-forte-123!')
  end

  it 'aceita cada código de recuperação uma única vez' do
    codes = admin.generate_otp_backup_codes!
    admin.save!

    expect(admin.otp_backup_codes).not_to include(codes.first)
    expect(admin.validate_and_consume_otp_backup_code!(codes.first)).to be(true)
    expect(admin.reload.otp_backup_codes.size).to eq(9)
    expect(admin.validate_and_consume_otp_backup_code!(codes.first)).to be(false)
  end
end
