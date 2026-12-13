"""
Herramienta para revisar el recordatorio diario.

  python revisar_recordatorios.py
      Muestra, por cada cuenta con recordatorio, si hoy le llegaría o por qué no.

  python revisar_recordatorios.py --probar tu@correo.com
      Manda en este momento un recordatorio de prueba a esa cuenta (sin esperar la hora).
"""
import sys
from datetime import datetime

from app import create_app
from app.db import conexion_directa
from app.servicios.auth_service import plantilla_correo
from app.servicios.correo import EnviadorConsola, crear_enviador

app = create_app()
ahora = datetime.now()
hoy = ahora.date().isoformat()
conn = conexion_directa(app)

print()
print(f"Hora de esta computadora: {ahora:%H:%M}")
print(f"Correo: {'SMTP real con ' + app.config['SMTP_HOST'] if app.config['SMTP_HOST'] else 'MODO PRUEBA (se muestra en la terminal)'}")
print(f"Recordatorios automáticos: {'activados' if app.config['RECORDATORIOS_ACTIVOS'] else 'DESACTIVADOS en .env (RECORDATORIOS_ACTIVOS=0)'}")
print("-" * 60)

if len(sys.argv) == 3 and sys.argv[1] == "--probar":
    u = conn.execute("SELECT * FROM usuarios WHERE correo = ?", (sys.argv[2].strip().lower(),)).fetchone()
    if not u:
        print("No hay ninguna cuenta con ese correo.")
        sys.exit(1)
    enviador = crear_enviador(app.config)
    enviador.enviar(u["correo"], "¿Cómo te sientes hoy? (prueba)",
                    f"Hola {u['nombre']}: este es un recordatorio de prueba.\n\n{app.config['URL_BASE']}",
                    plantilla_correo(u["nombre"], ["Este es un recordatorio de prueba. Si lo ves, el correo funciona."],
                                     "Abrir Refugio Amigo", app.config["URL_BASE"]))
    if isinstance(enviador, EnviadorConsola):
        print("Se mostró arriba porque el correo está en MODO PRUEBA.")
    else:
        print(f"Listo: se envió un recordatorio de prueba a {u['correo']}. Revisa también spam.")
    sys.exit(0)

usuarios = conn.execute("SELECT * FROM usuarios ORDER BY id").fetchall()
if not usuarios:
    print("No hay cuentas registradas.")
for u in usuarios:
    registros_hoy = conn.execute(
        "SELECT COUNT(*) FROM registros WHERE usuario_id = ? AND substr(fecha, 1, 10) = ?", (u["id"], hoy)
    ).fetchone()[0]
    if not u["recordatorio_activo"]:
        motivo = "no tiene activado el recordatorio por correo (actívalo en Mi perfil)"
    elif not u["verificado"]:
        motivo = "su correo no está verificado"
    elif u["ultimo_recordatorio"] == hoy:
        motivo = "ya se le envió hoy (solo se manda una vez al día)"
    elif registros_hoy:
        motivo = "hoy ya registró cómo se siente, así que no hace falta recordarle"
    elif ahora.strftime("%H:%M") < u["recordatorio_hora"]:
        motivo = f"todavía no son las {u['recordatorio_hora']}"
    else:
        motivo = "LE TOCA: se enviará en el próximo minuto si el servidor está encendido"
    print(f"{u['correo']}  (hora: {u['recordatorio_hora']})\n   -> {motivo}")
print()
conn.close()
