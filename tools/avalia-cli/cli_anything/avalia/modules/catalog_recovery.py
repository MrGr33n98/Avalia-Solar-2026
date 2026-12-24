"""Recuperação do catálogo bloqueado — classificação por evidência, sem inventar valores.

Grupos analisados:
  * ``identity_conflict``: variantes bloqueadas por ``brand_model_mismatch`` / ``power_model_mismatch*``;
  * ``efficiency_gap``: famílias com classes de potência comprovadas, mas sem eficiência por classe;
  * ``quarantine``: itens do pacote em quarentena.

Para cada item, o datasheet local (se houver) é lido em texto apenas para responder se a evidência
necessária EXISTE (marca citada, potência citada, palavra-chave de eficiência/potência). Nenhum valor
técnico é extraído, interpolado ou preenchido: a recuperação continua sendo uma decisão humana.
"""
from __future__ import annotations

import collections
import csv
import hashlib
import json
import re
import subprocess
import unicodedata
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Callable

DECISION_REASONS = {'no_brand_decision', 'no_category_decision'}
RANGE_EXPLAINS_MISSING = {'missing_required:potencia_wp': 'family_power_range',
                          'missing_required:eficiencia_pct': 'family_efficiency_range'}
# Início de palavra: "coefficient" (coeficientes de temperatura) não é evidência de eficiência.
EFFICIENCY_WORDS = re.compile(r'(?<![a-z])(efficien|efici[eê]n|wirkungsgrad|rendement)|η', re.I)
POWER_WORDS = re.compile(r'pmax|p\s*max|maximum power|nominal power|rated power|potência|potencia|nennleistung|'
                         r'peak power', re.I)
FIELD_WORDS = {'potencia_wp': POWER_WORDS, 'eficiencia_pct': EFFICIENCY_WORDS}

RECOVERABLE = 'recoverable_with_existing_evidence'
NEEDS_EVIDENCE = 'needs_additional_documentary_evidence'
HUMAN_DECISION = 'needs_human_identity_decision'
FIELDS = ['group', 'source_id', 'family_source_id', 'sku', 'reported_entity', 'model', 'primary_cause',
          'all_causes', 'pdf_status', 'evidence_found', 'recovery_class', 'recovery_outlook', 'next_action']


def _core(text: str) -> str:
    ascii_text = unicodedata.normalize('NFKD', text or '').encode('ascii', 'ignore').decode().lower()
    ascii_text = re.sub(r'\b(solar|energy|power|technology|co|ltd|inc|group|pv|new)\b', ' ', ascii_text)
    return re.sub(r'[^a-z0-9]', '', ascii_text)


PDF_TIMEOUT_SECONDS = 300


class PdfExtractionError(RuntimeError):
    """Falha operacional ao extrair texto (timeout, binário ausente): não é evidência sobre o PDF."""


def pdftotext_reader(pdfs_dir: Path | None) -> Callable[[str], tuple[str, str]]:
    """Retorna função source_id -> (pdf_status, texto normalizado). Cacheada por família."""
    cache: dict[str, tuple[str, str]] = {}

    def read(source_id: str) -> tuple[str, str]:
        if source_id in cache:
            return cache[source_id]
        path = pdfs_dir / f'{source_id}.pdf' if pdfs_dir else None
        if not path or not path.is_file():
            result = ('no_pdf', '')
        else:
            try:
                out = subprocess.run(['pdftotext', '-q', '-layout', str(path), '-'], capture_output=True,
                                     timeout=PDF_TIMEOUT_SECONDS, check=False).stdout.decode('utf-8', 'ignore')
            except (OSError, subprocess.TimeoutExpired) as exc:
                # Fail-closed: classificar como no_text tornaria o relatório dependente da carga da máquina.
                raise PdfExtractionError(f'Falha ao extrair texto de {path.name}: {exc}') from exc
            text = re.sub(r'\s+', ' ', out)
            result = ('text', text) if len(text.strip()) >= 40 else ('no_text', '')
        cache[source_id] = result
        return result

    return read


