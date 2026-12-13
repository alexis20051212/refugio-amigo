"""
Envío de correos con el patrón Strategy.
- EnviadorSMTP: manda el correo de verdad (Gmail, Outlook, etc.).
- EnviadorConsola: en desarrollo imprime el correo en la terminal.
La fábrica crear_enviador() elige uno según la configuración (patrón Factory).
"""
import logging
import smtplib
from email.message import EmailMessage

log = logging.getLogger("correo")


class EnviadorCorreo:
    def enviar(self, para, asunto, texto, html=None):
        raise NotImplementedError


class EnviadorSMTP(EnviadorCorreo):
    def __init__(self, host, puerto, usuario, password, remitente):
        self.host, self.puerto = host, puerto
        self.usuario, self.password = usuario, password
        self.remitente = remitente

    def enviar(self, para, asunto, texto, html=None):
        msg = EmailMessage()
        msg["From"], msg["To"], msg["Subject"] = self.remitente, para, asunto
        msg.set_content(texto)
        if html:
            msg.add_alternative(html, subtype="html")
        with smtplib.SMTP(self.host, self.puerto, timeout=10) as s:
            s.starttls()                       # cifra la conexión con el servidor de correo
            if self.usuario:
                s.login(self.usuario, self.password)
            s.send_message(msg)


class EnviadorConsola(EnviadorCorreo):
    def enviar(self, para, asunto, texto, html=None):
        print("\n" + "=" * 60)
        print(f"CORREO (modo desarrollo)\nPara: {para}\nAsunto: {asunto}\n\n{texto}")
        print("=" * 60 + "\n", flush=True)


def crear_enviador(config):
    if config.get("SMTP_HOST"):
        return EnviadorSMTP(config["SMTP_HOST"], config["SMTP_PUERTO"], config["SMTP_USUARIO"],
                            config["SMTP_PASSWORD"], config["CORREO_REMITENTE"])
    return EnviadorConsola()
