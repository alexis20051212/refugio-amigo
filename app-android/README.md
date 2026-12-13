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
  - Mezclador de sonidos (lluvia, olas, viento, cuenco, ruido marrón, melodía) generados en el celular, con temporizador.
  - Técnica 5-4-3-2-1.
  - Guía de emociones y botón para llamar a la Línea de la Vida.
- **6 juegos:** globo de respiración, ¿qué emoción es?, suelta preocupaciones, memorama, jardín emocional y rueda de emociones.
- **Perfil:**
  - Foto, nombre y frase.
  - Estadísticas, racha con medallas y gráfica de ánimo (7, 30 y 90 días).
  - Distribución de emociones y calendario con el detalle de cada día.
  - **PDF del mes:** se crea en el celular y se comparte o guarda.
- **Recordatorio diario** con **notificación nativa de Android**: solo llega los días en que todavía no registras tu emoción.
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
python -c "import json; from app.datos.emociones import EMOCIONES, ETIQUETAS, MEDALLAS; json.dump({'emociones': EMOCIONES, 'etiquetas': ETIQUETAS, 'medallas': MEDALLAS}, open('app-android/src/datos.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)"
```
