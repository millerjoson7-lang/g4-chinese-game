// 主应用控制器：导航、冒险地图、知识速记卡、看拼音写词语（100%覆盖会写词语清单）、错题集、易错拓展、荣誉屋、家长工具
(function () {
  const Store = window.GameStore;
  const Audio = window.GameAudio;
  const Units = window.UNIT_DATA;
  const Extras = window.EXTRA_TIPS;
  const WordPinyin = window.WORD_PINYIN || {};

  let currentView = 'map';
  let writeFilter = '1'; // 'hard' | 'all' | '1'..'8'
  let writeWordIdx = 0;
  let writeMode = 'dictation'; // 'dictation' | 'trace'
  let workshopBoard = null;

  let mistakeTab = 'active'; // active | chars | mastered
  let mistakeUnitFilter = 'all';
  let extraTab = 'confusing';
  let selectedUnitId = 1;
  let cardsTab = 'renzi';
  let toastTimer = null;

  function escAttr(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function showToast(msg, duration = 2300) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, duration);
  }
  window.GameToast = showToast;

  function launchConfetti(count = 40) {
    const canvas = document.getElementById('confetti-canvas');
    if (!canvas) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;
    const ctx = canvas.getContext('2d');
    const colors = ['#ffb800', '#2e9e5b', '#ff6b4a', '#3498e8', '#8464e8', '#ff7eb3'];
    const particles = [];
    for (let i = 0; i < count; i++) {
      particles.push({
        x: canvas.width / 2 + (Math.random() - 0.5) * 120,
        y: canvas.height * 0.25 + (Math.random() - 0.5) * 40,
        vx: (Math.random() - 0.5) * 7,
        vy: -Math.random() * 6 - 2,
        g: 0.18 + Math.random() * 0.08,
        size: 5 + Math.random() * 5,
        color: colors[i % colors.length],
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.25,
        life: 65 + Math.random() * 30
      });
    }
    let frame = 0;
    function tick() {
      frame += 1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.g;
        p.rot += p.vr;
        p.life -= 1;
        if (p.life > 0) {
          alive = true;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = Math.max(0, Math.min(1, p.life / 35));
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
          ctx.restore();
        }
      });
      if (alive && frame < 120) requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    requestAnimationFrame(tick);
  }

  function starsHtml(count, max = 3) {
    let html = '';
    for (let i = 0; i < max; i++) {
      html += `<span class="${i < count ? '' : 'stars-dim'}">⭐</span>`;
    }
    return html;
  }

  function updateHeader() {
    const s = Store.get();
    const comp = Store.getCompanion();
    const { stars, current } = Store.getTitleInfo();

    document.getElementById('top-avatar').innerHTML = comp.svg;
    document.getElementById('top-title').textContent = current.name;
    document.getElementById('top-companion-name').textContent = comp.name;
    document.getElementById('stat-stars').textContent = stars;
    document.getElementById('stat-coins').textContent = s.coins;
    document.getElementById('stat-streak').textContent = s.currentStreak;
    document.getElementById('btn-mute').textContent = Audio.isMuted() ? '🔇' : '🔊';

    const activeMistakes = Store.getActiveMistakes('all').length;
    const hardWords = Store.getHardWords().length;
    const badgeTotal = activeMistakes + hardWords;
    const navBadge = document.getElementById('nav-mistake-badge');
    if (badgeTotal > 0) {
      navBadge.textContent = badgeTotal > 99 ? '99+' : badgeTotal;
      navBadge.hidden = false;
    } else {
      navBadge.hidden = true;
    }
  }

  function switchView(view) {
    Audio.tap();
    Audio.stopSpeak();
    currentView = view;
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    document.getElementById(`view-${view}`).classList.add('active');
    document.querySelectorAll('.nav-item').forEach((n) => {
      n.classList.toggle('active', n.dataset.view === view);
    });
    document.getElementById('main-content').scrollTop = 0;
    if (view === 'map') renderMap();
    if (view === 'write') renderWriteWorkshop();
    if (view === 'mistakes') renderMistakes();
    if (view === 'extras') renderExtras();
    if (view === 'rewards') renderRewards();
  }

  // 1. 闯关地图
  function renderMap() {
    const s = Store.get();
    const comp = Store.getCompanion();
    document.getElementById('banner-mascot').innerHTML = comp.svg;
    document.getElementById('banner-sub').textContent =
      `今天已答 ${s.todayAnswered} 题 · 写词语 ${s.todayChars} 个 · 继续加油哦！`;

    const checkedToday = s.lastCheckinDate === s.todayDate;
    const checkinBtn = document.getElementById('btn-daily-checkin');
    checkinBtn.textContent = checkedToday ? '已打卡 ✓' : '打卡领币';
    checkinBtn.classList.toggle('done', checkedToday);

    const activeMistakes = Store.getActiveMistakes('all').length;
    const hardWords = Store.getHardWords().length;
    document.getElementById('quick-mistake-desc').textContent =
      activeMistakes + hardWords > 0
        ? `待巩固 ${activeMistakes} 题 · 错词 ${hardWords} 个`
        : '暂无需巩固错题 ✨';

    const totalStars = Store.getTotalStars();
    document.getElementById('map-progress-tag').textContent = `${totalStars} / 24 星`;

    const pathEl = document.getElementById('map-path');
    pathEl.innerHTML = Units.map((u, idx) => {
      const side = idx % 2 === 0 ? 'left' : 'right';
      const st = Number(s.unitStars[u.id] || 0);
      const uStat = s.unitStats[u.id];
      const fullCount = window.QuizEngine.buildUnitFullCoverage(u.id).length;
      const accText = uStat && uStat.answered > 0
        ? `正确率 ${Math.round((uStat.correct / uStat.answered) * 100)}%`
        : `全覆盖 ${fullCount} 题`;
      return `
        <div class="unit-node-row ${side}">
          <button type="button" class="unit-node ${st >= 1 ? 'completed' : ''}" data-uid="${u.id}">
            <div class="unit-island-badge" style="background:${u.color};border:2px solid ${u.badgeBg}44;">
              <span>${u.icon}</span>
              <span class="unit-num-tag" style="background:${u.badgeBg};">第${u.id}单元</span>
            </div>
            <div class="unit-node-info">
              <div class="unit-node-title">${u.title}</div>
              <div class="unit-node-sub">${u.subtitle}</div>
              <div class="unit-node-meta">
                <span class="stars-row">${starsHtml(st)}</span>
                <span class="unit-chip">${accText}</span>
              </div>
            </div>
          </button>
        </div>
      `;
    }).join('');

    pathEl.querySelectorAll('.unit-node').forEach((btn) => {
      btn.addEventListener('click', () => {
        Audio.tap();
        openUnitModal(Number(btn.dataset.uid));
      });
    });

    const bossStars = document.getElementById('boss-stars');
    bossStars.textContent = s.compPlays > 0
      ? `已挑战 ${s.compPlays} 次 · 最高 ${starsHtml(s.compBestStars)}`
      : '尚未挑战 · 含 1-8 单元综合题';
  }

  function openUnitModal(uid) {
    selectedUnitId = uid;
    const u = Units.find((x) => x.id === uid);
    if (!u) return;
    const st = Number(Store.get().unitStars[uid] || 0);
    const fullCount = window.QuizEngine.buildUnitFullCoverage(uid).length;
    const wordsCount = (u.knowledge.words || []).length;
    document.getElementById('us-icon').textContent = u.icon;
    document.getElementById('us-icon').style.background = u.color;
    document.getElementById('us-num').textContent = `第 ${u.id} 单元 · 完整覆盖 ${fullCount} 题 / ${wordsCount} 词`;
    document.getElementById('us-title').textContent = u.title;
    document.getElementById('us-stars').innerHTML = starsHtml(st);
    document.getElementById('us-desc').textContent = u.desc;
    document.getElementById('btn-us-play').textContent = `⚔️ 完整大闯关 (${fullCount}题)`;
    document.getElementById('unit-modal').hidden = false;
  }

  function closeUnitModal() {
    document.getElementById('unit-modal').hidden = true;
  }

  // 知识速记卡
  function openKnowledgeCards(uid) {
    selectedUnitId = uid;
    const u = Units.find((x) => x.id === uid);
    if (!u) return;
    document.getElementById('cards-title').textContent = `第 ${u.id} 单元 · 知识速记卡`;
    cardsTab = 'renzi';
    renderCardsOverlay(u);
    document.getElementById('cards-overlay').hidden = false;
  }

  function renderCardsOverlay(u) {
    const tabs = [
      { id: 'renzi', label: '会认字' },
      { id: 'duoyin', label: '多音字' },
      { id: 'xiezi', label: '会写字' },
      { id: 'xingjin', label: '形近字' },
      { id: 'words', label: '会写词语' },
      { id: 'sentences', label: '句子与园地' },
      { id: 'daily', label: '日积月累' }
    ].filter((t) => {
      if (t.id === 'duoyin') return u.knowledge.duoyin && u.knowledge.duoyin.length > 0;
      return true;
    });

    const tabsEl = document.getElementById('cards-tabs');
    tabsEl.innerHTML = tabs.map((t) => `
      <button type="button" class="filter-pill ${cardsTab === t.id ? 'active' : ''}" data-ctab="${t.id}">${t.label}</button>
    `).join('');
    tabsEl.querySelectorAll('.filter-pill').forEach((b) => {
      b.addEventListener('click', () => {
        Audio.tap();
        cardsTab = b.dataset.ctab;
        renderCardsOverlay(u);
      });
    });

    const body = document.getElementById('cards-body');
    const k = u.knowledge;
    if (cardsTab === 'renzi') {
      body.innerHTML = `<div class="kc-grid">
        ${k.renzi.map((x) => `
          <button type="button" class="kc-char-card" data-speak="${escAttr(x.ch)}">
            <div class="kc-pinyin">${x.py}</div>
            <div class="kc-hanzi">${x.ch}</div>
          </button>
        `).join('')}
      </div>`;
    } else if (cardsTab === 'duoyin') {
      body.innerHTML = `<div class="kc-list">
        ${k.duoyin.map((d) => `
          <div class="kc-card">
            <div class="kc-card-row">
              <div class="kc-card-title" style="font-family:var(--font-kai);font-size:24px;">${d.ch}</div>
              <button type="button" class="speak-pill" data-speak="${escAttr(d.opts.map((o) => o.word).join('，'))}">🔊 朗读</button>
            </div>
            <div class="kc-word-wrap" style="margin-top:8px;">
              ${d.opts.map((o) => `<button type="button" class="kc-word-pill" data-speak="${escAttr(o.word)}">${o.py} · ${o.word} 🔊</button>`).join('')}
            </div>
          </div>
        `).join('')}
      </div>`;
    } else if (cardsTab === 'xiezi') {
      body.innerHTML = `<div class="kc-grid">
        ${k.xiezi.map((x) => `
          <button type="button" class="kc-char-card" data-speak="${escAttr(`${x.ch}，${x.word}`)}">
            <div class="kc-pinyin">${x.py}</div>
            <div class="kc-hanzi">${x.ch}</div>
            <div class="kc-sub">${x.word.split('·')[0].trim()}</div>
          </button>
        `).join('')}
      </div>`;
    } else if (cardsTab === 'xingjin') {
      body.innerHTML = `<div class="kc-list">
        ${k.xingjin.map((x) => `
          <div class="kc-card">
            <div class="kc-card-row">
              <div class="kc-card-title">${x.a}（${x.aw}）　vs　${x.b}（${x.bw}）</div>
              <button type="button" class="speak-pill" data-speak="${escAttr(`${x.aw}，${x.bw}`)}">🔊 朗读</button>
            </div>
          </div>
        `).join('')}
      </div>`;
    } else if (cardsTab === 'words') {
      body.innerHTML = `
        <div class="kc-list" style="margin-bottom:12px;">
          ${k.keyWords.map((w) => `
            <div class="kc-card">
              <div class="kc-card-row">
                <div class="kc-card-title">${w.w} ${w.tag ? `<span class="tag tag-cat">${w.tag}</span>` : ''}</div>
                <button type="button" class="speak-pill" data-speak="${escAttr(`${w.w}。${w.desc}`)}">🔊 朗读</button>
              </div>
              <div class="kc-card-body">${w.desc}</div>
            </div>
          `).join('')}
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin:8px 0;">
          <h3 style="font-size:14px;margin:0;">会写词语清单（共 ${k.words.length} 词）</h3>
          <button type="button" class="tiny-btn-green" id="kc-btn-write-all">✍️ 去默写这些词</button>
        </div>
        <div class="kc-word-wrap">
          ${k.words.map((w) => `<button type="button" class="kc-word-pill" data-goto-word="${escAttr(w)}">${w} ✍️</button>`).join('')}
        </div>
      `;
      const btnWriteAll = body.querySelector('#kc-btn-write-all');
      if (btnWriteAll) {
        btnWriteAll.addEventListener('click', () => {
          document.getElementById('cards-overlay').hidden = true;
          writeFilter = String(u.id);
          writeWordIdx = 0;
          switchView('write');
        });
      }
    } else if (cardsTab === 'sentences') {
      body.innerHTML = `<div class="kc-list">
        ${k.sentences.map((s) => `
          <div class="kc-card">
            <div class="kc-card-row">
              <span class="tag tag-unit">重点句子</span>
              <button type="button" class="speak-pill" data-speak="${escAttr(s.text)}">🔊 朗读</button>
            </div>
            <div class="kc-card-body" style="color:var(--text-main);font-size:14.5px;">${s.text}</div>
            <div class="kc-card-body" style="color:var(--green-dark);font-weight:700;">💡 ${s.note}</div>
          </div>
        `).join('')}
        ${(k.garden || []).map((g) => `
          <div class="kc-card" style="background:#fffaf0;border-color:#f4d58b;">
            <div class="kc-card-row">
              <span class="tag tag-extra">语文园地</span>
              <button type="button" class="speak-pill" data-speak="${escAttr(g)}">🔊 朗读</button>
            </div>
            <div class="kc-card-body" style="color:#5c4200;">${g}</div>
          </div>
        `).join('')}
      </div>`;
    } else if (cardsTab === 'daily') {
      body.innerHTML = `<div class="kc-list">
        ${k.daily.map((d) => `
          <div class="kc-card">
            <div class="kc-card-row">
              <div class="kc-card-title">${d.title} <span style="font-size:12px;color:var(--text-muted);font-weight:600;">${d.author}</span></div>
              <button type="button" class="speak-pill" data-speak="${escAttr(`${d.title}。${d.lines.join('，')}`)}">🔊 朗读</button>
            </div>
            <div class="kc-poem">${d.lines.join('<br>')}</div>
            <div class="kc-card-body">📖 释义：${d.meaning}</div>
          </div>
        `).join('')}
      </div>`;
    }

    body.querySelectorAll('[data-speak]').forEach((el) => {
      el.addEventListener('click', () => Audio.speak(el.dataset.speak));
    });
    body.querySelectorAll('[data-goto-word]').forEach((el) => {
      el.addEventListener('click', () => {
        const w = el.dataset.gotoWord;
        document.getElementById('cards-overlay').hidden = true;
        jumpToWriteWord(w, String(u.id));
        // 先切换视图（会清理旧朗读），再朗读目标词语，确保不被 stopSpeak 打断
        Audio.speak(w);
      });
    });
  }

  // 2. 看拼音写词语（100% 覆盖各单元知识速记卡《会写词语清单》）
  function findTipForWord(word, unitId) {
    const u = Units.find((x) => x.id === Number(unitId));
    if (!u) return '看清拼音和声调，一笔一划写出词语后点「👀 核对答案」自查！';
    const kw = (u.knowledge.keyWords || []).find((k) => k.w === word);
    if (kw) return `释义：${kw.desc}`;
    const tips = [];
    Array.from(word).forEach((ch) => {
      const xz = (u.knowledge.xiezi || []).find((z) => z.ch === ch);
      if (xz && xz.tip) tips.push(`【${ch}】${xz.tip}`);
    });
    return tips.length ? tips[0] : '一笔一划写工整，写完点「👀 核对答案」对比楷体字哦！';
  }

  function getAllWriteWords() {
    const list = [];
    const seen = new Set();
    Units.forEach((u) => {
      (u.knowledge.words || []).forEach((word) => {
        if (!seen.has(word)) {
          seen.add(word);
          const pyArr = WordPinyin[word] || Array.from(word).map(() => '');
          list.push({
            word,
            pinyinList: pyArr,
            pinyinStr: pyArr.join(' '),
            unitId: u.id,
            tip: findTipForWord(word, u.id)
          });
        }
      });
    });
    return list;
  }

  function getFilteredWriteWords() {
    const all = getAllWriteWords();
    if (writeFilter === 'all') return all;
    if (writeFilter === 'hard') {
      const hardSet = new Set(Store.getHardWords());
      return all.filter((x) => hardSet.has(x.word));
    }
    return all.filter((x) => String(x.unitId) === String(writeFilter));
  }

  function jumpToWriteWord(word, filterUnit = 'all') {
    writeFilter = filterUnit;
    const list = getFilteredWriteWords();
    let idx = list.findIndex((x) => x.word === word);
    if (idx === -1) {
      writeFilter = 'all';
      idx = getAllWriteWords().findIndex((x) => x.word === word);
    }
    writeWordIdx = Math.max(0, idx);
    switchView('write');
  }

  function renderWriteWorkshop() {
    const hardCount = Store.getHardWords().length;
    const allWords = getAllWriteWords();
    const filters = [
      { id: 'hard', label: `❗错词本(${hardCount})` },
      { id: 'all', label: `全部(${allWords.length})` },
      ...Units.map((u) => ({ id: String(u.id), label: `第${u.id}单元(${(u.knowledge.words || []).length})` }))
    ];
    const filterEl = document.getElementById('write-unit-filter');
    filterEl.innerHTML = filters.map((f) => `
      <button type="button" class="filter-pill ${writeFilter === f.id ? 'active' : ''}" data-wf="${f.id}">${f.label}</button>
    `).join('');
    filterEl.querySelectorAll('.filter-pill').forEach((b) => {
      b.addEventListener('click', () => {
        Audio.tap();
        writeFilter = b.dataset.wf;
        writeWordIdx = 0;
        renderWriteWorkshop();
      });
    });

    const words = getFilteredWriteWords();
    const boardCard = document.getElementById('write-board-card');
    const gridEl = document.getElementById('write-char-grid');
    const masteredInList = words.filter((x) => Store.getWordStatus(x.word) === 'mastered').length;
    document.getElementById('write-progress-text').textContent = `当前列表已掌握 ${masteredInList} / ${words.length} 词`;

    if (!words.length) {
      gridEl.innerHTML = '';
      boardCard.innerHTML = `<div class="empty-state" style="border:none;padding:24px 8px;">
        <div class="empty-icon">🎉</div>
        <div class="empty-title">错词本空空如也！</div>
        <div class="empty-desc">暂时没有不会写的词语，可以切换到上方任意单元继续默写巩固哦~</div>
      </div>`;
      return;
    }

    if (!document.getElementById('workshop-canvas-mount')) {
      boardCard.innerHTML = `
        <div class="wb-top">
          <div class="wb-meta">
            <span class="wb-pinyin" id="wb-pinyin"></span>
            <span class="wb-word" id="wb-word"></span>
          </div>
          <button class="speak-pill" id="wb-speak-btn" type="button">🔊 读词语</button>
        </div>
        <div class="wb-mode-row" style="grid-template-columns:repeat(2,1fr);">
          <button class="mode-pill" data-wmode="dictation" type="button">看拼音默写</button>
          <button class="mode-pill" data-wmode="trace" type="button">描红跟写</button>
        </div>
        <div id="workshop-canvas-mount" class="canvas-mount"></div>
        <div class="wb-tip" id="wb-tip"></div>
        <div class="wb-judge-row">
          <button class="btn-soft-amber" id="wb-btn-hard" type="button">💪 收进错词本</button>
          <button class="btn-primary" id="wb-btn-master" type="button">✅ 写对啦，掌握它</button>
        </div>
        <div class="wb-nav-row">
          <button class="btn-ghost" id="wb-btn-prev" type="button">‹ 上一词</button>
          <span class="wb-index" id="wb-index"></span>
          <button class="btn-ghost" id="wb-btn-next" type="button">下一词 ›</button>
        </div>
      `;
      bindWriteBoardControls();
    }

    if (writeWordIdx >= words.length) writeWordIdx = 0;
    const item = words[writeWordIdx];

    gridEl.innerHTML = words.map((x, idx) => {
      const st = Store.getWordStatus(x.word);
      const label = (writeMode === 'trace' || st === 'mastered') ? x.word : `${idx + 1}. ${x.pinyinStr}`;
      return `<button type="button" class="word-chip ${idx === writeWordIdx ? 'active' : ''} ${st === 'mastered' ? 'mastered' : st === 'hard' ? 'hard' : ''}" data-cidx="${idx}">${label}</button>`;
    }).join('');
    gridEl.querySelectorAll('.word-chip').forEach((c) => {
      c.addEventListener('click', () => {
        Audio.tap();
        writeWordIdx = Number(c.dataset.cidx);
        renderWriteWorkshop();
      });
    });

    const activeChip = gridEl.querySelector('.word-chip.active');
    if (activeChip && activeChip.scrollIntoView) {
      activeChip.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }

    document.getElementById('wb-pinyin').textContent = item.pinyinStr;
    document.getElementById('wb-word').textContent = `共 ${Array.from(item.word).length} 字 · 第${item.unitId}单元`;
    const st = Store.getWordStatus(item.word);
    const streak = Store.getWordStreak(item.word);
    const hardNote = st === 'hard' ? ` · 错词巩固进度 ${streak}/2` : st === 'mastered' ? ' · 已掌握 ✅' : '';
    document.getElementById('wb-tip').textContent = `💡 ${item.tip}${hardNote}`;
    document.getElementById('wb-index').textContent = `${writeWordIdx + 1} / ${words.length}（第${item.unitId}单元）`;

    document.querySelectorAll('.mode-pill').forEach((m) => {
      m.classList.toggle('active', m.dataset.wmode === writeMode);
    });

    workshopBoard = window.HandwritingBoard.createWordBoard(document.getElementById('workshop-canvas-mount'), {
      word: item.word,
      pinyin: item.pinyinList,
      mode: writeMode,
      grid: 'tian'
    });
  }

  function bindWriteBoardControls() {
    document.getElementById('wb-speak-btn').addEventListener('click', () => {
      const words = getFilteredWriteWords();
      const item = words[writeWordIdx];
      if (item) Audio.speak(item.word);
    });
    document.querySelectorAll('.mode-pill').forEach((m) => {
      m.addEventListener('click', () => {
        Audio.tap();
        writeMode = m.dataset.wmode;
        renderWriteWorkshop();
      });
    });
    document.getElementById('wb-btn-master').addEventListener('click', () => {
      const words = getFilteredWriteWords();
      const item = words[writeWordIdx];
      if (!item) return;
      const res = Store.markWordResult(item.word, true);
      updateHeader();
      if (res.graduatedFromHard) {
        Audio.correct();
        launchConfetti(45);
        showToast(`🎉 “${item.word}”连对2次，从错词本毕业啦！+6金币`);
      } else {
        Audio.coin();
        showToast(res.rec.status === 'hard'
          ? `👍 棒！“${item.word}”巩固 1/2，再写对 1 次就毕业！`
          : `✨ 太棒啦！“${item.word}”已掌握！`);
      }
      if (writeWordIdx < words.length - 1) writeWordIdx += 1;
      renderWriteWorkshop();
    });
    document.getElementById('wb-btn-hard').addEventListener('click', () => {
      const words = getFilteredWriteWords();
      const item = words[writeWordIdx];
      if (!item) return;
      Store.markWordResult(item.word, false);
      updateHeader();
      Audio.wrong();
      showToast(`已将“${item.word}”收进错词本，记得多默写几遍哦！`);
      renderWriteWorkshop();
    });
    document.getElementById('wb-btn-prev').addEventListener('click', () => {
      const words = getFilteredWriteWords();
      if (!words.length) return;
      writeWordIdx = (writeWordIdx - 1 + words.length) % words.length;
      renderWriteWorkshop();
    });
    document.getElementById('wb-btn-next').addEventListener('click', () => {
      const words = getFilteredWriteWords();
      if (!words.length) return;
      writeWordIdx = (writeWordIdx + 1) % words.length;
      renderWriteWorkshop();
    });
  }

  // 3. 错题集
  function renderMistakes() {
    const activeAll = Store.getActiveMistakes('all');
    const masteredAll = Store.getMasteredMistakes('all');
    const hardWords = Store.getHardWords();

    document.getElementById('m-count-active').textContent = activeAll.length;
    document.getElementById('m-count-char').textContent = hardWords.length;
    document.getElementById('m-count-done').textContent = masteredAll.length;

    document.querySelectorAll('#mistake-tabs .tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.mtab === mistakeTab);
    });

    const filterRow = document.getElementById('mistake-unit-filter');
    filterRow.hidden = mistakeTab === 'chars';
    const filters = [
      { id: 'all', label: '全部' },
      ...Units.map((u) => ({ id: String(u.id), label: `第${u.id}单元` })),
      { id: 'extra', label: '易错拓展' }
    ];
    filterRow.innerHTML = filters.map((f) => `
      <button type="button" class="filter-pill ${mistakeUnitFilter === f.id ? 'active' : ''}" data-mf="${f.id}">${f.label}</button>
    `).join('');
    filterRow.querySelectorAll('.filter-pill').forEach((b) => {
      b.addEventListener('click', () => {
        Audio.tap();
        mistakeUnitFilter = b.dataset.mf;
        renderMistakes();
      });
    });

    const listEl = document.getElementById('mistake-list');

    if (mistakeTab === 'chars') {
      if (!hardWords.length) {
        listEl.innerHTML = `<div class="empty-state">
          <div class="empty-icon">🌟</div>
          <div class="empty-title">暂无待练错词！</div>
          <div class="empty-desc">你在「看拼音写词语」或闯关中标记不会写的词语会自动汇总到这里。</div>
        </div>`;
        return;
      }
      const allMeta = getAllWriteWords();
      listEl.innerHTML = hardWords.map((w) => {
        const meta = allMeta.find((x) => x.word === w) || { word: w, pinyinStr: (WordPinyin[w] || []).join(' '), unitId: 0, tip: '' };
        const st = Store.getWordStreak(w);
        return `
          <div class="mistake-card">
            <div class="mc-head">
              <div class="mc-tags">
                ${meta.unitId ? `<span class="tag tag-unit">第${meta.unitId}单元</span>` : ''}
                <span class="tag tag-wrong">需巩固写词</span>
              </div>
              <span class="mc-streak">连对 ${st}/2</span>
            </div>
            <div style="display:flex;align-items:center;gap:12px;">
              <div style="min-width:74px;padding:8px 10px;border-radius:12px;background:#fff8eb;border:2px solid #f7cf70;font-family:var(--font-kai);font-size:20px;font-weight:700;text-align:center;flex-shrink:0;">${w}</div>
              <div style="flex:1;">
                <div style="font-size:15px;font-weight:900;">${meta.pinyinStr}</div>
                <div class="mc-exp">${meta.tip || '点下方按钮去田字格看拼音默写吧！'}</div>
              </div>
            </div>
            <div class="mc-actions">
              <button type="button" class="speak-pill" data-mspeak="${escAttr(w)}">🔊 读词语</button>
              <button type="button" class="btn-primary" style="min-height:38px;padding:6px 14px;font-size:13px;" data-practice-word="${escAttr(w)}">✍️ 去默写这个词</button>
            </div>
          </div>
        `;
      }).join('');
      listEl.querySelectorAll('[data-mspeak]').forEach((b) => {
        b.addEventListener('click', () => Audio.speak(b.dataset.mspeak));
      });
      listEl.querySelectorAll('[data-practice-word]').forEach((b) => {
        b.addEventListener('click', () => {
          const w = b.dataset.practiceWord;
          jumpToWriteWord(w, 'hard');
          Audio.speak(w);
        });
      });
      return;
    }

    const items = mistakeTab === 'active'
      ? Store.getActiveMistakes(mistakeUnitFilter)
      : Store.getMasteredMistakes(mistakeUnitFilter);

    if (!items.length) {
      listEl.innerHTML = `<div class="empty-state">
        <div class="empty-icon">${mistakeTab === 'active' ? '🎉' : '📚'}</div>
        <div class="empty-title">${mistakeTab === 'active' ? '太棒啦，这里没有错题！' : '还没有已毕业的错题'}</div>
        <div class="empty-desc">${mistakeTab === 'active' ? '继续保持哦，也可以试试「薄弱点强化」或「综合总挑战」' : '在错题专项训练里把同一道错题连续答对 2 次，它就会光荣毕业啦！'}</div>
      </div>`;
      return;
    }

    listEl.innerHTML = items.map((m) => {
      const q = m.question;
      const ansStr = q.answerText
        ? q.answerText
        : q.options && typeof q.answer === 'number'
          ? q.options[q.answer]
          : q.type === 'match'
            ? q.pairs.map((p) => `${p[0]}—${p[1]}`).join('；')
            : q.word
              ? `正确词语：${q.word}（${(q.pinyinList || []).join(' ')}）`
              : '';
      return `
        <div class="mistake-card">
          <div class="mc-head">
            <div class="mc-tags">
              ${m.isExtra ? '<span class="tag tag-extra">易错拓展</span>' : `<span class="tag tag-unit">第${m.unitId}单元</span>`}
              <span class="tag tag-cat">${m.category}</span>
              ${m.mastered ? '<span class="tag tag-ok">已掌握 ✅</span>' : `<span class="tag tag-wrong">错 ${m.wrongCount} 次</span>`}
            </div>
            <span class="mc-streak">${m.mastered ? '已毕业' : `连对 ${m.streak}/2`}</span>
          </div>
          <div class="mc-q">${q.prompt}</div>
          ${ansStr ? `<div class="mc-ans">参考答案：${ansStr}</div>` : ''}
          ${q.explain ? `<div class="mc-exp">💡 ${q.explain}</div>` : ''}
          <div class="mc-actions">
            <button type="button" class="speak-pill" data-qspeak="${escAttr(`${q.prompt}。${ansStr}。${q.explain || ''}`)}">🔊 朗读解析</button>
          </div>
        </div>
      `;
    }).join('');
    listEl.querySelectorAll('[data-qspeak]').forEach((b) => {
      b.addEventListener('click', () => Audio.speak(b.dataset.qspeak));
    });
  }

  // 4. 易错拓展（独立于 PDF）
  function renderExtras() {
    document.querySelectorAll('#extras-tabs .tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.etab === extraTab);
    });
    const list = Extras[extraTab] || [];
    const el = document.getElementById('extras-list');
    el.innerHTML = list.map((item) => `
      <div class="extra-card">
        <div class="extra-card-title">
          <span>${item.title}</span>
          <button type="button" class="speak-pill" data-espeak="${escAttr(`${item.title}。${item.tip}`)}">🔊 朗读</button>
        </div>
        <div class="extra-pairs">
          ${item.pairs.map((p) => `<span class="extra-pair-chip">${p}</span>`).join('')}
        </div>
        <div class="extra-tip">💡 ${item.tip}</div>
      </div>
    `).join('');
    el.querySelectorAll('[data-espeak]').forEach((b) => {
      b.addEventListener('click', () => Audio.speak(b.dataset.espeak));
    });
  }

  // 5. 荣誉屋
  function renderRewards() {
    const s = Store.get();
    const comp = Store.getCompanion();
    const { stars, current, next } = Store.getTitleInfo();
    document.getElementById('rh-avatar').innerHTML = comp.svg;
    document.getElementById('rh-title').textContent = current.name;
    if (next) {
      const pct = Math.min(100, Math.round(((stars - current.minStars) / (next.minStars - current.minStars)) * 100));
      document.getElementById('rh-next').textContent = `再获 ${next.minStars - stars} 颗星晋级「${next.name}」`;
      document.getElementById('rh-progress-fill').style.width = `${Math.max(6, pct)}%`;
    } else {
      document.getElementById('rh-next').textContent = '🎉 已达最高称号！你是真正的四上语文大状元！';
      document.getElementById('rh-progress-fill').style.width = '100%';
    }

    const compGrid = document.getElementById('companions-grid');
    compGrid.innerHTML = Store.COMPANIONS.map((c) => {
      const owned = s.unlockedCompanions.includes(c.id);
      const equipped = s.equippedCompanion === c.id;
      return `
        <div class="comp-card ${equipped ? 'equipped' : ''}">
          <div class="comp-svg">${c.svg}</div>
          <div class="comp-name">${c.name}</div>
          <div class="comp-desc">${c.desc}</div>
          <button type="button" class="comp-btn ${equipped ? 'active' : owned ? 'owned' : ''}" data-comp-id="${c.id}">
            ${equipped ? '陪伴中 ✓' : owned ? '换它陪伴' : `🪙 ${c.cost} 解锁`}
          </button>
        </div>
      `;
    }).join('');
    compGrid.querySelectorAll('.comp-btn').forEach((b) => {
      b.addEventListener('click', () => {
        const res = Store.buyOrEquipCompanion(b.dataset.compId);
        if (res.ok) {
          if (res.bought) {
            Audio.fanfare();
            launchConfetti(45);
          } else {
            Audio.tap();
          }
          showToast(res.msg);
          updateHeader();
          renderRewards();
        } else {
          Audio.wrong();
          showToast(res.msg);
        }
      });
    });

    const unlockedSet = new Set(s.unlockedBadges || []);
    document.getElementById('badge-count').textContent = `${unlockedSet.size}/${Store.BADGES.length}`;
    document.getElementById('badges-grid').innerHTML = Store.BADGES.map((b) => `
      <div class="badge-card ${unlockedSet.has(b.id) ? 'unlocked' : ''}">
        <div class="badge-icon">${b.icon}</div>
        <div class="badge-name">${b.name}</div>
        <div class="badge-desc">${b.desc}</div>
      </div>
    `).join('');

    document.getElementById('unit-stats-list').innerHTML = Units.map((u) => {
      const st = s.unitStats[u.id] || { answered: 0, correct: 0 };
      const acc = st.answered ? Math.round((st.correct / st.answered) * 100) : 0;
      const starCount = Number(s.unitStars[u.id] || 0);
      return `
        <div class="us-row">
          <div class="us-row-top">
            <span>${u.icon} 第${u.id}单元 · ${u.title}</span>
            <span>${starsHtml(starCount)} ${st.answered ? `${acc}%` : '未开始'}</span>
          </div>
          <div class="progress-bar"><div class="progress-fill" style="width:${acc}%;"></div></div>
        </div>
      `;
    }).join('');
  }

  function showResult(res) {
    const shell = document.getElementById('result-shell');
    const comp = Store.getCompanion();
    const msg = res.stars === 3
      ? '哇！表现太闪耀啦，森林小伙伴们都在为你鼓掌！'
      : res.stars === 2
        ? '很棒哦！再把几道错题巩固一下就能拿满三星啦！'
        : '勇敢完成挑战就是最大的胜利！去错题集逛一圈会变得更强哦！';
    const badgesHtml = res.newBadges && res.newBadges.length
      ? `<div class="res-new-badges">🎉 解锁新勋章：${res.newBadges.map((b) => `${b.icon}${b.name}`).join('、')}</div>`
      : '';

    shell.innerHTML = `
      <div class="res-mascot">${comp.svg}</div>
      <div class="res-stars">${starsHtml(res.stars)}</div>
      <h2 class="res-title">${res.title}</h2>
      <p class="res-msg">${msg}</p>
      <div class="res-stats">
        <div class="res-stat-box">
          <div class="res-stat-num">${res.correctCount}/${res.total}</div>
          <div class="res-stat-lbl">答对题数</div>
        </div>
        <div class="res-stat-box">
          <div class="res-stat-num">${Math.round((res.correctCount / res.total) * 100)}%</div>
          <div class="res-stat-lbl">正确率</div>
        </div>
        <div class="res-stat-box">
          <div class="res-stat-num" style="color:var(--gold-dark);">+${res.bonusCoins}</div>
          <div class="res-stat-lbl">奖励金币</div>
        </div>
      </div>
      ${badgesHtml}
      <div class="res-actions">
        ${res.wrongCount > 0 ? `<button type="button" class="btn-coral btn-lg" id="res-btn-mistakes">🎯 马上巩固 ${res.wrongCount} 道错题</button>` : ''}
        <button type="button" class="btn-sky btn-lg" id="res-btn-retry">🔄 再玩一次</button>
        <button type="button" class="btn-primary btn-lg" id="res-btn-home">返回闯关地图</button>
      </div>
    `;
    document.getElementById('result-overlay').hidden = false;

    const btnM = shell.querySelector('#res-btn-mistakes');
    if (btnM) btnM.addEventListener('click', () => {
      document.getElementById('result-overlay').hidden = true;
      quiz.start('mistakes', 'all');
    });
    shell.querySelector('#res-btn-retry').addEventListener('click', () => {
      document.getElementById('result-overlay').hidden = true;
      quiz.start(res.mode, res.unitId || 'all');
    });
    shell.querySelector('#res-btn-home').addEventListener('click', () => {
      document.getElementById('result-overlay').hidden = true;
      switchView('map');
      updateHeader();
    });
    updateHeader();
  }

  function updateVoiceModeUI() {
    const mode = Audio.getVoiceMode();
    document.querySelectorAll('#voice-mode-switch .tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.vmode === mode);
    });
    const hint = document.getElementById('voice-mode-hint');
    if (hint) {
      hint.textContent = mode === 'natural'
        ? '当前：自然真人感语音（优先在线真人朗读，无网自动切本机清晰人声）'
        : `当前：${Audio.getActiveVoiceLabel()}（离线可用，已自动过滤机械音）`;
    }
  }

  function openParentModal() {
    const s = Store.get();
    const acc = s.totalAnswered ? Math.round((s.totalCorrect / s.totalAnswered) * 100) : 0;
    document.getElementById('parent-summary').innerHTML = `
      <strong>学习概况</strong><br>
      累计答题：${s.totalAnswered} 题（正确率 <strong>${acc}%</strong>）<br>
      最高连胜：${s.maxStreak} 题 · 已打卡：${s.checkinDays || 0} 天<br>
      已获星星：${Store.getTotalStars()} / 24 颗<br>
      看拼音写词语已掌握：${Store.getMasteredWordsCount()} / ${getAllWriteWords().length} 词 · 待练错词：${Store.getHardWords().length} 词<br>
      待巩固错题：${Store.getActiveMistakes('all').length} 题 · 已毕业错题：${s.graduatedCount || 0} 题
    `;
    updateVoiceModeUI();
    document.getElementById('parent-modal').hidden = false;
  }

  const quiz = window.QuizEngine.createController({
    confetti: launchConfetti,
    onHeaderUpdate: updateHeader,
    onRefresh: () => {
      updateHeader();
      if (currentView === 'map') renderMap();
      if (currentView === 'mistakes') renderMistakes();
      if (currentView === 'write') renderWriteWorkshop();
    },
    onFinish: showResult
  });

  function init() {
    const s = Store.get();
    Audio.setMuted(!!s.muted);
    Audio.setVoiceMode(s.voiceMode || 'natural');
    updateHeader();
    renderMap();
    bindWriteBoardControls();

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    document.getElementById('btn-open-profile').addEventListener('click', () => switchView('rewards'));
    document.getElementById('btn-mute').addEventListener('click', () => {
      const next = !Audio.isMuted();
      Audio.setMuted(next);
      Store.get().muted = next;
      Store.save();
      updateHeader();
      showToast(next ? '🔇 已静音' : '🔊 音效与朗读已开启');
    });
    document.getElementById('btn-parent').addEventListener('click', openParentModal);
    document.getElementById('btn-close-parent').addEventListener('click', () => {
      document.getElementById('parent-modal').hidden = true;
    });

    document.getElementById('btn-daily-checkin').addEventListener('click', () => {
      const res = Store.dailyCheckin();
      if (res.already) {
        showToast('今天已经打过卡啦，明天再来领金币哦！');
        return;
      }
      Audio.coin();
      launchConfetti(40);
      updateHeader();
      renderMap();
      showToast(`🎉 打卡成功！已坚持 ${res.days} 天，获得 +${res.reward} 金币！`);
    });

    document.getElementById('btn-quick-comp').addEventListener('click', () => quiz.start('comprehensive'));
    document.getElementById('btn-boss-comp').addEventListener('click', () => quiz.start('comprehensive'));
    document.getElementById('btn-quick-mistake').addEventListener('click', () => {
      if (Store.getActiveMistakes('all').length > 0) quiz.start('mistakes', 'all');
      else switchView('mistakes');
    });

    document.getElementById('btn-close-unit-modal').addEventListener('click', closeUnitModal);
    document.getElementById('unit-modal').addEventListener('click', (e) => {
      if (e.target.id === 'unit-modal') closeUnitModal();
    });
    document.getElementById('btn-us-cards').addEventListener('click', () => {
      closeUnitModal();
      openKnowledgeCards(selectedUnitId);
    });
    document.getElementById('btn-us-words').addEventListener('click', () => {
      closeUnitModal();
      writeFilter = String(selectedUnitId);
      writeWordIdx = 0;
      switchView('write');
    });
    document.getElementById('btn-us-quick').addEventListener('click', () => {
      closeUnitModal();
      quiz.start('unit_quick', selectedUnitId);
    });
    document.getElementById('btn-us-play').addEventListener('click', () => {
      closeUnitModal();
      quiz.start('unit', selectedUnitId);
    });

    document.getElementById('btn-close-cards').addEventListener('click', () => {
      Audio.stopSpeak();
      document.getElementById('cards-overlay').hidden = true;
    });
    document.getElementById('btn-cards-to-quiz').addEventListener('click', () => {
      document.getElementById('cards-overlay').hidden = true;
      quiz.start('unit', selectedUnitId);
    });

    document.getElementById('btn-write-random').addEventListener('click', () => {
      const words = getFilteredWriteWords();
      if (!words.length) return;
      Audio.tap();
      writeWordIdx = Math.floor(Math.random() * words.length);
      renderWriteWorkshop();
    });

    document.querySelectorAll('#mistake-tabs .tab-btn').forEach((b) => {
      b.addEventListener('click', () => {
        Audio.tap();
        mistakeTab = b.dataset.mtab;
        renderMistakes();
      });
    });
    document.getElementById('btn-train-mistakes').addEventListener('click', () => {
      if (Store.getActiveMistakes(mistakeUnitFilter).length === 0) {
        showToast('当前筛选下没有待巩固错题哦！可试试「薄弱点强化」~');
        return;
      }
      quiz.start('mistakes', mistakeUnitFilter);
    });
    document.getElementById('btn-train-weak').addEventListener('click', () => {
      quiz.start('weak');
    });

    document.querySelectorAll('#extras-tabs .tab-btn').forEach((b) => {
      b.addEventListener('click', () => {
        Audio.tap();
        extraTab = b.dataset.etab;
        renderExtras();
      });
    });
    document.getElementById('btn-extra-quiz').addEventListener('click', () => {
      quiz.start('extra');
    });

    document.getElementById('btn-export-mistakes').addEventListener('click', () => {
      const text = Store.buildMistakeExportText();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          () => showToast('📋 已复制错题清单到剪贴板，可粘贴保存或发到微信！'),
          () => fallbackPrompt(text)
        );
      } else {
        fallbackPrompt(text);
      }
    });
    document.querySelectorAll('#voice-mode-switch .tab-btn').forEach((b) => {
      b.addEventListener('click', () => {
        const mode = b.dataset.vmode;
        Audio.setVoiceMode(mode);
        Store.get().voiceMode = mode;
        Store.save();
        updateVoiceModeUI();
        Audio.speak('你好呀，我是你的森林学习小伙伴，现在听起来是不是更自然啦？');
      });
    });

    document.getElementById('btn-test-tts').addEventListener('click', () => {
      const ok = Audio.speak('你好呀，我是你的森林学习小伙伴，今天一起快乐闯关吧！');
      if (ok) showToast(`🔊 正在试听：${Audio.getVoiceMode() === 'natural' ? '自然真人感语音' : '本机清晰人声'}`);
    });
    document.getElementById('btn-reset-progress').addEventListener('click', () => {
      if (confirm('确定要清空所有闯关星星、金币、错题集和写词记录吗？此操作无法撤销哦。')) {
        Store.reset();
        updateHeader();
        document.getElementById('parent-modal').hidden = true;
        switchView('map');
        showToast('已重置全部学习进度');
      }
    });

    if ('speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }
  }

  function fallbackPrompt(text) {
    window.prompt('请长按或 Ctrl+C 复制以下错题清单：', text);
  }

  init();
})();
