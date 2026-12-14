// ============ Sincronización opcional con la cuenta web ============
// La app funciona sola. Si la persona conecta su cuenta, se mandan los cambios del celular
// y se reciben los del servidor. Gana el cambio más reciente; lo borrado se borra en los dos lados.
import { BD, Ajustes, SINCRONIZABLES, momento } from "./db.js";

const ALMACENES = Object.keys(SINCRONIZABLES);

export const leerConexion = () => Ajustes.leer("sync", null);

export function normalizarServidor(texto) {
  let s = (texto || "").trim().replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(s)) s = "https://" + s;
  const u = new URL(s);                       // lanza error si no es una dirección
  if (u.protocol !== "https:") throw new Error("La dirección debe empezar con https://");
  return u.origin;
}

async function pedir(servidor, ruta, cuerpo, token) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  let r;
  try {
    r = await fetch(servidor + ruta, { method: "POST", headers, body: JSON.stringify(cuerpo), credentials: "omit" });
  } catch {
    throw new Error("No se pudo llegar al servidor. Revisa la dirección y tu internet.");
  }
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(datos.error || "El servidor respondió con un error"), { status: r.status });
  return datos;
}

const nombreDispositivo = () => {
  const m = navigator.userAgent.match(/Android[^;)]*;\s*([^;)]+?)(?:\s+Build|\))/);
  return (m ? m[1] : "Celular").slice(0, 60);
};

export async function conectar(servidorTexto, correo, password) {
  const servidor = normalizarServidor(servidorTexto);
  const d = await pedir(servidor, "/api/sync/conectar", { correo, password, dispositivo: nombreDispositivo() });
  await Ajustes.escribir("sync", { servidor, correo, nombre: d.nombre, token: d.token, cursor: "", ultimoEnvio: "", ultima: null });
  return sincronizar();
}

export async function desconectar() {
  const s = await leerConexion();
  if (s?.token) pedir(s.servidor, "/api/sync/desconectar", {}, s.token).catch(() => {});
  await BD.borrar("ajustes", "sync");
}

// Quita lo que solo sirve en el celular (el id local) antes de mandar
const paraServidor = obj => { const { id, ...resto } = obj; return resto; };

async function buscarLocal(almacen, clave) {
  return SINCRONIZABLES[almacen] === "uuid" ? BD.porUuid(almacen, clave) : BD.obtener(almacen, clave);
}

const MAX_BYTES = 2 * 1024 * 1024;
function dividir(cambios) {
  const partes = [];
  let actual = {}, tam = 0;
  for (const [tipo, lista] of Object.entries(cambios)) {
    for (const item of lista) {
      const t = new TextEncoder().encode(JSON.stringify(item)).length;
      if (tam + t > MAX_BYTES && tam > 0) { partes.push(actual); actual = {}; tam = 0; }
      (actual[tipo] ||= []).push(item);
      tam += t;
    }
  }
  partes.push(actual);
  return partes;
}

let enCurso = null;
export function sincronizar() {
  enCurso ||= hacerSincronizacion().finally(() => (enCurso = null));
  return enCurso;
}

async function hacerSincronizacion() {
  const s = await leerConexion();
  if (!s?.token) throw new Error("La app no está conectada a una cuenta");
  const envio = momento();               // lo que cambie desde aquí se manda la próxima vez
  const cambios = {};
  for (const a of ALMACENES) {
    cambios[a] = (await BD.todos(a)).filter(x => !s.ultimoEnvio || (x.actualizado || "") >= s.ultimoEnvio).map(paraServidor);
  }
  const lapidas = await BD.todos("borrados");
  let r;
  try {
    // El servidor acepta hasta 3 MB por petición: un diario muy grande se manda por partes.
    // Todas las partes usan el mismo "desde", y la última respuesta trae todo lo que hay que recibir.
    const partes = dividir(cambios);
    for (let i = 0; i < partes.length; i++) {
      const ultima = i === partes.length - 1;
      r = await pedir(s.servidor, "/api/sync", {
        desde: s.cursor || "", cambios: partes[i],
        borrados: ultima ? lapidas.map(b => ({ tipo: b.tipo, clave: b.clave, fecha: b.fecha })) : [],
      }, s.token);
    }
  } catch (e) {
    if (e.status === 401) await Ajustes.escribir("sync", { ...s, token: null });   // hay que volver a conectar
    throw e;
  }

  let recibidos = 0;
  for (const a of ALMACENES) {
    for (const item of r.cambios[a] || []) {
      const clave = item[SINCRONIZABLES[a]];
      const local = await buscarLocal(a, clave);
      if (local && (local.actualizado || "") >= item.actualizado) continue;
      await BD.escribirSinMarca(a, local?.id != null ? { ...item, id: local.id } : item);
      recibidos++;
    }
  }
  for (const b of r.cambios.borrados || []) {
    if (!(b.tipo in SINCRONIZABLES)) continue;
    const local = await buscarLocal(b.tipo, b.clave);
    if (!local || (local.actualizado || "") > b.fecha) continue;
    await BD.borrarSinLapida(b.tipo, local.id ?? b.clave);
    recibidos++;
  }
  for (const b of lapidas) await BD.borrarSinLapida("borrados", b.id);
  await Ajustes.escribir("sync", { ...s, cursor: r.cursor, ultimoEnvio: envio, ultima: new Date().toISOString() });
  const enviados = Object.values(cambios).reduce((n, l) => n + l.length, 0) + lapidas.length;
  return { enviados, recibidos };
}
