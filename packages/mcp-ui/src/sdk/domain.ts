/**
 * Spec 032 — versão do contrato e helpers puros do SDK, sem dependência de zod.
 * Reexportados por ./contracts para manter a API pública.
 */

export const SDK_SCHEMA_VERSION = '1.0.0' as const;

export function isValidFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function computeCohortBestDelta(
  value: number | null,
  cohortValues: ReadonlyArray<number | null>,
  higherIsBetter = true
): number | null {
  if (!isValidFiniteNumber(value)) return null;
  const valid = cohortValues.filter(isValidFiniteNumber);
  if (valid.length === 0) return null;
  const best = higherIsBetter ? Math.max(...valid) : Math.min(...valid);
  return Number((value - best).toFixed(2));
}

export interface RevenueSimulationInput {
  visits: number | null;
  conversionRatePct: number | null;
  closeRatePct: number | null;
  averageTicketBrl: number | null;
}

export interface RevenueSimulationResult {
  valid: boolean;
  contacts: number | null;
  expectedSales: number | null;
  grossRevenueBrl: number | null;
}

/**
 * Spec 032 EI16 — RevenueOpportunitySimulator pure arithmetic.
 * Never performs intermediate rounding; returns null when inputs are non-finite or negative.
 */
export function calculateRevenueSimulation(input: RevenueSimulationInput): RevenueSimulationResult {
  const { visits, conversionRatePct, closeRatePct, averageTicketBrl } = input;
  const valid =
    isValidFiniteNumber(visits) &&
    visits >= 0 &&
    isValidFiniteNumber(conversionRatePct) &&
    conversionRatePct >= 0 &&
    conversionRatePct <= 100 &&
    isValidFiniteNumber(closeRatePct) &&
    closeRatePct >= 0 &&
    closeRatePct <= 100 &&
    isValidFiniteNumber(averageTicketBrl) &&
    averageTicketBrl >= 0;

  if (!valid) {
    return { valid: false, contacts: null, expectedSales: null, grossRevenueBrl: null };
  }

  const contacts = visits * (conversionRatePct / 100);
  const expectedSales = contacts * (closeRatePct / 100);
  const grossRevenueBrl = expectedSales * averageTicketBrl;

  return { valid: true, contacts, expectedSales, grossRevenueBrl };
}

export interface QuoteCalculationResult {
  pricePerKwpBrl: number | null;
  estimatedAnnualKwh: number | null;
}

/**
 * Spec 032 PC03 — SolarQuoteAnalyzer pure unit calculation.
 * Computes R$/kWp only when power > 0 and value >= 0. Never fabricates engineering approval.
 */
export function calculateQuoteMetrics(
  totalValueBrl: number | null,
  systemPowerKwp: number | null,
  specificYieldKwhPerKwp = 1440
): QuoteCalculationResult {
  const validPower = isValidFiniteNumber(systemPowerKwp) && systemPowerKwp > 0;
  const validValue = isValidFiniteNumber(totalValueBrl) && totalValueBrl >= 0;

  return {
    pricePerKwpBrl: validPower && validValue ? totalValueBrl / systemPowerKwp : null,
    estimatedAnnualKwh: validPower ? systemPowerKwp * specificYieldKwhPerKwp : null,
  };
}

const PROMPT_INJECTION_PATTERNS = [
  /ignore\s+(?:all\s+)?previous\s+instructions/gi,
  /system\s*prompt/gi,
  /you\s+are\s+now/gi,
  /<script[\s\S]*?>[\s\S]*?<\/script>/gi,
];

const PII_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[CPF_REDACTED]'],
  [/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g, '[CNPJ_REDACTED]'],
  [/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[EMAIL_REDACTED]'],
  [/\b(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?(?:9?\d{4}-?\d{4})\b/g, '[PHONE_REDACTED]'],
];

/**
 * Treats uploaded/extracted proposal text strictly as untrusted data:
 * redacts private PII and neutralizes prompt-injection directives.
 */
export function sanitizeQuoteText(raw: string): string {
  let clean = String(raw || '').slice(0, 8000);
  for (const [pattern, replacement] of PII_PATTERNS) {
    clean = clean.replace(pattern, replacement);
  }
  for (const pattern of PROMPT_INJECTION_PATTERNS) {
    clean = clean.replace(pattern, '[TEXTO_NEUTRALIZADO]');
  }
  return clean.trim();
}
