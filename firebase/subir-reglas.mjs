// Sube firebase/reglas-firestore.txt a Firebase solo si es distinto de lo publicado, y comprueba que quedó igual.
// Lo corre GitHub (.github/workflows/reglas.yml) con un permiso temporal en TOKEN. No usa claves ni paquetes externos.
// MODO=comparar solo dice si son iguales; no cambia nada.
import { readFileSync, appendFileSync } from 'node:fs';

const BASE = (process.env.RULES_API || 'https://firebaserules.googleapis.com') + '/v1';
const PROYECTO = 'projects/viaticos-sistronic-4507d';
const RELEASE = PROYECTO + '/releases/cloud.firestore';
const ARCHIVO = new URL('./reglas-firestore.txt', import.meta.url);

const decir = t => {
  console.log(t);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, t + '\n\n');
};
// Al pegar a mano en Firebase pueden cambiar los finales de línea: eso no cuenta como diferencia
const limpio = t => t.replace(/\r\n/g, '\n').trimEnd();

async function api(metodo, ruta, cuerpo) {
  const r = await fetch(`${BASE}/${ruta}`, {
    method: metodo,
    headers: { Authorization: 'Bearer ' + process.env.TOKEN, 'Content-Type': 'application/json' },
    body: cuerpo && JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(30000)
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Firebase respondió ${r.status} en ${metodo} ${ruta}: ${d.error?.message || 'sin detalle'}`);
  return d;
}
async function publicadas() {
  const { rulesetName } = await api('GET', RELEASE);
  const { source } = await api('GET', rulesetName);
  return { rulesetName, texto: source.files.map(f => f.content).join('\n') };
}

async function main() {
  if (!process.env.TOKEN) throw new Error('Falta el permiso temporal de Google (TOKEN).');
  const nuevas = readFileSync(ARCHIVO, 'utf8');
  if (!nuevas.includes('service cloud.firestore')) throw new Error('El archivo de reglas está vacío o no es de Firestore.');

  const antes = await publicadas();
  if (limpio(antes.texto) === limpio(nuevas)) return decir('✅ Las reglas de Firebase ya son iguales a las de GitHub. No se cambió nada.');
  if (process.env.MODO === 'comparar') return decir('⚠️ Las reglas de Firebase son DISTINTAS a las de GitHub. No se cambió nada.');

  const { name } = await api('POST', PROYECTO + '/rulesets', { source: { files: [{ name: 'firestore.rules', content: nuevas }] } });
  await api('PATCH', RELEASE, { release: { name: RELEASE, rulesetName: name } });

  const ahora = await publicadas();
  if (ahora.rulesetName !== name || limpio(ahora.texto) !== limpio(nuevas)) throw new Error('Se subieron, pero Firebase no muestra las reglas nuevas. Revisar.');
  decir(`✅ Reglas nuevas publicadas en Firebase y comprobadas. Las anteriores eran ${antes.rulesetName}.`);
}
main().catch(e => { decir('❌ ' + e.message); process.exitCode = 1; });
