// Un solo estilo (mejora 8): en el celular todo lo que se toca mide 44 px o más, ningún texto con poco contraste (claro y oscuro),
// nada se sale de la pantalla y cada estado tiene siempre el mismo color.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let ok = 0, mal = 0; const t = (n, c, d = '') => { if (c) { ok++; console.log('  ✔', n); } else { mal++; console.log('  ✖', n, d); } };
const ADM='proyectos1@sistronic.com.co',ANA='administracion@sistronic.com.co',JU='juan@sistronic.com.co',LU='lucia@sistronic.com.co';
const iso=n=>new Date(Date.now()-n*864e5).toISOString().slice(0,10);
const hoy=iso(0);
const G=(id,n,concepto,sub,valor,prov,m={})=>({id,fecha:iso(n),concepto,sub,valor,desc:sub,proveedor:prov,factura:'FE-'+id.toUpperCase()+'21',soporte:'Sí',pagadoPor:'Empleado',...m});
const V=(id,m={})=>({id,cliente:'Lafrancol',cot:'817-2',os:'3201',servicio:'Tableros',ciudad:'Yumbo',inicio:iso(9),fin:iso(0),trabajador:'Juan Prueba',cedula:'16234567',anticipos:[],anticipo:0,cortes:[],gastos:[],...m});
const VS=[
 V('vJ',{anticipos:[{id:'a1',fecha:iso(9),valor:1200000,destino:'empleado',nota:''}],anticipo:1200000,gastos:[G('g1',1,'Alimentación','Almuerzo',42000,'Restaurante La Brasa'),G('g2',1,'Transporte','Taxi',28000,'Taxi Yumbo',{factura:'',soporte:'No'}),G('g3',2,'Hospedaje','Hotel',210000,'Hotel Torre de Cali'),G('g4',3,'Transporte','Peajes',36400,'Peaje CIAT'),G('g5',4,'Alimentación','Cena',38500,'Crepes & Waffles',{pagadoPor:'Sistronic'}),G('g6',5,'Transporte','Gasolina',95000,'Terpel')]}),
 V('vE',{cliente:'Abbott',cot:'2231',os:'3300',revision:{estado:'enviado',fecha:iso(6)+'T00:00:00.000Z'},gastos:[G('h1',12,'Alimentación','Almuerzo',35000,'El Rancho')]}),
 V('vF',{cliente:'Amcor',cot:'901-1',os:'3188',anticipos:[{id:'a2',fecha:iso(20),valor:300000,destino:'tarjeta',nota:''}],anticipo:300000,gastos:[G('k1',15,'Alimentación','Desayuno',18000,'Panadería')]})];
