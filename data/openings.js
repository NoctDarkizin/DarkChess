(function () {
  globalThis.DC = globalThis.DC || {};

/**
 * Livro de aberturas da DarkChess (notação SAN) + partida de demonstração.
 */
const OPENING_BOOK = [
  { name: 'Abertura Italiana', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'] },
  { name: 'Giuoco Piano', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3'] },
  { name: 'Ataque Fried Liver / Dois Cavalos', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5'] },
  { name: 'Ruy Lopez (Espanhola)', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'] },
  { name: 'Ruy Lopez · Defesa Morphy', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O'] },
  { name: 'Abertura Escocesa', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4'] },
  { name: 'Defesa Petrov (Russa)', moves: ['e4', 'e5', 'Nf3', 'Nf6'] },
  { name: 'Abertura de Viena', moves: ['e4', 'e5', 'Nc3'] },
  { name: 'Gambito do Rei', moves: ['e4', 'e5', 'f4'] },
  { name: 'Defesa Philidor', moves: ['e4', 'e5', 'Nf3', 'd6'] },
  { name: 'Defesa Siciliana', moves: ['e4', 'c5'] },
  { name: 'Siciliana Aberta · Najdorf', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'] },
  { name: 'Siciliana Dragão', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6'] },
  { name: 'Siciliana Alapin', moves: ['e4', 'c5', 'c3'] },
  { name: 'Defesa Francesa', moves: ['e4', 'e6', 'd4', 'd5'] },
  { name: 'Francesa · Variante do Avanço', moves: ['e4', 'e6', 'd4', 'd5', 'e5'] },
  { name: 'Defesa Caro-Kann', moves: ['e4', 'c6', 'd4', 'd5'] },
  { name: 'Defesa Escandinava', moves: ['e4', 'd5', 'exd5', 'Qxd5'] },
  { name: 'Defesa Pirc', moves: ['e4', 'd6', 'd4', 'Nf6', 'Nc3', 'g6'] },
  { name: 'Gambito da Dama', moves: ['d4', 'd5', 'c4'] },
  { name: 'Gambito da Dama Recusado', moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6'] },
  { name: 'Defesa Eslava', moves: ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6'] },
  { name: 'Sistema London', moves: ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4'] },
  { name: 'Sistema London', moves: ['d4', 'd5', 'Bf4'] },
  { name: 'Defesa Índia do Rei', moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7'] },
  { name: 'Defesa Nimzo-Índia', moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4'] },
  { name: 'Abertura Catalã', moves: ['d4', 'Nf6', 'c4', 'e6', 'g3'] },
  { name: 'Abertura Inglesa', moves: ['c4', 'e5', 'Nc3'] },
  { name: 'Abertura Réti', moves: ['Nf3', 'd5', 'c4'] },
  { name: 'Gambito do Estudante (Scholar)', moves: ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5'] },
  { name: 'Abertura de Dama · Peão da Dama', moves: ['d4', 'd5'] },
  { name: 'Abertura de Rei · Peão do Rei', moves: ['e4', 'e5'] }
];

const SAMPLE_PGN =
  '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+ 7. Nc3 Nxe4 8. O-O Bxc3 9. d5 Bf6 10. Re1 Ne7 11. Rxe4 d6 12. Bg5 Bxg5 13. Nxg5 O-O 14. Nxh7 Kxh7 15. Qh5+ Kg8 16. Rh4 f5 17. Be2 Bd7 18. Re1 Ng6 19. Qh7+ Kf7 20. Rh6 Qf6 21. Bh5';

/** Verifica se a sequência atual ainda pertence à teoria de abertura. */
function lookupOpening(sanList) {
  for (const op of OPENING_BOOK) {
    if (sanList.length <= op.moves.length) {
      let ok = true;
      for (let i = 0; i < sanList.length; i++) {
        if (sanList[i] !== op.moves[i]) { ok = false; break; }
      }
      if (ok) return op.name;
    }
  }
  return null;
}

/** Retorna o nome mais específico da abertura já completada. */
function exactOpeningName(sanList) {
  let best = null;
  for (const op of OPENING_BOOK) {
    if (op.moves.length <= sanList.length) {
      let ok = true;
      for (let i = 0; i < op.moves.length; i++) {
        if (sanList[i] !== op.moves[i]) { ok = false; break; }
      }
      if (ok && (!best || op.moves.length > best.len)) {
        best = { name: op.name, len: op.moves.length };
      }
    }
  }
  return best ? best.name : null;
}

/** Sugere um lance de livro para a engine, se existir. */
function pickBookSan(sanList) {
  const candidates = [];
  for (const op of OPENING_BOOK) {
    if (sanList.length < op.moves.length) {
      let ok = true;
      for (let i = 0; i < sanList.length; i++) {
        if (sanList[i] !== op.moves[i]) { ok = false; break; }
      }
      if (ok) candidates.push(op.moves[sanList.length]);
    }
  }
  if (candidates.length === 0) return null;
  return candidates[Math.floor(Math.random() * candidates.length)];
}


  Object.assign(globalThis.DC, {
    OPENING_BOOK,
    SAMPLE_PGN,
    lookupOpening,
    exactOpeningName,
    pickBookSan
  });
})();
