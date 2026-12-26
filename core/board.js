(function () {
  globalThis.DC = globalThis.DC || {};
  const { START_FEN, PIECE_CHAR, CHAR_PIECE, PIECE_VAL, sqName, parseSq } = globalThis.DC;

/**
 * Cria um estado de jogo a partir de uma string FEN.
 */
function createGameFromFen(fen = START_FEN) {
  const parts = fen.trim().split(/\s+/);
  const board = new Int8Array(64);
  const rows = parts[0].split('/');

  for (let r = 0; r < 8; r++) {
    let c = 0;
    for (const ch of rows[r]) {
      if (ch >= '1' && ch <= '8') c += parseInt(ch, 10);
      else {
        board[r * 8 + c] = CHAR_PIECE[ch] || 0;
        c++;
      }
    }
  }

  const turn = parts[1] === 'b' ? -1 : 1;
  let castling = 0;
  const cStr = parts[2] || '-';
  if (cStr.includes('K')) castling |= 1;
  if (cStr.includes('Q')) castling |= 2;
  if (cStr.includes('k')) castling |= 4;
  if (cStr.includes('q')) castling |= 8;

  const ep = parts[3] && parts[3] !== '-' ? parseSq(parts[3]) : -1;
  const halfmove = parseInt(parts[4] || '0', 10);
  const fullmove = parseInt(parts[5] || '1', 10);

  return { board, turn, castling, ep, halfmove, fullmove };
}

/**
 * Clona o estado de forma segura para workers e histórico.
 */
function cloneState(s) {
  return {
    board: new Int8Array(s.board),
    turn: s.turn,
    castling: s.castling,
    ep: s.ep,
    halfmove: s.halfmove,
    fullmove: s.fullmove
  };
}

/**
 * Converte um estado para FEN.
 */
function stateToFen(s) {
  let fen = '';
  for (let r = 0; r < 8; r++) {
    let empty = 0;
    for (let c = 0; c < 8; c++) {
      const p = s.board[r * 8 + c];
      if (p === 0) empty++;
      else {
        if (empty) { fen += empty; empty = 0; }
        fen += PIECE_CHAR[p];
      }
    }
    if (empty) fen += empty;
    if (r < 7) fen += '/';
  }

  let cStr = '';
  if (s.castling & 1) cStr += 'K';
  if (s.castling & 2) cStr += 'Q';
  if (s.castling & 4) cStr += 'k';
  if (s.castling & 8) cStr += 'q';
  if (!cStr) cStr = '-';

  return `${fen} ${s.turn === 1 ? 'w' : 'b'} ${cStr} ${s.ep >= 0 ? sqName(s.ep) : '-'} ${s.halfmove} ${s.fullmove}`;
}

function findKing(board, side) {
  const k = 6 * side;
  for (let i = 0; i < 64; i++) if (board[i] === k) return i;
  return -1;
}

function materialOf(board, side) {
  let sum = 0;
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if ((p > 0 ? 1 : p < 0 ? -1 : 0) === side) {
      const t = Math.abs(p);
      if (t < 6) sum += PIECE_VAL[t];
    }
  }
  return sum;
}


  Object.assign(globalThis.DC, {
    createGameFromFen,
    cloneState,
    stateToFen,
    findKing,
    materialOf
  });
})();
