"""CLI V1.1: comandos R0, escrita somente via gateway com plano aprovado e produção fechada."""

import json

import pytest
from click.testing import CliRunner

from cli_anything.avalia.avalia_cli import cli
from cli_anything.avalia.modules import catalog_gateway
from cli_anything.avalia.tests.test_catalog_pipeline import _plan, source  # noqa: F401


def _invoke(*args, env='local'):
    result = CliRunner().invoke(cli, ['--json', '--env', env, 'products', 'solar-panels', *args])
    return result, (json.loads(result.output) if result.output.strip().startswith('{') else None)


@pytest.fixture
def gateway(monkeypatch):
    calls = []
    responses = {}

    def fake(command, stdin):
        request = json.loads(stdin)
        calls.append(request)
        body = responses.get(request['action'], {'ok': True})
        return 0, 'log ruidoso\n' + catalog_gateway.RESULT_MARKER + json.dumps(body) + '\n', ''

    monkeypatch.setattr(catalog_gateway, '_subprocess_transport', fake)
    monkeypatch.setenv(catalog_gateway.COMMAND_ENV, json.dumps(['gateway-de-teste']))
    return calls, responses


def test_validate_rejeita_ids_duplicados(source):  # noqa: F811
    text = source['dataset'].read_text(encoding='utf-8')
    source['dataset'].write_text(text + text.splitlines()[1] + '\n', encoding='utf-8')
    result, data = _invoke('validate', '--csv', str(source['dataset']))
    assert result.exit_code == 2 and 'DUPLICATE_SOURCE_ID' in data['data']['message']


def test_preview_limita_entre_1_e_50(source):  # noqa: F811
    assert _invoke('preview', '--csv', str(source['dataset']), '--limit', '0')[0].exit_code == 2
    result, data = _invoke('preview', '--csv', str(source['dataset']), '--limit', '2')
    assert result.exit_code == 0 and [r['source_id'] for r in data['data']['preview']] == ['1', '2']


def test_dry_run_gera_plano_e_apply_dry_run_nao_chama_backend(source, tmp_path, gateway):  # noqa: F811
    out = tmp_path / 'plan'
    result, data = _invoke('dry-run', '--csv', str(source['dataset']), '--provenance-csv', str(source['provenance']),
                           '--full-source', str(source['full_source']), '--templates', str(source['templates']),
                           '--decisions', str(source['decisions']), '--report-dir', str(out))
    assert result.exit_code == 0, result.output
    assert data['data']['counts']['eligible'] == 2
    result, data = _invoke('apply', '--plan', str(out), '--reason', 'conferência de lotes', '--limit', '1')
    assert result.exit_code == 0 and data['data']['batches'] == [['1'], ['3']]
    assert gateway[0] == []


def test_producao_falha_fechado_sem_chamar_transporte(source, tmp_path, gateway):  # noqa: F811
    _plan(source, tmp_path / 'plan')
    result, data = _invoke('apply', '--plan', str(tmp_path / 'plan'), '--run-id', 'r1', '--actor-email', 'op@x.y',
                           '--reason', 'tentativa produtiva', '--apply', env='prod')
    assert result.exit_code == 2 and 'PRODUCTION_PLAN_NOT_AUTHORIZED' in data['data']['message']
    assert gateway[0] == []


def test_producao_nao_inicia_aprovacao_interativa(prod):
    result, data = _invoke('approve', '--plan', str(prod['plan']), '--actor-email', 'ap@x.y',
                           '--reason', 'aprovação produtiva', '--otp', 'ask', env='prod')
    assert result.exit_code == 2 and 'ADMIN_PREAUTH_REQUIRED' in data['data']['message']
    assert prod['calls'] == []


def test_producao_sem_arquivo_de_onda_nao_pede_credenciais(prod):
    result, data = _invoke('apply', '--plan', str(prod['plan']), '--run-id', 'r1', '--actor-email', 'op@x.y',
                           '--reason', 'onda produtiva', '--apply', '--otp', 'ask', env='prod')
    assert result.exit_code == 2 and 'WAVE_AUTHORIZATION_REQUIRED' in data['data']['message']
    assert prod['calls'] == []


