import '../sdk/v2.css';
import React from 'react';
import {
  AIAgentReadinessAudit,
  AnnualBusinessReview,
  PartnerMatchIntelligence,
  SubscriptionValueReport,
} from '../sdk/enterprise-intelligence';
import {
  asStandaloneEntry,
  StandaloneRegistryDispatcher,
  type StandaloneWidgetComponent,
} from '../sdk/standalone';
import { mountWidget } from './mount';

const REGISTRY: Record<string, StandaloneWidgetComponent> = {
  EI26: asStandaloneEntry(PartnerMatchIntelligence),
  EI36: asStandaloneEntry(AIAgentReadinessAudit),
  EI46: asStandaloneEntry(SubscriptionValueReport),
  EI50: asStandaloneEntry(AnnualBusinessReview),
};

const EnterpriseReviewStandaloneView: React.FC = () => (
  <StandaloneRegistryDispatcher
    registry={REGISTRY}
    defaultWidgetId="EI46"
    moduleLabel="Inteligência empresarial"
    fallbackTitle="Revisão Executiva"
  />
);

mountWidget('avalia-solar-enterprise-review', EnterpriseReviewStandaloneView);
