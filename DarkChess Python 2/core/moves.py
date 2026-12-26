"""Geração de lances legais, make/unmake, xeque, SAN e fim de jogo (espelho de core/moves.js)."""
from .constants import FILES, RANKS, PIECE_CHAR, sq_name
from .board import find_king

KNIGHT_OFFSETS = ((-2, -1), (-2, 1), (-1, -2), (-1, 2), (1, -2), (1, 2), (2, -1), (2, 1))
DIAG_DIRS = ((-1, -1), (-1, 1), (1, -1), (1, 1))
ORTH_DIRS = ((-1, 0), (1, 0), (0, -1), (0, 1))


def is_square_attacked(board, sq: int, by_side: int) -> bool:
    r = sq >> 3
    c = sq & 7

    # Peão
    pr = r + by_side
    if 0 <= pr < 8:
        if c > 0 and board[pr * 8 + c - 1] == by_side:
            return True
        if c < 7 and board[pr * 8 + c + 1] == by_side:
            return True

    # Cavalo
    kn = 2 * by_side
    for dr, dc in KNIGHT_OFFSETS:
        nr, nc = r + dr, c + dc
        if 0 <= nr < 8 and 0 <= nc < 8 and board[nr * 8 + nc] == kn:
            return True

    # Rei
    kg = 6 * by_side
    for dr in (-1, 0, 1):
        for dc in (-1, 0, 1):
            if dr == 0 and dc == 0:
                continue
            nr, nc = r + dr, c + dc
            if 0 <= nr < 8 and 0 <= nc < 8 and board[nr * 8 + nc] == kg:
                return True

    # Diagonais (Bispo / Dama)
    b_piece, q_piece = 3 * by_side, 5 * by_side
    for dr, dc in DIAG_DIRS:
        nr, nc = r + dr, c + dc
        while 0 <= nr < 8 and 0 <= nc < 8:
            p = board[nr * 8 + nc]
            if p != 0:
                if p == b_piece or p == q_piece:
                    return True
                break
            nr += dr
            nc += dc

    # Ortogonais (Torre / Dama)
    r_piece = 4 * by_side
    for dr, dc in ORTH_DIRS:
        nr, nc = r + dr, c + dc
        while 0 <= nr < 8 and 0 <= nc < 8:
            p = board[nr * 8 + nc]
            if p != 0:
                if p == r_piece or p == q_piece:
                    return True
                break
            nr += dr
            nc += dc

    return False


def in_check(board, side: int) -> bool:
    k_sq = find_king(board, side)
    return k_sq >= 0 and is_square_attacked(board, k_sq, -side)