def test_onda_nao_aceita_mfa_da_cli_ou_execucao_antes_do_aceite(prod):
    prod['responses']['status']['wave_authorization'] = {'claimed': False}
    result, data = _prod_apply(prod)
    assert result.exit_code == 2 and 'WAVE_OPERATOR_PREAUTH_REQUIRED' in data['data']['message']
    assert [call['action'] for call in prod['calls']] == ['status']
    assert 'mfa' not in prod['calls'][0]


def test_onda_aceita_nao_envia_otp_da_cli(prod):
    result, data = _invoke('apply', '--plan', str(prod['plan']), '--run-id', 'r1', '--actor-email', 'op@x.y',
                           '--reason', 'onda produtiva', '--limit', '1', '--authorization-file',
                           str(prod['authorization_file']), '--otp', 'ask', '--apply', env='prod')
    assert result.exit_code == 2 and 'não aceita senha ou OTP' in data['data']['message']
    assert [call['action'] for call in prod['calls']] == ['status']
    assert all('mfa' not in call for call in prod['calls'])


PROD_COMMAND = ['ssh', 'vm', 'docker run --rm -i --memory=384m imagem bundle exec rails runner gateway.rb']


@pytest.fixture
def prod(monkeypatch, source, tmp_path, gateway):  # noqa: F811
    built = _plan(source, tmp_path / 'plan')
    authorization_file = tmp_path / 'wave.json'
    authorization_file.write_text(json.dumps({
        'token': 'cgw_' + ('0' * 64), 'run_id': 'r1', 'authorization_id': 'auth-1',
        'plan_sha256': built['plan_sha256'], 'operator_email': 'op@x.y', 'source_ids': ['1'],
        'allowed_actions': ['apply', 'resume'], 'expires_at': '2099-01-01T00:00:00Z', 'claimed_at': 'accepted',
    }), encoding='utf-8')
    authorization_file.chmod(0o600)
    monkeypatch.setenv(catalog_gateway.COMMAND_ENV, json.dumps(PROD_COMMAND))
    monkeypatch.setenv(catalog_gateway.PRODUCTION_PLAN_ENV, built['plan_sha256'])
    monkeypatch.setenv(catalog_gateway.RESOURCE_PROBE_ENV, json.dumps(['ssh', 'vm', 'cat /proc/meminfo']))
    meminfo = {'text': 'MemAvailable:     900000 kB\nSwapFree:        400000 kB\n'}
    real = catalog_gateway._subprocess_transport

    def transport(command, stdin):
        if command[-1] == 'cat /proc/meminfo':
            return 0, meminfo['text'], ''
        return real(command, stdin)

    monkeypatch.setattr(catalog_gateway, '_subprocess_transport', transport)
    monkeypatch.setattr(catalog_gateway, '_http_status', lambda url: 200)
    gateway[1]['status'] = {'ok': True, 'plan_sha256': built['plan_sha256'], 'processable_source_ids': ['1'],
                            'wave_authorization': {'claimed': True}}
    return {'plan': tmp_path / 'plan', 'built': built, 'meminfo': meminfo, 'calls': gateway[0],
            'authorization_file': authorization_file, 'responses': gateway[1]}


def _prod_apply(prod):
    return _invoke('apply', '--plan', str(prod['plan']), '--run-id', 'r1', '--actor-email', 'op@x.y',
                   '--reason', 'onda produtiva', '--limit', '1', '--authorization-file',
                   str(prod['authorization_file']), '--apply', env='prod')


def test_producao_aplica_com_digest_autorizado_e_registra_a_guarda(prod):
    result, data = _prod_apply(prod)
    assert result.exit_code == 0, result.output
    assert [c['action'] for c in prod['calls']] == ['status', 'apply']
    assert data['data']['resource_guard'] == {'mem_available_mb': 879, 'swap_free_mb': 391, 'liveness_status': 200}


