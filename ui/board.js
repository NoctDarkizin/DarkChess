(function () {
  globalThis.DC = globalThis.DC || {};
  const { FILES, RANKS, findKing, inCheck, CLS_MAP, pieceSVG } = globalThis.DC;

function drawArrow(svg, fromSq, toSq, flipped, color = 'rgba(56, 189, 248, 0.78)') {
  svg.innerHTML = '';
  if (fromSq === null || fromSq === undefined || toSq === null || toSq === undefined) return;

  const toXY = sq => {
    let r = sq >> 3, c = sq & 7;
    if (flipped) { r = 7 - r; c = 7 - c; }
    return { x: c * 100 + 50, y: r * 100 + 50 };
  };

  const p1 = toXY(fromSq), p2 = toXY(toSq);
  const dx = p2.x - p1.x, dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy);
  if (len < 10) return;

  const ux = dx / len, uy = dy / len;
  const ex = p2.x - ux * 26, ey = p2.y - uy * 26;
  const sx = p1.x + ux * 18, sy = p1.y + uy * 18;
  const headLen = 28, headW = 20;
  const bx = p2.x - ux * headLen, by = p2.y - uy * headLen;
  const lx = bx - uy * headW, ly = by + ux * headW;
  const rx = bx + uy * headW, ry = by - ux * headW;

  svg.innerHTML = `
    <line x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" stroke="${color}" stroke-width="14" stroke-linecap="round"/>
    <polygon points="${p2.x},${p2.y} ${lx},${ly} ${rx},${ry}" fill="${color}"/>
  `;
}

function renderBoard({
  grid,
  arrowSvg,
  state,
  lastEntry,
  flipped,
  selectedSq,
  legalForSelected,
  hintArrow,
  onPointerDown
}) {
  grid.innerHTML = '';
  const kingInCheckSq = inCheck(state.board, state.turn) ? findKing(state.board, state.turn) : -1;

  for (let vr = 0; vr < 8; vr++) {
    for (let vc = 0; vc < 8; vc++) {
      const r = flipped ? 7 - vr : vr;
      const c = flipped ? 7 - vc : vc;
      const sq = r * 8 + c;
      const isLight = ((r + c) & 1) === 0;

      const el = document.createElement('div');
      el.className = 'sq ' + (isLight ? 'light' : 'dark');
      el.dataset.sq = sq;

      if (lastEntry && lastEntry.move.from === sq) el.classList.add('hl-from');
      if (lastEntry && lastEntry.move.to === sq) el.classList.add('hl-to');
      if (selectedSq === sq) el.classList.add('hl-sel');
      if (kingInCheckSq === sq) el.classList.add('hl-check');

      if (vc === 0) {
        const rk = document.createElement('span');
        rk.className = 'coord rank';
        rk.textContent = RANKS[r];
        el.appendChild(rk);
      }
      if (vr === 7) {
        const fl = document.createElement('span');
        fl.className = 'coord file';
        fl.textContent = FILES[c];
        el.appendChild(fl);
      }

      const p = state.board[sq];
      if (p !== 0) el.insertAdjacentHTML('beforeend', pieceSVG(p));

      if (legalForSelected.some(m => m.to === sq)) {
        const marker = document.createElement('div');
        marker.className = (p !== 0 || sq === state.ep) ? 'legal-ring' : 'legal-dot';
        el.appendChild(marker);
      }

      if (lastEntry && lastEntry.move.to === sq && lastEntry.clsKey) {
        const cls = CLS_MAP[lastEntry.clsKey];
        if (cls) {
          const badge = document.createElement('div');
          badge.className = 'board-badge';
          badge.style.background = cls.color;
          badge.textContent = cls.symbol;
          badge.title = `${cls.label}: ${cls.desc}`;
          el.appendChild(badge);
        }
      }

      el.addEventListener('pointerdown', e => onPointerDown(sq, e));
      grid.appendChild(el);
    }
  }

  if (hintArrow) {
    drawArrow(arrowSvg, hintArrow.from, hintArrow.to, flipped, 'rgba(56, 189, 248, 0.82)');
  } else if (lastEntry && lastEntry.bestMove && ['inaccuracy', 'mistake', 'blunder', 'miss'].includes(lastEntry.clsKey)) {
    drawArrow(arrowSvg, lastEntry.bestMove.from, lastEntry.bestMove.to, flipped, 'rgba(132, 204, 22, 0.78)');
  } else {
    drawArrow(arrowSvg, null, null, flipped);
  }
}


  Object.assign(globalThis.DC, {
    drawArrow,
    renderBoard
  });
})();
