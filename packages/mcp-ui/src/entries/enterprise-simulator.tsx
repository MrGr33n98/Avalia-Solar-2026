import '../sdk/v2.css';
import React from 'react';
import { ProductBCGMatrix, RevenueOpportunitySimulator } from '../sdk/enterprise-intelligence';
import {
  asStandaloneEntry,
  StandaloneRegistryDispatcher,
  type StandaloneWidgetComponent,
} from '../sdk/standalone';
import { mountWidget } from './mount';

const REGISTRY: Record<string, StandaloneWidgetComponent> = {
  EI16: asStandaloneEntry(RevenueOpportunitySimulator),
  EI21: asStandaloneEntry(ProductBCGMatrix),
};

const EnterpriseSimulatorStandaloneView: React.FC = () => (
  <StandaloneRegistryDispatcher
    registry={REGISTRY}
    defaultWidgetId="EI16"
    moduleLabel="Inteligência empresarial"
    fallbackTitle="Simulador Executivo"
  />
);

mountWidget('avalia-solar-enterprise-simulator', EnterpriseSimulatorStandaloneView);
