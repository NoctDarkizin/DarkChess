(function () {
  globalThis.DC = globalThis.DC || {};
  const { FILES, RANKS, PIECE_CHAR, sqName, findKing } = globalThis.DC;

function isSquareAttacked(board, sq, bySide) {
  const r = sq >> 3;
  const c = sq & 7;

  // Peão
  const pr = r + bySide;
  if (pr >= 0 && pr < 8) {
    if (c > 0 && board[pr * 8 + c - 1] === bySide) return true;
    if (c < 7 && board[pr * 8 + c + 1] === bySide) return true;
  }

  // Cavalo
  const kn = 2 * bySide;
  const kOff = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  for (const [dr, dc] of kOff) {
    const nr = r + dr, nc = c + dc;
    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr * 8 + nc] === kn) return true;
  }

  // Rei
  const kg = 6 * bySide;
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr * 8 + nc] === kg) return true;
    }
  }

  // Diagonais (Bispo / Dama)
  const bPiece = 3 * bySide, qPiece = 5 * bySide;
  for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    let nr = r + dr, nc = c + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr * 8 + nc];
      if (p !== 0) {
        if (p === bPiece || p === qPiece) return true;
        break;
      }
      nr += dr; nc += dc;
    }
  }

  // Ortogonais (Torre / Dama)
  const rPiece = 4 * bySide;
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    let nr = r + dr, nc = c + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr * 8 + nc];
      if (p !== 0) {
        if (p === rPiece || p === qPiece) return true;
        break;
      }
      nr += dr; nc += dc;
    }
  }

  return false;
}

function inCheck(board, side) {
  const kSq = findKing(board, side);
  return kSq >= 0 && isSquareAttacked(board, kSq, -side);
}

function generatePseudoMoves(s, capturesOnly = false) {
  const moves = [];
  const { board, turn, castling, ep } = s;

  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (p === 0 || (p > 0 ? 1 : -1) !== turn) continue;

    const t = Math.abs(p);
    const r = sq >> 3;
    const c = sq & 7;

    if (t === 1) {
      const dir = -turn;
      const startRank = turn === 1 ? 6 : 1;
      const promoRank = turn === 1 ? 0 : 7;
      const nr = r + dir;
      if (nr >= 0 && nr < 8) {
        for (const dc of [-1, 1]) {
          const nc = c + dc;
          if (nc < 0 || nc > 7) continue;
          const to = nr * 8 + nc;
          const target = board[to];
          if (target !== 0 && (target > 0 ? 1 : -1) === -turn) {
            if (nr === promoRank) {
              for (const pr of [5, 4, 3, 2]) {
                moves.push({ from: sq, to, piece: p, captured: target, promo: pr * turn });
              }
            } else {
              moves.push({ from: sq, to, piece: p, captured: target });
            }
          } else if (to === ep) {
            moves.push({ from: sq, to, piece: p, captured: -turn, ep: true });
          }
        }
        const to1 = nr * 8 + c;
        if (board[to1] === 0) {
          if (nr === promoRank) {
            for (const pr of [5, 4, 3, 2]) {
              moves.push({ from: sq, to: to1, piece: p, captured: 0, promo: pr * turn });
            }
          } else if (!capturesOnly) {
            moves.push({ from: sq, to: to1, piece: p, captured: 0 });
            if (r === startRank) {
              const to2 = (r + dir * 2) * 8 + c;
              if (board[to2] === 0) {
                moves.push({ from: sq, to: to2, piece: p, captured: 0, pawnDouble: true });
              }
            }
          }
        }
      }
    } else if (t === 2) {
      const offs = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
      for (const [dr, dc] of offs) {
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
        const to = nr * 8 + nc, target = board[to];
        if (target === 0) {
          if (!capturesOnly) moves.push({ from: sq, to, piece: p, captured: 0 });
        } else if ((target > 0 ? 1 : -1) === -turn) {
          moves.push({ from: sq, to, piece: p, captured: target });
        }
      }
    } else if (t === 3 || t === 4 || t === 5) {
      const dirs = [];
      if (t === 3 || t === 5) dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
      if (t === 4 || t === 5) dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
      for (const [dr, dc] of dirs) {
        let nr = r + dr, nc = c + dc;
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          const to = nr * 8 + nc, target = board[to];
          if (target === 0) {
            if (!capturesOnly) moves.push({ from: sq, to, piece: p, captured: 0 });
          } else {
            if ((target > 0 ? 1 : -1) === -turn) moves.push({ from: sq, to, piece: p, captured: target });
            break;
          }
          nr += dr; nc += dc;
        }
      }
    } else if (t === 6) {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr, nc = c + dc;
          if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
          const to = nr * 8 + nc, target = board[to];
          if (target === 0) {
            if (!capturesOnly) moves.push({ from: sq, to, piece: p, captured: 0 });
          } else if ((target > 0 ? 1 : -1) === -turn) {
            moves.push({ from: sq, to, piece: p, captured: target });
          }
        }
      }
      if (!capturesOnly && !inCheck(board, turn)) {
        if (turn === 1) {
          if ((castling & 1) && board[61] === 0 && board[62] === 0 && board[63] === 4 &&
              !isSquareAttacked(board, 61, -1) && !isSquareAttacked(board, 62, -1)) {
            moves.push({ from: 60, to: 62, piece: p, captured: 0, castle: 'K' });
          }
          if ((castling & 2) && board[59] === 0 && board[58] === 0 && board[57] === 0 && board[56] === 4 &&
              !isSquareAttacked(board, 59, -1) && !isSquareAttacked(board, 58, -1)) {
            moves.push({ from: 60, to: 58, piece: p, captured: 0, castle: 'Q' });
          }
        } else {
          if ((castling & 4) && board[5] === 0 && board[6] === 0 && board[7] === -4 &&
              !isSquareAttacked(board, 5, 1) && !isSquareAttacked(board, 6, 1)) {
            moves.push({ from: 4, to: 6, piece: p, captured: 0, castle: 'k' });
          }
          if ((castling & 8) && board[3] === 0 && board[2] === 0 && board[1] === 0 && board[0] === -4 &&
              !isSquareAttacked(board, 3, 1) && !isSquareAttacked(board, 2, 1)) {
            moves.push({ from: 4, to: 2, piece: p, captured: 0, castle: 'q' });
          }
        }
      }
    }
  }
  return moves;
}

