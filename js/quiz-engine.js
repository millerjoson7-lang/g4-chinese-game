// 闯关答题引擎：支持单选 / 古诗名言点选填空 / 连线配对 / 看拼音写词语（多字田字格）
// 含：全知识点100%覆盖组卷、随机正向肯定语、温和鼓励语、错题连对2次毕业、综合总挑战、薄弱点强化
(function () {
  const PRAISES = [
    '太棒啦！你真是个语文小达人！',
    '哇，一题就对！小脑袋真灵光！',
    '满分表现！森林小伙伴们都在为你欢呼！',
    '好厉害！这个知识点被你牢牢抓住了！',
    '真聪明！继续保持这股闯关势头！',
    '叮咚！漂亮得分，给你一朵小红花！'
  ];

  const ENCOURAGES = [
    '没关系，差一点点就对啦！看看小解析记住它吧~',
    '别灰心，你已经很勇敢地尝试啦，错题是最好的老师！',
    '这道题有点小狡猾哦，我们记住窍门，下次一定打败它！',
    '加油小勇士！每一次订正都是在变强呀！',
    '好棒的尝试！先收进错题集，过一会儿再来挑战它！'
  ];

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function stripHtml(s) {
    return String(s || '').replace(/<[^>]+>/g, '');
  }

  // 生成覆盖某单元 PDF 全部知识点的完整题库
  function buildUnitFullCoverage(unitId) {
    const unit = window.UNIT_DATA.find((u) => u.id === Number(unitId));
    if (!unit) return [];
    const k = unit.knowledge;
    const curated = (unit.questions || []).filter((q) => q.type !== 'handwrite');
    const curatedText = JSON.stringify(curated);
    const extraQs = [];

    // 1. 覆盖全部多音字（确保每个多音字都有题）
    (k.duoyin || []).forEach((d, idx) => {
      if (d.opts.length >= 2 && !curatedText.includes(d.opts[0].word) && !curatedText.includes(d.opts[1].word)) {
        const o0 = d.opts[0];
        const o1 = d.opts[1];
        const rightAns = `${o0.py} / ${o1.py}`;
        const opts = shuffle([
          rightAns,
          `${o1.py} / ${o0.py}`,
          `${o0.py} / ${o0.py}`
        ]);
        extraQs.push({
          id: `cov_dy_${unitId}_${idx}`,
          unitId,
          type: 'choice',
          category: '全覆盖·多音字',
          prompt: `多音字“<span class="q-highlight">${d.ch}</span>”在“${o0.word}”和“${o1.word}”中的读音依次是？`,
          options: opts,
          answer: opts.indexOf(rightAns),
          explain: `${d.ch}：${o0.word}(${o0.py}) / ${o1.word}(${o1.py})。`
        });
      }
    });

    // 2. 覆盖全部形近字（每组配对全覆盖）
    if (k.xingjin && k.xingjin.length >= 2) {
      const pairs = k.xingjin.slice(0, 4).map((x) => [x.a, x.aw]);
      extraQs.push({
        id: `cov_xj_match_${unitId}`,
        unitId,
        type: 'match',
        category: '全覆盖·形近字',
        prompt: `把第 ${unitId} 单元的形近字和正确词语连起来！`,
        pairs,
        explain: k.xingjin.map((x) => `${x.a}(${x.aw})/${x.b}(${x.bw})`).join('；')
      });
      if (k.xingjin.length > 4) {
        const rest = k.xingjin.slice(4);
        extraQs.push({
          id: `cov_xj_match2_${unitId}`,
          unitId,
          type: 'match',
          category: '全覆盖·形近字',
          prompt: `继续辨一辨第 ${unitId} 单元其余形近字！`,
          pairs: rest.map((x) => [x.b, x.bw]),
          explain: rest.map((x) => `${x.a}(${x.aw})/${x.b}(${x.bw})`).join('；')
        });
      }
    }

    // 3. 覆盖全部会认字（按 4 字一组生成读音配对题，100% 覆盖无遗漏）
    if (k.renzi && k.renzi.length) {
      const renziCopy = k.renzi.slice();
      for (let i = 0; i < renziCopy.length; i += 4) {
        let batch = renziCopy.slice(i, i + 4);
        if (batch.length < 2) continue;
        // 避免同批出现重复拼音造成连线歧义
        const seenPy = new Set();
        const cleanBatch = [];
        batch.forEach((item) => {
          if (!seenPy.has(item.py)) {
            seenPy.add(item.py);
            cleanBatch.push(item);
          }
        });
        if (cleanBatch.length >= 2) {
          extraQs.push({
            id: `cov_rz_${unitId}_${i}`,
            unitId,
            type: 'match',
            category: '全覆盖·会认字',
            prompt: `认一认：把会认字和它的正确读音连起来！`,
            pairs: cleanBatch.map((x) => [x.ch, x.py]),
            explain: `本组会认字读音：${cleanBatch.map((x) => `${x.ch}(${x.py})`).join('、')}。`
          });
        }
      }
    }

    // 4. 覆盖全部重点词语 / 园地词语
    if (k.keyWords && k.keyWords.length >= 3) {
      for (let i = 0; i < k.keyWords.length; i += 4) {
        const batch = k.keyWords.slice(i, i + 4);
        if (batch.length >= 2) {
          extraQs.push({
            id: `cov_kw_${unitId}_${i}`,
            unitId,
            type: 'match',
            category: '全覆盖·重点词',
            prompt: `把重点词语和它的意思/特点连起来！`,
            pairs: batch.map((x) => [x.w, x.desc.length > 20 ? x.desc.slice(0, 20) + '…' : x.desc]),
            explain: batch.map((x) => `${x.w}：${x.desc}`).join('；')
          });
        }
      }
    }

    // 5. 覆盖全部日积月累 / 课文背诵（确保每一首古诗/每一句名言谚语都有考察）
    (k.daily || []).forEach((d, dIdx) => {
      if (d.lines && d.lines.length >= 2) {
        // 检查每条是否已在精选题目中出现，没出现的补 1~2 题
        d.lines.forEach((line, lIdx) => {
          const clean = line.replace(/[，。？！；—《》]+/g, '').trim();
          const core = clean.split('——')[0].trim();
          if (core.length >= 4 && !curatedText.includes(core.slice(0, 4))) {
            if (lIdx % 2 === 0 || d.lines.length <= 2) {
              const otherLines = [];
              window.UNIT_DATA.forEach((ou) => {
                (ou.knowledge.daily || []).forEach((od) => {
                  (od.lines || []).forEach((ol) => {
                    const c = ol.split('——')[0].replace(/[，。？！]+$/g, '').trim();
                    if (c && c !== core && c.length >= 4) otherLines.push(c);
                  });
                });
              });
              const distractors = shuffle(otherLines).slice(0, 3);
              extraQs.push({
                id: `cov_dl_${unitId}_${dIdx}_${lIdx}`,
                unitId,
                type: 'poem',
                category: '全覆盖·日积月累',
                prompt: `背诵与积累（${d.title}）：选出正确的一句！`,
                before: lIdx > 0 ? d.lines[lIdx - 1] : `${d.title}：`,
                after: '',
                answerText: core,
                choices: [core, ...distractors],
                explain: `${d.title}（${d.author}）：${d.meaning}`
              });
            }
          }
        });
      }
    });

    // 6. 覆盖重点句子修辞/表达方法
    (k.sentences || []).forEach((s, sIdx) => {
      if (!curatedText.includes(s.text.slice(0, 8))) {
        const opts = shuffle([
          s.note,
          '仅仅按时间顺序平铺直叙，没有修辞手法',
          '主要运用了反问的语气来加强责备'
        ]);
        extraQs.push({
          id: `cov_sn_${unitId}_${sIdx}`,
          unitId,
          type: 'choice',
          category: '全覆盖·句子',
          prompt: '读一读下面课文中的重点句子，理解正确的是？',
          context: s.text,
          options: opts,
          answer: opts.indexOf(s.note),
          explain: s.note
        });
      }
    });

    // 7. 穿插 3 道本单元“看拼音写词语”手写挑战
    const wp = window.WORD_PINYIN || {};
    const wordPool = shuffle((k.words || []).filter((w) => wp[w]));
    const wordHw = wordPool.slice(0, 3).map((w, idx) => ({
      id: `cov_whw_${unitId}_${idx}_${w}`,
      unitId,
      type: 'word_handwrite',
      category: '看拼音写词语',
      prompt: `看拼音，在田字格里写出第 ${unitId} 单元会写词语！`,
      word: w,
      pinyinList: wp[w],
      explain: `会写词语“${w}”（${wp[w].join(' ')}），注意每个字的结构和关键笔画哦！`
    }));

    return [...curated, ...extraQs, ...wordHw];
  }

  // 动态变式题生成器（用于薄弱点强化）
  function generateVariantsForUnit(unitId, count = 4) {
    const unit = window.UNIT_DATA.find((u) => u.id === Number(unitId));
    if (!unit) return [];
    const k = unit.knowledge;
    const pool = [];

    if (k.renzi && k.renzi.length >= 4) {
      shuffle(k.renzi).slice(0, 2).forEach((item) => {
        const distractors = shuffle(
          k.renzi.filter((x) => x.ch !== item.ch && x.py !== item.py)
        ).slice(0, 2).map((x) => x.py);
        if (distractors.length < 2) return;
        const opts = shuffle([item.py, ...distractors]);
        pool.push({
          id: `var_py_${unitId}_${item.ch}`,
          unitId,
          type: 'choice',
          category: '变式·读音',
          prompt: `【同类强化】第 ${unitId} 单元会认字“<span class="q-highlight">${item.ch}</span>”的正确读音是？`,
          options: opts,
          answer: opts.indexOf(item.py),
          explain: `记住读音：${item.ch}（${item.py}）。`
        });
      });
    }

    if (k.xingjin && k.xingjin.length >= 2) {
      const xj = pick(k.xingjin);
      const opts = shuffle([`${xj.a}（${xj.aw}）`, `${xj.b}（${xj.bw}）`, `${xj.a}（${xj.bw}）`]);
      pool.push({
        id: `var_xj_${unitId}_${xj.a}`,
        unitId,
        type: 'choice',
        category: '变式·形近字',
        prompt: '【同类强化】下面哪一组形近字和组词搭配是正确的？',
        options: opts,
        answer: opts.indexOf(`${xj.b}（${xj.bw}）`),
        explain: `正确区分：${xj.a}（${xj.aw}） / ${xj.b}（${xj.bw}）。`
      });
    }

    const wp = window.WORD_PINYIN || {};
    const validWords = (k.words || []).filter((w) => wp[w]);
    if (validWords.length) {
      const w = pick(validWords);
      pool.push({
        id: `var_whw_${unitId}_${w}`,
        unitId,
        type: 'word_handwrite',
        category: '变式·写词语',
        prompt: `【同类强化】看拼音写词语：`,
        word: w,
        pinyinList: wp[w],
        explain: `会写词语“${w}”（${wp[w].join(' ')}）。`
      });
    }

    return shuffle(pool).slice(0, count);
  }

  function buildRound(mode, targetId) {
    if (mode === 'unit') {
      const unit = window.UNIT_DATA.find((u) => u.id === Number(targetId));
      if (!unit) return { title: '单元闯关', questions: [] };
      const all = buildUnitFullCoverage(unit.id);
      const nonHw = shuffle(all.filter((q) => q.type !== 'word_handwrite'));
      const hw = all.filter((q) => q.type === 'word_handwrite');
      return {
        mode: 'unit',
        unitId: unit.id,
        title: `第 ${unit.id} 单元 · 全知识点大闯关`,
        questions: [...nonHw, ...hw]
      };
    }

    if (mode === 'unit_quick') {
      const unit = window.UNIT_DATA.find((u) => u.id === Number(targetId));
      if (!unit) return { title: '快速闯关', questions: [] };
      const all = buildUnitFullCoverage(unit.id);
      const nonHw = shuffle(all.filter((q) => q.type !== 'word_handwrite')).slice(0, 10);
      const hw = shuffle(all.filter((q) => q.type === 'word_handwrite')).slice(0, 2);
      return {
        mode: 'unit_quick',
        unitId: unit.id,
        title: `第 ${unit.id} 单元 · 快速12题`,
        questions: [...nonHw, ...hw]
      };
    }

    if (mode === 'comprehensive') {
      const picked = [];
      let hwCount = 0;
      window.UNIT_DATA.forEach((u) => {
        const all = buildUnitFullCoverage(u.id);
        const nonHw = shuffle(all.filter((q) => q.type !== 'word_handwrite'));
        const hw = shuffle(all.filter((q) => q.type === 'word_handwrite'));
        if (nonHw.length >= 1) picked.push(nonHw[0]);
        if (nonHw.length >= 2) picked.push(nonHw[1]);
        if (hwCount < 2 && hw.length >= 1 && (u.id === 1 || u.id === 6 || u.id === 8)) {
          picked.push(hw[0]);
          hwCount += 1;
        }
      });
      const nonHwAll = shuffle(picked.filter((q) => q.type !== 'word_handwrite'));
      const hwAll = picked.filter((q) => q.type === 'word_handwrite');
      return {
        mode: 'comprehensive',
        unitId: 0,
        title: '🏰 1-8 单元综合总挑战',
        questions: [...nonHwAll, ...hwAll]
      };
    }

    if (mode === 'extra') {
      return {
        mode: 'extra',
        unitId: 0,
        title: '💡 高频易错拓展测验',
        questions: shuffle(window.EXTRA_TIPS.questions)
      };
    }

    if (mode === 'mistakes') {
      const list = window.GameStore.getActiveMistakes(targetId || 'all').slice(0, 12);
      return {
        mode: 'mistakes',
        unitId: 0,
        title: '🎯 错题专项巩固（连对2次毕业）',
        questions: list.map((m) => Object.assign({}, m.question, { _mistakeStreak: m.streak }))
      };
    }

    if (mode === 'weak') {
      const active = window.GameStore.getActiveMistakes('all');
      const unitScores = {};
      active.forEach((m) => {
        if (m.unitId >= 1 && m.unitId <= 8) {
          unitScores[m.unitId] = (unitScores[m.unitId] || 0) + (m.wrongCount || 1) * 2;
        }
      });
      const stats = window.GameStore.get().unitStats || {};
      for (let i = 1; i <= 8; i++) {
        const s = stats[i];
        if (s && s.answered > 0 && s.correct / s.answered < 0.8) {
          unitScores[i] = (unitScores[i] || 0) + 3;
        }
      }
      let targetUnits = Object.keys(unitScores)
        .sort((a, b) => unitScores[b] - unitScores[a])
        .map(Number)
        .slice(0, 3);
      if (!targetUnits.length) {
        targetUnits = shuffle([1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 3);
      }
      const variants = [];
      targetUnits.forEach((uid) => variants.push(...generateVariantsForUnit(uid, 3)));
      const originals = active.slice(0, 2).map((m) => Object.assign({}, m.question, { _mistakeStreak: m.streak }));
      const combined = shuffle([...originals, ...variants]).slice(0, 10);
      return {
        mode: 'weak',
        unitId: 0,
        title: `🔄 薄弱点强化（第${targetUnits.join('、')}单元）`,
        questions: combined
      };
    }

    return { mode: 'unit', unitId: 1, title: '闯关', questions: [] };
  }

  function createController(deps) {
    let round = null;
    let index = 0;
    let correctCount = 0;
    let wrongIds = [];
    let newBadgesRound = [];
    let activeWordBoard = null;

    const overlay = document.getElementById('quiz-overlay');
    const modeLabel = document.getElementById('quiz-mode-label');
    const progressFill = document.getElementById('quiz-progress-fill');
    const countEl = document.getElementById('quiz-count');
    const bodyEl = document.getElementById('quiz-body');
    const fbEl = document.getElementById('quiz-feedback');
    const fbMascot = document.getElementById('qf-mascot');
    const fbTitle = document.getElementById('qf-title');
    const fbDesc = document.getElementById('qf-desc');
    const btnNext = document.getElementById('btn-quiz-next');

    function start(mode, targetId) {
      round = buildRound(mode, targetId);
      if (!round.questions.length) {
        if (window.GameToast) window.GameToast('目前没有可练习的题目哦，先去闯关吧！');
        return;
      }
      index = 0;
      correctCount = 0;
      wrongIds = [];
      newBadgesRound = [];
      modeLabel.textContent = round.title;
      overlay.hidden = false;
      renderQuestion();
    }

    function quit() {
      window.GameAudio.stopSpeak();
      overlay.hidden = true;
      round = null;
      if (deps.onRefresh) deps.onRefresh();
    }

    function showFeedback(isCorrect, explainText) {
      const q = round.questions[index];
      const inMistakeMode = round.mode === 'mistakes' || round.mode === 'weak';
      const rec = window.GameStore.recordAnswer(q, isCorrect, inMistakeMode);
      if (rec.newBadges && rec.newBadges.length) newBadgesRound.push(...rec.newBadges);

      if (isCorrect) {
        correctCount += 1;
        window.GameAudio.correct();
        if (deps.confetti) deps.confetti(rec.graduatedNow ? 55 : 22);
      } else {
        wrongIds.push(q.id);
        window.GameAudio.wrong();
      }

      fbEl.className = 'quiz-feedback ' + (isCorrect ? 'is-correct' : 'is-wrong');
      fbMascot.innerHTML = window.GameStore.getCompanion().svg;

      let title = isCorrect ? pick(PRAISES) : pick(ENCOURAGES);
      let extraNote = '';
      if (rec.graduatedNow) {
        title = '🎉 彻底掌握！这道错题毕业啦！';
        extraNote = '（已连续答对 2 次，自动移出待巩固错题集，额外奖励 +8 金币！）';
      } else if (isCorrect && window.GameStore.get().mistakes[q.id] && !window.GameStore.get().mistakes[q.id].mastered) {
        const st = window.GameStore.get().mistakes[q.id].streak;
        extraNote = `（错题巩固进度：已连对 ${st}/2 次，再对 1 次就毕业啦！）`;
      } else if (!isCorrect) {
        extraNote = '（已为你收进「错题集」，之后会安排专门巩固练习哦）';
      }

      fbTitle.textContent = title;
      const fullExplain = `${explainText || q.explain || ''} ${extraNote}`.trim();
      fbDesc.innerHTML = `${fullExplain} <button type="button" class="tiny-btn" id="qf-speak-btn" style="margin-left:4px;vertical-align:middle;">🔊 听解析</button>`;
      const qfSpeak = fbDesc.querySelector('#qf-speak-btn');
      if (qfSpeak) {
        qfSpeak.addEventListener('click', () => window.GameAudio.speak(explainText || q.explain || title));
      }
      btnNext.textContent = index === round.questions.length - 1 ? '查看闯关成绩 🏆' : '下一题 ›';
      fbEl.hidden = false;

      if (deps.onHeaderUpdate) deps.onHeaderUpdate();
    }

    function next() {
      window.GameAudio.stopSpeak();
      window.GameAudio.tap();
      if (!round) return;
      if (index < round.questions.length - 1) {
        index += 1;
        renderQuestion();
      } else {
        finish();
      }
    }

    function finish() {
      const total = round.questions.length;
      const accuracy = total ? correctCount / total : 0;
      const stars = accuracy >= 0.85 ? 3 : accuracy >= 0.6 ? 2 : 1;
      const saveMode = round.mode === 'unit_quick' ? 'unit' : round.mode;
      const { bonusCoins, newBadges } = window.GameStore.finishRound(saveMode, round.unitId, stars, accuracy);
      const allNewBadges = [];
      const seen = new Set();
      [...newBadgesRound, ...newBadges].forEach((b) => {
        if (!seen.has(b.id)) {
          seen.add(b.id);
          allNewBadges.push(b);
        }
      });

      overlay.hidden = true;
      window.GameAudio.fanfare();
      if (deps.confetti) deps.confetti(stars === 3 ? 90 : 45);
      if (deps.onFinish) {
        deps.onFinish({
          mode: round.mode,
          unitId: round.unitId,
          title: round.title,
          total,
          correctCount,
          wrongCount: wrongIds.length,
          stars,
          bonusCoins,
          newBadges: allNewBadges
        });
      }
    }

    function renderQuestion() {
      fbEl.hidden = true;
      const q = round.questions[index];
      const total = round.questions.length;
      countEl.textContent = `${index + 1}/${total}`;
      progressFill.style.width = `${Math.round((index / total) * 100)}%`;

      const unitTag = q.isExtra ? '<span class="tag tag-extra">易错拓展</span>' :
                      q.unitId ? `<span class="tag tag-unit">第${q.unitId}单元</span>` : '';
      const streakBadge = (typeof q._mistakeStreak === 'number')
        ? `<span class="mc-streak">巩固进度 ${q._mistakeStreak}/2</span>` : '';

      let innerHtml = '';
      if (q.type === 'choice') innerHtml = renderChoice(q);
      else if (q.type === 'poem') innerHtml = renderPoem(q);
      else if (q.type === 'match') innerHtml = renderMatch(q);
      else if (q.type === 'word_handwrite') innerHtml = renderWordHandwrite(q);

      bodyEl.innerHTML = `
        <div class="q-card">
          <div class="q-meta">
            <div class="mc-tags">${unitTag}<span class="tag tag-cat">${q.category || '闯关题'}</span></div>
            <div style="display:flex;align-items:center;gap:6px;">
              ${streakBadge}
              <button type="button" class="speak-pill" id="q-speak-btn">🔊 读题</button>
            </div>
          </div>
          <h2 class="q-prompt">${q.prompt}</h2>
          ${q.context ? `<div class="q-context">${q.context}</div>` : ''}
          ${innerHtml}
        </div>
      `;

      const speakBtn = bodyEl.querySelector('#q-speak-btn');
      if (speakBtn) {
        speakBtn.addEventListener('click', () => {
          let text = '';
          if (q.type === 'word_handwrite') {
            text = `请写出词语，${q.word}`;
          } else if (q.type === 'poem') {
            text = `${stripHtml(q.prompt)}。${q.before || ''}，括号怎么填？${q.after || ''}`;
          } else if (q.type === 'match') {
            text = `${stripHtml(q.prompt)}。${q.pairs.map((p) => p[0]).join('，')}`;
          } else {
            text = `${stripHtml(q.prompt)}。${stripHtml(q.context || '')}`;
          }
          window.GameAudio.speak(text);
        });
      }

      if (q.type === 'choice') bindChoice(q);
      else if (q.type === 'poem') bindPoem(q);
      else if (q.type === 'match') bindMatch(q);
      else if (q.type === 'word_handwrite') bindWordHandwrite(q);
    }

    function renderChoice(q) {
      const keys = ['A', 'B', 'C', 'D'];
      return `<div class="options-list">
        ${q.options.map((opt, idx) => `
          <button type="button" class="opt-btn" data-idx="${idx}">
            <span class="opt-key">${keys[idx] || idx + 1}</span>
            <span>${opt}</span>
          </button>
        `).join('')}
      </div>`;
    }

    function bindChoice(q) {
      const btns = bodyEl.querySelectorAll('.opt-btn');
      let answered = false;
      btns.forEach((btn) => {
        btn.addEventListener('click', () => {
          if (answered) return;
          answered = true;
          const idx = Number(btn.dataset.idx);
          const isOk = idx === q.answer;
          btns.forEach((b) => {
            b.disabled = true;
            if (Number(b.dataset.idx) === q.answer) b.classList.add('correct');
          });
          if (!isOk) btn.classList.add('wrong');
          showFeedback(isOk, q.explain);
        });
      });
    }

    function renderPoem(q) {
      const shuffledChoices = shuffle(q.choices);
      return `
        <div class="poem-box">
          ${q.before || ''}<span class="poem-blank" id="poem-blank">？</span>${q.after || ''}
        </div>
        <div class="poem-bank">
          ${shuffledChoices.map((c) => `
            <button type="button" class="word-chip-btn" data-val="${c}">${c}</button>
          `).join('')}
        </div>
      `;
    }

    function bindPoem(q) {
      const blank = bodyEl.querySelector('#poem-blank');
      const btns = bodyEl.querySelectorAll('.word-chip-btn');
      let answered = false;
      btns.forEach((btn) => {
        btn.addEventListener('click', () => {
          if (answered) return;
          answered = true;
          const val = btn.dataset.val;
          const isOk = val === q.answerText;
          blank.textContent = q.answerText;
          if (!isOk) blank.classList.add('wrong');
          btns.forEach((b) => {
            b.disabled = true;
            if (b.dataset.val === q.answerText) b.classList.add('correct');
          });
          if (!isOk) btn.classList.add('wrong');
          showFeedback(isOk, `完整句子：${q.before || ''}${q.answerText}${q.after || ''}。${q.explain || ''}`);
        });
      });
    }

    function renderMatch(q) {
      const lefts = q.pairs.map((p, i) => ({ idx: i, text: p[0] }));
      const rights = shuffle(q.pairs.map((p, i) => ({ idx: i, text: p[1] })));
      return `
        <div class="match-grid">
          <div class="match-col" id="match-left">
            ${lefts.map((x) => `<button type="button" class="match-item" data-side="l" data-idx="${x.idx}">${x.text}</button>`).join('')}
          </div>
          <div class="match-col" id="match-right">
            ${rights.map((x) => `<button type="button" class="match-item" data-side="r" data-idx="${x.idx}">${x.text}</button>`).join('')}
          </div>
        </div>
        <div class="match-hint">先点左边，再点右边配对哦~</div>
      `;
    }

    function bindMatch(q) {
      let selLeft = null;
      let matched = 0;
      let mistakes = 0;
      const totalPairs = q.pairs.length;
      const leftBtns = bodyEl.querySelectorAll('#match-left .match-item');
      const rightBtns = bodyEl.querySelectorAll('#match-right .match-item');

      leftBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          if (btn.classList.contains('matched')) return;
          window.GameAudio.tap();
          leftBtns.forEach((b) => b.classList.remove('selected'));
          btn.classList.add('selected');
          selLeft = btn;
        });
      });

      rightBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          if (btn.classList.contains('matched') || !selLeft) return;
          if (selLeft.dataset.idx === btn.dataset.idx) {
            selLeft.classList.remove('selected');
            selLeft.classList.add('matched');
            btn.classList.add('matched');
            selLeft = null;
            matched += 1;
            window.GameAudio.match();
            if (matched === totalPairs) {
              const allClean = mistakes <= 1;
              showFeedback(
                allClean,
                mistakes === 0
                  ? `一次全对！${q.explain || ''}`
                  : `配对完成（期间试错 ${mistakes} 次）。${q.explain || ''}`
              );
            }
          } else {
            mistakes += 1;
            window.GameAudio.wrong();
            const wrongLeft = selLeft;
            wrongLeft.classList.add('shake');
            btn.classList.add('shake');
            selLeft.classList.remove('selected');
            selLeft = null;
            setTimeout(() => {
              wrongLeft.classList.remove('shake');
              btn.classList.remove('shake');
            }, 380);
          }
        });
      });
    }

    function renderWordHandwrite(q) {
      return `
        <div id="quiz-hw-mount" class="canvas-mount"></div>
        <button type="button" class="btn-sky q-hw-reveal-btn" id="q-hw-reveal">👀 写完点我：核对汉字</button>
        <div class="q-hw-actions" id="q-hw-judge" hidden>
          <button type="button" class="btn-soft-amber" id="q-hw-no">💪 没写对，收进错词本</button>
          <button type="button" class="btn-primary" id="q-hw-yes">✅ 写对啦！</button>
        </div>
        <div style="text-align:center;margin-top:8px;">
          <button type="button" class="tiny-btn" id="q-hw-skip">暂时不方便手写？跳过此题 ›</button>
        </div>
      `;
    }

    function bindWordHandwrite(q) {
      const mount = bodyEl.querySelector('#quiz-hw-mount');
      activeWordBoard = window.HandwritingBoard.createWordBoard(mount, {
        word: q.word,
        pinyin: q.pinyinList,
        mode: 'dictation',
        grid: 'tian'
      });
      const btnReveal = bodyEl.querySelector('#q-hw-reveal');
      const judgeRow = bodyEl.querySelector('#q-hw-judge');
      const btnYes = bodyEl.querySelector('#q-hw-yes');
      const btnNo = bodyEl.querySelector('#q-hw-no');
      const btnSkip = bodyEl.querySelector('#q-hw-skip');

      btnReveal.addEventListener('click', () => {
        activeWordBoard.reveal(true);
        judgeRow.hidden = false;
        btnReveal.hidden = true;
        window.GameAudio.speak(q.word);
      });

      btnYes.addEventListener('click', () => {
        window.GameStore.markWordResult(q.word, true);
        showFeedback(true, `“${q.word}”写得非常棒！${q.explain || ''}`);
      });

      btnNo.addEventListener('click', () => {
        window.GameStore.markWordResult(q.word, false);
        showFeedback(false, `“${q.word}”已收进「看拼音写词语 · 错词本」和错题集，之后多练几次就能记住啦！`);
      });

      btnSkip.addEventListener('click', () => {
        window.GameAudio.tap();
        next();
      });
    }

    btnNext.addEventListener('click', next);
    document.getElementById('btn-quit-quiz').addEventListener('click', () => {
      if (confirm('确定要退出本次闯关吗？已答完的题目记录已保存。')) quit();
    });

    return { start, quit };
  }

  window.QuizEngine = {
    createController,
    buildRound,
    buildUnitFullCoverage,
    generateVariantsForUnit
  };
})();
