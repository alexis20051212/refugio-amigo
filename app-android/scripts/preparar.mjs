// Copia la pantalla de inicio de la app y los estilos/scripts compartidos de la página web a www/.
// Uso: npm run preparar        (opcional: REFUGIO_URL=https://tu-dominio npm run preparar)
import { cpSync, mkdirSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const web = join(raiz, "web");
const www = join(raiz, "www");
const estaticos = join(raiz, "..", "app", "static");

rmSync(www, { recursive: true, force: true });
mkdirSync(www, { recursive: true });
cpSync(web, www, { recursive: true });

const copiar = (origen, destino) => {
  const o = join(estaticos, origen);
  if (!existsSync(o)) throw new Error(`No se encontró ${o}`);
  mkdirSync(dirname(join(www, destino)), { recursive: true });
  cpSync(o, join(www, destino), { recursive: true });
};
copiar("css/styles.css", "css/styles.css");
copiar("fonts", "fonts");
copiar("js/tema.js", "js/tema.js");
copiar("js/comun.js", "js/comun.js");
copiar("js/audio.js", "js/audio.js");
copiar("icons/icono-512.png", "img/icono.png");

// Dirección predeterminada (se puede cambiar dentro de la app)
const url = (process.env.REFUGIO_URL || "").replace(/\/+$/, "");
writeFileSync(join(www, "config.js"), `window.SERVIDOR_PREDETERMINADO = ${JSON.stringify(url)};\n`);
console.log(`www/ listo${url ? " · dirección predeterminada: " + url : ""}`);