def test_producao_recusa_plano_diferente_do_digest_autorizado(prod, monkeypatch):
    monkeypatch.setenv(catalog_gateway.PRODUCTION_PLAN_ENV, 'a' * 64)
    result, data = _prod_apply(prod)
    assert result.exit_code == 2 and 'PRODUCTION_PLAN_NOT_AUTHORIZED' in data['data']['message']
    assert prod['calls'] == []


@pytest.mark.parametrize('command', [
    ['ssh', 'vm', 'docker exec -i ab0-backend bundle exec rails runner gateway.rb'],
    ['ssh', 'vm', 'docker run -i --memory=384m imagem rails runner gateway.rb'],
    ['ssh', 'vm', 'docker run --rm -i imagem rails runner gateway.rb'],
    ['ssh', 'vm', 'docker run --rm -i --memory=1g imagem rails runner gateway.rb'],
])
def test_producao_recusa_transporte_inseguro(prod, monkeypatch, command):
    monkeypatch.setenv(catalog_gateway.COMMAND_ENV, json.dumps(command))
    result, data = _prod_apply(prod)
    assert result.exit_code == 2 and 'UNSAFE_TRANSPORT' in data['data']['message']
    assert prod['calls'] == []


@pytest.mark.parametrize('meminfo,liveness', [
    ('MemAvailable:     200000 kB\nSwapFree:        400000 kB\n', 200),
    ('MemAvailable:     900000 kB\nSwapFree:        100000 kB\n', 200),
    ('MemAvailable:     900000 kB\nSwapFree:        400000 kB\n', 503),
    ('sem dados\n', 200),
])
def test_guarda_de_recursos_interrompe_antes_do_lote(prod, monkeypatch, meminfo, liveness):
    prod['meminfo']['text'] = meminfo
    monkeypatch.setattr(catalog_gateway, '_http_status', lambda url: liveness)
    result, data = _prod_apply(prod)
    assert result.exit_code == 2 and 'RESOURCE_GUARD' in data['data']['message']
    assert [c['action'] for c in prod['calls']] == ['status']


def test_guarda_sem_sonda_configurada_falha_fechado(prod, monkeypatch):
    monkeypatch.delenv(catalog_gateway.RESOURCE_PROBE_ENV)
    result, data = _prod_apply(prod)
    assert result.exit_code == 2 and 'RESOURCE_GUARD' in data['data']['message']


def test_aprovacao_em_producao_exige_o_digest_autorizado(prod, monkeypatch):
    monkeypatch.setenv(catalog_gateway.PRODUCTION_PLAN_ENV, 'b' * 64)
    result, data = _invoke('approve', '--plan', str(prod['plan']), '--actor-email', 'ap@x.y',
                           '--reason', 'aprovação produtiva', env='prod')
    assert result.exit_code == 2 and 'PRODUCTION_PLAN_NOT_AUTHORIZED' in data['data']['message']
    assert prod['calls'] == []


def test_apply_envia_somente_payloads_do_plano_aprovado(source, tmp_path, gateway):  # noqa: F811
    calls, responses = gateway
    built = _plan(source, tmp_path / 'plan')
    responses['status'] = {'ok': True, 'plan_sha256': built['plan_sha256'], 'processable_source_ids': ['3', '1']}
    responses['apply'] = {'ok': True, 'status': 'partial', 'processed': {'created': 1}}
    result, data = _invoke('apply', '--plan', str(tmp_path / 'plan'), '--run-id', 'r1', '--actor-email', 'op@x.y',
                           '--reason', 'lote piloto local', '--limit', '1', '--apply')
    assert result.exit_code == 0, result.output
    assert [c['action'] for c in calls] == ['status', 'apply']
    assert list(calls[1]['payloads']) == ['3'] and calls[1]['limit'] == 1
    assert json.loads(calls[1]['payloads']['3'])['policy']['status'] == 'draft'


