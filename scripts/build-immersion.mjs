import { build } from 'esbuild';
import { mkdir, copyFile, stat } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { readFile } from 'node:fs/promises';
await mkdir('Web/vendor',{recursive:true});
await build({entryPoints:['client/immersion.mjs'],outfile:'Web/vendor/immersion.bundle.mjs',bundle:true,format:'esm',minify:true,target:['es2020'],legalComments:'eof'});
await copyFile('node_modules/three/LICENSE','Web/vendor/three-LICENSE.txt');
const asset=await readFile('Web/vendor/immersion.bundle.mjs');
console.log('Optional immersion bundle:',asset.length,'bytes; gzip:',gzipSync(asset).length,'bytes');
