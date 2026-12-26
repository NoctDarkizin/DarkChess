"""Livro de aberturas da DarkChess v2.1 (notação SAN) + partida de demonstração."""
import random

OPENING_BOOK = [
    {"name": "Abertura Italiana", "moves": ["e4", "e5", "Nf3", "Nc6", "Bc4"]},
    {"name": "Giuoco Piano", "moves": ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "c3"]},
    {"name": "Ataque Fried Liver / Dois Cavalos", "moves": ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6", "Ng5"]},
    {"name": "Ruy Lopez (Espanhola)", "moves": ["e4", "e5", "Nf3", "Nc6", "Bb5"]},
    {"name": "Ruy Lopez · Defesa Morphy", "moves": ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O"]},
    {"name": "Abertura Escocesa", "moves": ["e4", "e5", "Nf3", "Nc6", "d4", "exd4", "Nxd4"]},
    {"name": "Defesa Petrov (Russa)", "moves": ["e4", "e5", "Nf3", "Nf6"]},
    {"name": "Abertura de Viena", "moves": ["e4", "e5", "Nc3"]},
    {"name": "Gambito do Rei", "moves": ["e4", "e5", "f4"]},
    {"name": "Defesa Philidor", "moves": ["e4", "e5", "Nf3", "d6"]},
    {"name": "Defesa Siciliana", "moves": ["e4", "c5"]},
    {"name": "Siciliana Aberta · Najdorf", "moves": ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "a6"]},
    {"name": "Siciliana Dragão", "moves": ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "g6"]},
    {"name": "Siciliana Alapin", "moves": ["e4", "c5", "c3"]},
    {"name": "Defesa Francesa", "moves": ["e4", "e6", "d4", "d5"]},
    {"name": "Francesa · Variante do Avanço", "moves": ["e4", "e6", "d4", "d5", "e5"]},
    {"name": "Defesa Caro-Kann", "moves": ["e4", "c6", "d4", "d5"]},
    {"name": "Defesa Escandinava", "moves": ["e4", "d5", "exd5", "Qxd5"]},
    {"name": "Defesa Pirc", "moves": ["e4", "d6", "d4", "Nf6", "Nc3", "g6"]},
    {"name": "Gambito da Dama", "moves": ["d4", "d5", "c4"]},
    {"name": "Gambito da Dama Recusado", "moves": ["d4", "d5", "c4", "e6", "Nc3", "Nf6"]},
    {"name": "Defesa Eslava", "moves": ["d4", "d5", "c4", "c6", "Nf3", "Nf6"]},
    {"name": "Sistema London", "moves": ["d4", "d5", "Nf3", "Nf6", "Bf4"]},
    {"name": "Sistema London", "moves": ["d4", "d5", "Bf4"]},
    {"name": "Defesa Índia do Rei", "moves": ["d4", "Nf6", "c4", "g6", "Nc3", "Bg7"]},
    {"name": "Defesa Nimzo-Índia", "moves": ["d4", "Nf6", "c4", "e6", "Nc3", "Bb4"]},
    {"name": "Abertura Catalã", "moves": ["d4", "Nf6", "c4", "e6", "g3"]},
    {"name": "Abertura Inglesa", "moves": ["c4", "e5", "Nc3"]},
    {"name": "Abertura Réti", "moves": ["Nf3", "d5", "c4"]},
    {"name": "Gambito do Estudante (Scholar)", "moves": ["e4", "e5", "Bc4", "Nc6", "Qh5"]},
    {"name": "Abertura de Dama · Peão da Dama", "moves": ["d4", "d5"]},
    {"name": "Abertura de Rei · Peão do Rei", "moves": ["e4", "e5"]},
]

SAMPLE_PGN = (
    "1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+ "
    "7. Nc3 Nxe4 8. O-O Bxc3 9. d5 Bf6 10. Re1 Ne7 11. Rxe4 d6 12. Bg5 Bxg5 "
    "13. Nxg5 O-O 14. Nxh7 Kxh7 15. Qh5+ Kg8 16. Rh4 f5 17. Be2 Bd7 18. Re1 Ng6 "
    "19. Qh7+ Kf7 20. Rh6 Qf6 21. Bh5"
)


def lookup_opening(san_list):
    for op in OPENING_BOOK:
        if len(san_list) <= len(op["moves"]) and op["moves"][: len(san_list)] == san_list:
            return op["name"]
    return None


def exact_opening_name(san_list):
    best = None
    for op in OPENING_BOOK:
        n = len(op["moves"])
        if n <= len(san_list) and san_list[:n] == op["moves"]:
            if best is None or n > best[1]:
                best = (op["name"], n)
    return best[0] if best else None


def pick_book_san(san_list):
    candidates = [
        op["moves"][len(san_list)]
        for op in OPENING_BOOK
        if len(san_list) < len(op["moves"]) and op["moves"][: len(san_list)] == san_list
    ]
    return random.choice(candidates) if candidates else None
