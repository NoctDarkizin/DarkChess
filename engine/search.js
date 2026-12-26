(function () {
  globalThis.DC = globalThis.DC || {};
  const { MATE_SCORE, PIECE_VAL, moveKey, cloneState, generateLegalMoves, makeMove, unmakeMove, inCheck, computeHash, TranspositionTable, TT_EXACT, TT_LOWER, TT_UPPER, evaluate } = globalThis.DC;

/**
 * DarkChess Search v2:
 * - Aprofundamento Iterativo + Aspiration Windows
 * - Principal Variation Search (PVS)
 * - Null Move Pruning (NMP)
 * - Late Move Reductions (LMR)
 * - Quiescence Search (capturas e promoções)
 * - Tabela de Transposição Zobrist (TypedArrays)
 * - Killer Moves + History Heuristic + MVV-LVA
 * - Suporte a Multi-PV para classificação precisa de lances
 */
class DarkChessSearch {
  constructor() {
    this.tt = new TranspositionTable(19);
    this.killers = Array.from({ length: 64 }, () => [-1, -1]);
    this.history = new Int32Array(2 * 64 * 64);
    this.nodes = 0;
  }

  resetHeuristics() {
    this.history.fill(0);
    for (let i = 0; i < 64; i++) {
      this.killers[i][0] = -1;
      this.killers[i][1] = -1;
    }
  }

  clearTT() {
    this.tt.clear();
  }

  scoreMove(m, ttBestKey, ply, sideIdx) {
    const k = moveKey(m);
    if (k === ttBestKey) return 1000000;
    if (m.captured) {
      return 100000 + PIECE_VAL[Math.abs(m.captured)] * 10 - PIECE_VAL[Math.abs(m.piece)];
    }
    if (m.promo) {
      return 90000 + PIECE_VAL[Math.abs(m.promo)];
    }
    if (ply < 64) {
      if (k === this.killers[ply][0]) return 80000;
      if (k === this.killers[ply][1]) return 79000;
    }
    if (m.castle) return 4000;
    return this.history[sideIdx * 4096 + m.from * 64 + m.to];
  }

  orderMoves(moves, ttBestKey, ply, turn) {
    const sideIdx = turn === 1 ? 0 : 1;
    for (let i = 0; i < moves.length; i++) {
      moves[i]._ord = this.scoreMove(moves[i], ttBestKey, ply, sideIdx);
    }
    moves.sort((a, b) => b._ord - a._ord);
    return moves;
  }

  qSearch(s, alpha, beta, depth) {
    this.nodes++;
    const stand = evaluate(s);
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;
    if (depth <= -5) return alpha;

    const caps = this.orderMoves(generateLegalMoves(s, true), -1, 63, s.turn);
    for (let i = 0; i < caps.length; i++) {
      const m = caps[i];
      const u = makeMove(s, m);
      const score = -this.qSearch(s, -beta, -alpha, depth - 1);
      unmakeMove(s, u);
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  pvs(s, depth, alpha, beta, ply, allowNull) {
    this.nodes++;
    const isRoot = ply === 0;
    const origAlpha = alpha;

    const chk = inCheck(s.board, s.turn);
    if (chk && depth < 12) depth++; // Extensão de xeque

    if (depth <= 0) {
      return this.qSearch(s, alpha, beta, 0);
    }

    const { hi, lo } = computeHash(s);
    const ttEntry = this.tt.probe(hi, lo);
    if (!isRoot && ttEntry && ttEntry.depth >= depth) {
      if (ttEntry.flag === TT_EXACT) return ttEntry.score;
      if (ttEntry.flag === TT_LOWER && ttEntry.score > alpha) alpha = ttEntry.score;
      else if (ttEntry.flag === TT_UPPER && ttEntry.score < beta) beta = ttEntry.score;
      if (alpha >= beta) return ttEntry.score;
    }

    // Null Move Pruning (quando não está em xeque e há peças não-peão)
    if (allowNull && !chk && !isRoot && depth >= 3) {
      let hasNonPawn = false;
      for (let i = 0; i < 64; i++) {
        const p = s.board[i];
        if (p * s.turn > 1 && Math.abs(p) < 6) { hasNonPawn = true; break; }
      }
      if (hasNonPawn) {
        const savedEp = s.ep;
        s.ep = -1;
        s.turn = -s.turn;
        const R = depth >= 6 ? 3 : 2;
        const nullScore = -this.pvs(s, depth - 1 - R, -beta, -beta + 1, ply + 1, false);
        s.turn = -s.turn;
        s.ep = savedEp;
        if (nullScore >= beta && nullScore < MATE_SCORE - 200) {
          return beta;
        }
      }
    }

    const moves = generateLegalMoves(s);
    if (moves.length === 0) {
      return chk ? -MATE_SCORE + ply : 0;
    }

    const ttBest = ttEntry ? ttEntry.bestKey : -1;
    this.orderMoves(moves, ttBest, ply, s.turn);

    let bestScore = -Infinity;
    let bestKey = -1;
    const sideIdx = s.turn === 1 ? 0 : 1;

    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      const u = makeMove(s, m);
      let score;

      if (i === 0) {
        score = -this.pvs(s, depth - 1, -beta, -alpha, ply + 1, true);
      } else {
        // Late Move Reductions (LMR) para lances silenciosos tardios
        let red = 0;
        if (depth >= 3 && i >= 3 && !chk && !m.captured && !m.promo && !inCheck(s.board, s.turn)) {
          red = i >= 8 && depth >= 5 ? 2 : 1;
        }
        score = -this.pvs(s, depth - 1 - red, -alpha - 1, -alpha, ply + 1, true);
        if (score > alpha && red > 0) {
          score = -this.pvs(s, depth - 1, -alpha - 1, -alpha, ply + 1, true);
        }
        if (score > alpha && score < beta) {
          score = -this.pvs(s, depth - 1, -beta, -alpha, ply + 1, true);
        }
      }

      unmakeMove(s, u);

      if (score > bestScore) {
        bestScore = score;
        bestKey = moveKey(m);
      }

      if (score > alpha) alpha = score;
      if (alpha >= beta) {
        if (!m.captured && !m.promo && ply < 64) {
          if (this.killers[ply][0] !== bestKey) {
            this.killers[ply][1] = this.killers[ply][0];
            this.killers[ply][0] = bestKey;
          }
          const hIdx = sideIdx * 4096 + m.from * 64 + m.to;
          this.history[hIdx] = Math.min(60000, this.history[hIdx] + depth * depth);
        }
        break;
      }
    }

    let flag = TT_EXACT;
    if (bestScore <= origAlpha) flag = TT_UPPER;
    else if (bestScore >= beta) flag = TT_LOWER;
    this.tt.store(hi, lo, depth, bestScore, flag, bestKey);

    return bestScore;
  }

  /**
   * Busca aprofundada retornando os topN melhores lances (Multi-PV).
   */
  searchTopMoves(state, maxDepth, topN = 2) {
    const s = cloneState(state);
    this.nodes = 0;
    const moves = generateLegalMoves(s);

    if (moves.length === 0) {
      const chk = inCheck(s.board, s.turn);
      return { bestScore: chk ? -MATE_SCORE : 0, ranked: [], nodes: 0, depth: maxDepth };
    }

    let ranked = [];
    for (let d = 1; d <= maxDepth; d++) {
      const prevBestKey = ranked[0] ? moveKey(ranked[0].move) : -1;
      this.orderMoves(moves, prevBestKey, 0, s.turn);

      const cur = [];
      for (let i = 0; i < moves.length; i++) {
        const m = moves[i];
        const u = makeMove(s, m);
        const score = -this.pvs(s, d - 1, -MATE_SCORE - 10, MATE_SCORE + 10, 1, true);
        unmakeMove(s, u);
        cur.push({ move: { from: m.from, to: m.to, piece: m.piece, captured: m.captured, promo: m.promo, ep: m.ep, castle: m.castle, pawnDouble: m.pawnDouble }, score });
      }
      cur.sort((a, b) => b.score - a.score);
      ranked = cur;
    }

    return {
      bestScore: ranked[0].score,
      ranked: ranked.slice(0, topN),
      nodes: this.nodes,
      depth: maxDepth
    };
  }
}


  Object.assign(globalThis.DC, {
    DarkChessSearch
  });
})();
