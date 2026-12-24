# Refugio Amigo

[![Pruebas](https://github.com/alexis20051212/refugio-amigo/actions/workflows/pruebas.yml/badge.svg)](https://github.com/alexis20051212/refugio-amigo/actions/workflows/pruebas.yml)
[![App Android](https://github.com/alexis20051212/refugio-amigo/actions/workflows/android.yml/badge.svg)](https://github.com/alexis20051212/refugio-amigo/actions/workflows/android.yml)

Página web de apoyo emocional. Sirve para escribir un diario, registrar cómo te sientes, relajarte con sonidos y videos, y aprender a manejar tus emociones.

**Tecnologías:** Python (Flask + SQLite), HTML, CSS y JavaScript.

## Publicarlo en internet
La página está lista para producción en **PythonAnywhere (gratis)**. Sigue la guía paso a paso en
[DESPLIEGUE.md](DESPLIEGUE.md). Incluye HTTPS, correos por Gmail, recordatorios y respaldos diarios con
GitHub Actions, aviso de privacidad, términos de uso y opciones para descargar tus datos y borrar tu cuenta.

## Cómo correrlo
```bash
python -m venv .venv
# Windows: .venv\Scripts\activate    |    Mac/Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env               # Mac/Linux: cp .env.example .env
python run.py
```
Abre http://127.0.0.1:5000 y crea tu cuenta.

Para correr las pruebas automáticas: `python -m pytest -v`. Las pruebas de pantallas (con navegador) necesitan además:
```bash
pip install -r requirements-pruebas.txt
python -m playwright install chromium
cd app-android && npm install && npm run build && cd ..
python -m pytest -v
```

## Funciones

### Para el usuario
- **Cuenta propia:**
  - Registro con **verificación de correo**: sin confirmar el correo no se puede usar la página.
  - Inicio de sesión y recuperación de contraseña por correo.
- **Pregunta diaria:** al abrir la página te pregunta "¿Cómo te sientes hoy?" y eliges entre 10 emociones.
- **Recordatorio diario:** a la hora que elijas, si ese día todavía no registras tu emoción. Hay dos formas:
  - **Por correo:** llega aunque no tengas la página abierta.
  - **Notificación en el dispositivo:** aparece cuando la página o la app instalada están abiertas.
- **Racha:** "Llevas 7 días registrando tus emociones", con medallas a los 3, 7 y 30 días seguidos.
- **Diario privado:**
  - Etiquetas: escuela, familia, amigos, pareja, salud, trabajo, yo.
  - **Buscador** por palabra, etiqueta y rango de fechas. Resalta la palabra encontrada.
- **3 cosas buenas de hoy:** una sección de gratitud. En un día bajo (por ejemplo, si registras tristeza), la página te muestra algo bueno que escribiste antes.
- **Perfil:**
  - Foto de perfil.
  - Gráfica de cómo cambia tu ánimo.
  - Calendario con lo que sentiste, lo que escribiste y tus cosas buenas de cada día.
- **Exportar a PDF:** tu historial de un mes (resumen, emociones, notas y gratitud), por ejemplo para llevarlo a tu psicólogo.
- **Cuídate hoy:**
  - **Reto de autocuidado diario** (tomar agua, caminar 10 minutos, mandarle un mensaje a un amigo…). Se puede cambiar 2 veces al día y da **medallas** a los 1, 7, 21 y 50 retos cumplidos.
  - **Cartas a tu yo del futuro:** escribes una carta que solo se puede abrir en 1, 3 o 6 meses. La página no muestra el texto antes de tiempo y, cuando llega el día, te avisa por correo (sin incluir el texto).
- **Tu semana (resumen automático):** "Esta semana tu ánimo estuvo mejor que la semana pasada", cuántos días registraste, la emoción más frecuente, qué días de la semana suelen ser más difíciles, retos cumplidos y cosas buenas.
- **Lo que dicen tus notas:** relaciona las etiquetas del diario con tus emociones, por ejemplo "Cuando escribes sobre escuela, sueles sentirte ansioso".
- **Modo oscuro** con los mismos colores suaves. Respeta el tema de tu dispositivo y se puede cambiar con un botón.

### Para relajarse
- Videos de YouTube y Pixabay, sonidos de Freesound y un mezclador de sonidos que funciona sin internet.
- **20 juegos para relajarte** (sin puntos ni prisa, con sonidos suaves que se pueden apagar):
  - **Estanque zen:** tocas el agua, salen ondas con notas musicales y los peces koi se acercan.
  - **Jardín de arena:** rastrillas la arena con el dedo, pones piedras y alisas todo.
  - **Mandala mágico:** cada trazo se repite en espejo. Se puede guardar como imagen.
  - **Constelaciones:** unes estrellas y la app le pone nombre a tu constelación.
  - **Linternas al cielo:** escribes un deseo o algo que quieras soltar y lo dejas volar.
  - **Plástico de burbujas:** revientas burbujas una por una o pasando el dedo.
  - **Ventana con lluvia:** limpias el vidrio empañado con el dedo mientras se escucha la lluvia.
  - **Carillón de viento:** tubos que suenan al tocarlos y con la brisa.
  - **Luciérnagas:** siguen tu dedo en un prado de noche.
  - **Arena de colores:** dejas caer arena que forma capas de colores.
  - **Gotas de tinta:** gotas que se extienden como acuarela. Se puede guardar como imagen.
  - **Arpa de luz:** cuerdas que suenan al deslizar el dedo; también puede tocar sola.
  - **Bola de nieve:** la agitas y la nieve cae despacio sobre una casita.
  - **Ordena los colores:** cambias cuadros de lugar hasta armar un degradado.
  - **Pompas de jabón:** soplas pompas con el dedo y las revientas.
  - **Ola de péndulos:** péndulos que forman olas y figuras para solo mirar.
  - **Espirógrafo:** figuras hechas con engranes que se dibujan solas.
  - **Escribe en la arena:** escribes algo que quieras soltar y las olas lo borran.
  - **Memoria tranquila:** encuentras parejas de cartas sin reloj.
  - **Prado de flores:** plantas flores que crecen y se mueven con el viento.
  - **Tu planta:** crece con cada día que registras tus emociones.
- **Rueda de emociones** dentro de la guía: 18 emociones específicas para aprender a ponerle nombre a lo que sientes.

### Técnico
- **App instalable (PWA):**
  - Se instala en el celular o la computadora.
  - **Sin internet** muestra una página con el globo de respiración, sonidos relajantes y la técnica 5-4-3-2-1.
- **Panel de administrador** (`/admin`):
  - Solo con estadísticas **anónimas**: usuarios, actividad, emociones que predominan, ánimo promedio y horas de registro.
  - Nunca muestra notas ni datos de una persona.
- **Pruebas automáticas en GitHub Actions** en cada cambio:
  - 60 pruebas del servidor (seguridad, retos, cartas, resumen, sincronización y migraciones).
  - Una prueba que comprueba que la app del celular y la web calculan **exactamente las mismas frases** con los mismos datos.
  - 12 pruebas de pantallas con Playwright: registro, diario, retos, cartas, perfil, los 20 juegos, la app del celular, el teclado y la accesibilidad.
- **Accesibilidad (WCAG 2.1 AA):**
  - Revisada con axe-core en tema claro y oscuro, sin errores.
  - Contraste de colores de 4.5:1 o más.
  - Etiquetas para lectores de pantalla y enlace "Saltar al contenido".
  - Contorno visible al navegar con el teclado. Las ventanas reciben el foco al abrirse y lo devuelven al cerrarse.

### Funciona sin internet
- La página y la app instalable abren **sin conexión** con la última copia de tus datos.
- Lo que escribes sin internet (notas, emociones y cosas buenas) se guarda en tu dispositivo. Aparece como **"Sin enviar"** y **se envía solo** cuando vuelve la conexión, **con la hora en que lo escribiste**.
- Un aviso abajo te dice si estás sin conexión y cuántos cambios faltan por enviar.
- Las fuentes vienen dentro del proyecto. Ya no se descargan de Google.
- Al **cerrar sesión** se borra lo guardado en ese dispositivo. Si quedan cambios sin enviar, te pregunta antes.
- Lo que necesita internet sí o sí: videos y sonidos de las APIs, cambiar la contraseña, la foto de perfil y exportar a PDF.

### App nativa para Android
Está en la carpeta [`app-android/`](app-android/README.md), hecha con Capacitor. **Funciona sola en el celular**: no necesita este servidor, ni túnel, ni internet. Sus datos se guardan en el teléfono, el recordatorio es una notificación nativa, el PDF se crea en el celular, y tiene PIN y respaldo. GitHub compila el **APK automáticamente** y lo publica en **Releases**.

**Sincronización opcional con la cuenta web:** en la app, en *Perfil → Sincronizar con mi cuenta*, escribe la dirección de la página (con https, por ejemplo la del túnel), tu correo y tu contraseña. Desde ese momento, el diario, las emociones, las cosas buenas, los retos y las cartas son los mismos en el celular y en la web:
- Se sincroniza al abrir la app, al volver a ella y unos segundos después de cada cambio.
- Si algo se cambió en los dos lados, gana el cambio más reciente.
- Lo que borras en un lado se borra en el otro.
- En la web, en tu perfil, ves los celulares conectados y puedes desconectarlos.

### Configuración nueva en `.env`
| Variable | Para qué |
|---|---|
| `VERIFICAR_CORREO=1` | Pide confirmar el correo al registrarse. |
| `ADMIN_CORREOS=tu@correo.com` | Correos que pueden entrar al panel de administrador (separados por coma). |
| `RECORDATORIOS_ACTIVOS=1` | Activa el envío del recordatorio diario por correo. |

**¿No llega el recordatorio?** Ejecuta `python revisar_recordatorios.py`. Te dice, cuenta por cuenta, por qué no se envió. Con `python revisar_recordatorios.py --probar tu@correo.com` manda uno de prueba al instante.

Al actualizar desde una versión anterior **no se pierden datos**:
- La base de datos recibe las columnas nuevas automáticamente.
- Las cuentas que ya existían quedan como verificadas.

---

## Arquitectura y patrones de diseño

```
refugio-amigo/
├── run.py                      Punto de entrada
├── config.py                   Configuración por entorno
├── app/
│   ├── __init__.py             Application Factory: create_app()
│   ├── db.py                   Conexión a SQLite (una por petición)
│   ├── repositorios.py         Repository: todo el SQL
│   ├── seguridad.py            CSRF, límites, sesiones, cabeceras
│   ├── datos/emociones.py      Catálogo de emociones
│   ├── servicios/              Service Layer: lógica de negocio
│   │   ├── auth_service.py         registro, verificación, login, bloqueo, recuperación
│   │   ├── recordatorios.py        recordatorio diario (hilo en segundo plano)
│   │   ├── pdf_service.py          exportar el historial a PDF
│   │   ├── politica_password.py    reglas de contraseñas seguras
│   │   ├── correo.py               envío de correos
│   │   ├── emociones_service.py    historial y tendencia
│   │   ├── fotos_service.py        fotos de perfil seguras
│   │   └── proveedores_media.py    YouTube, Freesound, Pixabay
│   ├── rutas/                  Blueprints: un archivo por módulo
│   ├── templates/              HTML (Jinja)
│   └── static/                 CSS, JS, fuentes, íconos y Chart.js local
├── app-android/                App nativa Android (Capacitor)
├── .github/workflows/          Compila el APK en GitHub
└── tests/                      Pruebas automáticas (seguridad y funciones)
```

| Patrón | Dónde | Para qué |
|---|---|---|
| **Application Factory** | `app/__init__.py` | Crear la app con distinta configuración (desarrollo, producción, pruebas). |
| **Blueprints (modular)** | `app/rutas/` | Separar la app en módulos: cuentas, diario, emociones, perfil y medios. |
| **Repository** | `repositorios.py` | Aislar el SQL. Las rutas no saben que existe SQLite. |
| **Service Layer** | `servicios/` | Poner la lógica de negocio fuera de las rutas. |
| **Strategy** | `politica_password.py`, `correo.py` | Cada regla de contraseña es una clase. El correo se envía por SMTP o por consola. |
| **Adapter** | `proveedores_media.py` | Convertir la respuesta de cada API a un mismo formato. |
| **Factory** | `crear_enviador()`, `crear_proveedores()` | Elegir qué clase usar según la configuración. |
| **Decorator** | `@login_requerido`, `@limitar()` | Agregar seguridad a una ruta sin tocar su código. |
| **Module (JS)** | `password.js`, `pwa.js` | Encapsular el medidor de contraseñas y el recordatorio del navegador. |
| **Observer** | eventos `racha`, `tema-cambiado` y `pendientes-enviados` | El jardín, las gráficas y el diario se actualizan solos. |
| **Strategy (juegos)** | `juegos.js` | Cada juego tiene la misma forma; el bucle de animación solo dibuja el que está a la vista. |
| **Outbox (bandeja de salida)** | `sinconexion.js` | Guardar en IndexedDB lo escrito sin internet y enviarlo después. |
| **Estrategias de caché** | `sw.js` | Internet primero para datos y páginas; caché primero para archivos estáticos. |

---

## Seguridad

### Contraseñas
- **Política estricta:**
  - Mínimo 12 caracteres, con mayúscula, minúscula, número y símbolo.
  - Sin 3 caracteres repetidos seguidos ni secuencias como `1234` o `qwer`.
  - No puede ser una contraseña común ni contener tu nombre o tu correo.
- **Have I Been Pwned (opcional):** revisa si la contraseña apareció en filtraciones de datos. Usa k-anonimato: solo envía 5 caracteres del hash, así que la contraseña nunca sale del servidor.
- **Ayuda en el navegador:**
  - Un medidor de fuerza con las reglas en vivo.
  - Un botón que **genera contraseñas seguras** con `crypto.getRandomValues`.
- **Almacenamiento:** se guardan con hash **scrypt** con sal única. Nunca se guarda la contraseña en texto.

### Cuentas
- **Bloqueo temporal:** después de 5 intentos fallidos, la cuenta se bloquea 15 minutos.
- **Sin pistas para atacantes:** el mensaje de error es el mismo si el correo existe o no. También se calcula un hash de relleno, así el tiempo de respuesta no revela qué correos están registrados.
- **Cambiar la contraseña** (o restablecerla) cierra la sesión en los demás dispositivos.

### Recuperación de contraseña
1. Pides el enlace con tu correo. La respuesta es la misma aunque el correo no tenga cuenta.
2. Se crea un token aleatorio de 256 bits. En la base de datos se guarda **solo su hash SHA-256**.
3. El enlace **vence en 30 minutos**, **se usa una sola vez**, y al pedir otro se anula el anterior.
4. La página del enlace no envía la URL a otros sitios (`no-referrer`).

Sin SMTP configurado, el enlace aparece en la terminal, lo cual es útil para probar. Para mandar correos reales con Gmail:
- Activa la verificación en 2 pasos en tu cuenta de Google.
- Crea una "contraseña de aplicación".
- Ponla en `SMTP_PASSWORD`.

### La aplicación web
- **CSRF:** cada sesión tiene un token, y todo `POST`/`PUT`/`DELETE` lo debe enviar (cabecera `X-CSRF-Token`). Cerrar sesión también es un POST protegido.
- **Cookies:** `HttpOnly` y `SameSite=Lax`. También `Secure` cuando usas HTTPS (`COOKIE_SEGURA=1`). La sesión se renueva al iniciar sesión, lo que evita la fijación de sesión.
- **Límite de peticiones por IP:**

  | Acción | Límite |
  |---|---|
  | Iniciar sesión | 10 cada 5 min |
  | Recuperar contraseña | 3 cada 15 min |
  | Crear cuenta | 5 por hora |

- **Cabeceras HTTP:**

  | Cabecera | Qué hace |
  |---|---|
  | Content-Security-Policy | Solo permite scripts propios. |
  | X-Frame-Options: DENY | Evita que metan la página en un marco (clickjacking). |
  | X-Content-Type-Options: nosniff | El navegador no adivina el tipo de los archivos. |
  | Referrer-Policy, Permissions-Policy | Limitan qué información y qué permisos se comparten. |
  | Strict-Transport-Security | Obliga a usar HTTPS (se envía cuando la página ya usa HTTPS). |
  | Cache-Control: no-store | No guarda en caché los datos personales. |

- **Inyección SQL:** todas las consultas usan parámetros.
- **XSS:** el texto del usuario se escapa antes de mostrarse y la CSP bloquea scripts inyectados.
- **Datos aislados:** cada consulta filtra por `usuario_id`, así que nadie puede ver ni borrar notas ajenas (hay una prueba de esto).
- **Fotos:**
  - Pillow comprueba que sea una imagen real y limita su tamaño en píxeles.
  - Se recortan a 400×400 y se **borran los metadatos EXIF**, incluida la ubicación GPS.
  - Se guardan con nombre aleatorio **fuera de `/static`**, y solo su dueño puede verlas.
- **Claves de APIs:** viven en `.env` y nunca llegan al navegador.
- **Verificación de correo:**
  - Token de un solo uso que dura 24 horas. Se guarda solo su hash.
  - Restablecer la contraseña desde el correo también cuenta como verificación.
- **Panel de administrador:**
  - Solo para los correos de `ADMIN_CORREOS`. A los demás les responde "no existe" (404), para no revelar que la ruta existe.
  - Solo da conteos y promedios.
- **Sin conexión:**
  - Las copias de páginas y datos se guardan solo en el dispositivo de cada quien, y se borran al cerrar sesión.
  - Lo escrito sin internet se envía con un token CSRF nuevo.
  - El servidor solo acepta fechas de los últimos 7 días y nunca del futuro.
- **PDF:** el texto del usuario se escapa antes de ponerlo en el documento.
- **Sincronización con la app:**
  - La app recibe un **token** al conectarse. El servidor guarda solo su hash y la contraseña nunca se guarda en el celular.
  - El token va en la cabecera `Authorization: Bearer` (no usa la cookie). Por eso esas rutas no necesitan CSRF, y CORS solo permite el origen de la app.
  - Todo lo que manda la app se valida (emociones, etiquetas, tamaños, fechas e identificadores), y los nombres de tablas nunca salen de lo que manda la app.
  - Un reloj adelantado no puede "ganar" siempre: las fechas del futuro se recortan a la hora actual.
  - **Cambiar la contraseña desconecta todos los celulares.**
- **Cartas al futuro:** la página no entrega el texto antes del día elegido (solo la app conectada de la misma persona lo recibe, para poder abrirla sin internet ese día), y el correo de aviso no lo incluye.
- **Registro de eventos de seguridad:**
  - Se anotan los intentos fallidos, los bloqueos y las recuperaciones.
  - Nunca se anotan contraseñas.

### Para publicarla en internet
1. En `.env`, pon `ENTORNO=produccion`, una `SECRET_KEY` larga y `COOKIE_SEGURA=1`.
2. Sírvela con HTTPS. Por ejemplo, Cloudflare Tunnel ya da HTTPS.
3. Usa un servidor de producción: `pip install waitress` y luego `waitress-serve --port=5000 run:app`.
4. Haz respaldos de la carpeta `instance/`, donde están la base de datos y las fotos.

---

> Esta página es un apoyo y no sustituye la ayuda de un profesional. En México, la Línea de la Vida atiende gratis las 24 horas en el **800 911 2000**.