function makeMove(s, m) {
  const undo = {
    from: m.from, to: m.to, piece: m.piece, captured: m.captured,
    ep: s.ep, castling: s.castling, halfmove: s.halfmove, fullmove: s.fullmove,
    castle: m.castle, isEp: m.ep, promo: m.promo
  };
  const b = s.board;
  b[m.from] = 0;
  b[m.to] = m.promo ? m.promo : m.piece;

  if (m.ep) b[s.turn === 1 ? m.to + 8 : m.to - 8] = 0;
  if (m.castle === 'K') { b[63] = 0; b[61] = 4; }
  else if (m.castle === 'Q') { b[56] = 0; b[59] = 4; }
  else if (m.castle === 'k') { b[7] = 0; b[5] = -4; }
  else if (m.castle === 'q') { b[0] = 0; b[3] = -4; }

  if (m.from === 60 || m.to === 60) s.castling &= ~3;
  if (m.from === 4 || m.to === 4) s.castling &= ~12;
  if (m.from === 63 || m.to === 63) s.castling &= ~1;
  if (m.from === 56 || m.to === 56) s.castling &= ~2;
  if (m.from === 7 || m.to === 7) s.castling &= ~4;
  if (m.from === 0 || m.to === 0) s.castling &= ~8;

  s.ep = m.pawnDouble ? ((m.from + m.to) >> 1) : -1;
  s.halfmove = (Math.abs(m.piece) === 1 || m.captured !== 0) ? 0 : s.halfmove + 1;
  if (s.turn === -1) s.fullmove++;
  s.turn = -s.turn;
  return undo;
}

