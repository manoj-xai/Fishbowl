// Gets a real photo of each animal from Wikipedia the first time it is needed, and keeps a copy.
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const PAGES = {
  tropical: 'Coral_reef_fish', seahorse: 'Seahorse', jellyfish: 'Jellyfish', starfish: 'Starfish',
  angelfish: 'Pomacanthidae', puffer: 'Pufferfish', crab: 'Crab', turtle: 'Sea_turtle', shark: 'Shark',
  whale: 'Whale', ray: 'Manta_ray', squid: 'Squid', angler: 'Anglerfish', octopus: 'Octopus'
};
const HEADERS = { 'User-Agent': 'Fishbowl/1.0 (personal desktop app)' };

async function getPhoto(species, cacheDir, fetchImpl = fetch) {
  fs.mkdirSync(cacheDir, { recursive: true });
  const metaFile = path.join(cacheDir, species + '.json');
  try {                                           // already saved
    const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
    const file = path.join(cacheDir, meta.file);
    if (fs.existsSync(file)) return { url: pathToFileURL(file).href, title: meta.title, page: meta.page };
  } catch { /* not saved yet */ }

  const res = await fetchImpl(`https://en.wikipedia.org/api/rest_v1/page/summary/${PAGES[species]}`, { headers: HEADERS });
  if (!res.ok) throw new Error('summary ' + res.status);
  const info = await res.json();
  const original = info.originalimage, thumb = info.thumbnail;
  if (!original && !thumb) throw new Error('no photo');
  const width = Math.min(900, original ? original.width : 900);
  const tries = [];
  if (thumb) tries.push(thumb.source.replace(/\/\d+px-/, `/${width}px-`));
  if (original) tries.push(original.source);
  if (thumb) tries.push(thumb.source);
  for (const src of tries) {
    try {
      const img = await fetchImpl(src, { headers: HEADERS });
      if (!img.ok) continue;
      const ext = path.extname(new URL(src).pathname).toLowerCase().replace('.svg', '.png') || '.jpg';
      const name = species + (ext.length <= 5 ? ext : '.jpg');
      fs.writeFileSync(path.join(cacheDir, name), Buffer.from(await img.arrayBuffer()));
      const meta = { file: name, title: info.title, page: info.content_urls?.desktop?.page || '' };
      fs.writeFileSync(metaFile, JSON.stringify(meta));
      return { url: pathToFileURL(path.join(cacheDir, name)).href, title: meta.title, page: meta.page };
    } catch { /* try the next address */ }
  }
  throw new Error('could not download');
}

module.exports = { getPhoto };