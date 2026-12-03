import '../sdk/v2.css';
import React from 'react';
import {
  BuyerJourneyGraph,
  CompanyCopilot,
  CompanySuccessScore,
  PlanEntitlement,
  RankingIntelligence,
  SaaSROIIntelligence,
} from '../sdk/company-dashboard';
import {
  asStandaloneEntry,
  StandaloneRegistryDispatcher,
  type StandaloneWidgetComponent,
} from '../sdk/standalone';
import { mountWidget } from './mount';

const REGISTRY: Record<string, StandaloneWidgetComponent> = {
  CD00: asStandaloneEntry(CompanyCopilot),
  CD01: asStandaloneEntry(CompanySuccessScore),
  CD02: asStandaloneEntry(SaaSROIIntelligence),
  CD03: asStandaloneEntry(RankingIntelligence),
  CD04: asStandaloneEntry(BuyerJourneyGraph),
  CD13: asStandaloneEntry(PlanEntitlement),
};

const CompanyCopilotStandaloneView: React.FC = () => (
  <StandaloneRegistryDispatcher
    registry={REGISTRY}
    defaultWidgetId="CD00"
    moduleLabel="Company Dashboard"
    fallbackTitle="Copiloto B2B"
  />
);

mountWidget('avalia-solar-company-copilot', CompanyCopilotStandaloneView);