const leg=(e,nombre,vid,estado,total,ant,m={},cli='Lafrancol')=>({email:e,nombre,driveId:'drv-'+vid,fichaId:vid+':viaje',viajeId:vid,corteId:'',clase:'unica',estado,enviado:iso(3)+'T10:00:00.000Z',enviadoMs:Date.now()-3*864e5,envios:1,nota:'',firmado:'',ruta:'adm',...m,d:JSON.stringify({app:'viaticos-sistronic',viajeId:vid,corteId:'',clase:'unica',tipoLeg:'Legalización de viáticos',trabajador:nombre,cedula:'16234567',email:e,cliente:cli,cot:'2231',os:'3300',ciudad:'Yumbo',inicio:iso(12),fin:iso(6),nGastos:2,total,anticipo:ant,saldo:ant-total,anticipos:[{fecha:iso(12),valor:ant,destino:'empleado',nota:''}],archivos:[{id:'x'+vid,nombre:'Legalizacion.xlsx'},{id:'p'+vid,nombre:'Facturas.pdf',pdf:true}],lineas:[{d:'Alimentación',n:3,t:Math.round(total*.4),f:'3 facturas'},{d:'Transporte',n:2,t:total-Math.round(total*.4),f:'2 facturas'}]})});
const rec=(k,d,viaje)=>({k,t:k[0],mod:Date.now(),viaje,corte:'',j:JSON.stringify({mod:Date.now(),d,f:{}})});
const vr=(id,t,total,gas,est)=>({id,titulo:t,cliente:t.split(' ')[0],cot:'2231',inicio:iso(20),fin:iso(0),centro:'',anticipos:[{fecha:iso(20),valor:total,destino:'empleado'}],empleado:total,tarjeta:0,total,gastado:gas,legalizado:0,pendiente:total,desde:iso(20),dias:20,enRevision:false,estado:est});
async function sembrar(){
 const env=await initializeTestEnvironment({projectId:'viaticos-sistronic-4507d',firestore:{rules:fs.readFileSync(RAIZ+'/firebase/reglas-firestore.txt','utf8'),host:'127.0.0.1',port:8085}});
 await env.clearFirestore();
 await env.withSecurityRulesDisabled(async c=>{const d=c.firestore();
  await setDoc(doc(d,'config/empresa'),{admin:ADM,actualizado:'2030-01-01T00:00:00.000Z',aprobadores:[ANA,ADM],perfiles:{[JU]:'ing',[LU]:'ing',[ANA]:'adm'},revLegDe:{adm:ANA,ing:ANA},revLegTodos:{adm:[ANA],ing:[ANA,ADM],com:[ANA]}});
  await setDoc(doc(d,'config/acceso'),{aprobadores:[ANA,ADM],lectores:[ANA,ADM],pagadores:[ANA,ADM],contadores:[ANA],soportes:[ANA],admins:[],bloqueados:[],externos:[]});
  await setDoc(doc(d,'usuarios',JU),{email:JU,nombre:'Juan Prueba',viajes:[vr('vJ','Lafrancol · COT 817-2',1200000,449900,'sin enviar')]});
  await setDoc(doc(d,'usuarios',LU),{email:LU,nombre:'Lucía Ejemplo',viajes:[vr('vL','Abbott · COT 2231',600000,150000,'sin enviar')]});
  await setDoc(doc(d,'usuarios',ANA),{email:ANA,nombre:'Ana Prueba',viajes:[]});
  await setDoc(doc(d,'usuarios',ADM),{email:ADM,nombre:'Administrador Prueba',viajes:[]});
  await setDoc(doc(d,'legalizaciones',JU+'__vE'),leg(JU,'Juan Prueba','vE','pendiente',435000,400000,{},'Abbott'));
  await setDoc(doc(d,'legalizaciones',LU+'__vM'),leg(LU,'Lucía Ejemplo','vM','pendiente',212500,300000,{},'Amcor'));
  await setDoc(doc(d,'legalizaciones',LU+'__vN'),leg(LU,'Lucía Ejemplo','vN','aprobado',718002,400000,{num:5,cons:'LG-0005',decididoPor:ANA,decididoEn:iso(1)+'T12:00:00.000Z'},'Bime'));
  await setDoc(doc(d,'legalizaciones',JU+'__vO'),leg(JU,'Juan Prueba','vO','aprobado',163000,100000,{num:4,cons:'LG-0004',decididoPor:ANA,decididoEn:iso(2)+'T12:00:00.000Z'},'Imec'));
  for(const {gastos,...v} of VS){await setDoc(doc(d,'datos',JU,'recs',encodeURIComponent('v:'+v.id)),rec('v:'+v.id,v,v.id));for(const g of gastos)await setDoc(doc(d,'datos',JU,'recs',encodeURIComponent('g:'+g.id)),rec('g:'+g.id,{...g,_viaje:v.id},v.id));}
 });
 return env;
}

