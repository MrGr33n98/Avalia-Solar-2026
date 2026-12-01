# frozen_string_literal: true

module LocalizedContent
  module TransactionalCopy
    TARGETS = %w[en es pt-PT zh-CN].freeze
    COPY = {
    "Confirme seu e-mail" => ["Confirm your email","Confirma tu correo electrónico","Confirme o seu e-mail","确认您的电子邮件"].freeze,
    "Confirme seu e-mail para concluir seu cadastro no Avalia Solar." => ["Confirm your email to complete your Avalia Solar registration.","Confirma tu correo electrónico para completar tu registro en Avalia Solar.","Confirme o seu e-mail para concluir o registo no Avalia Solar.","确认您的电子邮件以完成 Avalia Solar 注册。"].freeze,
    "Acesso seguro" => ["Secure access","Acceso seguro","Acesso seguro","安全访问"].freeze,
    "Olá," => ["Hello,","Hola,","Olá,","您好，"].freeze,
    "Confirme seu endereço de e-mail para concluir o cadastro e acessar o Avalia Solar." => ["Confirm your email address to complete registration and access Avalia Solar.","Confirma tu dirección de correo para completar el registro y acceder a Avalia Solar.","Confirme o endereço de e-mail para concluir o registo e aceder ao Avalia Solar.","请确认您的电子邮件地址以完成注册并访问 Avalia Solar。"].freeze,
    "Confirmar meu e-mail" => ["Confirm my email","Confirmar mi correo","Confirmar o meu e-mail","确认电子邮件"].freeze,
    "Se você não criou esta conta, ignore esta mensagem." => ["If you did not create this account, ignore this message.","Si no creaste esta cuenta, ignora este mensaje.","Se não criou esta conta, ignore esta mensagem.","如果您没有创建此账户，请忽略本邮件。"].freeze,
    "Redefinição de senha" => ["Password reset","Restablecimiento de contraseña","Redefinição da palavra-passe","重置密码"].freeze,
    "Use este link seguro para redefinir sua senha." => ["Use this secure link to reset your password.","Usa este enlace seguro para restablecer tu contraseña.","Utilize esta ligação segura para redefinir a palavra-passe.","请使用此安全链接重置密码。"].freeze,
    "Segurança da conta" => ["Account security","Seguridad de la cuenta","Segurança da conta","账户安全"].freeze,
    "Recebemos uma solicitação para redefinir a senha da sua conta." => ["We received a request to reset your account password.","Recibimos una solicitud para restablecer la contraseña de tu cuenta.","Recebemos um pedido para redefinir a palavra-passe da sua conta.","我们收到重置您账户密码的请求。"].freeze,
    "Redefinir minha senha" => ["Reset my password","Restablecer mi contraseña","Redefinir a minha palavra-passe","重置我的密码"].freeze,
    "Se você não solicitou a alteração, ignore este e-mail." => ["If you did not request this change, ignore this email.","Si no solicitaste este cambio, ignora este correo.","Se não pediu esta alteração, ignore este e-mail.","如果您没有请求此更改，请忽略本邮件。"].freeze,
    "Use o link seguro abaixo para criar uma nova senha." => ["Use the secure link below to create a new password.","Usa el enlace seguro siguiente para crear una contraseña nueva.","Utilize a ligação segura abaixo para criar uma nova palavra-passe.","请使用以下安全链接设置新密码。"].freeze,
    "Use o link seguro abaixo para criar uma nova senha:" => ["Use the secure link below to create a new password:","Usa el enlace seguro siguiente para crear una contraseña nueva:","Utilize a ligação segura abaixo para criar uma nova palavra-passe:","请使用以下安全链接设置新密码："].freeze,
    "Precisa de ajuda?" => ["Need help?","¿Necesitas ayuda?","Precisa de ajuda?","需要帮助？"].freeze,
    "Visitar o Avalia Solar" => ["Visit Avalia Solar","Visitar Avalia Solar","Visitar o Avalia Solar","访问 Avalia Solar"].freeze,
    "Política de privacidade" => ["Privacy policy","Política de privacidad","Política de privacidade","隐私政策"].freeze,
    "Todos os direitos reservados." => ["All rights reserved.","Todos los derechos reservados.","Todos os direitos reservados.","保留所有权利。"].freeze,
    "Equipe Avalia Solar" => ["Avalia Solar team","Equipo de Avalia Solar","Equipa Avalia Solar","Avalia Solar 团队"].freeze,
    "Suporte:" => ["Support:","Soporte:","Apoio:","支持："].freeze,
    "Site:" => ["Website:","Sitio web:","Site:","网站："].freeze
    }.freeze

    module_function

    def text(locale, source)
      index = TARGETS.index(locale)
      return source unless index

      COPY.fetch(source, [])[index] || source
    end
  end
end
