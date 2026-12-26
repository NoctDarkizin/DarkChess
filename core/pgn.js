(function () {
  globalThis.DC = globalThis.DC || {};
  const { START_FEN, createGameFromFen, cloneState, generateLegalMoves, makeMove, moveToSan } = globalThis.DC;

/**
 * Faz o parse de uma string FEN ou PGN e devolve { state, history }.
 */
function parsePgnOrFen(raw) {
  const text = raw.trim();
  if (!text) return { error: 'Entrada vazia.' };

  if (/^[rnbqkpRNBQKP1-8\/]+\s+[wb]\s+/.test(text)) {
    return { state: createGameFromFen(text), history: [], isFen: true };
  }

  const cleaned = text
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\d+\.+/g, ' ')
    .replace(/(1-0|0-1|1\/2-1\/2|\*)/g, ' ')
    .trim();

  const tokens = cleaned.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return { error: 'Nenhum lance encontrado no PGN.' };

  const s = createGameFromFen(START_FEN);
  const history = [];

  for (const tok of tokens) {
    const legal = generateLegalMoves(s);
    const normTok = tok.replace(/[+#!?]+$/g, '');
    const match = legal.find(m => moveToSan(s, m).replace(/[+#]+$/g, '') === normTok);
    if (!match) return { error: `Lance inválido no PGN: ${tok}` };

    const stateBefore = cloneState(s);
    const san = moveToSan(s, match);
    makeMove(s, match);
    const stateAfter = cloneState(s);
    history.push({
      san,
      move: match,
      stateBefore,
      stateAfter,
      evalWhite: null,
      bestMove: null,
      bestSan: null,
      clsKey: null,
      note: null,
      cpLoss: null
    });
  }

  return { state: s, history, isFen: false };
}

function exportPgn(moveHistory) {
  let out = '';
  for (let i = 0; i < moveHistory.length; i += 2) {
    out += `${Math.floor(i / 2) + 1}. ${moveHistory[i].san}`;
    if (i + 1 < moveHistory.length) out += ` ${moveHistory[i + 1].san}`;
    out += ' ';
  }
  return out.trim();
}


  Object.assign(globalThis.DC, {
    parsePgnOrFen,
    exportPgn
  });
})();
