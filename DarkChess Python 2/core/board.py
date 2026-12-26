"""Representação do tabuleiro e conversão FEN (espelho de core/board.js)."""
from .constants import START_FEN, PIECE_CHAR, CHAR_PIECE, PIECE_VAL, sq_name, parse_sq


def create_game_from_fen(fen: str = START_FEN) -> dict:
    parts = fen.strip().split()
    board = [0] * 64
    rows = parts[0].split("/")

    for r in range(8):
        c = 0
        for ch in rows[r]:
            if "1" <= ch <= "8":
                c += int(ch)
            else:
                board[r * 8 + c] = CHAR_PIECE.get(ch, 0)
                c += 1

    turn = -1 if (len(parts) > 1 and parts[1] == "b") else 1
    castling = 0
    c_str = parts[2] if len(parts) > 2 else "-"
    if "K" in c_str:
        castling |= 1
    if "Q" in c_str:
        castling |= 2
    if "k" in c_str:
        castling |= 4
    if "q" in c_str:
        castling |= 8

    ep = parse_sq(parts[3]) if (len(parts) > 3 and parts[3] != "-") else -1
    halfmove = int(parts[4]) if len(parts) > 4 else 0
    fullmove = int(parts[5]) if len(parts) > 5 else 1

    return {
        "board": board,
        "turn": turn,
        "castling": castling,
        "ep": ep,
        "halfmove": halfmove,
        "fullmove": fullmove,
    }


def clone_state(s: dict) -> dict:
    return {
        "board": list(s["board"]),
        "turn": s["turn"],
        "castling": s["castling"],
        "ep": s["ep"],
        "halfmove": s["halfmove"],
        "fullmove": s["fullmove"],
    }


def state_to_fen(s: dict) -> str:
    rows = []
    board = s["board"]
    for r in range(8):
        empty = 0
        row_str = ""
        for c in range(8):
            p = board[r * 8 + c]
            if p == 0:
                empty += 1
            else:
                if empty:
                    row_str += str(empty)
                    empty = 0
                row_str += PIECE_CHAR[p]
        if empty:
            row_str += str(empty)
        rows.append(row_str)

    c_str = ""
    if s["castling"] & 1:
        c_str += "K"
    if s["castling"] & 2:
        c_str += "Q"
    if s["castling"] & 4:
        c_str += "k"
    if s["castling"] & 8:
        c_str += "q"
    if not c_str:
        c_str = "-"

    ep_str = sq_name(s["ep"]) if s["ep"] >= 0 else "-"
    turn_str = "w" if s["turn"] == 1 else "b"
    return f"{'/'.join(rows)} {turn_str} {c_str} {ep_str} {s['halfmove']} {s['fullmove']}"


def find_king(board, side: int) -> int:
    k = 6 * side
    for i in range(64):
        if board[i] == k:
            return i
    return -1


def material_of(board, side: int) -> int:
    total = 0
    for p in board:
        if (1 if p > 0 else (-1 if p < 0 else 0)) == side:
            t = abs(p)
            if t < 6:
                total += PIECE_VAL[t]
    return total
