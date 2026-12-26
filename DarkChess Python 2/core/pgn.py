"""Parser e exportador PGN / FEN (espelho de core/pgn.js)."""
import re
from .constants import START_FEN
from .board import create_game_from_fen, clone_state
from .moves import generate_legal_moves, make_move, move_to_san


def parse_pgn_or_fen(raw: str) -> dict:
    text = raw.strip()
    if not text:
        return {"error": "Entrada vazia."}

    if re.match(r"^[rnbqkpRNBQKP1-8/]+\s+[wb]\s+", text):
        return {"state": create_game_from_fen(text), "history": [], "is_fen": True}

    cleaned = re.sub(r"\{[^}]*\}", " ", text)
    cleaned = re.sub(r"\[[^\]]*\]", " ", cleaned)
    cleaned = re.sub(r"\d+\.+", " ", cleaned)
    cleaned = re.sub(r"(1-0|0-1|1/2-1/2|\*)", " ", cleaned).strip()

    tokens = [tok for tok in cleaned.split() if tok]
    if not tokens:
        return {"error": "Nenhum lance encontrado no PGN."}

    s = create_game_from_fen(START_FEN)
    history = []

    for tok in tokens:
        legal = generate_legal_moves(s)
        norm_tok = re.sub(r"[+#!?]+$", "", tok)
        match = next(
            (m for m in legal if re.sub(r"[+#]+$", "", move_to_san(s, m)) == norm_tok),
            None,
        )
        if not match:
            return {"error": f"Lance inválido no PGN: {tok}"}

        state_before = clone_state(s)
        san = move_to_san(s, match)
        make_move(s, match)
        state_after = clone_state(s)
        history.append({
            "san": san,
            "move": match,
            "state_before": state_before,
            "state_after": state_after,
            "eval_white": None,
            "best_move": None,
            "best_san": None,
            "cls_key": None,
            "note": None,
            "cp_loss": None,
        })

    return {"state": s, "history": history, "is_fen": False}


def export_pgn(move_history) -> str:
    parts = []
    for i in range(0, len(move_history), 2):
        seg = f"{i // 2 + 1}. {move_history[i]['san']}"
        if i + 1 < len(move_history):
            seg += f" {move_history[i + 1]['san']}"
        parts.append(seg)
    return " ".join(parts)
