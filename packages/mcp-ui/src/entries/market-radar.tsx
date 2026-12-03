import '../sdk/v2.css';
import React from 'react';
import {
  BuyerIntentRadar,
  CompetitiveRadar,
  MarketOpportunityMatrix,
  MarketQuadrant,
  ProductValueMatrix,
} from '../sdk/market-intelligence';
import {
  asStandaloneEntry,
  StandaloneRegistryDispatcher,
  type StandaloneWidgetComponent,
} from '../sdk/standalone';
import { mountWidget } from './mount';

const REGISTRY: Record<string, StandaloneWidgetComponent> = {
  MI01: asStandaloneEntry(MarketQuadrant),
  MI02: asStandaloneEntry(CompetitiveRadar),
  MI04: asStandaloneEntry(BuyerIntentRadar),
  MI06: asStandaloneEntry(MarketOpportunityMatrix),
  MI07: asStandaloneEntry(ProductValueMatrix),
};

const MarketRadarStandaloneView: React.FC = () => (
  <StandaloneRegistryDispatcher
    registry={REGISTRY}
    defaultWidgetId="MI01"
    moduleLabel="Inteligência de mercado"
    fallbackTitle="Radar Competitivo"
  />
);

mountWidget('avalia-solar-market-radar', MarketRadarStandaloneView);
