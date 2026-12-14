// ============ Rueda de emociones: conoce emociones más específicas ============
const FAMILIAS = [
  { familia: "Feliz", color: "#F6C85F", emociones: [
    { n: "Orgulloso", d: "Satisfacción por algo que lograste o por quien eres.", e: "Terminaste un proyecto difícil.", c: "Celébralo y anota qué hiciste bien." },
    { n: "Agradecido", d: "Reconocer algo bueno que recibiste.", e: "Un amigo te ayudó sin que se lo pidieras.", c: "Díselo: dar las gracias multiplica el efecto." },
    { n: "Esperanzado", d: "Confianza en que algo bueno puede pasar.", e: "Esperas una respuesta de una empresa.", c: "Haz un paso pequeño que te acerque a eso." } ] },
  { familia: "Tranquilo", color: "#86C9A9", emociones: [
    { n: "Aliviado", d: "Se va una tensión o preocupación.", e: "Pasaste el examen que te preocupaba.", c: "Respira hondo y nota cómo se afloja tu cuerpo." },
    { n: "Satisfecho", d: "Sentir que lo que tienes o hiciste es suficiente.", e: "Una tarde tranquila después de cumplir pendientes.", c: "Disfrútalo sin buscar lo siguiente de inmediato." },
    { n: "En paz", d: "Calma profunda, sin conflicto por dentro.", e: "Caminar sin prisa al atardecer.", c: "Recuerda qué te trajo aquí para volver después." } ] },
  { familia: "Amor", color: "#F2A7BF", emociones: [
    { n: "Cariñoso", d: "Ganas de cuidar y mostrar afecto.", e: "Quieres abrazar a alguien de tu familia.", c: "Exprésalo con palabras o un detalle." },
    { n: "Admirado", d: "Valorar mucho las cualidades de alguien.", e: "Ves cómo alguien enfrenta un reto con valentía.", c: "Díselo: a todos nos gusta saber que inspiramos." },
    { n: "Conectado", d: "Sentirte parte de algo o cercano a alguien.", e: "Una plática larga con tu mejor amigo.", c: "Cuida esos espacios: te recargan." } ] },
  { familia: "Triste", color: "#7FA7D9", emociones: [
    { n: "Nostálgico", d: "Extrañar algo del pasado, con cariño y algo de tristeza.", e: "Ver fotos de cuando eras niño.", c: "Agradece lo vivido y piensa qué de eso puedes traer al presente." },
    { n: "Solo", d: "Sentir que nadie te acompaña o entiende.", e: "Todos tienen planes y tú no.", c: "Manda un mensaje a alguien de confianza, aunque sea corto." },
    { n: "Decepcionado", d: "Algo no salió como esperabas.", e: "No te escogieron para el equipo.", c: "Valida lo que sientes y separa el resultado de tu valor." } ] },
  { familia: "Asustado", color: "#A496CC", emociones: [
    { n: "Inseguro", d: "Dudar de ti o de lo que puedes hacer.", e: "Antes de hablar en público.", c: "Recuerda una vez en que sí pudiste." },
    { n: "Preocupado", d: "Pensar mucho en algo que podría salir mal.", e: "No sabes si te alcanzará el tiempo.", c: "Escribe qué depende de ti y empieza por eso." },
    { n: "Abrumado", d: "Sentir que todo es demasiado al mismo tiempo.", e: "Tienes muchas tareas para el mismo día.", c: "Haz una lista y elige solo una cosa para empezar." } ] },
  { familia: "Enojado", color: "#EA8380", emociones: [
    { n: "Frustrado", d: "Molestia porque algo no sale aunque lo intentas.", e: "El código sigue con errores después de horas.", c: "Toma una pausa de 10 minutos y vuelve con ojos frescos." },
    { n: "Celoso", d: "Miedo a perder algo o a alguien importante.", e: "Tu amigo pasa más tiempo con otra persona.", c: "Habla de lo que necesitas, sin acusar." },
    { n: "Irritado", d: "Enojo pequeño que aparece con facilidad.", e: "Todo te molesta cuando dormiste mal.", c: "Revisa si tienes hambre, sueño o cansancio." } ] },
];
const SEGMENTOS = FAMILIAS.flatMap(f => f.emociones.map(e => ({ ...e, familia: f.familia, color: f.color })));
let giroActual = 0, girando = false;

function dibujarRueda() {
  const svg = document.getElementById("rueda");
  const total = SEGMENTOS.length, ang = 360 / total, R = 150;
  const punto = (a, r) => [Math.cos((a - 90) * Math.PI / 180) * r, Math.sin((a - 90) * Math.PI / 180) * r];
  svg.innerHTML = SEGMENTOS.map((s, i) => {
    const [x1, y1] = punto(i * ang, R), [x2, y2] = punto((i + 1) * ang, R);
    const medio = i * ang + ang / 2;
    const voltear = medio > 180 ? " rotate(180)" : "";
    const tono = i % 3 === 1 ? .75 : i % 3 === 2 ? .55 : .95;
    return `<g class="segmento">
      <path d="M0 0 L${x1.toFixed(2)} ${y1.toFixed(2)} A${R} ${R} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z" fill="${s.color}" fill-opacity="${tono}"/>
      <text transform="rotate(${medio - 90}) translate(92 0)${voltear}" text-anchor="middle" dominant-baseline="middle">${s.n}</text></g>`;
  }).join("") + `<circle r="34" class="rueda-centro"/>`;
}

document.getElementById("girarRueda")?.addEventListener("click", () => {
  if (girando) return;
  girando = true;
  const svg = document.getElementById("rueda");
  const i = Math.floor(Math.random() * SEGMENTOS.length);
  const centro = i * (360 / SEGMENTOS.length) + 180 / SEGMENTOS.length;
  const destino = (360 - centro) % 360;
  giroActual += 360 * 5 + ((destino - (giroActual % 360)) + 360) % 360;
  svg.style.transform = `rotate(${giroActual}deg)`;
  document.getElementById("ruedaResultado").classList.add("oculto");
  setTimeout(() => {
    const s = SEGMENTOS[i];
    const caja = document.getElementById("ruedaResultado");
    caja.style.setProperty("--c", s.color);
    caja.innerHTML = `<p class="rueda-familia">Familia: ${s.familia}</p><h3>${s.n}</h3>
      <p>${s.d}</p><p><strong>Por ejemplo:</strong> ${s.e}</p><p><strong>Qué hacer:</strong> ${s.c}</p>
      <p class="texto-suave">¿Te has sentido así esta semana?</p>`;
    caja.classList.remove("oculto");
    girando = false;
  }, 4200);
});
if (document.getElementById("rueda")) dibujarRueda();
