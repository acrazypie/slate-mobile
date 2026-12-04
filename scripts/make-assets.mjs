// Builds the Slate app icon for every accent in the app, in a standard (dark)
// and an OLED (pure black) version, plus the splash sources.
//
// The app icon is the pencil over two overlapping squares (option B of the
// icon mockup): a cream tile, a sky-blue square, a periwinkle square and a
// pencil. The artwork is the same for every accent. The splash uses the same
// artwork, centred on the app's splash background.
//
// ACCENTS must match ACCENT_OPTIONS in src/app/theme.ts (the app picks an icon
// from its accent). Run: npm run assets (this script only; see README).
//
// Writes:
//   assets/icon-only.png, icon-background.png, icon-foreground.png (teal, default)
//   assets/splash.png, splash-dark.png (sources for `capacitor-assets generate`)
//   android/.../mipmap-*/ic_launcher_<key>[_oled].png and ..._foreground.png
//   android/.../mipmap-anydpi-v26/ic_launcher_<key>[_oled].xml
//   ios/.../Assets.xcassets/AppIcon[-<Colour>][-OLED].appiconset (1024px, opaque)
import sharp from 'sharp';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'assets');
await mkdir(out, { recursive: true });

// Accent key -> hex. Keys are the icon names used everywhere else.
const ACCENTS = [
  ['teal', '#6BB6A3'],
  ['lime', '#D4EE5E'],
  ['violet', '#BB86FC'],
  ['apricot', '#E49C69'],
  ['amber', '#E0B84C'],
  ['sage', '#8BC48A'],
  ['pink', '#E58FB4'],
  ['coral', '#F0785A'],
  ['periwinkle', '#8FA8FF'],
  ['chalk', '#F0EEE8'], // near-white
];
const CREAM = '#F7F6F1';         // the artwork's tile; the Android adaptive background
const STANDARD_BG = '#2A2F33';   // icon tile background, as in the approved artwork
const OLED_BG = '#000000';
const SPLASH_LIGHT = '#F4F6FA';  // matches splash_background in values/ and capacitor.config
const SPLASH_DARK = '#0E1320';   // matches splash_background in values-night/
const SIZE = 1024;

// Option B artwork on a 1024 canvas: the cream tile (200..824) with the squares and pencil.
// Without the tile (`tile: false`) it is the Android foreground: the cream comes
// from the adaptive background, so the pencil's cream parts are drawn darker.
function iconBody({ tile = true } = {}) {
  const L = 583, cx = 539, cy = 493.5, ang = -44.5;
  const cone = tile ? '#D8D4C8' : '#3D5A80', band = tile ? '#F5F2EA' : '#6B8AB0';
  return `
    ${tile ? '<rect x="200" y="200" width="624" height="624" rx="140" fill="#F7F6F1"/>' : ''}
    <rect x="315" y="317" width="293" height="293" rx="38" fill="#8CC4EC"/>
    <rect x="417" y="418" width="293" height="293" rx="38" fill="#6E8FE0" fill-opacity="0.9"/>
    <g transform="translate(${cx} ${cy}) rotate(${ang})">
      <polygon points="${-L / 2 + 70},-38 ${-L / 2 + 70},38 ${-L / 2},0" fill="${cone}"/>
      <polygon points="${-L / 2},0 ${-L / 2 + 22},-9 ${-L / 2 + 22},9" fill="#3D5A80"/>
      <rect x="${-L / 2 + 70}" y="-38" width="${L - 70 - 95}" height="76" fill="#3D5A80"/>
      <rect x="${L / 2 - 95}" y="-38" width="14" height="76" fill="${band}"/>
      <rect x="${L / 2 - 81}" y="-38" width="81" height="76" rx="18" fill="#CC5A4E"/>
    </g>`;
}

function svgDoc({ size = SIZE, bg, body, scale = 1 }) {
  const bgRect = bg ? `<rect width="${SIZE}" height="${SIZE}" fill="${bg}"/>` : '';
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${SIZE} ${SIZE}">${bgRect}` +
      `<g transform="translate(${SIZE / 2} ${SIZE / 2}) scale(${scale}) translate(${-SIZE / 2} ${-SIZE / 2})">${body}</g></svg>`,
  );
}
const png = (doc, size) => sharp(doc, { density: 72 }).resize(size, size).png();
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// Icon key: "lime", or "lime-oled" for the OLED version.
const VARIANTS = (key) => [
  { key, bg: STANDARD_BG, oled: false },
  { key: `${key}-oled`, bg: OLED_BG, oled: true },
];
const ALL_KEYS = ACCENTS.flatMap(([k]) => VARIANTS(k));

