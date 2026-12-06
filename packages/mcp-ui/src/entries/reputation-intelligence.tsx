import '../sdk/v2.css';
import React from 'react';
import {
  AIVisibilityBenchmark,
  BrandGrowthIntelligence,
  CompetitiveShareOfVoice,
  ExecutiveCompanyScorecard,
  ReputationBenchmark,
  SmartReviewsIntelligence,
} from '../sdk/market-intelligence';
import {
  asStandaloneEntry,
  StandaloneRegistryDispatcher,
  type StandaloneWidgetComponent,
} from '../sdk/standalone';
import { mountWidget } from './mount';

const REGISTRY: Record<string, StandaloneWidgetComponent> = {
  MI05: asStandaloneEntry(CompetitiveShareOfVoice),
  MI08: asStandaloneEntry(AIVisibilityBenchmark),
  MI09: asStandaloneEntry(ReputationBenchmark),
  MI10: asStandaloneEntry(BrandGrowthIntelligence),
  MI11: asStandaloneEntry(SmartReviewsIntelligence),
  MI12: asStandaloneEntry(ExecutiveCompanyScorecard),
};

const ReputationIntelligenceStandaloneView: React.FC = () => (
  <StandaloneRegistryDispatcher
    registry={REGISTRY}
    defaultWidgetId="MI09"
    moduleLabel="Inteligência de mercado"
    fallbackTitle="Inteligência de Reputação"
  />
);

mountWidget('avalia-solar-reputation-intelligence', ReputationIntelligenceStandaloneView);
