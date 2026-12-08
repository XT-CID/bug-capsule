import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {generateKeyPairSync} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const cli=fileURLToPath(new URL('./generate-license-codes.mjs',import.meta.url));
test('CLI generates a batch and verifies codes; tampering is rejected',()=>{const dir=mkdtempSync(join(tmpdir(),'bc-license-cli-'));try{const kp=generateKeyPairSync('ed25519');const priv=join(dir,'key.pem'),pub=join(dir,'pub.pem'),out=join(dir,'codes.txt');(awaitWrite(kp,priv,pub));const gen=spawnSync(process.execPath,[cli,'--private-key',priv,'--count','3','--prefix','BC-PRO','--plan','early-bird','--out',out,'--batch','test'],{encoding:'utf8'});assert.equal(gen.status,0,gen.stderr);const codes=readFileSync(out,'utf8').trim().split('\n');assert.equal(codes.length,3);const ok=spawnSync(process.execPath,[cli,'--verify',codes[0],'--public-key',pub],{encoding:'utf8'});assert.equal(ok.status,0,ok.stderr);assert.match(ok.stdout,/"plan": "early-bird"/);const parts=codes[0].split('.');const sig=parts[1][0]==='A'?'B':'A';const forged=`${parts[0]}.${sig}${parts[1].slice(1)}`;const bad=spawnSync(process.execPath,[cli,'--verify',forged,'--public-key',pub],{encoding:'utf8'});assert.notEqual(bad.status,0);}finally{rmSync(dir,{recursive:true,force:true})}});
function awaitWrite(kp,priv,pub){writeFileSync(priv,kp.privateKey.export({type:'pkcs8',format:'pem'}));writeFileSync(pub,kp.publicKey.export({type:'spki',format:'pem'}));}
