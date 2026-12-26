(function () {
  globalThis.DC = globalThis.DC || {};

/**
 * Constantes fundamentais do tabuleiro, peças e valores base.
 */
const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const FILES = 'abcdefgh';
const RANKS = '87654321';

const PIECE_CHAR = {
  1: 'P', 2: 'N', 3: 'B', 4: 'R', 5: 'Q', 6: 'K',
  '-1': 'p', '-2': 'n', '-3': 'b', '-4': 'r', '-5': 'q', '-6': 'k'
};

const CHAR_PIECE = {
  P: 1, N: 2, B: 3, R: 4, Q: 5, K: 6,
  p: -1, n: -2, b: -3, r: -4, q: -5, k: -6
};

const UNICODE_SYM = {
  1: '♙', 2: '♘', 3: '♗', 4: '♖', 5: '♕', 6: '♔',
  '-1': '♟', '-2': '♞', '-3': '♝', '-4': '♜', '-5': '♛', '-6': '♚'
};

const PIECE_VAL = [0, 100, 320, 330, 500, 900, 20000];
const MATE_SCORE = 30000;

function sqName(sq) {
  return FILES[sq & 7] + RANKS[sq >> 3];
}

function parseSq(name) {
  return (8 - parseInt(name[1], 10)) * 8 + FILES.indexOf(name[0]);
}

function moveKey(m) {
  return m ? (m.from * 64 + m.to + ((m.promo ? Math.abs(m.promo) : 0) << 12)) : -1;
}


  Object.assign(globalThis.DC, {
    START_FEN,
    FILES,
    RANKS,
    PIECE_CHAR,
    CHAR_PIECE,
    UNICODE_SYM,
    PIECE_VAL,
    MATE_SCORE,
    sqName,
    parseSq,
    moveKey
  });
})();
