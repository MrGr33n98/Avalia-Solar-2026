import './globals.css';
import '@/styles/article-components.css';
import '@/lib/env'; // Validate environment variables
import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import { headers } from 'next/headers';
import { usBrand } from '@/lib/markets/us-brand';
import UsMarketRuntime from '@/components/market/UsMarketRuntime';

import AppContentFrame from '@/components/layout/AppContentFrame';
import ConditionalFooter from '@/components/layout/ConditionalFooter';
import Navbar from '@/components/Navbar';
import { LocaleProvider } from '@/components/i18n/LocaleProvider';
import NavbarBannerSlot from '@/components/NavbarBannerSlot';
import JsonLd from '@/components/JsonLd';
import GoogleTagManager, { GoogleTagManagerNoScript, GTM_ID } from '@/components/GoogleTagManager';
import UtmProvider from '@/components/UtmProvider';
import Providers from '@/components/Providers';
import WebVitalsReporter from '@/components/WebVitalsReporter';
import ComparisonDebugger from '@/components/ComparisonDebugger';
import MobileBottomNav from '@/components/navigation/MobileBottomNav';
import DeferredClientRuntime from '@/components/performance/DeferredClientRuntime';
import ChunkLoadRecovery from '@/components/performance/ChunkLoadRecovery';
import { SITE } from '@/lib/site-core';

export const metadata: Metadata = {
  title: 'Avalia Solar | Compare Empresas de Energia Solar',
  description: SITE.description,
  keywords:
    'energia solar, painéis solares, instalação solar, empresas solares, comparação, marketplace, energia renovável, sustentabilidade, economia de energia',
  authors: [{ name: 'Avalia Solar' }],
  creator: 'Avalia Solar',
  publisher: 'Avalia Solar',
  applicationName: 'Avalia Solar',
  category: 'business',
  icons: {
    icon: [
      { url: '/icons/avalia-solar-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/avalia-solar-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      {
        url: '/icons/avalia-solar-apple-touch-180x180.png',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
    shortcut: ['/favicon.ico'],
  },
  manifest: '/manifest.webmanifest',
  metadataBase: new URL(SITE.url),
  openGraph: {
    type: 'website',
    locale: 'pt_BR',
    siteName: SITE.name,
    title: 'Avalia Solar | Compare Empresas de Energia Solar',
    description: SITE.description,
    images: [
      {
        url: SITE.ogImagePath,
        width: 1200,
        height: 630,
        alt: 'Avalia Solar',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Avalia Solar | Compare Empresas de Energia Solar',
    description: SITE.description,
    images: [SITE.ogImagePath],
  },
  // Não definir index/follow globalmente: respostas HTTP 404 recebem noindex
  // pelo Next.js, e não podem herdar diretivas positivas da home.
  robots: {
    googleBot: {
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Avalia Solar',
  },
  other: {
    'mobile-web-app-capable': 'yes',
  },
  formatDetection: {
    telephone: true,
    email: true,
    address: true,
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: '#0b1b36',
  colorScheme: 'light dark',
};

import { ThemeProvider } from '@/components/theme-provider';
import NutshellAnalytics from '@/components/NutshellAnalytics';
import { AnalyticsDebugger } from '@/components/analytics/AnalyticsDebugger';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Preview only: a minimal, isolated document avoids legacy BR ads, providers,
  // analytics and PWA runtime. The marker is set exclusively by middleware.
  if (process.env.US_MARKET_PREVIEW_ENABLED === 'true' && headers().get('x-avalia-us-shell') === '1') {
    const brand = usBrand();
    return (
      <html lang="en-US" style={{ '--font-sans': 'system-ui, sans-serif' } as React.CSSProperties}>
        <body className="font-sans antialiased">
          <header className="border-b border-slate-200 bg-white px-4 py-3 text-slate-950" style={{ borderTop: "3px solid " + brand.primary }}>
            <span className="text-lg font-bold">{brand.name}</span>
            <span className="ml-2 text-xs font-medium text-slate-500">United States</span>
          </header>
          {children}
          <UsMarketRuntime />
        </body>
      </html>
    );
  }
  const analyticsEnabled = process.env.NEXT_PUBLIC_ENABLE_ANALYTICS !== 'false';
  const nutshellEnabled = analyticsEnabled && process.env.NEXT_PUBLIC_ENABLE_NUTSHELL === 'true';

  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      style={{ '--font-sans': 'system-ui, sans-serif' } as React.CSSProperties}
    >
      <head>
        <link rel="preconnect" href="https://api.avaliasolar.com.br" />
        <link rel="dns-prefetch" href="https://api.avaliasolar.com.br" />
        <JsonLd />
        {analyticsEnabled && (
          <>
            <link
              rel="preconnect"
              href="https://www.googletagmanager.com"
              crossOrigin="anonymous"
            />
            <link rel="dns-prefetch" href="https://www.googletagmanager.com" />
            {/* PostHog */}
            <link rel="preconnect" href="https://us.i.posthog.com" crossOrigin="anonymous" />
            <link rel="dns-prefetch" href="https://us.i.posthog.com" />
          </>
        )}
        {nutshellEnabled && (
          <>
            <link
              rel="preconnect"
              href="https://growth.avaliasolar.com.br"
              crossOrigin="anonymous"
            />
            <link rel="dns-prefetch" href="https://growth.avaliasolar.com.br" />
          </>
        )}
        {/* Analytics preconnects */}
        <link rel="preconnect" href="https://nyc3.digitaloceanspaces.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://nyc3.digitaloceanspaces.com" />

        {/*
          Theme detection: script síncrono mínimo que aplica a classe dark/light
          antes do primeiro paint, eliminando o CLS causado pelo ThemeProvider.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('theme')||'light';document.documentElement.classList.remove('light','darkmodern','monokai');document.documentElement.classList.add(t)}catch(e){}})()`,
          }}
        />
      </head>
      <body
        suppressHydrationWarning
        className="font-sans antialiased"
      >
        {/* Google Tag Manager (noscript) */}
        <GoogleTagManagerNoScript gtmId={GTM_ID} />

        {/* GTM + Consent Mode: afterInteractive — não bloqueia TBT */}
        <GoogleTagManager gtmId={GTM_ID} />

        {/* Nutshell Analytics */}
        <NutshellAnalytics />

        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
          themes={['light', 'darkmodern', 'monokai']}
        >
          <UtmProvider>
            <LocaleProvider>
              <Providers>
                <Navbar />
                <NavbarBannerSlot />
                <AppContentFrame>{children}</AppContentFrame>
                <ConditionalFooter />
                <MobileBottomNav />
                <DeferredClientRuntime />
                <ChunkLoadRecovery />
              </Providers>
            </LocaleProvider>
          </UtmProvider>
        </ThemeProvider>

        {/* Debug components for development */}
        {process.env.NODE_ENV !== 'production' && (
          <>
            <Suspense fallback={null}>
              <ComparisonDebugger />
            </Suspense>
            <AnalyticsDebugger />
          </>
        )}

        <Suspense fallback={null}>
          <WebVitalsReporter />
        </Suspense>
      </body>
    </html>
  );
}