// 1. Default (teal, standard) sources for capacitor-assets and the splash.
await png(svgDoc({ bg: STANDARD_BG, body: iconBody() }), SIZE).toFile(join(out, 'icon-only.png'));
await png(svgDoc({ bg: STANDARD_BG, body: '' }), SIZE).toFile(join(out, 'icon-background.png'));
await png(svgDoc({ body: iconBody() }), SIZE).toFile(join(out, 'icon-foreground.png'));
const SPLASH_SCALE = 0.42; // the tile's width as a share of the 2732px splash
await png(svgDoc({ size: 2732, bg: SPLASH_LIGHT, body: iconBody(), scale: SPLASH_SCALE }), 2732).toFile(join(out, 'splash.png'));
await png(svgDoc({ size: 2732, bg: SPLASH_DARK, body: iconBody(), scale: SPLASH_SCALE }), 2732).toFile(join(out, 'splash-dark.png'));

// 2. Native icon files for every key.
const DPI = { mdpi: [48, 108], hdpi: [72, 162], xhdpi: [96, 216], xxhdpi: [144, 324], xxxhdpi: [192, 432] };
const RES = join(root, 'android/app/src/main/res');
const XCASSETS = join(root, 'ios/App/App/Assets.xcassets');
const contentsTemplate = JSON.parse(await readFile(join(XCASSETS, 'AppIcon.appiconset/Contents.json'), 'utf8'));
const adaptiveXml = (name, bgColor) => `<?xml version="1.0" encoding="utf-8"?>
<!-- Adaptive icon. The launcher masks it to a circle, rounded square or squircle, so the
     artwork is inset to the 66% safe zone; otherwise its corners and rings get cut off. -->
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/${bgColor}" />
    <foreground>
        <inset android:drawable="@mipmap/${name}_foreground" android:inset="16.7%" />
    </foreground>
</adaptive-icon>
`;

for (const [accentKey, accent] of ACCENTS) {
  for (const { key, bg, oled } of VARIANTS(accentKey)) {
    const name = `ic_launcher_${key.replace('-', '_')}`;
    const full = svgDoc({ bg, body: iconBody() });
    const fg = svgDoc({ body: iconBody({ tile: false }), scale: 1.2 });

    for (const [dpi, [legacy, adaptive]] of Object.entries(DPI)) {
      const dir = join(RES, `mipmap-${dpi}`);
      await mkdir(dir, { recursive: true });
      await png(full, legacy).toFile(join(dir, `${name}.png`));
      await png(fg, adaptive).toFile(join(dir, `${name}_foreground.png`));
    }
    await writeFile(join(RES, 'mipmap-anydpi-v26', `${name}.xml`), adaptiveXml(name, oled ? 'launcher_background_oled' : 'launcher_background'));

    // iOS: opaque 1024 master per set; the system applies the corner mask.
    const setName = accentKey === 'teal' ? 'AppIcon' : `AppIcon-${cap(accentKey)}`;
    const dirName = `${setName}${oled ? '-OLED' : ''}`;
    const fileName = dirName === 'AppIcon' ? 'AppIcon-512@2x.png' : `${dirName}-1024.png`;
    const setDir = join(XCASSETS, `${dirName}.appiconset`);
    await mkdir(setDir, { recursive: true });
    await png(full, SIZE).flatten({ background: bg }).toFile(join(setDir, fileName));
    const contents = structuredClone(contentsTemplate);
    contents.images[0].filename = fileName;
    await writeFile(join(setDir, 'Contents.json'), JSON.stringify(contents, null, 2));
  }
}

