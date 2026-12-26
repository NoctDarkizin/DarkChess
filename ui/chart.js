(function () {
  globalThis.DC = globalThis.DC || {};
  const { evaluate } = globalThis.DC;

/**
 * Desenha o gráfico de avaliação da partida em um <canvas>.
 */
function renderEvalChart(canvas, moveHistory, viewPly) {
  const rect = canvas.parentElement.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(200, rect.width);
  const h = Math.max(60, rect.height);
  canvas.width = w * dpr;
  canvas.height = h * dpr;

  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  ctx.fillStyle = '#141824';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(148,163,184,0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();

  const pts = [0];
  for (const e of moveHistory) {
    const val = e.evalWhite !== null ? e.evalWhite : evaluate(e.stateAfter) * e.stateAfter.turn;
    pts.push(Math.max(-800, Math.min(800, val)));
  }
  if (pts.length < 2) return;

  const toX = i => (i / (pts.length - 1)) * w;
  const toY = v => h / 2 - (v / 800) * (h * 0.44);

  ctx.beginPath();
  ctx.moveTo(toX(0), h / 2);
  pts.forEach((v, i) => ctx.lineTo(toX(i), toY(v)));
  ctx.lineTo(toX(pts.length - 1), h / 2);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(241,245,249,0.55)');
  grad.addColorStop(0.5, 'rgba(148,163,184,0.18)');
  grad.addColorStop(1, 'rgba(15,23,42,0.55)');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  pts.forEach((v, i) => (i === 0 ? ctx.moveTo(toX(i), toY(v)) : ctx.lineTo(toX(i), toY(v))));
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.stroke();

  const cx = toX(viewPly);
  const cy = toY(pts[viewPly] || 0);
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#facc15';
  ctx.fill();
  ctx.strokeStyle = '#0b0d12';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}


  Object.assign(globalThis.DC, {
    renderEvalChart
  });
})();
