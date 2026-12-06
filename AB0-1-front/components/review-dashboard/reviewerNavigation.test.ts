import {
  reviewerNavItems,
  mobileBottomNavItems,
  mobileDrawerItems,
  isNavItemActive,
} from './reviewerNavigation';

// Regression: production defaults to the reviews-only MVP, which must not hide
// Achievements from the reviewer's navigation.
jest.mock('@/lib/mvp-reviews', () => ({
  REVIEWS_ONLY_MVP: true,
}));

describe('Reviewer Achievements navigation (G2-style)', () => {
  it('keeps Conquistas as an independent sidebar entry in reviews-only mode', () => {
    expect(reviewerNavItems.map((item) => item.id)).toEqual([
      'dashboard',
      'reviews',
      'favorites',
      'chat',
      'solutions',
      'achievements',
      'profile',
    ]);

    expect(reviewerNavItems.find((item) => item.id === 'achievements')).toEqual(
      expect.objectContaining({
        label: 'Conquistas',
        href: '/review-dashboard/achievements',
        section: 'main',
        analyticsKey: 'reviewer_nav_achievements',
      })
    );
  });

  it('keeps Favorites in the drawer and outside the bottom bar', () => {
    expect(mobileDrawerItems.some(item => item.id === 'favorites')).toBe(true);
    expect(mobileBottomNavItems.some(item => item.id === 'favorites')).toBe(false);
  });

  it('keeps only Início and Chat in the PWA bottom bar', () => {
    expect(mobileBottomNavItems.map((item) => item.id)).toEqual(['dashboard', 'chat']);
    expect(mobileDrawerItems.map(item => item.id)).toEqual(['reviews', 'favorites', 'solutions', 'achievements', 'profile']);
    expect([...mobileBottomNavItems, ...mobileDrawerItems].map(item => item.id).sort()).toEqual(reviewerNavItems.map(item => item.id).sort());
  });

  it('places Conquistas in mobile Mais without expanding the bottom bar', () => {
    expect(mobileBottomNavItems.some((item) => item.id === 'achievements')).toBe(false);
    expect(mobileDrawerItems.find((item) => item.id === 'achievements')).toEqual(
      expect.objectContaining({ href: '/review-dashboard/achievements' })
    );
  });

  it('highlights only the achievements route when it is active', () => {
    const achievements = reviewerNavItems.find((item) => item.id === 'achievements');
    expect(achievements).toBeDefined();

    expect(isNavItemActive('/review-dashboard/achievements', achievements!)).toBe(true);
    expect(isNavItemActive('/review-dashboard/achievements/unlocked', achievements!)).toBe(true);
    expect(isNavItemActive('/review-dashboard/profile', achievements!)).toBe(false);
  });
});

