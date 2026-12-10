"""Validação conservadora de valores frente ao contrato tipado do catálogo Rails."""

import json
import re
from decimal import Decimal, InvalidOperation


_DECIMAL = re.compile(r'^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$')


def _number(value):
    if isinstance(value, bool) or not isinstance(value, (int, float, str, Decimal)):
        raise ValueError('valor numérico inválido')
    # Espelha ProductSpecification#numeric_literal: Numeric vira decimal canônico (BigDecimal#to_s('F')).
    literal = format(Decimal(repr(value)), 'f') if isinstance(value, float) else str(value).strip()
    if not _DECIMAL.fullmatch(literal):
        raise ValueError('valor numérico inválido')
    try:
        number = Decimal(literal)
    except InvalidOperation as exc:
        raise ValueError('valor numérico inválido') from exc
    if not number.is_finite() or abs(number) >= Decimal('100000000000000') or number * 1000000 != (number * 1000000).to_integral_value():
        raise ValueError('valor fora da precisão suportada')
    return number


_BLANK_AS_NULL = ('integer', 'decimal', 'boolean', 'enum', 'string')


def validate_value(value, template, *, source_unit=None):
    """Retorna estado e valor original; não infere unidades nem arredonda valores.

    Aceita exatamente o que ProductSpecification#assign_typed_value aceita
    (fixture compartilhada em AB0-1-back/spec/fixtures/files/catalog/spec_value_cases.json).
    """
    kind = template.get('value_type')
    blank = isinstance(value, str) and not value.strip() and kind in _BLANK_AS_NULL
    if value is None or blank:
        return {'status': 'invalid_value' if template.get('required') else 'compatible', 'original': value}
    target_unit = template.get('unit')
    if source_unit is not None and source_unit != target_unit:
        return {'status': 'unit_conversion_required', 'original': value}
    allowed = template.get('enum_values')
    try:
        if kind in ('integer', 'decimal'):
            number = _number(value)
            if kind == 'integer' and number != number.to_integral_value():
                return {'status': 'type_conversion_required', 'original': value}
        elif kind == 'boolean':
            if not isinstance(value, bool) and not (isinstance(value, str) and value.strip().lower() in ('true', 'false')):
                raise ValueError('booleano inválido')
        elif kind in ('enum', 'multienum'):
            if allowed is None:
                return {'status': 'requires_review', 'original': value}
            values = value if kind == 'multienum' else [value]
            if not isinstance(values, list) or not values or len(values) > 50 or any(not isinstance(v, str) for v in values):
                raise ValueError('enum inválido')
            if len(values) != len(set(values)) or any(v not in allowed for v in values):
                raise ValueError('enum inválido')
        elif kind == 'range':
            if not isinstance(value, dict) or set(value) != {'min', 'max'} or _number(value['min']) > _number(value['max']):
                raise ValueError('intervalo inválido')
        elif kind == 'string':
            if not isinstance(value, str) or len(value.encode('utf-8')) > 255:
                raise ValueError('texto inválido')
        elif kind == 'json':
            json.dumps(value, allow_nan=False)
        else:
            return {'status': 'requires_review', 'original': value}
    except (ValueError, TypeError, OverflowError):
        return {'status': 'invalid_value', 'original': value}
    return {'status': 'compatible', 'original': value}
