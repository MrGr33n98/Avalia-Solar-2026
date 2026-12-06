import type { BannerFamily } from './category-branding';
export type ResponsiveArtwork = { desktop: string; tablet: string; mobile: string };
export const familyArtwork: Partial<Record<BannerFamily, ResponsiveArtwork>> = {
  "esg": {
    "desktop": "/images/category-branding/v1/esg/desktop.webp",
    "mobile": "/images/category-branding/v1/esg/mobile.webp",
    "tablet": "/images/category-branding/v1/esg/tablet.webp"
  },
  "finance": {
    "desktop": "/images/category-branding/v1/finance/desktop.webp",
    "mobile": "/images/category-branding/v1/finance/mobile.webp",
    "tablet": "/images/category-branding/v1/finance/tablet.webp"
  },
  "fleet": {
    "desktop": "/images/category-branding/v1/fleet/desktop.webp",
    "mobile": "/images/category-branding/v1/fleet/mobile.webp",
    "tablet": "/images/category-branding/v1/fleet/tablet.webp"
  },
  "home": {
    "desktop": "/images/category-branding/v1/home/desktop.webp",
    "mobile": "/images/category-branding/v1/home/mobile.webp",
    "tablet": "/images/category-branding/v1/home/tablet.webp"
  },
  "market": {
    "desktop": "/images/category-branding/v1/market/desktop.webp",
    "mobile": "/images/category-branding/v1/market/mobile.webp",
    "tablet": "/images/category-branding/v1/market/tablet.webp"
  },
  "mobility": {
    "desktop": "/images/category-branding/v1/mobility/desktop.webp",
    "mobile": "/images/category-branding/v1/mobility/mobile.webp",
    "tablet": "/images/category-branding/v1/mobility/tablet.webp"
  },
  "software": {
    "desktop": "/images/category-branding/v1/software/desktop.webp",
    "mobile": "/images/category-branding/v1/software/mobile.webp",
    "tablet": "/images/category-branding/v1/software/tablet.webp"
  },
  "solar": {
    "desktop": "/images/category-branding/v1/solar/desktop.webp",
    "mobile": "/images/category-branding/v1/solar/mobile.webp",
    "tablet": "/images/category-branding/v1/solar/tablet.webp"
  }
};
