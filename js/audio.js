// 轻快音效（Web Audio API）+ 真人感自然中文朗读引擎
// 策略：优先播放自然真人感在线中文人声（有道 -> 百度双源容错，自动分句无缝衔接），
// 离线或超时则秒切“优选系统自然人声”（严格过滤机械电子音，修复 Chrome/Safari 静音与截断 Bug）
(function () {
  let audioCtx = null;
  let muted = false;
  let voiceMode = 'natural'; // 'natural' (在线真人感优先 + 离线自动兜底) | 'system' (纯本机优选人声)
  let preferredSystemVoiceName = '';

  let playToken = 0;
  let activeUtterance = null;
  let speakTimer = null;
  let chunkTimeout = null;
  let sharedAudio = null;

  // 严格过滤 macOS / 浏览器的机械电子音与搞怪音
  const ROBOTIC_VOICE_RE = /\b(Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley|Bells|Boing|Bubbles|Cellos|Trinoids|Whisper|Zarvox|Albert|Fred|Junior|Kathy|Princess|Ralph|Superstar|Wobble|Bad News|Good News|Bahh|Jester|Organ)\b/i;

  function ensureCtx() {
    if (muted) return null;
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = 'sine', startOffset = 0, gainPeak = 0.14) {
    const ctx = ensureCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + startOffset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch (_) {}
  }

  // 把题目/卡片文本整理成接近真人老师口吻的自然朗读句子
  function normalizeSpeechText(raw) {
    if (!raw) return '';
    let s = String(raw)
      .replace(/<[^>]+>/g, '')
      .replace(/【[^】]*】/g, '')
      .replace(/（\s*）/g, '，什么，')
      .replace(/\(\s*\)/g, '，什么，')
      .replace(/——/g, '，')
      .replace(/\s+vs\s+/gi, '，对比，')
      .replace(/[·•]/g, '，')
      .replace(/\//g, '，或者，')
      .replace(/…+/g, '。')
      .replace(/[“”"「」『』《》\[\]]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    // 清理多余连续标点
    s = s.replace(/[，,]{2,}/g, '，').replace(/^[,，。]+/, '').trim();
    return s;
  }

  // 将长段拆分成自然短句（兼容全部旧版 iOS Safari，不使用正则后行断言）
  function splitIntoChunks(text, maxLen = 42) {
    const clean = normalizeSpeechText(text);
    if (!clean) return [];
    if (clean.length <= maxLen) return [clean];
    const parts = clean.replace(/([。！？；!?;])/g, '$1\n').split('\n');
    const chunks = [];
    let buf = '';
    for (const part of parts) {
      const p = part.trim();
      if (!p) continue;
      if ((buf + p).length <= maxLen) {
        buf += p;
      } else {
        if (buf) chunks.push(buf);
        if (p.length <= maxLen) {
          buf = p;
        } else {
          const subParts = p.replace(/([，,、])/g, '$1\n').split('\n');
          let subBuf = '';
          for (const sp of subParts) {
            if ((subBuf + sp).length <= maxLen) {
              subBuf += sp;
            } else {
              if (subBuf) chunks.push(subBuf);
              subBuf = sp;
            }
          }
          buf = subBuf;
        }
      }
    }
    if (buf) chunks.push(buf);
    return chunks.filter(Boolean);
  }

  function getCleanChineseVoices() {
    if (!('speechSynthesis' in window)) return [];
    const all = window.speechSynthesis.getVoices() || [];
    const zh = all.filter((v) => /^zh|cmn/i.test(v.lang) && !ROBOTIC_VOICE_RE.test(v.name));
    return zh.sort((a, b) => scoreVoice(b) - scoreVoice(a));
  }

  function scoreVoice(v) {
    const name = v.name || '';
    const lang = (v.lang || '').toLowerCase();
    let score = 0;
    if (lang === 'zh-cn' || lang === 'zh_cn') score += 40;
    else if (lang.startsWith('zh')) score += 15;

    // 微软神经网络真人声（Edge / Windows）最自然
    if (/xiaoxiao|xiaoyi|yunxi|yunjian|xiaochen|xiaohan|natural|neural/i.test(name)) score += 120;
    // Apple Siri / 增强版 / 高品质中文女声
    if (/siri|premium|enhanced|yue|yu-shu|lili/i.test(name)) score += 95;
    // Apple 本机中文人声（婷婷 / 美嘉 / 善怡），稳定离线不卡顿
    if (/ting-?ting/i.test(name)) score += 70;
    if (/mei-?jia|sin-?ji/i.test(name)) score += 55;
    if (v.localService) score += 20;
    // Google 云端普通话在部分网络环境容易无声卡死，优先级略低于本机稳定人声
    if (/google/i.test(name)) score += 30;
    return score;
  }

  function pickBestSystemVoice() {
    const list = getCleanChineseVoices();
    if (!list.length) return null;
    if (preferredSystemVoiceName) {
      const exact = list.find((v) => v.name === preferredSystemVoiceName);
      if (exact) return exact;
    }
    return list[0];
  }

  function getSharedAudio() {
    if (!sharedAudio) {
      sharedAudio = new window.Audio();
      sharedAudio.preload = 'auto';
      try { sharedAudio.referrerPolicy = 'no-referrer'; } catch (_) {}
    }
    return sharedAudio;
  }

  function stopOnlineAudio() {
    clearTimeout(chunkTimeout);
    if (sharedAudio) {
      try {
        sharedAudio.onended = null;
        sharedAudio.onerror = null;
        sharedAudio.onplaying = null;
        sharedAudio.pause();
      } catch (_) {}
    }
  }

  function stopSystemSpeech() {
    clearTimeout(speakTimer);
    activeUtterance = null;
    try {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    } catch (_) {}
  }

  function stopAllSpeech() {
    playToken += 1;
    stopOnlineAudio();
    stopSystemSpeech();
  }

  // 系统优选自然人声队列播放（修复 cancel+speak 吞音、GC 丢音、paused 卡死、长句截断）
  function speakWithSystemChunks(chunks, token, rate) {
    if (token !== playToken || !chunks.length) return false;
    if (!('speechSynthesis' in window)) return false;

    const playAt = (idx) => {
      if (token !== playToken || idx >= chunks.length) {
        activeUtterance = null;
        return;
      }
      try {
        if (window.speechSynthesis.paused) window.speechSynthesis.resume();
        const utter = new SpeechSynthesisUtterance(chunks[idx]);
        utter.lang = 'zh-CN';
        // 接近真人老师说话的自然语速与原声语调（避免人工拉高 pitch 导致尖锐 AI 感）
        utter.rate = rate || 0.96;
        utter.pitch = 1.0;
        utter.volume = 1.0;
        const voice = pickBestSystemVoice();
        if (voice) utter.voice = voice;

        activeUtterance = utter;
        utter.onend = () => {
          if (token !== playToken) return;
          speakTimer = setTimeout(() => playAt(idx + 1), 90);
        };
        utter.onerror = () => {
          if (token !== playToken) return;
          activeUtterance = null;
        };
        window.speechSynthesis.speak(utter);
      } catch (_) {
        activeUtterance = null;
      }
    };

    try {
      const wasBusy = window.speechSynthesis.speaking || window.speechSynthesis.pending;
      window.speechSynthesis.cancel();
      if (wasBusy) {
        speakTimer = setTimeout(() => playAt(0), 60);
      } else {
        playAt(0);
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  // 在线自然真人感人声播放（有道 -> 百度双源 -> 本机人声自动兜底）
  function speakWithOnlineChunks(chunks, token, rate) {
    if (token !== playToken || !chunks.length) return;

    const providers = [
      (t) => `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(t)}&le=zh`,
      (t) => `https://fanyi.baidu.com/gettts?lan=zh&text=${encodeURIComponent(t)}&spd=4&source=web`
    ];

    const audio = getSharedAudio();

    const playChunk = (chunkIdx, providerIdx) => {
      if (token !== playToken || chunkIdx >= chunks.length) return;
      if (providerIdx >= providers.length) {
        // 全部在线源不可用（离线或网络受限），无缝切到系统优选自然人声
        speakWithSystemChunks(chunks.slice(chunkIdx), token, rate);
        return;
      }

      const text = chunks[chunkIdx];
      let started = false;
      clearTimeout(chunkTimeout);

      const fallbackNext = () => {
        if (token !== playToken || started) return;
        clearTimeout(chunkTimeout);
        audio.onended = null;
        audio.onerror = null;
        audio.onplaying = null;
        playChunk(chunkIdx, providerIdx + 1);
      };

      audio.onplaying = () => {
        started = true;
        clearTimeout(chunkTimeout);
      };

      audio.onended = () => {
        if (token !== playToken) return;
        clearTimeout(chunkTimeout);
        // 句间自然小停顿 110ms，更接近真人说话节奏
        chunkTimeout = setTimeout(() => playChunk(chunkIdx + 1, providerIdx), 110);
      };

      audio.onerror = fallbackNext;

      // 1.8 秒未开始播放则快速切换下一源或离线人声，绝不卡死静音
      chunkTimeout = setTimeout(fallbackNext, 1800);

      try {
        audio.src = providers[providerIdx](text);
        audio.playbackRate = rate ? Math.max(0.85, Math.min(1.15, rate)) : 0.98;
        const p = audio.play();
        if (p && typeof p.catch === 'function') {
          p.catch(fallbackNext);
        }
      } catch (_) {
        fallbackNext();
      }
    };

    playChunk(0, 0);
  }

  // 预加载语音列表（Chrome / Android 异步加载）
  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.getVoices();
      };
    } catch (_) {}
  }

  const Sound = {
    setMuted(val) {
      muted = !!val;
      if (muted) stopAllSpeech();
    },
    isMuted() {
      return muted;
    },
    setVoiceMode(mode) {
      voiceMode = mode === 'system' ? 'system' : 'natural';
    },
    getVoiceMode() {
      return voiceMode;
    },
    setSystemVoice(name) {
      preferredSystemVoiceName = name || '';
    },
    getAvailableSystemVoices() {
      return getCleanChineseVoices();
    },
    getActiveVoiceLabel() {
      if (voiceMode === 'natural') return '自然真人感语音（在线优先，离线自动切换）';
      const v = pickBestSystemVoice();
      return v ? `本机优选：${v.name}` : '本机默认中文语音';
    },
    tap() {
      playTone(520, 0.06, 'triangle', 0, 0.07);
    },
    correct() {
      playTone(523.25, 0.14, 'triangle', 0, 0.15);
      playTone(659.25, 0.14, 'triangle', 0.08, 0.15);
      playTone(783.99, 0.24, 'sine', 0.16, 0.16);
    },
    wrong() {
      playTone(330, 0.16, 'sine', 0, 0.10);
      playTone(277.18, 0.22, 'sine', 0.12, 0.09);
    },
    coin() {
      playTone(987.77, 0.09, 'sine', 0, 0.11);
      playTone(1318.51, 0.2, 'sine', 0.07, 0.12);
    },
    match() {
      playTone(587.33, 0.1, 'triangle', 0, 0.12);
      playTone(880, 0.16, 'triangle', 0.07, 0.12);
    },
    fanfare() {
      playTone(523.25, 0.16, 'triangle', 0, 0.15);
      playTone(659.25, 0.16, 'triangle', 0.12, 0.15);
      playTone(783.99, 0.18, 'triangle', 0.24, 0.15);
      playTone(1046.5, 0.42, 'triangle', 0.36, 0.17);
    },
    stopSpeak: stopAllSpeech,
    speak(text, rate = 0.96) {
      if (muted) {
        if (window.GameToast) window.GameToast('🔇 当前已静音，点右上角喇叭即可开启声音哦！');
        return false;
      }
      const chunks = splitIntoChunks(text);
      if (!chunks.length) return false;

      stopAllSpeech();
      const myToken = playToken;

      // 在线自然人声模式（若检测明确离线，直接走本机人声零等待）
      if (voiceMode === 'natural' && navigator.onLine !== false) {
        speakWithOnlineChunks(chunks, myToken, rate);
        return true;
      }
      return speakWithSystemChunks(chunks, myToken, rate);
    }
  };

  window.GameAudio = Sound;
})();
