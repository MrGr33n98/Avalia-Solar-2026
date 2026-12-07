import type { ReactNode } from 'react';
import { IBM_Plex_Sans, IBM_Plex_Mono } from 'next/font/google';
import OfflineStatusBar from './components/OfflineStatusBar';
import { ApolloProviderWrapper } from '@/components/ApolloProviderWrapper';

// Fontes do padrão Carbon, carregadas só na área logada (o site público segue em system-ui).
const plexSans = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
  variable: '--font-dashboard',
});

const plexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400'],
  display: 'swap',
  variable: '--font-dashboard-mono',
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

