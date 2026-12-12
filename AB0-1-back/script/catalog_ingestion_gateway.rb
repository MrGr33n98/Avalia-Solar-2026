# Uso: bin/rails runner script/catalog_ingestion_gateway.rb < request.json
# Lê a requisição JSON do STDIN (nunca de argumentos) e imprime uma linha marcada com o resultado.
# Marcador de prontidão (STDERR): a CLI com `--otp ask` só pede o TOTP depois do boot, para o código não vencer.
$stderr.puts('CATALOG_GATEWAY_READY')
$stderr.flush
request = JSON.parse($stdin.read)
result = SolarPanelIngestion::Gateway.call(request)
$stdout.puts(SolarPanelIngestion::Gateway::RESULT_MARKER + JSON.generate(result))
exit(result[:ok] ? 0 : 1)