def _power_cited(text: str, power: str) -> bool:
    return bool(power) and re.search(rf'(?<![0-9.]){re.escape(power)}\s*(w|wp)\b', text, re.I) is not None


def classify_identity(reason: str, entity: str, power: str, pdf_status: str, text: str) -> dict:
    if reason.startswith('brand_model_mismatch'):
        detected = reason.split(':', 1)[1] if ':' in reason else ''
        if detected and entity and _core(detected) == _core(entity):
            return {'evidence_found': f'{entity} e {detected} são grafias da mesma marca',
                    'recovery_class': 'same_brand_alias', 'recovery_outlook': HUMAN_DECISION,
                    'next_action': f'registrar {detected} como alias de {entity} e liberar'}
        core_text = _core(text)
        names_detected = bool(detected) and _core(detected) in core_text
        names_reported = bool(entity) and bool(_core(entity)) and _core(entity) in core_text
        if pdf_status != 'text':
            return {'evidence_found': '', 'recovery_class': 'manufacturer_unconfirmed', 'recovery_outlook': NEEDS_EVIDENCE,
                    'next_action': 'obter datasheet do fabricante para confirmar a marca'}
        if names_detected and not names_reported:
            return {'evidence_found': f'datasheet cita {detected}',
                    'recovery_class': 'reattribute_to_detected_manufacturer', 'recovery_outlook': HUMAN_DECISION,
                    'next_action': f'decidir atribuir a {detected} (entidade informada tratada como revenda)'}
        if names_reported and not names_detected:
            return {'evidence_found': f'datasheet cita {entity}', 'recovery_class': 'detector_false_positive',
                    'recovery_outlook': HUMAN_DECISION, 'next_action': 'confirmar marca informada e liberar'}
        if names_reported and names_detected:
            return {'evidence_found': f'datasheet cita {entity} e {detected}', 'recovery_class': 'ambiguous_both_named',
                    'recovery_outlook': HUMAN_DECISION, 'next_action': 'revisar OEM/rebrand no datasheet'}
        return {'evidence_found': '', 'recovery_class': 'no_brand_in_datasheet', 'recovery_outlook': NEEDS_EVIDENCE,
                'next_action': 'obter documento que identifique o fabricante'}
    # power_model_mismatch*
    if pdf_status == 'text' and _power_cited(text, power):
        return {'evidence_found': f'datasheet cita {power} W', 'recovery_class': 'power_cited_in_datasheet',
                'recovery_outlook': HUMAN_DECISION, 'next_action': 'confirmar que a classe pertence a este modelo'}
    return {'evidence_found': '', 'recovery_class': 'power_unconfirmed',
            'recovery_outlook': NEEDS_EVIDENCE if pdf_status != 'text' else HUMAN_DECISION,
            'next_action': 'confirmar potência nominal no datasheet do fabricante'}


def classify_efficiency(pdf_status: str, text: str) -> dict:
    if pdf_status == 'text' and EFFICIENCY_WORDS.search(text):
        return {'evidence_found': 'datasheet cita eficiência (tabela não alinhada por classe)',
                'recovery_class': 'efficiency_table_needs_manual_reading', 'recovery_outlook': RECOVERABLE,
                'next_action': 'transcrever eficiência por classe a partir da tabela do datasheet (revisão dupla)'}
    if pdf_status == 'text':
        return {'evidence_found': '', 'recovery_class': 'efficiency_absent_in_datasheet',
                'recovery_outlook': NEEDS_EVIDENCE, 'next_action': 'obter datasheet com eficiência por classe'}
    return {'evidence_found': '', 'recovery_class': f'efficiency_{pdf_status}', 'recovery_outlook': NEEDS_EVIDENCE,
            'next_action': 'obter datasheet legível (OCR não é evidência suficiente sem revisão)'}


