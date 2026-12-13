// ============ PIN para abrir la app ============
// El PIN nunca se guarda: se guarda un hash PBKDF2 (SHA-256, 150 000 vueltas) con sal aleatoria.
import { Ajustes } from "./db.js";

const VUELTAS = 150000;
const aB64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const deB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function derivar(pin, sal) {
  const clave = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  return crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: VUELTAS }, clave, 256);
}

export async function tienePin() {
  return !!(await Ajustes.leer("pin"));
}

export async function guardarPin(pin) {
  if (!/^\d{4,6}$/.test(pin)) throw new Error("El PIN debe tener de 4 a 6 números");
  const sal = crypto.getRandomValues(new Uint8Array(16));
  await Ajustes.escribir("pin", { sal: aB64(sal), hash: aB64(await derivar(pin, sal)), vueltas: VUELTAS });
}

export async function quitarPin() {
  await Ajustes.escribir("pin", null);
}

export async function verificarPin(pin) {
  const guardado = await Ajustes.leer("pin");
  if (!guardado) return true;
  const calculado = aB64(await derivar(pin, deB64(guardado.sal)));
  // comparación sin cortocircuito
  let dif = calculado.length ^ guardado.hash.length;
  for (let i = 0; i < Math.min(calculado.length, guardado.hash.length); i++) dif |= calculado.charCodeAt(i) ^ guardado.hash.charCodeAt(i);
  return dif === 0;
}
