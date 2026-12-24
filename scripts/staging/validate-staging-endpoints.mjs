#!/usr/bin/env node
// Valida, fail-closed, os endpoints de staging usados no build. Sem fallback para produção:
// variável ausente, host de produção ou host sem marcador staging interrompem o workflow.
const PRODUCTION_HOSTS = new Set([
  'avaliasolar.com.br', 'www.avaliasolar.com.br', 'api.avaliasolar.com.br',
  'app.avaliasolar.com.br', 'mcp.avaliasolar.com.br', 'f.avaliasolar.com.br',
]);
const STAGING_LABEL = /(^|[.-])(staging|stage|stg)([.-]|$)/i;

export function stageUrl(value, name) {
  let url;
  try { url = new URL(value); } catch { throw new Error(`${name} precisa ser configurada explicitamente.`); }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
    throw new Error(`${name} precisa ser uma URL HTTPS simples.`);
  }
  if (PRODUCTION_HOSTS.has(url.hostname.toLowerCase()) || !STAGING_LABEL.test(url.hostname)) {
    throw new Error(`${name} precisa apontar para um host dedicado de staging.`);
  }
  return url;
}

export function validate(env) {
  if (env.ISOLATION_CONFIRMED !== 'true') {
    throw new Error('Confirme o isolamento de staging (confirm_staging_isolation) antes do deploy.');
  }
  const api = stageUrl(env.STAGING_API_URL, 'STAGING_API_URL');
  const base = stageUrl(env.STAGING_API_BASE_URL, 'STAGING_API_BASE_URL');
  stageUrl(env.STAGING_SITE_URL, 'STAGING_SITE_URL');
  if (api.origin !== base.origin) throw new Error('STAGING_API_URL e STAGING_API_BASE_URL precisam ter a mesma origem.');
  return true;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    validate(process.env);
    console.log('Endpoints de staging validados; nenhum fallback para produção.');
  } catch (error) {
    console.error(`::error::${error.message}`);
    process.exit(1);
  }
}
