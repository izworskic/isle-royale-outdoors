const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');

test('canonical map opens the paddling planner with all worker imports under the public rewrite', async t => {
  const {buildPaddlePlanner} = await import('../scripts/build-paddle-planner.mjs');
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'isro-planner-'));
  t.after(() => fs.rm(root, {recursive:true, force:true}));
  await fs.cp(path.resolve(__dirname, '../public'), root, {recursive:true});
  const map = path.join(root, 'isle-royale-map');
  const planner = path.join(map, 'planner');
  // Packaging fixture only. The build separately downloads and hashes both files.
  for (const name of ['network', 'plan']) {
    await fs.writeFile(path.join(map, 'expedition-preview', 'coastal-preview-' + name + '.json'), '{}');
  }
  await buildPaddlePlanner(root);
  const html = await fs.readFile(path.join(map, 'index.html'), 'utf8');
  assert.match(html, /<body data-paddle-planner /);
  assert.match(html, /Landings unverified/);
  assert.match(html, /Do not navigate/);
  assert.match(html, /id="network-panel" hidden/);
  assert.match(html, /href="\/isle-royale-map\/guide.html"/);
  assert.match(html, /src="\/isle-royale-map\/planner\/planner.mjs"/);
  assert.doesNotMatch(html, /noindex|expedition-preview/);
  const guide = await fs.readFile(path.join(map, 'guide.html'), 'utf8');
  assert.match(guide, /id="isle-map"/);
  assert.match(guide, /href="\/isle-royale-map\/">Open paddling planner/);
  for (const file of await fs.readdir(planner, {recursive:true})) {
    assert.doesNotMatch(file, /owner-review|rehearsal|interior-release|receipt/);
    if (!file.endsWith('.mjs')) continue;
    const full = path.join(planner, file);
    const js = await fs.readFile(full, 'utf8');
    for (const [,source] of js.matchAll(/(?:from |new Worker\(new URL\()['"]([^'"]+\.mjs)['"]/g)) {
      const resolved = path.resolve(path.dirname(full), source);
      assert.ok(resolved.startsWith(planner + path.sep), source);
      await fs.access(resolved);
    }
  }
});
