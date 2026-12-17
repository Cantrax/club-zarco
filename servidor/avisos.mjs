// Avisos al móvil del Club Zarco. GitHub lo ejecuta cada 15 minutos (.github/workflows/avisos.yml), gratis,
// y al momento cuando la app avisa de que hay algo nuevo (cloudflare/worker.js).
// Mira qué ha pasado desde la última vez y avisa a los dispositivos de cada persona (Firebase Cloud Messaging):
//   · plan nuevo o cambiado → a todos (menos a quien lo ha editado)
//   · mensajes privados → a quien los recibe (monitor, padre o alumno)
//   · mensajes en los grupos de familias → a los padres del grupo y al monitor que lo creó
//   · solicitudes de código de monitor, cuentas nuevas e hijos por aprobar → al administrador y a los coordinadores
//   · la tarde antes del plan (de 18:00 a 22:00) → a los padres que aún no han dicho si su hijo va
// Solo lee las cuentas que hacen falta: el plan gratuito de Firebase deja 50.000 lecturas al día, y se comparten con la app.
// Apunta por dónde va en sistema/avisos. Con --prueba no manda ni apunta nada: solo dice qué mandaría.
import { readFileSync } from 'node:fs';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, Timestamp, FieldPath, FieldValue } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';

const ADMIN_UID = 'kJvLaC0dsSfgyCa27Hy0o5ID8zK2';
const PRUEBA = process.argv.includes('--prueba');

const clave = process.env.FIREBASE_SA || (process.env.FIREBASE_SA_ARCHIVO && readFileSync(process.env.FIREBASE_SA_ARCHIVO, 'utf8'));
if (!clave) { console.error('Falta la clave de Firebase: el secreto FIREBASE_SA en GitHub (o FIREBASE_SA_ARCHIVO en tu ordenador). Mira LEEME.md.'); process.exit(1); }
const app = initializeApp({ credential: cert(JSON.parse(clave)) });
const db = getFirestore(app), messaging = getMessaging(app);

const estadoRef = db.doc('sistema/avisos');
const estado = (await estadoRef.get()).data() || {};
const ahora = Timestamp.now();
const desde = estado.ultima || Timestamp.fromMillis(Date.now() - 20 * 60000);
const nuevoEstado = { ultima: ahora };
const avisos = [];   // { uid, titulo, cuerpo, tag }

const corto = (t, n = 140) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
const usuarios = {};
let estanTodos = false;
const cargarTodos = async () => { if (estanTodos) return; estanTodos = true; for (const d of (await db.collection('usuarios').get()).docs) usuarios[d.id] = d.data(); };
const porId = async (col, ids) => ids.length ? (await db.getAll(...ids.map(id => db.doc(`${col}/${id}`)))).filter(d => d.exists) : [];
const cargar = async uids => { if (!estanTodos) for (const d of await porId('usuarios', [...new Set(uids)].filter(id => id && !usuarios[id]))) usuarios[d.id] = d.data(); };
const activo = uid => usuarios[uid] && !usuarios[uid].bloqueado && !usuarios[uid].pendiente;
// Quien lleva las cuentas: el administrador y los monitores a los que ha hecho coordinadores.
let llevan = null;
const gestores = async () => {
  if (llevan) return llevan;
  for (const d of (await db.collection('usuarios').where('coordinador', '==', true).get()).docs) usuarios[d.id] = d.data();
  return llevan = [ADMIN_UID, ...Object.keys(usuarios).filter(uid => uid !== ADMIN_UID && activo(uid) && usuarios[uid].rol === 'monitor' && usuarios[uid].coordinador === true)];
};
const enRango = (col, campo) => col.where(campo, '>', desde).where(campo, '<=', ahora);
const mensajesNuevos = async ref => (await enRango(ref.collection('mensajes'), 'creado').orderBy('creado').get()).docs.map(d => d.data());

// Hora de España
const partes = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' })
  .formatToParts(new Date()).map(p => [p.type, p.value]));
