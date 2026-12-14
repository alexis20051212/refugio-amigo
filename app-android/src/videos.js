// ============ Videos de meditación (YouTube) ============
// Con tu clave de YouTube (guardada solo en el celular) se buscan y se ven dentro de la app.
// Sin clave, los botones abren la búsqueda en la app de YouTube.
import { Ajustes } from "./db.js";

export const TEMAS = {
  guiada: { nombre: "Guiada", busqueda: "meditación guiada en español" },
  respiracion: { nombre: "Respiración", busqueda: "ejercicio de respiración guiada para calmar la ansiedad" },
  ansiedad: { nombre: "Ansiedad", busqueda: "meditación para la ansiedad en español" },
  dormir: { nombre: "Dormir", busqueda: "meditación guiada para dormir en español" },
  musica: { nombre: "Música", busqueda: "música relajante para meditar" },
  naturaleza: { nombre: "Naturaleza", busqueda: "sonidos de la naturaleza relajantes" },
};
const HORAS_CACHE = 24;

export const urlBusquedaYoutube = tema => "https://www.youtube.com/results?search_query=" + encodeURIComponent(TEMAS[tema].busqueda);
export const urlVideoYoutube = id => "https://www.youtube.com/watch?v=" + encodeURIComponent(id);
export const urlEmbed = id => `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0&playsinline=1&modestbranding=1`;

export const leerClave = () => Ajustes.leer("youtubeClave", "");
export const guardarClave = clave => Ajustes.escribir("youtubeClave", (clave || "").trim());

export async function buscarVideos(tema, clave, forzar = false) {
  const llave = "videos:" + tema;
  const guardado = await Ajustes.leer(llave);
  if (!forzar && guardado && Date.now() - guardado.cuando < HORAS_CACHE * 3600 * 1000) return guardado.videos;
  if (!navigator.onLine) {
    if (guardado) return guardado.videos;
    throw new Error("Necesitas internet para ver videos");
  }
  const params = new URLSearchParams({
    part: "snippet", q: TEMAS[tema].busqueda, type: "video", videoEmbeddable: "true",
    safeSearch: "strict", relevanceLanguage: "es", maxResults: "12", key: clave,
  });
  let r;
  try { r = await fetch("https://www.googleapis.com/youtube/v3/search?" + params); }
  catch { if (guardado) return guardado.videos; throw new Error("No se pudo conectar con YouTube"); }
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) {
    const razon = datos?.error?.errors?.[0]?.reason || "";
    if (r.status === 400 || razon === "keyInvalid") throw new Error("La clave de YouTube no es válida. Revísala en Perfil.");
    if (razon === "quotaExceeded" || razon === "dailyLimitExceeded") throw new Error("Se acabaron las búsquedas de hoy en YouTube. Intenta mañana.");
    if (r.status === 403) throw new Error("YouTube rechazó la clave. Revisa que tenga habilitada YouTube Data API v3 y que no esté limitada a un sitio web.");
    throw new Error("YouTube no respondió. Intenta más tarde.");
  }
  const videos = (datos.items || []).filter(it => it.id?.videoId).map(it => ({
    id: it.id.videoId,
    titulo: it.snippet.title,
    canal: it.snippet.channelTitle,
    miniatura: (it.snippet.thumbnails.high || it.snippet.thumbnails.medium || it.snippet.thumbnails.default).url,
  }));
  await Ajustes.escribir(llave, { cuando: Date.now(), videos });
  return videos;
}
