// Avisos rápidos del Club Zarco (Cloudflare Workers, plan gratuito).
// La app llama aquí cuando hay algo nuevo (un plan, un mensaje, una cuenta) y esto arranca al momento el programa de avisos
// de GitHub (.github/workflows/avisos.yml). Si falla, no pasa nada: GitHub lo sigue ejecutando solo cada 15 minutos.
//
// No recibe mensajes ni datos del club: solo el pase de sesión (token) de quien tiene la app abierta, para comprobar que es una
// cuenta de la app. El pase lleva dentro el correo y el identificador de esa persona; aquí no se guarda ni se escribe en ningún
// registro. La app no llama desde cuentas de alumnos.
//
// Necesita un secreto, GITHUB_TOKEN: una clave de GitHub que solo pueda tocar «Actions» de este repositorio.
// Se pone en Cloudflare (Settings → Variables and Secrets), nunca en este archivo.

const PROYECTO = 'club-zarco-app';
const FLUJO = 'https://api.github.com/repos/Cantrax/club-zarco/actions/workflows/avisos.yml';
const WEBS = ['https://club-zarco-app.web.app', 'https://club-zarco-app.firebaseapp.com'];
const MAX_DIA = 150;            // arranques en 24 horas; después se queda en la revisión de cada 15 minutos
const DE = 7, A = 23;           // de noche no se avisa (hora de España): sale en la primera revisión de la mañana
const CLAVES = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

let claves = null, clavesHasta = 0;
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const json = s => JSON.parse(new TextDecoder().decode(bytes(s)));

// ¿Es un pase de sesión de verdad, firmado por Google para esta app y sin caducar?
async function esDeLaApp(pase) {
  const p = String(pase).trim().split('.');
  if (p.length !== 3) return false;
  let cab, dat;
  try { cab = json(p[0]); dat = json(p[1]); } catch { return false; }
  const ya = Date.now() / 1000;
  if (cab.alg !== 'RS256' || !cab.kid || dat.aud !== PROYECTO || dat.iss !== `https://securetoken.google.com/${PROYECTO}`
    || !dat.sub || !(dat.exp > ya) || !(dat.iat <= ya + 300)) return false;
  if (!claves || Date.now() > clavesHasta) {
    const r = await fetch(CLAVES);
    if (!r.ok) return false;
    claves = (await r.json()).keys; clavesHasta = Date.now() + 3600e3;
  }
  const k = claves.find(x => x.kid === cab.kid);
  if (!k) return false;
  const alg = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
  try {
    const clave = await crypto.subtle.importKey('jwk', { kty: k.kty, n: k.n, e: k.e }, alg, false, ['verify']);
    return await crypto.subtle.verify(alg, clave, bytes(p[2]), new TextEncoder().encode(`${p[0]}.${p[1]}`));
  } catch { return false; }
}

async function arrancar(token) {
  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'avisos' };
  const desde = new Date(Date.now() - 864e5).toISOString().slice(0, 19) + 'Z';
  const r = await fetch(`${FLUJO}/runs?event=workflow_dispatch&per_page=10&created=${encodeURIComponent('>=' + desde)}`, { headers });
  if (!r.ok) return 'error-github-' + r.status;
  const { total_count, workflow_runs } = await r.json();
  // Si ya hay uno esperando turno, ese mismo verá lo nuevo. Si hay uno en marcha, se pone otro a la cola.
  if (workflow_runs.some(x => ['queued', 'pending', 'waiting', 'requested'].includes(x.status))) return 'ya-en-cola';
  if (total_count >= MAX_DIA) return 'tope-del-dia';
  const d = await fetch(`${FLUJO}/dispatches`, { method: 'POST', headers, body: JSON.stringify({ ref: 'main' }) });
  return d.ok ? 'arrancado' : 'error-github-' + d.status;
}

export default {
  async fetch(req, env) {
    const origen = req.headers.get('Origin');
    const h = { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Origin' };
    if (WEBS.includes(origen)) h['Access-Control-Allow-Origin'] = origen;
    const di = (t, status = 200) => new Response(t, { status, headers: h });
    // Al abrir la dirección en el navegador: para comprobar que está bien puesto.
    if (req.method === 'GET') return di(`Servicio de avisos en marcha. Clave de GitHub: ${env.GITHUB_TOKEN ? 'puesta' : 'FALTA'}.`);
    if (req.method !== 'POST') return di('no', 405);
    if (!WEBS.includes(origen) || +req.headers.get('Content-Length') > 5000) return di('no', 403);
    if (!env.GITHUB_TOKEN) return di('falta-la-clave', 500);
    try {
      if (!(await esDeLaApp(await req.text()))) return di('no', 401);
      const hora = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', hourCycle: 'h23' }).format(new Date());
      if (hora < DE || hora >= A) return di('de-noche');
      return di(await arrancar(env.GITHUB_TOKEN.trim()));
    } catch { return di('error', 502); }
  },
};
