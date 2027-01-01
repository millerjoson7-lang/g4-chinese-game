// 高清田字格 / 米字格触控手写板组件（支持单字与多字词语“看拼音写汉字”，100% 离线可用）
(function () {
  let hanziWriterLoadState = 'idle'; // idle | loading | ready | failed
  const loadCallbacks = [];

  function loadHanziWriter(cb) {
    if (hanziWriterLoadState === 'ready') return cb(true);
    if (hanziWriterLoadState === 'failed') return cb(false);
    loadCallbacks.push(cb);
    if (hanziWriterLoadState === 'loading') return;
    hanziWriterLoadState = 'loading';
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/hanzi-writer@3.5/dist/hanzi-writer.min.js';
    script.async = true;
    const done = (ok) => {
      hanziWriterLoadState = ok ? 'ready' : 'failed';
      while (loadCallbacks.length) loadCallbacks.shift()(ok);
    };
    const timer = setTimeout(() => done(false), 3500);
    script.onload = () => {
      clearTimeout(timer);
      done(!!window.HanziWriter);
    };
    script.onerror = () => {
      clearTimeout(timer);
      done(false);
    };
    document.head.appendChild(script);
  }

  function drawGridOnCtx(ctx, cssSize, grid) {
    ctx.save();
    ctx.fillStyle = '#fffdf7';
    ctx.fillRect(0, 0, cssSize, cssSize);

    ctx.strokeStyle = 'rgba(217, 78, 52, 0.38)';
    ctx.lineWidth = 1.1;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(cssSize / 2, 0);
    ctx.lineTo(cssSize / 2, cssSize);
    ctx.moveTo(0, cssSize / 2);
    ctx.lineTo(cssSize, cssSize / 2);
    ctx.stroke();

    if (grid === 'mi') {
      ctx.strokeStyle = 'rgba(217, 78, 52, 0.24)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(cssSize, cssSize);
      ctx.moveTo(cssSize, 0);
      ctx.lineTo(0, cssSize);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawStrokeOnCtx(ctx, st) {
    if (!st || !st.points.length) return;
    ctx.save();
    ctx.strokeStyle = st.color;
    ctx.fillStyle = st.color;
    ctx.lineWidth = st.width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (st.points.length === 1) {
      ctx.beginPath();
      ctx.arc(st.points[0].x, st.points[0].y, st.width / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(st.points[0].x, st.points[0].y);
      for (let i = 1; i < st.points.length - 1; i++) {
        const midX = (st.points[i].x + st.points[i + 1].x) / 2;
        const midY = (st.points[i].y + st.points[i + 1].y) / 2;
        ctx.quadraticCurveTo(st.points[i].x, st.points[i].y, midX, midY);
      }
      const last = st.points[st.points.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 多字词语“看拼音写汉字”田字格组件（2~4字自动适配移动端）
  function createWordBoard(mountEl, options) {
    const opts = Object.assign({
      word: '农历',
      pinyin: ['nóng', 'lì'],
      mode: 'dictation', // dictation | trace
      grid: 'tian',      // tian | mi
      color: '#222222',
      lineWidth: 7
    }, options);

    const chars = Array.from(opts.word);
    const pinyins = opts.pinyin && opts.pinyin.length === chars.length
      ? opts.pinyin
      : chars.map(() => '');

    let mode = opts.mode;
    let grid = opts.grid;
    let color = opts.color;
    let lineWidth = opts.lineWidth;
    let revealed = false;

    const cellStates = chars.map(() => ({
      strokes: [],
      currentStroke: null,
      drawing: false,
      cssSize: 100
    }));
    const strokeHistory = []; // 记录每次落笔所在的 cell index，方便全局“撤销”

    mountEl.innerHTML = '';
    const widget = document.createElement('div');
    widget.className = 'hw-widget';

    const row = document.createElement('div');
    row.className = `hw-word-row chars-${chars.length}`;

    const revealEls = [];
    const canvases = [];
    const canvasBoxes = [];

    chars.forEach((ch, idx) => {
      const cell = document.createElement('div');
      cell.className = 'hw-word-cell';

      const pyEl = document.createElement('div');
      pyEl.className = 'hw-cell-pinyin';
      pyEl.textContent = pinyins[idx] || '';
      cell.appendChild(pyEl);

      const box = document.createElement('div');
      box.className = `hw-word-canvas-box chars-${chars.length}`;

      const canvas = document.createElement('canvas');
      box.appendChild(canvas);

      const revealEl = document.createElement('div');
      revealEl.className = 'hw-word-reveal';
      revealEl.textContent = ch;
      revealEl.hidden = true;
      box.appendChild(revealEl);

      cell.appendChild(box);
      row.appendChild(cell);
      canvases.push(canvas);
      canvasBoxes.push(box);
      revealEls.push(revealEl);
    });

    widget.appendChild(row);

    // 工具栏
    const toolbar = document.createElement('div');
    toolbar.className = 'hw-toolbar';

    const colors = [
      { c: '#222222', label: '墨黑' },
      { c: '#1d4ed8', label: '蓝笔' },
      { c: '#c0392b', label: '红笔' }
    ];
    colors.forEach((item) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'hw-color-dot' + (item.c === color ? ' active' : '');
      dot.style.background = item.c;
      dot.title = item.label;
      dot.addEventListener('click', () => {
        color = item.c;
        toolbar.querySelectorAll('.hw-color-dot').forEach((d) => d.classList.remove('active'));
        dot.classList.add('active');
      });
      toolbar.appendChild(dot);
    });

    const mkBtn = (text) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hw-tool-btn';
      b.textContent = text;
      return b;
    };

    const btnSize = mkBtn('粗细:中');
    const sizes = [
      { w: 5, label: '粗细:细' },
      { w: 7, label: '粗细:中' },
      { w: 11, label: '粗细:粗' }
    ];
    let sizeIdx = 1;
    btnSize.addEventListener('click', () => {
      sizeIdx = (sizeIdx + 1) % sizes.length;
      lineWidth = sizes[sizeIdx].w;
      btnSize.textContent = sizes[sizeIdx].label;
    });
    toolbar.appendChild(btnSize);

    const btnGrid = mkBtn(grid === 'tian' ? '田字格' : '米字格');
    btnGrid.addEventListener('click', () => {
      grid = grid === 'tian' ? 'mi' : 'tian';
      btnGrid.textContent = grid === 'tian' ? '田字格' : '米字格';
      renderAll();
    });
    toolbar.appendChild(btnGrid);

    const btnUndo = mkBtn('↩ 撤销');
    btnUndo.addEventListener('click', () => {
      while (strokeHistory.length) {
        const lastIdx = strokeHistory.pop();
        if (cellStates[lastIdx] && cellStates[lastIdx].strokes.length) {
          cellStates[lastIdx].strokes.pop();
          renderCell(lastIdx);
          break;
        }
      }
    });
    toolbar.appendChild(btnUndo);

    const btnClear = mkBtn('🧹 全部重写');
    btnClear.addEventListener('click', () => {
      cellStates.forEach((st) => {
        st.strokes = [];
        st.currentStroke = null;
      });
      strokeHistory.length = 0;
      revealed = false;
      revealEls.forEach((el) => { el.hidden = true; });
      if (btnReveal) {
        btnReveal.classList.remove('active');
        btnReveal.textContent = '👀 核对答案';
      }
      renderAll();
    });
    toolbar.appendChild(btnClear);

    let btnReveal = null;
    if (mode === 'dictation') {
      btnReveal = mkBtn('👀 核对答案');
      btnReveal.addEventListener('click', () => toggleReveal());
      toolbar.appendChild(btnReveal);
    }

    widget.appendChild(toolbar);
    mountEl.appendChild(widget);

    function syncSizes() {
      const dpr = Math.max(1, window.devicePixelRatio || 1);
      canvasBoxes.forEach((box, idx) => {
        const rect = box.getBoundingClientRect();
        const cssSize = Math.max(66, Math.round(rect.width || 90));
        cellStates[idx].cssSize = cssSize;
        const canvas = canvases[idx];
        canvas.width = cssSize * dpr;
        canvas.height = cssSize * dpr;
        const ctx = canvas.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      });
      renderAll();
    }

    function renderCell(idx) {
      const st = cellStates[idx];
      const ctx = canvases[idx].getContext('2d');
      const cssSize = st.cssSize;
      drawGridOnCtx(ctx, cssSize, grid);

      if (mode === 'trace') {
        ctx.save();
        ctx.fillStyle = 'rgba(200, 75, 50, 0.20)';
        ctx.font = `700 ${Math.round(cssSize * 0.76)}px "Kaiti SC", "STKaiti", "KaiTi", "BiauKai", serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(chars[idx], cssSize / 2, cssSize / 2 + cssSize * 0.035);
        ctx.restore();
      }

      for (const s of st.strokes) drawStrokeOnCtx(ctx, s);
      if (st.currentStroke) drawStrokeOnCtx(ctx, st.currentStroke);
    }

    function renderAll() {
      for (let i = 0; i < chars.length; i++) renderCell(i);
    }

    function toggleReveal(forceVal) {
      revealed = typeof forceVal === 'boolean' ? forceVal : !revealed;
      revealEls.forEach((el) => { el.hidden = !revealed; });
      if (btnReveal) {
        btnReveal.classList.toggle('active', revealed);
        btnReveal.textContent = revealed ? '🙈 隐藏答案' : '👀 核对答案';
      }
      return revealed;
    }

    // 彻底禁止 iOS Safari / 微信内置浏览器在手写区域触发长按选词、放大镜与右键菜单
    const preventSelect = (e) => e.preventDefault();
    row.addEventListener('contextmenu', preventSelect);
    row.addEventListener('selectstart', preventSelect);

    canvases.forEach((canvas, idx) => {
      const st = cellStates[idx];
      const box = canvasBoxes[idx];
      box.addEventListener('contextmenu', preventSelect);
      box.addEventListener('selectstart', preventSelect);
      // 关键：iOS WKWebView / 微信浏览器必须在 touchstart / touchmove 上显式 preventDefault 才能彻底阻止长按弹出“拷贝/搜一搜”菜单
      canvas.addEventListener('touchstart', (e) => {
        e.preventDefault();
        try {
          const sel = window.getSelection && window.getSelection();
          if (sel && sel.removeAllRanges) sel.removeAllRanges();
        } catch (_) {}
      }, { passive: false });
      canvas.addEventListener('touchmove', (e) => {
        e.preventDefault();
      }, { passive: false });

      function getPos(e) {
        const rect = canvasBoxes[idx].getBoundingClientRect();
        const scaleX = st.cssSize / (rect.width || st.cssSize);
        const scaleY = st.cssSize / (rect.height || st.cssSize);
        return {
          x: (e.clientX - rect.left) * scaleX,
          y: (e.clientY - rect.top) * scaleY
        };
      }

      canvas.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        try {
          const sel = window.getSelection && window.getSelection();
          if (sel && sel.removeAllRanges) sel.removeAllRanges();
          canvas.setPointerCapture(e.pointerId);
        } catch (_) {}
        st.drawing = true;
        st.currentStroke = { color, width: lineWidth, points: [getPos(e)] };
        renderCell(idx);
      });

      canvas.addEventListener('pointermove', (e) => {
        if (!st.drawing || !st.currentStroke) return;
        e.preventDefault();
        st.currentStroke.points.push(getPos(e));
        renderCell(idx);
      });

      const endDraw = () => {
        if (!st.drawing) return;
        st.drawing = false;
        if (st.currentStroke && st.currentStroke.points.length) {
          st.strokes.push(st.currentStroke);
          strokeHistory.push(idx);
        }
        st.currentStroke = null;
        renderCell(idx);
      };

      canvas.addEventListener('pointerup', endDraw);
      canvas.addEventListener('pointercancel', endDraw);
      canvas.addEventListener('pointerleave', endDraw);
    });

    requestAnimationFrame(syncSizes);
    setTimeout(syncSizes, 60);

    return {
      setMode(newMode) {
        mode = newMode;
        revealed = false;
        revealEls.forEach((el) => { el.hidden = true; });
        if (btnReveal) btnReveal.remove();
        btnReveal = null;
        if (mode === 'dictation') {
          btnReveal = mkBtn('👀 核对答案');
          btnReveal.addEventListener('click', () => toggleReveal());
          toolbar.appendChild(btnReveal);
        }
        renderAll();
      },
      reveal(val = true) {
        return toggleReveal(val);
      },
      hasStrokes() {
        return cellStates.some((st) => st.strokes.length > 0);
      },
      resize: syncSizes
    };
  }

  // 单字手写板（保留备用兼容）
  function createHandwritingBoard(mountEl, options) {
    const opts = Object.assign({
      char: '字',
      mode: 'trace',
      grid: 'tian',
      color: '#222222',
      lineWidth: 11,
      showStrokeBtn: true,
      onStroke: null
    }, options);

    let mode = opts.mode;
    let grid = opts.grid;
    let color = opts.color;
    let lineWidth = opts.lineWidth;
    let strokes = [];
    let currentStroke = null;
    let drawing = false;
    let revealed = false;
    let animatingWriter = false;

    mountEl.innerHTML = '';
    const widget = document.createElement('div');
    widget.className = 'hw-widget';

    const stageWrap = document.createElement('div');
    stageWrap.className = 'hw-stage-wrap';

    const refBox = document.createElement('div');
    refBox.className = 'hw-ref-box';
    refBox.innerHTML = `<div class="hw-ref-char">${opts.char}</div><div class="hw-ref-label">参考范字</div>`;
    stageWrap.appendChild(refBox);

    const canvasBox = document.createElement('div');
    canvasBox.className = 'hw-canvas-box';

    const canvas = document.createElement('canvas');
    canvasBox.appendChild(canvas);

    const revealEl = document.createElement('div');
    revealEl.className = 'hw-reveal-overlay';
    revealEl.textContent = opts.char;
    revealEl.hidden = true;
    canvasBox.appendChild(revealEl);

    const animHost = document.createElement('div');
    animHost.style.cssText = 'position:absolute;inset:0;background:#fffdf7;display:flex;align-items:center;justify-content:center;z-index:5;';
    animHost.hidden = true;
    canvasBox.appendChild(animHost);

    stageWrap.appendChild(canvasBox);
    widget.appendChild(stageWrap);

    const toolbar = document.createElement('div');
    toolbar.className = 'hw-toolbar';

    const colors = [
      { c: '#222222', label: '墨黑' },
      { c: '#1d4ed8', label: '蓝笔' },
      { c: '#c0392b', label: '红笔' }
    ];
    colors.forEach((item) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'hw-color-dot' + (item.c === color ? ' active' : '');
      dot.style.background = item.c;
      dot.title = item.label;
      dot.addEventListener('click', () => {
        color = item.c;
        toolbar.querySelectorAll('.hw-color-dot').forEach((d) => d.classList.remove('active'));
        dot.classList.add('active');
      });
      toolbar.appendChild(dot);
    });

    const mkBtn = (text, cls = 'hw-tool-btn') => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = cls;
      b.textContent = text;
      return b;
    };

    const btnSize = mkBtn('粗细:中');
    const sizes = [
      { w: 7, label: '粗细:细' },
      { w: 11, label: '粗细:中' },
      { w: 16, label: '粗细:粗' }
    ];
    let sizeIdx = 1;
    btnSize.addEventListener('click', () => {
      sizeIdx = (sizeIdx + 1) % sizes.length;
      lineWidth = sizes[sizeIdx].w;
      btnSize.textContent = sizes[sizeIdx].label;
    });
    toolbar.appendChild(btnSize);

    const btnGrid = mkBtn(grid === 'tian' ? '田字格' : '米字格');
    btnGrid.addEventListener('click', () => {
      grid = grid === 'tian' ? 'mi' : 'tian';
      btnGrid.textContent = grid === 'tian' ? '田字格' : '米字格';
      render();
    });
    toolbar.appendChild(btnGrid);

    const btnUndo = mkBtn('↩ 撤销');
    btnUndo.addEventListener('click', () => {
      if (strokes.length > 0) {
        strokes.pop();
        render();
      }
    });
    toolbar.appendChild(btnUndo);

    const btnClear = mkBtn('🧹 重写');
    btnClear.addEventListener('click', () => {
      strokes = [];
      revealed = false;
      revealEl.hidden = true;
      animHost.hidden = true;
      animatingWriter = false;
      render();
    });
    toolbar.appendChild(btnClear);

    let btnReveal = null;
    if (mode === 'dictation') {
      btnReveal = mkBtn('👀 核对范字');
      btnReveal.addEventListener('click', () => toggleReveal());
      toolbar.appendChild(btnReveal);
    }

    if (opts.showStrokeBtn) {
      const btnAnim = mkBtn('▶ 笔顺');
      btnAnim.addEventListener('click', () => playStrokeAnimation(btnAnim));
      toolbar.appendChild(btnAnim);
    }

    widget.appendChild(toolbar);
    mountEl.appendChild(widget);

    const ctx = canvas.getContext('2d');
    let cssSize = 248;

    function syncSize() {
      const rect = canvasBox.getBoundingClientRect();
      cssSize = Math.max(180, Math.round(rect.width || 248));
      const dpr = Math.max(1, window.devicePixelRatio || 1);
      canvas.width = cssSize * dpr;
      canvas.height = cssSize * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      render();
    }

    function render() {
      refBox.hidden = mode !== 'copy';
      drawGridOnCtx(ctx, cssSize, grid);
      if (mode === 'trace') {
        ctx.save();
        ctx.fillStyle = 'rgba(200, 75, 50, 0.19)';
        ctx.font = `700 ${Math.round(cssSize * 0.76)}px "Kaiti SC", "STKaiti", "KaiTi", "BiauKai", serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(opts.char, cssSize / 2, cssSize / 2 + cssSize * 0.035);
        ctx.restore();
      }
      for (const s of strokes) drawStrokeOnCtx(ctx, s);
      if (currentStroke) drawStrokeOnCtx(ctx, currentStroke);
    }

    function toggleReveal(forceVal) {
      revealed = typeof forceVal === 'boolean' ? forceVal : !revealed;
      revealEl.hidden = !revealed;
      if (btnReveal) {
        btnReveal.classList.toggle('active', revealed);
        btnReveal.textContent = revealed ? '🙈 隐藏范字' : '👀 核对范字';
      }
      return revealed;
    }

    function playStrokeAnimation(btnEl) {
      if (animatingWriter) {
        animHost.hidden = true;
        animHost.innerHTML = '';
        animatingWriter = false;
        btnEl.textContent = '▶ 笔顺';
        return;
      }
      btnEl.textContent = '加载中...';
      loadHanziWriter((ok) => {
        if (!ok || !window.HanziWriter) {
          btnEl.textContent = '▶ 笔顺';
          if (window.GameToast) window.GameToast('当前离线暂无法加载动画，可先用描红模式练习哦！');
          return;
        }
        animHost.innerHTML = '';
        animHost.hidden = false;
        animatingWriter = true;
        btnEl.textContent = '返回手写';
        try {
          const writer = window.HanziWriter.create(animHost, opts.char, {
            width: cssSize - 16,
            height: cssSize - 16,
            padding: 8,
            showOutline: true,
            strokeColor: '#2e9e5b',
            outlineColor: '#e6d7d2',
            radicalColor: '#d64b2d',
            strokeAnimationSpeed: 0.9,
            delayBetweenStrokes: 260
          });
          writer.loopCharacterAnimation();
        } catch (_) {
          animHost.hidden = true;
          animatingWriter = false;
          btnEl.textContent = '▶ 笔顺';
        }
      });
    }

    function getPos(e) {
      const rect = canvasBox.getBoundingClientRect();
      const scaleX = cssSize / (rect.width || cssSize);
      const scaleY = cssSize / (rect.height || cssSize);
      return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY
      };
    }

    canvas.addEventListener('pointerdown', (e) => {
      if (animatingWriter) return;
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      drawing = true;
      currentStroke = { color, width: lineWidth, points: [getPos(e)] };
      render();
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!drawing || !currentStroke) return;
      e.preventDefault();
      currentStroke.points.push(getPos(e));
      render();
    });

    const endDraw = () => {
      if (!drawing) return;
      drawing = false;
      if (currentStroke && currentStroke.points.length) {
        strokes.push(currentStroke);
        if (typeof opts.onStroke === 'function') opts.onStroke(strokes.length);
      }
      currentStroke = null;
      render();
    };

    canvas.addEventListener('pointerup', endDraw);
    canvas.addEventListener('pointercancel', endDraw);
    canvas.addEventListener('pointerleave', endDraw);

    requestAnimationFrame(syncSize);
    setTimeout(syncSize, 60);

    return {
      setMode(newMode) {
        mode = newMode;
        revealed = false;
        revealEl.hidden = true;
        if (btnReveal) btnReveal.remove();
        btnReveal = null;
        if (mode === 'dictation') {
          btnReveal = mkBtn('👀 核对范字');
          btnReveal.addEventListener('click', () => toggleReveal());
          toolbar.appendChild(btnReveal);
        }
        render();
      },
      reveal(val = true) {
        return toggleReveal(val);
      },
      hasStrokes() {
        return strokes.length > 0;
      },
      resize: syncSize
    };
  }

  window.HandwritingBoard = {
    create: createHandwritingBoard,
    createWordBoard
  };
})();
