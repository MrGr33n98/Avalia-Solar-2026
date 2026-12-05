import { test, expect } from '@playwright/test';

const staging = process.env.PLAYWRIGHT_TEST_BASE_URL;
test.describe('Category discovery native density',()=>{
  test.skip(!staging,'Set PLAYWRIGHT_TEST_BASE_URL to a deployed staging branch.');
  for(const width of [320,360,390,430,768,1440]){
    test('geometry and navigation at '+width,async({page})=>{
      await page.setViewportSize({width,height:844});
      await page.goto('/categories',{waitUntil:'domcontentloaded'});
      const root=page.getByTestId('categories-native-density');
      await expect(root).toBeVisible();
      const toolbar=page.getByTestId('category-filter-toolbar');
      await expect(toolbar).toBeVisible();
      const metrics=await toolbar.evaluate(el=>{
        const r=el.getBoundingClientRect();
        return {height:r.height,right:r.right,width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth};
      });
      expect(metrics.right).toBeLessThanOrEqual(metrics.width+1);
      expect(metrics.scroll).toBeLessThanOrEqual(metrics.width+1);
      if(width<640)expect(metrics.height).toBeLessThanOrEqual(48);
      const cards=page.getByTestId('category-featured-card');
      if(width<640 && await cards.count()>=2){
        const a=await cards.nth(0).boundingBox(),b=await cards.nth(1).boundingBox();
        expect(a&&b&&Math.abs(a.y-b.y)).toBeLessThanOrEqual(1);
      }
      const directory=page.getByTestId('category-directory');
      const group=directory.locator('button[aria-expanded]').first();
      if(await group.count()){
        await expect(group).toHaveAttribute('aria-expanded','false');
        await group.click();
        await expect(group).toHaveAttribute('aria-expanded','true');
        await expect(directory.getByTestId('category-directory-row').first()).toBeVisible();
      }
      if(width<768){
        await expect(page.getByTestId('mobile-nav-explore')).toHaveAttribute('aria-current','page');
        const lens=page.getByTestId('mobile-nav-lens');
        const explore=page.getByTestId('mobile-nav-explore');
        await expect(lens).toBeVisible();
        await expect.poll(async()=>{
          const [l,e]=await Promise.all([lens.boundingBox(),explore.boundingBox()]);
          return l&&e ? Math.max(Math.abs(l.x-e.x),Math.abs(l.width-e.width)) : 100;
        }).toBeLessThanOrEqual(1);
        await expect(page.getByTestId('mobile-bottom-nav')).toHaveCSS('backdrop-filter',/blur\(18px\)/);
        const assistant=page.getByTestId('category-assistant-launcher');
        if(await assistant.count()){
          await expect(assistant).toBeVisible();
          await expect(page.locator('[data-chat-widget] > button')).toHaveCount(0);
        }
      }
    });
  }
});
