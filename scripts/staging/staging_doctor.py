#!/usr/bin/env python3
"""Staging doctor (host): valida o isolamento de um projeto Compose de staging, fail-closed.

Uso:
  docker compose -f docker-compose.staging.yml config --format json | \
    python3 staging_doctor.py --compose-json - [--production-env /caminho/.env-producao]

Sai com 1 se qualquer verificação falhar. Nunca imprime valores de variáveis: só nomes de chaves.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from urllib.parse import urlsplit

PRODUCTION_PROJECTS = {'ab0', 'avalia-solar-2026', 'avaliasolar', 'avalia-solar'}
PRODUCTION_CONTAINERS = {'ab0-backend', 'ab0-worker', 'ab0-frontend', 'ab0-postgres', 'ab0-redis', 'ab0-waha'}
PRODUCTION_HOSTS = {'avaliasolar.com.br', 'www.avaliasolar.com.br', 'api.avaliasolar.com.br', 'app.avaliasolar.com.br',
                    'mcp.avaliasolar.com.br', 'f.avaliasolar.com.br'}
PRODUCTION_BUCKETS = {'avalia-solar-assets'}
REQUIRED_SERVICES = {'db', 'redis', 'backend', 'worker', 'frontend'}
APP_SERVICES = ('backend', 'worker', 'frontend')
SECRET_KEY = re.compile(r'(SECRET|PASSWORD|PASS|TOKEN|KEY|DSN|CREDENTIAL)', re.I)
URL_VALUE = re.compile(r'^[a-z][a-z0-9+.-]*://', re.I)


def _env(service: dict) -> dict[str, str]:
    raw = service.get('environment') or {}
    if isinstance(raw, list):
        return dict(item.split('=', 1) if '=' in item else (item, '') for item in raw)
    return {k: '' if v is None else str(v) for k, v in raw.items()}


def _host(value: str) -> str:
    try:
        return (urlsplit(value).hostname or '').lower()
    except ValueError:
        return ''


def parse_env_file(text: str) -> dict[str, str]:
    values = {}
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith('#') or '=' not in line:
            continue
        key, value = line.split('=', 1)
        values[key.strip().removeprefix('export ').strip()] = value.strip().strip('"').strip("'")
    return values


def diagnose(config: dict, production_env: dict[str, str] | None = None) -> dict:
    checks: list[dict] = []

    def add(name: str, ok: bool, reason: str) -> None:
        checks.append({'name': name, 'status': 'pass' if ok else 'fail', 'reason': None if ok else reason})

    project = str(config.get('name', '')).lower()
    services = config.get('services', {})
    add('project_name', bool(project) and project not in PRODUCTION_PROJECTS and 'staging' in project,
        'projeto Compose precisa ser dedicado e conter "staging"')
    add('required_services', REQUIRED_SERVICES <= services.keys(),
        f'serviços ausentes: {sorted(REQUIRED_SERVICES - services.keys())}')

    names = {s.get('container_name') for s in services.values() if s.get('container_name')}
    add('container_names', not (names & PRODUCTION_CONTAINERS), 'nomes de container de produção')

    volumes = config.get('volumes', {})
    bad_volumes = []
    for key in ('db', 'redis'):
        for mount in services.get(key, {}).get('volumes', []):
            source = mount.get('source') if isinstance(mount, dict) else None
            vol = volumes.get(source, {}) if source else {}
            if isinstance(mount, dict) and mount.get('type') == 'bind':
                bad_volumes.append(f'{key}:bind')
            elif vol.get('external') or (source and not str(vol.get('name', '')).startswith(f'{project}_')):
                bad_volumes.append(f'{key}:{source}')
    add('data_volumes', not bad_volumes, f'volumes não isolados: {bad_volumes}')

    networks = config.get('networks', {})
    shared = sorted(n for n, spec in networks.items() if (spec or {}).get('external'))
    add('networks', not shared, f'redes externas compartilhadas: {shared}')

    public_ports = []
    for name, service in services.items():
        for port in service.get('ports', []) or []:
            host_ip = port.get('host_ip') if isinstance(port, dict) else None
            if port and (not host_ip or host_ip not in {'127.0.0.1', '::1'}):
                public_ports.append(name)
    add('published_ports', not public_ports, f'portas publicadas fora do loopback: {sorted(set(public_ports))}')

    for key in ('backend', 'worker'):
        env = _env(services.get(key, {}))
        db_target = _host(env.get('DATABASE_URL', '')) or env.get('POSTGRES_HOST', '').lower()
        redis_target = _host(env.get('REDIS_URL', ''))
        allowed_db = {'db', str(services.get('db', {}).get('container_name', '')).lower()}
        allowed_redis = {'redis', str(services.get('redis', {}).get('container_name', '')).lower()}
        add(f'{key}_database_target', db_target in allowed_db, 'banco fora do serviço db do projeto')
        add(f'{key}_redis_target', redis_target in allowed_redis, 'Redis/filas fora do serviço redis do projeto')

    for key in APP_SERVICES:
        env = _env(services.get(key, {}))
        add(f'{key}_deploy_marker', env.get('DEPLOY_ENVIRONMENT') == 'staging', 'DEPLOY_ENVIRONMENT=staging ausente')
        leaking = sorted(k for k, v in env.items() if URL_VALUE.match(v) and
                         (_host(v) in PRODUCTION_HOSTS or _host(v) in PRODUCTION_CONTAINERS))
        add(f'{key}_production_urls', not leaking, f'URLs de produção em: {leaking}')

    backend = _env(services.get('backend', {}))
    storage_ok = backend.get('ACTIVE_STORAGE_SERVICE') == 'local' or (
        backend.get('SPACES_BUCKET', 'avalia-solar-assets') not in PRODUCTION_BUCKETS
        and 'staging' in backend.get('SPACES_BUCKET', '').lower())
    add('storage', storage_ok, 'storage precisa ser local ou bucket dedicado de staging')
    stripe = backend.get('STRIPE_SECRET_KEY', '')
    add('stripe_test_mode', not stripe or stripe.startswith(('sk_test_', 'rk_test_')), 'Stripe sem chave de teste')
    mp = backend.get('MERCADOPAGO_ACCESS_TOKEN', '')
    add('mercadopago_test_mode', not mp or mp.startswith('TEST-'), 'MercadoPago sem token de teste')
    add('email_safe_domains', bool(backend.get('SAFE_EMAIL_DOMAINS', '').strip()), 'SAFE_EMAIL_DOMAINS vazio')

    if production_env is not None:
        prod_secrets = {hashlib.sha256(v.encode()).hexdigest() for k, v in production_env.items()
                        if SECRET_KEY.search(k) and len(v) >= 8}
        reused = sorted({k for key in APP_SERVICES for k, v in _env(services.get(key, {})).items()
                         if SECRET_KEY.search(k) and len(v) >= 8
                         and hashlib.sha256(v.encode()).hexdigest() in prod_secrets})
        add('no_production_secrets', not reused, f'segredos de produção reutilizados em: {reused}')

    return {'ok': all(c['status'] == 'pass' for c in checks), 'checks': checks}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--compose-json', required=True, help="saída de 'docker compose config --format json' ou -")
    parser.add_argument('--production-env', help='arquivo .env de produção para detectar segredos reutilizados')
    args = parser.parse_args(argv)
    raw = sys.stdin.read() if args.compose_json == '-' else open(args.compose_json, encoding='utf-8').read()
    production = None
    if args.production_env:
        with open(args.production_env, encoding='utf-8') as stream:
            production = parse_env_file(stream.read())
    report = diagnose(json.loads(raw), production)
    print('STAGING_DOCTOR_RESULT ' + json.dumps(report, ensure_ascii=False, sort_keys=True))
    return 0 if report['ok'] else 1


if __name__ == '__main__':
    sys.exit(main())
