(function () {
  globalThis.DC = globalThis.DC || {};

/**
 * Zobrist Hashing rápido com par de inteiros 32-bit (sem custo de BigInt).
 * Permite chaves de 64 bits de baixa colisão para a Tabela de Transposição.
 */
function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };
}

const rng = createRng(0xD4AC4E55);

// 13 índices de peça (p + 6 -> 0..12) × 64 casas
const PIECE_HI = new Uint32Array(13 * 64);
const PIECE_LO = new Uint32Array(13 * 64);
for (let i = 0; i < PIECE_HI.length; i++) {
  PIECE_HI[i] = rng();
  PIECE_LO[i] = rng();
}

const CASTLE_HI = new Uint32Array(16);
const CASTLE_LO = new Uint32Array(16);
for (let i = 0; i < 16; i++) {
  CASTLE_HI[i] = rng();
  CASTLE_LO[i] = rng();
}

const EP_HI = new Uint32Array(65);
const EP_LO = new Uint32Array(65);
for (let i = 0; i < 65; i++) {
  EP_HI[i] = rng();
  EP_LO[i] = rng();
}

const SIDE_HI = rng();
const SIDE_LO = rng();

/**
 * Calcula o hash Zobrist 64-bit dividido em { hi, lo }.
 */
function computeHash(s) {
  let hi = 0;
  let lo = 0;
  const b = s.board;
  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq];
    if (p !== 0) {
      const idx = (p + 6) * 64 + sq;
      hi ^= PIECE_HI[idx];
      lo ^= PIECE_LO[idx];
    }
  }
  hi ^= CASTLE_HI[s.castling & 15];
  lo ^= CASTLE_LO[s.castling & 15];

  const epIdx = s.ep >= 0 ? s.ep : 64;
  hi ^= EP_HI[epIdx];
  lo ^= EP_LO[epIdx];

  if (s.turn === -1) {
    hi ^= SIDE_HI;
    lo ^= SIDE_LO;
  }
  return { hi: hi >>> 0, lo: lo >>> 0 };
}


  Object.assign(globalThis.DC, {
    computeHash
  });
})();
