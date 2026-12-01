# frozen_string_literal: true

namespace :localized_content do
  desc 'Recebe operação JSON pela entrada padrão; interface restrita ao operador do Rails'
  task operator: :environment do
    raw = $stdin.read(256_001)
    abort 'Payload excede o limite' if raw.bytesize > 256_000

    result = LocalizedContent::OperatorCommand.call(JSON.parse(raw))
    puts "I18N_RESULT=#{JSON.generate(result)}"
  end
end
