"""Zobrist Hashing 64-bit (espelho de engine/zobrist.js com mesma semente)."""
MASK32 = 0xFFFFFFFF


def _imul(a: int, b: int) -> int:
    return ((a & MASK32) * (b & MASK32)) & MASK32


def _create_rng(seed: int):
    state = [seed & MASK32]

    def nxt() -> int:
        state[0] = (state[0] + 0x6D2B79F5) & MASK32
        t = state[0]
        t = _imul(t ^ (t >> 15), 1 | t)
        t = (t + _imul(t ^ (t >> 7), 61 | t)) ^ t
        return (t ^ (t >> 14)) & MASK32

    return nxt


_rng = _create_rng(0xD4AC4E55)

_PIECE_HI = [_rng() for _ in range(13 * 64)]
_PIECE_LO = [_rng() for _ in range(13 * 64)]
_CASTLE_HI = [_rng() for _ in range(16)]
_CASTLE_LO = [_rng() for _ in range(16)]
_EP_HI = [_rng() for _ in range(65)]
_EP_LO = [_rng() for _ in range(65)]
_SIDE_HI = _rng()
_SIDE_LO = _rng()


def compute_hash(s: dict):
    """Retorna par (hi, lo) de 32 bits."""
    hi = 0
    lo = 0
    board = s["board"]
    for sq in range(64):
        p = board[sq]
        if p != 0:
            idx = (p + 6) * 64 + sq
            hi ^= _PIECE_HI[idx]
            lo ^= _PIECE_LO[idx]

    c_idx = s["castling"] & 15
    hi ^= _CASTLE_HI[c_idx]
    lo ^= _CASTLE_LO[c_idx]

    ep_idx = s["ep"] if s["ep"] >= 0 else 64
    hi ^= _EP_HI[ep_idx]
    lo ^= _EP_LO[ep_idx]

    if s["turn"] == -1:
        hi ^= _SIDE_HI
        lo ^= _SIDE_LO

    return (hi & MASK32, lo & MASK32)
