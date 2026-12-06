import '../sdk/v2.css';
import React from 'react';
import {
  ProductCompatibilityChecker,
  SolarQuoteAnalyzer,
  WarrantyIntelligence,
} from '../sdk/public-commerce';
import {
  asStandaloneEntry,
  StandaloneRegistryDispatcher,
  type StandaloneWidgetComponent,
} from '../sdk/standalone';
import { mountWidget } from './mount';

const REGISTRY: Record<string, StandaloneWidgetComponent> = {
  PC03: asStandaloneEntry(SolarQuoteAnalyzer),
  PC04: asStandaloneEntry(ProductCompatibilityChecker),
  PC05: asStandaloneEntry(WarrantyIntelligence),
};

const PublicQuoteAnalyzerStandaloneView: React.FC = () => (
  <StandaloneRegistryDispatcher
    registry={REGISTRY}
    defaultWidgetId="PC03"
    moduleLabel="Comércio público"
    fallbackTitle="Analisador de Orçamento Solar"
  />
);

mountWidget('avalia-solar-public-quote-analyzer', PublicQuoteAnalyzerStandaloneView);
