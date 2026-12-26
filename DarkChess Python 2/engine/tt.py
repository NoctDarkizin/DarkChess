"""Tabela de Transposição (TT) fixa (espelho de engine/tt.js)."""

TT_EXACT = 0
TT_LOWER = 1  # beta cutoff (fail-high)
TT_UPPER = 2  # alpha não melhorou (fail-low)


class TranspositionTable:
    def __init__(self, power_of_two: int = 19):
        self.size = 1 << power_of_two
        self.mask = self.size - 1
        self.key_hi = [0] * self.size
        self.key_lo = [0] * self.size
        self.score = [0] * self.size
        self.depth = [-128] * self.size
        self.flag = [0] * self.size
        self.best_move = [-1] * self.size

    def clear(self) -> None:
        self.depth = [-128] * self.size
        self.best_move = [-1] * self.size

    def probe(self, hi: int, lo: int):
        idx = lo & self.mask
        if self.depth[idx] != -128 and self.key_hi[idx] == hi and self.key_lo[idx] == lo:
            return {
                "score": self.score[idx],
                "depth": self.depth[idx],
                "flag": self.flag[idx],
                "best_key": self.best_move[idx],
            }
        return None

    def store(self, hi: int, lo: int, depth: int, score: int, flag: int, best_key: int) -> None:
        idx = lo & self.mask
        if self.depth[idx] == -128 or depth >= self.depth[idx] or flag == TT_EXACT:
            self.key_hi[idx] = hi
            self.key_lo[idx] = lo
            self.depth[idx] = depth
            self.score[idx] = score
            self.flag[idx] = flag
            if best_key >= 0:
                self.best_move[idx] = best_key
