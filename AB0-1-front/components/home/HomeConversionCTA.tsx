'use client';

import { QuoteCTA } from '@/components/quote/QuoteCTA';
import { useHomeCopy } from '@/components/i18n/useHomeCopy';

export function HomeConversionCTA() {
  const { t } = useHomeCopy();
  return (
    <QuoteCTA context="hero" source="home_bottom_banner" shortLabel={t('Orçamento')} className="w-full rounded-none border-[#FFC82C] bg-[#FFC82C] text-[#070B16] hover:bg-[#FFD65A] hover:text-[#070B16] lg:w-auto" />
  );
}
