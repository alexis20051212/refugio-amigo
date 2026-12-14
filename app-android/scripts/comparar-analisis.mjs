// Lee datos (JSON) por la entrada estándar y devuelve lo que calcula src/analisis.js.
// Lo usa tests/test_cuidado.py para comprobar que la app y la web dan los mismos resultados.
import { resumenSemanal, patronesEtiquetas, fnv, retoPropuesto, sumarMeses } from "../src/analisis.js";

let texto = "";
process.stdin.on("data", d => (texto += d));
process.stdin.on("end", () => {
  const e = JSON.parse(texto);
  const registros = e.registros.map(([emocion, fecha]) => ({ emocion, fecha }));
  const entradas = e.entradas.map(([emocion, etiquetas, fecha]) => ({ emocion, etiquetas, fecha }));
  process.stdout.write(JSON.stringify({
    resumen: resumenSemanal(registros, e.retos, e.gratitud, e.hoy).frases,
    patrones: patronesEtiquetas(entradas, registros, e.hoy).map(p => p.frase),
    fnv: e.textos.map(fnv),
    retos: e.textos.map(retoPropuesto),
    meses: e.meses.map(([d, n]) => sumarMeses(d, n)),
  }));
});
