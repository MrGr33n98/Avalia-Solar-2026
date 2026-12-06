import '../sdk/v2.css';
import React from 'react';
import {
  AdsIntelligence,
  BrandPageHealthAudit,
  GatedContentIntelligence,
  LeadOpportunityMatrix,
  ProductPortfolioIntelligence,
  ProposalIntelligence,
  ReputationActionCenter,
  ReviewCollectionCenter,
} from '../sdk/company-dashboard';
import {
  asStandaloneEntry,
  StandaloneRegistryDispatcher,
  type StandaloneWidgetComponent,
} from '../sdk/standalone';
import { mountWidget } from './mount';

const REGISTRY: Record<string, StandaloneWidgetComponent> = {
  CD05: asStandaloneEntry(ReviewCollectionCenter),
  CD06: asStandaloneEntry(ReputationActionCenter),
  CD07: asStandaloneEntry(LeadOpportunityMatrix),
  CD08: asStandaloneEntry(ProposalIntelligence),
  CD09: asStandaloneEntry(BrandPageHealthAudit),
  CD10: asStandaloneEntry(ProductPortfolioIntelligence),
  CD11: asStandaloneEntry(GatedContentIntelligence),
  CD12: asStandaloneEntry(AdsIntelligence),
};

const CompanyOperationsStandaloneView: React.FC = () => (
  <StandaloneRegistryDispatcher
    registry={REGISTRY}
    defaultWidgetId="CD07"
    moduleLabel="Painel da empresa"
    fallbackTitle="Operações Comerciais"
  />
);

mountWidget('avalia-solar-company-operations', CompanyOperationsStandaloneView);
