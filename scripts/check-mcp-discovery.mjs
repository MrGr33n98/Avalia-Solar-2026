import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const json = (path) => JSON.parse(read(path));
const front = 'AB0-1-front/';
const manifest = json('server.json');
const catalog = json(front + 'public/mcp-tools.json');
assert.deepEqual(manifest, json(front + 'public/mcp-server.json'), 'Manifest copies drifted');
assert.equal(manifest.remotes[0].url, catalog.endpoint);
assert.equal(catalog.scope, 'mcp:public:read');
assert.equal(catalog.kind, 'documentation_baseline');
assert.equal(catalog.availability, 'not_a_live_availability_check');
const registry = read('AB0-1-back/app/services/mcp/public_tool_registry.rb');
const baseline = registry.match(/PUBLIC_NAMES = %w\[\s*([\s\S]*?)\s*\]\.freeze/);
assert.ok(baseline, 'Missing public baseline');
assert.deepEqual(catalog.tools.map((t) => t.name), baseline[1].trim().split(/\s+/));
for (const tool of catalog.tools) {
  const escaped = tool.name.replace(/[^a-z_]/g, '');
  assert.equal(escaped, tool.name);
  const definition = registry.match(new RegExp("'" + escaped + "' => tool\\([\\s\\S]*?title: '([^']+)',\\s*description: '([^']+)'"));
  assert.ok(definition, 'Missing registry definition for ' + tool.name);
  assert.equal(tool.title, definition[1]);
  assert.equal(tool.description, definition[2]);
}
const sitemap = read(front + 'lib/seo/sitemap-builders.ts');
for (const path of ['mcp', 'developers', 'developers/mcp/tools']) {
  assert.ok(sitemap.includes("route: '/" + path + "'"), 'Missing sitemap path: ' + path);
  assert.ok(read(front + 'app/' + path + '/page.tsx').includes("absoluteUrl('/" + path + "')"));
}
const llms = read(front + 'public/llms.txt');
for (const path of ['mcp', 'developers', 'mcp-server.json', 'mcp-tools.json', 'llms-full.txt']) {
  assert.ok(llms.includes('https://www.avaliasolar.com.br/' + path), 'Missing llms link: ' + path);
}
assert.ok(!JSON.stringify(manifest).includes('/mcp/private'));
console.log('MCP discovery manifest, baseline registry and public navigation consistency: OK');