const hoy = `${partes.year}-${partes.month}-${partes.day}`, hora = +partes.hour;
const mañana = new Date(Date.UTC(+partes.year, +partes.month - 1, +partes.day + 1)).toISOString().slice(0, 10);
const diaTxt = f => new Date(f + 'T12:00:00Z').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

// 1. Plan nuevo o cambiado
const plan = (await db.doc('planes/viernes').get()).data();
if (plan) {
  if (plan.editado && plan.editado.toMillis() > desde.toMillis() && plan.editado.toMillis() <= ahora.toMillis()) {
    const a = plan.antes || {}, nuevo = plan.fecha !== estado.planFecha && !a.fecha;
    // Qué ha cambiado (lo apunta la app en plan.antes): «Quedamos a las 18:00 (antes 17:30)»
    const cambios = [a.fecha && `Ahora es el ${diaTxt(plan.fecha)} (antes ${diaTxt(a.fecha)})`, a.quedada && `Quedamos a las ${plan.quedada} (antes ${a.quedada})`,
      a.recogida && `Recogida a las ${plan.recogida} (antes ${a.recogida})`, a.lugar && `Lugar: ${plan.lugar} (antes ${a.lugar})`].filter(Boolean).join('. ');
    const cuerpo = corto(cambios && !nuevo ? cambios : `${plan.titulo || 'Plan'} · ${diaTxt(plan.fecha)}${plan.quedada ? `, a las ${plan.quedada}` : ''}${plan.lugar ? ` en ${plan.lugar}` : ''}`);
    await cargarTodos();
    for (const uid of Object.keys(usuarios)) if (activo(uid) && uid !== plan.editadoPor)
      avisos.push({ uid, titulo: nuevo ? '📅 Nuevo plan del viernes' : '✏️ Cambios en el plan', cuerpo, tag: 'plan' });
  }
  nuevoEstado.planFecha = plan.fecha;
}

// 2. Mensajes privados
// (las conversaciones se buscan sin tope de hora: si llega otro mensaje mientras se lee, el anterior no se pierde)
for (const d of (await db.collection('privados').where('actualizado', '>', desde).get()).docs) {
  const c = d.data(), porDestino = {};
  for (const m of await mensajesNuevos(d.ref)) {
    const para = m.autor === c.monitor ? c.persona : c.monitor;
    if (para && para !== m.autor) (porDestino[para] ||= []).push(m);
  }
  await cargar(Object.keys(porDestino));
  for (const [uid, ms] of Object.entries(porDestino)) if (activo(uid)) {
    const ult = ms.at(-1);
    avisos.push({ uid, titulo: `✉️ ${ult.nombre || 'Mensaje privado'}`, cuerpo: corto(ms.length > 1 ? `${ms.length} mensajes nuevos. ${ult.texto}` : ult.texto), tag: `priv-${d.id}` });
  }
}

// 3. Mensajes en los grupos de familias
for (const d of (await db.collection('chats').where('actualizado', '>', desde).get()).docs) {
  const c = d.data(), ms = await mensajesNuevos(d.ref);
  if (!ms.length) continue;
  const gente = new Set((await d.ref.collection('miembros').get()).docs.map(x => x.id));
  if (c.creador) gente.add(c.creador);
  // Mencionados con @: familias del grupo o monitores (a estos les llega aunque no crearan el grupo, pero solo por lo que les mencionan).
  const menc = {};
  await cargar([...gente, ...ms.flatMap(m => Object.keys(m.menc || {}))]);
  for (const m of ms) for (const uid of Object.keys(m.menc || {}))
    if (uid !== m.autor && (gente.has(uid) || uid === ADMIN_UID || usuarios[uid]?.rol === 'monitor')) (menc[uid] ||= []).push(m);
  for (const uid of new Set([...gente, ...Object.keys(menc)])) {
    if (!activo(uid)) continue;
    if (menc[uid]) {
      const m = menc[uid].at(-1);
      avisos.push({ uid, titulo: `📣 ${m.nombre} te ha mencionado`, cuerpo: corto(`${c.nombre || 'Grupo'}: ${m.texto}`), tag: `chat-${d.id}` });
      continue;
    }
    const suyos = ms.filter(m => m.autor !== uid);
    if (!suyos.length) continue;
    const ult = suyos.at(-1);
    avisos.push({ uid, titulo: `💬 ${c.nombre || 'Grupo'}`, cuerpo: corto(`${suyos.length > 1 ? `${suyos.length} mensajes nuevos. ` : ''}${ult.nombre}: ${ult.texto}`), tag: `chat-${d.id}` });
  }
}