def generate_pseudo_moves(s: dict, captures_only: bool = False):
    moves = []
    board = s["board"]
    turn = s["turn"]
    castling = s["castling"]
    ep = s["ep"]

    for sq in range(64):
        p = board[sq]
        if p == 0 or (1 if p > 0 else -1) != turn:
            continue

        t = abs(p)
        r = sq >> 3
        c = sq & 7

        if t == 1:
            direction = -turn
            start_rank = 6 if turn == 1 else 1
            promo_rank = 0 if turn == 1 else 7
            nr = r + direction
            if 0 <= nr < 8:
                for dc in (-1, 1):
                    nc = c + dc
                    if nc < 0 or nc > 7:
                        continue
                    to = nr * 8 + nc
                    target = board[to]
                    if target != 0 and (1 if target > 0 else -1) == -turn:
                        if nr == promo_rank:
                            for pr in (5, 4, 3, 2):
                                moves.append({"from": sq, "to": to, "piece": p, "captured": target, "promo": pr * turn})
                        else:
                            moves.append({"from": sq, "to": to, "piece": p, "captured": target})
                    elif to == ep:
                        moves.append({"from": sq, "to": to, "piece": p, "captured": -turn, "ep": True})

                to1 = nr * 8 + c
                if board[to1] == 0:
                    if nr == promo_rank:
                        for pr in (5, 4, 3, 2):
                            moves.append({"from": sq, "to": to1, "piece": p, "captured": 0, "promo": pr * turn})
                    elif not captures_only:
                        moves.append({"from": sq, "to": to1, "piece": p, "captured": 0})
                        if r == start_rank:
                            to2 = (r + direction * 2) * 8 + c
                            if board[to2] == 0:
                                moves.append({"from": sq, "to": to2, "piece": p, "captured": 0, "pawn_double": True})

        elif t == 2:
            for dr, dc in KNIGHT_OFFSETS:
                nr, nc = r + dr, c + dc
                if 0 <= nr < 8 and 0 <= nc < 8:
                    to = nr * 8 + nc
                    target = board[to]
                    if target == 0:
                        if not captures_only:
                            moves.append({"from": sq, "to": to, "piece": p, "captured": 0})
                    elif (1 if target > 0 else -1) == -turn:
                        moves.append({"from": sq, "to": to, "piece": p, "captured": target})

        elif t in (3, 4, 5):
            dirs = []
            if t in (3, 5):
                dirs.extend(DIAG_DIRS)
            if t in (4, 5):
                dirs.extend(ORTH_DIRS)
            for dr, dc in dirs:
                nr, nc = r + dr, c + dc
                while 0 <= nr < 8 and 0 <= nc < 8:
                    to = nr * 8 + nc
                    target = board[to]
                    if target == 0:
                        if not captures_only:
                            moves.append({"from": sq, "to": to, "piece": p, "captured": 0})
                    else:
                        if (1 if target > 0 else -1) == -turn:
                            moves.append({"from": sq, "to": to, "piece": p, "captured": target})
                        break
                    nr += dr
                    nc += dc

        elif t == 6:
            for dr in (-1, 0, 1):
                for dc in (-1, 0, 1):
                    if dr == 0 and dc == 0:
                        continue
                    nr, nc = r + dr, c + dc
                    if 0 <= nr < 8 and 0 <= nc < 8:
                        to = nr * 8 + nc
                        target = board[to]
                        if target == 0:
                            if not captures_only:
                                moves.append({"from": sq, "to": to, "piece": p, "captured": 0})
                        elif (1 if target > 0 else -1) == -turn:
                            moves.append({"from": sq, "to": to, "piece": p, "captured": target})

            if not captures_only and not in_check(board, turn):
                if turn == 1:
                    if ((castling & 1) and board[61] == 0 and board[62] == 0 and board[63] == 4
                            and not is_square_attacked(board, 61, -1) and not is_square_attacked(board, 62, -1)):
                        moves.append({"from": 60, "to": 62, "piece": p, "captured": 0, "castle": "K"})
                    if ((castling & 2) and board[59] == 0 and board[58] == 0 and board[57] == 0 and board[56] == 4
                            and not is_square_attacked(board, 59, -1) and not is_square_attacked(board, 58, -1)):
                        moves.append({"from": 60, "to": 58, "piece": p, "captured": 0, "castle": "Q"})
                else:
                    if ((castling & 4) and board[5] == 0 and board[6] == 0 and board[7] == -4
                            and not is_square_attacked(board, 5, 1) and not is_square_attacked(board, 6, 1)):
                        moves.append({"from": 4, "to": 6, "piece": p, "captured": 0, "castle": "k"})
                    if ((castling & 8) and board[3] == 0 and board[2] == 0 and board[1] == 0 and board[0] == -4
                            and not is_square_attacked(board, 3, 1) and not is_square_attacked(board, 2, 1)):
                        moves.append({"from": 4, "to": 2, "piece": p, "captured": 0, "castle": "q"})

    return moves


def make_move(s: dict, m: dict) -> dict:
    undo = {
        "from": m["from"],
        "to": m["to"],
        "piece": m["piece"],
        "captured": m["captured"],
        "ep": s["ep"],
        "castling": s["castling"],
        "halfmove": s["halfmove"],
        "fullmove": s["fullmove"],
        "castle": m.get("castle"),
        "is_ep": m.get("ep", False),
        "promo": m.get("promo"),
    }
    b = s["board"]
    b[m["from"]] = 0
    b[m["to"]] = m["promo"] if m.get("promo") else m["piece"]

    if m.get("ep"):
        b[m["to"] + 8 if s["turn"] == 1 else m["to"] - 8] = 0

    castle = m.get("castle")
    if castle == "K":
        b[63] = 0; b[61] = 4
    elif castle == "Q":
        b[56] = 0; b[59] = 4
    elif castle == "k":
        b[7] = 0; b[5] = -4
    elif castle == "q":
        b[0] = 0; b[3] = -4

    if m["from"] == 60 or m["to"] == 60:
        s["castling"] &= ~3
    if m["from"] == 4 or m["to"] == 4:
        s["castling"] &= ~12
    if m["from"] == 63 or m["to"] == 63:
        s["castling"] &= ~1
    if m["from"] == 56 or m["to"] == 56:
        s["castling"] &= ~2
    if m["from"] == 7 or m["to"] == 7:
        s["castling"] &= ~4
    if m["from"] == 0 or m["to"] == 0:
        s["castling"] &= ~8

    s["ep"] = ((m["from"] + m["to"]) >> 1) if m.get("pawn_double") else -1
    s["halfmove"] = 0 if (abs(m["piece"]) == 1 or m["captured"] != 0) else s["halfmove"] + 1
    if s["turn"] == -1:
        s["fullmove"] += 1
    s["turn"] = -s["turn"]
    return undo


