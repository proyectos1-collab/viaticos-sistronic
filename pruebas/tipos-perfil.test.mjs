// 1.85: el perfil decide qué tipos de viaje (proyectos, servicios diarios, visitas comerciales) puede registrar cada persona.
// Correr: node tipos-perfil.test.mjs (no necesita Firebase ni Google). Con OUT=carpeta guarda las imágenes.
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || ''; if (OUT) fs.mkdirSync(OUT, { recursive: true });
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html; charset=utf-8' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8831);
const b = await chromium.launch(), errs = [];
const abrir = async (correo, defs) => {
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, serviceWorkers: 'block', deviceScaleFactor: OUT ? 2 : 1 });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.addInitScript(e => { localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, correo);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8831/'); await p.waitForFunction(() => typeof S !== 'undefined' && S && typeof hojaNuevoViaje === 'function', null, { timeout: 30000 });
  await p.evaluate(d => { ponerCentral({ ...central(), perfiles: { 'carlos@sistronic.com.co': 'com' }, perfilesDef: d, actualizado: '2030-01-01T00:00:00.000Z' }); S.perfil = Object.assign(S.perfil || {}, { trabajador: 'Persona Prueba', cedula: '1' }); render(); }, defs);
  return p;
};
const foto = async (p, n) => { if (!OUT) return; await p.waitForTimeout(2500); await p.evaluate(() => { const x = document.querySelector('#toast'); if (x) x.hidden = true; }); await p.screenshot({ path: path.join(OUT, n) }); };
const tipos = p => p.evaluate(() => { document.querySelector('#sheet').innerHTML = ''; hojaNuevoViaje(); return [...document.querySelectorAll('[data-act="new-trip-tipo"]')].map(x => x.dataset.v).join(); });
const poner = (p, x) => p.evaluate(d => { ponerCentral({ ...central(), perfilesDef: { com: d } }); render(); }, x);
const COM = { nombre: 'Comercial', desc: 'Visitas a clientes', p: { via: true, sol: true }, pr: 1 };

console.log('Persona con el perfil Comercial');
const p = await abrir('carlos@sistronic.com.co', { com: COM });
const F = await p.evaluate(() => { const n = x => ({ nombre: x, desc: '', p: { via: true }, pr: 1 }), d = central().perfilesDef; ponerCentral({ ...central(), perfilesDef: { com: d.com, p_lc: n('Líder comercial'), p_ge: n('Gerencia'), p_ot: n('Auditoría') } });
  const D = defsPerfiles(), q = id => PERM_TIPOS.filter(k => D[id].p[k]).join(); return Object.fromEntries(['ing', 'lider', 'com', 'p_lc', 'p_ge', 'p_ot', 'admin', 'adm'].map(id => [id, q(id)])); });
t('de fábrica, Ingeniería y su líder tienen proyectos y servicios diarios', F.ing === 'tpy,tsv' && F.lider === 'tpy,tsv', JSON.stringify(F));
t('de fábrica, Gerencia, Comercial y Líder comercial tienen visitas comerciales', [F.com, F.p_lc, F.p_ge].every(x => x === 'tvc'), JSON.stringify(F));
t('otro perfil que legaliza y el administrador tienen los tres; el que no legaliza, ninguno', F.p_ot === 'tpy,tsv,tvc' && F.admin === 'tpy,tsv,tvc' && F.adm === '', JSON.stringify(F));
await poner(p, { ...COM, pr: 2, p: { via: true, sol: true, tsv: true, tvc: true } });
t('con dos marcados, Nuevo viaje solo muestra esos', await tipos(p) === 'servicios,visita', await tipos(p)); await foto(p, '2-nuevo-viaje.png');
t('no se puede abrir el formulario del que no tiene', await p.evaluate(() => { document.querySelector('#sheet').innerHTML = ''; abrirFormViaje('proyecto'); return !document.querySelector('#nv-form'); }));
await poner(p, { ...COM, pr: 2, p: { via: true, sol: true, tvc: true } });
t('con uno solo entra directo al formulario', await tipos(p) === '' && await p.locator('#nv-form').count() === 1 && await p.evaluate(() => NV.tipo) === 'visita');
await p.evaluate(() => { const v = nuevoViaje({ cot: '1', cliente: 'Cliente de antes' }); if (!S.viajes.includes(v)) S.viajes.push(v); S.activo = v.id; document.querySelector('#sheet').innerHTML = ''; abrirFormViaje(null, v); });
t('un proyecto que ya tenía se puede seguir editando', await p.locator('#nv-form').count() === 1);
await poner(p, { ...COM, pr: 2, p: { via: true, sol: true } });
t('sin ninguno no sale el botón Nuevo viaje', await p.evaluate(() => { S.viajes = []; document.querySelector('#sheet').innerHTML = ''; tab = 'inicio'; render(); abrirMenu(); return !document.querySelector('#main [data-act="new-trip"]') && !document.querySelector('#drawer [data-act="new-trip"]'); }));

console.log('Administrador, en Perfiles');
const a = await abrir('proyectos1@sistronic.com.co', { com: COM });
t('el administrador principal tiene los tres', await tipos(a) === 'proyecto,servicios,visita');
await a.evaluate(() => { document.querySelector('#sheet').innerHTML = ''; window.guardado = null; guardarCentral = async x => { window.guardado = x; ponerCentral({ ...central(), ...x, actualizado: '2031-01-01T00:00:00.000Z' }); }; guardarAprobadores = async () => {}; fbSubirAcceso = async () => {}; modoAdmin = false; tab = 'admin'; cfgAbierta = true; admVista = 'usuarios'; USR.tab = 'perfiles'; render(); });
const abre = async id => { await a.click(`[data-act="perf-editar"][data-id="${id}"]`); await a.waitForSelector('[data-perm="tpy"]'); }, guarda = async () => { await a.click('[data-act="perf-guardar"]'); await a.waitForFunction(() => !PERFED, null, { timeout: 10000 }); };
await abre('com');
t('el perfil Comercial trae marcadas solo las visitas', !(await a.isChecked('[data-perm="tpy"]')) && !(await a.isChecked('[data-perm="tsv"]')) && await a.isChecked('[data-perm="tvc"]'));
await a.check('[data-perm="tsv"]'); await a.locator('[data-perm="via"]').scrollIntoViewIfNeeded(); await guarda();
t('se guarda lo que cambió el administrador', await a.evaluate(() => { const c = central().perfilesDef.com; return c.pr === 2 && !c.p.tpy && c.p.tsv && c.p.tvc && c.p.sol; }), await a.evaluate(() => JSON.stringify(central().perfilesDef)));
t('al volver a abrirlo sigue igual', await (async () => { await abre('com'); return !(await a.isChecked('[data-perm="tpy"]')) && await a.isChecked('[data-perm="tsv"]'); })());
await a.click('[data-act="perf-cancelar"]'); await abre('ing'); await a.locator('[data-perm="via"]').scrollIntoViewIfNeeded(); await foto(a, '1-perfil.png'); await a.click('[data-act="perf-cancelar"]'); await abre('adm');
t('un perfil que no legaliza no los tiene', !(await a.isChecked('[data-perm="tvc"]')) && await a.isDisabled('[data-perm="tvc"]'));
await a.check('[data-perm="via"]'); t('al darle viajes propios quedan marcados los tres', await a.isChecked('[data-perm="tpy"]') && await a.isChecked('[data-perm="tvc"]'));
t('sin errores en la página', !errs.length, errs.join(' | '));

console.log(`\n${ok} bien, ${mal} mal`);
await b.close(); srv.close(); process.exit(mal ? 1 : 0);