// 4. Solicitudes de código de monitor (al administrador y a los coordinadores)
for (const d of (await enRango(db.collection('solicitudesMonitor'), 'creado').get()).docs)
  for (const g of await gestores()) avisos.push({ uid: g, titulo: '🙋 Nueva solicitud de código de monitor', cuerpo: corto(`${d.get('nombre') || 'Alguien'} pide un código. Créalo en Solicitudes.`), tag: `sol-${d.id}` });

// Cuentas nuevas y familias que piden añadir un hijo (al administrador y a los coordinadores)
for (const d of (await enRango(db.collection('usuarios'), 'pide').get()).docs) {
  const uid = d.id, u = d.data();
  if (u.rechazado) continue;
  for (const g of await gestores()) avisos.push({ uid: g, titulo: u.pendiente ? '🙋 Cuenta nueva por aprobar' : '🙋 Hijo por aprobar',
    cuerpo: corto(u.pendiente ? `${u.nombre} ha creado una cuenta. Míralo en Solicitudes.` : `${u.nombre} quiere añadir a ${(u.hijosPide || []).join(', ')}. Míralo en Solicitudes.`), tag: `cuenta-${uid}` });
}

// 5. La tarde antes del plan: a los padres que no han dicho si su hijo va (una vez, de 18:00 a 22:00)
if (plan && plan.fecha === mañana && hora >= 18 && hora < 22 && estado.recordatorio !== hoy) {
  await cargarTodos();
  const respondidos = new Set((await db.collection(`asistencia/${plan.fecha}/respuestas`).get()).docs.map(d => d.id));
  for (const [uid, u] of Object.entries(usuarios)) {
    if (u.rol !== 'padre' || !activo(uid)) continue;
    const hijos = u.hijos || [], faltan = hijos.filter((h, i) => !respondidos.has((u.hijosClaves || [])[i]));
    const nombres = faltan.map(h => (h.nombre || '').split(' ')[0]);
    const lista = nombres.length > 1 ? `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}` : nombres[0];
    if (!hijos.length) avisos.push({ uid, titulo: '⏰ Mañana hay plan', cuerpo: corto(`«${plan.titulo}». Añade a tus hijos en la app para marcar si van.`), tag: 'recordatorio' });
    else if (faltan.length) avisos.push({ uid, titulo: '⏰ Mañana hay plan', cuerpo: corto(`Aún no has dicho si ${lista} ${faltan.length > 1 ? 'van' : 'va'} a «${plan.titulo}». Márcalo en la app.`), tag: 'recordatorio' });
  }
  nuevoEstado.recordatorio = hoy;
}

