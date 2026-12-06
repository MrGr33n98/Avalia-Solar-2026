import { Suspense } from 'react';
import RoleBasedDashboardLayout from '../../components/RoleBasedDashboardLayout';
import { ProposalSettingsStudio } from '@/components/company-dashboard/proposals/ProposalSettingsStudio';

export default function DashboardProposalSettingsPage() {
  return (
    <RoleBasedDashboardLayout
      activeTab="proposals"
      className="min-h-0 flex flex-col"
    >
      <Suspense fallback={<div className="p-8 text-center text-slate-500">Carregando configurações...</div>}>
        <ProposalSettingsStudio isStandalonePage />
      </Suspense>
    </RoleBasedDashboardLayout>
  );
}
