import type { Locale } from '@/lib/i18n/navigation';

type ServiceArea = {
  coverage_type?: string;
  state_code?: string | null;
  city_name?: string | null;
};

type CoverageData = {
  coverage_cities?: string | string[] | null;
  coverage_states?: string | string[] | null;
  service_areas?: ServiceArea[] | null;
};

const COVERAGE_COPY: Record<
  Locale,
  {
    national: string;
    citySingular: string;
    cityPlural: string;
    stateSingular: string;
    statePlural: string;
    unknown: string;
  }
> = {
  'pt-BR': {
    national: 'Atendimento nacional',
    citySingular: 'cidade atendida',
    cityPlural: 'cidades atendidas',
    stateSingular: 'estado atendido',
    statePlural: 'estados atendidos',
    unknown: 'Área de atendimento não informada',
  },
  en: {
    national: 'Nationwide coverage',
    citySingular: 'city served',
    cityPlural: 'cities served',
    stateSingular: 'state served',
    statePlural: 'states served',
    unknown: 'Service area not listed',
  },
  es: {
    national: 'Cobertura nacional',
    citySingular: 'ciudad atendida',
    cityPlural: 'ciudades atendidas',
    stateSingular: 'estado atendido',
    statePlural: 'estados atendidos',
    unknown: 'Zona de cobertura no informada',
  },
  'pt-PT': {
    national: 'Cobertura nacional',
    citySingular: 'cidade abrangida',
    cityPlural: 'cidades abrangidas',
    stateSingular: 'região abrangida',
    statePlural: 'regiões abrangidas',
    unknown: 'Área de cobertura não indicada',
  },
  'zh-CN': {
    national: '覆盖全国',
    citySingular: '个服务城市',
    cityPlural: '个服务城市',
    stateSingular: '个服务州/省',
    statePlural: '个服务州/省',
    unknown: '暂未公布服务区域',
  },
};

const toUniqueValues = (value?: string | string[] | null) => {
  const values = Array.isArray(value) ? value : String(value || '').split(',');

  return new Set(values.map((item) => item.trim().toLocaleLowerCase()).filter(Boolean));
};

export const getCoverageLabel = (coverage: CoverageData, locale: Locale = 'pt-BR') => {
  const copy = COVERAGE_COPY[locale] || COVERAGE_COPY['pt-BR'];
  const serviceAreas = coverage.service_areas || [];

  if (serviceAreas.some((area) => area.coverage_type === 'national')) {
    return copy.national;
  }

  const cities = toUniqueValues(coverage.coverage_cities);
  serviceAreas.forEach((area) => {
    if (area.coverage_type === 'city' && area.city_name?.trim()) {
      cities.add(area.city_name.trim().toLocaleLowerCase());
    }
  });

  if (cities.size > 0) {
    return `${cities.size} ${cities.size === 1 ? copy.citySingular : copy.cityPlural}`;
  }

  const states = toUniqueValues(coverage.coverage_states);
  serviceAreas.forEach((area) => {
    if (area.coverage_type === 'state' && area.state_code?.trim()) {
      states.add(area.state_code.trim().toLocaleLowerCase());
    }
  });

  if (states.size > 0) {
    return `${states.size} ${states.size === 1 ? copy.stateSingular : copy.statePlural}`;
  }

  return copy.unknown;
};
