/**
 * Web Worker clássico da DarkChess (funciona em Live Server / HTTP).
 * Quando index.html é aberto via file://, ui/app.js faz fallback automático sem travar.
 */
importScripts(
  '../core/constants.js',
  '../data/classifications.js',
  '../data/openings.js',
  '../core/board.js',
  '../core/moves.js',
  './zobrist.js',
  './tt.js',
  './eval.js',
  './search.js',
  '../analysis/classifier.js'
);

const {
  MATE_SCORE,
  cloneState,
  generateLegalMoves,
  inCheck,
  moveToSan,
  DarkChessSearch,
  lookupOpening,
  pickBookSan,
  classifyMove,
  accuracyFromLoss
} = globalThis.DC;

const engine = new DarkChessSearch();

function hydrateState(raw) {
  return {
    board: new Int8Array(raw.board),
    turn: raw.turn,
    castling: raw.castling,
    ep: raw.ep,
    halfmove: raw.halfmove,
    fullmove: raw.fullmove
  };
}

self.onmessage = e => {
  const msg = e.data;

  if (msg.type === 'reset') {
    engine.clearTT();
    engine.resetHeuristics();
    return;
  }

  if (msg.type === 'searchBest') {
    const state = hydrateState(msg.state);
    const sanList = msg.sans || [];

    if (sanList.length < 12) {
      const bookSan = pickBookSan(sanList);
      if (bookSan) {
        const legal = generateLegalMoves(state);
        const match = legal.find(m => moveToSan(state, m).replace(/[+#]$/, '') === bookSan.replace(/[+#]$/, ''));
        if (match) {
          self.postMessage({ type: 'bestMove', requestId: msg.requestId, move: match, score: 0, nodes: 0, depth: 0, fromBook: true });
          return;
        }
      }
    }

    const res = engine.searchTopMoves(state, msg.depth, 1);
    self.postMessage({
      type: 'bestMove',
      requestId: msg.requestId,
      move: res.ranked[0] ? res.ranked[0].move : null,
      score: res.bestScore,
      nodes: res.nodes,
      depth: res.depth,
      fromBook: false
    });
    return;
  }

  if (msg.type === 'analyzeGame') {
    const entries = msg.entries;
    const depth = msg.depth;
    const runningSans = [];
    let wLoss = 0, wCount = 0;
    let bLoss = 0, bCount = 0;

    for (let i = 0; i < entries.length; i++) {
      const item = entries[i];
      const stateBefore = hydrateState(item.stateBefore);
      const stateAfter = hydrateState(item.stateAfter);
      runningSans.push(item.san);

      const inBook = lookupOpening(runningSans) !== null;
      const beforeRes = engine.searchTopMoves(stateBefore, depth, 2);
      const bestEntry = beforeRes.ranked[0] || null;
      const secondEntry = beforeRes.ranked[1] || null;
      const bestScore = bestEntry ? bestEntry.score : 0;
      const secondScore = secondEntry ? secondEntry.score : null;

      const sAfter = cloneState(stateAfter);
      const legalAfter = generateLegalMoves(sAfter);
      let playedScoreMover;
      if (legalAfter.length === 0) {
        playedScoreMover = inCheck(sAfter.board, sAfter.turn) ? (MATE_SCORE - 1) : 0;
      } else {
        playedScoreMover = -engine.pvs(sAfter, Math.max(0, depth - 1), -MATE_SCORE - 10, MATE_SCORE + 10, 1, true);
      }

      const cpLoss = Math.max(0, bestScore - playedScoreMover);
      const clsRes = classifyMove({
        stateBefore,
        stateAfter,
        move: item.move,
        bestMove: bestEntry ? bestEntry.move : null,
        bestScore,
        secondScore,
        playedScore: playedScoreMover,
        plyIndex: i,
        inBook
      });

      const finalLoss = clsRes.key === 'book' ? 0 : cpLoss;
      if (i % 2 === 0) { wLoss += finalLoss; wCount++; }
      else { bLoss += finalLoss; bCount++; }

      self.postMessage({
        type: 'analyzeProgress',
        index: i,
        total: entries.length,
        result: {
          bestMove: bestEntry ? bestEntry.move : null,
          bestSan: bestEntry ? moveToSan(stateBefore, bestEntry.move) : null,
          evalWhite: playedScoreMover * stateBefore.turn,
          clsKey: clsRes.key,
          note: clsRes.note,
          cpLoss: finalLoss,
          nodes: beforeRes.nodes
        }
      });
    }

    self.postMessage({
      type: 'analyzeDone',
      whiteAcc: wCount > 0 ? accuracyFromLoss(wLoss / wCount) : null,
      blackAcc: bCount > 0 ? accuracyFromLoss(bLoss / bCount) : null
    });
  }
};
