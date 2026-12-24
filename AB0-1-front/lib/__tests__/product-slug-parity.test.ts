import vectors from '../__fixtures__/product-slug-vectors.json';
import { buildProductPath } from '../slug';

// Os mesmos vetores rodam no RSpec (Seo::ProductPath): sitemap/MCP e página precisam concordar.
describe('paridade da URL canônica de produto', () => {
  it.each(vectors)('$id → $path', ({ id, name, path }) => {
    expect(buildProductPath(id, name)).toBe(path);
  });
});
