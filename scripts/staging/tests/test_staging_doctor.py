import copy
import hashlib
import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import staging_doctor as doctor  # noqa: E402

# Valores fictícios de baixa entropia (não são segredos).
STAGING_FAKE = 's' * 24
PRODUCTION_FAKE = 'p' * 24

BASE = {
    'name': 'avalia-solar-staging',
    'services': {
        'db': {'volumes': [{'type': 'volume', 'source': 'db_data'}]},
        'redis': {'volumes': [{'type': 'volume', 'source': 'redis_data'}]},
        'backend': {'environment': {
            'DEPLOY_ENVIRONMENT': 'staging', 'DATABASE_URL': 'postgresql://u:p@db:5432/avalia_solar_staging',
            'REDIS_URL': 'redis://redis:6379/1', 'ACTIVE_STORAGE_SERVICE': 'local',
            'SAFE_EMAIL_DOMAINS': 'avaliasolar.test', 'STRIPE_SECRET_KEY': 'sk_test_x',
            'JWT_SECRET_KEY': STAGING_FAKE},
            'ports': [{'host_ip': '127.0.0.1', 'published': '3201', 'target': 3001}]},
        'worker': {'environment': {
            'DEPLOY_ENVIRONMENT': 'staging', 'DATABASE_URL': 'postgresql://u:p@db:5432/avalia_solar_staging',
            'REDIS_URL': 'redis://redis:6379/1'}},
        'frontend': {'environment': {'DEPLOY_ENVIRONMENT': 'staging',
                                     'NEXT_PUBLIC_API_BASE_URL': 'https://api.staging.avaliasolar.com.br'}},
    },
    'volumes': {'db_data': {'name': 'avalia-solar-staging_db_data'},
                'redis_data': {'name': 'avalia-solar-staging_redis_data'}},
    'networks': {'staging-internal': {'name': 'avalia-solar-staging_staging-internal'}},
}


def failed(report):
    return {c['name'] for c in report['checks'] if c['status'] == 'fail'}


def test_aprova_compose_isolado():
    report = doctor.diagnose(copy.deepcopy(BASE), {'JWT_SECRET_KEY': PRODUCTION_FAKE})
    assert failed(report) == set()
    assert report['ok'] is True


def test_reprova_reuso_da_stack_de_producao():
    cfg = copy.deepcopy(BASE)
    cfg['name'] = 'ab0'
    cfg['services']['backend']['container_name'] = 'ab0-backend'
    cfg['services']['backend']['environment'].update({
        'DATABASE_URL': 'postgresql://u:p@ab0-postgres:5432/prod', 'REDIS_URL': 'redis://ab0-redis:6379/1',
        'ACTIVE_STORAGE_SERVICE': 'spaces', 'SPACES_BUCKET': 'avalia-solar-assets',
        'STRIPE_SECRET_KEY': 'sk_live_x', 'N8N_WEBHOOK_URL': 'https://api.avaliasolar.com.br/hook'})
    cfg['services']['frontend']['environment']['NEXT_PUBLIC_API_BASE_URL'] = 'https://api.avaliasolar.com.br'
    cfg['services']['db']['ports'] = [{'published': '5432', 'target': 5432}]
    cfg['networks']['ab0-network'] = {'external': True}
    cfg['volumes']['db_data'] = {'external': True, 'name': 'ab0_db_data'}
    report = doctor.diagnose(cfg)
    assert {'project_name', 'container_names', 'data_volumes', 'networks', 'published_ports',
            'backend_database_target', 'backend_redis_target', 'storage', 'stripe_test_mode',
            'backend_production_urls', 'frontend_production_urls'} <= failed(report)


def test_detecta_segredo_de_producao_sem_imprimir_valor(tmp_path):
    secret = STAGING_FAKE
    report = doctor.diagnose(copy.deepcopy(BASE), {'SECRET_KEY_BASE': secret})
    assert 'no_production_secrets' in failed(report)
    assert secret not in json.dumps(report)
    assert hashlib.sha256(secret.encode()).hexdigest() not in json.dumps(report)


def test_cli_sai_com_1_quando_falha(tmp_path):
    cfg = copy.deepcopy(BASE)
    cfg['services']['worker']['environment']['DEPLOY_ENVIRONMENT'] = ''
    path = tmp_path / 'compose.json'
    path.write_text(json.dumps(cfg))
    result = subprocess.run([sys.executable, '-I', str(Path(doctor.__file__)), '--compose-json', str(path)],
                            capture_output=True, text=True)
    assert result.returncode == 1
    assert 'worker_deploy_marker' in result.stdout


def test_reprova_chave_de_criptografia_do_mfa_reutilizada_da_producao():
    # ADR-0012: a seed TOTP dos admins é cifrada com ACTIVE_RECORD_ENCRYPTION_*; staging exige chaves próprias.
    cfg = copy.deepcopy(BASE)
    key = 'ar-encryption-producao-0001'
    cfg['services']['backend']['environment']['ACTIVE_RECORD_ENCRYPTION_KEY_DERIVATION_SALT'] = key
    report = doctor.diagnose(cfg, {'ACTIVE_RECORD_ENCRYPTION_KEY_DERIVATION_SALT': key})
    assert 'no_production_secrets' in failed(report)
    assert key not in json.dumps(report)
