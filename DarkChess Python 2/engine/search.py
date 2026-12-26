"""Motor de busca DarkChess v2.1 (espelho de engine/search.js):
- Aprofundamento Iterativo
- Principal Variation Search (PVS)
- Null Move Pruning (NMP)
- Late Move Reductions (LMR)
- Quiescence Search (capturas e promoções)
- Tabela de Transposição Zobrist
- Killer Moves + History Heuristic + MVV-LVA
- Suporte a Multi-PV para classificação precisa de lances
"""
from core.constants import MATE_SCORE, PIECE_VAL, move_key
from core.board import clone_state
from core.moves import generate_legal_moves, make_move, unmake_move, in_check
from .zobrist import compute_hash
from .tt import TranspositionTable, TT_EXACT, TT_LOWER, TT_UPPER
from .eval import evaluate

INF = 10**9


class DarkChessSearch:
    def __init__(self, tt_power: int = 19):
        self.tt = TranspositionTable(tt_power)
        self.killers = [[-1, -1] for _ in range(64)]
        self.history = [0] * (2 * 64 * 64)
        self.nodes = 0

    def reset_heuristics(self) -> None:
        self.history = [0] * (2 * 64 * 64)
        self.killers = [[-1, -1] for _ in range(64)]

    def clear_tt(self) -> None:
        self.tt.clear()

    def _score_move(self, m: dict, tt_best_key: int, ply: int, side_idx: int) -> int:
        k = move_key(m)
        if k == tt_best_key:
            return 1000000
        if m["captured"]:
            return 100000 + PIECE_VAL[abs(m["captured"])] * 10 - PIECE_VAL[abs(m["piece"])]
        if m.get("promo"):
            return 90000 + PIECE_VAL[abs(m["promo"])]
        if ply < 64:
            if k == self.killers[ply][0]:
                return 80000
            if k == self.killers[ply][1]:
                return 79000
        if m.get("castle"):
            return 4000
        return self.history[side_idx * 4096 + m["from"] * 64 + m["to"]]

    def _order_moves(self, moves, tt_best_key: int, ply: int, turn: int):
        side_idx = 0 if turn == 1 else 1
        moves.sort(key=lambda m: self._score_move(m, tt_best_key, ply, side_idx), reverse=True)
        return moves

    def q_search(self, s: dict, alpha: int, beta: int, depth: int) -> int:
        self.nodes += 1
        stand = evaluate(s)
        if stand >= beta:
            return beta
        if stand > alpha:
            alpha = stand
        if depth <= -5:
            return alpha

        caps = self._order_moves(generate_legal_moves(s, True), -1, 63, s["turn"])
        for m in caps:
            u = make_move(s, m)
            score = -self.q_search(s, -beta, -alpha, depth - 1)
            unmake_move(s, u)
            if score >= beta:
                return beta
            if score > alpha:
                alpha = score
        return alpha

    def pvs(self, s: dict, depth: int, alpha: int, beta: int, ply: int, allow_null: bool) -> int:
        self.nodes += 1
        is_root = ply == 0
        orig_alpha = alpha

        chk = in_check(s["board"], s["turn"])
        if chk and depth < 12:
            depth += 1

        if depth <= 0:
            return self.q_search(s, alpha, beta, 0)

        hi, lo = compute_hash(s)
        tt_entry = self.tt.probe(hi, lo)
        if not is_root and tt_entry and tt_entry["depth"] >= depth:
            flag = tt_entry["flag"]
            sc = tt_entry["score"]
            if flag == TT_EXACT:
                return sc
            if flag == TT_LOWER and sc > alpha:
                alpha = sc
            elif flag == TT_UPPER and sc < beta:
                beta = sc
            if alpha >= beta:
                return sc

        # Null Move Pruning (NMP)
        if allow_null and not chk and not is_root and depth >= 3:
            turn = s["turn"]
            has_non_pawn = any(p * turn > 1 and abs(p) < 6 for p in s["board"])
            if has_non_pawn:
                saved_ep = s["ep"]
                s["ep"] = -1
                s["turn"] = -turn
                red = 3 if depth >= 6 else 2
                null_score = -self.pvs(s, depth - 1 - red, -beta, -beta + 1, ply + 1, False)
                s["turn"] = turn
                s["ep"] = saved_ep
                if null_score >= beta and null_score < MATE_SCORE - 200:
                    return beta

        moves = generate_legal_moves(s)
        if not moves:
            return (-MATE_SCORE + ply) if chk else 0

        tt_best = tt_entry["best_key"] if tt_entry else -1
        self._order_moves(moves, tt_best, ply, s["turn"])

        best_score = -INF
        best_key = -1
        side_idx = 0 if s["turn"] == 1 else 1

        for i, m in enumerate(moves):
            u = make_move(s, m)
            if i == 0:
                score = -self.pvs(s, depth - 1, -beta, -alpha, ply + 1, True)
            else:
                # Late Move Reductions (LMR)
                red = 0
                if (
                    depth >= 3
                    and i >= 3
                    and not chk
                    and not m["captured"]
                    and not m.get("promo")
                    and not in_check(s["board"], s["turn"])
                ):
                    red = 2 if (i >= 8 and depth >= 5) else 1

                score = -self.pvs(s, depth - 1 - red, -alpha - 1, -alpha, ply + 1, True)
                if score > alpha and red > 0:
                    score = -self.pvs(s, depth - 1, -alpha - 1, -alpha, ply + 1, True)
                if alpha < score < beta:
                    score = -self.pvs(s, depth - 1, -beta, -alpha, ply + 1, True)

            unmake_move(s, u)

            if score > best_score:
                best_score = score
                best_key = move_key(m)

            if score > alpha:
                alpha = score
            if alpha >= beta:
                if not m["captured"] and not m.get("promo") and ply < 64:
                    if self.killers[ply][0] != best_key:
                        self.killers[ply][1] = self.killers[ply][0]
                        self.killers[ply][0] = best_key
                    h_idx = side_idx * 4096 + m["from"] * 64 + m["to"]
                    self.history[h_idx] = min(60000, self.history[h_idx] + depth * depth)
                break

        if best_score <= orig_alpha:
            flag = TT_UPPER
        elif best_score >= beta:
            flag = TT_LOWER
        else:
            flag = TT_EXACT
        self.tt.store(hi, lo, depth, best_score, flag, best_key)
        return best_score

    def search_top_moves(self, state: dict, max_depth: int, top_n: int = 2) -> dict:
        s = clone_state(state)
        self.nodes = 0
        moves = generate_legal_moves(s)

        if not moves:
            chk = in_check(s["board"], s["turn"])
            return {"best_score": -MATE_SCORE if chk else 0, "ranked": [], "nodes": 0, "depth": max_depth}

        ranked = []
        for d in range(1, max_depth + 1):
            prev_best_key = move_key(ranked[0]["move"]) if ranked else -1
            self._order_moves(moves, prev_best_key, 0, s["turn"])

            cur = []
            for m in moves:
                u = make_move(s, m)
                score = -self.pvs(s, d - 1, -MATE_SCORE - 10, MATE_SCORE + 10, 1, True)
                unmake_move(s, u)
                cur.append({"move": dict(m), "score": score})

            cur.sort(key=lambda x: x["score"], reverse=True)
            ranked = cur

        return {
            "best_score": ranked[0]["score"],
            "ranked": ranked[:top_n],
            "nodes": self.nodes,
            "depth": max_depth,
        }