def test_apply_recusa_plano_diferente_do_aprovado(source, tmp_path, gateway):  # noqa: F811
    calls, responses = gateway
    _plan(source, tmp_path / 'plan')
    responses['status'] = {'ok': True, 'plan_sha256': 'f' * 64, 'processable_source_ids': ['1']}
    result, data = _invoke('resume', '--plan', str(tmp_path / 'plan'), '--run-id', 'r1', '--actor-email', 'op@x.y',
                           '--reason', 'retomada local', '--apply')
    assert result.exit_code == 2 and 'PLAN_STALE' in data['data']['message']
    assert [c['action'] for c in calls] == ['status']


def test_sem_comando_configurado_falha_fechado(gateway, monkeypatch):
    monkeypatch.delenv(catalog_gateway.COMMAND_ENV)
    result, data = _invoke('status', '--run-id', 'r1')
    assert result.exit_code == 2 and catalog_gateway.COMMAND_ENV in data['data']['message']
    assert gateway[0] == []


def test_erros_do_gateway_e_rollback_default_dry_run(gateway):
    calls, responses = gateway
    responses['rollback'] = {'ok': False, 'errors': [{'code': 'NOT_AUTHORIZED', 'message': 'sem permissão'}]}
    result, data = _invoke('rollback', '--run-id', 'r1', '--actor-email', 'x@y.z', '--reason', 'teste de rollback')
    assert result.exit_code == 2 and data['data']['message'].startswith('NOT_AUTHORIZED')
    assert calls[0]['apply'] is False


def test_mfa_vai_no_corpo_do_gateway_e_nunca_na_saida(source, tmp_path, gateway, monkeypatch):  # noqa: F811
    calls, responses = gateway
    built = _plan(source, tmp_path / 'plan')
    responses['status'] = {'ok': True, 'plan_sha256': built['plan_sha256'], 'processable_source_ids': ['1']}
    responses['apply'] = {'ok': True, 'status': 'partial', 'processed': {'created': 1}}
    monkeypatch.setenv('AVALIA_ADMIN_PASSWORD', 'senha-local-de-teste')
    result, data = _invoke('apply', '--plan', str(tmp_path / 'plan'), '--run-id', 'r1', '--actor-email', 'op@x.y',
                           '--reason', 'lote piloto local', '--otp', '123456', '--apply')
    assert result.exit_code == 0, result.output
    assert calls[1]['mfa'] == {'password': 'senha-local-de-teste', 'otp': '123456'}
    assert 'mfa' not in calls[0]  # status é leitura
    assert 'senha-local-de-teste' not in result.output and '123456' not in result.output
    responses['approve'] = {'ok': True, 'run_id': 'r2'}
    _invoke('approve', '--plan', str(tmp_path / 'plan'), '--actor-email', 'ap@x.y', '--reason', 'aprovação local',
            '--otp', '654321')
    assert calls[-1]['action'] == 'approve' and calls[-1]['mfa']['otp'] == '654321'
    responses['rollback'] = {'ok': True, 'mode': 'apply'}
    _invoke('rollback', '--run-id', 'r1', '--actor-email', 'op@x.y', '--reason', 'teste de rollback', '--apply',
            '--otp', '111111')
    assert calls[-1]['mfa']['otp'] == '111111'


def test_otp_invalido_ou_sem_senha_falha_antes_do_gateway(source, tmp_path, gateway, monkeypatch):  # noqa: F811
    calls, _ = gateway
    _plan(source, tmp_path / 'plan')
    monkeypatch.delenv('AVALIA_ADMIN_PASSWORD', raising=False)
    result, data = _invoke('approve', '--plan', str(tmp_path / 'plan'), '--actor-email', 'ap@x.y',
                           '--reason', 'aprovação local', '--otp', '12ab56')
    assert result.exit_code == 2 and 'OTP' in data['data']['message']
    result, data = _invoke('approve', '--plan', str(tmp_path / 'plan'), '--actor-email', 'ap@x.y',
                           '--reason', 'aprovação local', '--otp', '123456')
    assert result.exit_code == 2 and 'AVALIA_ADMIN_PASSWORD' in data['data']['message']
    assert calls == []