function unmakeMove(s, u) {
  s.turn = -s.turn;
  const b = s.board;
  b[u.from] = u.piece;
  if (u.isEp) {
    b[u.to] = 0;
    b[s.turn === 1 ? u.to + 8 : u.to - 8] = u.captured;
  } else {
    b[u.to] = u.captured;
  }
  if (u.castle === 'K') { b[63] = 4; b[61] = 0; }
  else if (u.castle === 'Q') { b[56] = 4; b[59] = 0; }
  else if (u.castle === 'k') { b[7] = -4; b[5] = 0; }
  else if (u.castle === 'q') { b[0] = -4; b[3] = 0; }

  s.ep = u.ep;
  s.castling = u.castling;
  s.halfmove = u.halfmove;
  s.fullmove = u.fullmove;
}

function generateLegalMoves(s, capturesOnly = false) {
  const pseudo = generatePseudoMoves(s, capturesOnly);
  const legal = [];
  const side = s.turn;
  for (const m of pseudo) {
    const u = makeMove(s, m);
    if (!inCheck(s.board, side)) legal.push(m);
    unmakeMove(s, u);
  }
  return legal;
}

function moveToSan(s, m) {
  if (m.castle === 'K' || m.castle === 'k' || m.castle === 'Q' || m.castle === 'q') {
    const base = (m.castle === 'K' || m.castle === 'k') ? 'O-O' : 'O-O-O';
    const u = makeMove(s, m);
    const chk = inCheck(s.board, s.turn);
    const mate = chk && generateLegalMoves(s).length === 0;
    unmakeMove(s, u);
    return base + (mate ? '#' : chk ? '+' : '');
  }

  const t = Math.abs(m.piece);
  let san = ['', '', 'N', 'B', 'R', 'Q', 'K'][t];

  if (t > 1) {
    const peers = generateLegalMoves(s).filter(x => x.piece === m.piece && x.to === m.to && x.from !== m.from);
    if (peers.length > 0) {
      const sameFile = peers.some(x => (x.from & 7) === (m.from & 7));
      const sameRank = peers.some(x => (x.from >> 3) === (m.from >> 3));
      if (!sameFile) san += FILES[m.from & 7];
      else if (!sameRank) san += RANKS[m.from >> 3];
      else san += sqName(m.from);
    }
  } else if (m.captured !== 0) {
    san += FILES[m.from & 7];
  }

  if (m.captured !== 0) san += 'x';
  san += sqName(m.to);
  if (m.promo) san += '=' + PIECE_CHAR[Math.abs(m.promo)];

  const u = makeMove(s, m);
  const chk = inCheck(s.board, s.turn);
  const mate = chk && generateLegalMoves(s).length === 0;
  unmakeMove(s, u);
  if (mate) san += '#';
  else if (chk) san += '+';
  return san;
}

function isInsufficientMaterial(board) {
  const pieces = [];
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (p !== 0 && Math.abs(p) !== 6) pieces.push({ t: Math.abs(p), sq: i });
  }
  if (pieces.length === 0) return true;
  if (pieces.length === 1 && (pieces[0].t === 2 || pieces[0].t === 3)) return true;
  if (pieces.length === 2 && pieces[0].t === 3 && pieces[1].t === 3) {
    const c0 = ((pieces[0].sq >> 3) + (pieces[0].sq & 7)) & 1;
    const c1 = ((pieces[1].sq >> 3) + (pieces[1].sq & 7)) & 1;
    if (c0 === c1) return true;
  }
  return false;
}

function checkGameOver(state) {
  const legal = generateLegalMoves(state);
  if (legal.length === 0) {
    if (inCheck(state.board, state.turn)) {
      return state.turn === 1 ? 'Xeque-mate! Pretas venceram.' : 'Xeque-mate! Brancas venceram.';
    }
    return 'Empate por afogamento!';
  }
  if (isInsufficientMaterial(state.board)) return 'Empate por material insuficiente.';
  if (state.halfmove >= 100) return 'Empate pela regra dos 50 lances.';
  return '';
}


  Object.assign(globalThis.DC, {
    isSquareAttacked,
    inCheck,
    generatePseudoMoves,
    makeMove,
    unmakeMove,
    generateLegalMoves,
    moveToSan,
    isInsufficientMaterial,
    checkGameOver
  });
})();
