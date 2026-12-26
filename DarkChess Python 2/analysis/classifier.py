"""Classificador dos 10 tipos de lance e cálculo de precisão (espelho de analysis/classifier.js)."""
import math
from core.constants import MATE_SCORE, PIECE_VAL
from core.board import material_of
from core.moves import is_square_attacked
from data.classifications import CLASSIFIER_THRESHOLDS as T


def is_sacrifice(state_before: dict, move: dict, state_after: dict) -> bool:
    mover = state_before["turn"]
    mat_before = material_of(state_before["board"], mover)
    mat_after = material_of(state_after["board"], mover)
    mat_diff = mat_before - mat_after
    moved_val = PIECE_VAL[abs(move["piece"])]

    dest_attacked = is_square_attacked(state_after["board"], move["to"], -mover)
    dest_val = PIECE_VAL[abs(state_after["board"][move["to"]])]
    if dest_attacked and dest_val >= 300:
        captured_val = PIECE_VAL[abs(move["captured"])] if move["captured"] else 0
        if captured_val < dest_val - 50:
            return True
    if mat_diff >= 200 and moved_val >= 300:
        return True
    return False


def classify_move(
    *,
    state_before: dict,
    state_after: dict,
    move: dict,
    best_move,
    best_score: int,
    second_score,
    played_score: int,
    ply_index: int,
    in_book: bool,
) -> dict:
    if in_book and ply_index < T["max_book_ply"]:
        return {"key": "book", "note": "Lance teórico conhecido da abertura."}

    is_best = (
        best_move is not None
        and move["from"] == best_move["from"]
        and move["to"] == best_move["to"]
        and (move.get("promo") or 0) == (best_move.get("promo") or 0)
    )

    cp_loss = max(0, best_score - played_score)
    gap_to_second = (best_score - second_score) if second_score is not None else 0

    # Brilhante (!!)
    if (
        is_sacrifice(state_before, move, state_after)
        and cp_loss <= T["brilliant_max_loss"]
        and played_score >= T["brilliant_min_eval"]
        and not move.get("promo")
        and ply_index >= 6
    ):
        return {"key": "brilliant", "note": "Sacrifício forte que mantém ou amplia a vantagem!"}

    # Perdedor (deixa escapar vitória ou mate forçado)
    if best_score >= T["miss_prev_min_eval"] and played_score <= T["miss_post_max_eval"] and not is_best:
        return {"key": "miss", "note": "Deixou escapar uma posição vencedora."}
    if best_score > MATE_SCORE - 200 and played_score < 300 and not is_best:
        return {"key": "miss", "note": "Perdeu uma sequência forçada de mate."}

    # Excelente (!)
    if (is_best or cp_loss <= T["great_max_loss"]) and gap_to_second >= T["great_min_gap"] and played_score >= -50:
        return {"key": "great", "note": "Lance único ou muito superior às alternativas."}

    # Melhor lance (★)
    if is_best or cp_loss <= T["best_max_loss"]:
        return {"key": "best", "note": "O lance mais forte segundo a DarkChess."}

    # Ótimo
    if cp_loss <= T["excellent_max_loss"]:
        return {"key": "excellent", "note": "Lance muito bom, com perda mínima."}

    # Bom
    if cp_loss <= T["good_max_loss"]:
        return {"key": "good", "note": "Lance sólido e correto."}

    # Imprecisão (?!)
    if cp_loss <= T["inaccuracy_max_loss"]:
        return {"key": "inaccuracy", "note": "Pequeno erro que piora a posição."}

    # Erro (?)
    if cp_loss <= T["mistake_max_loss"]:
        return {"key": "mistake", "note": "Erro significativo que entrega vantagem."}

    # Erro grave (??)
    return {"key": "blunder", "note": "Erro muito sério que pode mudar completamente a partida."}


def accuracy_from_loss(avg_cp_loss: float) -> float:
    acc = 103.1668 * math.exp(-0.04354 * max(0.0, avg_cp_loss / 10.0)) - 3.1669
    return max(10.0, min(100.0, acc))
