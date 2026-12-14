# Refugio Amigo para Android (app nativa)

App de Android hecha con **Capacitor 9**. **Funciona sola en el celular:** no necesita el servidor de Python, ni Cloudflare Tunnel, ni internet.

## Qué incluye
- **Inicio:** saludo, racha, frase amiga, respirar 1 minuto y el termómetro con las 10 emociones (con consejos).
- **Pregunta diaria** al abrir: "¿Cómo te sientes hoy?".
- **Diario:**
  - Notas con emoción y etiquetas.
  - Buscador por palabra, etiqueta y fechas.
  - Botón "Soltar".
- **Cosas buenas:** 3 cosas buenas de hoy. En un día difícil la app te recuerda algo bueno que escribiste antes.
- **Calma:**
  - **Videos para meditar** de YouTube, por tema: guiada, respiración, ansiedad, dormir, música y naturaleza.
    - Con tu clave de YouTube (se pega en Perfil y se guarda solo en el celular), se buscan y se ven dentro de la app.
    - Sin clave, se abren en la app de YouTube.
    - Necesitan internet.
  - Mezclador de sonidos (lluvia, olas, viento, cuenco, ruido marrón, melodía) generados en el celular, con temporizador.
  - Técnica 5-4-3-2-1.
  - Guía de emociones y botón para llamar a la Línea de la Vida.
- **Juegos para relajarte:** 20 juegos (estanque zen, jardín de arena, mandala, constelaciones, linternas, burbujas, lluvia, carillón, luciérnagas, arena de colores, tinta, arpa, bola de nieve, ordena los colores, pompas de jabón, péndulos, espirógrafo, escribe en la arena, memoria y prado de flores) y tu planta. Son los mismos archivos que usa la web (`app/templates/_juegos.html`, `app/static/js/juegos.js` y `app/static/js/juegos-mas.js`).
- **Rueda de emociones** dentro de la guía.
- **Reto de autocuidado del día** en Inicio, con medallas. El reto propuesto es el mismo que en la web ese día.
- **Cartas a tu yo del futuro** (Diario → Cartas): se abren en 1, 3 o 6 meses y llega una notificación ese día a las 10:00.
- **Tu semana y Lo que dicen tus notas** en Perfil: el resumen automático y la relación entre etiquetas y emociones (misma lógica que la web, en `src/analisis.js`).
- **Sincronizar con mi cuenta (opcional):** en Perfil, con la dirección https de la página, tu correo y tu contraseña. Sin conectarla, la app sigue funcionando sola (`src/sync.js`).
- **Perfil:**
  - Foto, nombre y frase.
  - Estadísticas, racha con medallas y gráfica de ánimo (7, 30 y 90 días).
  - Distribución de emociones y calendario con el detalle de cada día.
  - **PDF del mes:** se crea en el celular y se comparte o guarda.
- **Recordatorio diario** con **notificación nativa de Android**: solo llega los días en que todavía no registras tu emoción.
  - Usa un canal de notificaciones propio con prioridad alta.
  - Pide el permiso "Alarmas y recordatorios" (Android 12+) para que llegue a la hora exacta.
  - Muestra cuándo llega el siguiente y si falta algún permiso.
  - Tiene un botón **Probar notificación**, que la manda en 5 segundos.

### Si el recordatorio no llega
1. Toca **Probar notificación** en Perfil. Si no aparece, las notificaciones están bloqueadas: Ajustes del celular → Apps → Refugio Amigo → Notificaciones.
2. Si aparece un aviso sobre alarmas exactas, toca **Permitir alarmas exactas** y activa el permiso.
3. En Xiaomi, Huawei, Oppo o Samsung, quita la optimización de batería: Ajustes → Batería → Refugio Amigo → **Sin restricciones**. Si no, el sistema puede cancelar las notificaciones programadas.
4. Recuerda: si ese día ya registraste tu emoción, el recordatorio de hoy no se envía.
- **Privacidad:**
  - Todo se guarda solo en el celular.
  - **PIN** opcional para abrir la app. Se pide al abrirla y al volver después de 1 minuto.
  - **Respaldo:** guardar y cargar una copia (archivo `.json`) para pasar tus datos a otro celular.
  - Borrar todo.
- **Modo oscuro** y botón atrás de Android.

## Seguridad
- **PIN:** nunca se guarda. Se guarda un hash **PBKDF2-SHA256 (150 000 vueltas) con sal aleatoria**, y se compara sin atajos. Si lo olvidas, la única opción es borrar los datos: así nadie puede saltárselo.
- **Datos:** viven en el almacenamiento privado de la app (IndexedDB dentro del WebView). Otras apps no pueden leerlos.
- **Respaldo:** no incluye el PIN.
- **Foto de perfil:** se recorta a 400×400 con canvas, lo que borra los datos de ubicación (EXIF).
- **Sin rastreo:** la app no se conecta a internet ni usa servicios de terceros. Tiene una política de seguridad de contenido (CSP) que solo permite sus propios scripts.

## Descargar el APK
GitHub la compila sola cada vez que subes cambios:
1. Repositorio → **Releases** → la versión más reciente → **refugio-amigo.apk**.
2. Ábrelo en tu celular Android. Si lo pide, permite instalar apps de esa fuente.

También desde **Actions → App Android (APK) → Run workflow**.

## Arquitectura
| Archivo | Para qué |
|---|---|
| `web/index.html` | Todas las pantallas (pestañas, modales, bloqueo). |
| `src/main.js` | Conecta las pantallas con los datos. |
| `src/db.js` | **Repository** sobre IndexedDB (registros, entradas, gratitud y ajustes). |
| `src/logica.js` | Racha, historial, gráfica y buscador (la misma lógica que el backend de Python, en JavaScript). |
| `src/nativo.js` | **Adapter** de Capacitor: notificaciones, archivos, compartir y botón atrás. En el navegador usa alternativas web. |
| `src/pin.js` | PIN con PBKDF2 (WebCrypto). |
| `src/pdf.js` | PDF del mes con jsPDF. |
| `src/datos.json` | Catálogo de emociones exportado de `app/datos/emociones.py` (una sola fuente). |
| `scripts/build.mjs` | Copia estilos, fuentes y juegos de la página web y empaqueta `src/` con esbuild. |

Los estilos, los juegos y el mezclador de sonidos son **los mismos archivos** que usa la página web. Si los mejoras en la web, la app se actualiza al compilar.

## Compilar en tu computadora (opcional)
Necesitas **Node 24+** y **Android Studio** (trae Java 21).
```bash
cd app-android
npm install
npm run build
npx cap add android                       # solo la primera vez
copy res\drawable\ic_stat_refugio.xml android\app\src\main\res\drawable\
npx capacitor-assets generate --android
npx cap sync android
npx cap open android                      # Build → Build APK(s)
```
Para probarla en el navegador sin celular: `npx serve www` o abre `www/index.html` con un servidor local. Las notificaciones solo funcionan en Android.

## Si cambias las emociones
Después de editar `app/datos/emociones.py`, vuelve a exportarlas desde la carpeta principal del proyecto:
```bash
python exportar_datos_app.py
```
