import '../sdk/v2.css';
import React from 'react';
import {
  AlternativeBrandsExplorer,
  CompanyDueDiligence,
  ProductPassport,
  SmartCompanyMatch,
} from '../sdk/public-commerce';
import {
  asStandaloneEntry,
  StandaloneRegistryDispatcher,
  type StandaloneWidgetComponent,
} from '../sdk/standalone';
import { mountWidget } from './mount';

const REGISTRY: Record<string, StandaloneWidgetComponent> = {
  PC01: asStandaloneEntry(SmartCompanyMatch),
  PC02: asStandaloneEntry(ProductPassport),
  PC06: asStandaloneEntry(CompanyDueDiligence),
  PC07: asStandaloneEntry(AlternativeBrandsExplorer),
};

const PublicCommerceMatchStandaloneView: React.FC = () => (
  <StandaloneRegistryDispatcher
    registry={REGISTRY}
    defaultWidgetId="PC01"
    moduleLabel="Comércio público"
    fallbackTitle="Descoberta Pública Solar"
  />
);

mountWidget('avalia-solar-public-commerce-match', PublicCommerceMatchStandaloneView);
