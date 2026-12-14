import {copyFile, mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';

// Ship only the sketch workspace. The notebook and independently reviewed
// interior release use their own path, data, storage keys and activation gate.
export async function buildPaddlePlanner(root) {
  const map = path.join(root, 'isle-royale-map');
  const source = path.join(map, 'expedition-preview');
  const dest = path.join(map, 'planner');
  await mkdir(path.join(dest, 'engine'), {recursive:true});
  for (const name of [
    'workspace-design.css', 'journey-flow.mjs', 'journey-ui.mjs', 'camp-goal.mjs', 'planning-symbols.mjs', 'access-symbols.mjs',
    'atlas-landmarks.mjs', 'campground-details.mjs', 'camp-stops.mjs', 'atlas-reference.json',
    'cartography.mjs', 'portage-traces.mjs', 'coastal-preview.mjs', 'coastal-preview-network.json',
    'coastal-preview-plan.json'
  ]) await copyFile(path.join(source, name), path.join(dest, name));

  // The public domain proxies this subtree, but not the owner's /assets/*.mjs.
  for (const module of [
    'access-rules', 'expedition-brief', 'expedition-decisions', 'expedition-engine',
    'expedition-worker', 'field-notebook', 'paddle-network', 'pickup-check',
    'shore-routing', 'sketch-edit', 'trip-editor', 'trip-persistence',
    'water-mesh', 'water-source'
  ]) {
    const name = 'isle-royale-' + module + '.mjs';
    await copyFile(path.join(root, 'assets', name), path.join(dest, 'engine', name));
  }
  const js = await readFile(path.join(source, 'planner.mjs'), 'utf8');
  await writeFile(path.join(dest, 'planner.mjs'), js.replaceAll('../../assets/', './engine/'));

  const index = path.join(map, 'index.html');
  const guide = await readFile(index, 'utf8');
  await writeFile(path.join(map, 'guide.html'), guide);
  const canonical = 'https://chrisizworski.com/isle-royale-map/';
  const title = 'Isle Royale Paddling Planner | Canoe & Kayak Map';
  const description = 'Sketch an Isle Royale canoe or kayak trip. Compare daily miles, portages and travel times, explore 36 campgrounds and save a plan. Landings are unverified.';
  const metadata = `<title>${title}</title>
<link rel="canonical" href="${canonical}">
<meta name="description" content="${description}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${canonical}">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary">
<script type="application/ld+json">${JSON.stringify({
    '@context':'https://schema.org', '@type':'WebApplication', '@id':canonical+'#app',
    name:title, url:canonical, description, applicationCategory:'TravelApplication',
    operatingSystem:'Any', isAccessibleForFree:true,
    author:{'@type':'Person','@id':'https://chrisizworski.com/#person',name:'Chris Izworski',url:'https://chrisizworski.com/'}
  })}</script>`;

  // Keep official forecast links. The interactive weather API is preview-only.
  const html = (await readFile(path.join(source, 'planner.html'), 'utf8'))
    .replace(/<meta name="robots"[^>]*><title>[^<]*<\/title>/, metadata)
    .replace('href="./workspace-design.css"', 'href="/isle-royale-map/planner/workspace-design.css"')
    .replace('src="./planner.mjs"', 'src="/isle-royale-map/planner/planner.mjs"')
    .replace('href="../">Explore the island', 'href="/isle-royale-map/guide.html">Map guide')
    .replace('<body ', '<body data-paddle-planner ')
    .replace('Isle Royale National Park · Lake Superior', 'Isle Royale · Planning only · Landings unverified')
    .replace('id="network-panel" open', 'id="network-panel" hidden')
    .replace('This development preview is not publicly released.', 'Do not navigate with this sketch. Approach gaps are omitted.')
    .replace('<label>Forecast area', '<div hidden><label>Forecast area')
    .replace('id="weather-result" aria-live="polite"></div>', 'id="weather-result" aria-live="polite"></div></div>');
  if (!html.includes(metadata) || !html.includes('data-paddle-planner') || !html.includes('id="network-panel" hidden') ||
      !html.includes('Landings unverified') || !html.includes('Do not navigate')) {
    throw Error('Public planner mode or planning disclosures missing');
  }
  await writeFile(index, html);
}