def classify_quarantine(reasons: list[str], pdf_status: str, text: str, power: str) -> tuple[str, dict]:
    effective = [r for r in reasons if r not in DECISION_REASONS and RANGE_EXPLAINS_MISSING.get(r) not in reasons]
    identity = next((r for r in effective if r.startswith(('brand_model_mismatch', 'power_model_mismatch'))), None)
    if identity:
        return identity.split(':')[0], classify_identity(identity, '', power, pdf_status, text)
    missing = [r.split(':', 1)[1] for r in effective if r.startswith('missing_required:')]
    if missing:
        if pdf_status != 'text':
            return 'missing_required', {'evidence_found': '', 'recovery_class': f'missing_fields_{pdf_status}',
                                        'recovery_outlook': NEEDS_EVIDENCE,
                                        'next_action': f'obter datasheet para {",".join(missing)}'}
        found = [f for f in missing if FIELD_WORDS.get(f) and FIELD_WORDS[f].search(text)]
        if found and len(found) == len(missing):
            return 'missing_required', {'evidence_found': 'datasheet cita ' + ','.join(found),
                                        'recovery_class': 'missing_fields_cited_in_datasheet',
                                        'recovery_outlook': RECOVERABLE,
                                        'next_action': 'transcrever valores do datasheet (revisão dupla)'}
        return 'missing_required', {'evidence_found': 'datasheet cita ' + ','.join(found) if found else '',
                                    'recovery_class': 'missing_fields_not_in_datasheet',
                                    'recovery_outlook': NEEDS_EVIDENCE,
                                    'next_action': 'obter documento com ' + ','.join(sorted(set(missing) - set(found)))}
    quarantine_causes = [r.split(':')[0] for r in effective
                         if r.startswith(('quarantine', 'invalid_spec', 'source_unverified'))
                         or r.split(':')[0].endswith(('invalid_range', 'unparseable', 'mismatch', '_missing'))]
    cause = (quarantine_causes or [r.split(':')[0] for r in effective] or ['unknown'])[0]
    if cause.endswith(('invalid_range', 'unparseable')) or cause.startswith('invalid_spec'):
        outlook = HUMAN_DECISION if pdf_status == 'text' else NEEDS_EVIDENCE
        return cause, {'evidence_found': '', 'recovery_class': 'source_value_invalid', 'recovery_outlook': outlook,
                       'next_action': 'arbitrar o valor pelo datasheet; nunca corrigir por estimativa'}
    if cause.endswith('mismatch'):
        return cause, {'evidence_found': '', 'recovery_class': 'source_values_conflict', 'recovery_outlook': HUMAN_DECISION,
                       'next_action': 'arbitrar divergência entre fonte e datasheet'}
    return cause, {'evidence_found': '', 'recovery_class': 'other', 'recovery_outlook': NEEDS_EVIDENCE,
                   'next_action': 'revisão manual'}