def unmake_move(s: dict, u: dict) -> None:
    s["turn"] = -s["turn"]
    b = s["board"]
    b[u["from"]] = u["piece"]
    if u["is_ep"]:
        b[u["to"]] = 0
        b[u["to"] + 8 if s["turn"] == 1 else u["to"] - 8] = u["captured"]
    else:
        b[u["to"]] = u["captured"]

    castle = u["castle"]
    if castle == "K":
        b[63] = 4; b[61] = 0
    elif castle == "Q":
        b[56] = 4; b[59] = 0
    elif castle == "k":
        b[7] = -4; b[5] = 0
    elif castle == "q":
        b[0] = -4; b[3] = 0

    s["ep"] = u["ep"]
    s["castling"] = u["castling"]
    s["halfmove"] = u["halfmove"]
    s["fullmove"] = u["fullmove"]


def generate_legal_moves(s: dict, captures_only: bool = False):
    pseudo = generate_pseudo_moves(s, captures_only)
    legal = []
    side = s["turn"]
    for m in pseudo:
        u = make_move(s, m)
        if not in_check(s["board"], side):
            legal.append(m)
        unmake_move(s, u)
    return legal


def move_to_san(s: dict, m: dict) -> str:
    castle = m.get("castle")
    if castle in ("K", "k", "Q", "q"):
        base = "O-O" if castle in ("K", "k") else "O-O-O"
        u = make_move(s, m)
        chk = in_check(s["board"], s["turn"])
        mate = chk and len(generate_legal_moves(s)) == 0
        unmake_move(s, u)
        return base + ("#" if mate else ("+" if chk else ""))

    t = abs(m["piece"])
    san = ["", "", "N", "B", "R", "Q", "K"][t]

    if t > 1:
        peers = [
            x for x in generate_legal_moves(s)
            if x["piece"] == m["piece"] and x["to"] == m["to"] and x["from"] != m["from"]
        ]
        if peers:
            same_file = any((x["from"] & 7) == (m["from"] & 7) for x in peers)
            same_rank = any((x["from"] >> 3) == (m["from"] >> 3) for x in peers)
            if not same_file:
                san += FILES[m["from"] & 7]
            elif not same_rank:
                san += RANKS[m["from"] >> 3]
            else:
                san += sq_name(m["from"])
    elif m["captured"] != 0:
        san += FILES[m["from"] & 7]

    if m["captured"] != 0:
        san += "x"
    san += sq_name(m["to"])
    if m.get("promo"):
        san += "=" + PIECE_CHAR[abs(m["promo"])]

    u = make_move(s, m)
    chk = in_check(s["board"], s["turn"])
    mate = chk and len(generate_legal_moves(s)) == 0
    unmake_move(s, u)
    if mate:
        san += "#"
    elif chk:
        san += "+"
    return san


def is_insufficient_material(board) -> bool:
    pieces = [(abs(p), i) for i, p in enumerate(board) if p != 0 and abs(p) != 6]
    if not pieces:
        return True
    if len(pieces) == 1 and pieces[0][0] in (2, 3):
        return True
    if len(pieces) == 2 and pieces[0][0] == 3 and pieces[1][0] == 3:
        c0 = ((pieces[0][1] >> 3) + (pieces[0][1] & 7)) & 1
        c1 = ((pieces[1][1] >> 3) + (pieces[1][1] & 7)) & 1
        if c0 == c1:
            return True
    return False


def check_game_over(state: dict) -> str:
    legal = generate_legal_moves(state)
    if not legal:
        if in_check(state["board"], state["turn"]):
            return "Xeque-mate! Pretas venceram." if state["turn"] == 1 else "Xeque-mate! Brancas venceram."
        return "Empate por afogamento!"
    if is_insufficient_material(state["board"]):
        return "Empate por material insuficiente."
    if state["halfmove"] >= 100:
        return "Empate pela regra dos 50 lances."
    return ""
