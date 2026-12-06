import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Deterministic dashboard fixture derived from the existing dashboard smoke suite.
// No credentials or production account required.
const mockUser = {
  id: 77,
  name: 'Felipe Silva',
  email: 'felipe@example.com',
  role: 'company',
  company_id: 1,
  approved_by_admin: true,
};
const mockCompany = {
  id: 1,
  slug: 'solar-demo',
  name: 'Solar Demo',
  description: 'Empresa de energia solar para validação visual.',
  city: 'São Paulo',
  state: 'SP',
  status: 'active',
  verified: true,
  website: 'https://example.com',
  phone: '11999999999',
  categories: [{ id: 1, name: 'Energia solar' }],
  reviews_count: 14,
  plan_id: 2,
  plan_tier: 'pro',
};

async function mockDashboard(page: Page) {
  const baseUrl = process.env.PLAYWRIGHT_TEST_BASE_URL || 'http://localhost:3000';
  const cookieUrl = new URL(baseUrl).origin;
  await page.context().addCookies([
    { name: 'jwt_token', value: 'e2e-dashboard-token', url: cookieUrl },
    { name: 'active_company_id', value: '1', url: cookieUrl },
  ]);
  await page.addInitScript(
    ({ user, company }) => {
      localStorage.setItem('avalia.auth.session_hint', '1');
      localStorage.setItem('active_company', JSON.stringify(company));
      localStorage.setItem('theme', localStorage.getItem('theme') || 'light');
      sessionStorage.setItem('mobivolt_success_invite_dismissed', 'true');
      localStorage.setItem(
        'avaliasolar_consent',
        JSON.stringify({ analytics: false, marketing: false, lastUpdated: 1786046400000 })
      );
      (window as typeof window & { __E2E_USER__?: unknown }).__E2E_USER__ = user;
    },
    { user: mockUser, company: mockCompany }
  );

  await page.route(/\/graphql/, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: { me: mockUser } }),
    })
  );
  await page.route(/\/api\/v1\//, async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    let payload: unknown = {};
    if (pathname.endsWith('/auth/me') || pathname.endsWith('/users/me'))
      payload = { user: mockUser };
    else if (pathname.endsWith('/companies/mine') || pathname.endsWith('/users/me_companies'))
      payload = [mockCompany];
    else if (/\/companies\/1$/.test(pathname)) payload = { company: mockCompany };
    else if (pathname.endsWith('/feature_access')) payload = { features: {}, plan: 'pro' };
    else if (pathname.endsWith('/company_dashboard/stats'))
      payload = {
        stats: {
          profile_views: 128,
          leads_received: 8,
          reviews_count: 14,
          pending_reviews_count: 2,
          average_rating: 4.7,
          pending_approvals: 0,
          active_campaigns: 1,
          conversion_rate: 6.3,
        },
      };
    else if (pathname.endsWith('/company_dashboard/analytics/overview'))
      payload = {
        views_30d: 128,
        cta_clicks_30d: 24,
        leads_30d: 8,
        is_premium_analytics: true,
        last_aggregated_at: '2026-08-06T12:00:00Z',
      };
    else if (pathname.endsWith('/company_dashboard/analytics/timeseries'))
      payload = {
        data: [
          { date: '2026-08-01', views: 12, clicks: 3, leads: 1 },
          { date: '2026-08-02', views: 18, clicks: 5, leads: 2 },
        ],
      };
    else if (pathname.endsWith('/company_dashboard/analytics/top_campaigns'))
      payload = { campaigns: [] };
    else if (pathname.endsWith('/company_dashboard/analytics/tracking_workspace'))
      payload = {
        version: 'tracking-attribution-v1',
        status: 'empty',
        data_source: 'analytics_events',
        data_status: 'empty',
        range: { from: '2026-08-01', to: '2026-08-30' },
        summary: null,
        channels: [],
        campaigns: [],
        cta_matrix: [],
        landing_pages: [],
        health: { status: 'not_configured', healthy: 0, total: 6, items: [] },
        diagnostics: { event_count: 0, unknown_event_count: 0, components: [] },
        capabilities: {
          core: true,
          advanced: true,
          saved_links: false,
          export: true,
          conversion_tracking: 'not_configured',
        },
        policy: {
          inbound_source: 'configurable',
          outbound_source: 'avaliasolar',
          ads_source: 'avaliasolar_ads',
          internal_identity: 'click_id/impression_id/delivery_id',
        },
      };
    else if (pathname.endsWith('/company_dashboard/intent_summary'))
      payload = { total_signals: 0, intent_distribution: {} };
    else if (pathname.endsWith('/company_dashboard/notifications'))
      payload = { notifications: [] };
    else if (pathname.endsWith('/leads') || pathname.endsWith('/conversations')) payload = [];
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(payload),
    });
  });
}

