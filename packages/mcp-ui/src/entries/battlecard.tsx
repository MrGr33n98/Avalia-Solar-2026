import '../sdk/v2.css';
import React, { useMemo } from 'react';
import { CompareIntegratorsPayloadSchema } from '../contracts/schemas';
import { useHostBridge } from '../bridge/host-adapter';
import { CompetitiveBattlecard } from '../sdk/market-intelligence';
import { buildFallbackMeta } from '../sdk/standalone';
import { mountWidget } from './mount';

const BattlecardStandaloneView: React.FC = () => {
  const { rawToolOutput, status, errorMessage } = useHostBridge();
  const payload = useMemo(() => {
    const parsed = CompareIntegratorsPayloadSchema.safeParse(rawToolOutput);
    return parsed.success ? parsed.data : null;
  }, [rawToolOutput]);

  return (
    <CompetitiveBattlecard
      comparePayload={payload}
      meta={payload ? undefined : buildFallbackMeta(status, errorMessage)}
    />
  );
};

mountWidget('avalia-solar-battlecard', BattlecardStandaloneView);
