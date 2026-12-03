// Deployment-owned branding; no HTML, external images or arbitrary CSS.
export function usBrand(name = process.env.NEXT_PUBLIC_US_BRAND_NAME, color = process.env.NEXT_PUBLIC_US_BRAND_COLOR) {
  const candidate = name?.trim();
  const brandName = candidate && candidate.length <= 48 && /^[A-Za-z0-9À-ÖØ-öø-ÿ .&'’-]+$/.test(candidate)
    ? candidate : 'Avalia Solar';
  const primary = color && /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#0b1b36';
  return { name: brandName, primary, locale: 'en-US', country: 'US', currency: 'USD' } as const;
}