const env=await sembrar();
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8787);
const b = await chromium.launch(), errs = [];
async function abrir(correo, nombre) {
  const ctx = await b.newContext({ viewport: { width: 400, height: 860 }, serviceWorkers: 'block', hasTouch: true }); await ctx.route(/^https:\/\//, r => r.abort());
  await ctx.addInitScript(([e, n]) => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); localStorage.setItem('g:perfil', JSON.stringify({ nombre: n, email: e })); }, [correo, nombre]);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(correo + ': ' + e.message)); p.on('dialog', d => d.dismiss());
  await p.goto('http://localhost:8787/'); await p.waitForFunction(() => typeof fbListo === 'function' && fbListo(), null, { timeout: 30000 }).catch(() => errs.push('no abrió ' + correo)); await p.waitForTimeout(2500); return p;
}
const MED=()=>{const lum=c=>{const f=c.map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*f[0]+.7152*f[1]+.0722*f[2]},par=s=>{const m=s.match(/[\d.]+/g).map(Number);return m.length<4?[...m.slice(0,3),1]:m},mez=(a,b)=>[0,1,2].map(i=>a[i]*a[3]+b[i]*(1-a[3]));
 const vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&e.checkVisibility()};
 const chicos=new Map(),contr=new Map(),des=[];const id=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(e.className&&typeof e.className==='string'?'.'+e.className.trim().split(/\s+/).join('.'):'')+(e.tagName==='A'||e.tagName==='BUTTON'?'«'+e.textContent.trim().slice(0,18)+'»':'')+(e.parentElement?' <'+(e.parentElement.className||e.parentElement.tagName):'');
 for(const e of document.querySelectorAll('button,a[href],select,input:not([type=hidden]):not([type=file]),summary,textarea')){if(!vis(e))continue;const r=(e.type==='checkbox'||e.type==='radio')&&e.closest('label')?e.closest('label').getBoundingClientRect():e.getBoundingClientRect();if(Math.round(r.height)<44)chicos.set(id(e),[Math.round(r.height),(chicos.get(id(e))||[0,0])[1]+1]);}
 for(const e of document.querySelectorAll('body *')){if(!vis(e)||e.closest('svg,.splash,.fo,[disabled],[aria-disabled=true]'))continue;if(![...e.childNodes].some(n=>n.nodeType===3&&/[\p{L}\d]/u.test(n.data)))continue;const s=getComputedStyle(e);let bg=[0,0,0,0],n=e,op=1,capas=[],grad=0;while(n){const c=getComputedStyle(n);op*=+c.opacity;if(c.backgroundImage!=='none')grad=1;const k=par(c.backgroundColor);if(k[3]>0){capas.push(k);if(k[3]===1)break;}n=n.parentElement;}if(grad)continue;let base=[255,255,255];for(const k of capas.reverse())base=mez(k,base);const f=par(s.color);f[3]*=op;const fc=mez(f,base),a=lum(fc),c=lum(base),q=(Math.max(a,c)+.05)/(Math.min(a,c)+.05),px=parseFloat(s.fontSize),gr=px>=24||(px>=18.66&&+s.fontWeight>=700);if(q<(gr?3:4.5)-.01)contr.set(id(e),[+q.toFixed(2),e.textContent.trim().slice(0,30)]);}
 const an=innerWidth;const M=document.querySelector('#main');if(document.documentElement.scrollWidth>an+1)des.push(document.documentElement.scrollWidth);
 const fs=new Set();for(const e of document.querySelectorAll('#main *'))if(vis(e)&&[...e.childNodes].some(n=>n.nodeType===3&&n.data.trim())&&!e.closest('.fo'))fs.add(getComputedStyle(e).fontSize);
 return{chicos:[...chicos],contr:[...contr],des,fs:[...fs]}};

