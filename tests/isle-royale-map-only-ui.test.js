import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const path='public/isle-royale-map/expedition-preview/';
const [html,js,css,markers]=await Promise.all([
 readFile(path+'planner.html','utf8'),
 readFile(path+'planner.mjs','utf8'),
 readFile(path+'workspace-design.css','utf8'),
 readFile(path+'planning-symbols.mjs','utf8')
]);

test('map-only is the default and the original map markup is not replaced',()=>{
 assert.match(html,/<body data-concept="atlas" data-layout="map-first">/);
 for(const id of ['map','route-hint','imagery-evidence','basemap-state','controls-toggle','tap-route-bar','tap-route-title','tap-route-note','tap-route-next','tap-route-finish','tap-route-undo']){
  assert.equal((html.match(new RegExp('id="'+id+'"','g'))??[]).length,1,'exactly one '+id);
 }
 assert.ok(html.indexOf('id="map"')<html.indexOf('id="tap-route-bar"'));
 assert.ok(html.indexOf('id="tap-route-bar"')<html.indexOf('<aside class="sidebar"'));
 assert.match(js,/layoutQuery\.get\('controls'\)==='full'/);
 assert.match(js,/renderTapRoute\(rows\)/);
});

test('map-first hides the toolbars, not the markers or canvas',()=>{
 const scope=css.slice(css.indexOf('/* Map-only mode changes'));
 assert.match(scope,/body\[data-layout="map-first"\] \.sidebar/);
 assert.match(scope,/body\[data-layout="map-first"\] \.route-toolbar/);
 assert.doesNotMatch(scope,/body\[data-layout="map-first"\]\s+#map\s*\{/,'Keep default Leaflet viewport dimensions');
 assert.doesNotMatch(scope,/\.planning-place\s*\{|\.planning-carry\s*\{|\.leaflet-marker-icon\s*\{/,'Do not modify the map symbols');
 assert.match(markers,/iconSize:\[28,28\]/);
 assert.match(markers,/iconSize:\[27,24\]/);
});

test('tapping an existing campground commits only through the old editor',()=>{
 assert.match(js,/document\.body\.dataset\.layout==='map-first'&&point\.kind==='campground'/);
 assert.match(js,/routeMode=true;editMap=false;chooseCamp\(point\);return;/);
 assert.match(js,/if\(!last\(\)\)go\(point\);/);
 assert.match(js,/if\(last\(\)\)selectPortageEnd\(port,point,other\);/);
 assert.match(js,/if\(mapFirstRouteError\?\.revision===trip\.revision&&!pending\)note\.textContent=mapFirstRouteError\.message/);
 assert.match(js,/physicalWaterId\(last\(\)\)!==physicalWaterId\(point\)/);
 assert.match(js,/main\.onclick=\(\)=>\$\('end'\)\.click\(\)/);
 assert.match(js,/main\.onclick=\(\)=>\$\('next'\)\.click\(\)/);
 assert.match(js,/undo\.disabled=\$\('undo'\)\.disabled/);
});
