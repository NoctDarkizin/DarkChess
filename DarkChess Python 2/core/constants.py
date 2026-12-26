"""Constantes fundamentais do tabuleiro, peças e valores base (espelho de core/constants.js)."""

START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
FILES = "abcdefgh"
RANKS = "87654321"

PIECE_CHAR = {
    1: "P", 2: "N", 3: "B", 4: "R", 5: "Q", 6: "K",
    -1: "p", -2: "n", -3: "b", -4: "r", -5: "q", -6: "k",
}

CHAR_PIECE = {
    "P": 1, "N": 2, "B": 3, "R": 4, "Q": 5, "K": 6,
    "p": -1, "n": -2, "b": -3, "r": -4, "q": -5, "k": -6,
}

UNICODE_SYM = {
    1: "♙", 2: "♘", 3: "♗", 4: "♖", 5: "♕", 6: "♔",
    -1: "♟", -2: "♞", -3: "♝", -4: "♜", -5: "♛", -6: "♚",
}

PIECE_VAL = [0, 100, 320, 330, 500, 900, 20000]
MATE_SCORE = 30000


def sq_name(sq: int) -> str:
    return FILES[sq & 7] + RANKS[sq >> 3]


def parse_sq(name: str) -> int:
    return (8 - int(name[1])) * 8 + FILES.index(name[0])


def move_key(m) -> int:
    if not m:
        return -1
    promo = abs(m.get("promo", 0) or 0)
    return m["from"] * 64 + m["to"] + (promo << 12)
