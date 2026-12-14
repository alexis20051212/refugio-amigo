"""Catálogo de emociones. "valor" va de 1 (ánimo bajo) a 5 (muy bien) y se usa en la gráfica."""

EMOCIONES = {
    "feliz": {
        "nombre": "Feliz", "emoji": "😊", "color": "#F6C85F", "valor": 5,
        "que_es": "La alegría aparece cuando algo te sale bien o te sientes conectado con alguien.",
        "senales": ["Sonríes con facilidad", "Tienes energía", "Quieres compartir con otros"],
        "consejos": [
            "Escribe qué la provocó para recordarlo en días difíciles.",
            "Compártela: cuéntale a un amigo algo bueno que te pasó.",
            "Piensa en tres cosas por las que hoy te sientes agradecido.",
        ],
    },
    "enamorado": {
        "nombre": "Enamorado", "emoji": "🥰", "color": "#F2A7BF", "valor": 5,
        "que_es": "Un cariño intenso hacia alguien que hace que pienses mucho en esa persona.",
        "senales": ["Piensas seguido en alguien", "Mariposas en el estómago", "Te emociona verle o hablarle"],
        "consejos": [
            "Disfrútalo, pero sigue cuidando tus amistades y tus actividades.",
            "Expresa lo que sientes con respeto y sin presionar.",
            "Recuerda que tu valor no depende de que te correspondan.",
        ],
    },
    "emocionado": {
        "nombre": "Emocionado", "emoji": "🤩", "color": "#F9B17A", "valor": 5,
        "que_es": "Mucha energía y entusiasmo por algo que está por pasar.",
        "senales": ["Te cuesta quedarte quieto", "Hablas rápido", "Imaginas cómo saldrá todo"],
        "consejos": [
            "Usa esa energía para avanzar en algo que te importa.",
            "Escribe tus ideas para no perderlas.",
            "Si te acelera demasiado, respira lento un par de minutos.",
        ],
    },
    "tranquilo": {
        "nombre": "Tranquilo", "emoji": "😌", "color": "#86C9A9", "valor": 4,
        "que_es": "Un estado de equilibrio en el que te sientes seguro.",
        "senales": ["Respiración lenta", "Cuerpo relajado", "Mente clara"],
        "consejos": [
            "Aprovecha para planear o tomar decisiones importantes.",
            "Nota qué te ayudó a llegar aquí para repetirlo.",
            "Practica la respiración aunque estés bien: te prepara para los días difíciles.",
        ],
    },
    "cansado": {
        "nombre": "Cansado", "emoji": "😴", "color": "#B9B4CC", "valor": 2,
        "que_es": "Tu cuerpo o tu mente te piden descanso.",
        "senales": ["Bostezos", "Te cuesta concentrarte", "Todo te da flojera"],
        "consejos": [
            "Intenta dormir a la misma hora y dejar el celular antes de acostarte.",
            "Toma agua y come algo nutritivo.",
            "Haz pausas cortas entre tareas en lugar de forzarte.",
        ],
    },
    "confundido": {
        "nombre": "Confundido", "emoji": "😕", "color": "#C9B79C", "valor": 2,
        "que_es": "No tienes claro qué sientes o qué hacer.",
        "senales": ["Das muchas vueltas a lo mismo", "Te cuesta decidir", "Sientes varias emociones a la vez"],
        "consejos": [
            "Escribe sin filtro en tu diario: ordenar ideas en papel ayuda.",
            "Divide el problema en partes pequeñas.",
            "Pide la opinión de alguien de confianza.",
        ],
    },
    "ansioso": {
        "nombre": "Ansioso", "emoji": "😰", "color": "#F4A259", "valor": 2,
        "que_es": "Preocupación intensa por algo que podría pasar en el futuro.",
        "senales": ["Pensamientos que no paran", "Respiración rápida", "Problemas para dormir"],
        "consejos": [
            "Haz el juego de la burbuja de respiración durante 2 minutos.",
            "Escribe tus preocupaciones y separa las que dependen de ti de las que no.",
            "Reduce la cafeína y las pantallas antes de dormir.",
            "Si dura semanas o te impide hacer tu vida, busca a un profesional.",
        ],
    },
    "triste": {
        "nombre": "Triste", "emoji": "😢", "color": "#7FA7D9", "valor": 1,
        "que_es": "Aparece cuando pierdes algo o algo no salió como esperabas. Te ayuda a pausar y pedir apoyo.",
        "senales": ["Ganas de llorar", "Poca energía", "Quieres estar solo"],
        "consejos": [
            "Permítete sentirla: llorar no es debilidad, es descarga.",
            "Habla con alguien de confianza, aunque sea con un mensaje corto.",
            "Haz algo pequeño y amable contigo: agua, una ducha, salir 10 minutos.",
        ],
    },
    "asustado": {
        "nombre": "Asustado", "emoji": "😨", "color": "#A496CC", "valor": 1,
        "que_es": "El miedo te alerta ante un peligro, real o imaginado, para que te protejas.",
        "senales": ["Corazón acelerado", "Tensión", "Ganas de evitar algo"],
        "consejos": [
            "Pregúntate qué es lo peor, lo mejor y lo más probable que pase.",
            "Usa la técnica 5-4-3-2-1: nombra 5 cosas que ves, 4 que tocas, 3 que oyes, 2 que hueles y 1 que saboreas.",
            "Divide lo que te asusta en pasos pequeños.",
        ],
    },
    "enojado": {
        "nombre": "Enojado", "emoji": "😠", "color": "#EA8380", "valor": 1,
        "que_es": "Surge cuando sientes que algo es injusto o que alguien cruzó un límite.",
        "senales": ["Calor en la cara", "Mandíbula o puños apretados", "Ganas de gritar"],
        "consejos": [
            "Antes de reaccionar, cuenta hasta 10 y respira 4-4-6.",
            "Aléjate un momento de la situación si puedes.",
            "Mueve el cuerpo: camina, estírate o revienta burbujas en el juego.",
            "Cuando estés más tranquilo, di lo que necesitas con frases como \"yo siento…\".",
        ],
    },
}


