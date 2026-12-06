import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const front = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = await readFile(resolve(front,'components/categories/category-branding-assets.ts'),'utf8');
const registryMatch = source.match(/export const familyArtwork: Partial<Record<BannerFamily, ResponsiveArtwork>> = (\{[\s\S]*\});\s*$/);
if (!registryMatch) throw new Error('Invalid generated artwork registry');
const registry = JSON.parse(registryMatch[1]);
const families = ['solar','mobility','fleet','market','software','home','finance','esg'];
const variants = {desktop:[620,300,100000],tablet:[480,240,100000],mobile:[320,300,50000]};
const issues = [];
let validated = 0;
let bytesTotal = 0;
for (const family of families) {
  for (const [variant,[width,height,budget]] of Object.entries(variants)) {
    const expected = '/images/category-branding/v1/'+family+'/'+variant+'.webp';
    if (!registry[family]?.[variant]) { issues.push({family,variant,reason:'missing registry entry'}); continue; }
    if (registry[family][variant] !== expected) { issues.push({family,variant,reason:'unexpected path'}); continue; }
    try {
      const bytes = await readFile(resolve(front,'public',expected.slice(1)));
      const meta = await sharp(bytes).metadata();
      if (meta.format !== 'webp' || meta.width !== width || meta.height !== height || bytes.length > budget) {
        issues.push({family,variant,reason:'invalid image dimensions, format or budget'});
        continue;
      }
      validated++;
      bytesTotal += bytes.length;
    } catch { issues.push({family,variant,reason:'file missing or invalid'}); }
  }
}
for (const key of Object.keys(registry)) if (!families.includes(key)) issues.push({family:key,reason:'unexpected family'});
console.log(JSON.stringify({schema_version:'1.0.0',expected:24,validated,bytes_total:bytesTotal,issues},null,2));
if (process.argv.includes('--require-artwork') && issues.length) process.exitCode = 1;
