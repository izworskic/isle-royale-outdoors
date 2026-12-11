// Build into a disposable output tree. Keep the release pin and preview source
// intact when Vercel invokes its build command more than once.
import {cp,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
const output=path.resolve('dist');
await rm(output,{recursive:true,force:true});
await cp(path.resolve('public'),output,{recursive:true});
execFileSync(process.execPath,['scripts/inject-ga4.mjs',output],{stdio:'inherit'});
