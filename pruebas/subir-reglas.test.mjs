// Prueba firebase/subir-reglas.mjs contra un Firebase simulado: nunca toca la base real.
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const guion = fileURLToPath(new URL('../firebase/subir-reglas.mjs', import.meta.url));
const texto = readFileSync(new URL('../firebase/reglas-firestore.txt', import.meta.url), 'utf8');
const P = 'projects/viaticos-sistronic-4507d', R = P + '/releases/cloud.firestore';
let mal = 0;
const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ') + t); if (!c) mal++; };

async function correr(vivas, { modo = 'subir', falla = '' } = {}) {
  const sets = { [P + '/rulesets/viejo']: vivas }; let actual = P + '/rulesets/viejo'; const escritos = [];
  const srv = http.createServer(async (q, s) => {
    let b = ''; for await (const x of q) b += x;
    const ruta = q.url.slice(4), d = b ? JSON.parse(b) : null;
    const dar = (c, o) => { s.writeHead(c, { 'Content-Type': 'application/json' }); s.end(JSON.stringify(o)); };
    if (q.headers.authorization !== 'Bearer pase') return dar(401, { error: { message: 'sin permiso' } });
    if (q.method !== 'GET') escritos.push(q.method);
    if (q.method === falla) return dar(400, { error: { message: 'reglas con error' } });
    if (q.method === 'GET' && ruta === R) return dar(200, { name: R, rulesetName: actual });
    if (q.method === 'GET' && sets[ruta] !== undefined) return dar(200, { name: ruta, source: { files: [{ content: sets[ruta] }] } });
    if (q.method === 'POST' && ruta === P + '/rulesets') { const n = P + '/rulesets/nuevo'; sets[n] = d.source.files[0].content; return dar(200, { name: n }); }
    if (q.method === 'PATCH' && ruta === R) { if (falla !== 'silencio') actual = d.release.rulesetName; return dar(200, d.release); }
    dar(404, { error: { message: 'no existe' } });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const env = { ...process.env, TOKEN: 'pase', MODO: modo, RULES_API: 'http://127.0.0.1:' + srv.address().port };
  delete env.GITHUB_STEP_SUMMARY;
  let sal = ''; const h = spawn(process.execPath, [guion], { env });
  h.stdout.on('data', x => sal += x); h.stderr.on('data', x => sal += x);
  const codigo = await new Promise(r => h.on('close', r)); srv.close();
  return { codigo, sal, escritos: escritos.join(), viva: sets[actual] };
}
let r = await correr(texto.replace(/\n/g, '\r\n') + '\r\n');
ok(r.codigo === 0 && !r.escritos, 'iguales (aunque cambien los finales de línea): no sube nada');
r = await correr('reglas viejas');
ok(r.codigo === 0 && r.escritos === 'POST,PATCH' && r.viva === texto, 'distintas: las sube y comprueba');
r = await correr('reglas viejas', { modo: 'comparar' });
ok(r.codigo === 0 && !r.escritos && /DISTINTAS/.test(r.sal), 'comparar: avisa y no cambia nada');
r = await correr('reglas viejas', { falla: 'POST' });
ok(r.codigo === 1 && r.viva === 'reglas viejas', 'Firebase las rechaza: falla y quedan las anteriores');
r = await correr('reglas viejas', { falla: 'silencio' });
ok(r.codigo === 1, 'si Firebase no muestra las nuevas, falla');
console.log(mal ? `${mal} mal` : 'Todo bien'); process.exit(mal ? 1 : 0);