// 6. El sábado por la mañana: a cada monitor, sus preceptuados que llevan 3 planes seguidos o más sin ir (una vez por semana)
const diaSemana = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Madrid', weekday: 'short' }).format(new Date());
if (diaSemana === 'Sat' && hora >= 10 && hora < 14 && estado.alejan !== hoy) {
  const planes = (await db.collection('planesHistorial').get()).docs.map(d => d.id).filter(f => f < hoy).sort().slice(-8);
  const resp = {};
  await Promise.all(planes.map(async f => { resp[f] = Object.fromEntries((await db.collection(`asistencia/${f}/respuestas`).get()).docs.map(d => [d.id, d.data()])); }));
  const racha = k => { let n = 0; for (let i = planes.length - 1; i >= 0 && resp[planes[i]]?.[k]?.va !== true; i--) n++; return n; };
  const cuadernos = (await db.collection('preceptuacion').get()).docs;
  await cargar(cuadernos.map(d => d.id));
  for (const d of cuadernos) {
    if (!activo(d.id)) continue;
    const lejos = (d.data().lista || []).map(a => ({ n: (a.nombre || '').split(' ')[0], r: racha(a.clave) })).filter(x => x.r >= 3);
    if (!lejos.length) continue;
    const txt = lejos.map(x => `${x.n} (${x.r})`).join(', ');
    avisos.push({ uid: d.id, titulo: lejos.length === 1 ? '👀 Un preceptuado se está alejando' : `👀 ${lejos.length} preceptuados se están alejando`,
      cuerpo: corto(`Planes seguidos sin venir: ${txt}. Mira Preceptuados en la app.`), tag: 'alejan' });
  }
  nuevoEstado.alejan = hoy;
}

// Mandar: solo a quien tiene algún dispositivo con los avisos activados
const dispositivos = {};
for (const d of await porId('push', [...new Set(avisos.map(a => a.uid))])) {
  const tokens = Object.keys(d.get('tokens') || {});
  if (tokens.length) dispositivos[d.id] = tokens;
}
if (PRUEBA) await cargar(Object.keys(dispositivos));   // para enseñar los nombres
let enviados = 0, fallidos = 0;
const porUsuario = {};
for (const a of avisos) if (dispositivos[a.uid]) (porUsuario[a.uid] ||= []).push(a);
for (const [uid, lista] of Object.entries(porUsuario)) {
  for (const a of lista.slice(0, 10)) {   // como mucho 10 avisos por persona cada vez
    if (PRUEBA) { console.log(`[prueba] ${usuarios[uid]?.nombre || uid}: ${a.titulo} — ${a.cuerpo}`); continue; }
    const r = await messaging.sendEachForMulticast({
      tokens: dispositivos[uid],
      data: { titulo: a.titulo, cuerpo: a.cuerpo, tag: a.tag, url: './' },
      webpush: { headers: { TTL: '86400', Urgency: 'high' } },
    });
    enviados += r.successCount; fallidos += r.failureCount;
    // Dispositivos que ya no existen (app borrada, avisos bloqueados…): se quitan
    const caducados = r.responses.map((x, i) => !x.success && ['messaging/registration-token-not-registered', 'messaging/invalid-registration-token', 'messaging/invalid-argument'].includes(x.error?.code) ? dispositivos[uid][i] : null).filter(Boolean);
    if (caducados.length) {
      await db.doc(`push/${uid}`).update(...caducados.flatMap(t => [new FieldPath('tokens', t), FieldValue.delete()]));
      dispositivos[uid] = dispositivos[uid].filter(t => !caducados.includes(t));
      if (!dispositivos[uid].length) break;
    }
  }
}

if (!PRUEBA) await estadoRef.set(nuevoEstado, { merge: true });
// Resumen sin nombres ni textos (el registro de GitHub de un repositorio público lo puede ver cualquiera).
const tipos = {}; for (const a of avisos) { const t = a.tag.split('-')[0]; tipos[t] = (tipos[t] || 0) + 1; }
const sinMovil = avisos.filter(a => !dispositivos[a.uid]).length;
console.log(`Plan: ${plan ? `fecha ${plan.fecha}, editado ${plan.editado ? plan.editado.toDate().toISOString() : 'nunca'}` : 'no hay'}.`);
console.log(`Avisos por tipo: ${JSON.stringify(tipos)}. De los avisados, con avisos activados: ${Object.keys(dispositivos).length}. Avisos para gente sin avisos activados: ${sinMovil}.`);
console.log(`Avisos: ${avisos.length} pendientes, ${enviados} entregados, ${fallidos} fallidos (desde ${desde.toDate().toISOString()} hasta ${ahora.toDate().toISOString()}).`);
