# Publicar Refugio Amigo gratis (PythonAnywhere)

Guía paso a paso para que la página quede en internet en
`https://TU_USUARIO.pythonanywhere.com`, con HTTPS, correos, recordatorios y respaldos diarios.
Todo es gratis. Tiempo aproximado: 30–40 minutos.

## Qué incluye el plan gratis (y qué no)

| Sí | No / límites |
|---|---|
| 1 página web con HTTPS | Dominio propio (solo `usuario.pythonanywhere.com`) |
| 512 MB de disco (la base de datos SQLite se queda guardada) | Procesos siempre encendidos → por eso usamos el cron de GitHub |
| Correo por Gmail (smtp.gmail.com, puerto 587) | Otros servidores de correo |
| Internet de salida solo a una lista permitida (incluye YouTube/Google) | Freesound, Pixabay y Have I Been Pwned podrían no estar en la lista (ver paso 9) |

**Importante:** en la cuenta gratis la página se apaga si no la renuevas. Entra cada mes a
la pestaña **Web** y pulsa el botón **"Run until … from today"**. PythonAnywhere te manda un correo antes.

---

## 1. Crear la cuenta

1. Entra a <https://www.pythonanywhere.com> → **Pricing & signup** → **Create a Beginner account**.
2. El nombre de usuario será parte de tu dirección (por ejemplo `refugioamigo` → `refugioamigo.pythonanywhere.com`).

## 2. Descargar el código

En **Consoles → Bash**:

```bash
git clone https://github.com/alexis20051212/refugio-amigo.git
cd refugio-amigo
python3 --version   # anota la versión, la usarás en el paso 5
```

## 3. Crear el entorno virtual e instalar

```bash
mkvirtualenv refugio --python=python3.13   # usa la versión que te mostró el paso 2
pip install -r requirements.txt
```

## 4. Crear el archivo `.env`

```bash
cp .env.produccion.ejemplo .env
python -c "import secrets; print(secrets.token_hex(32))"   # cópialo en SECRET_KEY
python -c "import secrets; print(secrets.token_hex(32))"   # cópialo en TAREAS_TOKEN y guárdalo para el paso 8
nano .env
```

Llena cada valor (Ctrl+O para guardar, Ctrl+X para salir). Usa **llaves y contraseña de aplicación nuevas**:
las anteriores aparecieron en conversaciones y deben rotarse.

## 5. Crear la aplicación web

1. Pestaña **Web → Add a new web app → Next**.
2. Elige **Manual configuration** (no "Flask") y la misma versión de Python del paso 2.
3. En **Virtualenv** escribe `refugio` y confirma.
4. Abre el enlace del **WSGI configuration file**, borra todo y pega:

```python
import sys
sys.path.insert(0, "/home/TU_USUARIO/refugio-amigo")
from wsgi import application
```

## 6. Archivos estáticos y HTTPS

En la misma pestaña **Web**:

- **Static files** → URL `/static/` → Directory `/home/TU_USUARIO/refugio-amigo/app/static`
- **Security** → activa **Force HTTPS**.
- Pulsa el botón verde **Reload**.

Abre `https://TU_USUARIO.pythonanywhere.com`. Si sale un error, mira el **Error log** en la pestaña Web.

## 7. Crear tu cuenta de administrador

Regístrate en la página con el correo que pusiste en `ADMIN_CORREOS`, confirma tu correo y entra a `/admin`.

## 8. Recordatorios y respaldos automáticos (GitHub Actions)

El servidor gratis no puede tener tareas encendidas siempre, así que GitHub llama a la página cada 15 minutos.

1. En GitHub: repositorio → **Settings → Secrets and variables → Actions → New repository secret**.
2. Crea dos secretos:
   - `URL_SITIO` = `https://TU_USUARIO.pythonanywhere.com`
   - `TAREAS_TOKEN` = el mismo valor que pusiste en el `.env`
3. Ve a **Actions → Tareas programadas → Run workflow** para probar. Debe terminar en verde.

Cada llamada manda los recordatorios pendientes, avisa de las cartas listas y hace un respaldo
diario de la base de datos en `instance/respaldos/` (se guardan los últimos 7 días).

> GitHub puede retrasar unos minutos los cron, así que un recordatorio de las 8:00 puede llegar a las 8:10.

## 9. Sonidos, imágenes y Have I Been Pwned

La cuenta gratis solo puede conectarse a sitios de una lista permitida. YouTube (googleapis.com) sí está.
Si Freesound, Pixabay o `api.pwnedpasswords.com` no están:

- La página **sigue funcionando**: esas búsquedas simplemente no muestran resultados.
- Puedes pedir que los agreguen en <https://help.pythonanywhere.com/pages/RequestingAllowlistAdditions/>
  (necesitan que sean APIs públicas con documentación; las tres lo son).
- Mientras tanto, pon `VERIFICAR_FILTRACIONES=0` en el `.env` para que el registro no espere a ese servicio.

## 10. Que la app del celular se conecte

En la app: **Perfil → Sincronizar con mi cuenta** y escribe `https://TU_USUARIO.pythonanywhere.com`.

## 11. Opcional: avisos si la página se cae

Crea un monitor gratis en <https://uptimerobot.com> que revise tu dirección cada 5 minutos y te mande correo.

---

## Actualizar la página después de cambios

```bash
cd ~/refugio-amigo
git pull
workon refugio
pip install -r requirements.txt
```

Luego **Web → Reload**. Las tablas nuevas se crean solas al arrancar.

## Recuperar un respaldo

```bash
cd ~/refugio-amigo/instance
ls respaldos/
cp refugio.db refugio-antes-de-recuperar.db
cp respaldos/refugio-AAAA-MM-DD.db refugio.db
```

Luego **Web → Reload**. Descarga de vez en cuando un respaldo a tu computadora desde la pestaña **Files**.

## Lista final antes de compartir la página

- [ ] `.env` con `ENTORNO=produccion`, `SECRET_KEY` y `TAREAS_TOKEN` nuevos
- [ ] Llaves de API y contraseña de aplicación de Gmail **rotadas**
- [ ] Force HTTPS activado
- [ ] El workflow "Tareas programadas" termina en verde
- [ ] Probaste: registrarte, confirmar correo, recuperar contraseña, descargar datos y borrar cuenta
- [ ] Recordatorio en tu calendario para renovar la página cada mes
