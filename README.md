# Refugio Amigo

Página web de apoyo emocional. Sirve para escribir un diario, registrar cómo te sientes, relajarte con sonidos y videos, y aprender a manejar tus emociones.

**Tecnologías:** Python (Flask + SQLite), HTML, CSS y JavaScript.

## Cómo correrlo
```bash
python -m venv .venv
# Windows: .venv\Scripts\activate    |    Mac/Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env               # Mac/Linux: cp .env.example .env
python run.py
```
Abre http://127.0.0.1:5000 y crea tu cuenta.

Para correr las pruebas automáticas: `python -m pytest -v` (son 25 pruebas).

## Funciones
- **Cuenta propia:** registro, inicio de sesión y recuperación de contraseña por correo.
- **Pregunta diaria:** al abrir la página te pregunta "¿Cómo te sientes hoy?" y eliges entre 10 emociones:
  - Feliz, enamorado, emocionado, tranquilo, cansado
  - Confundido, ansioso, triste, asustado, enojado
- **Diario privado:** cada persona solo ve sus propias notas.
- **Perfil:**
  - Foto de perfil, nombre y una frase sobre ti.
  - Estadísticas de tus registros.
  - Gráfica de cómo cambia tu ánimo en 7, 30 o 90 días.
  - Calendario con la emoción de cada día. Al tocar un día ves lo que sentiste y lo que escribiste.
- **Medita y relájate:**
  - Videos de YouTube y Pixabay.
  - Sonidos de Freesound.
  - Un mezclador de sonidos que funciona sin internet.
- **4 mini juegos** y una **guía para manejar cada emoción**.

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
│   │   ├── auth_service.py         registro, login, bloqueo, recuperación
│   │   ├── politica_password.py    reglas de contraseñas seguras
│   │   ├── correo.py               envío de correos
│   │   ├── emociones_service.py    historial y tendencia
│   │   ├── fotos_service.py        fotos de perfil seguras
│   │   └── proveedores_media.py    YouTube, Freesound, Pixabay
│   ├── rutas/                  Blueprints: un archivo por módulo
│   ├── templates/              HTML (Jinja)
│   └── static/                 CSS, JS y Chart.js local
└── tests/test_seguridad.py     Pruebas automáticas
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
| **Module (JS)** | `password.js` (`ContrasenaSegura`) | Encapsular el medidor y el generador de contraseñas. |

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
