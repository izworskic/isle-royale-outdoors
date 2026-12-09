import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import path from 'node:path';

test('interior planner browser module parses before browser acceptance',()=>{
 const file=path.resolve('public/isle-royale-map/expedition-preview/planner.mjs');
 const result=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});
 assert.equal(result.status,0,result.stderr||result.stdout||'planner module syntax check failed');
});