def build_recovery_report(*, plan_dir: Path, package_dir: Path, extraction_report: Path, output: Path,
                          pdfs_dir: Path | None = None, workers: int = 8,
                          reader: Callable[[str], tuple[str, str]] | None = None) -> dict:
    output = Path(output)
    if output.exists():
        raise FileExistsError(f'{output} já existe; o relatório nunca sobrescreve artefatos.')
    read = reader or pdftotext_reader(pdfs_dir)
    plan = json.loads((plan_dir / 'plan.json').read_text(encoding='utf-8'))['plan']
    identities = {}
    with (plan_dir / 'plan_items.jsonl').open(encoding='utf-8') as stream:
        for line in stream:
            item = json.loads(line)
            source = item.get('source') or {}
            identities[source.get('source_id')] = (item.get('identity') or {}, (item.get('specifications') or {}))

    jobs = []
    for entry in plan['items']:
        sid = entry['source_id']
        if ':' not in sid or entry['state'] != 'blocked':
            continue
        conflict = next((r for r in entry['reasons'] if r.startswith(('brand_model_mismatch', 'power_model_mismatch'))),
                        None)
        if conflict:
            jobs.append(('identity_conflict', sid, sid.split(':')[0], entry, conflict))
    with extraction_report.open(encoding='utf-8') as stream:
        for line in stream:
            record = json.loads(line)
            if record.get('status') == 'proven' and record.get('efficiency_status') != 'proven_per_variant':
                jobs.append(('efficiency_gap', record['source_id'], record['source_id'], record,
                             record.get('efficiency_status', '')))
    with (package_dir / 'quarantine_items.csv').open(encoding='utf-8', newline='') as stream:
        for row in csv.DictReader(stream):
            jobs.append(('quarantine', row['source_id'], row['source_id'].split(':')[0], row, row['reasons']))

    family_ids = sorted({j[2] for j in jobs})
    with ThreadPoolExecutor(max_workers=max(1, workers)) as pool:
        texts = dict(zip(family_ids, pool.map(read, family_ids)))

    rows = []
    for group, sid, family, payload, cause in jobs:
        identity, specs = identities.get(sid, ({}, {}))
        pdf_status, text = texts[family]
        power = str(specs.get('potencia_wp') or (sid.split(':')[1][:-2] if ':' in sid else '') or '')
        entity = identity.get('reported_entity') or payload.get('reported_entity', '')
        model = identity.get('model') or payload.get('model', '')
        if group == 'identity_conflict':
            primary = cause.split(':')[0]
            verdict = classify_identity(cause, entity, power, pdf_status, text)
            causes = '; '.join(r for r in payload['reasons'] if r not in DECISION_REASONS)
        elif group == 'efficiency_gap':
            primary = f'efficiency_{cause}'
            verdict = classify_efficiency(pdf_status, text)
            causes = primary
        else:
            reasons = payload['reasons'].split('; ')
            primary, verdict = classify_quarantine(reasons, pdf_status, text, power)
            if primary.startswith('brand_model_mismatch'):
                detected = next(r for r in reasons if r.startswith('brand_model_mismatch'))
                verdict = classify_identity(detected, entity, power, pdf_status, text)
            causes = '; '.join(r for r in reasons if r not in DECISION_REASONS)
        rows.append({'group': group, 'source_id': sid, 'family_source_id': family if family != sid else '',
                     'sku': identity.get('sku') or payload.get('sku', ''), 'reported_entity': entity, 'model': model,
                     'primary_cause': primary, 'all_causes': causes, 'pdf_status': pdf_status, **verdict})

    output.mkdir(parents=True)
    with (output / 'recovery_items.csv').open('w', encoding='utf-8', newline='') as stream:
        writer = csv.DictWriter(stream, FIELDS, lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)

    by_group = collections.defaultdict(lambda: {'items': 0, 'families': set(), 'outlook': collections.Counter(),
                                                'recovery_class': collections.Counter(),
                                                'primary_cause': collections.Counter(),
                                                'pdf_status': collections.Counter()})
    for row in rows:
        g = by_group[row['group']]
        g['items'] += 1
        g['families'].add(row['family_source_id'] or row['source_id'])
        for key in ('recovery_class', 'primary_cause', 'pdf_status'):
            g[key][row[key]] += 1
        g['outlook'][row['recovery_outlook']] += 1
    summary = {
        'groups': {name: {'items': g['items'], 'families': len(g['families']), 'outlook': dict(g['outlook']),
                          'recovery_class': dict(g['recovery_class'].most_common()),
                          'primary_cause': dict(g['primary_cause'].most_common()),
                          'pdf_status': dict(g['pdf_status'])}
                   for name, g in sorted(by_group.items())},
        'policy': 'nenhum valor técnico extraído, interpolado ou preenchido; recuperação exige decisão humana',
        'plan_sha256': hashlib.sha256((plan_dir / 'plan.json').read_bytes()).hexdigest(),
        'extraction_report_sha256': hashlib.sha256(extraction_report.read_bytes()).hexdigest(),
    }
    (output / 'summary.json').write_text(json.dumps(summary, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    sums = '\n'.join(f'{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.name}' for p in sorted(output.iterdir()))
    (output / 'SHA256SUMS').write_text(sums + '\n', encoding='utf-8')
    return summary
