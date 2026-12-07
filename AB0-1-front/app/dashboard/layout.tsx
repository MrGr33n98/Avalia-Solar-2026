import type { ReactNode } from 'react';
import localFont from 'next/font/local';
import OfflineStatusBar from './components/OfflineStatusBar';
import { ApolloProviderWrapper } from '@/components/ApolloProviderWrapper';

// Carbon typography is self-hosted and scoped to the authenticated dashboard.
const plexSans = localFont({
  src: [
    { path: './fonts/IBMPlexSans-Regular-Latin1.woff2', weight: '400', style: 'normal' },
    { path: './fonts/IBMPlexSans-Medium-Latin1.woff2', weight: '500', style: 'normal' },
    { path: './fonts/IBMPlexSans-SemiBold-Latin1.woff2', weight: '600', style: 'normal' },
  ],
  display: 'swap',
  variable: '--font-dashboard',
  fallback: ['system-ui', 'sans-serif'],
});

const plexMono = localFont({
  src: './fonts/IBMPlexMono-Regular-Latin1.woff2',
  weight: '400',
  style: 'normal',
  display: 'swap',
  preload: false,
  variable: '--font-dashboard-mono',
  fallback: ['ui-monospace', 'monospace'],
});

interface DashboardRootLayoutProps {
  children: ReactNode;
}

export default function DashboardRootLayout({ children }: DashboardRootLayoutProps) {
  return (
    <ApolloProviderWrapper>
      <div
        className={`dashboard-root-shell min-h-dvh ${plexSans.variable} ${plexMono.variable}`}
        data-dashboard-shell="true"
        aria-label="Área logada do dashboard"
      >
        <OfflineStatusBar />
        {children}
      </div>
    </ApolloProviderWrapper>
  );
}

