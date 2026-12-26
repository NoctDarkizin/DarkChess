(function () {
  globalThis.DC = globalThis.DC || {};

/**
 * Tabela de Transposição (TT) fixa com TypedArrays (zero garbage collection).
 * Tamanho padrão: 2^19 = 524.288 entradas (~10 MB de RAM).
 */
const TT_EXACT = 0;
const TT_LOWER = 1; // beta cutoff (fail-high)
const TT_UPPER = 2; // alpha não melhorou (fail-low)

class TranspositionTable {
  constructor(powerOfTwo = 19) {
    this.size = 1 << powerOfTwo;
    this.mask = this.size - 1;
    this.keyHi = new Uint32Array(this.size);
    this.keyLo = new Uint32Array(this.size);
    this.score = new Int32Array(this.size);
    this.depth = new Int8Array(this.size);
    this.flag = new Uint8Array(this.size);
    this.bestMove = new Int32Array(this.size);
  }

  clear() {
    this.depth.fill(-128);
    this.bestMove.fill(-1);
  }

  probe(hi, lo) {
    const idx = lo & this.mask;
    if (this.depth[idx] !== -128 && this.keyHi[idx] === hi && this.keyLo[idx] === lo) {
      return {
        score: this.score[idx],
        depth: this.depth[idx],
        flag: this.flag[idx],
        bestKey: this.bestMove[idx]
      };
    }
    return null;
  }

  store(hi, lo, depth, score, flag, bestKey) {
    const idx = lo & this.mask;
    // Estratégia replace-by-depth ou slot vazio
    if (this.depth[idx] === -128 || depth >= this.depth[idx] || flag === TT_EXACT) {
      this.keyHi[idx] = hi;
      this.keyLo[idx] = lo;
      this.depth[idx] = depth;
      this.score[idx] = score;
      this.flag[idx] = flag;
      if (bestKey >= 0) this.bestMove[idx] = bestKey;
    }
  }
}


  Object.assign(globalThis.DC, {
    TT_EXACT,
    TT_LOWER,
    TT_UPPER,
    TranspositionTable
  });
})();
