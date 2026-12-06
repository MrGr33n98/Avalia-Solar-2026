import { test, expect } from '@playwright/test';

const staging = process.env.PLAYWRIGHT_TEST_BASE_URL;
test.describe('Category discovery native density',()=>{
  test.skip(!staging,'Set PLAYWRIGHT_TEST_BASE_URL to a deployed staging branch.');
  for(const width of [320,360,375,390,430,768,1440]){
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
        const nav=page.getByTestId('mobile-bottom-nav');
        const entries=nav.locator('a[data-testid^="mobile-nav-"], button[data-testid^="mobile-nav-"]');
        await expect(entries).toHaveCount(4);
        await expect(nav.getByTestId('category-assistant-slot')).toHaveCount(0);
        await expect(nav.getByTestId('category-assistant-launcher')).toHaveCount(0);
        await expect.poll(async()=>entries.evaluateAll(els=>{
          const parent=els[0].closest('nav')!.getBoundingClientRect();
          const boxes=els.map(el=>el.getBoundingClientRect());
          return boxes.every(b=>b.width>0 && b.height>=44 && Math.abs(b.y-boxes[0].y)<=1 &&
            Math.abs(b.width-boxes[0].width)<=1 && b.left>=parent.left-1 && b.right<=parent.right+1 &&
            b.top>=parent.top-1 && b.bottom<=parent.bottom+1);
        })).toBe(true);
      }
    });
  }

  test('AI remains independent above the four-item glass bar after a cookie decision', async ({page})=>{
    await page.addInitScript(()=>{
      localStorage.setItem('avaliasolar_consent', JSON.stringify({analytics:false,marketing:false,lastUpdated:Date.now()}));
      localStorage.setItem('mobivolt_chat_invite_dismissed','true');
    });
    for(const width of [320,375,390,430]){
      await page.setViewportSize({width,height:844});
      for(const path of ['/categories','/en/categories']){
        const response = await page.goto(path,{waitUntil:'domcontentloaded'});
        expect(response?.status(), `Expected public route ${path} to be enabled in the test environment`).toBe(200);
        await expect(page.getByTestId('categories-native-density'), `Category page must render at ${path}`).toBeVisible();
        const nav=page.getByTestId('mobile-bottom-nav');
        const fab=page.getByTestId('floating-ai-launcher');
        await expect(nav).toBeVisible();
        await expect(nav.locator('a[data-testid^="mobile-nav-"], button[data-testid^="mobile-nav-"]')).toHaveCount(4);
        await expect(nav.getByTestId('floating-ai-launcher')).toHaveCount(0);
        await expect(page.getByTestId('category-assistant-launcher')).toHaveCount(0);
        await expect(fab).toBeVisible({timeout:15000});
        await expect.poll(async()=>{
          const [n,f]=await Promise.all([nav.boundingBox(),fab.boundingBox()]);
          return Boolean(n&&f&&f.width>=44&&f.height>=44&&f.x>=0&&f.x+f.width<=width+1&&f.y+f.height<=n.y-3);
        }).toBe(true);
      }
    }
  });

});
