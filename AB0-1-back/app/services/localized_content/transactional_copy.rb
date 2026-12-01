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
      "Site:" => ["Website:","Sitio web:","Site:","网站："].freeze,
      "Sua conta foi aprovada!" => ["Your account has been approved!","¡Tu cuenta ha sido aprobada!","A sua conta foi aprovada!","您的账户已获批准！"].freeze,
      "Sua conta foi aprovada. Confirme seu e-mail para acessar." => ["Your account has been approved. Confirm your email to sign in.","Tu cuenta ha sido aprobada. Confirma tu correo para acceder.","A sua conta foi aprovada. Confirme o e-mail para aceder.","您的账户已获批准。请确认电子邮件以登录。"].freeze,
      "Conta aprovada" => ["Account approved","Cuenta aprobada","Conta aprovada","账户已批准"].freeze,
      "Seu acesso foi liberado" => ["Your access has been granted","Se ha habilitado tu acceso","O seu acesso foi autorizado","您的访问权限已开通"].freeze,
      "Sua conta foi aprovada. Confirme seu e-mail pelo link enviado separadamente e, depois, entre no Avalia Solar." => ["Your account has been approved. Confirm your email using the link sent separately, then sign in to Avalia Solar.","Tu cuenta ha sido aprobada. Confirma tu correo con el enlace enviado por separado y después accede a Avalia Solar.","A sua conta foi aprovada. Confirme o seu e-mail através da ligação enviada separadamente e, depois, entre no Avalia Solar.","您的账户已获批准。请使用另行发送的链接确认电子邮件，然后登录 Avalia Solar。"].freeze,
      "Sua conta foi aprovada. Confirme seu e-mail pelo link enviado separadamente e, depois, entre no Avalia Solar:" => ["Your account has been approved. Confirm your email using the link sent separately, then sign in to Avalia Solar:","Tu cuenta ha sido aprobada. Confirma tu correo con el enlace enviado por separado y después accede a Avalia Solar:","A sua conta foi aprovada. Confirme o seu e-mail através da ligação enviada separadamente e, depois, entre no Avalia Solar:","您的账户已获批准。请使用另行发送的链接确认电子邮件，然后登录 Avalia Solar："].freeze,
      "Entrar no Avalia Solar" => ["Sign in to Avalia Solar","Entrar en Avalia Solar","Entrar no Avalia Solar","登录 Avalia Solar"].freeze,
      "Atualização sobre sua conta" => ["Update about your account","Actualización sobre tu cuenta","Atualização sobre a sua conta","您的账户更新"].freeze,
      "Há uma atualização importante sobre sua conta." => ["There is an important update about your account.","Hay una actualización importante sobre tu cuenta.","Há uma atualização importante sobre a sua conta.","您的账户有重要更新。"].freeze,
      "Atualização da conta" => ["Account update","Actualización de la cuenta","Atualização da conta","账户更新"].freeze,
      "Não foi possível aprovar sua conta" => ["Your account could not be approved","No se pudo aprobar tu cuenta","Não foi possível aprovar a sua conta","您的账户未能获批"].freeze,
      "Nossa equipe não conseguiu aprovar o cadastro neste momento. Entre em contato com o suporte para revisar as informações." => ["Our team could not approve your registration at this time. Contact support to review your information.","Nuestro equipo no pudo aprobar el registro por el momento. Contacta con soporte para revisar la información.","A nossa equipa não conseguiu aprovar o registo neste momento. Contacte o apoio para rever as informações.","我们的团队目前无法批准您的注册。请联系支持团队核查信息。"].freeze,
      "Sua jornada no Avalia Solar começa agora." => ["Your journey on Avalia Solar starts now.","Tu experiencia en Avalia Solar comienza ahora.","A sua jornada no Avalia Solar começa agora.","您的 Avalia Solar 之旅从现在开始。"].freeze,
      "Boas-vindas" => ["Welcome","Bienvenida","Boas-vindas","欢迎"].freeze,
      "Bem-vindo ao Avalia Solar" => ["Welcome to Avalia Solar","Te damos la bienvenida a Avalia Solar","Bem-vindo ao Avalia Solar","欢迎来到 Avalia Solar"].freeze,
      "Sua conta está pronta. Encontre empresas, compare soluções e compartilhe experiências reais." => ["Your account is ready. Find companies, compare solutions and share real experiences.","Tu cuenta está lista. Encuentra empresas, compara soluciones y comparte experiencias reales.","A sua conta está pronta. Encontre empresas, compare soluções e partilhe experiências reais.","您的账户已就绪。查找企业、比较方案并分享真实体验。"].freeze,
      "Acessar minha conta" => ["Access my account","Acceder a mi cuenta","Aceder à minha conta","访问我的账户"].freeze,
      "Dados da sua conta foram atualizados" => ["Your account details have been updated","Se han actualizado los datos de tu cuenta","Os dados da sua conta foram atualizados","您的账户信息已更新"].freeze,
      "Dados da conta atualizados" => ["Account details updated","Datos de la cuenta actualizados","Dados da conta atualizados","账户信息已更新"].freeze,
      "Os seguintes dados importantes da sua conta foram alterados:" => ["The following important account details were changed:","Se han modificado los siguientes datos importantes de tu cuenta:","Foram alterados os seguintes dados importantes da sua conta:","您的账户以下重要信息已更改："].freeze,
      "Se você não reconhece essa alteração, entre em contato com o suporte imediatamente." => ["If you do not recognize this change, contact support immediately.","Si no reconoces este cambio, contacta con soporte inmediatamente.","Se não reconhece esta alteração, contacte o apoio imediatamente.","如果您不认识此更改，请立即联系支持团队。"].freeze,
      "Name" => ["Name","Nombre","Nome","姓名"].freeze,
      "Email" => ["Email","Correo electrónico","E-mail","电子邮件"].freeze,
      "Phone" => ["Phone","Teléfono","Telefone","电话"].freeze,
      "Password" => ["Password","Contraseña","Palavra-passe","密码"].freeze,
      "City" => ["City","Ciudad","Cidade","城市"].freeze,
      "State" => ["State","Estado","Estado","州"].freeze,
      "Birthdate" => ["Date of birth","Fecha de nacimiento","Data de nascimento","出生日期"].freeze
    }.freeze

    module_function

    def text(locale, source)
      index = TARGETS.index(locale)
      return source unless index

      COPY.fetch(source, [])[index] || source
    end
  end
end
