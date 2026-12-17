import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import react from '@vitejs/plugin-react';
import { build } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { checkBudget, policy } from './bundle-budget.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(PKG_ROOT, '..', '..');
const DIST_DIR = path.join(PKG_ROOT, 'dist');
const BACKEND_PUBLIC_DIR =
  process.env.MCP_UI_OUT_DIR || path.join(REPO_ROOT, 'AB0-1-back', 'public', 'mcp-ui');


const SURFACES = [
  { id: 'search', entry: 'entries/search.html', uri: 'ui://avalia-solar/search/v1.html' },
  { id: 'profile', entry: 'entries/profile.html', uri: 'ui://avalia-solar/profile/v1.html' },
  { id: 'reputation', entry: 'entries/reputation.html', uri: 'ui://avalia-solar/reputation/v1.html' },
  { id: 'compare', entry: 'entries/compare.html', uri: 'ui://avalia-solar/compare/v1.html' },
  { id: 'categories', entry: 'entries/categories.html', uri: 'ui://avalia-solar/categories/v1.html' },
  { id: 'storefront', entry: 'entries/storefront.html', uri: 'ui://avalia-solar/storefront/v1.html' },
  { id: 'battlecard', entry: 'entries/battlecard.html', uri: 'ui://avalia-solar/battlecard/v2.html' },
  {
    id: 'market-radar',
    entry: 'entries/market-radar.html',
    uri: 'ui://avalia-solar/market-radar/v2.html',
  },
  {
    id: 'reputation-intelligence',
    entry: 'entries/reputation-intelligence.html',
    uri: 'ui://avalia-solar/reputation-intelligence/v2.html',
  },
  {
    id: 'company-copilot',
    entry: 'entries/company-copilot.html',
    uri: 'ui://avalia-solar/company-copilot/v2.html',
  },
  {
    id: 'company-operations',
    entry: 'entries/company-operations.html',
    uri: 'ui://avalia-solar/company-operations/v2.html',
  },
  {
    id: 'enterprise-analytics',
    entry: 'entries/enterprise-analytics.html',
    uri: 'ui://avalia-solar/enterprise-analytics/v2.html',
  },
  {
    id: 'enterprise-simulator',
    entry: 'entries/enterprise-simulator.html',
    uri: 'ui://avalia-solar/enterprise-simulator/v2.html',
  },
  {
    id: 'enterprise-review',
    entry: 'entries/enterprise-review.html',
    uri: 'ui://avalia-solar/enterprise-review/v2.html',
  },
  {
    id: 'public-commerce-match',
    entry: 'entries/public-commerce-match.html',
    uri: 'ui://avalia-solar/public-commerce-match/v2.html',
  },
  {
    id: 'public-quote-analyzer',
    entry: 'entries/public-quote-analyzer.html',
    uri: 'ui://avalia-solar/public-quote-analyzer/v2.html',
  },
  { id: 'products', entry: 'entries/products.html', uri: 'ui://avalia-solar/products/v1.html' },
  { id: 'product', entry: 'entries/product.html', uri: 'ui://avalia-solar/product/v1.html' },
  {
    id: 'product-compare',
    entry: 'entries/product-compare.html',
    uri: 'ui://avalia-solar/product-compare/v1.html',
  },
];

async function run() {
  await fs.rm(DIST_DIR, { recursive: true, force: true });
  await fs.mkdir(DIST_DIR, { recursive: true });
  await fs.mkdir(BACKEND_PUBLIC_DIR, { recursive: true });

  const resources = {};
  const surfaceIds = new Set(SURFACES.map(({ id }) => id));
  if (Object.keys(policy.surfaces).some((id) => !surfaceIds.has(id))) {
    throw new Error('MCP UI bundle budget policy contains an unknown surface');
  }

  for (const surface of SURFACES) {
    const surfaceOutDir = path.join(DIST_DIR, surface.id);
    await build({
      root: PKG_ROOT,
      configFile: false,
      logLevel: 'warn',
      plugins: [react(), viteSingleFile()],
      build: {
        outDir: surfaceOutDir,
        emptyOutDir: true,
        minify: 'esbuild',
        // Align emitted JavaScript with the package's ES2022 TypeScript target.
        target: 'es2022',
        sourcemap: false,
        cssCodeSplit: false,
        // Singlefile não tem chunks para pré-carregar; o polyfill era código morto (Spec 021).
        modulePreload: { polyfill: false },
        rollupOptions: {
          input: path.join(PKG_ROOT, surface.entry),
        },
      },
    });

    const builtHtmlPath = path.join(surfaceOutDir, surface.entry);
    const html = await fs.readFile(builtHtmlPath, 'utf8');
    const cleanOutHtml = path.join(DIST_DIR, `${surface.id}.v1.html`);
    await fs.writeFile(cleanOutHtml, html, 'utf8');
    await fs.rm(surfaceOutDir, { recursive: true, force: true });

    const rawBytes = Buffer.byteLength(html, 'utf8');
    const gzipBytes = zlib.gzipSync(html, { level: 9 }).byteLength;
    const sha256 = crypto.createHash('sha256').update(html).digest('hex');

    const { limit, warning } = checkBudget(surface.id, gzipBytes);
    if (warning) {
      console.warn(`[mcp-ui budget] ${surface.id}: ${gzipBytes} B gzip exceeds optimization target (${policy.warningKiB} KiB); hard limit ${limit} B`);
    }

    const backendFile = path.join(BACKEND_PUBLIC_DIR, `${surface.id}.v1.html`);
    await fs.writeFile(backendFile, html, 'utf8');

    resources[surface.id] = {
      uri: surface.uri,
      file: `${surface.id}.v1.html`,
      mimeType: 'text/html;profile=mcp-app',
      sha256,
      rawBytes,
      gzipBytes,
      budgetGzipBytes: limit,
      optimizationTargetGzipBytes: policy.warningKiB * 1024,
      optimizationWarning: warning,
    };

    console.log(
      `[mcp-ui build] ${surface.id}: raw=${(rawBytes / 1024).toFixed(1)}KB gzip=${(
        gzipBytes / 1024
      ).toFixed(1)}KB sha256=${sha256.slice(0, 12)}`
    );
  }

  const manifest = {
    schema_version: '1.0.0',
    generated_at: new Date().toISOString(),
    resources,
  };

  const manifestJson = JSON.stringify(manifest, null, 2);
  await fs.writeFile(path.join(DIST_DIR, 'manifest.json'), manifestJson, 'utf8');
  await fs.writeFile(path.join(BACKEND_PUBLIC_DIR, 'manifest.json'), manifestJson, 'utf8');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

