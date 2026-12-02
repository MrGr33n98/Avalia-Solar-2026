'use client';


import { useInstitutionalCopy } from '@/components/i18n/useInstitutionalCopy';
export default function DmcaPageClient() {
  const { t } = useInstitutionalCopy();
  return (
    <div className="min-h-screen py-16 px-4">
      <div className="max-w-3xl mx-auto text-center">
        <h1 className="text-4xl font-bold mb-6">{t('DMCA')}</h1>
        <p className="text-lg text-muted-foreground">
          {t('Pagina em construcao. Em breve voce encontrara as orientacoes de DMCA aqui.')}
        </p>
      </div>
    </div>
  );
}
