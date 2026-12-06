import { readFile, mkdir, copyFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const args = process.argv.slice(2);
const source = args.find((arg) => !arg.startsWith('--'));
if (!source) throw new Error('Usage: node script/import-category-branding.mjs /path/to/extracted-kit [--apply]');
const kit = resolve(source);
const front = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(await readFile(join(kit, 'asset-manifest.json'), 'utf8'));
const families = ['solar','mobility','fleet','market','software','home','finance','esg'];
const sizes = { desktop: [620,300,100000], tablet: [480,240,100000], mobile: [320,300,50000] };
const output = {};
const validated = [];
for (const family of families) {
  output[family] = {};
  for (const [variant, [width,height,budget]] of Object.entries(sizes)) {
    const relative = 'assets/families/' + family + '/' + variant + '.webp';
    const entry = manifest.families?.[family]?.artwork?.[variant];
    if (!entry || entry.path !== relative) throw new Error('Missing or unsafe manifest entry: ' + relative);
    const from = join(kit, relative);
    const bytes = await readFile(from);
    const hash = createHash('sha256').update(bytes).digest('hex');
    const meta = await sharp(bytes).metadata();
    if (hash !== entry.sha256 || bytes.length !== entry.bytes || bytes.length > budget ||
        meta.format !== 'webp' || meta.width !== width || meta.height !== height ||
        entry.width !== width || entry.height !== height) throw new Error('Invalid asset: ' + relative);
    const publicPath = '/images/category-branding/v1/' + family + '/' + variant + '.webp';
    validated.push({ from, to: join(front, 'public', publicPath.slice(1)) });
    output[family][variant] = publicPath;
  }
}
console.log('Validated ' + validated.length + ' artwork variants.');
if (!args.includes('--apply')) {
  console.log('Dry-run only. Review the artwork, then add --apply to copy files and generate the registry.');
} else {
  for (const {from,to} of validated) {
    await mkdir(dirname(to), {recursive:true});
    await copyFile(from,to);
  }
  const registry = "import type { BannerFamily } from './category-branding';\nexport type ResponsiveArtwork = { desktop: string; tablet: string; mobile: string };\nexport const familyArtwork: Partial<Record<BannerFamily, ResponsiveArtwork>> = " + JSON.stringify(output,null,2) + ";\n";
  await writeFile(join(front,'components/categories/category-branding-assets.ts'),registry);
  console.log('Imported 24 artwork files and generated registry. Review git diff before committing.');
}
