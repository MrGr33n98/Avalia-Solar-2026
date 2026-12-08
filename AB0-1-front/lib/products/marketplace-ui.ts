/** Scoped marketplace geometry: CSS pixels deliberately independent of the
 * existing responsive root font size. Keep the institutional font and color tokens.
 * Tailwind scans lib; all class strings are static. */
export const MARKETPLACE_UI = {
  pageTitle: 'text-[22px] leading-[28px] font-semibold md:text-[28px] md:leading-[36px]',
  productTitle: 'text-[20px] leading-[26px] font-semibold md:text-[24px] md:leading-[32px]',
  modalTitle: 'text-[18px] leading-[24px] font-semibold md:text-[20px] md:leading-[28px]',
  cardTitle: 'text-[14px] leading-[18px] font-semibold',
  body: 'text-[14px] leading-[20px]',
  compact: 'text-[13px] leading-[18px]',
  metadata: 'text-[12px] leading-[16px]',
  caption: 'text-[11px] leading-[16px]',
  price: 'text-[17px] leading-[24px] font-semibold tabular-nums md:text-[18px]',
  touch: 'min-h-[44px] min-w-[44px]',
  avatar: 'h-[24px] w-[24px]',
  thumbnail: 'h-[36px] w-[36px]',
  gridGap: 'gap-[8px] md:gap-[12px]',
  cardPadding: 'p-[10px] md:p-[12px]',
  search: 'min-h-[44px] text-[16px]',
  dockSurface: 'rounded-[16px] border border-slate-200 bg-white/95 shadow-sm backdrop-blur-md',
  motion: 'transition-colors duration-150 motion-reduce:transition-none',
} as const;