// Enlaces dentro de un párrafo y "+ Agregar" de conceptos (su zona de toque es más grande que el dibujo) no cuentan
const LIBRE = /^a.* <hint|cp-chip/;
async function revisar(p, lista) {
  for (const [n, f] of lista) {
    await p.evaluate(() => { try { cerrarSheet(); } catch {} }); await p.evaluate(f); await p.waitForTimeout(350);
    for (const tema of ['light', 'dark']) { await p.emulateMedia({ colorScheme: tema }); await p.waitForTimeout(50); const m = await p.evaluate(MED), c = m.chicos.filter(([i]) => !LIBRE.test(i));
      t(`${n} (${tema === 'dark' ? 'oscuro' : 'claro'})`, !c.length && !m.contr.length && !m.des.length, JSON.stringify([c, m.contr, m.des])); }
  }
}
const ju = await abrir(JU, 'Juan Prueba'), ad = await abrir(ADM, 'Administrador Prueba');
await ju.evaluate(async vs => { S.viajes = vs; S.perfil = { trabajador: 'Juan Prueba', cedula: '16234567', lugar: 'Yumbo' }; S.activo = 'vJ'; await guardar(); render(); }, VS);
await ad.waitForFunction(() => ADM.fichas.length >= 2, null, { timeout: 12000 }).catch(() => errs.push('sin fichas'));
const tabs = l => l.map(x => [x, new Function(`tab='${x}';render()`)]);
await Promise.all([
  revisar(ju, [...tabs(['inicio', 'gastos', 'resumen', 'facturas', 'legal', 'viaje', 'solicitudes', 'soportes', 'config']), ['registrar gasto', () => { tab = 'gastos'; render(); abrirGasto(); }], ['viajes', () => abrirViajes()], ['nuevo viaje', () => abrirFormViaje('proyecto')], ['avisos', () => abrirAvisos()]]),
  revisar(ad, [['legalizaciones', () => { ponerModoAdmin(true); tab = 'inicio'; ADM.vista = 'leg'; ADM.tipo = 'leg'; render(); }], ['detalle', () => document.querySelector('#main .adm-item').click()], ['tiempo real', () => { ADM.abierta = ''; ADM.vista = 'curso'; cursoIniciar(); render(); }], ['reportes', () => { ADM.vista = 'rep'; render(); }], ['por OS', () => { ADM.vista = 'os'; render(); }], ['usuarios', () => { ponerModoAdmin(false); cfgAbierta = true; abrirAdmin('usuarios'); }], ['anticipos', () => abrirAdmin('anticipos')], ['saldos', () => abrirAdmin('pagos')], ['empresa', () => abrirAdmin('empresa')], ['historial', () => { HM.mes = HM.de = todayISO().slice(0, 7); const x = { t: { toMillis: () => Date.now(), toDate: () => new Date() }, por: 'administracion@sistronic.com.co', porNom: 'Ana Prueba', per: 'Administración', col: 'legalizaciones', id: 'x', email: 'juan@sistronic.com.co', nombre: 'Juan Prueba', ref: 'LG-0004 · Imec', valor: 163000, txt: '', mot: 'Falta la factura del hotel' }; HM.lista = [{ ...x, acc: 'devuelto' }, { ...x, acc: 'eliminar' }, { ...x, acc: 'aprobado', mot: '' }]; abrirAdmin('historial'); }], ['configuración', () => { tab = 'config'; render(); }]])]);
t('cada estado con su color en legalizaciones, solicitudes, soportes y tiempo real', await ad.evaluate(() => { const D = 'st-DEV', P = 'st-PENDIENTE', A = 'st-LEGALIZADO'; return [ADM_EST, SOL_EST, DS_EST].every(e => e.pendiente[1] === P && e.devuelto[1] === D) && ADM_EST.aprobado[1] === A && SOL_EST.aprobado[1] === A && REV.devuelto[1] === D && REV.enviado[1] === 'st-SIS' && CU_CHIP.enviado[1] === 'st-SIS' && CU_CHIP.devuelto[1] === D && CU_CHIP.sin[1] === 'st-NO'; }));
t('sin errores en la página', !errs.length, errs.join(' | '));
await b.close(); srv.close(); await env.cleanup(); console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
