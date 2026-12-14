// ============ Funciones nativas de Android (Capacitor) ============
// En el navegador (para probar) se usan alternativas web.
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Filesystem, Directory, Encoding } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { App } from "@capacitor/app";

export const esNativo = Capacitor.isNativePlatform();
const BASE_ID = 1000;
const DIAS_PROGRAMADOS = 7;

// ---------- Recordatorio diario con notificaciones locales ----------
// Se programan los próximos 7 días; hoy se omite si ya registraste tu emoción.
// Cada vez que abres la app, vuelves a ella o registras una emoción se vuelven a programar.
const CANAL = "recordatorio";
let canalListo = false;

async function asegurarCanal() {
  if (canalListo) return;
  // Canal propio con importancia ALTA: así la notificación suena y aparece arriba
  await LocalNotifications.createChannel({
    id: CANAL, name: "Recordatorio diario", description: "¿Cómo te sientes hoy?",
    importance: 4, visibility: 1, vibration: true, lights: true, lightColor: "#A38BD4",
  }).catch(() => {});
  canalListo = true;
}

async function permisoNotificaciones(pedir) {
  let p = await LocalNotifications.checkPermissions();
  if (p.display !== "granted" && pedir) p = await LocalNotifications.requestPermissions();
  return p.display === "granted";
}

// Android 12+: sin el permiso "Alarmas y recordatorios" Android puede retrasar mucho la notificación
export async function alarmasExactasPermitidas() {
  if (!esNativo) return true;
  try {
    const r = await LocalNotifications.checkExactNotificationSetting();
    return r.exact_alarm === "granted";
  } catch { return true; }               // Android 11 o menor: no existe este permiso
}
export async function abrirAjusteAlarmasExactas() {
  if (esNativo) await LocalNotifications.changeExactNotificationSetting().catch(() => {});
}

export async function programarRecordatorios({ activo, hora }, registradoHoy, pedirPermiso = false) {
  if (!esNativo) return false;
  const ids = Array.from({ length: DIAS_PROGRAMADOS }, (_, i) => ({ id: BASE_ID + i }));
  await LocalNotifications.cancel({ notifications: ids }).catch(() => {});
  if (!activo) return true;

  if (!(await permisoNotificaciones(pedirPermiso))) {
    throw new Error("Activa las notificaciones de Refugio Amigo en los ajustes de tu celular");
  }
  await asegurarCanal();

  const [h, m] = hora.split(":").map(Number);
  const ahora = new Date();
  const notificaciones = [];
  for (let i = 0; i < DIAS_PROGRAMADOS; i++) {
    const at = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + i, h, m, 0);
    if (i === 0 && (registradoHoy || at <= ahora)) continue;
    notificaciones.push({
      id: BASE_ID + i,
      title: "¿Cómo te sientes hoy?",
      body: "Tómate un minuto para registrar cómo te sientes.",
      channelId: CANAL,
      schedule: { at, allowWhileIdle: true },
      autoCancel: true,
    });
  }
  if (notificaciones.length) await LocalNotifications.schedule({ notifications: notificaciones });
  return true;
}

// ---------- Aviso cuando una carta al futuro ya se puede abrir ----------
const BASE_CARTAS = 2000, MAX_CARTAS = 50;
export async function programarCartas(cartas, pedirPermiso = false) {
  if (!esNativo) return;
  const ids = Array.from({ length: MAX_CARTAS }, (_, i) => ({ id: BASE_CARTAS + i }));
  await LocalNotifications.cancel({ notifications: ids }).catch(() => {});
  const ahora = new Date();
  const futuras = cartas
    .filter(c => !c.leida)
    .map(c => { const [a, m, d] = c.abrir.split("-").map(Number); return { c, at: new Date(a, m - 1, d, 10, 0, 0) }; })
    .filter(x => x.at > ahora)
    .sort((a, b) => a.at - b.at)
    .slice(0, MAX_CARTAS);
  if (!futuras.length || !(await permisoNotificaciones(pedirPermiso))) return;
  await asegurarCanal();
  await LocalNotifications.schedule({ notifications: futuras.map((x, i) => ({
    id: BASE_CARTAS + i, title: "Tienes una carta de tu yo del pasado",
    body: "Hoy ya puedes abrir la carta que te escribiste.", channelId: CANAL,
    schedule: { at: x.at, allowWhileIdle: true }, autoCancel: true, extra: { carta: x.c.uuid },
  })) });
}

// Notificación de prueba en 5 segundos (sin importar si ya registraste hoy)
export async function probarNotificacion() {
  if (!esNativo) throw new Error("Las notificaciones solo funcionan en la app de Android");
  if (!(await permisoNotificaciones(true))) throw new Error("Activa las notificaciones de Refugio Amigo en los ajustes de tu celular");
  await asegurarCanal();
  await LocalNotifications.schedule({ notifications: [{
    id: 999, title: "¿Cómo te sientes hoy? (prueba)", body: "Si ves esto, el recordatorio funciona.",
    channelId: CANAL, schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true }, autoCancel: true,
  }] });
}

// Para mostrar en pantalla cuándo llega el siguiente
export async function proximoRecordatorio() {
  if (!esNativo) return null;
  try {
    const { notifications } = await LocalNotifications.getPending();
    const fechas = notifications
      .filter(n => n.id >= BASE_ID && n.id < BASE_ID + DIAS_PROGRAMADOS && n.schedule?.at)
      .map(n => new Date(n.schedule.at)).sort((a, b) => a - b);
    return fechas[0] || null;
  } catch { return null; }
}

export async function estadoPermisoNotificaciones() {
  if (!esNativo) return "web";
  return (await LocalNotifications.checkPermissions()).display;
}

export function alTocarNotificacion(fn) {
  if (esNativo) LocalNotifications.addListener("localNotificationActionPerformed", fn);
}

// ---------- Guardar y compartir archivos (PDF y respaldo) ----------
export async function compartirArchivo(nombre, contenido, tipo, esBase64 = false) {
  if (esNativo) {
    const { uri } = await Filesystem.writeFile({
      path: nombre, data: contenido, directory: Directory.Cache,
      ...(esBase64 ? {} : { encoding: Encoding.UTF8 }),
    });
    await Share.share({ title: nombre, url: uri, dialogTitle: "Guardar o compartir" });
    return;
  }
  // Navegador: descarga directa
  const blob = esBase64
    ? new Blob([Uint8Array.from(atob(contenido), c => c.charCodeAt(0))], { type: tipo })
    : new Blob([contenido], { type: tipo });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: nombre });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ---------- Botón atrás y ciclo de vida ----------
export function alBotonAtras(fn) {
  if (esNativo) App.addListener("backButton", fn);
}
export const salirDeApp = () => esNativo && App.exitApp();
export function alPausarYVolver(alPausar, alVolver) {
  if (esNativo) {
    App.addListener("pause", alPausar);
    App.addListener("resume", alVolver);
  } else {
    document.addEventListener("visibilitychange", () => (document.hidden ? alPausar() : alVolver()));
  }
}
