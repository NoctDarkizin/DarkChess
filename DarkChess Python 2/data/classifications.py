"""Definição oficial das 10 classificações de lance da DarkChess v2.1."""

CLASSIFICATIONS = [
    {
        "key": "brilliant",
        "label": "Brilhante",
        "symbol": "!!",
        "color": "#26c6da",
        "desc": "Lance excepcional, geralmente com uma ideia difícil de encontrar ou sacrifício forte.",
    },
    {
        "key": "great",
        "label": "Excelente",
        "symbol": "!",
        "color": "#38bdf8",
        "desc": "Lance muito forte.",
    },
    {
        "key": "best",
        "label": "Melhor lance",
        "symbol": "★",
        "color": "#65a30d",
        "desc": "O lance mais forte segundo o motor.",
    },
    {
        "key": "excellent",
        "label": "Ótimo",
        "symbol": "◎",
        "color": "#84cc16",
        "desc": "Lance muito bom, com pouca ou nenhuma perda de vantagem.",
    },
    {
        "key": "good",
        "label": "Bom",
        "symbol": "✓",
        "color": "#7c9a6e",
        "desc": "Lance sólido e correto.",
    },
    {
        "key": "book",
        "label": "Livro",
        "symbol": "📖",
        "color": "#c89b54",
        "desc": "Lance que faz parte da teoria conhecida de uma abertura.",
    },
    {
        "key": "inaccuracy",
        "label": "Imprecisão",
        "symbol": "?!",
        "color": "#eab308",
        "desc": "Pequeno erro que piora sua posição.",
    },
    {
        "key": "mistake",
        "label": "Erro",
        "symbol": "?",
        "color": "#f97316",
        "desc": "Erro significativo.",
    },
    {
        "key": "blunder",
        "label": "Erro grave",
        "symbol": "??",
        "color": "#dc2626",
        "desc": "Erro muito sério que pode mudar completamente a partida.",
    },
    {
        "key": "miss",
        "label": "Perdedor",
        "symbol": "✕",
        "color": "#f43f5e",
        "desc": "Lance que deixa escapar uma posição favorável ou uma vitória.",
    },
]

CLS_MAP = {c["key"]: c for c in CLASSIFICATIONS}

CLASSIFIER_THRESHOLDS = {
    "max_book_ply": 14,
    "brilliant_max_loss": 30,
    "brilliant_min_eval": 80,
    "great_max_loss": 18,
    "great_min_gap": 115,
    "best_max_loss": 5,
    "excellent_max_loss": 28,
    "good_max_loss": 65,
    "inaccuracy_max_loss": 135,
    "mistake_max_loss": 280,
    "miss_prev_min_eval": 280,
    "miss_post_max_eval": 90,
}
