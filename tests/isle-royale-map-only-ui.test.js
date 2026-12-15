import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const path='public/isle-royale-map/expedition-preview/';
const [html,js,css,markers,landmarks]=await Promise.all([
 readFile(path+'planner.html','utf8'),
 readFile(path+'planner.mjs','utf8'),
 readFile(path+'workspace-design.css','utf8'),
 readFile(path+'planning-symbols.mjs','utf8'),
 readFile(path+'atlas-landmarks.mjs','utf8')
]);

test('trip details are the default; the original map remains available to expand',()=>{
 assert.match(html,/<body data-concept="atlas" data-layout="full">/);
  assert.match(html,/id="controls-toggle" aria-expanded="true" aria-controls="workspace">Expand full map/);
  assert.match(js,/layoutQuery\.get\(\x27controls\x27\)===\x27map\x27\?\x27map-first\x27:\x27full\x27/);
  assert.match(js,/button\.textContent=full\?\x27Expand full map\x27:\x27Back to trip details\x27/);
 for(const id of ['map','route-hint','basemap-state','controls-toggle','tap-route-bar','tap-route-title','tap-route-note','tap-route-next','tap-route-finish','tap-route-undo']){
  assert.equal((html.match(new RegExp('id="'+id+'"','g'))??[]).length,1,'exactly one '+id);
 }
 assert.doesNotMatch(html,/id="imagery-evidence"|73\.03073% opaque|Aerial imagery partial/,'historical audit must not appear in the map UI');
 assert.doesNotMatch(js,/imagery-evidence/,'map geometry must not depend on removed notice');
 assert.ok(html.indexOf('id="map"')<html.indexOf('id="tap-route-bar"'));
 assert.ok(html.indexOf('id="tap-route-bar"')<html.indexOf('<aside class="sidebar"'));
 assert.match(js,/layoutQuery\.get\('controls'\)==='map'/);
 assert.match(js,/renderTapRoute\(rows\)/);
});

test('map fills the viewport and all map locations remain anchored to their real coordinates',()=>{
 assert.match(css,/body\[data-concept=atlas\]\[data-layout="map-first"\] \.work\{/);
 assert.match(css,/height:calc\(100dvh - 118px\)/);
 assert.match(css,/width:100%;height:calc\(100dvh - 118px\)/);
 assert.match(css,/body\[data-layout="map-first"\] \.sidebar,/);
 assert.match(css,/body\[data-layout="map-first"\] \.route-toolbar,/);
 assert.match(markers,/iconSize:\[28,28\]/);
 assert.match(markers,/iconSize:\[27,24\]/);
 assert.match(markers,/m\.setLatLng\(p\.point\)/);
  assert.match(markers,/network\.sketch&&\(p\.kind==='campground'\|\|p\.id\.startsWith\('camp-'\)\)/,'one NPS campground marker must own the route and info choice');
 assert.match(landmarks,/e\.marker\.setLatLng\(e\.point\)/);
  assert.match(landmarks,/campGroups=L\.layerGroup\(\)\.addTo\(map\)/);
  assert.match(landmarks,/dataset\.campgroundChoiceId=String\(e\.id\)/);
  assert.match(landmarks,/marker=L\.marker\(anchor,/);
  assert.match(css,/body\[data-concept=atlas\]\[data-layout="full"\] \.work\{/);
  assert.match(css,/grid-template-areas:"side" "map"/);
 assert.doesNotMatch(markers,/planning-portage-leader|planning-place-leader/);
 assert.doesNotMatch(landmarks,/campground-reference-leader/);
 assert.doesNotMatch(markers,/containerPointToLatLng\(L\.point\(target/,'Do not move icons to free screen cells');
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

test('overview replaces dense portage stickers with source-anchored zoom controls',()=>{
 assert.match(markers,/overviewGroup=L\.layerGroup\(\)\.addTo\(group\)/);
 assert.match(markers,/const sparseOverview=document\.body\.dataset\.layout==='map-first'&&zoom<=11/);
 assert.match(markers,/m\.setLatLng\(p\.point\)/);
 assert.match(markers,/pin\.on\('click',\(\)=>\{/);
 assert.match(markers,/map\.setView\(representative\.p\.point/);
 assert.match(landmarks,/const sparseOverview=zoom<=11/);
  assert.match(landmarks,/visibleCamps=entries\.filter\(e=>e\.kind==='camp'&&\(!sparseOverview\|\|overview\.has\(e\.name\)\)\)/);
  assert.match(landmarks,/if\(match&&match\.dist<\(zoom<=11\?82:52\)\)/);
  assert.match(landmarks,/campPane\.style\.zIndex=zoom>=13\?640:575/);
  assert.match(landmarks,/maxHeight:Math\.max\(185,Math\.min\(350,map\.getSize\(\)\.y-135\)\)/);
  assert.match(landmarks,/dataset\.campgroundCluster/);
  assert.match(landmarks,/onCamp\(camps\.get\(campgroundKey\(e\.name\)\),e\.marker\)/);
 assert.match(css,/\.planning-portage-cluster\{/);
 assert.doesNotMatch(markers,/planning-portage-leader|planning-place-leader/);
 assert.doesNotMatch(landmarks,/campground-reference-leader/);
});