// 3. The default launcher icon (what the app uses before any alias is chosen).
const teal0 = svgDoc({ bg: STANDARD_BG, body: iconBody() });
const teal0fg = svgDoc({ body: iconBody({ tile: false }), scale: 1.2 });
for (const [dpi, [legacy, adaptive]] of Object.entries(DPI)) {
  const dir = join(RES, `mipmap-${dpi}`);
  await png(teal0, legacy).toFile(join(dir, 'ic_launcher.png'));
  await png(teal0, legacy).toFile(join(dir, 'ic_launcher_round.png'));
  await png(teal0fg, adaptive).toFile(join(dir, 'ic_launcher_foreground.png'));
  await png(svgDoc({ bg: CREAM, body: '' }), adaptive).toFile(join(dir, 'ic_launcher_background.png'));
}

await writeFile(join(RES, 'values/launcher_colors.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <!-- Behind the adaptive launcher icons: the same near-black as the icon tile, so the tile edge is invisible. -->
    <color name="launcher_background">${CREAM}</color>
    <!-- OLED icons: the pure black of the OLED theme. -->
    <color name="launcher_background_oled">${CREAM}</color>
</resources>
`);

// 4. Android 12+ splash icon: the same artwork as a vector (no tile, the system
// masks the splash icon to a circle). Shapes are written out as paths, with the
// pencil rotated into place, so the drawable matches iconBody({ tile: false }).
const f = (n) => Number(n.toFixed(1));
const rrPath = (x, y, w, h, r) =>
  `M${f(x + r)},${f(y)}H${f(x + w - r)}A${r},${r} 0 0 1 ${f(x + w)},${f(y + r)}V${f(y + h - r)}A${r},${r} 0 0 1 ${f(x + w - r)},${f(y + h)}` +
  `H${f(x + r)}A${r},${r} 0 0 1 ${f(x)},${f(y + h - r)}V${f(y + r)}A${r},${r} 0 0 1 ${f(x + r)},${f(y)}Z`;
const polyPath = (pts) => 'M' + pts.map(([x, y]) => `${f(x)},${f(y)}`).join('L') + 'Z';
function pencilPaths() {
  const L = 583, cx = 539, cy = 493.5, a = (-44.5 * Math.PI) / 180;
  const rot = ([x, y]) => [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)];
  const rect = (x0, y0, w, h) => [[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]];
  const shape = (pts) => polyPath(pts.map(rot));
  return {
    cone: shape([[-L / 2 + 70, -38], [-L / 2 + 70, 38], [-L / 2, 0]]),
    tip: shape([[-L / 2, 0], [-L / 2 + 22, -9], [-L / 2 + 22, 9]]),
    body: shape(rect(-L / 2 + 70, -38, L - 70 - 95, 76)),
    band: shape(rect(L / 2 - 95, -38, 14, 76)),
    eraser: shape(rect(L / 2 - 81, -38, 81, 76)),
  };
}
function splashVector() {
  const p = pencilPaths();
  const k = 0.7, t = f(512 * (1 - k)); // scale the 1024 artwork into the 72dp circle, centred
  const path = (d, color, alpha) =>
    `        <path android:fillColor="${color}"${alpha ? ` android:fillAlpha="${alpha}"` : ''} android:pathData="${d}" />`;
  return `<?xml version="1.0" encoding="utf-8"?>
<!-- Android 12+ splash icon: the pencil-and-squares artwork (scripts/make-assets.mjs),
     centred in the 108dp icon box (only the middle 72dp circle is shown). -->
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="1024" android:viewportHeight="1024">
    <group android:scaleX="${k}" android:scaleY="${k}" android:translateX="${t}" android:translateY="${t}">
${path(rrPath(315, 317, 293, 293, 38), '#8CC4EC')}
${path(rrPath(417, 418, 293, 293, 38), '#6E8FE0', 0.9)}
${path(p.cone, '#3D5A80')}
${path(p.tip, '#3D5A80')}
${path(p.body, '#3D5A80')}
${path(p.band, '#6B8AB0')}
${path(p.eraser, '#CC5A4E')}
    </group>
</vector>
`;
}
const splashXml = splashVector();
await writeFile(join(RES, 'drawable/splash_mark.xml'), splashXml);
await writeFile(join(RES, 'drawable-night/splash_mark.xml'), splashXml);

console.log(`icons: ${ALL_KEYS.length} (${ACCENTS.length} accents, standard and OLED); splash: light, dark`);
