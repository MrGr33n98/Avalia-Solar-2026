# frozen_string_literal: true

# Uso: bundle exec rails runner script/staging_doctor.rb
# Fail-closed: sai com 1 se qualquer verificação falhar. Não imprime valores de configuração.
report = Ops::StagingDoctor.call
puts "STAGING_DOCTOR_RESULT #{JSON.generate(report)}"
exit(report[:ok] ? 0 : 1)
