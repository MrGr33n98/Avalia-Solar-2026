# Uso: bin/rails runner script/catalog_ingestion_gateway.rb < request.json
# Lê a requisição JSON do STDIN (nunca de argumentos) e imprime uma linha marcada com o resultado.
require 'timeout'

locked = SolarPanelIngestion::Gateway.acquire_cli_slot
abort('CATALOG_GATEWAY_BUSY') unless locked

begin
  warn('CATALOG_GATEWAY_READY')
  $stderr.flush
  first_line = Timeout.timeout(300) { $stdin.gets }
  if first_line == "CATALOG_MFA_V2\n"
    request = JSON.parse(Timeout.timeout(300) { $stdin.gets }.to_s)
    if request['action'] == 'approve' &&
       Digest::SHA256.hexdigest(request.fetch('plan_text')) != request.fetch('plan_sha256')
      abort('CATALOG_GATEWAY_INVALID_PLAN')
    end
    warn('CATALOG_GATEWAY_MFA_READY_V2')
    $stderr.flush
    request['mfa'] = JSON.parse(Timeout.timeout(120) { $stdin.gets }.to_s)
  else
    request = JSON.parse(first_line.to_s + Timeout.timeout(300) { $stdin.read })
  end
  result = SolarPanelIngestion::Gateway.call(request)
  $stdout.puts(SolarPanelIngestion::Gateway::RESULT_MARKER + JSON.generate(result))
  exit(result[:ok] ? 0 : 1)
ensure
  SolarPanelIngestion::Gateway.release_cli_slot
end
