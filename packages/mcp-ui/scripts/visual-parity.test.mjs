import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

async function loadTsModule(fileUrl, stubs = {}) {
  const source = await fs.readFile(fileUrl, 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText;

  const mod = { exports: {} };
  const fakeRequire = (id) => {
    if (id in stubs) return stubs[id];
    throw new Error(`Unexpected runtime import in parity check: ${id}`);
  };
  new Function('exports', 'module', 'require', compiled)(mod.exports, mod, fakeRequire);
  return mod.exports;
}

test('paridade 1:1 entre SolarPanelVisualEngine (Web), manifesto e adaptador MCP UI', async () => {
  const manifestUrl = new URL('../../../AB0-1-front/public/product-templates/solar-panel/manifest.json', import.meta.url);
  const webEngineUrl = new URL('../../../AB0-1-front/lib/products/solar-panel-visual-engine.ts', import.meta.url);
  const mcpEngineUrl = new URL('../src/visual/solar-panel-visual-engine.ts', import.meta.url);

  const manifest = JSON.parse(await fs.readFile(manifestUrl, 'utf8'));
  const webEngine = await loadTsModule(webEngineUrl);
  const mcpEngine = await loadTsModule(mcpEngineUrl, {
    '../bridge/capabilities': {
      sanitizeExternalHttpsUrl: (val) => (typeof val === 'string' && val.startsWith('https://') ? val : null),
    },
  });

  const manifestKeys = Object.keys(manifest.templates).sort();
  assert.deepEqual(Object.keys(webEngine.SOLAR_PANEL_TEMPLATES).sort(), manifestKeys);
  assert.deepEqual(Object.keys(mcpEngine.SOLAR_PANEL_TEMPLATES).sort(), manifestKeys);

  for (const key of manifestKeys) {
    assert.equal(mcpEngine.SOLAR_PANEL_TEMPLATES[key].path, manifest.templates[key].path);
    assert.equal(webEngine.SOLAR_PANEL_TEMPLATES[key].path, manifest.templates[key].path);
    assert.equal(mcpEngine.SOLAR_PANEL_TEMPLATES[key].label, manifest.templates[key].label);
  }

  const cases = [
    { name: 'Painel Flexível 200W Bifacial', productType: 'solar.painel', specs: [] },
    { name: 'Telha BIPV Solar', productType: 'solar.painel', specs: [{ key: 'bifacial', value: true }] },
    { name: 'Módulo 585W Bifacial TOPCon', productType: 'solar.painel', specs: [{ key: 'bifacial', value: true }] },
    { name: 'Módulo Residencial', productType: 'solar.painel', specs: [{ key: 'construction', value: 'Full Black' }] },
    { name: 'Painel Filme Fino', productType: 'solar.painel', specs: [{ key: 'cell_material', value: 'thin_film' }] },
    { name: 'Painel Policristalino 340W', productType: 'solar.painel', specs: [{ key: 'cell_material', value: 'polycrystalline' }] },
    { name: 'Painel Monocristalino 450W', productType: 'solar.painel', specs: [{ key: 'cell_material', value: 'monocrystalline' }] },
    { name: 'Painel 610W N-Type', productType: 'solar.painel', technology: 'TOPCon', specs: [] },
    {
      name: 'Painel Conflitante',
      productType: 'solar.painel',
      specs: [{ key: 'cell_material', value: 'monocrystalline polycrystalline' }],
    },
    { name: 'Inversor 10kW', productType: 'solar.inversor', specs: [] },
    { name: 'Kit Solar Residencial', categories: [{ name: 'Kit Energia Solar', seo_url: 'kit-energia-solar' }], specs: [] },
  ];

  for (const input of cases) {
    const web = webEngine.resolveProductIllustrativeFallback(input);
    const mcp = mcpEngine.resolveProductIllustrativeFallback(input);
    if (web === null) {
      assert.equal(mcp, null);
    } else {
      assert.ok(mcp);
      assert.equal(mcp.templateKey, web.templateKey);
      assert.equal(mcp.reason, web.reason);
      assert.equal(mcp.src, `${mcpEngine.WEB_ASSETS_ORIGIN}${web.src}`);
    }
  }
});
