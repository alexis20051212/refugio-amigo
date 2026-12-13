// ============ Almacenamiento en el celular (IndexedDB) ============
// Patrón Repository: el resto de la app no sabe que existe IndexedDB.
const NOMBRE = "refugio-amigo-app";
const VERSION = 1;
let conexion = null;

function abrir() {
  if (conexion) return Promise.resolve(conexion);
  return new Promise((ok, mal) => {
    const r = indexedDB.open(NOMBRE, VERSION);
    r.onupgradeneeded = () => {
      const db = r.result;
      db.createObjectStore("registros", { keyPath: "id", autoIncrement: true });
      db.createObjectStore("entradas", { keyPath: "id", autoIncrement: true });
      db.createObjectStore("gratitud", { keyPath: "dia" });
      db.createObjectStore("ajustes", { keyPath: "clave" });
    };
    r.onsuccess = () => { conexion = r.result; ok(conexion); };
    r.onerror = () => mal(r.error);
  });
}

async function tx(almacen, modo, fn) {
  const db = await abrir();
  return new Promise((ok, mal) => {
    const t = db.transaction(almacen, modo);
    const req = fn(t.objectStore(almacen));
    t.oncomplete = () => ok(req?.result);
    t.onerror = () => mal(t.error);
    t.onabort = () => mal(t.error);
  });
}

export const BD = {
  todos: almacen => tx(almacen, "readonly", s => s.getAll()).then(x => x || []),
  guardar: (almacen, obj) => tx(almacen, "readwrite", s => s.put(obj)),
  agregar: (almacen, obj) => tx(almacen, "readwrite", s => s.add(obj)),
  obtener: (almacen, clave) => tx(almacen, "readonly", s => s.get(clave)),
  borrar: (almacen, clave) => tx(almacen, "readwrite", s => s.delete(clave)),
  vaciar: almacen => tx(almacen, "readwrite", s => s.clear()),
};

export const Ajustes = {
  async leer(clave, porDefecto = null) {
    const f = await BD.obtener("ajustes", clave);
    return f ? f.valor : porDefecto;
  },
  escribir: (clave, valor) => BD.guardar("ajustes", { clave, valor }),
};

export const ALMACENES = ["registros", "entradas", "gratitud", "ajustes"];

// ---------- Respaldo ----------
export async function exportarTodo() {
  const datos = { app: "refugio-amigo", version: 1, exportado: new Date().toISOString() };
  for (const a of ALMACENES) datos[a] = await BD.todos(a);
  datos.ajustes = datos.ajustes.filter(x => x.clave !== "pin");   // el PIN no viaja en el respaldo
  return datos;
}

export async function importarTodo(datos) {
  if (!datos || datos.app !== "refugio-amigo") throw new Error("Ese archivo no es un respaldo de Refugio Amigo");
  const pin = await BD.obtener("ajustes", "pin");
  for (const a of ALMACENES) {
    if (!Array.isArray(datos[a])) continue;
    await BD.vaciar(a);
    for (const obj of datos[a]) await BD.guardar(a, obj);
  }
  if (pin) await BD.guardar("ajustes", pin);
}

export async function borrarTodo() {
  for (const a of ALMACENES) await BD.vaciar(a);
}
