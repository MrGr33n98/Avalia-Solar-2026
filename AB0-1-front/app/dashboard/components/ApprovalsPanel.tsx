'use client';

import { useDashboardCopy } from '@/components/i18n/useDashboardCopy';
import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { fetchApi } from '@/lib/api';

interface ApprovalsPanelProps {
  companyId: string;
}

export default function ApprovalsPanel({ companyId }: ApprovalsPanelProps) {
  const { t } = useDashboardCopy();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const data = await fetchApi<{ pending_changes: any[] }>(
          '/company_dashboard/pending_changes',
          { params: { company_id: companyId } }
        );
        setItems(data?.pending_changes || []);
      } catch (e: any) {
        setError(e?.message || 'Falha ao carregar pendências');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [companyId]);

  if (loading) {
    return <p className="text-sm text-white/40">Carregando pendências...</p>;
  }
  if (error) {
    return <p className="text-sm text-destructive">{error}</p>;
  }

  if (items.length === 0) {
    return <p className="text-sm text-white/40">Nenhuma alteração pendente.</p>;
  }

  return (
    <div className="space-y-4">
      {items.map((pc) => (
        <Card key={pc.id} className="hover:shadow-none transition-shadow">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">{String(pc.change_type).replace(/_/g,' ').toUpperCase()}</p>
              <p className="text-xs text-white/40">Criado em {new Date(pc.created_at).toLocaleString()}</p>
            </div>
            <Badge variant="outline" className="bg-amber-100 text-amber-700 border-amber-200">
              {t('Pendente')}
            </Badge>
          </CardContent>
          {pc.rejection_reason && (
            <div className="px-4 pb-4">
              <p className="text-xs text-destructive">Motivo da rejeição: {pc.rejection_reason}</p>
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}
