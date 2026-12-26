(function () {
  globalThis.DC = globalThis.DC || {};
  const { MATE_SCORE, PIECE_VAL, materialOf, isSquareAttacked, CLASSIFIER_THRESHOLDS: T } = globalThis.DC;

/**
 * Detecta se o lance configura um sacrifício tático imediato ou entrega de peça valiosa.
 */
function isSacrifice(stateBefore, move, stateAfter) {
  const mover = stateBefore.turn;
  const matBefore = materialOf(stateBefore.board, mover);
  const matAfter = materialOf(stateAfter.board, mover);
  const matDiff = matBefore - matAfter;
  const movedVal = PIECE_VAL[Math.abs(move.piece)];

  const destAttackedByEnemy = isSquareAttacked(stateAfter.board, move.to, -mover);
  const destVal = PIECE_VAL[Math.abs(stateAfter.board[move.to])];
  if (destAttackedByEnemy && destVal >= 300) {
    const capturedVal = move.captured ? PIECE_VAL[Math.abs(move.captured)] : 0;
    if (capturedVal < destVal - 50) return true;
  }
  if (matDiff >= 200 && movedVal >= 300) return true;
  return false;
}

/**
 * Classifica um lance em uma das 10 categorias oficiais da DarkChess.
 */
function classifyMove({
  stateBefore,
  stateAfter,
  move,
  bestMove,
  bestScore,
  secondScore,
  playedScore,
  plyIndex,
  inBook
}) {
  if (inBook && plyIndex < T.maxBookPly) {
    return { key: 'book', note: 'Lance teórico conhecido da abertura.' };
  }

  const isBest =
    bestMove &&
    move.from === bestMove.from &&
    move.to === bestMove.to &&
    (move.promo || 0) === (bestMove.promo || 0);

  const cpLoss = Math.max(0, bestScore - playedScore);
  const gapToSecond = secondScore !== null ? bestScore - secondScore : 0;

  // Brilhante (!!)
  if (isSacrifice(stateBefore, move, stateAfter) && cpLoss <= T.brilliantMaxLoss && playedScore >= T.brilliantMinEval && !move.promo && plyIndex >= 6) {
    return { key: 'brilliant', note: 'Sacrifício forte que mantém ou amplia a vantagem!' };
  }

  // Perdedor (deixa escapar vitória ou mate forçado)
  if (bestScore >= T.missPrevMinEval && playedScore <= T.missPostMaxEval && !isBest) {
    return { key: 'miss', note: 'Deixou escapar uma posição vencedora.' };
  }
  if (bestScore > MATE_SCORE - 200 && playedScore < 300 && !isBest) {
    return { key: 'miss', note: 'Perdeu uma sequência forçada de mate.' };
  }

  // Excelente (!)
  if ((isBest || cpLoss <= T.greatMaxLoss) && gapToSecond >= T.greatMinGap && playedScore >= -50) {
    return { key: 'great', note: 'Lance único ou muito superior às alternativas.' };
  }

  // Melhor lance (★)
  if (isBest || cpLoss <= T.bestMaxLoss) {
    return { key: 'best', note: 'O lance mais forte segundo a DarkChess.' };
  }

  // Ótimo
  if (cpLoss <= T.excellentMaxLoss) {
    return { key: 'excellent', note: 'Lance muito bom, com perda mínima.' };
  }

  // Bom
  if (cpLoss <= T.goodMaxLoss) {
    return { key: 'good', note: 'Lance sólido e correto.' };
  }

  // Imprecisão (?!)
  if (cpLoss <= T.inaccuracyMaxLoss) {
    return { key: 'inaccuracy', note: 'Pequeno erro que piora a posição.' };
  }

  // Erro (?)
  if (cpLoss <= T.mistakeMaxLoss) {
    return { key: 'mistake', note: 'Erro significativo que entrega vantagem.' };
  }

  // Erro grave (??)
  return { key: 'blunder', note: 'Erro muito sério que pode mudar completamente a partida.' };
}

/**
 * Fórmula exponencial de precisão inspirada na análise moderna.
 */
function accuracyFromLoss(avgCpLoss) {
  const acc = 103.1668 * Math.exp(-0.04354 * Math.max(0, avgCpLoss / 10)) - 3.1669;
  return Math.max(10, Math.min(100, acc));
}


  Object.assign(globalThis.DC, {
    isSacrifice,
    classifyMove,
    accuracyFromLoss
  });
})();
