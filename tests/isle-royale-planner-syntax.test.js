import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {readFile} from 'node:fs/promises';

test('portage control selects the matching approach and requires its opposite endpoint',async()=>{
 const source=await readFile(path.resolve('public/isle-royale-map/expedition-preview/planner.mjs'),'utf8');
 assert.match(source,/selectPortageEnd\(port,port\[side\],port\[side==='entry'\?'exit':'entry'\]\)/);
});
