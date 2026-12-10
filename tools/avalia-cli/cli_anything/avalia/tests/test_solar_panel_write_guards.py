import json

import pytest
from click.testing import CliRunner

from cli_anything.avalia.avalia_cli import cli
from cli_anything.avalia.utils.avalia_backend import AvaliaBackend


@pytest.mark.parametrize('operation', ['apply', 'rollback'])
def test_escrita_legada_bloqueada_sem_chamar_backend(tmp_path, monkeypatch, operation):
    dataset = tmp_path / 'dataset.csv'
    dataset.write_text('ID,Modelo,Fabricante\n1,Modelo,Marca\n', encoding='utf-8')
    checkpoint = tmp_path / 'checkpoint.json'
    checkpoint.write_text(json.dumps({'created_ids': [1]}), encoding='utf-8')
    calls = []
    monkeypatch.setattr(AvaliaBackend, 'rails_runner', lambda *args, **kwargs: calls.append(args), raising=False)
    args = ['--json', 'products', 'solar-panels', operation]
    args += ['--csv', str(dataset)] if operation == 'apply' else ['--checkpoint', str(checkpoint)]
    result = CliRunner().invoke(cli, args + ['--reason', 'teste de segurança', '--apply'])
    assert result.exit_code != 0
    message = json.loads(result.output)['data']['message']
    assert message == ('Escrita bloqueada: ingestão ainda não está validada' if operation == 'apply'
                       else 'Rollback bloqueado: ledger ainda não está validado')
    assert not calls


def test_apply_dry_run_permanece_disponivel(tmp_path):
    dataset = tmp_path / 'dataset.csv'
    dataset.write_text('ID,Modelo,Fabricante\n1,Modelo,Marca\n', encoding='utf-8')
    result = CliRunner().invoke(cli, ['--json', 'products', 'solar-panels', 'apply', '--csv', str(dataset),
                                      '--reason', 'teste de segurança'])
    assert result.exit_code == 0, result.output
    assert json.loads(result.output)['data']['mode'] == 'dry_run'