# Etiquetas para clasificar las notas del diario
ETIQUETAS = {
    "escuela": "Escuela",
    "familia": "Familia",
    "amigos": "Amigos",
    "pareja": "Pareja",
    "salud": "Salud",
    "trabajo": "Trabajo",
    "yo": "Yo",
}

# Medallas por días seguidos registrando emociones
MEDALLAS = [
    {"dias": 3, "nombre": "Brote", "descripcion": "3 días seguidos cuidándote"},
    {"dias": 7, "nombre": "Semana en calma", "descripcion": "7 días seguidos registrando cómo te sientes"},
    {"dias": 30, "nombre": "Mes de cuidado", "descripcion": "30 días seguidos. Eso es constancia de verdad"},
]

# Retos de autocuidado: uno al día. "tipo" agrupa por cuerpo, mente, amistad o descanso.
RETOS = [
    {"id": "agua", "texto": "Toma 6 vasos de agua durante el día", "tipo": "Cuerpo"},
    {"id": "caminar", "texto": "Sal a caminar 10 minutos", "tipo": "Cuerpo"},
    {"id": "estirar", "texto": "Estira tu cuerpo 5 minutos al despertar o antes de dormir", "tipo": "Cuerpo"},
    {"id": "fruta", "texto": "Come una fruta o verdura que te guste", "tipo": "Cuerpo"},
    {"id": "sol", "texto": "Toma 10 minutos de sol o aire fresco", "tipo": "Cuerpo"},
    {"id": "bailar", "texto": "Pon una canción que te guste y muévete con ella", "tipo": "Cuerpo"},
    {"id": "mensaje", "texto": "Mándale un mensaje bonito a un amigo", "tipo": "Amistad"},
    {"id": "llamada", "texto": "Llama o haz videollamada con alguien que extrañes", "tipo": "Amistad"},
    {"id": "gracias", "texto": "Dale las gracias a alguien por algo concreto", "tipo": "Amistad"},
    {"id": "escuchar", "texto": "Pregúntale a alguien cómo está y escúchalo sin prisa", "tipo": "Amistad"},
    {"id": "cumplido", "texto": "Hazle un cumplido sincero a alguien", "tipo": "Amistad"},
    {"id": "recuerdo", "texto": "Comparte con un amigo un recuerdo bonito que tengan juntos", "tipo": "Amistad"},
    {"id": "respirar", "texto": "Haz el ejercicio de respiración del globo 3 veces", "tipo": "Mente"},
    {"id": "escribir", "texto": "Escribe en tu diario cómo te fue hoy", "tipo": "Mente"},
    {"id": "tres_cosas", "texto": "Anota 3 cosas buenas de hoy", "tipo": "Mente"},
    {"id": "aprender", "texto": "Aprende algo nuevo, aunque sea pequeño", "tipo": "Mente"},
    {"id": "ordenar", "texto": "Ordena un rincón de tu cuarto o tu escritorio", "tipo": "Mente"},
    {"id": "amable", "texto": "Háblate con cariño: escribe una frase amable para ti", "tipo": "Mente"},
    {"id": "leer", "texto": "Lee 10 páginas de algo que te guste", "tipo": "Mente"},
    {"id": "crear", "texto": "Dibuja, escribe o crea algo solo por gusto", "tipo": "Mente"},
    {"id": "pantallas", "texto": "Deja el celular 30 minutos antes de dormir", "tipo": "Descanso"},
    {"id": "pausa", "texto": "Haz una pausa de 5 minutos sin hacer nada", "tipo": "Descanso"},
    {"id": "dormir", "texto": "Duérmete a una hora tranquila esta noche", "tipo": "Descanso"},
    {"id": "musica", "texto": "Escucha una canción tranquila con los ojos cerrados", "tipo": "Descanso"},
    {"id": "juego", "texto": "Juega 5 minutos alguno de los juegos para relajarte", "tipo": "Descanso"},
    {"id": "naturaleza", "texto": "Observa una planta, el cielo o un árbol por 2 minutos", "tipo": "Descanso"},
    {"id": "te", "texto": "Prepárate una bebida calientita y tómala despacio", "tipo": "Descanso"},
    {"id": "no", "texto": "Di que no a algo que no quieras hacer, con respeto", "tipo": "Mente"},
]

# Medallas por retos cumplidos en total
MEDALLAS_RETOS = [
    {"retos": 1, "nombre": "Primer paso", "descripcion": "Cumpliste tu primer reto"},
    {"retos": 7, "nombre": "Una semana de cuidado", "descripcion": "7 retos cumplidos"},
    {"retos": 21, "nombre": "Hábito en marcha", "descripcion": "21 retos: ya es costumbre cuidarte"},
    {"retos": 50, "nombre": "Experto en cuidarte", "descripcion": "50 retos cumplidos"},
]

# Días de la semana en plural (lunes = 0), para el resumen semanal
DIAS_PLURAL = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábados", "domingos"]
