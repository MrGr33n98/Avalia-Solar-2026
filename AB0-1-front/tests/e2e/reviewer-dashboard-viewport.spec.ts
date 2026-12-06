import { expect, test } from '@playwright/test';

test.describe('Reviewer Dashboard Layout and Viewport Integrity', () => {
  // Use a dedicated reviewer account. Auth E2E has a logout_all test which
  // revokes every session of its own account; the two suites run concurrently.
  test.describe.configure({ mode: 'serial' });
  test.beforeEach(async ({ page }) => {
    // Existing browser sessions carry this client-side hint. The actual JWT remains
    // an httpOnly cookie and is issued/validated by Rails; this flag is not an auth bypass.
    // Without it, AuthContext skips /auth/me even when the test has a valid login cookie.
    await page.addInitScript(() => {
      window.localStorage.setItem('avalia.auth.session_hint', '1');
    });

    // Authenticate against the disposable CI Rails backend, just like auth-logout.spec.ts.
    // A synthetic jwt_token is invalid for Devise and leads to AuthContext rejecting the
    // session before the dashboard shell is rendered (false E2E failures).
    const loginResponse = await page.request.post('/api/v1/auth/login', {
      data: {
        email: process.env.E2E_REVIEWER_EMAIL || 'reviewer-ci@avaliasolar.test',
        password: process.env.E2E_USER_PASSWORD || 'Password123',
      },
    });
    expect(
      loginResponse.ok(),
      `E2E reviewer fixture login HTTP ${loginResponse.status()} (isolated account)`
    ).toBe(true);
    const cookies = await page.context().cookies();
    expect(cookies.some((cookie) => cookie.name === 'jwt_token'))
      .toBe(true);
    await page.route('**/api/v1/review_dashboard/summary', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          kpis: { quotes_total: 2, quotes_open: 1, quotes_replied: 1, reviews_published: 1 },
          gamification: { green_score: 450, regional_ranking: null, achievements: [] },
          impact: { helpful_votes: 12, impacted_people: 120 },
          profile: { completion_percent: 80 },
        }),
      })
    );
    await page.route('**/api/v1/reviews/mine', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [] }),
      })
    );
    await page.route('**/api/v1/leads/mine', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [] }),
      })
    );
    await page.route('**/api/v1/reviewer_solutions', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([]),
      })
    );
    await page.route('**/api/v1/reviewer/profile', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: { id: 1, name: 'Reviewer Test', avatar_url: null },
          profile: { profession: 'Projetista solar', company_name: 'Integradora Teste', bio: '' },
        }),
      })
    );
  });

  test('visualização em Desktop (Layout limpo, sem double-wrapping)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/review-dashboard');

    // Sidebar deve ser visível no Desktop
    const sidebar = page.getByRole('complementary', { name: 'Navegação do painel' });
    await expect(sidebar).toBeVisible();

    // Container visual único "review-dashboard-enterprise" deve estar presente
    const container = page.locator('.review-dashboard-enterprise');
    await expect(container).toBeVisible();
    await expect(container).toHaveCount(1); // Garante que não há double-container visual
  });

  test('visualização em Mobile (Responsividade e navegação inferior)', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/review-dashboard');

    // Sidebar de desktop deve estar oculta ou colapsada
    const sidebar = page.getByRole('complementary', { name: 'Navegação do painel', includeHidden: true });
    await expect(sidebar).toBeHidden();

    // Barra de navegação móvel inferior deve ser exibida
    const mobileNav = page.getByTestId('reviewer-glass-nav');
    await expect(mobileNav).toBeVisible();
    await expect(mobileNav).toHaveClass(/glass-surface/);
    await expect(mobileNav.getByRole('link')).toHaveCount(2);
    await expect(page.getByTestId('reviewer-metrics')).toBeVisible();
    await expect(page.getByTestId('site-header-content').getByRole('button', { name: 'Abrir menu principal' })).toBeHidden();
    await mobileNav.getByRole('button', { name: 'Menu' }).click();
    const more = page.getByRole('dialog', { name: 'Menu' });
    await expect(more).toBeVisible();
    await expect(more.getByRole('link', { name: 'Favoritos' })).toHaveAttribute('href', '/review-dashboard/favorites');
    await expect(more.getByRole('link', { name: 'Minhas avaliações' })).toBeVisible();
    await expect(more.getByRole('link', { name: 'Detalhes do perfil' })).toBeVisible();
    await more.getByTestId('reviewer-menu-group-explore').click();
    await expect(more.getByTestId('reviewer-menu-group-account')).toHaveAttribute('aria-expanded', 'false');
    await expect(more.getByRole('link', { name: 'Empresas' })).toBeVisible();
    await expect(more.getByRole('link', { name: 'Produtos', exact: true })).toBeVisible();
    await expect(more.getByTestId('mobile-drawer-logout')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(more).toBeHidden();
  });
  test('desktop: identidade real na sidebar e perfil dentro do mesmo shell', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/review-dashboard');

    await expect(page.getByTestId('reviewer-identity-card')).toBeVisible({ timeout: 15000 });
    await expect(page.getByText('Projetista solar')).toBeVisible();
    await expect(page.getByText('Integradora Teste')).toBeVisible();

    await page.getByRole('link', { name: 'Detalhes do perfil' }).first().click();
    await expect(page).toHaveURL(/review-dashboard.*profile/);
    await expect(page.getByTestId('reviewer-profile-integrated')).toBeVisible();
    await expect(page.locator('aside[aria-label="Navegação do painel"]')).toHaveCount(1);
    await expect(page.getByRole('navigation', { name: 'Seções do perfil' })).toBeVisible();
  });

  test('mobile: perfil pelo drawer, sem overflow horizontal', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto('/review-dashboard');

    await page.getByTestId('reviewer-glass-nav').getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Detalhes do perfil' }).click();
    await expect(page).toHaveURL(/review-dashboard.*profile/);
    await expect(page.getByTestId('reviewer-profile-integrated')).toBeVisible();
    await expect(page.getByTestId('reviewer-glass-nav').getByRole('button', { name: 'Menu' })).toHaveAttribute('aria-current', 'page');

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(hasOverflow).toBe(false);
  });

});
