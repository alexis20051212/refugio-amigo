// ============ Almacenamiento en el celular (IndexedDB) ============
// Patrón Repository: el resto de la app no sabe que existe IndexedDB.
// Versión 2: retos, cartas y lo necesario para sincronizar (opcional) con la cuenta web.
const NOMBRE = "refugio-amigo-app";
const VERSION = 2;
let conexion = null;

// Lo que se puede sincronizar y cuál es su clave para el servidor
export const SINCRONIZABLES = { registros: "uuid", entradas: "uuid", gratitud: "dia", retos: "dia", cartas: "uuid" };

const p2 = n => String(n).padStart(2, "0");
export function momento(d = new Date()) {
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
}
export function nuevoUuid() {
  if (crypto.randomUUID) return crypto.randomUUID().replace(/-/g, "");
  return [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join("");
}

function abrir() {
  if (conexion) return Promise.resolve(conexion);
  return new Promise((ok, mal) => {
    const r = indexedDB.open(NOMBRE, VERSION);
    r.onupgradeneeded = e => {
      const db = r.result, t = r.transaction;
      if (e.oldVersion < 1) {
        db.createObjectStore("registros", { keyPath: "id", autoIncrement: true });
        db.createObjectStore("entradas", { keyPath: "id", autoIncrement: true });
        db.createObjectStore("gratitud", { keyPath: "dia" });
        db.createObjectStore("ajustes", { keyPath: "clave" });
      }
      if (e.oldVersion < 2) {
        db.createObjectStore("retos", { keyPath: "dia" });
        db.createObjectStore("cartas", { keyPath: "uuid" });
        db.createObjectStore("borrados", { keyPath: "id" });
        for (const a of ["registros", "entradas"]) t.objectStore(a).createIndex("uuid", "uuid", { unique: false });
        // Lo que ya existía recibe su identificador y fecha de cambio
        for (const a of ["registros", "entradas", "gratitud"]) {
          t.objectStore(a).openCursor().onsuccess = ev => {
            const c = ev.target.result;
            if (!c) return;
            const v = c.value;
            if (a !== "gratitud" && !v.uuid) v.uuid = nuevoUuid();
            if (!v.actualizado) v.actualizado = a === "gratitud" ? `${v.dia} 00:00:00` : `${v.fecha}:00`;
            c.update(v);
            c.continue();
          };
        }
      }
    };
    r.onsuccess = () => { conexion = r.result; ok(conexion); };
    r.onerror = () => mal(r.error);
  });
}

async function tx(almacenes, modo, fn) {
  const db = await abrir();
  return new Promise((ok, mal) => {
    const t = db.transaction(almacenes, modo);
    const req = fn(Array.isArray(almacenes) ? almacenes.map(a => t.objectStore(a)) : t.objectStore(almacenes), t);
    t.oncomplete = () => ok(req?.result);
    t.onerror = () => mal(t.error);
    t.onabort = () => mal(t.error);
  });
}

// Cada cambio hecho en el celular queda marcado con la hora, para saber qué versión gana al sincronizar
function marcar(almacen, obj) {
  if (!(almacen in SINCRONIZABLES)) return obj;
  const o = { ...obj };
  if (SINCRONIZABLES[almacen] === "uuid" && !o.uuid) o.uuid = nuevoUuid();
  o.actualizado = momento();
  return o;
}

// Avisa que algo cambió (la sincronización automática lo escucha)
const avisar = (almacen, r) => { if (almacen in SINCRONIZABLES) window.dispatchEvent(new Event("datos-cambiados")); return r; };

export const BD = {
  todos: almacen => tx(almacen, "readonly", s => s.getAll()).then(x => x || []),
  guardar: (almacen, obj) => tx(almacen, "readwrite", s => s.put(marcar(almacen, obj))).then(r => avisar(almacen, r)),
  agregar: (almacen, obj) => tx(almacen, "readwrite", s => s.add(marcar(almacen, obj))).then(r => avisar(almacen, r)),
  obtener: (almacen, clave) => tx(almacen, "readonly", s => s.get(clave)),
  // Al borrar algo sincronizable se deja una "lápida" para que el servidor también lo borre
  async borrar(almacen, clave) {
    if (!(almacen in SINCRONIZABLES)) return tx(almacen, "readwrite", s => s.delete(clave));
    const obj = await BD.obtener(almacen, clave);
    const claveSync = obj?.[SINCRONIZABLES[almacen]];
    return tx([almacen, "borrados"], "readwrite", ([s, b]) => {
      if (claveSync) b.put({ id: `${almacen}:${claveSync}`, tipo: almacen, clave: claveSync, fecha: momento() });
      return s.delete(clave);
    }).then(r => avisar(almacen, r));
  },
  vaciar: almacen => tx(almacen, "readwrite", s => s.clear()),
  // Para la sincronización: escribe tal cual (sin cambiar "actualizado") y sin dejar lápidas
  async porUuid(almacen, uuid) {
    if (almacen === "cartas") return BD.obtener("cartas", uuid);
    return tx(almacen, "readonly", s => s.index("uuid").get(uuid));
  },
  escribirSinMarca: (almacen, obj) => tx(almacen, "readwrite", s => s.put(obj)),
  borrarSinLapida: (almacen, clave) => tx(almacen, "readwrite", s => s.delete(clave)),
};

export const Ajustes = {
  async leer(clave, porDefecto = null) {
    const f = await BD.obtener("ajustes", clave);
    return f ? f.valor : porDefecto;
  },
  escribir: (clave, valor) => BD.guardar("ajustes", { clave, valor }),
};

export const ALMACENES = ["registros", "entradas", "gratitud", "retos", "cartas", "ajustes"];
const PRIVADOS = ["pin", "sync"];      // el PIN y la conexión con la cuenta no viajan en el respaldo

// ---------- Respaldo ----------
export async function exportarTodo() {
  const datos = { app: "refugio-amigo", version: 2, exportado: new Date().toISOString() };
  for (const a of ALMACENES) datos[a] = await BD.todos(a);
  datos.ajustes = datos.ajustes.filter(x => !PRIVADOS.includes(x.clave));
  return datos;
}

export async function importarTodo(datos) {
  if (!datos || datos.app !== "refugio-amigo") throw new Error("Ese archivo no es un respaldo de Refugio Amigo");
  const guardados = await Promise.all(PRIVADOS.map(k => BD.obtener("ajustes", k)));
  for (const a of ALMACENES) {
    if (!Array.isArray(datos[a])) continue;
    await BD.vaciar(a);
    for (const obj of datos[a]) {
      // Los respaldos de la versión 1 no traen identificador: se lo damos
      if (a in SINCRONIZABLES && (!obj.actualizado || (SINCRONIZABLES[a] === "uuid" && !obj.uuid))) {
        await BD.guardar(a, obj);
      } else await BD.escribirSinMarca(a, obj);
    }
  }
  for (const g of guardados) if (g) await BD.escribirSinMarca("ajustes", g);
}

export async function borrarTodo() {
  for (const a of [...ALMACENES, "borrados"]) await BD.vaciar(a);
}
