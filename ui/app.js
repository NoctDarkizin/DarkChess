(function () {
  const {
    START_FEN, MATE_SCORE, UNICODE_SYM,
    createGameFromFen, cloneState, materialOf,
    generateLegalMoves, makeMove, moveToSan, inCheck, checkGameOver,
    parsePgnOrFen, exportPgn,
    DarkChessSearch, evaluate,
    CLASSIFICATIONS, CLS_MAP,
    SAMPLE_PGN, exactOpeningName, lookupOpening, pickBookSan,
    classifyMove, accuracyFromLoss,
    pieceSVG, playSfx, setSoundEnabled, isSoundEnabled,
    renderBoard, renderEvalChart
  } = globalThis.DC;

  const $ = id => document.getElementById(id);

  // Estado global da UI
  let liveState = createGameFromFen(START_FEN);
  let moveHistory = [];
  let viewPly = 0;
  let flipped = false;
  let selectedSq = -1;
  let legalForSelected = [];
  let hintArrow = null;
  let engineThinking = false;
  let analyzing = false;
  let dragInfo = null;
  let gameOverText = '';
  let whiteAcc = null;
  let blackAcc = null;
  let lastNodes = 0;
  let requestCounter = 0;
  const pendingHintRequests = new Map();

  // Tenta iniciar o Web Worker (HTTP/Live Server). Se estiver em file://, usa fallback direto.
  let worker = null;
  const localEngine = new DarkChessSearch();
  if (location.protocol !== 'file:' && typeof Worker !== 'undefined') {
    try {
      worker = new Worker('engine/worker.js');
    } catch (_) {
      worker = null;
    }
  }

  function serializeState(s) {
    return {
      board: Array.from(s.board),
      turn: s.turn,
      castling: s.castling,
      ep: s.ep,
      halfmove: s.halfmove,
      fullmove: s.fullmove
    };
  }

  function showToast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove('show'), 2400);
  }

  function formatEvalWhite(cp) {
    if (Math.abs(cp) > MATE_SCORE - 200) {
      const plies = Math.max(1, MATE_SCORE - Math.abs(cp));
      const moves = Math.ceil(plies / 2);
      return (cp > 0 ? 'M' : '-M') + moves;
    }
    const v = cp / 100;
    return (v > 0 ? '+' : '') + v.toFixed(1);
  }

  function getDisplayedState() {
    if (viewPly === 0) return moveHistory.length ? moveHistory[0].stateBefore : liveState;
    return moveHistory[viewPly - 1].stateAfter;
  }

  function getPlayerSide() {
    const mode = $('modeSelect').value;
    if (mode === 'play-white') return 1;
    if (mode === 'play-black') return -1;
    return 0;
  }

  function computeCaptured(board) {
    const start = { 1: 8, 2: 2, 3: 2, 4: 2, 5: 1, '-1': 8, '-2': 2, '-3': 2, '-4': 2, '-5': 1 };
    const cur = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, '-1': 0, '-2': 0, '-3': 0, '-4': 0, '-5': 0 };
    for (let i = 0; i < 64; i++) {
      const p = board[i];
      if (p !== 0 && Math.abs(p) < 6) cur[p]++;
    }
    const lostByBlack = [];
    const lostByWhite = [];
    for (const t of [5, 4, 3, 2, 1]) {
      for (let i = 0; i < Math.max(0, start[-t] - cur[-t]); i++) lostByBlack.push(-t);
      for (let i = 0; i < Math.max(0, start[t] - cur[t]); i++) lostByWhite.push(t);
    }
    const diff = Math.round((materialOf(board, 1) - materialOf(board, -1)) / 100);
    return {
      whiteCaptures: lostByBlack.map(c => UNICODE_SYM[c]).join(''),
      blackCaptures: lostByWhite.map(c => UNICODE_SYM[c]).join(''),
      diff
    };
  }

  function updateBars() {
    const state = getDisplayedState();
    const caps = computeCaptured(state.board);
    const mode = $('modeSelect').value;
    const topIsBlack = !flipped;

    $('topAvatar').className = 'avatar ' + (topIsBlack ? 'black' : 'white');
    $('topAvatar').textContent = topIsBlack ? '♟' : '♙';
    $('bottomAvatar').className = 'avatar ' + (topIsBlack ? 'white' : 'black');
    $('bottomAvatar').textContent = topIsBlack ? '♙' : '♟';

    const d = $('depthSelect').value;
    const wName = mode === 'play-black' ? `DarkChess (d=${d})` : mode === 'analysis' ? 'Brancas' : 'Você';
    const bName = mode === 'play-white' ? `DarkChess (d=${d})` : mode === 'analysis' ? 'Pretas' : 'Você';

    $('topName').textContent = topIsBlack ? bName : wName;
    $('bottomName').textContent = topIsBlack ? wName : bName;
    $('topSub').textContent = topIsBlack ? 'Pretas' : 'Brancas';
    $('bottomSub').textContent = topIsBlack ? 'Brancas' : 'Pretas';

    const wDiff = caps.diff > 0 ? `<span class="mat-diff">+${caps.diff}</span>` : '';
    const bDiff = caps.diff < 0 ? `<span class="mat-diff">+${-caps.diff}</span>` : '';
    $('topCaptured').innerHTML = topIsBlack ? caps.blackCaptures + bDiff : caps.whiteCaptures + wDiff;
    $('bottomCaptured').innerHTML = topIsBlack ? caps.whiteCaptures + wDiff : caps.blackCaptures + bDiff;

    if (whiteAcc !== null && blackAcc !== null) {
      $('topAcc').classList.remove('hidden');
      $('bottomAcc').classList.remove('hidden');
      $('topAcc').textContent = (topIsBlack ? blackAcc : whiteAcc).toFixed(1) + '%';
      $('bottomAcc').textContent = (topIsBlack ? whiteAcc : blackAcc).toFixed(1) + '%';
    } else {
      $('topAcc').classList.add('hidden');
      $('bottomAcc').classList.add('hidden');
    }
  }

  function updateEvalBar(evalWhite) {
    const clamped = Math.max(-900, Math.min(900, evalWhite));
    const pct = 50 + 50 * (2 / (1 + Math.exp(-0.004 * clamped)) - 1);
    $('evalFill').style.height = (flipped ? 100 - pct : pct) + '%';
    const txt = formatEvalWhite(evalWhite);
    if (evalWhite >= 0) {
      $('evalLabelBottom').textContent = flipped ? '' : txt;
      $('evalLabelTop').textContent = flipped ? txt : '';
    } else {
      $('evalLabelTop').textContent = flipped ? '' : txt;
      $('evalLabelBottom').textContent = flipped ? txt : '';
    }
  }

  function renderMoveList() {
    const list = $('moveList');
    list.innerHTML = '';
    if (moveHistory.length === 0) {
      list.innerHTML = `<div style="text-align:center;color:var(--text-muted);font-size:0.78rem;padding:18px 8px">Nenhum lance ainda.</div>`;
      return;
    }
    for (let i = 0; i < moveHistory.length; i += 2) {
      const row = document.createElement('div');
      row.className = 'move-row';
      const num = document.createElement('div');
      num.className = 'move-num';
      num.textContent = `${Math.floor(i / 2) + 1}.`;
      row.appendChild(num);

      for (let j = 0; j < 2; j++) {
        const idx = i + j;
        if (idx >= moveHistory.length) {
          row.appendChild(document.createElement('div'));
          continue;
        }
        const entry = moveHistory[idx];
        const cell = document.createElement('div');
        cell.className = 'move-cell' + (viewPly === idx + 1 ? ' active' : '');
        const sanSpan = document.createElement('span');
        sanSpan.className = 'move-san';
        sanSpan.textContent = entry.san;
        cell.appendChild(sanSpan);
        if (entry.clsKey) {
          const cls = CLS_MAP[entry.clsKey];
          const b = document.createElement('span');
          b.className = 'mini-badge';
          b.style.background = cls.color;
          b.textContent = cls.symbol;
          cell.appendChild(b);
        }
        cell.addEventListener('click', () => goToPly(idx + 1));
        row.appendChild(cell);
      }
      list.appendChild(row);
    }
    const active = list.querySelector('.move-cell.active');
    if (active) active.scrollIntoView({ block: 'nearest' });
  }

  function renderReviewCard() {
    const entry = viewPly > 0 ? moveHistory[viewPly - 1] : null;
    const state = getDisplayedState();
    const opName = exactOpeningName(moveHistory.slice(0, viewPly).map(e => e.san));
    if (opName) {
      $('openingBox').classList.remove('hidden');
      $('openingName').textContent = opName;
    } else {
      $('openingBox').classList.add('hidden');
    }

    const modeLabel = worker ? 'Web Worker ativo' : 'Modo direto (file://)';

    if (!entry) {
      const ev = evaluate(state) * state.turn;
      $('rvChip').style.background = '#334155';
      $('rvChip').textContent = '★';
      $('rvTitle').textContent = 'Posição Inicial';
      $('rvEval').textContent = formatEvalWhite(ev);
      $('rvDesc').textContent = 'Faça um lance no tabuleiro, carregue a partida demo ou importe um PGN para classificar cada jogada na DarkChess.';
      $('rvBest').textContent = 'Melhor lance: —';
      $('rvStats').textContent = lastNodes > 0 ? `${lastNodes.toLocaleString('pt-BR')} nós` : modeLabel;
      updateEvalBar(ev);
      return;
    }

    const cls = entry.clsKey ? CLS_MAP[entry.clsKey] : null;
    const evW = entry.evalWhite !== null ? entry.evalWhite : evaluate(entry.stateAfter) * entry.stateAfter.turn;
    updateEvalBar(evW);

    $('rvChip').style.background = cls ? cls.color : '#475569';
    $('rvChip').textContent = cls ? cls.symbol : '•';
    $('rvTitle').textContent = cls ? `${entry.san} · ${cls.label}` : `${entry.san} · Sem análise`;
    $('rvEval').textContent = formatEvalWhite(evW);
    $('rvDesc').textContent = entry.note || (cls ? cls.desc : 'Clique em "Analisar Partida" para classificar este lance.');
    $('rvBest').textContent = entry.bestSan ? `Melhor lance: ${entry.bestSan}` : 'Melhor lance: —';
    $('rvStats').textContent =
      entry.cpLoss !== null && entry.cpLoss !== undefined
        ? `Perda: ${(entry.cpLoss / 100).toFixed(2)} peões`
        : lastNodes > 0
        ? `${lastNodes.toLocaleString('pt-BR')} nós`
        : modeLabel;
  }

  function renderSummary() {
    const countsW = Object.fromEntries(CLASSIFICATIONS.map(c => [c.key, 0]));
    const countsB = Object.fromEntries(CLASSIFICATIONS.map(c => [c.key, 0]));
    let analyzedCount = 0;

    moveHistory.forEach((e, idx) => {
      if (!e.clsKey) return;
      analyzedCount++;
      if (idx % 2 === 0) countsW[e.clsKey]++;
      else countsB[e.clsKey]++;
    });

    $('sumStatus').textContent = analyzedCount > 0 ? `${analyzedCount}/${moveHistory.length} lances` : 'Aguardando análise';
    $('sumWhiteAcc').textContent = whiteAcc !== null ? whiteAcc.toFixed(1) + '%' : '—%';
    $('sumBlackAcc').textContent = blackAcc !== null ? blackAcc.toFixed(1) + '%' : '—%';

    const grid = $('summaryGrid');
    grid.innerHTML = '';
    for (const c of CLASSIFICATIONS) {
      const row = document.createElement('div');
      row.className = 'summary-row';
      row.innerHTML = `
        <span class="summary-cnt" style="color:${c.color}">${countsW[c.key]}</span>
        <span class="summary-lbl">${c.label}</span>
        <span class="summary-cnt" style="color:${c.color}">${countsB[c.key]}</span>
        <span class="mini-badge" style="background:${c.color};text-align:center">${c.symbol}</span>
      `;
      grid.appendChild(row);
    }
  }

  function renderLegend() {
    const list = $('legendList');
    list.innerHTML = '';
    for (const c of CLASSIFICATIONS) {
      const item = document.createElement('div');
      item.className = 'legend-item';
      item.innerHTML = `
        <span class="cls-chip" style="background:${c.color};flex-shrink:0">${c.symbol}</span>
        <div>
          <strong style="color:${c.color}">${c.label}</strong>
          <span>${c.desc}</span>
        </div>
      `;
      list.appendChild(item);
    }
  }

  function updateStatus() {
    const s = getDisplayedState();
    const banner = $('statusBanner');
    if (engineThinking) {
      banner.innerHTML = `<span class="pulse"></span><span>DarkChess pensando...</span>`;
      return;
    }
    if (gameOverText && viewPly === moveHistory.length) {
      banner.innerHTML = `<strong style="color:#facc15">${gameOverText}</strong>`;
      return;
    }
    const chk = inCheck(s.board, s.turn);
    const turnStr = s.turn === 1 ? 'Brancas' : 'Pretas';
    banner.innerHTML = `<span>Vez das ${turnStr}${chk ? ' · <strong style="color:#f87171">Xeque!</strong>' : ''}</span>`;
  }

  function updateAll() {
    const state = getDisplayedState();
    const lastEntry = viewPly > 0 ? moveHistory[viewPly - 1] : null;
    renderBoard({
      grid: $('boardGrid'),
      arrowSvg: $('arrowLayer'),
      state,
      lastEntry,
      flipped,
      selectedSq,
      legalForSelected,
      hintArrow,
      onPointerDown: onSquarePointerDown
    });
    updateBars();
    renderMoveList();
    renderReviewCard();
    renderEvalChart($('evalChart'), moveHistory, viewPly);
    renderSummary();
    updateStatus();

    $('btnFirst').disabled = viewPly === 0;
    $('btnPrev').disabled = viewPly === 0;
    $('btnNext').disabled = viewPly >= moveHistory.length;
    $('btnLast').disabled = viewPly >= moveHistory.length;
  }

  function goToPly(ply) {
    viewPly = Math.max(0, Math.min(moveHistory.length, ply));
    selectedSq = -1;
    legalForSelected = [];
    hintArrow = null;
    updateAll();
  }

  function commitMove(move, autoEngineReply = true) {
    if (viewPly < moveHistory.length) {
      moveHistory = moveHistory.slice(0, viewPly);
      liveState = cloneState(getDisplayedState());
      whiteAcc = null;
      blackAcc = null;
    }

    const stateBefore = cloneState(liveState);
    const san = moveToSan(liveState, move);
    makeMove(liveState, move);
    const stateAfter = cloneState(liveState);
    const evWhite = evaluate(stateAfter) * stateAfter.turn;

    moveHistory.push({
      san,
      move,
      stateBefore,
      stateAfter,
      evalWhite: evWhite,
      bestMove: null,
      bestSan: null,
      clsKey: null,
      note: null,
      cpLoss: null
    });
    viewPly = moveHistory.length;
    selectedSq = -1;
    legalForSelected = [];
    hintArrow = null;

    const chk = inCheck(liveState.board, liveState.turn);
    gameOverText = checkGameOver(liveState);
    if (gameOverText) playSfx('gameover');
    else if (chk) playSfx('check');
    else if (move.captured) playSfx('capture');
    else playSfx('move');

    updateAll();

    const playerSide = getPlayerSide();
    if (autoEngineReply && !gameOverText && playerSide !== 0 && liveState.turn !== playerSide) {
      triggerEngineMove();
    }
  }

  function handleBestMoveResult(msg) {
    lastNodes = msg.nodes || 0;
    if (pendingHintRequests.has(msg.requestId)) {
      pendingHintRequests.delete(msg.requestId);
      if (msg.move) {
        const state = getDisplayedState();
        hintArrow = { from: msg.move.from, to: msg.move.to };
        updateAll();
        showToast(`Sugestão DarkChess: ${moveToSan(state, msg.move)}`);
      }
      return;
    }

    engineThinking = false;
    if (msg.move) commitMove(msg.move, false);
    else updateAll();
  }

  function runSearch(state, sans, depth, reqId) {
    if (worker) {
      worker.postMessage({
        type: 'searchBest',
        requestId: reqId,
        state: serializeState(state),
        sans,
        depth
      });
      return;
    }
    // Fallback direto para file:// (limita depth a <= 4 para manter a aba fluida)
    setTimeout(() => {
      if (sans.length < 12) {
        const bookSan = pickBookSan(sans);
        if (bookSan) {
          const legal = generateLegalMoves(state);
          const match = legal.find(m => moveToSan(state, m).replace(/[+#]$/, '') === bookSan.replace(/[+#]$/, ''));
          if (match) {
            handleBestMoveResult({ requestId: reqId, move: match, score: 0, nodes: 0, depth: 0 });
            return;
          }
        }
      }
      const res = localEngine.searchTopMoves(state, Math.min(4, depth), 1);
      handleBestMoveResult({
        requestId: reqId,
        move: res.ranked[0] ? res.ranked[0].move : null,
        score: res.bestScore,
        nodes: res.nodes,
        depth: res.depth
      });
    }, 30);
  }

  function triggerEngineMove() {
    if (engineThinking || gameOverText) return;
    engineThinking = true;
    updateStatus();
    const reqId = ++requestCounter;
    runSearch(cloneState(liveState), moveHistory.map(e => e.san), parseInt($('depthSelect').value, 10), reqId);
  }

  function applyAnalyzeProgress(index, total, result) {
    const entry = moveHistory[index];
    if (entry) {
      entry.bestMove = result.bestMove;
      entry.bestSan = result.bestSan;
      entry.evalWhite = result.evalWhite;
      entry.clsKey = result.clsKey;
      entry.note = result.note;
      entry.cpLoss = result.cpLoss;
      lastNodes = result.nodes || lastNodes;
    }
    const pct = Math.round(((index + 1) / total) * 100);
    $('progressLabel').textContent = `Analisando lance ${index + 1}/${total} (${entry ? entry.san : ''})...`;
    $('progressPct').textContent = pct + '%';
    $('progressFill').style.width = pct + '%';
    renderMoveList();
    renderEvalChart($('evalChart'), moveHistory, viewPly);
  }

  function finishAnalyze(wAcc, bAcc) {
    whiteAcc = wAcc;
    blackAcc = bAcc;
    analyzing = false;
    $('btnAnalyze').disabled = false;
    $('progressWrap').classList.remove('show');
    showToast('Análise concluída na DarkChess!');
    updateAll();
  }

  if (worker) {
    worker.onmessage = e => {
      const msg = e.data;
      if (msg.type === 'bestMove') handleBestMoveResult(msg);
      else if (msg.type === 'analyzeProgress') applyAnalyzeProgress(msg.index, msg.total, msg.result);
      else if (msg.type === 'analyzeDone') finishAnalyze(msg.whiteAcc, msg.blackAcc);
    };
  }

  async function analyzeFullGame() {
    if (analyzing || moveHistory.length === 0) {
      if (moveHistory.length === 0) showToast('Jogue ou carregue uma partida primeiro.');
      return;
    }
    analyzing = true;
    $('btnAnalyze').disabled = true;
    $('progressWrap').classList.add('show');
    $('progressFill').style.width = '0%';
    $('progressPct').textContent = '0%';

    const depth = Math.min(4, Math.max(2, parseInt($('depthSelect').value, 10) - 1));

    if (worker) {
      worker.postMessage({
        type: 'analyzeGame',
        depth,
        entries: moveHistory.map(e => ({
          san: e.san,
          move: e.move,
          stateBefore: serializeState(e.stateBefore),
          stateAfter: serializeState(e.stateAfter)
        }))
      });
      return;
    }

    // Fallback assíncrono em file://
    const dFallback = Math.min(3, depth);
    const runningSans = [];
    let wLoss = 0, wCount = 0;
    let bLoss = 0, bCount = 0;

    for (let i = 0; i < moveHistory.length; i++) {
      const item = moveHistory[i];
      runningSans.push(item.san);
      await new Promise(r => setTimeout(r, 12));

      const inBook = lookupOpening(runningSans) !== null;
      const beforeRes = localEngine.searchTopMoves(item.stateBefore, dFallback, 2);
      const bestEntry = beforeRes.ranked[0] || null;
      const secondEntry = beforeRes.ranked[1] || null;
      const bestScore = bestEntry ? bestEntry.score : 0;
      const secondScore = secondEntry ? secondEntry.score : null;

      const sAfter = cloneState(item.stateAfter);
      const legalAfter = generateLegalMoves(sAfter);
      let playedScoreMover;
      if (legalAfter.length === 0) {
        playedScoreMover = inCheck(sAfter.board, sAfter.turn) ? (MATE_SCORE - 1) : 0;
      } else {
        playedScoreMover = -localEngine.pvs(sAfter, Math.max(0, dFallback - 1), -MATE_SCORE - 10, MATE_SCORE + 10, 1, true);
      }

      const cpLoss = Math.max(0, bestScore - playedScoreMover);
      const clsRes = classifyMove({
        stateBefore: item.stateBefore,
        stateAfter: item.stateAfter,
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

      applyAnalyzeProgress(i, moveHistory.length, {
        bestMove: bestEntry ? bestEntry.move : null,
        bestSan: bestEntry ? moveToSan(item.stateBefore, bestEntry.move) : null,
        evalWhite: playedScoreMover * item.stateBefore.turn,
        clsKey: clsRes.key,
        note: clsRes.note,
        cpLoss: finalLoss,
        nodes: beforeRes.nodes
      });
    }

    finishAnalyze(
      wCount > 0 ? accuracyFromLoss(wLoss / wCount) : null,
      bCount > 0 ? accuracyFromLoss(bLoss / bCount) : null
    );
  }

  function onSquarePointerDown(sq, e) {
    if (engineThinking || analyzing) return;
    const state = getDisplayedState();
    const playerSide = getPlayerSide();
    if (viewPly === moveHistory.length && gameOverText) return;
    if (playerSide !== 0 && viewPly === moveHistory.length && state.turn !== playerSide) return;

    const matchingMoves = legalForSelected.filter(m => m.to === sq);
    if (matchingMoves.length > 0) {
      if (matchingMoves.some(m => m.promo)) openPromoModal(matchingMoves);
      else commitMove(matchingMoves[0], true);
      return;
    }

    const p = state.board[sq];
    if (p !== 0 && (p > 0 ? 1 : -1) === state.turn) {
      selectedSq = sq;
      legalForSelected = generateLegalMoves(state).filter(m => m.from === sq);
      updateAll();

      const ghost = document.createElement('div');
      ghost.className = 'drag-ghost';
      ghost.innerHTML = pieceSVG(p);
      ghost.style.left = e.clientX + 'px';
      ghost.style.top = e.clientY + 'px';
      document.body.appendChild(ghost);
      dragInfo = { from: sq, ghost };

      const onMove = ev => {
        if (!dragInfo) return;
        dragInfo.ghost.style.left = ev.clientX + 'px';
        dragInfo.ghost.style.top = ev.clientY + 'px';
      };
      const onUp = ev => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        if (!dragInfo) return;
        dragInfo.ghost.remove();
        const elUnder = document.elementFromPoint(ev.clientX, ev.clientY);
        const sqEl = elUnder ? elUnder.closest('.sq') : null;
        const dropSq = sqEl ? parseInt(sqEl.dataset.sq, 10) : -1;
        dragInfo = null;
        if (dropSq >= 0 && dropSq !== sq) {
          const drops = legalForSelected.filter(m => m.to === dropSq);
          if (drops.length > 0) {
            if (drops.some(m => m.promo)) openPromoModal(drops);
            else commitMove(drops[0], true);
          }
        }
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    } else {
      selectedSq = -1;
      legalForSelected = [];
      updateAll();
    }
  }

  function openPromoModal(moves) {
    const box = $('promoChoices');
    box.innerHTML = '';
    const side = moves[0].piece > 0 ? 1 : -1;
    for (const pt of [5, 4, 3, 2]) {
      const m = moves.find(x => Math.abs(x.promo) === pt);
      if (!m) continue;
      const btn = document.createElement('button');
      btn.innerHTML = pieceSVG(pt * side);
      btn.addEventListener('click', () => {
        $('promoModal').classList.remove('show');
        commitMove(m, true);
      });
      box.appendChild(btn);
    }
    $('promoModal').classList.add('show');
  }

  function loadInput(raw) {
    const res = parsePgnOrFen(raw);
    if (res.error) {
      showToast(res.error);
      return false;
    }
    liveState = res.state;
    moveHistory = res.history;
    viewPly = moveHistory.length;
    whiteAcc = null;
    blackAcc = null;
    gameOverText = checkGameOver(liveState);
    updateAll();
    return true;
  }

  function newGame() {
    liveState = createGameFromFen(START_FEN);
    moveHistory = [];
    viewPly = 0;
    selectedSq = -1;
    legalForSelected = [];
    hintArrow = null;
    whiteAcc = null;
    blackAcc = null;
    gameOverText = '';
    engineThinking = false;
    if (worker) worker.postMessage({ type: 'reset' });
    localEngine.clearTT();
    localEngine.resetHeuristics();

    if ($('modeSelect').value === 'play-black') {
      flipped = true;
      updateAll();
      triggerEngineMove();
    } else {
      flipped = false;
      updateAll();
    }
  }

  // Eventos
  document.querySelectorAll('.panel-tabs button').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.panel-tabs button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const tab = btn.dataset.tab;
      ['review', 'summary', 'legend'].forEach(t => $('tab-' + t).classList.toggle('hidden', t !== tab));
      if (tab === 'review') renderEvalChart($('evalChart'), moveHistory, viewPly);
    });
  });

  $('btnNewGame').addEventListener('click', newGame);
  $('modeSelect').addEventListener('change', () => {
    updateBars();
    if ($('modeSelect').value === 'play-black' && liveState.turn === 1 && viewPly === moveHistory.length && !gameOverText) {
      triggerEngineMove();
    } else if ($('modeSelect').value === 'play-white' && liveState.turn === -1 && viewPly === moveHistory.length && !gameOverText) {
      triggerEngineMove();
    }
  });
  $('depthSelect').addEventListener('change', updateBars);
  $('btnAnalyze').addEventListener('click', analyzeFullGame);

  $('btnFirst').addEventListener('click', () => goToPly(0));
  $('btnPrev').addEventListener('click', () => goToPly(viewPly - 1));
  $('btnNext').addEventListener('click', () => goToPly(viewPly + 1));
  $('btnLast').addEventListener('click', () => goToPly(moveHistory.length));
  $('btnFlip').addEventListener('click', () => { flipped = !flipped; updateAll(); });
  $('btnSound').addEventListener('click', () => {
    const next = !isSoundEnabled();
    setSoundEnabled(next);
    $('btnSound').textContent = next ? '🔊' : '🔇';
  });
  $('btnHint').addEventListener('click', () => {
    if (engineThinking || analyzing) return;
    const reqId = ++requestCounter;
    pendingHintRequests.set(reqId, true);
    runSearch(cloneState(getDisplayedState()), moveHistory.slice(0, viewPly).map(e => e.san), Math.min(4, parseInt($('depthSelect').value, 10)), reqId);
  });

  $('themeSelect').addEventListener('change', e => {
    document.body.className = 'theme-' + e.target.value;
    try { localStorage.setItem('darkchess-theme', e.target.value); } catch (_) {}
  });

  $('btnLoadSample').addEventListener('click', () => {
    $('modeSelect').value = 'analysis';
    if (loadInput(SAMPLE_PGN)) {
      showToast('Partida demo carregada — analisando...');
      analyzeFullGame();
    }
  });

  $('btnCopyPgn').addEventListener('click', () => {
    const pgn = exportPgn(moveHistory);
    if (!pgn) { showToast('Nenhum lance para copiar.'); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(pgn).then(() => showToast('PGN copiado!'), () => fallbackCopy(pgn));
    } else fallbackCopy(pgn);
  });

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); showToast('PGN copiado!'); } catch (_) {}
    ta.remove();
  }

  $('btnImport').addEventListener('click', () => {
    $('pgnInput').value = exportPgn(moveHistory) || SAMPLE_PGN;
    $('importModal').classList.add('show');
  });
  $('btnCancelImport').addEventListener('click', () => $('importModal').classList.remove('show'));
  $('btnConfirmImport').addEventListener('click', () => {
    if (loadInput($('pgnInput').value)) {
      $('importModal').classList.remove('show');
      if (moveHistory.length > 0) {
        $('modeSelect').value = 'analysis';
        analyzeFullGame();
      }
    }
  });

  $('evalChart').addEventListener('click', e => {
    if (moveHistory.length === 0) return;
    const rect = e.target.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    goToPly(Math.round(ratio * moveHistory.length));
  });

  window.addEventListener('keydown', e => {
    if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
    if (e.key === 'ArrowLeft') goToPly(viewPly - 1);
    else if (e.key === 'ArrowRight') goToPly(viewPly + 1);
    else if (e.key === 'ArrowUp') goToPly(0);
    else if (e.key === 'ArrowDown') goToPly(moveHistory.length);
    else if (e.key === 'f' || e.key === 'F') { flipped = !flipped; updateAll(); }
  });

  window.addEventListener('resize', () => renderEvalChart($('evalChart'), moveHistory, viewPly));

  function init() {
    try {
      const savedTheme = localStorage.getItem('darkchess-theme');
      if (savedTheme) {
        document.body.className = 'theme-' + savedTheme;
        $('themeSelect').value = savedTheme;
      }
    } catch (_) {}
    renderLegend();
    updateAll();
  }

  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', init);
  else init();
})();
