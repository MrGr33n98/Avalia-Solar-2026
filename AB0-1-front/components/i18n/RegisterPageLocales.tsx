'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useLocale } from './LocaleProvider';
import type { Locale } from '@/lib/i18n/navigation';

// The server supplies only languages with current, reviewed preview content.
export default function RegisterPageLocales({ locales }: { locales: readonly Locale[] }) {
  const path = usePathname();
  const { registerPageLocales } = useLocale();
  useEffect(() => {
    if (path) return registerPageLocales(path, locales);
  }, [path, locales, registerPageLocales]);
  return null;
}
