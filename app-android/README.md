# Refugio Amigo para Android

App nativa de Android hecha con **Capacitor 9** (el mismo motor que usa Ionic).

## Cómo funciona
1. La primera vez, la app te pide la **dirección de tu página**, por ejemplo la que te da Cloudflare Tunnel.
2. Después la abre sola. Si quieres cambiarla, toca **Cambiar dirección** mientras dice "Abriendo tu refugio…".
3. **Sin internet:**
   - Si ya abriste la app antes con conexión, se abre igual. Puedes escribir en tu diario, registrar emociones y guardar tus cosas buenas, y todo se envía solo cuando vuelve la conexión.
   - Si la página no se puede abrir, aparece una pantalla propia de la app con el globo de respiración, sonidos relajantes y la técnica 5-4-3-2-1.

## Descargar el APK (sin instalar nada)
GitHub compila la app automáticamente cada vez que subes cambios.
1. Entra a tu repositorio en GitHub → **Releases** (a la derecha) → la versión más reciente.
2. Descarga **refugio-amigo.apk** en tu celular y ábrelo.
3. Si Android lo pide, permite instalar apps de esa fuente.

También puedes compilarla a mano: pestaña **Actions** → **App Android (APK)** → **Run workflow**. Ahí puedes poner una dirección predeterminada.

## Compilar en tu computadora (opcional)
Necesitas **Node 24+**, **Android Studio** y **Java 21** (viene con Android Studio).

```bash
cd app-android
npm install
npm run preparar          # copia estilos y pantallas a www/
npx cap add android       # solo la primera vez
npx capacitor-assets generate --android   # íconos y pantalla de inicio
npm run android           # abre el proyecto en Android Studio
```
En Android Studio: **Build → Build App Bundle(s) / APK(s) → Build APK(s)**.

## Usar tu propio dominio
La app solo navega a las direcciones permitidas en `capacitor.config.json` → `server.allowNavigation`. Ya incluye `*.trycloudflare.com`, `*.onrender.com` y `*.pythonanywhere.com`. Si publicas tu página en otro dominio, agrégalo ahí (por ejemplo `"refugio.midominio.com"`).

## Archivos
| Archivo | Para qué |
|---|---|
| `capacitor.config.json` | Nombre, identificador (`com.alexis.refugioamigo`), pantalla de error y dominios permitidos. |
| `web/index.html` | Pantalla para conectar la dirección y de arranque. |
| `web/sin-conexion.html` | Pantalla cuando no se puede abrir la página. |
| `scripts/preparar.mjs` | Copia los estilos y scripts de la página web a `www/`. |
| `assets/` | Ícono y pantalla de inicio (se generan todos los tamaños). |