test.describe('Enterprise Ultra Pro Glass — browser geometry', () => {
  for (const theme of ['light', 'darkmodern', 'monokai'] as const) {
    test(`keeps the shell and executive KPIs usable in ${theme}`, async ({ page }, testInfo) => {
      test.setTimeout(90000);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.addInitScript(selectedTheme => localStorage.setItem('theme', selectedTheme), theme);
      await mockDashboard(page);
      await page.addInitScript(() => {
        const observations: Record<string, number> = {};
        Object.assign(window, { __enterpriseLabObservations: observations });
        const observe = (type: string, handler: (entries: PerformanceEntry[]) => void) => {
          try { new PerformanceObserver(list => handler(list.getEntries())).observe({type, buffered: true}); } catch { /* browser support differs */ }
        };
        observe('largest-contentful-paint', entries => { for (const e of entries) observations.lcpMs = e.startTime; });
        observe('layout-shift', entries => { for (const e of entries) { const shift = e as PerformanceEntry & { value: number; hadRecentInput: boolean }; if (!shift.hadRecentInput) observations.layoutShiftSum = (observations.layoutShiftSum || 0) + shift.value; } });
      });
      await page.goto('/dashboard?company_id=1&tab=overview', { waitUntil: 'domcontentloaded' });
      const nav = page.getByTestId('enterprise-glass-nav');
      const kpis = page.getByTestId('enterprise-executive-kpis');
      await expect(kpis).toBeVisible({ timeout: 25000 });
      const shell = page.locator('.dashboard-theme-shell').filter({ has: kpis });
      await expect(shell).toBeVisible();
      await expect(shell.getByRole('button', {name: 'Buscar no dashboard'})).toHaveCount(1);
      const initialPanel = shell.locator('[role="tabpanel"]');
      await expect(initialPanel).toHaveCount(1);
      await expect(initialPanel).toHaveAttribute('data-tab', 'overview');

      for (const width of [320, 360, 375, 390, 430, 640, 767, 768, 1024, 1180, 1440, 1920]) {
        await page.setViewportSize({ width, height: 844 });
        await expect(kpis).toBeVisible();
        if (width < 768) {
          await expect(nav).toBeVisible();
          const buttons = nav.locator('button');
          await expect(buttons).toHaveCount(4);
          await expect.poll(() => buttons.evaluateAll(elements => {
            const bounds = elements[0].closest('nav')!.getBoundingClientRect();
            const rows = elements.map(element => element.getBoundingClientRect());
            return rows.every(rect => rect.width >= 44 && rect.height >= 44 &&
              Math.abs(rect.top - rows[0].top) <= 1 && Math.abs(rect.width - rows[0].width) <= 1 &&
              rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1 &&
              rect.top >= bounds.top - 1 && rect.bottom <= bounds.bottom + 1);
          })).toBe(true);
          const lens = nav.getByTestId('enterprise-nav-lens');
          await expect(lens).toBeVisible();
          await expect.poll(async () => {
            const [active, indicator] = await Promise.all([nav.locator('[aria-current="page"]').boundingBox(), lens.boundingBox()]);
            return !!active && !!indicator && Math.abs(active.x-indicator.x)<=1 && Math.abs(active.width-indicator.width)<=1;
          }).toBe(true);
          const geometry = await nav.evaluate(element => ({
            height: element.getBoundingClientRect().height,
            width: element.getBoundingClientRect().width,
            background: getComputedStyle(element).backgroundColor,
            blur: getComputedStyle(element).backdropFilter || getComputedStyle(element).getPropertyValue('-webkit-backdrop-filter')
          }));
          expect(geometry.height).toBe(64);
          expect(geometry.width).toBeLessThanOrEqual(width);
          expect(geometry.blur).toContain('blur(18px)');
          expect(await nav.locator('button').evaluateAll(elements => elements.every(element => {
            const label = element.querySelector('span:not(.sr-only)');
            return label ? label.scrollWidth <= label.clientWidth + 1 : false;
          }))).toBe(true);
        } else {
          await expect(nav).not.toBeVisible();
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
        if ([390,768,1440].includes(width)) await page.screenshot({path: testInfo.outputPath(`${theme}-${width}.png`)});
      }
      await page.setViewportSize({width: 390, height: 844});
      const accessibility = await new AxeBuilder({page}).include('[data-testid="enterprise-glass-nav"]').analyze();
      expect(accessibility.violations.filter(v => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);
      await nav.getByRole('button', {name: 'Abrir todas as áreas'}).click();
      await expect(page.getByRole('dialog', {name: 'Navegação do dashboard'})).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog', {name: 'Navegação do dashboard'})).not.toBeVisible();
      const metrics = await page.evaluate(() => {
        const n = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
        return { ttfbMs: n ? n.responseStart - n.requestStart : null, resources: performance.getEntriesByType('resource').length, elements: document.getElementsByTagName('*').length, observations: (window as Window & {__enterpriseLabObservations?: Record<string,number>}).__enterpriseLabObservations || {} };
      });
      await testInfo.attach('lab-observation', {body: JSON.stringify(metrics), contentType: 'application/json'});
    });
  }
});
