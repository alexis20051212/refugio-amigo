// Construye la app en www/:
//  1. Copia las pantallas (web/) y lo que comparte con la página web (estilos, fuentes, juegos, sonidos).
//  2. Empaqueta el código de la app (src/) con esbuild.
import { cpSync, mkdirSync, rmSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const www = join(raiz, "www");
const estaticos = join(raiz, "..", "app", "static");

rmSync(www, { recursive: true, force: true });
mkdirSync(join(www, "js"), { recursive: true });
cpSync(join(raiz, "web"), www, { recursive: true });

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
copiar("js/juegos.js", "js/juegos.js");
copiar("js/juegos-mas.js", "js/juegos-mas.js");
copiar("js/jardin.js", "js/jardin.js");
copiar("js/rueda.js", "js/rueda.js");
copiar("img/logo-128.png", "img/logo-128.png");
copiar("img/logo-512.png", "img/logo.png");
copiar("vendor/chart.umd.js", "js/chart.umd.js");
copiar("icons/icono-512.png", "img/icono.png");

// Las pantallas de juegos y la rueda son las mismas que usa la página web
const plantillas = join(raiz, "..", "app", "templates");
const indice = join(www, "index.html");
let html = readFileSync(indice, "utf8");
for (const [marca, archivo] of [["<!--JUEGOS-->", "_juegos.html"], ["<!--RUEDA-->", "_rueda.html"]]) {
  const parcial = readFileSync(join(plantillas, archivo), "utf8");
  if (parcial.includes("{%") || parcial.includes("{{")) throw new Error(`${archivo} no debe usar Jinja: lo comparte la app`);
  html = html.replace(marca, parcial);
}
writeFileSync(indice, html);

await build({
  entryPoints: [join(raiz, "src", "main.js")],
  bundle: true,
  format: "iife",
  target: ["chrome90"],
  minify: true,
  sourcemap: false,
  outfile: join(www, "js", "app.js"),
  external: ["html2canvas", "dompurify", "canvg"],
  logLevel: "warning",
});
console.log("www/ listo");
