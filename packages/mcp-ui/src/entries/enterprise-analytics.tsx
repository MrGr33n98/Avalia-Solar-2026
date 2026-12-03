import '../sdk/v2.css';
import React from 'react';
import {
  CompetitorGapIntelligence,
  GrowthOpportunityPrioritizer,
  LostOpportunityIntelligence,
} from '../sdk/enterprise-intelligence';
import {
  asStandaloneEntry,
  StandaloneRegistryDispatcher,
  type StandaloneWidgetComponent,
} from '../sdk/standalone';
import { mountWidget } from './mount';

const REGISTRY: Record<string, StandaloneWidgetComponent> = {
  EI06: asStandaloneEntry(CompetitorGapIntelligence),
  EI11: asStandaloneEntry(GrowthOpportunityPrioritizer),
  EI17: asStandaloneEntry(LostOpportunityIntelligence),
};

const EnterpriseAnalyticsStandaloneView: React.FC = () => (
  <StandaloneRegistryDispatcher
    registry={REGISTRY}
    defaultWidgetId="EI06"
    moduleLabel="Inteligência empresarial"
    fallbackTitle="Enterprise Analytics"
  />
);

mountWidget('avalia-solar-enterprise-analytics', EnterpriseAnalyticsStandaloneView);
