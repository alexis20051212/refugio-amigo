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
// Cada vez que abres la app o registras una emoción se vuelven a programar.
export async function programarRecordatorios({ activo, hora }, registradoHoy, pedirPermiso = false) {
  if (!esNativo) return false;
  const ids = Array.from({ length: DIAS_PROGRAMADOS }, (_, i) => ({ id: BASE_ID + i }));
  await LocalNotifications.cancel({ notifications: ids }).catch(() => {});
  if (!activo) return true;

  let permiso = await LocalNotifications.checkPermissions();
  if (permiso.display !== "granted" && pedirPermiso) permiso = await LocalNotifications.requestPermissions();
  if (permiso.display !== "granted") throw new Error("Activa las notificaciones de Refugio Amigo en los ajustes de tu celular");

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
      schedule: { at, allowWhileIdle: true },
      autoCancel: true,
    });
  }
  if (notificaciones.length) await LocalNotifications.schedule({ notifications: notificaciones });
  return true;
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
