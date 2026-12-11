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
    assert result.exit_code == 2 and 'W7' in data['data']['message']
    assert gateway[0] == []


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
