// 本地持久化存档、奖励体系（小伙伴/称号/勋章）、错题闭环（连续答对 2 次移出）
(function () {
  const STORAGE_KEY = 'g4_chinese_forest_adventure_v1';

  const COMPANIONS = [
    {
      id: 'deer',
      name: '小鹿乐乐',
      cost: 0,
      desc: '温柔又聪明的小梅花鹿，陪你快乐学语文！',
      svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
        <path d="M24 22 L17 10 M21 15 L14 14 M56 22 L63 10 M59 15 L66 14" stroke="#8d5524" stroke-width="4" stroke-linecap="round"/>
        <ellipse cx="19" cy="29" rx="9" ry="6" transform="rotate(-24 19 29)" fill="#e8a96f"/>
        <ellipse cx="61" cy="29" rx="9" ry="6" transform="rotate(24 61 29)" fill="#e8a96f"/>
        <circle cx="40" cy="45" r="24" fill="#f3bd86"/>
        <ellipse cx="40" cy="54" rx="14" ry="10" fill="#fff3e2"/>
        <circle cx="31" cy="43" r="3.6" fill="#2d2016"/><circle cx="32.2" cy="41.8" r="1.2" fill="#fff"/>
        <circle cx="49" cy="43" r="3.6" fill="#2d2016"/><circle cx="50.2" cy="41.8" r="1.2" fill="#fff"/>
        <ellipse cx="40" cy="50" rx="4.2" ry="3" fill="#5b341e"/>
        <path d="M36 56 Q40 60 44 56" stroke="#5b341e" stroke-width="2.2" fill="none" stroke-linecap="round"/>
        <circle cx="24" cy="51" r="4" fill="#ff9e8a" opacity="0.55"/>
        <circle cx="56" cy="51" r="4" fill="#ff9e8a" opacity="0.55"/>
        <circle cx="33" cy="29" r="2.2" fill="#fff" opacity="0.75"/>
        <circle cx="45" cy="27" r="1.8" fill="#fff" opacity="0.75"/>
      </svg>`
    },
    {
      id: 'fox',
      name: '小狐狸橙橙',
      cost: 80,
      desc: '机灵爱思考的小狐狸，专破易错小陷阱！',
      svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
        <polygon points="16,38 22,11 37,26" fill="#ff7b3b"/>
        <polygon points="64,38 58,11 43,26" fill="#ff7b3b"/>
        <polygon points="21,31 24,18 32,26" fill="#ffe1c9"/>
        <polygon points="59,31 56,18 48,26" fill="#ffe1c9"/>
        <ellipse cx="40" cy="47" rx="25" ry="22" fill="#ff8447"/>
        <path d="M16 48 Q26 67 40 67 Q54 67 64 48 Q51 45 40 55 Q29 45 16 48 Z" fill="#fff7ef"/>
        <circle cx="30" cy="43" r="3.6" fill="#2b1e16"/><circle cx="31.2" cy="41.8" r="1.2" fill="#fff"/>
        <circle cx="50" cy="43" r="3.6" fill="#2b1e16"/><circle cx="51.2" cy="41.8" r="1.2" fill="#fff"/>
        <ellipse cx="40" cy="52" rx="4" ry="2.8" fill="#2b1e16"/>
        <path d="M35 58 Q40 62 45 58" stroke="#5b341e" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      </svg>`
    },
    {
      id: 'owl',
      name: '猫头鹰博士',
      cost: 180,
      desc: '戴眼镜的森林学霸，古诗名言样样精通！',
      svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
        <polygon points="18,28 22,12 34,22" fill="#7c5c43"/>
        <polygon points="62,28 58,12 46,22" fill="#7c5c43"/>
        <ellipse cx="40" cy="47" rx="25" ry="24" fill="#8f6b4e"/>
        <ellipse cx="40" cy="55" rx="18" ry="15" fill="#f3e5cf"/>
        <circle cx="30" cy="41" r="10" fill="#fff" stroke="#f5b800" stroke-width="2.5"/>
        <circle cx="50" cy="41" r="10" fill="#fff" stroke="#f5b800" stroke-width="2.5"/>
        <line x1="40" y1="41" x2="40" y2="41" stroke="#f5b800" stroke-width="3"/>
        <circle cx="30" cy="41" r="4" fill="#222"/><circle cx="31.5" cy="39.5" r="1.4" fill="#fff"/>
        <circle cx="50" cy="41" r="4" fill="#222"/><circle cx="51.5" cy="39.5" r="1.4" fill="#fff"/>
        <polygon points="36,48 44,48 40,56" fill="#ff9f1c"/>
        <rect x="26" y="13" width="28" height="6" rx="2" fill="#2f3e46"/>
        <polygon points="20,14 40,6 60,14 40,21" fill="#3b4f5a"/>
      </svg>`
    },
    {
      id: 'panda',
      name: '小熊猫团团',
      cost: 300,
      desc: '圆滚滚的国宝小侠客，陪你拿下四上大状元！',
      svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
        <circle cx="20" cy="24" r="10" fill="#2d3436"/>
        <circle cx="60" cy="24" r="10" fill="#2d3436"/>
        <circle cx="40" cy="45" r="25" fill="#ffffff" stroke="#dce4dd" stroke-width="2"/>
        <ellipse cx="29" cy="43" rx="8" ry="6.5" transform="rotate(-18 29 43)" fill="#2d3436"/>
        <ellipse cx="51" cy="43" rx="8" ry="6.5" transform="rotate(18 51 43)" fill="#2d3436"/>
        <circle cx="30" cy="42" r="2.8" fill="#fff"/><circle cx="30" cy="42" r="1.5" fill="#111"/>
        <circle cx="50" cy="42" r="2.8" fill="#fff"/><circle cx="50" cy="42" r="1.5" fill="#111"/>
        <ellipse cx="40" cy="51" rx="4" ry="2.8" fill="#2d3436"/>
        <path d="M35 57 Q40 61 45 57" stroke="#2d3436" stroke-width="2.2" fill="none" stroke-linecap="round"/>
        <circle cx="22" cy="53" r="4.5" fill="#ff9e9e" opacity="0.6"/>
        <circle cx="58" cy="53" r="4.5" fill="#ff9e9e" opacity="0.6"/>
      </svg>`
    }
  ];

  const TITLES = [
    { minStars: 0, name: '语文小萌新' },
    { minStars: 3, name: '森林小书童' },
    { minStars: 8, name: '识字小能手' },
    { minStars: 14, name: '诗词小达人' },
    { minStars: 20, name: '闯关小勇士' },
    { minStars: 24, name: '四上大状元' }
  ];

  const BADGES = [
    { id: 'first_clear', icon: '🌱', name: '初出茅庐', desc: '完成任意 1 个单元闯关' },
    { id: 'three_star', icon: '🌟', name: '三星闪耀', desc: '任意单元拿到 3 颗星' },
    { id: 'streak_5', icon: '🔥', name: '五连火花', desc: '累计最高连对 5 题' },
    { id: 'streak_12', icon: '⚡', name: '超神连胜', desc: '累计最高连对 12 题' },
    { id: 'writer_5', icon: '✍️', name: '妙笔生花', desc: '看拼音写词语掌握 10 个词' },
    { id: 'writer_20', icon: '🖌️', name: '词语小达人', desc: '看拼音写词语掌握 40 个词' },
    { id: 'mistake_killer', icon: '🛡️', name: '错题克星', desc: '通过巩固让 3 道错题毕业' },
    { id: 'checkin_3', icon: '📅', name: '坚持打卡', desc: '累计打卡 3 天' },
    { id: 'comp_pass', icon: '🏰', name: '综合小赢家', desc: '完成一次综合总挑战' },
    { id: 'extra_try', icon: '💡', name: '火眼金睛', desc: '完成一次易错拓展测验' },
    { id: 'rich_kid', icon: '💰', name: '森林小富翁', desc: '累计拥有 150 枚金币' },
    { id: 'all_units', icon: '👑', name: '满贯大英雄', desc: '8 个单元全部通关' }
  ];

  function todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function defaultState() {
    return {
      coins: 20,
      totalCoinsEarned: 20,
      muted: false,
      voiceMode: 'natural',
      totalAnswered: 0,
      totalCorrect: 0,
      currentStreak: 0,
      maxStreak: 0,
      todayDate: todayStr(),
      todayAnswered: 0,
      todayChars: 0,
      lastCheckinDate: '',
      checkinDays: 0,
      unitStars: {},       // { 1: 3, 2: 2, ... }
      unitStats: {},       // { 1: { answered: 0, correct: 0 }, ... }
      compBestStars: 0,
      compPlays: 0,
      extraPlays: 0,
      unlockedCompanions: ['deer'],
      equippedCompanion: 'deer',
      unlockedBadges: [],
      mistakes: {},        // { [qId]: { id, unitId, isExtra, category, question, streak, wrongCount, mastered, lastAt } }
      graduatedCount: 0,
      charRecords: {},     // 兼容保留
      wordRecords: {}      // { [word]: { status: 'hard'|'mastered', streak: 0 } }
    };
  }

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      const merged = Object.assign(defaultState(), parsed);
      if (merged.todayDate !== todayStr()) {
        merged.todayDate = todayStr();
        merged.todayAnswered = 0;
        merged.todayChars = 0;
      }
      return merged;
    } catch (_) {
      return defaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function ensureToday() {
    const t = todayStr();
    if (state.todayDate !== t) {
      state.todayDate = t;
      state.todayAnswered = 0;
      state.todayChars = 0;
    }
  }

  const Store = {
    COMPANIONS,
    TITLES,
    BADGES,
    get() {
      ensureToday();
      return state;
    },
    save: saveState,
    reset() {
      state = defaultState();
      saveState();
      return state;
    },
    getTotalStars() {
      let total = 0;
      for (let i = 1; i <= 8; i++) total += Number(state.unitStars[i] || 0);
      return total;
    },
    getTitleInfo() {
      const stars = this.getTotalStars();
      let current = TITLES[0];
      let next = null;
      for (let i = 0; i < TITLES.length; i++) {
        if (stars >= TITLES[i].minStars) {
          current = TITLES[i];
          next = TITLES[i + 1] || null;
        }
      }
      return { stars, current, next };
    },
    getCompanion(id) {
      return COMPANIONS.find((c) => c.id === (id || state.equippedCompanion)) || COMPANIONS[0];
    },
    addCoins(n) {
      if (n <= 0) return;
      state.coins += n;
      state.totalCoinsEarned = Math.max(state.totalCoinsEarned || 0, state.coins);
      saveState();
    },
    dailyCheckin() {
      ensureToday();
      const t = todayStr();
      if (state.lastCheckinDate === t) return { already: true, reward: 0 };
      state.lastCheckinDate = t;
      state.checkinDays = (state.checkinDays || 0) + 1;
      const reward = 15 + Math.min(state.checkinDays, 5) * 3;
      this.addCoins(reward);
      const newBadges = this.checkBadges();
      saveState();
      return { already: false, reward, days: state.checkinDays, newBadges };
    },
    buyOrEquipCompanion(id) {
      const comp = COMPANIONS.find((c) => c.id === id);
      if (!comp) return { ok: false, msg: '未找到该小伙伴' };
      if (state.unlockedCompanions.includes(id)) {
        state.equippedCompanion = id;
        saveState();
        return { ok: true, equipped: true, msg: `已切换小伙伴：${comp.name}` };
      }
      if (state.coins < comp.cost) {
        return { ok: false, msg: `金币还差 ${comp.cost - state.coins} 枚，再去闯关赚金币吧！` };
      }
      state.coins -= comp.cost;
      state.unlockedCompanions.push(id);
      state.equippedCompanion = id;
      saveState();
      return { ok: true, bought: true, msg: `成功解锁并换上 ${comp.name}！` };
    },
    recordAnswer(q, isCorrect, inMistakeTraining) {
      ensureToday();
      state.totalAnswered += 1;
      state.todayAnswered += 1;

      if (q.unitId && q.unitId >= 1 && q.unitId <= 8) {
        if (!state.unitStats[q.unitId]) state.unitStats[q.unitId] = { answered: 0, correct: 0 };
        state.unitStats[q.unitId].answered += 1;
        if (isCorrect) state.unitStats[q.unitId].correct += 1;
      }

      let graduatedNow = false;
      const existing = state.mistakes[q.id];

      if (isCorrect) {
        state.totalCorrect += 1;
        state.currentStreak += 1;
        if (state.currentStreak > state.maxStreak) state.maxStreak = state.currentStreak;
        this.addCoins(inMistakeTraining ? 5 : 3);

        // 错题集规则 3A：同一错题需连续答对 2 次才正式移出（标记已掌握）
        if (existing && !existing.mastered) {
          existing.streak = (existing.streak || 0) + 1;
          existing.lastAt = Date.now();
          if (existing.streak >= 2) {
            existing.mastered = true;
            state.graduatedCount = (state.graduatedCount || 0) + 1;
            graduatedNow = true;
            this.addCoins(8);
          }
        }
      } else {
        state.currentStreak = 0;
        // 收入或重置错题本
        if (existing) {
          existing.wrongCount = (existing.wrongCount || 0) + 1;
          existing.streak = 0;
          existing.mastered = false;
          existing.lastAt = Date.now();
        } else {
          state.mistakes[q.id] = {
            id: q.id,
            unitId: q.unitId || 0,
            isExtra: !!q.isExtra,
            category: q.category || '知识运用',
            question: q,
            streak: 0,
            wrongCount: 1,
            mastered: false,
            lastAt: Date.now()
          };
        }
      }
      saveState();
      return { graduatedNow, newBadges: this.checkBadges() };
    },
    markCharResult(ch, isMastered) {
      ensureToday();
      state.todayChars += 1;
      const rec = state.charRecords[ch] || { status: 'none', streak: 0 };
      let graduatedFromHard = false;
      if (isMastered) {
        if (rec.status === 'hard') {
          rec.streak = (rec.streak || 0) + 1;
          if (rec.streak >= 2) {
            rec.status = 'mastered';
            graduatedFromHard = true;
            this.addCoins(6);
          } else {
            this.addCoins(3);
          }
        } else {
          const firstTime = rec.status !== 'mastered';
          rec.status = 'mastered';
          rec.streak = 2;
          if (firstTime) this.addCoins(4);
          else this.addCoins(1);
        }
      } else {
        rec.status = 'hard';
        rec.streak = 0;
      }
      state.charRecords[ch] = rec;
      const newBadges = this.checkBadges();
      saveState();
      return { rec, graduatedFromHard, newBadges };
    },
    getCharStatus(ch) {
      return (state.charRecords[ch] && state.charRecords[ch].status) || 'none';
    },
    getCharStreak(ch) {
      return (state.charRecords[ch] && state.charRecords[ch].streak) || 0;
    },
    getActiveMistakes(unitFilter) {
      return Object.values(state.mistakes)
        .filter((m) => !m.mastered && (!unitFilter || unitFilter === 'all' || (unitFilter === 'extra' ? m.isExtra : String(m.unitId) === String(unitFilter))))
        .sort((a, b) => b.lastAt - a.lastAt);
    },
    getMasteredMistakes(unitFilter) {
      return Object.values(state.mistakes)
        .filter((m) => m.mastered && (!unitFilter || unitFilter === 'all' || (unitFilter === 'extra' ? m.isExtra : String(m.unitId) === String(unitFilter))))
        .sort((a, b) => b.lastAt - a.lastAt);
    },
    markWordResult(word, isMastered) {
      ensureToday();
      state.todayChars += 1;
      if (!state.wordRecords) state.wordRecords = {};
      const rec = state.wordRecords[word] || { status: 'none', streak: 0 };
      let graduatedFromHard = false;
      if (isMastered) {
        if (rec.status === 'hard') {
          rec.streak = (rec.streak || 0) + 1;
          if (rec.streak >= 2) {
            rec.status = 'mastered';
            graduatedFromHard = true;
            this.addCoins(6);
          } else {
            this.addCoins(3);
          }
        } else {
          const firstTime = rec.status !== 'mastered';
          rec.status = 'mastered';
          rec.streak = 2;
          if (firstTime) this.addCoins(4);
          else this.addCoins(1);
        }
      } else {
        rec.status = 'hard';
        rec.streak = 0;
      }
      state.wordRecords[word] = rec;
      const newBadges = this.checkBadges();
      saveState();
      return { rec, graduatedFromHard, newBadges };
    },
    getWordStatus(w) {
      return (state.wordRecords && state.wordRecords[w] && state.wordRecords[w].status) || 'none';
    },
    getWordStreak(w) {
      return (state.wordRecords && state.wordRecords[w] && state.wordRecords[w].streak) || 0;
    },
    getHardWords() {
      const wr = state.wordRecords || {};
      return Object.keys(wr).filter((w) => wr[w].status === 'hard');
    },
    getMasteredWordsCount() {
      const wr = state.wordRecords || {};
      return Object.keys(wr).filter((w) => wr[w].status === 'mastered').length;
    },
    finishRound(mode, unitId, stars, accuracy) {
      let bonusCoins = 0;
      if (mode === 'unit' && unitId >= 1 && unitId <= 8) {
        const prev = Number(state.unitStars[unitId] || 0);
        if (stars > prev) {
          state.unitStars[unitId] = stars;
          bonusCoins += (stars - prev) * 10;
        } else {
          bonusCoins += 6;
        }
      } else if (mode === 'comprehensive') {
        state.compPlays = (state.compPlays || 0) + 1;
        if (stars > (state.compBestStars || 0)) state.compBestStars = stars;
        bonusCoins += stars * 12;
      } else if (mode === 'extra') {
        state.extraPlays = (state.extraPlays || 0) + 1;
        bonusCoins += stars * 6;
      } else if (mode === 'mistakes' || mode === 'weak') {
        bonusCoins += Math.round(accuracy * 15) + 5;
      }
      this.addCoins(bonusCoins);
      const newBadges = this.checkBadges();
      saveState();
      return { bonusCoins, newBadges };
    },
    checkBadges() {
      const unlocked = new Set(state.unlockedBadges || []);
      const newly = [];
      const add = (id) => {
        if (!unlocked.has(id)) {
          unlocked.add(id);
          const b = BADGES.find((x) => x.id === id);
          if (b) newly.push(b);
        }
      };

      const clearedUnits = Object.keys(state.unitStars).filter((k) => Number(state.unitStars[k]) > 0).length;
      const hasThreeStar = Object.values(state.unitStars).some((s) => Number(s) >= 3);
      const masteredWords = this.getMasteredWordsCount();

      if (clearedUnits >= 1) add('first_clear');
      if (hasThreeStar) add('three_star');
      if (state.maxStreak >= 5) add('streak_5');
      if (state.maxStreak >= 12) add('streak_12');
      if (masteredWords >= 10) add('writer_5');
      if (masteredWords >= 40) add('writer_20');
      if ((state.graduatedCount || 0) >= 3) add('mistake_killer');
      if ((state.checkinDays || 0) >= 3) add('checkin_3');
      if ((state.compPlays || 0) >= 1) add('comp_pass');
      if ((state.extraPlays || 0) >= 1) add('extra_try');
      if ((state.totalCoinsEarned || state.coins) >= 150) add('rich_kid');
      if (clearedUnits >= 8) add('all_units');

      state.unlockedBadges = Array.from(unlocked);
      return newly;
    },
    buildMistakeExportText() {
      const active = this.getActiveMistakes('all');
      const hardWords = this.getHardWords();
      const lines = [
        `【四上语文闯关游戏 · 错题与错词巩固清单】`,
        `导出时间：${new Date().toLocaleString('zh-CN')}`,
        `累计答题：${state.totalAnswered} 题 | 正确率：${state.totalAnswered ? Math.round((state.totalCorrect / state.totalAnswered) * 100) : 0}%`,
        `已获星星：${this.getTotalStars()} / 24 | 看拼音写词语已掌握：${this.getMasteredWordsCount()} 词`,
        ''
      ];
      if (hardWords.length) {
        lines.push(`▶ 待巩固错词（${hardWords.length} 个）：${hardWords.join('、')}`);
        lines.push('');
      }
      if (!active.length) {
        lines.push('▶ 待巩固错题：暂无！太棒啦！');
      } else {
        lines.push(`▶ 待巩固错题（${active.length} 题，连对2次移出）：`);
        active.forEach((m, idx) => {
          const uLabel = m.isExtra ? '易错拓展' : `第${m.unitId}单元`;
          const q = m.question;
          lines.push(`${idx + 1}. [${uLabel}·${m.category}] ${q.prompt || q.title || ''}`);
          if (q.context) lines.push(`   题目内容：${q.context.replace(/<[^>]+>/g, '')}`);
          if (q.answerText) lines.push(`   参考答案：${q.answerText}`);
          else if (q.options && typeof q.answer === 'number') lines.push(`   参考答案：${q.options[q.answer]}`);
          if (q.explain) lines.push(`   解析：${q.explain}`);
          lines.push(`   已连对：${m.streak}/2 | 累计答错：${m.wrongCount} 次`);
        });
      }
      return lines.join('\n');
    }
  };

  window.GameStore = Store;
})();
