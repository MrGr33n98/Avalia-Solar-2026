import { mapToGA4Event } from '@/lib/analytics/gtag';

describe('GA4 conversion key events parity', () => {
  it('maps marketplace conversion events to configured GA4 Key Events', () => {
    expect(mapToGA4Event('quote_requested', { company_id: 10 }).name).toBe('quote_requested');
    expect(mapToGA4Event('lead_created', { company_id: 10 }).name).toBe('lead_created');
    expect(mapToGA4Event('whatsapp_cta_clicked', { company_id: 10 }).name).toBe('whatsapp_cta_clicked');
    expect(mapToGA4Event('whatsapp_click', { company_id: 10 }).name).toBe('contact');
    expect(mapToGA4Event('review_submitted', { company_id: 10 }).name).toBe('review_submitted');
    expect(mapToGA4Event('review_created', { company_id: 10 }).name).toBe('review_submitted');
  });
});
