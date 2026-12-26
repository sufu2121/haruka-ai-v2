(() => {
  const DATA_BY_LANG = {
    ...(window.KOTOBA_DATA || {}),
    ...(window.HARUKA_V2_EXTRA_PERSONAS || {})
  };
  const VOCAB_BY_LANG = window.HARUKA_V2_VOCAB || {};
  const CURRICULUM_30 = window.HARUKA_V2_CURRICULUM || [];
  const QUIZ_BY_LANG = window.HARUKA_V2_QUIZ || {};
  const LS_CURRICULUM_KEY = 'haruka_v2_curriculum_done_v1';
  const LS_ROUTINE_KEY = 'haruka_v2_routine_v1';
  const wordLookupCache = new Map();
  let activeWordLookup = null;
  let waveAudioCtx = null;
  let waveRafId = 0;
  const I18N_DICT = window.HARUKA_I18N || {};

  function detectBrowserUiLang() {
    const raw = String((navigator.languages && navigator.languages[0]) || navigator.language || 'ko').toLowerCase();
    if (raw.startsWith('ja')) return 'ja';
    if (raw.startsWith('zh')) return 'zh';
    if (raw.startsWith('es')) return 'es';
    if (raw.startsWith('en')) return 'en';
    return 'ko';
  }

  function getEffectiveUiLang() {
    const pref = state && state.uiLang ? state.uiLang : 'auto';
    if (['ko', 'ja', 'en', 'zh', 'es'].includes(pref)) return pref;
    return detectBrowserUiLang();
  }

  function t(key) {
    const lang = getEffectiveUiLang();
    const pack = I18N_DICT[lang] || I18N_DICT.ko || {};
    const fallback = I18N_DICT.ko || {};
    return pack[key] !== undefined ? pack[key] : (fallback[key] !== undefined ? fallback[key] : key);
  }
  const LS_V2_MEMORY_KEY = 'haruka_v2_memory_v1';
  const LS_V2_SCORES_KEY = 'haruka_v2_scores_v1';
  const ONBOARDING_TOPICS = [
    '애니·영화', '카페·맛집', '여행·TMI',
    '면접·비즈니스', '음악·일상', 'IT·테크',
    'OPIc·시험', '현지 슬랭', '단어 미션'
  ];
  const VALID_MODELS = [
    'gemini-3.5-flash-lite',
    'gemini-3.6-flash',
    'gemini-3.5-flash',
    'gemini-3.1-flash-lite'
  ];

  const LS_STATE_KEY = 'kotoba_state_v2';
  const LS_CONFIG_KEY = 'kotoba_config_v2';
  const LS_ANON_KEY = 'haruka_anon_id';
  const LS_SEEN_TOPICS_KEY = 'haruka_seen_topics_v1';
  const LS_SEEN_OPIC_KEY = 'haruka_seen_opic_v1';
  const LS_SEEN_CRISIS_KEY = 'haruka_seen_crisis_v1';
  const LS_SEEN_TMI_KEY = 'haruka_seen_tmi_v1';
  const LS_SAVED_PHRASES_KEY = 'haruka_saved_phrases_v1';
  const LS_STREAK_KEY = 'haruka_streak_v1';
  const LS_USAGE_KEY = 'haruka_usage_v1';
  const DAILY_API_QUOTA_REQ = 1000;
  const MONTHLY_API_QUOTA_REQ = 30000;

  const TMI_FLAG = { jp: '🇯🇵', us: '🇺🇸', eu: '🇪🇺', au: '🇦🇺', cn: '🇨🇳' };

  const TMI_PERSONA = {
    id: 'tmi_guide',
    avatar: '🌍',
    avatarImg: '/assets/tmi/world.jpg',
    voicevoxSpeaker: 8,
    edgeVoice: 'ja-JP-NanamiNeural',
    edgeVoiceByLang: {
      ja: 'ja-JP-NanamiNeural',
      en: 'en-US-EmmaNeural',
      zh: 'zh-CN-XiaoxiaoNeural',
      es: 'es-ES-XimenaNeural',
      ko: 'ko-KR-SunHiNeural'
    },
    edgePitchByLang: { ja: 4, en: 0, zh: 0, es: 0, ko: 0 },
    edgePitch: 4,
    name: '세계 문화 TMI',
    role: '나라별 현지 문화 수다',
    defaultOpening: {
      jp: '日本のコンビニのコピー機って、書類印刷だけじゃなくてライブチケット発券や住民票まで取れるんだよ！すごくない？',
      ko: '일본 편의점 복사기는 인쇄뿐 아니라 콘서트 티켓 발권이나 주민등록등본 발급까지 된대! 대단하지 않아?',
      suggestions: []
    },
    defaultOpeningEn: {
      jp: 'Did you know convenience store copiers in Japan can print concert tickets and official residence certificates too? Pretty wild, right?',
      ko: '일본 편의점 복사기에서 콘서트 티켓이나 주민등록등본까지 뽑을 수 있다는 거 알고 있었어? 진짜 신기하지?',
      suggestions: []
    }
  };

  const CRISIS_META = {
    restaurant_spill: ['💧', '식당 물 쏟음'], cafe_wrong_order: ['☕', '카페 오주문'],
    hotel_booking: ['🏨', '호텔 예약 문제'], airport_delay: ['✈️', '항공편 지연'],
    subway_lost: ['🚇', '지하철 길 잃음'], taxi_fare: ['🚕', '택시 요금 문제'],
    shop_defect: ['🛍️', '불량 상품 교환'], pharmacy_sick: ['💊', '약국·증상 설명'],
    wallet_lost: ['👛', '지갑 분실'], job_interview: ['💼', '압박 면접'],
    office_crash: ['💻', '회의 직전 오류'], noisy_neighbor: ['🔊', '층간 소음'],
    delivery_wrong: ['📦', '배달 오배송'], full_restaurant: ['🍽️', '만석·예약 확인'],
    sudden_rain: ['☔', '갑작스러운 폭우'], friend_late: ['⏰', '약속 지각'],
    luggage_missing: ['🧳', '수하물 분실'], wifi_down: ['📶', '와이파이 끊김'],
    phone_dead: ['🪫', '배터리 방전'], card_declined: ['💳', '카드 결제 거절'],
    wrong_seat: ['💺', '지정석 착오'], allergy_food: ['🥜', '음식 알레르기'],
    dress_code: ['👔', '드레스코드 제한'], noise_complaint: ['🚪', '호텔 소음'],
    locked_out: ['🔑', '열쇠 잠김'], language_barrier: ['🗣️', '의사소통 오해'],
    wrong_bill: ['🧾', '계산서 오류'], pet_trouble: ['🐶', '반려동물 해프닝'],
    gym_awkward: ['🏋️', '헬스장 기구 문제'], concert_ticket: ['🎫', '티켓 확인 문제'],
    museum_rule: ['🖼️', '전시관 규정 안내'], elevator_stuck: ['🛗', '엘리베이터 정지']
  };

  const CRISIS_PERSONA = {
    id: 'crisis_roleplay',
    avatar: '⚡',
    voicevoxSpeaker: 11,
    edgeVoice: 'ja-JP-KeitaNeural',
    edgeVoiceByLang: {
      ja: 'ja-JP-KeitaNeural',
      en: 'en-US-AndrewNeural',
      zh: 'zh-CN-YunxiNeural',
      es: 'es-ES-AlvaroNeural',
      ko: 'ko-KR-HyunsuMultilingualNeural'
    },
    edgePitchByLang: { ja: 3, en: 0, zh: 0, es: 0, ko: 0 },
    edgePitch: 3,
    name: '돌발상황 롤플레이',
    role: '실전 위기 대처 롤플레이',
    defaultOpening: {
      jp: 'あっ、すみません！水をこぼしてしまいました。',
      ko: '어머 죄송합니다! 물을 쏟아 버렸어요.',
      suggestions: []
    },
    defaultOpeningEn: {
      jp: "Oh, I'm so sorry! I accidentally spilled water on your table.",
      ko: '어머, 정말 죄송합니다! 실수로 테이블에 물을 쏟았어요.',
      suggestions: []
    }
  };

  const DATING_SCENARIOS = [
    {
      bio: 'ENFP · 일러스트레이터 · 고양이 집사 · 시부야 루프탑 카페',
      ctx: 'Warm, bubbly ENFP illustrator who loves cats and coffee, slightly excited on a first blind date at a Shibuya rooftop cafe.',
      openings: {
        ja: 'はじめまして！写真よりずっと素敵な方ですね…ちょっと緊張しちゃいました。普段、休日は何をして過ごすことが多いですか？',
        en: "Hi! It's so nice to finally meet you—honestly, I'm a little nervous! What do you usually love doing on weekends?",
        ko: '안녕하세요! 사진보다 훨씬 멋지시네요… 저 좀 떨려요. 평소 주말에는 주로 뭐 하시면서 보내세요?',
        zh: '你好呀！本人比照片更好看呢…我有点紧张哈哈。平时周末你都喜欢做些什么呀？',
        es: '¡Hola! Qué alegría conocerte por fin, estoy un poquito nerviosa… ¿Qué te gusta hacer normalmente los fines de semana?'
      }
    },
    {
      bio: 'INFJ · 건축 디자이너 · 재즈바 단골 · 성수동 브런치 카페',
      ctx: 'Thoughtful, charming INFJ architectural designer who loves jazz and quiet cafes, warmly curious about the user on a first blind date.',
      openings: {
        ja: 'お待たせしました！このカフェ、雰囲気すごくいいですよね。コーヒーお好きですか？',
        en: "So glad we made it! This cafe has such a cozy vibe, right? Are you more of a coffee or tea person?",
        ko: '기다리셨죠! 여기 카페 분위기 진짜 좋다… 혹시 커피 좋아하시는 편이에요?',
        zh: '久等啦！这家咖啡馆的氛围真不错呢。你平时喜欢喝咖啡吗？',
        es: '¡Perdón por la espera! Este café tiene un ambiente precioso, ¿verdad? ¿Te gusta más el café o el té?'
      }
    },
    {
      bio: 'ENTP · 여행 유튜버 · 맛집 탐험가 · 한강 야경 라운지',
      ctx: 'Witty, playful ENTP travel creator who loves spontaneous trips and street food, teasing gently on a fun blind date.',
      openings: {
        ja: 'わあ、やっと会えましたね！実は私、旅行が大好きなんですけど、一番思い出に残ってる場所ってありますか？',
        en: "Whoa, we finally met! I'm obsessed with spontaneous travel—what's the best trip you've ever been on?",
        ko: '우와, 드디어 만났네요! 저 여행 진짜 좋아하는데, 지금까지 가 본 곳 중에 제일 좋았던 데가 어디예요?',
        zh: '哇，终于见面啦！我超级喜欢旅行，你去过印象最深的地方是哪里呀？',
        es: '¡Por fin nos conocemos! Me encanta viajar sin planear mucho… ¿cuál ha sido el mejor viaje de tu vida?'
      }
    }
  ];

  const DATING_PERSONA = {
    id: 'dating_ren',
    roleKey: 'gf',
    avatar: '💘',
    avatarImg: '/assets/avatars/friend_ren.jpg',
    voicevoxSpeaker: 2,
    edgeVoice: 'ja-JP-NanamiNeural',
    qwenVoice: 'Ono Anna',
    edgeVoiceByLang: {
      ja: 'ja-JP-NanamiNeural',
      en: 'en-US-AvaNeural',
      ko: 'ko-KR-SunHiNeural',
      zh: 'zh-CN-XiaoxiaoNeural',
      es: 'es-MX-DaliaNeural'
    },
    name: '렌 (소개팅)',
    shortLabel: '렌',
    role: '랜덤 소개팅 상대',
    defaultOpening: {
      jp: DATING_SCENARIOS[0].openings.ja,
      ko: DATING_SCENARIOS[0].openings.ko,
      suggestions: []
    }
  };

  let datingSession = {
    scenario: DATING_SCENARIOS[0],
    affinity: 45,
    turn: 1,
    maxTurns: 10,
    ended: false
  };

  const OPIC_PERSONA = {
    id: 'opic_coach_eva',
    avatar: '🎯',
    avatarImg: '/assets/avatars/en_teacher_emma.jpg',
    voicevoxSpeaker: 2,
    edgeVoice: 'en-US-EmmaNeural',
    edgePitch: 0,
    name: 'Emma (OPIc 코치)',
    role: 'OPIc 엄격 채점 · IM~AL 코칭',
    defaultOpening: {
      jp: "Hi! I'm Emma, your OPIc speaking coach. Tell me anything you'd like to practice, or tap [🎲 OPIc 기출 랜덤] to get a real test question!",
      ipa: '/haɪ! aɪm ˈɛmə, jʊər ˈoʊpɪk ˈspiːkɪŋ koʊtʃ/',
      reading: '하이! 아임 엠마, 유어 오픽 스피킹 코치.',
      ko: '안녕하세요! OPIc 전담 코치 Emma입니다. 연습하고 싶은 주제를 먼저 말씀하시거나 [🎲 OPIc 기출]을 눌러 실전 문제를 받아보세요!',
      suggestions: ["Let's start a practice question!", 'I want to practice my home topic', 'Ask me an unexpected roleplay']
    }
  };

  // Lazy On-Demand Unified DBs (only fetched on first use of each mode -> 23x faster initial load!)
  const dbStore = { topics: null, opic: null, crisis: null, tmi: null, multilang: null };
  const dbInFlight = {};
  const dbSpec = {
    topics: ['/data/topics-db.json', 'topics'],
    opic: ['/data/opic-db.json', 'items'],
    crisis: ['/data/crisis-db.json', 'items'],
    tmi: ['/data/tmi-db.json', 'items']
  };
  let seenTopicIds = new Set();
  let seenOpicIds = new Set();
  let seenCrisisIds = new Set();
  let seenTmiIds = new Set();

  async function ensureMultilangDbLoaded() {
    if (dbStore.multilang) return dbStore.multilang;
    if (dbInFlight.multilang) return dbInFlight.multilang;
    dbInFlight.multilang = fetch('/data/multilang-starters-v2.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        dbStore.multilang = d || { topics: [], crisis: [], tmi: [] };
        return dbStore.multilang;
      })
      .catch(() => {
        dbStore.multilang = { topics: [], crisis: [], tmi: [] };
        return dbStore.multilang;
      })
      .finally(() => {
        delete dbInFlight.multilang;
      });
    return dbInFlight.multilang;
  }

  function loadSeenIds(key) {
    try {
      const raw = localStorage.getItem(key);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? new Set(arr) : new Set();
    } catch (_) {
      return new Set();
    }
  }

  function saveSeenIds(key, setObj) {
    try {
      localStorage.setItem(key, JSON.stringify([...setObj].slice(-3000)));
    } catch (_) {}
  }

  function loadSeenTopics() {
    seenTopicIds = loadSeenIds(LS_SEEN_TOPICS_KEY);
    seenOpicIds = loadSeenIds(LS_SEEN_OPIC_KEY);
    seenCrisisIds = loadSeenIds(LS_SEEN_CRISIS_KEY);
    seenTmiIds = loadSeenIds(LS_SEEN_TMI_KEY);
  }

  async function ensureDbLoaded(kind) {
    if (Array.isArray(dbStore[kind])) return dbStore[kind];
    if (dbInFlight[kind]) return dbInFlight[kind];
    const [url, field] = dbSpec[kind];
    dbInFlight[kind] = fetch(url)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const arr = Array.isArray(d?.[field]) ? d[field] : [];
        dbStore[kind] = arr;
        return arr;
      })
      .catch(() => {
        dbStore[kind] = [];
        return [];
      })
      .finally(() => {
        delete dbInFlight[kind];
      });
    return dbInFlight[kind];
  }

  function pickUnseenItem(items, seenSet, storageKey, filterFns = []) {
    if (!Array.isArray(items) || !items.length) return null;
    let pool = [];
    for (const fn of filterFns) {
      pool = items.filter((item) => !seenSet.has(item[0]) && fn(item));
      if (pool.length) break;
    }
    if (!pool.length) pool = items.filter((item) => !seenSet.has(item[0]));
    if (!pool.length) {
      seenSet.clear();
      for (const fn of filterFns) {
        pool = items.filter(fn);
        if (pool.length) break;
      }
      if (!pool.length) pool = items;
    }
    const picked = pool[Math.floor(Math.random() * pool.length)];
    seenSet.add(picked[0]);
    saveSeenIds(storageKey, seenSet);
    return picked;
  }

  function getPersonaToneCode(personaId) {
    if (/friend_/.test(personaId)) return 'C';
    if (/boss_/.test(personaId)) return 'B';
    return 'P';
  }

  function getLevelCode(level = state.level) {
    if (level === 'beginner') return 'B';
    if (level === 'native') return 'N';
    return 'I';
  }

  function buildDefaultOpening(personaId = state.activePersonaId, lang = state.lang) {
    const p = state.mode === 'opic' ? OPIC_PERSONA : (state.mode === 'crisis' ? CRISIS_PERSONA : (state.mode === 'tmi' ? TMI_PERSONA : getPersona(personaId, lang)));
    const src = (lang === 'en' && p.defaultOpeningEn) ? p.defaultOpeningEn : p.defaultOpening;
    return {
      role: 'ai',
      jp: src.jp,
      ipa: src.ipa || '',
      reading: src.reading || '',
      ko: src.ko,
      suggestions: Array.isArray(src.suggestions) ? src.suggestions : []
    };
  }

  async function pickFreshOpening(personaId = state.activePersonaId, lang = state.lang) {
    const items = await ensureDbLoaded('topics');
    const langIdxMap = { ja: 4, en: 5, ko: 6, zh: 7, es: 8 };
    const targetIdx = langIdxMap[lang] || 4;
    const validItems = Array.isArray(items) ? items.filter((t) => t && t[targetIdx]) : [];
    if (validItems.length) {
      const wantLvl = getLevelCode();
      const wantTone = getPersonaToneCode(personaId);
      const picked = pickUnseenItem(validItems, seenTopicIds, LS_SEEN_TOPICS_KEY, [
        (t) => t[2] === wantLvl && t[3] === wantTone,
        (t) => t[3] === wantTone
      ]);
      if (picked) {
        const ui = getEffectiveUiLang();
        const uiIdxMap = { ja: 4, en: 5, ko: 6, zh: 7, es: 8 };
        let trIdx = uiIdxMap[ui] || 6;
        if (trIdx === targetIdx) trIdx = targetIdx === 6 ? 5 : 6;
        const subtitle = picked[trIdx] || picked[6] || picked[5] || '';
        return {
          role: 'ai',
          jp: picked[targetIdx],
          ipa: '',
          reading: '',
          ko: subtitle,
          metaTag: `${t('starterPill')} · ${picked[1]}`,
          suggestions: []
        };
      }
    }
    if (['zh', 'es', 'ko'].includes(lang)) {
      const ml = await ensureMultilangDbLoaded();
      const list = Array.isArray(ml?.topics) ? ml.topics : [];
      if (list.length) {
        const ui = getEffectiveUiLang();
        let pool = list.filter((item) => !seenTopicIds.has(`ml_${lang}_${item.id}`));
        if (!pool.length) pool = list;
        const picked = pool[Math.floor(Math.random() * pool.length)];
        seenTopicIds.add(`ml_${lang}_${picked.id}`);
        saveSeenIds(LS_SEEN_TOPICS_KEY, seenTopicIds);
        const pack = picked[lang] || {};
        return {
          role: 'ai',
          jp: pack.text || '',
          ipa: pack.ipa || '',
          reading: pack.reading || '',
          ko: (picked.tr && (picked.tr[ui] || picked.tr.ko)) || '',
          metaTag: `${t('starterPill')} · ${picked.cat || lang.toUpperCase()}`,
          suggestions: []
        };
      }
    }
    return buildDefaultOpening(personaId, lang);
  }

  const CERT_EXAM_LANG_MAP = { opic: 'en', ielts: 'en', jlpt: 'ja', hskk: 'zh', dele: 'es', topik: 'ko' };
  function getCertExamLang() {
    return CERT_EXAM_LANG_MAP[state.certExam || 'opic'] || 'en';
  }

  async function pickFreshOpicQuestion(grade = state.opicGrade || 'ALL') {
    const exam = state.certExam || 'opic';
    if (exam !== 'opic') {
      const targetLang = getCertExamLang();
      const items = await ensureDbLoaded('topics');
      const langIdxMap = { ja: 4, en: 5, ko: 6, zh: 7, es: 8 };
      const tIdx = langIdxMap[targetLang] || 5;
      const lvlMap = { IM: ['B', 'I'], IH: ['I'], AL: ['N'] };
      const wantLvls = lvlMap[grade] || ['B', 'I', 'N'];
      const valid = Array.isArray(items) ? items.filter((x) => x && x[tIdx]) : [];
      const picked = pickUnseenItem(valid, seenOpicIds, LS_SEEN_OPIC_KEY, [
        (x) => wantLvls.includes(x[2]) && (x[3] === 'P' || x[3] === 'B'),
        (x) => wantLvls.includes(x[2])
      ]);
      if (picked) {
        const examNames = { ielts: '🇬🇧 IELTS', jlpt: '🇯🇵 JLPT', hskk: '🇨🇳 HSKK', dele: '🇪🇸 DELE', topik: '🇰🇷 TOPIK' };
        const sub = targetLang === 'ko' ? picked[5] : picked[6];
        return {
          role: 'ai',
          jp: picked[tIdx],
          ipa: '',
          reading: '',
          ko: sub || '',
          metaTag: `🎓 ${examNames[exam] || exam.toUpperCase()} · ${grade === 'ALL' ? picked[2] : grade} · ${picked[1]}`,
          suggestions: []
        };
      }
    }
    const items = await ensureDbLoaded('opic');
    const wantGrade = ['IM', 'IH', 'AL'].includes(grade) ? grade : 'ALL';
    const picked = pickUnseenItem(items, seenOpicIds, LS_SEEN_OPIC_KEY, [
      (q) => wantGrade === 'ALL' || q[2] === wantGrade
    ]);
    if (!picked) return buildDefaultOpening('opic_coach_eva', 'en');
    return {
      role: 'ai',
      jp: picked[3],
      ipa: '',
      reading: '',
      ko: picked[4],
      metaTag: `🎯 OPIc · ${picked[2]} · ${picked[1]}`,
      suggestions: []
    };
  }

  async function pickFreshCrisis(lang = state.lang) {
    if (lang === 'ko') {
      const ml = await ensureMultilangDbLoaded();
      const list = Array.isArray(ml?.crisis) ? ml.crisis : [];
      if (list.length) {
        const ui = getEffectiveUiLang();
        let pool = list.filter((item) => !seenCrisisIds.has(`ml_${lang}_${item.id}`));
        if (!pool.length) pool = list;
        const picked = pool[Math.floor(Math.random() * pool.length)];
        seenCrisisIds.add(`ml_${lang}_${picked.id}`);
        saveSeenIds(LS_SEEN_CRISIS_KEY, seenCrisisIds);
        const cat = picked.cat || 'restaurant_spill';
        const meta = CRISIS_META[cat] || ['⚡', cat];
        const pack = picked[lang] || {};
        return {
          role: 'ai',
          jp: pack.text || '',
          ipa: pack.ipa || '',
          reading: pack.reading || '',
          ko: '',
          metaTag: `⚡ ${t('crisisMode')} · ${meta[1]}`,
          crisisCategory: cat,
          crisisMission: (picked.mission && (picked.mission[ui] || picked.mission.ko)) || '',
          suggestions: []
        };
      }
      return buildDefaultOpening('crisis_roleplay', lang);
    }
    const items = await ensureDbLoaded('crisis');
    const langIdxMap = { ja: 3, en: 4, zh: 6, es: 7 };
    const targetIdx = langIdxMap[lang] || 3;
    const validItems = Array.isArray(items) ? items.filter((c) => c && c[targetIdx]) : [];
    const wantLvl = getLevelCode();
    const picked = pickUnseenItem(validItems, seenCrisisIds, LS_SEEN_CRISIS_KEY, [
      (c) => c[2] === wantLvl
    ]);
    if (!picked) return buildDefaultOpening('crisis_roleplay', lang);
    const cat = picked[1];
    const meta = CRISIS_META[cat] || ['⚡', cat];
    const nativeMissionMap = {
      ja: `ミッション: 「${meta[1]}」の状況に落ち着いて日本語で対応してみよう！`,
      en: `Mission: Stay calm and handle this "${meta[1]}" situation naturally in English!`,
      zh: `任务：冷静应对「${meta[1]}」突发情况，用中文自然沟通！`,
      es: `Misión: Mantén la calma y resuelve esta situación ("${meta[1]}") en español!`
    };
    return {
      role: 'ai',
      jp: picked[targetIdx],
      ipa: '',
      reading: '',
      ko: '',
      metaTag: `⚡ ${t('crisisMode')} · ${meta[1]}`,
      crisisCategory: cat,
      crisisMissionNative: nativeMissionMap[lang] || nativeMissionMap.en,
      crisisMission: picked[5],
      crisisExplainKo: `상황: ${meta[1]} · 미션: ${picked[5]}`,
      suggestions: []
    };
  }

  async function pickFreshTmi(lang = state.lang, region = state.tmiRegion || 'ALL') {
    if (['zh', 'es', 'ko'].includes(lang)) {
      const ml = await ensureMultilangDbLoaded();
      const list = Array.isArray(ml?.tmi) ? ml.tmi : [];
      if (list.length) {
        const ui = getEffectiveUiLang();
        const wantRegion = ['jp', 'us', 'eu', 'au', 'cn'].includes(region) ? region : 'ALL';
        let pool = list.filter((item) => (wantRegion === 'ALL' || item.code === wantRegion) && !seenTmiIds.has(`ml_${lang}_${item.id}`));
        if (!pool.length) pool = list.filter((item) => wantRegion === 'ALL' || item.code === wantRegion);
        if (!pool.length) pool = list;
        const picked = pool[Math.floor(Math.random() * pool.length)];
        seenTmiIds.add(`ml_${lang}_${picked.id}`);
        saveSeenIds(LS_SEEN_TMI_KEY, seenTmiIds);
        const flag = TMI_FLAG[picked.code] || '🌍';
        const pack = picked[lang] || {};
        const titleTxt = (picked.title && (picked.title[ui] || picked.title.ko)) || picked.country || '';
        return {
          role: 'ai',
          jp: pack.text || '',
          ipa: pack.ipa || '',
          reading: pack.reading || '',
          ko: (picked.tr && (picked.tr[ui] || picked.tr.ko)) || '',
          metaTag: `${flag} ${picked.country || ''} TMI · ${titleTxt}`,
          tmiCode: picked.code || 'world',
          tmiCountry: picked.country || '',
          tmiTitle: titleTxt,
          suggestions: []
        };
      }
      return buildDefaultOpening('tmi_guide', lang);
    }
    const items = await ensureDbLoaded('tmi');
    const wantRegion = ['jp', 'us', 'eu', 'au', 'cn'].includes(region) ? region : 'ALL';
    const picked = pickUnseenItem(items, seenTmiIds, LS_SEEN_TMI_KEY, [
      (t) => wantRegion === 'ALL' || t[1] === wantRegion
    ]);
    if (!picked) return buildDefaultOpening('tmi_guide', lang);
    const flag = TMI_FLAG[picked[1]] || '🌍';
    return {
      role: 'ai',
      jp: lang === 'en' ? picked[5] : picked[4],
      ipa: '',
      reading: '',
      ko: picked[6],
      metaTag: `${flag} ${picked[2]} TMI · ${picked[3]}`,
      tmiCode: picked[1],
      tmiCountry: picked[2],
      tmiTitle: picked[3],
      suggestions: []
    };
  }

  function getAnonId() {
    try {
      let id = localStorage.getItem(LS_ANON_KEY);
      if (!id) {
        id = (window.crypto && crypto.randomUUID)
          ? crypto.randomUUID().slice(0, 12)
          : `u_${Math.random().toString(36).slice(2, 10)}`;
        localStorage.setItem(LS_ANON_KEY, id);
      }
      return id;
    } catch (_) {
      return 'anon';
    }
  }

  const state = {
    mode: 'free', // 'free' | 'opic' | 'crisis' | 'tmi'
    opicGrade: 'ALL',
    tmiRegion: 'ALL',
    lang: 'ja',
    userSpeakLang: 'ja',
    uiLang: 'auto', // 'auto' | 'ko' | 'ja' | 'en' | 'zh' | 'es'
    level: 'intermediate',
    activePersonaId: 'friend_ren',
    activePersonaByLang: {
      ja: 'friend_ren',
      en: 'en_gf_chloe',
      zh: 'zh_gf_lin',
      es: 'es_gf_sofia',
      ko: 'ko_friend_minji'
    },
    autoSpeak: true,
    voiceAutoSend: true,
    useAiVoice: false,
    autoSpeakMigratedV2: true,
    voiceDefaultMigratedV3: true,
    voiceAutoSendMigratedV4: true,
    showUserReading: false,
    showAiReading: false,
    showTopicChips: true,
    showMeaning: true,
    blindListening: false,
    handsFree: false,
    handsFreeSilenceSec: 3,
    conversations: {}
  };

  const config = {
    apiKey: '',
    hasApiKey: false,
    isCloud: false,
    groqSttEnabled: false,
    googleTtsEnabled: false,
    qwenTtsEnabled: false,
    model: 'gemini-3.5-flash-lite',
    speechRate: 1.0,
    voicevoxEnabled: true
  };

  let currentAudio = null;
  let currentAudioUrl = null;
  let ttsAbortController = null;
  let speakSeq = 0;

  let recognition = null;
  let userWantsRecording = false;
  let micRestartTimer = null;
  let micConfirmedText = '';
  let micLiveText = '';

  // Gemini AI Audio Recorder (High-Accuracy STT for Mobile & Desktop)
  let mediaRecorder = null;
  let mediaStream = null;
  let audioChunks = [];
  let recordTimerInterval = null;
  let recordStartedAt = 0;
  let isTranscribing = false;
  let micMode = 'none'; // 'gemini' | 'webspeech' | 'none'

  let sendingPersonaId = null;
  let chatAbortController = null;
  let coachAbortController = null;
  let isImeComposing = false;

  let savedPhrases = [];
  let phrasesFilterLang = 'ALL';
  const revealedMsgKeys = new Set();
  let handsFreeSilenceTimer = null;
  let handsFreeNextMicTimer = null;
  let pendingSilenceSec = 3;
  let draftCameFromVoice = false;

  // Per-visit session telemetry (active visible seconds only — excludes idle background tabs!)
  const SESSION_ID = `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  let activeSessionSec = 0;
  let lastInteractionAt = Date.now();
  let sessionTurnCount = 0;

  function markUserActive() {
    lastInteractionAt = Date.now();
  }

  function detectDeviceType() {
    return (window.matchMedia && window.matchMedia('(max-width: 768px)').matches) || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '')
      ? 'mobile'
      : 'desktop';
  }

  function getLocalMonthKey() {
    return getLocalDateKey(0).slice(0, 7);
  }

  function getCurrentWeekDateKeys() {
    const now = new Date();
    const dayOfWeek = now.getDay(); // 0=Sun, 1=Mon...
    const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const keys = new Set();
    for (let i = 0; i < 7; i++) {
      keys.add(getLocalDateKey(diffToMon + i));
    }
    return keys;
  }

  function loadUsageData() {
    const raw = readLocalJson(LS_USAGE_KEY);
    const today = getLocalDateKey(0);
    const month = getLocalMonthKey();
    const base = {
      dayKey: String(raw?.dayKey || today),
      dayCalls: Number(raw?.dayCalls) || 0,
      dayTokens: Number(raw?.dayTokens) || 0,
      monthKey: String(raw?.monthKey || month),
      monthCalls: Number(raw?.monthCalls) || 0,
      monthTokens: Number(raw?.monthTokens) || 0,
      studySecByDay: (raw?.studySecByDay && typeof raw.studySecByDay === 'object') ? { ...raw.studySecByDay } : {}
    };
    if (base.dayKey !== today) {
      base.dayKey = today;
      base.dayCalls = 0;
      base.dayTokens = 0;
    }
    if (base.monthKey !== month) {
      base.monthKey = month;
      base.monthCalls = 0;
      base.monthTokens = 0;
    }
    // Keep only last 14 days of study seconds
    const keepKeys = new Set();
    for (let i = 0; i < 14; i++) keepKeys.add(getLocalDateKey(-i));
    for (const k of Object.keys(base.studySecByDay)) {
      if (!keepKeys.has(k)) delete base.studySecByDay[k];
    }
    return base;
  }

  function recordApiUsage(tokenUsage) {
    const u = loadUsageData();
    const addTokens = Number(tokenUsage?.totalTokens) || 0;
    u.dayCalls += 1;
    u.monthCalls += 1;
    u.dayTokens += addTokens;
    u.monthTokens += addTokens;
    writeLocalJson(LS_USAGE_KEY, u);
    renderQuotaWidget();
  }

  function tickStudyTime(addSec = 10) {
    if (document.visibilityState !== 'visible') return;
    // Only count active study time when user interacted within the last 90 seconds (or is recording/listening)
    const isActive = userWantsRecording || Boolean(currentAudio) || (Date.now() - lastInteractionAt <= 90000);
    if (!isActive) return;
    activeSessionSec += addSec;
    const u = loadUsageData();
    const today = getLocalDateKey(0);
    u.studySecByDay[today] = (Number(u.studySecByDay[today]) || 0) + addSec;
    writeLocalJson(LS_USAGE_KEY, u);
    if (!$('#modeDrawer').classList.contains('hidden')) {
      renderStreakWidget();
    }
  }

  function formatStudyDuration(totalSec) {
    const mins = Math.floor((Number(totalSec) || 0) / 60);
    if (mins < 1) return totalSec > 0 ? '1분 미만' : '0분';
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return h > 0 ? `${h}시간 ${m}분` : `${m}분`;
  }

  function getWeeklyStudySeconds() {
    const u = loadUsageData();
    const weekKeys = getCurrentWeekDateKeys();
    let total = 0;
    for (const k of weekKeys) {
      total += Number(u.studySecByDay[k]) || 0;
    }
    return total;
  }

  function renderQuotaWidget() {
    const u = loadUsageData();
    const dayPct = Math.min(100, (u.dayCalls / DAILY_API_QUOTA_REQ) * 100);
    const dayRem = Math.max(0, 100 - dayPct);
    const monthPct = Math.min(100, (u.monthCalls / MONTHLY_API_QUOTA_REQ) * 100);
    const monthRem = Math.max(0, 100 - monthPct);

    const dPctEl = $('#quotaDayPct');
    const dBarEl = $('#quotaDayBar');
    const dSubEl = $('#quotaDaySub');
    const mPctEl = $('#quotaMonthPct');
    const mBarEl = $('#quotaMonthBar');
    const mSubEl = $('#quotaMonthSub');

    if (dPctEl) dPctEl.textContent = `${dayPct.toFixed(3)}% 사용됨`;
    if (dBarEl) dBarEl.style.width = `${dayPct.toFixed(3)}%`;
    if (dSubEl) dSubEl.textContent = `${dayRem.toFixed(3)}% 남음 · 자정 초기화 (${u.dayCalls} / ${DAILY_API_QUOTA_REQ.toLocaleString()}회)`;

    if (mPctEl) mPctEl.textContent = `${monthPct.toFixed(3)}% 사용됨`;
    if (mBarEl) mBarEl.style.width = `${monthPct.toFixed(3)}%`;
    if (mSubEl) mSubEl.textContent = `${monthRem.toFixed(3)}% 남음 · 월 누적 ${u.monthCalls.toLocaleString()}회 (${u.monthTokens.toLocaleString()}토큰)`;
  }

  // ---------- Mini Streak & Saved Phrases (Local Zero-Cost Learning Tools) ----------
  function getLocalDateKey(offsetDays = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function loadStreakData() {
    const raw = readLocalJson(LS_STREAK_KEY);
    const today = getLocalDateKey(0);
    const yesterday = getLocalDateKey(-1);
    const base = {
      currentStreak: Number(raw?.currentStreak) || 0,
      bestStreak: Number(raw?.bestStreak) || 0,
      lastActiveDate: String(raw?.lastActiveDate || ''),
      todayDate: String(raw?.todayDate || ''),
      todayTurns: Number(raw?.todayTurns) || 0
    };
    if (base.todayDate !== today) {
      base.todayDate = today;
      base.todayTurns = 0;
    }
    if (base.lastActiveDate && base.lastActiveDate !== today && base.lastActiveDate !== yesterday) {
      base.currentStreak = 0;
    }
    return base;
  }

  const LS_DAILY_TURNS_KEY = 'haruka_v2_daily_turns_v1';

  function loadDailyTurnsMap() {
    const raw = readLocalJson(LS_DAILY_TURNS_KEY);
    return (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
  }

  function recordTurnForStreak() {
    const today = getLocalDateKey(0);
    const yesterday = getLocalDateKey(-1);
    const st = loadStreakData();
    if (st.lastActiveDate !== today) {
      st.currentStreak = st.lastActiveDate === yesterday ? st.currentStreak + 1 : 1;
      st.lastActiveDate = today;
    }
    st.todayDate = today;
    st.todayTurns += 1;
    st.bestStreak = Math.max(st.bestStreak, st.currentStreak);
    writeLocalJson(LS_STREAK_KEY, st);
    const dailyMap = loadDailyTurnsMap();
    dailyMap[today] = (Number(dailyMap[today]) || 0) + 1;
    // Keep last 120 active days max
    const keys = Object.keys(dailyMap).sort();
    if (keys.length > 120) {
      for (const oldK of keys.slice(0, keys.length - 120)) delete dailyMap[oldK];
    }
    writeLocalJson(LS_DAILY_TURNS_KEY, dailyMap);
    window.HarukaUX?.trackFunnel('first_msg');
    renderStreakWidget();
    renderDailyRoutine();
  }

  // ---------- Daily 3-Min Routine Tracker ----------
  function loadRoutineData() {
    const today = getLocalDateKey(0);
    const raw = readLocalJson(LS_ROUTINE_KEY);
    if (raw && raw.date === today) {
      return { date: today, vocabDone: Boolean(raw.vocabDone), quizDone: Boolean(raw.quizDone), celebrated: Boolean(raw.celebrated) };
    }
    return { date: today, vocabDone: false, quizDone: false, celebrated: false };
  }

  function markRoutineStep(stepKey) {
    const rt = loadRoutineData();
    if (stepKey === 'vocab') rt.vocabDone = true;
    if (stepKey === 'quiz') rt.quizDone = true;
    writeLocalJson(LS_ROUTINE_KEY, rt);
    renderDailyRoutine();
  }

  function renderDailyRoutine() {
    const rt = loadRoutineData();
    const turns = loadStreakData().todayTurns || 0;
    const chatDone = turns >= 5;
    const vEl = $('#rtStepVocab');
    const qEl = $('#rtStepQuiz');
    const cEl = $('#rtStepChat');
    if (vEl) {
      vEl.classList.toggle('done', rt.vocabDone);
      vEl.textContent = rt.vocabDone ? '✓ ① 단어' : '① 단어';
    }
    if (qEl) {
      qEl.classList.toggle('done', rt.quizDone);
      qEl.textContent = rt.quizDone ? '✓ ② 퀴즈' : '② 퀴즈';
    }
    if (cEl) {
      cEl.classList.toggle('done', chatDone);
      cEl.textContent = chatDone ? '✓ ③ 수다 5/5' : `③ 수다 ${Math.min(5, turns)}/5`;
    }
    if (rt.vocabDone && rt.quizDone && chatDone && !rt.celebrated) {
      rt.celebrated = true;
      writeLocalJson(LS_ROUTINE_KEY, rt);
      showToast('🎉 오늘의 3분 루틴 완주! 연속 출석 불꽃 +1 🔥', 3200);
      window.HarukaUX?.playSound('mission');
      window.HarukaUX?.celebrate('confetti');
      window.HarukaUX?.showCelebrationBanner('오늘의 3분 루틴 완주!', '연속 학습 불꽃 +1 🔥', 'star');
    }
  }

  // ---------- Tappable Words in AI Bubbles & Instant Mini Dictionary (#3 Intl.Segmenter) ----------
  function renderTappableText(text, lang, fullContext) {
    const raw = String(text || '');
    if (!raw) return '';
    const ctxAttr = escapeHtml(String(fullContext || raw).slice(0, 220));
    if (window.HarukaLangEngine && typeof window.HarukaLangEngine.segmentText === 'function') {
      const segs = window.HarukaLangEngine.segmentText(raw, lang);
      return segs.map((part) => (
        part.isWordLike
          ? `<span class="tap-word" data-word="${escapeHtml(part.segment)}" data-ctx="${ctxAttr}">${escapeHtml(part.segment)}</span>`
          : escapeHtml(part.segment)
      )).join('');
    }
    return raw.split(/(\s+)/).map((tok) => {
      const clean = tok.replace(/^[.,!?。、！？"'()]+|[.,!?。、！？"'()]+$/g, '');
      if (clean.length > 0 && !/^\s+$/.test(tok)) {
        return `<span class="tap-word" data-word="${escapeHtml(clean)}" data-ctx="${ctxAttr}">${escapeHtml(tok)}</span>`;
      }
      return escapeHtml(tok);
    }).join('');
  }

  async function openWordLookup(word, context) {
    const cleanWord = String(word || '').trim();
    if (!cleanWord) return;
    window.HarukaUX?.trackFunnel('word_lookup');
    const isVocabOpen = $('#vocabModal') && !$('#vocabModal').classList.contains('hidden');
    const lang = isVocabOpen ? (vocabViewLang || 'ja') : (state.mode === 'opic' ? getCertExamLang() : (state.lang || 'ja'));
    const uiLang = getEffectiveUiLang();
    const cacheKey = `${lang}:${uiLang}:${cleanWord.toLowerCase()}`;

    $('#wordPopWord').textContent = cleanWord;
    const instantRd = window.HarukaLangEngine?.generateLocalReading(cleanWord, lang) || '';
    $('#wordPopReading').textContent = instantRd || '사전 찾는 중...';
    $('#wordPopMeaning').textContent = '';
    $('#wordPopExBox').classList.add('hidden');
    activeWordLookup = { word: cleanWord, reading: instantRd, meaning: '', lang };
    $('#wordPopModal').classList.remove('hidden');

    if (wordLookupCache.has(cacheKey)) {
      applyWordLookupResult(wordLookupCache.get(cacheKey), lang);
      return;
    }

    // 0ms Instant LocalStorage + O(1) Offline 8,550-word Reverse-Index Lookup (fixes vocabFileCache lookup!)
    try {
      const lsDict = JSON.parse(localStorage.getItem('haruka_v2_word_cache_v1') || '{}');
      if (lsDict[cacheKey]) {
        wordLookupCache.set(cacheKey, lsDict[cacheKey]);
        applyWordLookupResult(lsDict[cacheKey], lang);
        return;
      }
      if (!vocabFileCache[lang]) {
        await ensureVocabLangLoaded(lang);
      }
      const localHit = window.HarukaLangEngine?.lookupOfflineWord(cleanWord, lang);
      if (localHit) {
        const localRes = {
          word: cleanWord,
          reading: localHit.reading || instantRd,
          meaning: localHit.meaning || '',
          example: localHit.example || '',
          exampleTr: localHit.exampleTr || ''
        };
        wordLookupCache.set(cacheKey, localRes);
        applyWordLookupResult(localRes, lang);
        return;
      }
    } catch (_) {}

    try {
      const r = await fetch('/api/ai/word', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          word: cleanWord,
          context: String(context || '').slice(0, 220),
          lang,
          uiLang,
          apiKey: config.apiKey || '',
          model: config.model || VALID_MODELS[0]
        })
      });
      if (!r.ok) throw new Error('lookup failed');
      const d = await r.json();
      wordLookupCache.set(cacheKey, d);
      if (wordLookupCache.size > 200) wordLookupCache.delete(wordLookupCache.keys().next().value);
      try {
        const lsDict = JSON.parse(localStorage.getItem('haruka_v2_word_cache_v1') || '{}');
        const keys = Object.keys(lsDict);
        if (keys.length >= 250) delete lsDict[keys[0]];
        lsDict[cacheKey] = d;
        localStorage.setItem('haruka_v2_word_cache_v1', JSON.stringify(lsDict));
      } catch (_) {}
      applyWordLookupResult(d, lang);
    } catch (_) {
      $('#wordPopReading').textContent = '';
      $('#wordPopMeaning').textContent = '뜻을 불러오지 못했어요. 잠시 후 다시 눌러 주세요.';
    }
  }

  function applyWordLookupResult(d, lang) {
    activeWordLookup = {
      word: d.word || $('#wordPopWord').textContent,
      reading: d.reading || '',
      meaning: d.meaning || '',
      lang
    };
    $('#wordPopReading').textContent = d.reading || '';
    $('#wordPopMeaning').textContent = d.meaning || '';
    if (d.example) {
      $('#wordPopEx').textContent = d.example;
      $('#wordPopExTr').textContent = d.exampleTr || '';
      $('#wordPopExBox').classList.remove('hidden');
    } else {
      $('#wordPopExBox').classList.add('hidden');
    }
  }

  // ---------- Live 5-Bar Web Audio Waveform Visualizer ----------
  function stopMicWave() {
    if (waveRafId) {
      cancelAnimationFrame(waveRafId);
      waveRafId = 0;
    }
    if (waveAudioCtx) {
      try { waveAudioCtx.close(); } catch (_) {}
      waveAudioCtx = null;
    }
    const waveEl = $('#micWave');
    if (waveEl) {
      waveEl.classList.remove('css-fallback');
      waveEl.querySelectorAll('i').forEach((bar) => { bar.style.height = '5px'; });
    }
  }

  function startMicWave(stream = null) {
    stopMicWave();
    const waveEl = $('#micWave');
    if (!waveEl) return;
    const bars = [...waveEl.querySelectorAll('i')];
    if (!bars.length) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!stream || !AC) {
      waveEl.classList.add('css-fallback');
      return;
    }
    try {
      const ctx = new AC();
      waveAudioCtx = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.72;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const bins = [1, 3, 5, 7, 9];
      const tick = () => {
        if (!userWantsRecording || !waveAudioCtx) return;
        analyser.getByteFrequencyData(data);
        for (let i = 0; i < bars.length; i++) {
          const v = data[bins[i]] || 0;
          const h = Math.max(4, Math.min(16, Math.round(4 + (v / 255) * 14)));
          bars[i].style.height = `${h}px`;
        }
        waveRafId = requestAnimationFrame(tick);
      };
      waveRafId = requestAnimationFrame(tick);
    } catch (_) {
      waveEl.classList.add('css-fallback');
    }
  }

  function renderStreakWidget() {
    const st = loadStreakData();
    const goal = 10;
    const pct = Math.min(1, st.todayTurns / goal);
    const mainEl = $('#streakMain');
    const subEl = $('#streakSub');
    const ringEl = $('#streakRingFill');
    const weekTimeStr = formatStudyDuration(getWeeklyStudySeconds());
    if (mainEl) mainEl.textContent = `${st.currentStreak}일 연속 · 이번 주 ${weekTimeStr}`;
    if (subEl) subEl.textContent = `오늘 ${st.todayTurns} / ${goal}턴 · 최고 ${st.bestStreak}일`;
    if (ringEl) {
      const circ = 100.53;
      ringEl.style.strokeDashoffset = String((circ * (1 - pct)).toFixed(2));
    }
  }

  function normalizePhraseKey(text) {
    return String(text || '').trim().replace(/\s+/g, ' ').toLowerCase();
  }

  function loadSavedPhrases() {
    const raw = readLocalJson(LS_SAVED_PHRASES_KEY);
    savedPhrases = Array.isArray(raw) ? raw.filter((x) => x && x.text) : [];
    updatePhraseCountBadge();
  }

  function updatePhraseCountBadge() {
    const el = $('#phraseCountBadge');
    if (el) el.textContent = String(savedPhrases.length);
  }

  function isPhraseSaved(text) {
    const key = normalizePhraseKey(text);
    if (!key) return false;
    return savedPhrases.some((p) => normalizePhraseKey(p.text) === key);
  }

  function toggleSavedPhrase(item) {
    const cleanText = String(item?.text || '').trim();
    if (!cleanText) return;
    const key = normalizePhraseKey(cleanText);
    const idx = savedPhrases.findIndex((p) => normalizePhraseKey(p.text) === key);
    if (idx !== -1) {
      savedPhrases.splice(idx, 1);
      writeLocalJson(LS_SAVED_PHRASES_KEY, savedPhrases);
      updatePhraseCountBadge();
      renderMessages();
      if (!$('#phrasesModal').classList.contains('hidden')) renderPhrasesList();
      showToast('내 표현장에서 삭제했어요');
      return;
    }
    savedPhrases.unshift({
      id: `ph_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      text: cleanText,
      ipa: String(item.ipa || '').trim(),
      reading: String(item.reading || '').trim(),
      ko: String(item.ko || '').trim(),
      lang: ['ja', 'en', 'zh', 'es', 'ko'].includes(item.lang) ? item.lang : 'ja',
      personaName: String(item.personaName || '').trim(),
      savedAt: getLocalDateKey(0)
    });
    if (savedPhrases.length > 500) savedPhrases = savedPhrases.slice(0, 500);
    writeLocalJson(LS_SAVED_PHRASES_KEY, savedPhrases);
    updatePhraseCountBadge();
    renderMessages();
    showToast('⭐ 내 표현장에 저장했어요');
  }

  let phraseMaskText = false;
  let phraseMaskKo = false;
  let phraseAutoPlaying = false;

  function stopPhraseAutoPlay() {
    phraseAutoPlaying = false;
    stopAudio();
    const btn = $('#btnPlayAllPhrases');
    if (btn) btn.textContent = '🎧 연속 듣기';
  }

  function renderPhrasesList() {
    const listEl = $('#phrasesList');
    if (!listEl) return;
    document.querySelectorAll('#phrasesFilter .grade-chip').forEach((b) => {
      b.classList.toggle('active', b.dataset.plang === phrasesFilterLang);
    });
    const q = String($('#phrasesSearch')?.value || '').trim().toLowerCase();
    const filtered = savedPhrases.filter((p) => {
      if (phrasesFilterLang !== 'ALL' && p.lang !== phrasesFilterLang) return false;
      if (!q) return true;
      return `${p.text || ''} ${p.ko || ''} ${p.reading || ''}`.toLowerCase().includes(q);
    });

    const exportBtn = $('#btnExportPhrases');
    if (exportBtn) exportBtn.disabled = savedPhrases.length === 0;

    if (!filtered.length) {
      listEl.innerHTML = `<div class="phrase-empty">조건에 맞는 저장된 표현이 없어요.<br/>대화 중 마음에 드는 문장 옆의 <strong>☆</strong> 버튼을 눌러 저장해 보세요!</div>`;
      return;
    }

    const pLangLabel = { ja: '🇯🇵 일본어', en: '🇺🇸 영어', zh: '🇨🇳 중국어', es: '🇪🇸 스페인어', ko: '🇰🇷 한국어' };
    listEl.innerHTML = filtered.map((p) => `
      <div class="phrase-item">
        <div class="phrase-item-head">
          <span class="phrase-meta">${pLangLabel[p.lang] || '🇯🇵 일본어'}${p.personaName ? ` · ${escapeHtml(p.personaName)}` : ''} · ${escapeHtml(p.savedAt || '')}</span>
          <div class="phrase-actions">
            <button class="quiet-btn btn-speak-phrase" data-text="${escapeHtml(p.text)}" data-lang="${p.lang}" type="button">🔊 듣기</button>
            <button class="quiet-btn btn-del-phrase" data-id="${escapeHtml(p.id)}" type="button" title="삭제">✕</button>
          </div>
        </div>
        <div class="phrase-text ${phraseMaskText ? 'masked-blur' : ''}">${escapeHtml(p.text)}</div>
        ${p.ipa ? `<div class="phrase-ipa ${phraseMaskText ? 'masked-blur' : ''}">${escapeHtml(p.ipa)}</div>` : ''}
        ${p.reading ? `<div class="phrase-reading ${phraseMaskText ? 'masked-blur' : ''}">${escapeHtml(p.reading)}</div>` : ''}
        ${p.ko ? `<div class="phrase-ko ${phraseMaskKo ? 'masked-blur' : ''}">${escapeHtml(p.ko)}</div>` : ''}
      </div>
    `).join('');
  }

  function openPhrasesModal() {
    clearHandsFreeTimers();
    closeDrawer();
    renderPhrasesList();
    $('#phrasesModal').classList.remove('hidden');
  }

  function closePhrasesModal() {
    stopPhraseAutoPlay();
    $('#phrasesModal').classList.add('hidden');
  }

  function exportPhrasesCsv() {
    if (!savedPhrases.length) return;
    const esc = (v) => {
      let s = String(v || '');
      if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
      return `"${s.replace(/"/g, '""')}"`;
    };
    const header = 'Phrase,IPA,Reading,Meaning,Language,Source,SavedDate';
    const rows = savedPhrases.map((p) =>
      [p.text, p.ipa, p.reading, p.ko, p.lang, p.personaName, p.savedAt].map(esc).join(',')
    );
    const csv = '\uFEFF' + [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'haruka-saved-phrases.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('📥 내 표현장을 CSV로 내보냈어요');
  }

  function clearHandsFreeTimers() {
    clearTimeout(handsFreeSilenceTimer);
    handsFreeSilenceTimer = null;
    clearTimeout(handsFreeNextMicTimer);
    handsFreeNextMicTimer = null;
  }

  function canHandsFreeAutoListen(expectedConvKey) {
    if (!state.handsFree) return false;
    if (expectedConvKey && getActiveConversationKey() !== expectedConvKey) return false;
    if (userWantsRecording || sendingPersonaId || isTranscribing) return false;
    const modals = ['#settingsModal', '#modeDrawer', '#profileModal', '#phrasesModal'];
    return modals.every((sel) => {
      const el = $(sel);
      return !el || el.classList.contains('hidden');
    });
  }

  function scheduleHandsFreeMic(expectedConvKey, delayMs = 380) {
    clearTimeout(handsFreeNextMicTimer);
    handsFreeNextMicTimer = setTimeout(() => {
      handsFreeNextMicTimer = null;
      if (canHandsFreeAutoListen(expectedConvKey)) {
        startMic({ fromHandsFree: true });
      }
    }, delayMs);
  }

  const $ = (sel) => document.querySelector(sel);

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  let toastTimer = null;
  let toastHideTimer = null;
  function showToast(msg, ms = 3000) {
    const el = $('#toast');
    if (!el) return;
    const holdMs = Math.min(3500, Math.max(1600, Number(ms) || 3000));
    el.textContent = msg;
    el.classList.remove('hidden', 'fading');
    clearTimeout(toastTimer);
    clearTimeout(toastHideTimer);
    toastTimer = setTimeout(() => {
      el.classList.add('fading');
      toastHideTimer = setTimeout(() => el.classList.add('hidden'), 450);
    }, holdMs);
  }

  function getPersonas(lang = state.lang) {
    return DATA_BY_LANG[lang] || DATA_BY_LANG.ja;
  }

  function getPersona(id = state.activePersonaId, lang = state.lang) {
    const list = getPersonas(lang);
    return list.find((p) => p.id === id) || list[0];
  }

  function syncActivePersonaForLang(lang = state.lang) {
    const list = getPersonas(lang);
    if (!list.some((p) => p.id === state.activePersonaId)) {
      const remembered = state.activePersonaByLang[lang];
      state.activePersonaId = list.some((p) => p.id === remembered) ? remembered : list[0].id;
    }
    state.activePersonaByLang[lang] = state.activePersonaId;
  }

  function cancelInFlightChat() {
    if (chatAbortController) {
      try { chatAbortController.abort(); } catch (_) {}
      chatAbortController = null;
    }
    if (coachAbortController) {
      try { coachAbortController.abort(); } catch (_) {}
      coachAbortController = null;
    }
    sendingPersonaId = null;
    isTranscribing = false;
    updateMicButtons();
  }

  function sanitizeLocalConversations(convs) {
    if (!convs || typeof convs !== 'object' || Array.isArray(convs)) return {};
    const out = {};
    for (const [k, arr] of Object.entries(convs)) {
      if (!Array.isArray(arr)) continue;
      const clean = [];
      for (const m of arr) {
        if (!m || typeof m !== 'object') continue;
        if (m.role === 'user') {
          const text = String(m.text || '').trim();
          if (!text) continue;
          if (clean.length > 0 && clean[clean.length - 1].role === 'user') {
            clean[clean.length - 1] = { role: 'user', text, check: m.check || null };
          } else {
            clean.push({ role: 'user', text, check: m.check || null });
          }
        } else if (m.role === 'ai') {
          const jp = String(m.jp || '').trim();
          if (!jp) continue;
          clean.push({
            role: 'ai',
            jp,
            ipa: String(m.ipa || '').trim(),
            reading: String(m.reading || '').trim(),
            ko: String(m.ko || '').trim(),
            metaTag: String(m.metaTag || '').trim(),
            crisisCategory: String(m.crisisCategory || '').trim(),
            crisisMission: String(m.crisisMission || '').trim(),
            tmiCode: String(m.tmiCode || '').trim(),
            tmiCountry: String(m.tmiCountry || '').trim(),
            tmiTitle: String(m.tmiTitle || '').trim(),
            suggestions: Array.isArray(m.suggestions) ? m.suggestions.filter(Boolean).slice(0, 3) : []
          });
        }
      }
      while (clean.length > 0 && clean[clean.length - 1].role === 'user') {
        clean.pop();
      }
      if (clean.length > 0) out[k] = clean;
    }
    return out;
  }

  function getActiveConversationKey() {
    if (state.mode === 'opic') return 'opic_coach_eva';
    if (state.mode === 'dating') return `dating_${state.lang}`;
    if (state.mode === 'crisis') return `crisis_${state.lang}`;
    if (state.mode === 'tmi') return `tmi_${state.lang}`;
    syncActivePersonaForLang(state.lang);
    return state.activePersonaId;
  }

  function getActivePersonaObj() {
    if (state.mode === 'opic') return OPIC_PERSONA;
    if (state.mode === 'dating') return DATING_PERSONA;
    if (state.mode === 'crisis') return CRISIS_PERSONA;
    if (state.mode === 'tmi') return TMI_PERSONA;
    return getPersona(state.activePersonaId, state.lang);
  }

  function getMessages(convKey = getActiveConversationKey(), lang = state.lang) {
    if (!state.conversations[convKey] || state.conversations[convKey].length === 0) {
      state.conversations[convKey] = [buildDefaultOpening(convKey, lang)];
    }
    return state.conversations[convKey];
  }

  // ---------- TTS (Race-Condition Proof: VOICEVOX -> Google TTS -> Browser) ----------
  let isAudioPaused = false;

  let audioIslandHideTimer = null;
  let lastAudioStateMode = 'idle';

  function dockAudioIslandToLastAi() {
    const bar = $('#audioCtrlBar');
    if (!bar) return;
    const aiMsgs = document.querySelectorAll('#chatMessages .msg.ai');
    const lastAi = aiMsgs.length ? aiMsgs[aiMsgs.length - 1] : null;
    if (lastAi) {
      bar.classList.add('inline-ai-island');
      lastAi.appendChild(bar);
    } else {
      bar.classList.remove('inline-ai-island');
      document.querySelector('.app')?.appendChild(bar);
    }
  }

  function syncAudioControlBar(stateMode) {
    const bar = $('#audioCtrlBar');
    const st = $('#audioCtrlStatus');
    const btnPause = $('#btnAudioPause');
    lastAudioStateMode = stateMode || 'idle';
    if (!bar) return;
    clearTimeout(audioIslandHideTimer);
    if (stateMode === 'playing' || stateMode === 'paused') {
      isAudioPaused = stateMode === 'paused';
      dockAudioIslandToLastAi();
      bar.classList.remove('hidden');
      requestAnimationFrame(() => bar.classList.add('island-open'));
      if (st) st.textContent = stateMode === 'playing' ? '🔊 재생 중' : '⏸ 일시정지됨';
      if (btnPause) btnPause.textContent = stateMode === 'playing' ? '⏸ 일시정지' : '▶ 이어듣기';
    } else {
      isAudioPaused = false;
      bar.classList.remove('island-open');
      audioIslandHideTimer = setTimeout(() => {
        if (lastAudioStateMode === 'idle') bar.classList.add('hidden');
      }, 300);
    }
  }

  function togglePauseResumeAudio() {
    if (currentAudio) {
      if (currentAudio.paused) {
        currentAudio.play().catch(() => {});
        document.body.classList.add('ai-speaking');
        syncAudioControlBar('playing');
      } else {
        currentAudio.pause();
        document.body.classList.remove('ai-speaking');
        syncAudioControlBar('paused');
      }
      return;
    }
    if ('speechSynthesis' in window && (window.speechSynthesis.speaking || window.speechSynthesis.paused)) {
      if (window.speechSynthesis.paused || isAudioPaused) {
        try { window.speechSynthesis.resume(); } catch (_) {}
        document.body.classList.add('ai-speaking');
        syncAudioControlBar('playing');
      } else {
        try { window.speechSynthesis.pause(); } catch (_) {}
        document.body.classList.remove('ai-speaking');
        syncAudioControlBar('paused');
      }
    }
  }

  function stopAudio() {
    speakSeq += 1;
    document.body.classList.remove('ai-speaking');
    syncAudioControlBar('hidden');
    if (ttsAbortController) {
      try { ttsAbortController.abort(); } catch (_) {}
      ttsAbortController = null;
    }
    if (currentAudio) {
      try { currentAudio.pause(); } catch (_) {}
      currentAudio = null;
    }
    if (currentAudioUrl) {
      URL.revokeObjectURL(currentAudioUrl);
      currentAudioUrl = null;
    }
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
  }

  function resolvePersonaVoice(targetPersona, targetLang) {
    const byLangVoice = targetPersona?.edgeVoiceByLang?.[targetLang];
    const defaultVoiceMap = {
      ja: 'ja-JP-NanamiNeural',
      en: 'en-US-AndrewNeural',
      zh: 'zh-CN-XiaoxiaoNeural',
      es: 'es-ES-ElviraNeural',
      ko: 'ko-KR-SunHiNeural'
    };
    const defaultEdgeVoice = defaultVoiceMap[targetLang] || 'ja-JP-NanamiNeural';
    const rawVoice = byLangVoice || targetPersona?.edgeVoice || '';
    const edgeVoice = (rawVoice && rawVoice.startsWith(`${targetLang}-`)) ? rawVoice : defaultEdgeVoice;
    const rawPitch = targetPersona?.edgePitchByLang?.[targetLang] ?? targetPersona?.edgePitch ?? 0;
    const edgePitch = (edgeVoice === rawVoice && Number.isFinite(Number(rawPitch))) ? Number(rawPitch) : 0;
    return { edgeVoice, edgePitch };
  }

  const ROLE_CADENCE_MAP = {
    teacher: 1.00,
    buddy: 1.02,
    boss: 1.04,
    bf: 1.06,
    gf: 1.10,
    debate: 1.11,
    travel: 1.12,
    staff: 1.14
  };

  function getPersonaNaturalRate(targetPersona) {
    if (Number.isFinite(Number(targetPersona?.voiceRate))) return Number(targetPersona.voiceRate);
    return ROLE_CADENCE_MAP[targetPersona?.roleKey] || 1.0;
  }

  function buildTtsUrl(cleanText, personaOverride = null, langOverride = null, rateOverride = null) {
    const targetPersona = personaOverride || getActivePersonaObj();
    const personaCadence = getPersonaNaturalRate(targetPersona);
    const userRate = Number(config.speechRate) || 1.0;
    const baseRate = rateOverride !== null ? Number(rateOverride) : (userRate * personaCadence);
    const rate = Math.min(1.4, Math.max(0.75, baseRate || 1.0));
    const targetLang = langOverride || (state.mode === 'opic' ? getCertExamLang() : state.lang) || 'ja';
    const certTeacherMap = { opic: 'en_teacher_emma', ielts: 'en_uk_teacher_eleanor', jlpt: 'teacher_haruka', hskk: 'zh_teacher_mei', dele: 'es_teacher_elena', topik: 'ko_teacher_seoyeon' };
    const effectivePersona = (!personaOverride && state.mode === 'opic')
      ? (getPersona(certTeacherMap[state.certExam || 'opic'], targetLang) || targetPersona)
      : targetPersona;
    const speaker = effectivePersona.voicevoxSpeaker ?? 2;
    const { edgeVoice, edgePitch } = resolvePersonaVoice(effectivePersona, targetLang);
    const qwenVoice = effectivePersona?.qwenVoice || '';
    const { isIOS, isSafari } = isAppleWebKit();
    const fmt = (isIOS || isSafari) ? 'wav' : 'ogg';
    return {
      url: `/api/tts?lang=${targetLang}&fmt=${fmt}&text=${encodeURIComponent(cleanText)}&speaker=${speaker}&voice=${encodeURIComponent(edgeVoice)}&qwenVoice=${encodeURIComponent(qwenVoice)}&pitch=${edgePitch}&rate=${rate.toFixed(2)}`,
      rate,
      personaCadence,
      targetLang
    };
  }

  function prefetchTts(text, personaOverride = null, langOverride = null) {
    const clean = String(text || '').trim();
    if (!clean) return;
    const { url } = buildTtsUrl(clean, personaOverride, langOverride);
    fetch(url).catch(() => {});
  }

  async function speak(text, personaOverride = null, langOverride = null, onComplete = null, rateOverride = null) {
    const clean = String(text || '').trim();
    if (!clean) {
      if (typeof onComplete === 'function') onComplete();
      return;
    }
    stopAudio();
    const mySeq = speakSeq;
    const { url: ttsUrl, rate, personaCadence, targetLang } = buildTtsUrl(clean, personaOverride, langOverride, rateOverride);
    const controller = new AbortController();
    ttsAbortController = controller;
    let doneCalled = false;
    const notifyDone = () => {
      if (doneCalled || mySeq !== speakSeq) return;
      doneCalled = true;
      document.body.classList.remove('ai-speaking');
      syncAudioControlBar('hidden');
      if (typeof onComplete === 'function') onComplete();
    };

    try {
      document.body.classList.add('ai-speaking');
      syncAudioControlBar('playing');
      const resp = await fetch(ttsUrl, { signal: controller.signal });
      if (mySeq !== speakSeq) return;
      if (!resp.ok) throw new Error('tts');
      const engine = resp.headers.get('X-TTS-Engine') || 'google';
      const blob = await resp.blob();
      if (mySeq !== speakSeq) return;

      const url = URL.createObjectURL(blob);
      currentAudioUrl = url;
      const audio = new Audio(url);
      currentAudio = audio;
      audio.preservesPitch = true;
      // Google/Edge already synthesize at persona speakingRate; apply subtle cadence on Qwen WAV so every Chinese persona feels distinct too
      audio.playbackRate = rateOverride !== null
        ? rate
        : (engine === 'qwen' ? Math.min(1.16, Math.max(1.0, personaCadence || 1.06)) : 1.0);
      const cleanup = () => {
        if (currentAudioUrl === url) {
          URL.revokeObjectURL(url);
          currentAudioUrl = null;
        }
        if (currentAudio === audio) currentAudio = null;
      };
      audio.onended = () => {
        cleanup();
        notifyDone();
      };
      audio.onerror = () => {
        cleanup();
        notifyDone();
      };
      await audio.play();
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      if (mySeq !== speakSeq) return;
      if ('speechSynthesis' in window) {
        try {
          const u = new SpeechSynthesisUtterance(clean);
          const bcpMap = { ja: 'ja-JP', en: 'en-US', zh: 'zh-CN', es: 'es-ES', ko: 'ko-KR' };
          u.lang = bcpMap[targetLang] || 'ja-JP';
          u.rate = rate;
          u.onend = notifyDone;
          u.onerror = notifyDone;
          window.speechSynthesis.speak(u);
          return;
        } catch (_) {}
      }
      notifyDone();
    }
  }

  // ---------- Persistence (Per-Browser localStorage so each friend has private chats & API key) ----------
  function readLocalJson(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function writeLocalJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {}
  }

  async function loadAll() {
    const localState = readLocalJson(LS_STATE_KEY);
    const localCfg = readLocalJson(LS_CONFIG_KEY);

    if (localState) {
      if (['free', 'opic', 'crisis', 'tmi'].includes(localState.mode)) state.mode = localState.mode;
      if (['ALL', 'IM', 'IH', 'AL'].includes(localState.opicGrade)) state.opicGrade = localState.opicGrade;
      if (['ALL', 'jp', 'us', 'eu', 'au', 'cn'].includes(localState.tmiRegion)) state.tmiRegion = localState.tmiRegion;
      if (['ja', 'en', 'zh', 'es', 'ko'].includes(localState.lang)) state.lang = localState.lang;
      if (['ja', 'en', 'zh', 'es', 'ko'].includes(localState.userSpeakLang)) {
        state.userSpeakLang = localState.userSpeakLang;
      } else {
        state.userSpeakLang = state.lang;
      }
      if (['auto', 'ko', 'ja', 'en', 'zh', 'es'].includes(localState.uiLang)) state.uiLang = localState.uiLang;
      if (['beginner', 'intermediate', 'native'].includes(localState.level)) state.level = localState.level;
      if (localState.activePersonaByLang && typeof localState.activePersonaByLang === 'object') {
        state.activePersonaByLang = { ...state.activePersonaByLang, ...localState.activePersonaByLang };
      }
      const list = getPersonas(state.lang);
      const preferred = localState.activePersonaId || state.activePersonaByLang[state.lang];
      state.activePersonaId = list.some((p) => p.id === preferred) ? preferred : list[0].id;
      if (localState.autoSpeakMigratedV2) {
        if (typeof localState.autoSpeak === 'boolean') state.autoSpeak = localState.autoSpeak;
      } else {
        state.autoSpeak = true;
        state.autoSpeakMigratedV2 = true;
      }
      if (localState.voiceDefaultMigratedV3) {
        if (typeof localState.useAiVoice === 'boolean') state.useAiVoice = localState.useAiVoice;
      } else {
        state.useAiVoice = false;
        state.voiceDefaultMigratedV3 = true;
      }
      if (localState.voiceAutoSendMigratedV4) {
        if (typeof localState.voiceAutoSend === 'boolean') state.voiceAutoSend = localState.voiceAutoSend;
      } else {
        state.voiceAutoSend = true;
        state.voiceAutoSendMigratedV4 = true;
      }
      if (typeof localState.showUserReading === 'boolean') state.showUserReading = localState.showUserReading;
    if (typeof localState.showAiReading === 'boolean') state.showAiReading = localState.showAiReading;
      if (typeof localState.showTopicChips === 'boolean') state.showTopicChips = localState.showTopicChips;
      if (typeof localState.showMeaning === 'boolean') state.showMeaning = localState.showMeaning;
      if (typeof localState.blindListening === 'boolean') state.blindListening = localState.blindListening;
      if (typeof localState.handsFree === 'boolean') state.handsFree = localState.handsFree;
      if ([2, 3, 4, 5].includes(Number(localState.handsFreeSilenceSec))) {
        state.handsFreeSilenceSec = Number(localState.handsFreeSilenceSec);
      }
      if (localState.conversations && typeof localState.conversations === 'object') {
        state.conversations = sanitizeLocalConversations(localState.conversations);
      }
    }

    if (localCfg) {
      Object.assign(config, localCfg);
      if (!localCfg.speechRateMigratedV5 && Number(config.speechRate) === 1.15) {
        config.speechRate = 1.0;
        config.speechRateMigratedV5 = true;
        writeLocalJson(LS_CONFIG_KEY, config);
      }
      if (!VALID_MODELS.includes(config.model)) config.model = VALID_MODELS[0];
      config.hasApiKey = Boolean((config.apiKey || '').trim());
    }

    // Check server environment (cloud vs local); on local PC first visit, import existing data/ files once
    try {
      const cfgRes = await fetch('/api/config');
      if (cfgRes.ok) {
        const srvCfg = await cfgRes.json();
        config.isCloud = Boolean(srvCfg.isCloud);
        config.groqSttEnabled = Boolean(srvCfg.groqSttEnabled);
        config.googleTtsEnabled = Boolean(srvCfg.googleTtsEnabled);
        config.qwenTtsEnabled = Boolean(srvCfg.qwenTtsEnabled);
        if (!localCfg && !config.isCloud && srvCfg.apiKey) {
          config.apiKey = srvCfg.apiKey;
          config.model = VALID_MODELS.includes(srvCfg.model) ? srvCfg.model : VALID_MODELS[0];
          config.speechRate = Number(srvCfg.speechRate) || 1.15;
          config.voicevoxEnabled = srvCfg.voicevoxEnabled !== false;
          config.hasApiKey = true;
          writeLocalJson(LS_CONFIG_KEY, config);
        } else if (srvCfg.envConfigured) {
          config.hasApiKey = true;
          for (const k of Object.keys(state.conversations)) {
            state.conversations[k] = (state.conversations[k] || []).filter((m) => m.role !== 'notice');
          }
        }
      }
    } catch (_) {}
  }

  async function saveState() {
    writeLocalJson(LS_STATE_KEY, state);
  }

  // ---------- V2 3-Tier Long-Term Memory, Affinity, Vocab Mission, Onboarding & 10-Grade Trendline ----------
  let v2Memory = {
    onboarded: false,
    profile: { name: '', goal: '', likes: '', dislikes: '', notes: '' },
    interests: ['애니·영화', '카페·맛집', '면접·비즈니스'],
    episodes: [],
    affinityByPersona: {}
  };
  let v2Scores = [];
  let vocabCursor = 0;
  let activeMissionWords = [];
  let completedMissionWords = new Set();

  function loadV2Data() {
    const m = readLocalJson(LS_V2_MEMORY_KEY);
    if (m && typeof m === 'object') {
      v2Memory = {
        onboarded: Boolean(m.onboarded),
        profile: (m.profile && typeof m.profile === 'object')
          ? {
              name: String(m.profile.name || ''),
              goal: String(m.profile.goal || ''),
              likes: String(m.profile.likes || ''),
              dislikes: String(m.profile.dislikes || ''),
              notes: String(m.profile.notes || '')
            }
          : { name: '', goal: '', likes: '', dislikes: '', notes: '' },
        interests: Array.isArray(m.interests) ? m.interests : ['애니·영화', '카페·맛집', '면접·비즈니스'],
        episodes: Array.isArray(m.episodes) ? m.episodes : [],
        affinityByPersona: (m.affinityByPersona && typeof m.affinityByPersona === 'object') ? { ...m.affinityByPersona } : {}
      };
    }
    const sc = readLocalJson(LS_V2_SCORES_KEY);
    v2Scores = Array.isArray(sc) ? sc.slice(-60) : [];
    refreshMissionWordsForLang(state.mode === 'opic' ? getCertExamLang() : state.lang);
    updateMemoryBadge();
  }

  function saveV2Memory() {
    writeLocalJson(LS_V2_MEMORY_KEY, v2Memory);
    updateMemoryBadge();
  }

  function updateMemoryBadge() {
    const el = $('#memoryCountBadge');
    if (el) el.textContent = String(v2Memory.episodes.length + v2Memory.interests.length);
  }

  function getPersonaAffinityLevel(personaId) {
    const turns = Number(v2Memory.affinityByPersona?.[personaId]) || 0;
    const lv = Math.min(10, 1 + Math.floor(turns / 5));
    return { lv, turns };
  }

  function incrementPersonaAffinity(personaId, userText = '') {
    if (!personaId) return;
    if (!v2Memory.affinityByPersona) v2Memory.affinityByPersona = {};
    const prevTurns = Number(v2Memory.affinityByPersona[personaId]) || 0;
    const prevLv = Math.min(10, 1 + Math.floor(prevTurns / 5));
    const pObj = getPersona(personaId, state.lang);
    let bonus = 0;
    const lowTxt = String(userText || '').toLowerCase();
    if (lowTxt && Array.isArray(pObj?.lore?.likeTriggers)) {
      if (pObj.lore.likeTriggers.some((kw) => lowTxt.includes(String(kw).toLowerCase()))) {
        bonus = 2;
      }
    }
    const nextTurns = prevTurns + 1 + bonus;
    v2Memory.affinityByPersona[personaId] = nextTurns;
    saveV2Memory();
    const nextLv = Math.min(10, 1 + Math.floor(nextTurns / 5));
    if (pObj?.lore?.evolvesAtLv4 && prevLv < 4 && nextLv >= 4) {
      showToast(`🎉 ${pObj.shortLabel} 호감도 Lv.4 달성! 점원에서 찐친구(반말)로 업그레이드됐어요!`, 3800);
      window.HarukaUX?.playSound('heart');
      window.HarukaUX?.celebrate('heart');
      window.HarukaUX?.showCelebrationBanner(`${pObj.shortLabel} Lv.4 진화!`, '점원에서 찐친구 반말 모드 해금 💖', 'heart');
      renderHeader();
    } else if (nextLv > prevLv && [2, 3, 4, 5].includes(nextLv) && pObj?.lore) {
      const unlockNames = { 2: '성격 & 말버릇', 3: '요즘 가장 큰 고민', 4: '우리만의 서사', 5: '숨겨둔 비밀 스토리' };
      showToast(`🔓 [${pObj.shortLabel}] 프로필 블라인드 해제: ${unlockNames[nextLv]}!`, 3400);
      window.HarukaUX?.showCelebrationBanner(`친밀도 Lv.${nextLv} 달성!`, `${pObj.shortLabel} · ${unlockNames[nextLv]} 해금`, 'heart');
    } else if (bonus > 0) {
      showToast(`💖 ${pObj.shortLabel} 취향 저격! 호감도 보너스 +${bonus}`, 2400);
    }
  }

  function buildMemoryContextString(userText = '', personaId = state.activePersonaId) {
    const parts = [];
    // Tier 1: Core user profile
    if (v2Memory.profile?.name) parts.push(`User Name: ${v2Memory.profile.name}`);
    if (v2Memory.profile?.goal) parts.push(`User Goal: ${v2Memory.profile.goal}`);
    if (v2Memory.profile?.likes) parts.push(`Likes/Hobbies: ${v2Memory.profile.likes}`);
    if (v2Memory.profile?.dislikes) parts.push(`Dislikes/Avoid: ${v2Memory.profile.dislikes}`);
    if (v2Memory.profile?.notes) parts.push(`Extra Note: ${v2Memory.profile.notes}`);
    if (v2Memory.interests.length) parts.push(`Interests: ${v2Memory.interests.join(', ')}`);
    // Tier 3: Relationship affinity + Progressive Blind-Unlock Visual-Novel Lore (Anti-Spoiler!)
    const aff = getPersonaAffinityLevel(personaId);
    const pObj = getPersona(personaId, state.lang);
    if (aff.turns > 0) parts.push(`Relationship with you: Lv.${aff.lv} (${aff.turns} turns)`);
    if (pObj?.lore) {
      const L = pObj.lore;
      const st = L.stageTones || {};
      const stageRule = aff.lv >= 9 ? st.max : (aff.lv >= 6 ? st.high : (aff.lv >= (L.evolvesAtLv4 ? 4 : 3) ? st.mid : st.low));
      if (stageRule) parts.push(`Active Tone Stage: ${stageRule}`);
      if (aff.lv >= 2 && L.quirks) parts.push(`Unlocked Quirks: ${L.quirks}`);
      if (aff.lv >= 3 && L.currentArc) parts.push(`Unlocked Worry/Arc: ${L.currentArc}`);
      if (aff.lv >= 4 && L.backstory) parts.push(`Unlocked Backstory: ${L.backstory}`);
      if (aff.lv >= 5 && L.secret) {
        parts.push(`Unlocked Lv.5 Secret: ${L.secret}`);
      } else {
        parts.push(`MYSTERY RULE: Do NOT reveal deep personal secrets or private backstory yet (current Lv.${aff.lv} < 5). If the user directly asks for your secrets, playfully tease and keep it mysterious ("아직 비밀~ 좀 더 친해지면 알려줄게!").`);
      }
    }
    // Tier 2: 2 most recent + up to 3 keyword-recalled past episodes
    const latest = v2Memory.episodes.slice(0, 2);
    const words = String(userText || '').toLowerCase().split(/[\s,.!?。、！？]+/).filter((w) => w.length >= 2);
    const matched = v2Memory.episodes.slice(2).filter((ep) => {
      const low = String(ep.text || '').toLowerCase();
      return words.some((w) => low.includes(w));
    }).slice(0, 3);
    for (const ep of [...latest, ...matched]) {
      parts.push(`[${ep.date}] ${ep.text}`);
    }
    return parts.join('\n').slice(0, 900);
  }

  function recordNewMemory(memText) {
    const clean = String(memText || '').trim();
    if (!clean || clean.length < 4) return;
    if (v2Memory.episodes.some((e) => e.text === clean)) return;
    v2Memory.episodes.unshift({
      id: `m_${Date.now()}`,
      date: getLocalDateKey(0),
      text: clean
    });
    if (v2Memory.episodes.length > 100) v2Memory.episodes = v2Memory.episodes.slice(0, 100);
    saveV2Memory();
    showToast(`🧠 기억했어요: ${clean}`, 2600);
  }

  function recordFluencyScore(score10) {
    const s = Number(score10);
    if (!Number.isFinite(s) || s < 1 || s > 10) return;
    v2Scores.push({ date: getLocalDateKey(0), score: Number(s.toFixed(1)) });
    if (v2Scores.length > 60) v2Scores = v2Scores.slice(-60);
    writeLocalJson(LS_V2_SCORES_KEY, v2Scores);
  }

  function refreshMissionWordsForLang() {
    activeMissionWords = [];
    completedMissionWords = new Set();
  }

  function checkMissionWordHit(utterance) {
    if (!activeMissionWords.length) return;
    const lower = String(utterance || '').toLowerCase();
    let newlyDone = 0;
    for (const w of activeMissionWords) {
      if (!completedMissionWords.has(w) && lower.includes(w.toLowerCase())) {
        completedMissionWords.add(w);
        newlyDone += 1;
      }
    }
    if (newlyDone > 0) {
      markRoutineStep('vocab');
      showToast(`🎯 목표 단어 사용 성공! (${completedMissionWords.size}/${activeMissionWords.length})`);
    }
  }

  function renderOnboardingBubbles() {
    const grid = $('#onboardingBubbles');
    if (grid) {
      grid.innerHTML = ONBOARDING_TOPICS.map((topic) => {
        const sel = v2Memory.interests.includes(topic);
        return `<button class="onb-bubble ${sel ? 'selected' : ''}" data-onb-topic="${escapeHtml(topic)}" type="button"><span>${escapeHtml(topic)}</span>${sel ? '<span>✓</span>' : ''}</button>`;
      }).join('');
    }
    const btn = $('#btnFinishOnboarding');
    if (btn) btn.textContent = `기억 저장하고 시작하기 (${v2Memory.interests.length}개 선택됨) →`;
  }

  function openOnboardingModal() {
    closeDrawer();
    const nEl = $('#onbInputName');
    const gEl = $('#onbInputGoal');
    if (nEl) nEl.value = v2Memory.profile?.name || '';
    if (gEl) gEl.value = v2Memory.profile?.goal || '';
    renderOnboardingBubbles();
    $('#onboardingModal').classList.remove('hidden');
  }

  function closeOnboardingModal(saveProfile = true) {
    if (saveProfile) {
      const nVal = String($('#onbInputName')?.value || '').trim().slice(0, 30);
      const gVal = String($('#onbInputGoal')?.value || '').trim().slice(0, 80);
      if (nVal || gVal) {
        v2Memory.profile = { ...v2Memory.profile, name: nVal || v2Memory.profile.name, goal: gVal || v2Memory.profile.goal };
      }
    }
    v2Memory.onboarded = true;
    saveV2Memory();
    $('#onboardingModal').classList.add('hidden');
  }

  const CERT_FILTERS_BY_LANG = {
    ja: ['전체', '🔥 슬랭/유행어', 'JLPT N5', 'JLPT N4', 'JLPT N3', 'JLPT N2', 'JLPT N1', '생활회화', '오답'],
    en: ['전체', '🔥 슬랭/유행어', 'NGSL', 'TOEIC', 'OPIc/IELTS', '비즈니스', 'Daily', '오답'],
    zh: ['전체', '🔥 슬랭/유행어', 'HSK 1~2', 'HSK 3', 'HSK 4', 'HSK 5', 'HSK 6', '오답'],
    es: ['전체', '🔥 슬랭/유행어', 'DELE A1', 'DELE A2', 'DELE B1', 'DELE B2', 'DELE C1', '오답'],
    ko: ['전체', '🔥 슬랭/유행어', 'TOPIK 1~2', 'TOPIK 3~4', 'TOPIK 5~6', '생활회화', '오답']
  };
  let vocabViewLang = 'ja';
  let vocabCertFilter = '전체';
  let vocabViewMode = 'card';
  let vocabMask = { word: false, meaning: false, reading: false };
  let vocabAutoRunning = false;
  const LS_VOCAB_SRS_KEY = 'haruka_v2_vocab_srs';
  const LS_ANKI_KEY = 'haruka_v2_anki_v1';
  let vocabSrsMap = readLocalJson(LS_VOCAB_SRS_KEY) || {};
  let ankiCardStore = readLocalJson(LS_ANKI_KEY) || {};
  let vocabAnkiFilter = 'all'; // 'all' | 'due' | 'new' | 'unknown' | 'known' | 'mastered'
  let ankiAnswerRevealed = false;

  // Migrate any legacy 3-state ratings into Anki SM-2/FSRS store once
  for (const [id, legacyVal] of Object.entries(vocabSrsMap)) {
    if (!ankiCardStore[id] && typeof legacyVal === 'string') {
      ankiCardStore[id] = {
        state: legacyVal === 'again' ? 'unknown' : (legacyVal === 'easy' ? 'mastered' : 'known'),
        ease: 2.5,
        intervalDays: legacyVal === 'easy' ? 7 : (legacyVal === 'good' ? 1 : 0.007),
        reps: legacyVal === 'again' ? 0 : 1,
        lapses: legacyVal === 'again' ? 1 : 0,
        dueAt: Date.now() + (legacyVal === 'easy' ? 7 : (legacyVal === 'good' ? 1 : 0)) * 86400000,
        lastRating: legacyVal
      };
    }
  }

  function getAnkiCard(id) {
    return ankiCardStore[id] || { state: 'new', ease: 2.5, intervalDays: 0, reps: 0, lapses: 0, dueAt: 0, lastRating: '' };
  }

  function computeAnkiNext(card, rating) {
    const prev = card || { state: 'new', ease: 2.5, intervalDays: 0, reps: 0, lapses: 0, dueAt: 0 };
    const ease = Number(prev.ease) || 2.5;
    const reps = Number(prev.reps) || 0;
    const iv = Number(prev.intervalDays) || 0;
    let nextEase = ease;
    let nextIv = iv;
    let nextReps = reps;
    let nextLapses = Number(prev.lapses) || 0;
    let nextState = 'known';

    if (rating === 'again') {
      nextIv = 0.007; // 10 min lapse
      nextReps = 0;
      nextLapses += 1;
      nextEase = Math.max(1.3, Number((ease - 0.2).toFixed(2)));
      nextState = 'unknown';
    } else if (rating === 'hard') {
      nextIv = reps === 0 ? 0.5 : Math.max(1, Number((iv * 1.2).toFixed(1)));
      nextEase = Math.max(1.3, Number((ease - 0.15).toFixed(2)));
      nextState = 'unknown';
    } else if (rating === 'good') {
      nextIv = reps === 0 ? 1 : (reps === 1 ? 3 : Math.max(4, Math.round(iv * ease)));
      nextReps = reps + 1;
      nextState = nextIv >= 7 ? 'mastered' : 'known';
    } else { // 'easy'
      nextIv = reps === 0 ? 4 : Math.max(7, Math.round(iv * ease * 1.35));
      nextReps = reps + 1;
      nextEase = Math.min(3.2, Number((ease + 0.15).toFixed(2)));
      nextState = 'mastered';
    }
    return {
      state: nextState,
      ease: nextEase,
      intervalDays: nextIv,
      reps: nextReps,
      lapses: nextLapses,
      dueAt: Date.now() + Math.round(nextIv * 86400000),
      lastRating: rating
    };
  }

  function formatAnkiInterval(days) {
    if (days < 0.04) return '10분';
    if (days < 1) return `${Math.max(1, Math.round(days * 24))}시간`;
    if (days < 30) return `${Math.round(days)}일`;
    return `${(days / 30).toFixed(1)}개월`;
  }

  function getAnkiStatusMeta(card) {
    const now = Date.now();
    if (!card || card.state === 'new') return { cls: 'new', label: '🔵 새 단어' };
    if (card.state === 'unknown') return { cls: 'unknown', label: card.lastRating === 'hard' ? '🟠 어려움' : '🔴 모름' };
    if (card.state === 'mastered') {
      const rem = card.dueAt > now ? ` · ${formatAnkiInterval((card.dueAt - now) / 86400000)}` : ' · 복습필요';
      return { cls: 'mastered', label: `🏆 외움${rem}` };
    }
    const rem = card.dueAt > now ? ` · ${formatAnkiInterval((card.dueAt - now) / 86400000)}` : ' · 복습필요';
    return { cls: 'known', label: `🟢 안다${rem}` };
  }

  function stopVocabAutoPlay() {
    vocabAutoRunning = false;
    stopAudio();
    const btn = $('#btnToggleVocabAuto');
    if (btn) btn.textContent = '▶ 자동 연속 듣기 시작';
  }

  const vocabFileCache = {};
  let vocabListLimit = 80;

  async function ensureVocabLangLoaded(lang) {
    if (window.HarukaLangEngine && Array.isArray(VOCAB_BY_LANG[lang])) {
      window.HarukaLangEngine.indexVocabDeck(lang, VOCAB_BY_LANG[lang]);
    }
    if (vocabFileCache[lang]) return vocabFileCache[lang];
    try {
      const r = await fetch(`/data/vocab-${lang}.json`);
      if (r.ok) {
        const arr = await r.json();
        if (Array.isArray(arr)) {
          vocabFileCache[lang] = arr;
          window.HarukaLangEngine?.indexVocabDeck(lang, arr);
          return arr;
        }
      }
    } catch (_) {}
    vocabFileCache[lang] = [];
    return [];
  }

  function getBaseVocabDeckForCert() {
    const base = VOCAB_BY_LANG[vocabViewLang] || VOCAB_BY_LANG.ja || [];
    const extra = vocabFileCache[vocabViewLang] || [];
    const raw = extra.length ? [...base, ...extra] : base;
    return raw.filter((item) => {
      if (vocabCertFilter === '오답') {
        const st = getAnkiCard(item.id).state;
        return st === 'unknown';
      }
      if (vocabCertFilter !== '전체') {
        const lvl = String(item.level || '').toLowerCase();
        const f = vocabCertFilter.toLowerCase();
        if (!lvl.includes(f) && !(f === 'opic/ielts' && (lvl.includes('opic') || lvl.includes('ielts')))) return false;
      }
      return true;
    });
  }

  function updateAnkiStatusCounts() {
    const certDeck = getBaseVocabDeckForCert();
    const now = Date.now();
    let due = 0, nw = 0, unk = 0, knw = 0, mas = 0;
    for (const item of certDeck) {
      const c = getAnkiCard(item.id);
      if (c.state === 'new') nw += 1;
      else if (c.state === 'unknown') { unk += 1; if (c.dueAt <= now) due += 1; }
      else if (c.state === 'mastered') { mas += 1; if (c.dueAt <= now) due += 1; }
      else { knw += 1; if (c.dueAt <= now) due += 1; }
    }
    const setCnt = (sel, val) => {
      const el = $(sel);
      if (!el) return;
      if (window.HarukaMotion13?.animateNumber) window.HarukaMotion13.animateNumber(el, val);
      else el.textContent = String(val);
    };
    setCnt('#ankiCntAll', certDeck.length);
    setCnt('#ankiCntDue', due);
    setCnt('#ankiCntNew', nw);
    setCnt('#ankiCntUnknown', unk);
    setCnt('#ankiCntKnown', knw);
    setCnt('#ankiCntMastered', mas);
    document.querySelectorAll('#ankiStatusBar .anki-stat-pill').forEach((b) => {
      b.classList.toggle('active', b.dataset.ankiFilter === vocabAnkiFilter);
    });
    requestAnimationFrame(() => window.HarukaMotion13?.syncTabIndicator($('#ankiStatusBar')));
  }

  function getFilteredVocabDeck() {
    const certDeck = getBaseVocabDeckForCert();
    const q = String($('#vocabSearch')?.value || '').trim().toLowerCase();
    const now = Date.now();
    return certDeck.filter((item) => {
      const c = getAnkiCard(item.id);
      if (vocabAnkiFilter === 'due') {
        if (c.state === 'new' || c.dueAt > now) return false;
      } else if (vocabAnkiFilter === 'new') {
        if (c.state !== 'new') return false;
      } else if (vocabAnkiFilter === 'unknown') {
        if (c.state !== 'unknown') return false;
      } else if (vocabAnkiFilter === 'known') {
        if (c.state !== 'known') return false;
      } else if (vocabAnkiFilter === 'mastered') {
        if (c.state !== 'mastered') return false;
      }
      if (!q) return true;
      return `${item.word} ${item.reading} ${item.meaning}`.toLowerCase().includes(q);
    });
  }

  function renderVocabCertTabs() {
    const wrap = $('#vocabCertTabs');
    if (!wrap) return;
    const chips = CERT_FILTERS_BY_LANG[vocabViewLang] || ['전체', '오답'];
    if (!chips.includes(vocabCertFilter)) vocabCertFilter = '전체';
    wrap.innerHTML = chips.map((c) => `
      <button class="wb-cert-chip ${c === vocabCertFilter ? 'active' : ''}" data-vcert="${escapeHtml(c)}" type="button">${escapeHtml(c)}</button>
    `).join('');
  }

  function renderVocabList() {
    const listEl = $('#vocabFullList');
    if (!listEl) return;
    const deck = getFilteredVocabDeck();
    if (!deck.length) {
      listEl.innerHTML = `<div class="phrase-empty">이 급수/조건에 등록된 단어가 아직 없어요.<br/>다른 급수를 선택하거나 단어를 더 추가해 보세요!</div>`;
      return;
    }
    const slice = deck.slice(0, vocabListLimit);
    const moreHtml = deck.length > vocabListLimit
      ? `<button class="quiet-btn" id="btnVocabLoadMore" style="width:100%;padding:12px;margin-top:6px;" type="button">더 보기 (${slice.length} / ${deck.length}단어)</button>`
      : `<div class="vv-note" style="text-align:center;padding:8px 0;">총 ${deck.length}단어</div>`;
    listEl.innerHTML = slice.map((item) => {
      const card = getAnkiCard(item.id);
      const meta = getAnkiStatusMeta(card);
      return `
      <div class="wb-row">
        <div class="wb-row-main">
          <div class="wb-row-top">
            <span class="wb-row-word ${vocabMask.word ? 'masked-blur' : ''}">${escapeHtml(item.word)}</span>
            <span class="wb-row-lvl">${escapeHtml(item.level || vocabViewLang.toUpperCase())}</span>
            <span class="wb-anki-tag ${meta.cls}">${escapeHtml(meta.label)}</span>
          </div>
          <div class="wb-row-reading ${vocabMask.reading ? 'masked-blur' : ''}">${escapeHtml(item.reading || '')}</div>
          <div class="wb-row-meaning ${vocabMask.meaning ? 'masked-blur' : ''}">${escapeHtml(item.meaning || '')}</div>
        </div>
        <div class="wb-row-actions">
          <button class="quiet-btn btn-wb-speak" data-word="${escapeHtml(item.word)}" type="button" title="듣기">🔊</button>
          ${card.state !== 'new' ? `<button class="quiet-btn btn-wb-reset-anki" data-anki-reset="${escapeHtml(item.id)}" type="button" title="새 단어로 초기화">↺</button>` : ''}
        </div>
      </div>
    `;
    }).join('') + moreHtml;
  }

  function renderVocabCard() {
    document.querySelectorAll('#vocabLangTabs .wb-tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.vlang === vocabViewLang);
    });
    document.querySelectorAll('#vocabModeTabs .wb-mode-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.vmode === vocabViewMode);
    });
    renderVocabCertTabs();
    updateAnkiStatusCounts();
    $('#vocabCardPanel')?.classList.toggle('hidden', vocabViewMode !== 'card');
    $('#vocabListPanel')?.classList.toggle('hidden', vocabViewMode !== 'list');
    $('#vocabAutoPanel')?.classList.toggle('hidden', vocabViewMode !== 'auto');

    if (vocabViewMode === 'list') {
      renderVocabList();
      return;
    }
    const deck = getFilteredVocabDeck();
    if (!deck.length) {
      $('#vocabDeckBadge').textContent = vocabCertFilter;
      if ($('#vocabAnkiStateBadge')) $('#vocabAnkiStateBadge').textContent = '완료 ✓';
      $('#vocabCounter').textContent = '0 / 0';
      $('#vocabWord').textContent = vocabAnkiFilter === 'due' ? '오늘 복습 완료! 🎉' : '해당 단어 없음';
      $('#vocabReading').textContent = '다른 상태 탭(전체 / 새 단어 / 모름 / 안다 / 외움)을 선택해 보세요.';
      $('#vocabExMain').textContent = '';
      $('#vocabExKo').textContent = '';
      $('#btnAnkiReveal')?.classList.add('hidden');
      $('#vocabAnswerWrap')?.classList.remove('hidden');
      $('#ankiRatingRow')?.classList.add('hidden');
      return;
    }
    const item = deck[vocabCursor % deck.length];
    const card = getAnkiCard(item.id);
    const meta = getAnkiStatusMeta(card);
    $('#vocabDeckBadge').textContent = item.level || vocabViewLang.toUpperCase();
    if ($('#vocabAnkiStateBadge')) $('#vocabAnkiStateBadge').textContent = meta.label;
    $('#vocabCounter').textContent = `${(vocabCursor % deck.length) + 1} / ${deck.length}`;
    $('#vocabWord').textContent = item.word;
    const rd = item.reading || window.HarukaLangEngine?.generateLocalReading(item.word, vocabViewLang) || '';
    $('#vocabReading').textContent = rd ? `${rd} · ${item.meaning}` : (item.meaning || '');
    $('#vocabExMain').innerHTML = renderTappableText(item.example || '', vocabViewLang, item.example || '');
    $('#vocabExKo').textContent = item.exampleKo || '';

    // Update dynamic Anki next-interval labels on the 4 buttons
    if ($('#ankiIntAgain')) $('#ankiIntAgain').textContent = formatAnkiInterval(computeAnkiNext(card, 'again').intervalDays);
    if ($('#ankiIntHard')) $('#ankiIntHard').textContent = formatAnkiInterval(computeAnkiNext(card, 'hard').intervalDays);
    if ($('#ankiIntGood')) $('#ankiIntGood').textContent = formatAnkiInterval(computeAnkiNext(card, 'good').intervalDays);
    if ($('#ankiIntEasy')) $('#ankiIntEasy').textContent = formatAnkiInterval(computeAnkiNext(card, 'easy').intervalDays);

    $('#btnAnkiReveal')?.classList.toggle('hidden', ankiAnswerRevealed);
    $('#vocabAnswerWrap')?.classList.toggle('hidden', !ankiAnswerRevealed);
    $('#ankiRatingRow')?.classList.toggle('hidden', !ankiAnswerRevealed);
  }

  function openVocabModal() {
    closeDrawer();
    vocabViewLang = state.mode === 'opic' ? getCertExamLang() : (state.lang || 'ja');
    vocabCertFilter = '전체';
    vocabAnkiFilter = 'all';
    ankiAnswerRevealed = false;
    vocabCursor = 0;
    vocabListLimit = 80;
    renderVocabCard();
    $('#vocabModal').classList.remove('hidden');
    ensureVocabLangLoaded(vocabViewLang).then(() => renderVocabCard());
  }

  function openReportModal() {
    closeDrawer();
    const st = loadStreakData();
    const scores = Array.isArray(v2Scores) ? v2Scores.filter((x) => x && Number.isFinite(Number(x.score))) : [];
    const recent20 = scores.slice(-20);
    const cutoff7 = getLocalDateKey(-6);
    const cutoff30 = getLocalDateKey(-29);
    const weekScores = scores.filter((x) => String(x.date || '') >= cutoff7);
    const monthScores = scores.filter((x) => String(x.date || '') >= cutoff30);

    const calcAvg = (arr) => arr.length ? (arr.reduce((s, x) => s + Number(x.score), 0) / arr.length).toFixed(1) : '0.0';
    const avg20 = calcAvg(recent20);
    const avg7 = calcAvg(weekScores);
    const avg30 = calcAvg(monthScores);

    $('#reportAvgScore').textContent = `${avg20} / 10`;
    if (recent20.length >= 2) {
      const delta = (Number(recent20[recent20.length - 1].score) - Number(recent20[0].score)).toFixed(1);
      $('#reportDelta').textContent = `${Number(delta) >= 0 ? '+' : ''}${delta}점 (${recent20.length}턴)`;
    } else if (recent20.length === 1) {
      $('#reportDelta').textContent = `1턴 기록`;
    } else {
      $('#reportDelta').textContent = '대화 기록 없음';
    }
    if ($('#reportWeekAvg')) {
      if (window.HarukaMotion13?.animateNumber) window.HarukaMotion13.animateNumber($('#reportWeekAvg'), Number(avg7), { decimals: 1 });
      else $('#reportWeekAvg').textContent = avg7;
    }
    if ($('#reportWeekCount')) $('#reportWeekCount').textContent = `${weekScores.length}턴 기록`;
    if ($('#reportMonthAvg')) {
      if (window.HarukaMotion13?.animateNumber) window.HarukaMotion13.animateNumber($('#reportMonthAvg'), Number(avg30), { decimals: 1 });
      else $('#reportMonthAvg').textContent = avg30;
    }
    if ($('#reportMonthCount')) $('#reportMonthCount').textContent = `${monthScores.length}턴 기록`;
    $('#reportStreak').textContent = `${st.currentStreak}일 연속`;
    $('#reportWeekTime').textContent = `이번 주 ${formatStudyDuration(getWeeklyStudySeconds())}`;

    if (recent20.length === 0) {
      $('#trendSvgWrap').innerHTML = `<div class="vv-note" style="padding:26px 8px;text-align:center;">아직 대화 기록이 없어요.<br/>AI와 대화를 나누면 최근 20턴 실측 추세선이 자동으로 그려집니다!</div>`;
    } else {
      const pts = recent20.map((x) => Number(x.score));
      const coords = pts.map((v, idx) => {
        const x = pts.length === 1 ? 160 : (18 + (idx * (284 / (pts.length - 1))));
        const y = 104 - ((Math.max(1, Math.min(10, v)) - 1) / 9) * 84;
        return [Math.round(x), Math.round(y), v];
      });
      const dPath = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x} ${y}`).join(' ');
      const dots = coords.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#FFFFFF" stroke="#9D2A63" stroke-width="2.2"/>`).join('');
      $('#trendSvgWrap').innerHTML = `
        <svg viewBox="0 0 320 120" aria-label="최근 20턴 실측 추세선">
          <line x1="14" y1="24" x2="306" y2="24" stroke="rgba(157,42,99,0.12)" stroke-dasharray="3 3"/>
          <line x1="14" y1="64" x2="306" y2="64" stroke="rgba(157,42,99,0.12)" stroke-dasharray="3 3"/>
          <line x1="14" y1="104" x2="306" y2="104" stroke="rgba(157,42,99,0.12)"/>
          ${pts.length >= 2 ? `<path d="${dPath}" fill="none" stroke="#9D2A63" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
          ${dots}
        </svg>
      `;
    }

    if (savedPhrases.length) {
      $('#reportBestJp').textContent = savedPhrases[0].text;
      $('#reportBestKo').textContent = savedPhrases[0].ko || '';
    } else {
      $('#reportBestJp').textContent = '아직 저장된 표현이 없어요';
      $('#reportBestKo').textContent = '대화 말풍선의 ☆ 버튼을 눌러 표현을 저장해 보세요.';
    }

    // #10 Render Real-Data 12-Week (84-Day) Learning Grass Calendar
    const grassGrid = $('#grassCalendarGrid');
    if (grassGrid) {
      const dailyMap = loadDailyTurnsMap();
      const todayKey = getLocalDateKey(0);
      const stToday = loadStreakData().todayTurns || 0;
      if (stToday > (Number(dailyMap[todayKey]) || 0)) dailyMap[todayKey] = stToday;
      const cells = [];
      for (let d = 83; d >= 0; d--) {
        const dateKey = getLocalDateKey(-d);
        const cnt = Number(dailyMap[dateKey]) || 0;
        const lv = cnt >= 11 ? 4 : (cnt >= 6 ? 3 : (cnt >= 3 ? 2 : (cnt >= 1 ? 1 : 0)));
        cells.push(`<button class="grass-cell g-lv${lv}" data-gdate="${escapeHtml(dateKey)}" data-gcnt="${cnt}" type="button" title="${escapeHtml(dateKey)} · ${cnt}턴" aria-label="${escapeHtml(dateKey)} ${cnt}턴"></button>`);
      }
      grassGrid.innerHTML = cells.join('');
    }
    const openFn = () => $('#reportModal').classList.remove('hidden');
    window.HarukaUX?.transition ? window.HarukaUX.transition(openFn) : openFn();
  }

  // ---------- World Culture TMI O/X Silent Quiz ("진짜일까요?") ----------
  let tmiOxState = { correct: 0, total: 0, active: null, answered: false };

  async function renderNextTmiOx() {
    const items = await ensureDbLoaded('tmi');
    const qEl = $('#tmiOxQuestion');
    const fbEl = $('#tmiOxFeedback');
    const nextBtn = $('#btnNextTmiOx');
    const btnO = $('#btnTmiOxTrue');
    const btnX = $('#btnTmiOxFalse');
    if (!qEl || !Array.isArray(items) || !items.length) return;
    tmiOxState.answered = false;
    if (fbEl) fbEl.classList.add('hidden');
    if (nextBtn) nextBtn.classList.add('hidden');
    if (btnO) { btnO.disabled = false; btnO.classList.remove('correct', 'wrong'); }
    if (btnX) { btnX.disabled = false; btnX.classList.remove('correct', 'wrong'); }

    const picked = items[Math.floor(Math.random() * items.length)];
    // picked format: [id, regionCode, countryKo, titleKo, jaLine, enLine, koSummary]
    const realCountry = String(picked[2] || '해외');
    const titleKo = String(picked[3] || '');
    const summaryKo = String(picked[6] || titleKo);
    const isTrue = Math.random() < 0.55;
    let displayCountry = realCountry;
    if (!isTrue) {
      const otherCountries = [...new Set(items.map((x) => String(x[2] || '')).filter((c) => c && c !== realCountry))];
      displayCountry = otherCountries.length ? otherCountries[Math.floor(Math.random() * otherCountries.length)] : '화성';
    }
    tmiOxState.active = { isTrue, realCountry, displayCountry, titleKo, summaryKo };
    if ($('#tmiOxCountryBadge')) $('#tmiOxCountryBadge').textContent = `🌍 ${displayCountry} 문화 TMI`;
    if ($('#tmiOxScoreBadge')) $('#tmiOxScoreBadge').textContent = `정답 ${tmiOxState.correct} / ${tmiOxState.total} · 무음 OK`;
    qEl.textContent = `진짜일까요?\n\n"${displayCountry}에서는 ${titleKo}"\n— ${summaryKo}`;
  }

  function answerTmiOx(userChoice) {
    if (tmiOxState.answered || !tmiOxState.active) return;
    tmiOxState.answered = true;
    tmiOxState.total += 1;
    const { isTrue, realCountry, titleKo, summaryKo } = tmiOxState.active;
    const isCorrect = userChoice === isTrue;
    if (isCorrect) tmiOxState.correct += 1;
    const btnO = $('#btnTmiOxTrue');
    const btnX = $('#btnTmiOxFalse');
    if (btnO) btnO.disabled = true;
    if (btnX) btnX.disabled = true;
    const pickedBtn = userChoice ? btnO : btnX;
    if (pickedBtn) pickedBtn.classList.add(isCorrect ? 'correct' : 'wrong');
    if ($('#tmiOxScoreBadge')) $('#tmiOxScoreBadge').textContent = `정답 ${tmiOxState.correct} / ${tmiOxState.total} · 무음 OK`;
    const fbEl = $('#tmiOxFeedback');
    if (fbEl) {
      fbEl.innerHTML = isTrue
        ? `<strong>${isCorrect ? '⭕ 정답! 진짜입니다!' : '😅 아쉽지만 진짜예요!'}</strong><br/>실제로 <b>${escapeHtml(realCountry)}</b>의 문화 TMI입니다 — ${escapeHtml(titleKo)} (${escapeHtml(summaryKo)})`
        : `<strong>${isCorrect ? '❌ 정답! 함정에 안 속았어요!' : '😅 낚였어요! 거짓입니다!'}</strong><br/>이건 <b>${escapeHtml(realCountry)}</b>의 실제 문화 TMI를 다른 나라로 바꾼 문제예요! (${escapeHtml(titleKo)})`;
      fbEl.classList.remove('hidden');
    }
    if ($('#btnNextTmiOx')) $('#btnNextTmiOx').classList.remove('hidden');
  }

  function openTmiOxModal() {
    closeDrawer();
    $('#tmiOxModal')?.classList.remove('hidden');
    renderNextTmiOx();
  }

  function openMemoryModal() {
    closeDrawer();
    const nEl = $('#inputMemName');
    const gEl = $('#inputMemGoal');
    const lEl = $('#inputMemLikes');
    const dEl = $('#inputMemDislikes');
    const ntEl = $('#inputMemNotes');
    if (nEl) nEl.value = v2Memory.profile?.name || '';
    if (gEl) gEl.value = v2Memory.profile?.goal || '';
    if (lEl) lEl.value = v2Memory.profile?.likes || '';
    if (dEl) dEl.value = v2Memory.profile?.dislikes || '';
    if (ntEl) ntEl.value = v2Memory.profile?.notes || '';
    $('#memoryInterests').innerHTML = ONBOARDING_TOPICS.map((topic) => {
      const sel = v2Memory.interests.includes(topic);
      return `<button class="v2-pill clickable ${sel ? 'rose' : ''}" data-mem-topic="${escapeHtml(topic)}" type="button">${sel ? '✓ ' : '+ '}${escapeHtml(topic)}</button>`;
    }).join('');
    const affEntries = Object.entries(v2Memory.affinityByPersona || {}).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const affEl = $('#memoryAffinity');
    if (affEl) {
      affEl.innerHTML = affEntries.length
        ? affEntries.map(([pid, cnt]) => {
            const lv = Math.min(10, 1 + Math.floor(cnt / 5));
            return `<span class="v2-pill">${escapeHtml(pid.replace(/^(en|zh|es|ko|ja)_/, ''))} · Lv.${lv} (${cnt}턴)</span>`;
          }).join('')
        : '<span class="vv-note">대화할수록 페르소나별 친밀도(Lv.1→10)가 쌓여요!</span>';
    }
    $('#memoryEpisodes').innerHTML = v2Memory.episodes.length
      ? v2Memory.episodes.map((ep) => `
          <div class="mem-item">
            <div><strong>${escapeHtml(ep.date)}</strong> · ${escapeHtml(ep.text)}</div>
            <button class="quiet-btn btn-del-mem" data-mem-id="${escapeHtml(ep.id)}" type="button">✕</button>
          </div>
        `).join('')
      : '<div class="vv-note">대화하다 보면 AI 친구가 중요한 일상·목표를 자동으로 여기에 기억해요!</div>';
    $('#memoryModal').classList.remove('hidden');
  }

  function renderDatingHud() {
    const wrap = $('#datingHud');
    if (!wrap) return;
    const isDating = state.mode === 'dating';
    wrap.classList.toggle('hidden', !isDating);
    if (!isDating) return;
    const sc = datingSession.scenario || DATING_SCENARIOS[0];
    $('#datingTitle').textContent = `💘 렌 · 랜덤 소개팅`;
    $('#datingBio').textContent = sc.bio;
    $('#datingTurnBadge').textContent = `${Math.min(datingSession.turn, datingSession.maxTurns)} / ${datingSession.maxTurns}턴`;
    $('#datingAffinityPct').textContent = `💗 호감도 ${datingSession.affinity}%`;
    $('#datingAffinityBar').style.width = `${Math.max(5, Math.min(100, datingSession.affinity))}%`;
    const endCard = $('#datingEndingCard');
    if (endCard) {
      endCard.classList.toggle('hidden', !datingSession.ended);
      if (datingSession.ended) {
        const win = datingSession.affinity >= 75;
        $('#datingEndingTitle').textContent = win ? '💌 애프터 신청 성공! (연락처 교환)' : '😅 좋은 친구로 남기로 했어요';
        $('#datingEndingDesc').textContent = win
          ? `최종 호감도 ${datingSession.affinity}%! 상대방이 다음 주말에도 꼭 다시 보자고 했어요.`
          : `최종 호감도 ${datingSession.affinity}% — 조금 더 자연스럽게 질문을 이어가면 애프터에 성공할 수 있어요!`;
      }
    }
  }

  function updateDatingProgressFromScore(score10) {
    if (state.mode !== 'dating' || datingSession.ended) return;
    const s = Number(score10) || 7.5;
    const delta = s >= 8.8 ? 11 : (s >= 7.8 ? 7 : (s >= 6.8 ? 4 : -2));
    datingSession.affinity = Math.max(10, Math.min(100, datingSession.affinity + delta));
    datingSession.turn += 1;
    if (datingSession.turn > datingSession.maxTurns || datingSession.affinity >= 100) {
      datingSession.ended = true;
    }
    renderDatingHud();
    showToast(delta >= 0 ? `💗 호감도 +${delta}%! (${datingSession.affinity}%)` : `💔 호감도 ${delta}% (${datingSession.affinity}%)`, 2000);
  }

  async function startRandomDating() {
    state.mode = 'dating';
    const picked = DATING_SCENARIOS[Math.floor(Math.random() * DATING_SCENARIOS.length)];
    datingSession = { scenario: picked, affinity: 45, turn: 1, maxTurns: 10, ended: false };
    const lang = state.lang || 'ja';
    const openingJp = picked.openings[lang] || picked.openings.ja;
    const convKey = `dating_${lang}`;
    state.conversations[convKey] = [{
      role: 'ai',
      jp: openingJp,
      ipa: '',
      reading: '',
      ko: lang === 'ko' ? picked.openings.en : picked.openings.ko,
      metaTag: `💘 랜덤 소개팅 · ${picked.bio.split(' · ')[0]}`,
      suggestions: []
    }];
    await saveState();
    renderHeader();
    renderPersonaBar();
    renderDatingHud();
    renderMessages();
    if (state.autoSpeak) speak(openingJp, DATING_PERSONA, lang);
    else prefetchTts(openingJp, DATING_PERSONA, lang);
  }

  function openPlanModal() {
    closeDrawer();
    $('#planModal').classList.remove('hidden');
  }

  // ---------- 30-Day Curriculum & Subway 4-Choice Quiz ----------
  let quizCursor = 0;
  let quizCorrectCount = 0;

  function loadCompletedDays() {
    const raw = readLocalJson(LS_CURRICULUM_KEY);
    return new Set(Array.isArray(raw) ? raw.map(Number) : []);
  }

  function markDayComplete(dayNum) {
    const s = loadCompletedDays();
    s.add(Number(dayNum));
    writeLocalJson(LS_CURRICULUM_KEY, [...s]);
  }

  function openCurriculumModal() {
    closeDrawer();
    const done = loadCompletedDays();
    const pct = Math.round((done.size / Math.max(1, CURRICULUM_30.length)) * 100);
    $('#currProgText').textContent = `${done.size} / ${CURRICULUM_30.length}일 완료 (${pct}%)`;
    $('#currProgBar').style.width = `${pct}%`;
    $('#curriculumList').innerHTML = CURRICULUM_30.map((c) => {
      const isDone = done.has(c.day);
      return `
        <div class="curr-item ${isDone ? 'done' : ''}">
          <div class="curr-meta">
            <div class="curr-title">${isDone ? '✓ ' : ''}${c.icon} Day ${c.day} · ${escapeHtml(c.title)}</div>
            <div class="curr-desc">${escapeHtml(c.desc)}</div>
          </div>
          <button class="primary-btn small btn-start-day" data-day="${c.day}" type="button">${isDone ? '복습' : '시작'}</button>
        </div>
      `;
    }).join('');
    $('#curriculumModal').classList.remove('hidden');
  }

  async function startCurriculumDay(dayNum) {
    const item = CURRICULUM_30.find((c) => c.day === Number(dayNum));
    if (!item) return;
    $('#curriculumModal').classList.add('hidden');
    markDayComplete(item.day);
    state.mode = 'free';
    syncActivePersonaForLang(state.lang);
    const lang = state.lang || 'ja';
    const openingText = item.starter?.[lang] || item.starter?.ja || '';
    const convKey = state.activePersonaId;
    state.conversations[convKey] = [{
      role: 'ai',
      jp: openingText,
      ipa: '',
      reading: '',
      ko: lang === 'ko' ? (item.starter?.en || '') : (item.starter?.ko || ''),
      metaTag: `🗓️ Day ${item.day} · ${item.title}`,
      suggestions: []
    }];
    await saveState();
    renderHeader();
    renderPersonaBar();
    renderMessages();
    if (state.autoSpeak) speak(openingText, getActivePersonaObj(), lang);
    else prefetchTts(openingText, getActivePersonaObj(), lang);
    showToast(`🗓️ Day ${item.day} [${item.title}] 시작!`);
  }

  function renderQuizCard() {
    const isVocabOpen = $('#vocabModal') && !$('#vocabModal').classList.contains('hidden');
    const lang = isVocabOpen ? (vocabViewLang || 'ja') : (state.mode === 'opic' ? getCertExamLang() : (state.lang || 'ja'));
    const list = QUIZ_BY_LANG[lang] || QUIZ_BY_LANG.ja || [];
    if (!list.length) return;
    const q = list[quizCursor % list.length];
    const langNames = { ja: '🇯🇵 일본어', en: '🇺🇸 영어', ko: '🇰🇷 한국어', zh: '🇨🇳 중국어', es: '🇪🇸 스페인어' };
    $('#quizLangBadge').textContent = langNames[lang] || lang.toUpperCase();
    $('#quizScoreBadge').textContent = `정답 ${quizCorrectCount}개 · 무음 OK`;
    $('#quizSituation').textContent = q.situation;
    const shuffled = q.options.map((text, idx) => ({ text, isCorrect: idx === q.answer }))
      .sort(() => Math.random() - 0.5);
    $('#quizOptions').innerHTML = shuffled.map((opt, idx) => `
      <button class="quiz-opt-btn" data-quiz-correct="${opt.isCorrect ? '1' : '0'}" type="button">${idx + 1}. ${escapeHtml(opt.text)}</button>
    `).join('');
    $('#quizFeedback').classList.add('hidden');
    $('#quizFeedback').textContent = '';
    $('#btnNextQuiz').classList.add('hidden');
  }

  function openQuizModal() {
    closeDrawer();
    renderQuizCard();
    $('#quizModal').classList.remove('hidden');
  }

  // ---------- Render ----------
  function getAvatarImgUrl(p) {
    if (!p) return '';
    if (p.avatarImg) return p.avatarImg;
    if (p.id && !['crisis_roleplay', 'tmi_guide', 'opic_coach_eva'].includes(p.id)) {
      return `/assets/avatars/${p.id}.jpg`;
    }
    return '';
  }

  function renderAvatarInner(p) {
    const url = getAvatarImgUrl(p);
    if (url && (p.avatarImg || !/^(zh|es|ko)_/.test(p.id || ''))) {
      return `<img class="avatar-img" src="${escapeHtml(url)}" alt="${escapeHtml(p.name)}" decoding="async" />`;
    }
    return escapeHtml(p.avatar || '🌸');
  }

  function getShortPersonaName(p) {
    if (!p) return '';
    if (p.shortLabel) return p.shortLabel.replace(/^[\p{Emoji}\uFE0F\u200D]+\s*/u, '').trim();
    return String(p.name || '').replace(/\s*\(.*?\)\s*/g, '').trim();
  }

  function getShortPersonaRole(p) {
    const roles = t('roleTags') || {};
    if (state.mode === 'opic') return roles.opic || '코치';
    if (state.mode === 'crisis') return roles.crisis || '돌발';
    if (state.mode === 'tmi') return roles.tmi || '문화';
    if (p?.roleKey && roles[p.roleKey]) return roles[p.roleKey];
    const id = String(p?.id || '');
    if (/teacher/.test(id)) return roles.teacher || '선생님';
    if (/boss/.test(id)) return roles.boss || '상사';
    if (/staff/.test(id)) return roles.staff || '점원';
    if (/debate/.test(id)) return roles.debate || '토론';
    if (/_bf_/.test(id)) return roles.bf || '남자친구';
    return roles.gf || roles.friend || '여자친구';
  }

  function applyUiLang() {
    const ui = getEffectiveUiLang();
    document.documentElement.lang = ui;
    document.title = t('appTitle');

    const setTxt = (sel, txt) => {
      const el = $(sel);
      if (el && typeof txt === 'string') el.textContent = txt;
    };
    const setModeTxt = (sel, titleKey, subKey) => {
      const el = $(sel);
      if (!el) return;
      const st = el.querySelector('strong');
      const sm = el.querySelector('small');
      if (st) {
        const badge = st.querySelector('.phrase-count-badge');
        if (badge) {
          st.childNodes[0].textContent = `${t(titleKey)} `;
        } else {
          st.textContent = t(titleKey);
        }
      }
      if (sm && subKey) sm.textContent = t(subKey);
    };

    setTxt('#menuBtnLabel', t('menuBtn'));
    setTxt('#settingsBtnLabel', t('settingsBtn'));
    setTxt('#langPairModalTitle', t('langPairTitle'));
    setTxt('#lblMySpeakLang', t('mySpeakLangLabel'));
    setTxt('#lblAiSpeakLang', t('aiSpeakLangLabel'));
    setTxt('#langFilterHint', t('langFilterHint'));
    setTxt('#btnApplyLangPair', t('confirmBtn'));
    setTxt('.drawer-title', t('menuTitle'));
    setTxt('.quota-title', t('quotaTitle'));
    setModeTxt('#btnOpenPlan', 'planBtn');
    setModeTxt('#btnOpenReport', 'reportMenu');
    setModeTxt('#btnOpenPhrases', 'phrasesMenu');
    setModeTxt('#btnOpenVocab', 'vocabMenu');
    setModeTxt('#btnOpenCurriculum', 'curriculumMenu');
    setModeTxt('#btnOpenQuiz', 'quizMenu');
    setModeTxt('#btnOpenMemoryFromSettings', 'settingsMemoryBtn');
    setModeTxt('#modeDrawer [data-mode-action="free"]', 'freeMode');
    const opicMenuBtn = $('#modeDrawer [data-mode-action="opic_coach"]');
    if (opicMenuBtn) {
      opicMenuBtn.classList.remove('hidden');
      const strong = opicMenuBtn.querySelector('.mode-text strong');
      if (strong) strong.textContent = '자격증 선생님 모드';
    }
    setTxt('#modeDrawer .mode-sub-btn[data-mode-action="opic_random"]', t('opicRandomBtn'));
    setModeTxt('#modeDrawer [data-mode-action="dating"]', 'datingMode');
    setModeTxt('#modeDrawer [data-mode-action="crisis"]', 'crisisMode');
    setModeTxt('#modeDrawer .mode-item[data-mode-action="tmi"]', 'tmiMode');
    setTxt('#modeDrawer .mode-sub-btn[data-mode-action="tmi"]', t('tmiStartBtn'));

    updateMicButtons();
    setTxt('#btnMicReset', t('micReset'));
    setTxt('#settingsModal .modal-head h2', t('settingsTitle'));
    setTxt('#lblUiLang', t('uiLangLabel'));
    setTxt('#lblLevel', t('levelLabel'));
    setTxt('#btnSaveSettings', t('saveBtn'));
    setTxt('#btnProfileVoice', t('profileVoiceBtn'));

    const swMap = t('switchLabels');
    if (swMap && typeof swMap === 'object') {
      for (const [inputId, labelTxt] of Object.entries(swMap)) {
        const inp = $(`#${inputId}`);
        const span = inp && inp.closest('.switch-row') ? inp.closest('.switch-row').querySelector('span') : null;
        if (span && labelTxt) span.textContent = labelTxt;
      }
    }

    const onbTitle = $('.onb-title');
    if (onbTitle) onbTitle.innerHTML = escapeHtml(t('onbTitle')).replace(/\n/g, '<br/>');
    setTxt('.onb-sub', t('onbSub'));
    setTxt('#btnSkipOnboarding', t('onbSkip'));
  }

  const LANG_FLAG = { ja: '🇯🇵', en: '🇺🇸', ko: '🇰🇷', zh: '🇨🇳', es: '🇪🇸' };
  let pendingMyLang = 'ja';
  let pendingAiLang = 'ja';

  function filterTranscriptByLang(rawText, lang) {
    const s = String(rawText || '');
    if (!s) return '';
    // Blacklist ONLY foreign scripts so valid loanwords (Starbucks/AI/OPIc), fullwidth digits, and smart quotes are 100% preserved!
    let filtered = s;
    if (lang === 'ja') {
      filtered = s.replace(/[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]+/g, '');
    } else if (lang === 'zh') {
      filtered = s.replace(/[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F\u3040-\u30FF]+/g, '');
    } else if (lang === 'ko') {
      filtered = s.replace(/[\u3040-\u30FF\u4E00-\u9FFF\u3400-\u4DBF]+/g, '');
    } else if (lang === 'en' || lang === 'es') {
      filtered = s.replace(/[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F\u3040-\u30FF\u4E00-\u9FFF\u3400-\u4DBF]+/g, '');
    }
    return filtered.replace(/\s+/g, ' ').trim();
  }

  function renderLangPairChips() {
    document.querySelectorAll('#mySpeakLangGrid .lp-chip').forEach((b) => {
      b.classList.toggle('active', b.dataset.myLang === pendingMyLang);
    });
    document.querySelectorAll('#aiSpeakLangGrid .lp-chip').forEach((b) => {
      b.classList.toggle('active', b.dataset.aiLang === pendingAiLang);
    });
  }

  function openLangPairModal() {
    clearHandsFreeTimers();
    pendingMyLang = state.mode === 'opic' ? getCertExamLang() : (state.userSpeakLang || state.lang || 'ja');
    pendingAiLang = state.mode === 'opic' ? getCertExamLang() : (state.lang || 'ja');
    renderLangPairChips();
    $('#langPairModal').classList.remove('hidden');
  }

  function closeLangPairModal() {
    $('#langPairModal').classList.add('hidden');
  }

  async function applyLangPair() {
    const nextMy = ['ja', 'en', 'zh', 'es', 'ko'].includes(pendingMyLang) ? pendingMyLang : 'ja';
    const nextAi = ['ja', 'en', 'zh', 'es', 'ko'].includes(pendingAiLang) ? pendingAiLang : 'ja';
    closeLangPairModal();
    stopAudio();
    stopMic({ silent: true });
    cancelInFlightChat();

    state.userSpeakLang = nextMy;

    if (state.mode === 'crisis' || state.mode === 'tmi') {
      const langChanged = nextAi !== state.lang;
      state.lang = nextAi;
      refreshMissionWordsForLang(nextAi);
      if (langChanged) {
        let nextItem;
        let modePersona;
        if (state.mode === 'crisis') {
          nextItem = await pickFreshCrisis(nextAi);
          modePersona = CRISIS_PERSONA;
          state.conversations[`crisis_${nextAi}`] = [nextItem];
        } else {
          nextItem = await pickFreshTmi(nextAi, state.tmiRegion);
          modePersona = TMI_PERSONA;
          state.conversations[`tmi_${nextAi}`] = [nextItem];
        }
        await saveState();
        renderHeader();
        renderPersonaBar();
        renderMessages();
        if (state.autoSpeak) speak(nextItem.jp, modePersona, nextAi);
        else prefetchTts(nextItem.jp, modePersona, nextAi);
        return;
      }
      await saveState();
      renderHeader();
      return;
    }

    if (state.mode === 'free') {
      state.activePersonaByLang[state.lang] = state.activePersonaId;
    }
    state.mode = 'free';
    state.lang = nextAi;
    refreshMissionWordsForLang(nextAi);
    const list = getPersonas(nextAi);
    const remembered = state.activePersonaByLang[nextAi];
    state.activePersonaId = list.some((p) => p.id === remembered) ? remembered : list[0].id;
    state.activePersonaByLang[nextAi] = state.activePersonaId;
    await saveState();
    renderHeader();
    renderPersonaBar();
    renderMessages();
    prefetchActiveOpening();
  }

  function isAppleWebKit() {
    const ua = navigator.userAgent || '';
    const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isSafari = /^((?!chrome|android).)*safari/i.test(ua);
    return { isIOS, isSafari };
  }

  let audioUnlocked = false;
  function unlockIosAudioOnce() {
    if (audioUnlocked) return;
    audioUnlocked = true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        const ctx = new AC();
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        const buf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start(0);
      }
    } catch (_) {}
  }

  function setCertBarCollapsed(collapsed) {
    const bar = $('#opicInlineBar');
    const btn = $('#btnToggleCertBar');
    if (!bar || !btn) return;
    bar.classList.toggle('collapsed', Boolean(collapsed));
    btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    btn.textContent = collapsed ? '▾ 설정' : '▴ 접기';
  }

  function syncCertBarSummary() {
    const el = $('#certBarSummary');
    if (!el) return;
    const exam = state.certExam || 'opic';
    const labels = { opic: '🇺🇸 OPIc', ielts: '🇬🇧 IELTS', jlpt: '🇯🇵 JLPT', hskk: '🇨🇳 HSKK', dele: '🇪🇸 DELE', topik: '🇰🇷 TOPIK' };
    const gradeMap = { ALL: '전체', IM: '초급/IM', IH: '중급/IH', AL: '고급/AL' };
    el.textContent = `🎓 ${labels[exam] || '🇺🇸 OPIc'} · ${gradeMap[state.opicGrade || 'ALL'] || '전체'}`;
  }

  function renderModeInlineStrip() {
    const strip = $('#modeInlineStrip');
    const opicBar = $('#opicInlineBar');
    const tmiBar = $('#tmiInlineBar');
    if (!strip || !opicBar || !tmiBar) return;
    const showOpic = state.mode === 'opic';
    const showTmi = state.mode === 'tmi';
    strip.classList.toggle('hidden', !showOpic && !showTmi);
    opicBar.classList.toggle('hidden', !showOpic);
    tmiBar.classList.toggle('hidden', !showTmi);
    if (showOpic) syncCertBarSummary();
  }

  function renderHeader() {
    const p = getActivePersonaObj();
    $('#headerAvatar').innerHTML = renderAvatarInner(p);
    $('#headerName').textContent = getShortPersonaName(p);
    $('#headerSub').textContent = getShortPersonaRole(p);
    const effectiveAiLang = state.mode === 'opic' ? getCertExamLang() : state.lang;
    const effectiveMyLang = state.mode === 'opic' ? getCertExamLang() : (state.userSpeakLang || state.lang);
    const lpText = $('#langPairText');
    if (lpText) {
      lpText.textContent = `${LANG_FLAG[effectiveMyLang] || '🌐'}→${LANG_FLAG[effectiveAiLang] || '🌐'}`;
    }
    const inp = $('#chatInput');
    if (inp) {
      inp.lang = effectiveMyLang;
      inp.placeholder = state.handsFree
        ? `핸즈프리 ON · ${state.handsFreeSilenceSec || 3}초`
        : '편하게 말해 보세요...';
    }
    renderDrawerState();
    renderModeInlineStrip();
    renderDatingHud();
  }

  function renderDrawerState() {
    document.querySelectorAll('#modeDrawer .mode-item').forEach((el) => {
      const act = el.dataset.modeAction;
      const isActive =
        (state.mode === 'free' && act === 'free') ||
        (state.mode === 'opic' && act === 'opic_coach') ||
        (state.mode === 'crisis' && act === 'crisis') ||
        (state.mode === 'tmi' && act === 'tmi');
      el.classList.toggle('active', isActive);
    });
    document.querySelectorAll('#opicGradeChips .grade-chip').forEach((el) => {
      el.classList.toggle('active', el.dataset.grade === (state.opicGrade || 'ALL'));
    });
    document.querySelectorAll('#tmiRegionChips .grade-chip').forEach((el) => {
      el.classList.toggle('active', el.dataset.region === (state.tmiRegion || 'ALL'));
    });
  }

  let modeSuggestionsOpen = false;

  function renderPersonaBar() {
    const sugActive = modeSuggestionsOpen ? ' active' : '';
    if (state.mode === 'opic') {
      $('#personaBar').innerHTML = `
        <button class="persona-pill active" data-mode-action="opic_random" type="button">🎲 다음 문제</button>
        <button class="persona-pill${sugActive}" data-toggle-suggestions="1" type="button">💡 추천 예시답변</button>
      `;
      return;
    }
    if (state.mode === 'dating') {
      $('#personaBar').innerHTML = `
        <button class="persona-pill active" data-mode-action="dating" type="button">💘 새 소개팅</button>
        <button class="persona-pill${sugActive}" data-toggle-suggestions="1" type="button">💡 추천 예시답변</button>
      `;
      return;
    }
    if (state.mode === 'crisis') {
      $('#personaBar').innerHTML = `
        <button class="persona-pill active" data-mode-action="crisis" type="button">⚡ 다음 돌발상황</button>
        <button class="persona-pill${sugActive}" data-toggle-suggestions="1" type="button">💡 추천 예시답변</button>
      `;
      return;
    }
    if (state.mode === 'tmi') {
      $('#personaBar').innerHTML = `
        <button class="persona-pill active" data-mode-action="tmi" type="button">🌍 다음 TMI</button>
        <button class="persona-pill${sugActive}" data-toggle-suggestions="1" type="button">💡 추천 예시답변</button>
      `;
      return;
    }
    const starterBtn = `<button class="persona-pill starter-pill" data-mode-action="random_topic" type="button">${escapeHtml(t('starterPill'))}</button>`;
    const effectiveLang = state.lang || 'ja';
    let list = getPersonas();
    let countryBtn = '';
    if (effectiveLang === 'en') {
      if (!state.enCountry) {
        state.enCountry = String(state.activePersonaId || '').startsWith('en_uk_')
          ? 'UK'
          : (String(state.activePersonaId || '').startsWith('en_au_') ? 'AU' : 'US');
      }
      const cMeta = { US: '🇺🇸 미국', UK: '🇬🇧 영국', AU: '🇦🇺 호주' };
      countryBtn = `<button class="persona-pill country-island-btn" id="btnEnCountry" type="button">${cMeta[state.enCountry] || '🇺🇸 국가 설정'} ▴</button>`;
      list = list.filter((p) => {
        if (state.enCountry === 'UK') return p.id.startsWith('en_uk_');
        if (state.enCountry === 'AU') return p.id.startsWith('en_au_');
        return !p.id.startsWith('en_uk_') && !p.id.startsWith('en_au_');
      });
      document.querySelectorAll('#enCountryPopover .en-country-opt').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.enCountry === state.enCountry);
      });
    } else {
      const pop = $('#enCountryPopover');
      if (pop) pop.classList.add('hidden');
    }
    const personaBtns = list.map((p) => {
      const cleanName = (p.shortLabel || p.name).replace(/^[\p{Emoji}\uFE0F\u200D]+\s*/u, '');
      const imgUrl = !/^(zh|es|ko)_/.test(p.id || '') ? getAvatarImgUrl(p) : '';
      return `
        <button class="persona-pill ${p.id === state.activePersonaId ? 'active' : ''}" data-persona="${p.id}" type="button">
          ${imgUrl ? `<img class="pill-avatar" src="${escapeHtml(imgUrl)}" alt="" decoding="async" />` : ''}
          <span>${escapeHtml(cleanName)}</span>
        </button>
      `;
    }).join('');
    $('#personaBar').innerHTML = starterBtn + countryBtn + personaBtns;
    const enBtn = $('#btnEnCountry');
    if (enBtn) {
      enBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const pop = $('#enCountryPopover');
        if (pop) pop.classList.toggle('hidden');
      });
    }
  }

  const aiReadingCache = new Map();
  async function ensureAiReadingForMessage(msg, lang, expectedConvKey) {
    if (!msg || !msg.jp || msg.reading || msg._readingLoading) return;
    const text = String(msg.jp).trim().slice(0, 180);
    const cacheKey = `${lang}:${text}`;
    if (aiReadingCache.has(cacheKey)) {
      msg.reading = aiReadingCache.get(cacheKey);
      if (getActiveConversationKey() === expectedConvKey) renderMessages();
      return;
    }
    // #4 Try 0ms zero-cost local pronunciation engine first (Korean Romanizer / Kana / Offline Vocab Pinyin)
    if (['ko', 'ja', 'zh'].includes(lang)) {
      if ((lang === 'ja' || lang === 'zh') && !vocabFileCache[lang]) {
        await ensureVocabLangLoaded(lang);
      }
      const localRd = window.HarukaLangEngine?.generateLocalReading(text, lang) || '';
      if (localRd) {
        msg.reading = localRd;
        aiReadingCache.set(cacheKey, localRd);
        saveState();
        if (getActiveConversationKey() === expectedConvKey) renderMessages();
        return;
      }
    }
    msg._readingLoading = true;
    try {
      const r = await fetch('/api/ai/word', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          word: text.slice(0, 60),
          context: text,
          lang,
          uiLang: getEffectiveUiLang(),
          apiKey: config.apiKey || ''
        })
      });
      if (r.ok) {
        const d = await r.json();
        const rd = String(d?.reading || '').trim();
        if (rd) {
          msg.reading = rd;
          aiReadingCache.set(cacheKey, rd);
          if (aiReadingCache.size > 150) aiReadingCache.delete(aiReadingCache.keys().next().value);
          saveState();
          if (getActiveConversationKey() === expectedConvKey) renderMessages();
        }
      }
    } catch (_) {
    } finally {
      msg._readingLoading = false;
    }
  }

  function renderMessages() {
    const p = getActivePersonaObj();
    const convKey = getActiveConversationKey();
    const effectiveLang = state.mode === 'opic' ? getCertExamLang() : state.lang;
    const msgs = getMessages(convKey, effectiveLang);
    const container = $('#chatMessages');

    let html = msgs.map((m, msgIdx) => {
      if (m.role === 'user') {
        const chk = m.check;
        const userKoHtml = chk && chk.userKo
          ? `<div class="user-ko-line">내 말 뜻 · ${escapeHtml(chk.userKo)}</div>`
          : '';

        let checkHtml = '';
        if (chk && (chk.reasonKo || chk.naturalJp)) {
          const st = chk.status || 'natural';
          const tagLabel = st === 'perfect'
            ? '✓ 자연스러워요'
            : (st === 'fix' ? '✏️ 이렇게 말해보세요' : '💡 더 자연스럽게');
          const showExample = Boolean(chk.naturalJp && (st !== 'perfect' || chk.naturalJp !== m.text || chk.naturalReading));
          const bmSaved = chk.naturalJp ? isPhraseSaved(chk.naturalJp) : false;
          const fixRows = Array.isArray(chk.fixPoints) && chk.fixPoints.length > 0
            ? `<div class="fix-points">${chk.fixPoints.map((fp) => `
                <div class="fix-row">
                  ${fp.before ? `<span class="fix-before">${escapeHtml(fp.before)}</span><span>→</span>` : ''}
                  ${fp.after ? `<span class="fix-after">${escapeHtml(fp.after)}</span>` : ''}
                  ${fp.note ? `<span class="fix-note">${escapeHtml(fp.note)}</span>` : ''}
                </div>
              `).join('')}</div>`
            : '';

          const scoreVal = Number.isFinite(Number(chk.score10)) ? Number(chk.score10).toFixed(1) : '';
          const scoreBadge = scoreVal
            ? `<span class="score10-pill ${Number(scoreVal) < 8 ? 'mid' : ''}">${scoreVal} / 10점</span>`
            : '';

          const upgradeBtnInCard = (m.text && m.text.length >= 2 && m.text !== '📸 사진 공유')
            ? `<button class="quiet-btn" data-upgrade-sentence="${escapeHtml(m.text)}" type="button">✨ 3단계 업그레이드</button>`
            : '';

          checkHtml = `
            <div class="check-card">
              <div class="check-head">
                <div class="check-head-actions">
                  ${scoreBadge}
                  <span class="check-tag ${st}">${tagLabel}</span>
                </div>
              </div>
              ${showExample ? `
                <div class="check-example check-example-rel">
                  <div class="check-example-top">
                    <div class="check-jp">${renderTappableText(chk.naturalJp, effectiveLang, chk.naturalJp)}</div>
                    ${chk.naturalJp ? `<button class="btn-bookmark ${bmSaved ? 'saved' : ''}" data-bm-text="${escapeHtml(chk.naturalJp)}" data-bm-ipa="${escapeHtml(chk.naturalIpa || '')}" data-bm-reading="${escapeHtml(chk.naturalReading || '')}" data-bm-ko="${escapeHtml(chk.naturalKo || '')}" data-bm-lang="${effectiveLang}" data-bm-persona="${escapeHtml(p.name)}" type="button" title="내 표현장에 저장">${bmSaved ? '★' : '☆'}</button>` : ''}
                  </div>
                  ${state.showUserReading && chk.naturalIpa ? `<div class="check-ipa">${escapeHtml(chk.naturalIpa)}</div>` : ''}
                  ${state.showUserReading && chk.naturalReading ? `<div class="check-reading">${escapeHtml(chk.naturalReading)}</div>` : ''}
                  ${chk.naturalKo ? `<div class="check-ko">${escapeHtml(chk.naturalKo)}</div>` : ''}
                </div>
              ` : ''}
              ${fixRows}
              ${chk.reasonKo ? `<div class="check-reason">${escapeHtml(chk.reasonKo)}</div>` : ''}
              <div class="check-foot-actions">
                ${chk.naturalJp ? `<button class="quiet-btn btn-speak" data-text="${escapeHtml(chk.naturalJp)}" type="button">🔊 듣기</button>` : ''}
                ${upgradeBtnInCard}
              </div>
            </div>
          `;
        }
        const photoHtml = m.photoUrl
          ? `<img class="chat-photo-thumb" src="${escapeHtml(m.photoUrl)}" alt="공유한 사진" />`
          : '';
        const myVoiceBtn = m.voiceUrl
          ? `<button class="user-mini-btn" data-play-my-voice="${escapeHtml(m.voiceUrl)}" type="button">▶ 내 목소리</button>`
          : '';
        const wpmHtml = m.wpm
          ? `<span class="wpm-badge">⚡ ${escapeHtml(String(m.wpm))}</span>`
          : '';
        const voiceToolsHtml = (wpmHtml || myVoiceBtn)
          ? `<div class="user-bubble-tools">${wpmHtml}${myVoiceBtn}</div>`
          : '';
        const userTapLang = state.mode === 'opic' ? getCertExamLang() : (state.userSpeakLang || state.lang || 'ja');
        return `
          <div class="msg user msg-row">
            <div class="user-bubble">
              ${photoHtml}<div>${renderTappableText(m.text, userTapLang, m.text)}</div>
              ${voiceToolsHtml}
            </div>
            ${checkHtml}
          </div>
        `;
      }

      if (m.role === 'notice') {
        const langPhrase = state.lang === 'en' ? '원어민처럼 영어로' : '실제 일본인처럼';
        return `
          <div class="msg ai">
            <div class="api-card">
              <div><strong>Gemini API 키를 연결해 주세요</strong></div>
              <div style="margin-top:4px;">지금은 AI 키가 없어서 "${escapeHtml(m.userText)}"에 대한 답변을 만들 수 없어요. ⚙️ 설정에서 Gemini API 키를 넣으면 바로 ${langPhrase} 대화가 이어집니다.</div>
              <button class="api-card-btn btn-open-settings" type="button">API 키 입력하기</button>
            </div>
          </div>
        `;
      }

      const crisisCardHtml = m.crisisCategory
        ? (() => {
            const cm = CRISIS_META[m.crisisCategory] || ['⚡', m.crisisCategory];
            return `
              <div class="crisis-card">
                <img class="crisis-img" src="/assets/crisis/${escapeHtml(m.crisisCategory)}.jpg" alt="${escapeHtml(cm[1])}" decoding="async" />
                <div class="crisis-fallback">
                  <span class="crisis-fallback-emoji">${cm[0]}</span>
                  <div>
                    <div class="crisis-fallback-title">⚡ ${escapeHtml(cm[1])}</div>
                    <div class="crisis-fallback-sub">실전 돌발상황 롤플레이</div>
                  </div>
                </div>
                ${m.crisisMission ? `
                  <div class="crisis-mission">
                    <div class="crisis-mission-row">
                      <div><strong>Mission</strong> ${escapeHtml(m.crisisMissionNative || m.crisisMission)}</div>
                      <button class="crisis-tr-btn" data-toggle-crisis-tr="${msgIdx}" type="button">🌐 번역 보기</button>
                    </div>
                    <div class="crisis-tr-reveal hidden" id="crisisTr_${msgIdx}">${escapeHtml(m.crisisMission)}</div>
                  </div>
                ` : ''}
              </div>
            `;
          })()
        : '';

      const tmiCardHtml = m.tmiTitle
        ? (() => {
            const code = ['jp', 'us', 'eu', 'au', 'cn'].includes(m.tmiCode) ? m.tmiCode : 'world';
            const flag = TMI_FLAG[code] || '🌍';
            return `
              <div class="tmi-card">
                <img class="tmi-img" src="/assets/tmi/${escapeHtml(code)}.jpg" alt="${escapeHtml(m.tmiCountry || 'World')}" decoding="async" />
                <div class="tmi-caption">${flag} ${escapeHtml(m.tmiCountry || '')} · ${escapeHtml(m.tmiTitle)}</div>
              </div>
            `;
          })()
        : '';

      const revealKey = `${convKey}:${msgIdx}:${String(m.jp || '').slice(0, 24)}`;
      const isBlurred = Boolean(state.blindListening && !revealedMsgKeys.has(revealKey));
      const aiSaved = isPhraseSaved(m.jp);

      return `
        <div class="msg ai">
          <div class="ai-row">
            <button class="ai-avatar ai-avatar-btn" type="button" title="프로필 보기">${renderAvatarInner(p)}</button>
            <div class="ai-content">
              ${m.metaTag ? `<div class="ai-meta-tag">${escapeHtml(m.metaTag)}</div>` : ''}
              ${crisisCardHtml}
              ${tmiCardHtml}
              <div class="blind-wrap ${isBlurred ? 'blind-hidden' : ''}" data-reveal-key="${escapeHtml(revealKey)}">
                <div class="blind-text">
                  <div class="ai-jp">${renderTappableText(m.jp, effectiveLang, m.jp)}</div>
                  ${state.showAiReading && m.ipa ? `<div class="ai-ipa">${escapeHtml(m.ipa)}</div>` : ''}
                  ${state.showAiReading && m.reading ? `<div class="ai-reading">${escapeHtml(m.reading)}</div>` : ''}
                  ${state.showMeaning && m.ko ? `<div class="ai-ko">${escapeHtml(m.ko)}</div>` : ''}
                  ${!m.ko && m.crisisMission ? `<div style="margin-top:6px;"><button class="crisis-tr-btn" data-toggle-crisis-tr="q_${msgIdx}" type="button">🌐 상황 번역/설명 보기</button><div class="crisis-tr-reveal hidden" id="crisisTr_q_${msgIdx}">${escapeHtml(m.crisisExplainKo || m.crisisMission)}</div></div>` : ''}
                </div>
                ${isBlurred ? `<div class="blind-overlay"><span class="blind-pill">${escapeHtml(t('blindOverlay'))}</span></div>` : ''}
              </div>
              <div class="ai-tools">
                <button class="quiet-btn btn-speak" data-text="${escapeHtml(m.jp)}" type="button">${escapeHtml(t('listen'))}</button>
                <button class="quiet-btn btn-speak-slow" data-text="${escapeHtml(m.jp)}" type="button">${escapeHtml(t('listenSlow'))}</button>
                <button class="quiet-btn btn-shadow-open" data-shadow-text="${escapeHtml(m.jp)}" data-shadow-reading="${escapeHtml(m.reading || '')}" data-shadow-lang="${effectiveLang}" type="button" title="따라 말하기 채점">🎙 섀도잉</button>
                <button class="btn-bookmark ${aiSaved ? 'saved' : ''}" data-bm-text="${escapeHtml(m.jp)}" data-bm-ipa="${escapeHtml(m.ipa || '')}" data-bm-reading="${escapeHtml(m.reading || '')}" data-bm-ko="${escapeHtml(m.ko || '')}" data-bm-lang="${effectiveLang}" data-bm-persona="${escapeHtml(p.name)}" type="button" title="내 표현장에 저장">${aiSaved ? '★' : '☆'}</button>
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('');

    if (sendingPersonaId === convKey) {
      html += `
        <div class="msg ai">
          <div class="ai-row">
            <div class="ai-avatar">${renderAvatarInner(p)}</div>
            <div class="typing-skeleton" aria-label="AI 응답 생성 중">
              <span class="sk-line w90"></span>
              <span class="sk-line w65"></span>
            </div>
          </div>
        </div>
      `;
    }

    const activeAudioBar = $('#audioCtrlBar');
    if (activeAudioBar && container && container.contains(activeAudioBar)) {
      document.querySelector('.app')?.appendChild(activeAudioBar);
    }
    container.innerHTML = html;
    if (state.showAiReading) {
      msgs
        .filter((m) => m && m.role === 'ai' && m.jp && !m.reading && !m._readingLoading)
        .slice(-2)
        .forEach((m) => ensureAiReadingForMessage(m, effectiveLang, convKey));
    }
    if (lastAudioStateMode === 'playing' || lastAudioStateMode === 'paused') {
      dockAudioIslandToLastAi();
    }
    const scroller = $('#chatScroll');
    if (scroller) {
      try { scroller.scrollTo({ top: scroller.scrollHeight, behavior: 'smooth' }); }
      catch (_) { scroller.scrollTop = scroller.scrollHeight; }
    }
    $('#btnSend').disabled = Boolean(sendingPersonaId);
    renderTopicChips();
  }

  function renderTopicChips() {
    const el = $('#topicChips');
    if (!el) return;
    const convKey = getActiveConversationKey();
    const isSpecialMode = ['opic', 'dating', 'crisis', 'tmi'].includes(state.mode);
    if ((isSpecialMode && !modeSuggestionsOpen) || (!isSpecialMode && !state.showTopicChips) || sendingPersonaId === convKey) {
      el.classList.add('hidden');
      el.innerHTML = '';
      return;
    }
    const effectiveLang = state.mode === 'opic' ? getCertExamLang() : state.lang;
    const msgs = getMessages(convKey, effectiveLang);
    const lastAi = [...msgs].reverse().find((m) => m.role === 'ai');
    const p = getActivePersonaObj();
    let list = (lastAi && Array.isArray(lastAi.suggestions) && lastAi.suggestions.length > 0)
      ? lastAi.suggestions
      : (msgs.length === 1 && !lastAi?.metaTag && Array.isArray(p.defaultOpening.suggestions) ? p.defaultOpening.suggestions : []);

    if (!list.length) {
      const fallbacks = {
        en: ['Sounds great! Tell me more', 'Actually, I was busy lately', 'What about you?'],
        ja: ['なるほど！もっと聞かせて', '実は最近ちょっと忙しくて', 'そっちはどう？'],
        zh: ['真的吗？跟我多说说', '我最近其实有点忙', '你那边怎么样呀？'],
        es: ['¡Qué bien! Cuéntame más', 'La verdad estuve ocupado', '¿Y tú qué tal?'],
        ko: ['그렇구나! 좀 더 들려줘', '사실 요즘 좀 바빴어', '너는 요즘 어때?']
      };
      list = fallbacks[effectiveLang] || fallbacks.en;
    }

    if (!list.length) {
      el.classList.add('hidden');
      el.innerHTML = '';
      return;
    }
    el.innerHTML = list.slice(0, 3).map((s) => `
      <button class="topic-chip" data-topic="${escapeHtml(s)}" type="button">💬 ${escapeHtml(s)}</button>
    `).join('');
    el.classList.remove('hidden');
  }

  // ---------- Unified Chat Turn Executor (Text & One-Shot Audio, Atomic Rollback on Failure) ----------
  const createdVoiceUrls = [];
  window.addEventListener('beforeunload', () => {
    createdVoiceUrls.forEach((u) => { try { URL.revokeObjectURL(u); } catch (_) {} });
  });
  let lastRecordedVoiceUrl = '';
  let lastRecordedWpm = '';

  async function executeChatTurn({ displayUserText, userMessage, audioBase64 = '', audioMimeType = '', imageBase64 = '', imageMimeType = '', photoUrl = '', restoreInputOnFail = false, inputMethod = 'text' }) {
    if (sendingPersonaId) return;
    window.HarukaUX?.playSound('send');
    window.HarukaUX?.haptic('light');

    const targetMode = ['opic', 'crisis', 'tmi', 'dating'].includes(state.mode) ? state.mode : 'free';
    const targetLang = targetMode === 'opic' ? getCertExamLang() : state.lang;
    const targetConvKey = getActiveConversationKey();
    const targetPersona = getActivePersonaObj();
    const msgs = getMessages(targetConvKey, targetLang);
    const firstCrisisMsg = targetMode === 'crisis' ? msgs.find((m) => m.crisisCategory) : null;
    const firstTmiMsg = targetMode === 'tmi' ? msgs.find((m) => m.tmiTitle) : null;

    // Remove any legacy API-key notice cards; server validates Render GEMINI_API_KEY or client override directly
    state.conversations[targetConvKey] = msgs.filter((m) => m.role !== 'notice');
    const activeMsgs = state.conversations[targetConvKey];

    // Slim history to last 4 turns & cap each turn to 320 chars so long chats never bloat tokens or timeout!
    const historySnapshot = activeMsgs
      .filter((m) => m.role === 'user' || m.role === 'ai')
      .slice(-4)
      .map((m) => (m.role === 'user'
        ? { role: 'user', text: String(m.text || '').slice(0, 320) }
        : { role: 'ai', jp: String(m.jp || '').slice(0, 320) }));
    const userMsg = {
      role: 'user',
      text: displayUserText,
      check: null,
      ...(photoUrl ? { photoUrl } : {}),
      ...(lastRecordedVoiceUrl ? { voiceUrl: lastRecordedVoiceUrl } : {}),
      ...(lastRecordedWpm ? { wpm: lastRecordedWpm } : {})
    };
    lastRecordedVoiceUrl = '';
    lastRecordedWpm = '';
    activeMsgs.push(userMsg);

    sendingPersonaId = targetConvKey;
    window.HarukaMotion13?.setProgress(true);
    const controller = new AbortController();
    chatAbortController = controller;
    const sendWatchdog = setTimeout(() => {
      if (chatAbortController === controller) {
        try { controller.abort(); } catch (_) {}
        chatAbortController = null;
        sendingPersonaId = null;
        $('#btnSend') && ($('#btnSend').disabled = false);
      }
    }, 26000);
    if (audioBase64) {
      isTranscribing = true;
      updateMicButtons();
    }
    $('#chatInput').value = '';
    renderMessages();

    try {
      markUserActive();
      sessionTurnCount += 1;
      const streakNow = loadStreakData();
      const resolvedInputMethod = audioBase64
        ? 'gemini_audio'
        : (['chip', 'webspeech', 'groq_whisper'].includes(inputMethod)
          ? inputMethod
          : (draftCameFromVoice ? 'webspeech' : 'text'));
      draftCameFromVoice = false;

      const payload = {
        anonId: getAnonId(),
        mode: targetMode,
        certExam: state.certExam || 'opic',
        lang: targetLang,
        userSpeakLang: targetMode === 'opic' ? getCertExamLang() : (state.userSpeakLang || targetLang),
        uiLang: getEffectiveUiLang(),
        level: state.level || 'intermediate',
        includeReading: Boolean(state.showAiReading),
        includeSuggestions: state.showTopicChips !== false,
        apiKey: config.apiKey || '',
        model: config.model || VALID_MODELS[0],
        persona: targetPersona ? {
          id: targetPersona.id,
          name: targetPersona.name,
          role: targetPersona.role,
          speechStyle: targetPersona.speechStyle
        } : null,
        memoryContext: buildMemoryContextString(userMessage, targetPersona?.id),
        missionWords: activeMissionWords,
        datingContext: targetMode === 'dating' ? `${datingSession.scenario?.ctx || ''} (Current affinity: ${datingSession.affinity}%, Turn ${datingSession.turn}/${datingSession.maxTurns})` : '',
        crisisContext: firstCrisisMsg ? { category: firstCrisisMsg.crisisCategory, missionKo: firstCrisisMsg.crisisMission } : null,
        tmiContext: firstTmiMsg ? { countryKo: firstTmiMsg.tmiCountry, titleKo: firstTmiMsg.tmiTitle } : null,
        telemetry: {
          inputMethod: resolvedInputMethod,
          deviceType: detectDeviceType(),
          sessionId: SESSION_ID,
          sessionTurnIdx: sessionTurnCount,
          sessionDurationSec: activeSessionSec,
          blindMode: Boolean(state.blindListening),
          handsFree: Boolean(state.handsFree),
          savedPhraseCount: savedPhrases.length,
          streakDays: streakNow.currentStreak || 1,
          opicGrade: state.opicGrade || 'ALL',
          tmiRegion: firstTmiMsg?.tmiCode || state.tmiRegion || 'ALL'
        },
        history: historySnapshot,
        userMessage
      };
      if (audioBase64) {
        payload.audioBase64 = audioBase64;
        payload.audioMimeType = audioMimeType || 'audio/webm';
      }
      if (imageBase64) {
        payload.imageBase64 = imageBase64;
        payload.imageMimeType = imageMimeType || 'image/jpeg';
      }

      // 2-Track TRUE PARALLEL Path: Start Coach (/api/ai/coach) AT t=0ms alongside SSE Stream!
      if (!audioBase64) {
        let fastData = null;
        let earlySpoken = false;
        let coachParallelPromise = null;
        let myCoachCtrl = null;
        if (coachAbortController) {
          try { coachAbortController.abort(); } catch (_) {}
        }
        myCoachCtrl = new AbortController();
        coachAbortController = myCoachCtrl;
        const scenarioTag = targetMode === 'crisis' && firstCrisisMsg?.crisisCategory
          ? `crisis:${firstCrisisMsg.crisisCategory}`
          : (targetMode === 'tmi' && firstTmiMsg?.tmiCountry
            ? `tmi:${firstTmiMsg.tmiCode || state.tmiRegion || 'world'}`
            : (targetMode === 'opic' ? `opic:${state.opicGrade || 'ALL'}` : targetMode));
        coachParallelPromise = fetch('/api/ai/coach', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: myCoachCtrl.signal,
          body: JSON.stringify({
            ...payload,
            aiReplyJp: '',
            telemetry: { ...payload.telemetry, scenarioTag }
          })
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);
        const parseLabeledStream = (raw) => {
          const out = { jp: '', reading: '', ko: '', jpDone: false };
          const lines = String(raw || '').split(/\r?\n/);
          for (let li = 0; li < lines.length; li++) {
            const ln = lines[li].trim();
            if (/^(?:REPLY|JP)\s*:/i.test(ln)) {
              out.jp = ln.replace(/^(?:REPLY|JP)\s*:\s*/i, '').trim();
              if (li < lines.length - 1) out.jpDone = true;
            } else if (/^READING\s*:/i.test(ln)) {
              out.reading = ln.replace(/^READING\s*:\s*/i, '').trim();
              if (out.jp) out.jpDone = true;
            } else if (/^(?:TRANSLATION|KO)\s*:/i.test(ln)) {
              out.ko = ln.replace(/^(?:TRANSLATION|KO)\s*:\s*/i, '').trim();
              if (out.jp) out.jpDone = true;
            } else if (!out.jp && ln && !/^(?:REPLY|JP|READING|TRANSLATION|KO)\s*:/i.test(ln)) {
              out.jp = ln;
            }
          }
          return out;
        };

        try {
          const streamResp = await fetch('/api/ai/reply-stream', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: controller.signal
          });
          if (streamResp.ok && streamResp.body && (streamResp.headers.get('content-type') || '').includes('text/event-stream')) {
            const reader = streamResp.body.getReader();
            const decoder = new TextDecoder();
            let buf = '';
            let rawAcc = '';
            let liveAiMsg = null;
            let liveJpEl = null;
            let liveKoEl = null;
            let streamFallback = false;
            let streamUsage = null;

            const ensureLiveBubble = () => {
              if (liveAiMsg) return;
              liveAiMsg = { role: 'ai', jp: '', ipa: '', reading: '', ko: '', suggestions: [] };
              activeMsgs.push(liveAiMsg);
              if (getActiveConversationKey() === targetConvKey) {
                const container = $('#chatMessages');
                const typingNode = container && container.querySelector('.typing-dots')?.closest('.msg');
                if (typingNode) typingNode.remove();
                const row = document.createElement('div');
                row.className = 'msg ai msg-row';
                row.innerHTML = `<div class="ai-row"><button class="ai-avatar ai-avatar-btn" type="button">${renderAvatarInner(targetPersona)}</button><div class="ai-content"><div class="ai-jp"></div><div class="ai-ko"></div></div></div>`;
                if (container) {
                  container.appendChild(row);
                  liveJpEl = row.querySelector('.ai-jp');
                  liveKoEl = row.querySelector('.ai-ko');
                  scrollToBottom();
                }
              }
            };

            while (true) {
              const { value, done } = await reader.read();
              if (done) break;
              buf += decoder.decode(value, { stream: true });
              const frames = buf.split(/\r?\n\r?\n/);
              buf = frames.pop() || '';
              for (const frame of frames) {
                const dl = frame.split(/\r?\n/).find((l) => l.startsWith('data:'));
                if (!dl) continue;
                let ev = null;
                try { ev = JSON.parse(dl.slice(5).trim()); } catch (_) { continue; }
                if (ev.safetyBlocked && ev.reply) {
                  fastData = ev;
                  break;
                }
                if (ev.fallback) {
                  streamFallback = true;
                  break;
                }
                if (ev.delta) {
                  rawAcc += ev.delta;
                  const parsed = parseLabeledStream(rawAcc);
                  if (parsed.jp) {
                    ensureLiveBubble();
                    liveAiMsg.jp = parsed.jp;
                    liveAiMsg.reading = parsed.reading;
                    liveAiMsg.ko = parsed.ko;
                    if (liveJpEl) liveJpEl.textContent = parsed.jp;
                    if (liveKoEl && parsed.ko) liveKoEl.textContent = parsed.ko;
                    if (parsed.jpDone && !earlySpoken && getActiveConversationKey() === targetConvKey) {
                      earlySpoken = true;
                      window.HarukaUX?.playSound('receive');
                      if (state.autoSpeak) {
                        speak(parsed.jp, targetPersona, targetLang, () => {
                          if (state.handsFree) scheduleHandsFreeMic(targetConvKey, 380);
                        });
                      } else {
                        prefetchTts(parsed.jp, targetPersona, targetLang);
                      }
                    }
                  }
                }
                if (ev.done) {
                  streamUsage = ev.tokenUsage || null;
                }
              }
              if (streamFallback || fastData) break;
            }

            if (!streamFallback && !fastData && rawAcc.trim()) {
              const finalParsed = parseLabeledStream(rawAcc);
              if (finalParsed.jp) {
                if (liveAiMsg) {
                  const idx = activeMsgs.indexOf(liveAiMsg);
                  if (idx >= 0) activeMsgs.splice(idx, 1);
                }
                fastData = {
                  reply: { jp: finalParsed.jp, reading: finalParsed.reading, ipa: '', ko: finalParsed.ko },
                  newMemory: '',
                  tokenUsage: streamUsage
                };
              }
            } else if (streamFallback && liveAiMsg) {
              const idx = activeMsgs.indexOf(liveAiMsg);
              if (idx >= 0) activeMsgs.splice(idx, 1);
            }
          }
        } catch (sErr) {
          if (sErr?.name === 'AbortError') throw sErr;
        }

        // Seamless fallback to /api/ai/reply-fast (with 1 automatic silent retry on transient 502/503!)
        if (!fastData) {
          let fastResp = await fetch('/api/ai/reply-fast', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: controller.signal
          });
          if (!fastResp.ok && (fastResp.status === 502 || fastResp.status === 503 || fastResp.status === 504)) {
            await new Promise((r) => setTimeout(r, 450));
            fastResp = await fetch('/api/ai/reply-fast', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
              signal: controller.signal
            });
          }
          if (!fastResp.ok) {
            const err = await fastResp.json().catch(() => ({}));
            throw new Error(err.error || err.message || `응답 오류 (${fastResp.status})`);
          }
          fastData = await fastResp.json();
        }
        if (!fastData?.reply?.jp) {
          throw new Error('AI 응답이 비어 있습니다. 다시 시도해 주세요.');
        }

        const aiMsgObj = {
          role: 'ai',
          jp: fastData.reply.jp,
          ipa: fastData.reply.ipa || '',
          reading: fastData.reply.reading || '',
          ko: fastData.reply.ko || '',
          suggestions: []
        };
        if (fastData.safetyBlocked && fastData.check) {
          userMsg.check = fastData.check;
        }
        activeMsgs.push(aiMsgObj);
        if (!earlySpoken) window.HarukaUX?.playSound('receive');
        if ($('#callOverlay') && !$('#callOverlay').classList.contains('hidden')) {
          if ($('#callCaptionMain')) $('#callCaptionMain').textContent = fastData.reply.jp;
          if ($('#callCaptionKo')) $('#callCaptionKo').textContent = fastData.reply.ko || '';
          if ($('#callStatusPill')) $('#callStatusPill').textContent = '🔊 말하는 중...';
          $('#callAvatarStage')?.classList.add('active');
        }
        if (chatAbortController === controller) {
          chatAbortController = null;
          sendingPersonaId = null;
        }

        // Fire TTS audio if not already early-fired during SSE stream
        if (!earlySpoken && getActiveConversationKey() === targetConvKey) {
          if (state.autoSpeak) {
            speak(fastData.reply.jp, targetPersona, targetLang, () => {
              if (state.handsFree) scheduleHandsFreeMic(targetConvKey, 380);
            });
          } else {
            prefetchTts(fastData.reply.jp, targetPersona, targetLang);
            if (state.handsFree) scheduleHandsFreeMic(targetConvKey, 450);
          }
        }

        recordTurnForStreak();
        incrementPersonaAffinity(targetPersona?.id, userMessage);
        recordApiUsage(fastData.tokenUsage);
        if (fastData.newMemory) recordNewMemory(fastData.newMemory);

        // Apply parallel Coach result (already in-flight since t=0ms — arrives right alongside AI reply!)
        if (!fastData.safetyBlocked && coachParallelPromise) {
          coachParallelPromise.then(async (coachData) => {
            if (!coachData || myCoachCtrl.signal.aborted) return;
            if (coachAbortController === myCoachCtrl) coachAbortController = null;
            if (coachData.check) {
              userMsg.check = coachData.check;
              if (coachData.check.score10) {
                recordFluencyScore(coachData.check.score10);
                updateDatingProgressFromScore(coachData.check.score10);
              }
            }
            if (Array.isArray(coachData.suggestions) && coachData.suggestions.length) {
              aiMsgObj.suggestions = coachData.suggestions;
            }
            if (coachData.tokenUsage) recordApiUsage(coachData.tokenUsage);
            await saveState();
            if (getActiveConversationKey() === targetConvKey) {
              renderMessages();
            }
          }).catch(() => {});
        }
        renderMessages();
        saveState();
        return;
      }

      const resp = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err.error || err.message || `응답 오류 (${resp.status})`);
      }
      const data = await resp.json();
      if (!data?.reply?.jp) {
        throw new Error('AI 응답이 비어 있습니다. 다시 시도해 주세요.');
      }

      if (audioBase64) {
        userMsg.text = (data.userTranscript || userMessage || '(음성 메시지)').trim();
      }
      userMsg.check = data.check || null;
      activeMsgs.push({
        role: 'ai',
        jp: data.reply.jp,
        ipa: data.reply.ipa || '',
        reading: data.reply.reading || '',
        ko: data.reply.ko || '',
        suggestions: Array.isArray(data.suggestions) ? data.suggestions : []
      });
      await saveState();
      recordTurnForStreak();
      recordApiUsage(data.tokenUsage);
      checkMissionWordHit(userMsg.text);
      if (data.check?.score10) recordFluencyScore(data.check.score10);
      if (data.newMemory) recordNewMemory(data.newMemory);

      if (getActiveConversationKey() === targetConvKey) {
        if (state.autoSpeak) {
          speak(data.reply.jp, targetPersona, targetLang, () => {
            if (state.handsFree) scheduleHandsFreeMic(targetConvKey, 380);
          });
        } else if (state.handsFree) {
          scheduleHandsFreeMic(targetConvKey, 450);
        }
      }
    } catch (err) {
      const idx = activeMsgs.indexOf(userMsg);
      if (idx !== -1) activeMsgs.splice(idx, 1);

      if (err && err.name === 'AbortError') return;
      if (restoreInputOnFail && !$('#chatInput').value.trim()) {
        $('#chatInput').value = userMessage;
      }
      window.HarukaUX?.reportClientError('chat_error', err?.message || 'Unknown chat error', `mode=${targetMode}`, 0);
      showToast(err.message || '일시적인 오류가 발생했어요. 다시 시도해 주세요.');
    } finally {
      clearTimeout(sendWatchdog);
      window.HarukaMotion13?.setProgress(false);
      if (audioBase64) {
        isTranscribing = false;
        updateMicButtons();
      }
      if (chatAbortController === controller) {
        chatAbortController = null;
        sendingPersonaId = null;
      }
      renderMessages();
    }
  }

  async function sendMessage(text, inputMethod = 'text') {
    const trimmed = String(text || '').trim();
    if (!trimmed || sendingPersonaId) return;
    if (userWantsRecording) stopMic({ silent: true });
    await executeChatTurn({
      displayUserText: trimmed,
      userMessage: trimmed,
      restoreInputOnFail: true,
      inputMethod
    });
  }

  async function sendAudioMessage(blob, mimeType, existingPrefix) {
    if (sendingPersonaId) return;
    if (!blob || blob.size < 400) {
      showToast('녹음된 소리가 너무 짧아요. 조금 더 크게 말해 주세요.');
      return;
    }
    try {
      const audioBase64 = await blobToBase64(blob);
      await executeChatTurn({
        displayUserText: '🎙️ 음성 인식 중...',
        userMessage: existingPrefix || '',
        audioBase64,
        audioMimeType: mimeType || blob.type || 'audio/webm',
        restoreInputOnFail: false
      });
    } catch (err) {
      showToast(err.message || '오디오 변환에 실패했어요.');
    }
  }

  // ---------- Mic (Primary: Gemini AI Audio STT | Fallback: Web Speech API) ----------
  function formatRecTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function updateMicButtons() {
    const island = $('#micIsland');
    const startBtn = $('#btnMicToggle');
    const startTxt = $('#micStartText');
    const liveLbl = $('#micLiveLabel');
    const endTxt = $('#micEndText');
    if (!island || !startBtn) return;

    if (isTranscribing) {
      island.classList.remove('is-recording');
      startBtn.disabled = true;
      if (startTxt) startTxt.textContent = '...';
      return;
    }

    startBtn.disabled = false;
    island.classList.toggle('is-recording', userWantsRecording);
    document.body.classList.toggle('user-recording', userWantsRecording);
    if (startTxt) startTxt.textContent = t('micStart');
    if (endTxt) endTxt.textContent = t('micEnd');
    if (userWantsRecording && liveLbl) {
      const elapsed = recordStartedAt ? Math.floor((Date.now() - recordStartedAt) / 1000) : 0;
      liveLbl.textContent = micMode === 'gemini' ? `${t('micRecording')} ${formatRecTime(elapsed)}` : t('micRecording');
    }
  }

  function pickAudioMimeType() {
    if (!window.MediaRecorder || typeof MediaRecorder.isTypeSupported !== 'function') return '';
    const { isIOS, isSafari } = isAppleWebKit();
    // Prefer audio/mp4 first on iOS/macOS Safari so Groq Whisper & Gemini decode cleanly
    const candidates = (isIOS || isSafari)
      ? ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus']
      : ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
    return candidates.find((t) => MediaRecorder.isTypeSupported(t)) || '';
  }

  function cleanupMediaStream() {
    stopMicWave();
    clearInterval(recordTimerInterval);
    recordTimerInterval = null;
    if (mediaStream) {
      try { mediaStream.getTracks().forEach((t) => t.stop()); } catch (_) {}
      mediaStream = null;
    }
    mediaRecorder = null;
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const res = String(reader.result || '');
        const idx = res.indexOf(',');
        resolve(idx >= 0 ? res.slice(idx + 1) : res);
      };
      reader.onerror = () => reject(new Error('오디오 변환에 실패했어요.'));
      reader.readAsDataURL(blob);
    });
  }

  async function startGeminiAudioMic() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      mediaStream = stream;
      audioChunks = [];
      const mimeType = pickAudioMimeType();
      const opts = mimeType
        ? { mimeType, audioBitsPerSecond: 16000 }
        : { audioBitsPerSecond: 16000 };

      let rec;
      try {
        rec = new MediaRecorder(stream, opts);
      } catch (_) {
        rec = new MediaRecorder(stream);
      }
      mediaRecorder = rec;
      const actualMime = rec.mimeType || mimeType || 'audio/webm';
      const prefixSnapshot = $('#chatInput').value.trim();

      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) audioChunks.push(e.data);
      };

      rec.onstop = () => {
        const chunksCopy = audioChunks.slice();
        audioChunks = [];
        cleanupMediaStream();
        const blob = new Blob(chunksCopy, { type: actualMime });
        sendAudioMessage(blob, actualMime, prefixSnapshot);
      };

      micMode = 'gemini';
      userWantsRecording = true;
      recordStartedAt = Date.now();
      updateMicButtons();

      const { isIOS, isSafari } = isAppleWebKit();
      if (isIOS || isSafari) rec.start();
      else rec.start(250);
      startMicWave(stream);
      clearInterval(recordTimerInterval);
      recordTimerInterval = setInterval(() => {
        if (!userWantsRecording) return;
        updateMicButtons();
        if (Date.now() - recordStartedAt >= 60000) {
          stopMic();
        }
      }, 500);

      showToast('AI 정밀 녹음 시작! 다 말한 뒤 [끝]을 눌러 주세요.');
    } catch (err) {
      cleanupMediaStream();
      userWantsRecording = false;
      micMode = 'none';
      updateMicButtons();
      if (err && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) {
        showToast('브라우저에서 마이크 권한을 허용해 주세요.');
      } else {
        showToast('마이크를 열 수 없어요. 기기 마이크 권한을 확인해 주세요.');
      }
    }
  }

  function launchRecognitionSession() {
    if (!userWantsRecording) return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;

    const rec = new SR();
    recognition = rec;
    const sttLangMap = { ja: 'ja-JP', en: 'en-US', zh: 'zh-CN', es: 'es-ES', ko: 'ko-KR' };
    const strictSpeakLang = state.mode === 'opic' ? getCertExamLang() : (state.userSpeakLang || state.lang || 'ja');
    rec.lang = sttLangMap[strictSpeakLang] || 'ja-JP';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    let sessionFinal = '';

    rec.onresult = (e) => {
      // Deduplicate Android Chrome's cumulative isFinal bug & strictly filter by userSpeakLang
      const finalParts = [];
      let interim = '';
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i];
        const rawTxt = (res[0] ? res[0].transcript : '').trim();
        const txt = filterTranscriptByLang(rawTxt, strictSpeakLang);
        if (!txt) continue;
        if (res.isFinal) {
          const prev = finalParts.length ? finalParts[finalParts.length - 1] : '';
          if (prev && txt === prev) {
            continue;
          } else if (prev && txt.startsWith(prev)) {
            finalParts[finalParts.length - 1] = txt;
          } else if (prev && prev.endsWith(txt)) {
            continue;
          } else {
            finalParts.push(txt);
          }
        } else {
          interim = txt;
        }
      }
      sessionFinal = finalParts.join(' ').trim();
      const base = micConfirmedText.trim();
      let combined = base;
      if (sessionFinal) {
        if (!combined) combined = sessionFinal;
        else if (sessionFinal.startsWith(combined)) combined = sessionFinal;
        else if (!combined.endsWith(sessionFinal)) combined = `${combined} ${sessionFinal}`;
      }
      if (interim && !combined.endsWith(interim)) {
        combined = combined ? `${combined} ${interim}` : interim;
      }
      micLiveText = combined.replace(/\s+/g, ' ').trim();
      if (micLiveText) {
        draftCameFromVoice = true;
        markUserActive();
      }
      $('#chatInput').value = micLiveText;

      if (state.handsFree && userWantsRecording && micLiveText) {
        clearTimeout(handsFreeSilenceTimer);
        const waitMs = ([2, 3, 4, 5].includes(Number(state.handsFreeSilenceSec)) ? Number(state.handsFreeSilenceSec) : 3) * 1000;
        handsFreeSilenceTimer = setTimeout(() => {
          handsFreeSilenceTimer = null;
          if (state.handsFree && userWantsRecording && micMode === 'webspeech' && ($('#chatInput').value || micLiveText).trim()) {
            stopMic({ silent: false });
          }
        }, waitMs);
      }
    };

    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        userWantsRecording = false;
        micMode = 'none';
        updateMicButtons();
        showToast('브라우저 주소창에서 마이크 권한을 허용해 주세요.');
        return;
      }
      if (e.error === 'audio-capture') {
        userWantsRecording = false;
        micMode = 'none';
        updateMicButtons();
        showToast('마이크 장치를 찾을 수 없어요.');
      }
    };

    rec.onend = () => {
      if (sessionFinal) {
        const base = micConfirmedText.trim();
        if (!base) micConfirmedText = `${sessionFinal} `;
        else if (sessionFinal.startsWith(base)) micConfirmedText = `${sessionFinal} `;
        else if (!base.endsWith(sessionFinal)) micConfirmedText = `${base} ${sessionFinal} `;
        sessionFinal = '';
      }
      if (recognition === rec) recognition = null;

      if (userWantsRecording) {
        clearTimeout(micRestartTimer);
        micRestartTimer = setTimeout(() => {
          if (userWantsRecording) launchRecognitionSession();
        }, 30);
      } else {
        updateMicButtons();
      }
    };

    try {
      rec.start();
    } catch (_) {
      if (userWantsRecording) {
        clearTimeout(micRestartTimer);
        micRestartTimer = setTimeout(() => {
          if (userWantsRecording) launchRecognitionSession();
        }, 250);
      }
    }
  }

  async function transcribeWithGroqAndSend(blob, mimeType, existingPrefix) {
    if (!blob || blob.size < 400) {
      showToast('녹음된 소리가 너무 짧아요. 조금 더 크게 말해 주세요.');
      return;
    }
    try {
      const vUrl = URL.createObjectURL(blob);
      createdVoiceUrls.push(vUrl);
      lastRecordedVoiceUrl = vUrl;
      const approxSec = Math.max(1.2, blob.size / 16000);
      lastRecordedWpm = `${Math.round(Math.min(220, Math.max(45, (blob.size / 320) / (approxSec / 60))))} 속도`;
    } catch (_) {}
    const strictSpeakLang = state.mode === 'opic' ? getCertExamLang() : (state.userSpeakLang || state.lang || 'ja');
    isTranscribing = true;
    updateMicButtons();
    try {
      const audioBase64 = await blobToBase64(blob);
      const r = await fetch('/api/stt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          audioMimeType: mimeType || blob.type || 'audio/webm',
          lang: strictSpeakLang
        })
      });
      if (!r.ok) throw new Error('Groq STT failed');
      const d = await r.json();
      const cleaned = filterTranscriptByLang(d.text || '', strictSpeakLang);
      const combined = [existingPrefix, cleaned].filter(Boolean).join(' ').trim();
      isTranscribing = false;
      updateMicButtons();
      if (!combined) {
        showToast('목소리가 잘 들리지 않았어요. 다시 말해 주세요.');
        return;
      }
      if (state.voiceAutoSend) {
        sendMessage(combined, 'groq_whisper');
      } else {
        $('#chatInput').value = combined;
        draftCameFromVoice = true;
      }
    } catch (_) {
      isTranscribing = false;
      updateMicButtons();
      // Fallback to Gemini audio turn if Groq temporarily fails
      sendAudioMessage(blob, mimeType, existingPrefix);
    }
  }

  let previewRec = null;
  let mobileLiveSttTimer = null;
  let mobileLiveSttInFlight = false;

  function stopLivePreviewRec() {
    if (mobileLiveSttTimer) {
      clearInterval(mobileLiveSttTimer);
      mobileLiveSttTimer = null;
    }
    mobileLiveSttInFlight = false;
    if (previewRec) {
      try { previewRec.abort(); } catch (_) {}
      previewRec = null;
    }
  }

  function startMobileChunkLivePreview(actualMime, strictSpeakLang, existingPrefix) {
    if (mobileLiveSttTimer) clearInterval(mobileLiveSttTimer);
    mobileLiveSttInFlight = false;
    let previewCalls = 0;
    mobileLiveSttTimer = setInterval(async () => {
      if (!userWantsRecording || mobileLiveSttInFlight || !audioChunks.length) return;
      // Cap live previews to max 6 calls & <450KB so long 30-60s recordings never flood /api/stt rate limit!
      if (previewCalls >= 6) return;
      const snapBlob = new Blob(audioChunks.slice(), { type: actualMime });
      if (snapBlob.size < 1800 || snapBlob.size > 450 * 1024) return;
      mobileLiveSttInFlight = true;
      previewCalls += 1;
      try {
        const audioBase64 = await blobToBase64(snapBlob);
        if (!userWantsRecording) return;
        const r = await fetch('/api/stt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ audioBase64, audioMimeType: actualMime, lang: strictSpeakLang })
        });
        if (!r.ok || !userWantsRecording) return;
        const d = await r.json();
        const cleaned = filterTranscriptByLang(d?.text || '', strictSpeakLang);
        if (cleaned && userWantsRecording) {
          const inp = $('#chatInput');
          if (inp) {
            inp.value = [existingPrefix, cleaned].filter(Boolean).join(' ').trim();
            inp.scrollLeft = inp.scrollWidth;
          }
        }
      } catch (_) {
      } finally {
        mobileLiveSttInFlight = false;
      }
    }, 2800);
  }

  function startLivePreviewRec(strictSpeakLang, existingPrefix) {
    stopLivePreviewRec();
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    try {
      const pRec = new SR();
      previewRec = pRec;
      const sttLangMap = { ja: 'ja-JP', en: 'en-US', zh: 'zh-CN', es: 'es-ES', ko: 'ko-KR' };
      pRec.lang = sttLangMap[strictSpeakLang] || 'ja-JP';
      pRec.continuous = true;
      pRec.interimResults = true;
      pRec.onresult = (e) => {
        if (!userWantsRecording) return;
        let txt = '';
        for (let i = 0; i < e.results.length; i++) {
          txt += (e.results[i][0]?.transcript || '') + ' ';
        }
        const cleaned = filterTranscriptByLang(txt, strictSpeakLang);
        if (cleaned) {
          $('#chatInput').value = [existingPrefix, cleaned].filter(Boolean).join(' ').trim();
        }
      };
      pRec.onerror = () => {};
      pRec.start();
    } catch (_) {}
  }

  async function startGroqWhisperMic() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      mediaStream = stream;
      audioChunks = [];
      const mimeType = pickAudioMimeType();
      const opts = mimeType ? { mimeType, audioBitsPerSecond: 24000 } : { audioBitsPerSecond: 24000 };
      let rec;
      try { rec = new MediaRecorder(stream, opts); } catch (_) { rec = new MediaRecorder(stream); }
      mediaRecorder = rec;
      const actualMime = rec.mimeType || mimeType || 'audio/webm';
      const prefixSnapshot = $('#chatInput').value.trim();
      const strictSpeakLang = state.mode === 'opic' ? getCertExamLang() : (state.userSpeakLang || state.lang || 'ja');

      rec.ondataavailable = (e) => { if (e.data && e.data.size > 0) audioChunks.push(e.data); };
      rec.onstop = () => {
        stopLivePreviewRec();
        const chunksCopy = audioChunks.slice();
        audioChunks = [];
        cleanupMediaStream();
        const blob = new Blob(chunksCopy, { type: actualMime });
        transcribeWithGroqAndSend(blob, actualMime, prefixSnapshot);
      };

      micMode = 'gemini'; // uses same MediaRecorder stop lifecycle
      userWantsRecording = true;
      recordStartedAt = Date.now();
      updateMicButtons();
      const { isIOS, isSafari } = isAppleWebKit();
      const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
      // Use 1s timeslice on mobile/desktop so chunks stream continuously for real-time live preview
      rec.start(isMobile ? 1000 : 250);
      startMicWave(stream);
      if (isMobile || isIOS || isSafari) {
        // Mobile browsers cannot share mic between getUserMedia & WebSpeechRecognition:
        // Stream accumulated chunks to 0.2s Groq Whisper every 1.6s for rock-solid live typing!
        startMobileChunkLivePreview(actualMime, strictSpeakLang, prefixSnapshot);
      } else {
        startLivePreviewRec(strictSpeakLang, prefixSnapshot);
      }
      clearInterval(recordTimerInterval);
      recordTimerInterval = setInterval(() => {
        if (!userWantsRecording) return;
        updateMicButtons();
        if (Date.now() - recordStartedAt >= 60000) stopMic();
      }, 500);
    } catch (err) {
      stopLivePreviewRec();
      cleanupMediaStream();
      userWantsRecording = false;
      micMode = 'none';
      updateMicButtons();
      showToast('브라우저에서 마이크 권한을 허용해 주세요.');
    }
  }

  function startMic(opts = {}) {
    const fromHandsFree = Boolean(opts && opts.fromHandsFree === true);
    if (userWantsRecording || isTranscribing) return;
    clearHandsFreeTimers();
    stopAudio();

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const canMediaRec = Boolean(
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function' &&
      typeof window.MediaRecorder !== 'undefined'
    );

    // 1) Primary ultra-accurate 0.25s Groq Whisper Large-v3-Turbo (when GROQ_API_KEY is set on server)
    if (config.groqSttEnabled && !state.handsFree && canMediaRec) {
      startGroqWhisperMic();
      return;
    }

    // 2) Gemini Audio STT fallback
    if ((!SR || (state.useAiVoice && !state.handsFree)) && config.hasApiKey && canMediaRec) {
      startGeminiAudioMic();
      return;
    }

    if (!SR) {
      showToast('⚙️ API 키를 연결하면 모바일/PC 모두에서 음성인식을 쓸 수 있어요.');
      return;
    }

    const currentVal = $('#chatInput').value.trim();
    micConfirmedText = currentVal ? `${currentVal} ` : '';
    micLiveText = micConfirmedText;
    micMode = 'webspeech';
    userWantsRecording = true;
    recordStartedAt = Date.now();
    updateMicButtons();
    startMicWave(null);
    launchRecognitionSession();
    if (fromHandsFree) {
      showToast(`🎙️ 말씀해 주세요 (${state.handsFreeSilenceSec || 3}초 침묵 시 자동 전송)`, 1800);
    } else if (state.handsFree) {
      showToast(`핸즈프리 시작! 말을 멈추면 ${state.handsFreeSilenceSec || 3}초 뒤 자동 전송돼요.`);
    } else {
      showToast('녹음 시작! 말하는 대로 바로 입력돼요. 끝나면 [끝]을 눌러 주세요.');
    }
  }

  let pendingWebSpeechStopFlush = null;

  function stopMic(opts = {}) {
    const silent = Boolean(opts && opts.silent === true);
    clearHandsFreeTimers();
    clearTimeout(micRestartTimer);
    clearInterval(recordTimerInterval);
    recordTimerInterval = null;

    if (pendingWebSpeechStopFlush) {
      const fn = pendingWebSpeechStopFlush;
      pendingWebSpeechStopFlush = null;
      fn(silent);
      return;
    }

    if (micMode === 'gemini') {
      stopLivePreviewRec();
      userWantsRecording = false;
      micMode = 'none';
      if (silent) {
        audioChunks = [];
        if (mediaRecorder) {
          mediaRecorder.onstop = null;
          if (mediaRecorder.state !== 'inactive') {
            try { mediaRecorder.stop(); } catch (_) {}
          }
        }
        cleanupMediaStream();
      } else if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        try { mediaRecorder.stop(); } catch (_) { cleanupMediaStream(); }
      } else {
        cleanupMediaStream();
      }
      updateMicButtons();
      return;
    }

    if (!userWantsRecording && !recognition) return;
    stopMicWave();
    userWantsRecording = false;
    micMode = 'none';
    updateMicButtons();
    $('#chatInput').blur();

    const activeRec = recognition;
    let flushed = false;
    const flushFinalTranscript = (forceSilent = silent) => {
      if (flushed) return;
      flushed = true;
      pendingWebSpeechStopFlush = null;
      const finalVal = ($('#chatInput').value || micLiveText || micConfirmedText).trim();
      micConfirmedText = '';
      micLiveText = '';
      if (!forceSilent && finalVal) {
        if (state.voiceAutoSend) {
          sendMessage(finalVal, 'webspeech');
          return;
        }
        $('#chatInput').value = finalVal;
      }
    };

    if (activeRec && !silent) {
      // Allow 80ms grace period so the browser finalizes the last syllable cleanly instead of clipping it
      pendingWebSpeechStopFlush = flushFinalTranscript;
      const flushTimer = setTimeout(() => flushFinalTranscript(false), 80);
      activeRec.addEventListener('end', () => {
        clearTimeout(flushTimer);
        flushFinalTranscript(false);
      }, { once: true });
      try { activeRec.stop(); } catch (_) {
        clearTimeout(flushTimer);
        flushFinalTranscript(false);
      }
      return;
    }

    if (activeRec) {
      try { activeRec.abort(); } catch (_) {}
      if (recognition === activeRec) recognition = null;
    }
    flushFinalTranscript(true);
  }

  // ---------- LinkedIn-Style Partner Profile Modal ----------
  function openProfileModal() {
    clearHandsFreeTimers();
    const p = getActivePersonaObj();
    $('#profileAvatar').innerHTML = renderAvatarInner(p);
    $('#profileName').textContent = p.name || '';
    $('#profileRole').textContent = p.role || '';

    const effectiveLang = state.mode === 'opic' ? getCertExamLang() : state.lang;
    const langTagMap = { ja: '일본어 회화', en: '영어 회화', zh: '중국어 회화', es: '스페인어 회화', ko: '한국어 회화' };
    const langTag = langTagMap[effectiveLang] || effectiveLang.toUpperCase();
    const { edgeVoice } = resolvePersonaVoice(p, effectiveLang);
    const voiceName = p.qwenVoice || edgeVoice.replace(/^(ja-JP|en-US|en-GB|en-AU|zh-CN-liaoning|zh-CN-shaanxi|zh-CN|es-ES|es-MX|ko-KR)-/, '').replace(/MultilingualNeural|Neural/, '');
    const accentTag = p.qwenVoice
      ? 'Qwen3 Neural'
      : (edgeVoice.startsWith('en-GB')
        ? '영국 런던 발음'
        : (edgeVoice.startsWith('en-AU')
          ? '호주 발음'
          : (edgeVoice.startsWith('es-MX')
            ? '멕시코 스페인어'
            : (edgeVoice.startsWith('es-ES')
              ? '스페인 마드리드'
              : (edgeVoice.startsWith('zh-CN-liaoning')
                ? '중국 동북 사투리'
                : (edgeVoice.startsWith('zh-CN')
                  ? '중국 표준어'
                  : (edgeVoice.startsWith('ko-KR')
                    ? '한국어 성우'
                    : (effectiveLang === 'en' ? '미국 발음' : '네이티브 성우'))))))));
    $('#profileBadges').innerHTML = `
      <span class="profile-badge">${escapeHtml(langTag)}</span>
      <span class="profile-badge">${escapeHtml(accentTag)}${voiceName ? ` · ${escapeHtml(voiceName)}` : ''}</span>
    `;

    $('#profilePrompt').textContent = p.prompt || (
      state.mode === 'opic'
        ? 'ACTFL OPIc 기준(시제 일관성·필러·구체성·어휘력)으로 IM~AL 등급을 엄격하게 코칭하는 전담 평가관입니다.'
        : (state.mode === 'crisis'
          ? '다양한 실제 해외 돌발상황 속 상대방 역할을 리얼하게 연기하며 실전 대처력을 훈련합니다.'
          : '일본·미국·유럽·호주·중국 현지 문화 TMI로 자연스럽게 수다를 이어가는 파트너입니다.')
    );
    $('#profileStyle').textContent = p.speechStyle || (
      state.mode === 'opic'
        ? '실제 OPIc 시험관 톤 · 답변 직후 예상 등급과 AL 업그레이드 예문 제시'
        : '상황에 맞는 자연스러운 현지 원어민 구어체'
    );

    const dossierEl = $('#profileDossier');
    if (dossierEl) {
      const aff = getPersonaAffinityLevel(p.id);
      if (p.lore && state.mode === 'free') {
        const L = p.lore;
        const pct = Math.min(100, Math.round((aff.turns / 20) * 100));
        if (L.evolvesAtLv4 && aff.lv >= 4 && p.evolvedRole) {
          $('#profileRole').textContent = `${p.evolvedRole} (Lv.${aff.lv} 진화 완료!)`;
        }
        const cards = [
          { lv: 2, title: '✨ 성격 · 말버릇 & 취향', text: L.quirks || '대화를 나누며 알아가는 중이에요.' },
          { lv: 3, title: '💭 요즘 가장 큰 고민', text: L.currentArc || '조금 더 친해지면 속마음을 들려줄 거예요.' },
          { lv: 4, title: L.evolvesAtLv4 ? '🎉 관계 업그레이드 (점원 → 찐친구)' : '💫 우리만의 비하인드 서사', text: L.backstory || '' },
          { lv: 5, title: '🤫 아무에게도 말 안 한 비밀', text: L.secret || '' }
        ];
        dossierEl.innerHTML = `
          <div class="dossier-head">
            <span>💖 친밀도 Lv.${aff.lv} (${aff.turns}턴 대화)</span>
            <span>${aff.lv >= 5 ? '전체 해금 완료 ✨' : `다음 해금까지 ${Math.max(1, (aff.lv * 5) - aff.turns)}턴`}</span>
          </div>
          <div class="dossier-bar"><div class="dossier-bar-fill" style="width:${pct}%"></div></div>
          ${cards.map((c) => {
            const open = aff.lv >= c.lv;
            return `
              <div class="dossier-item ${open ? 'unlocked' : 'locked'}">
                <div class="dossier-title">
                  <span>${escapeHtml(c.title)}</span>
                  <span class="dossier-tag">${open ? '🔓 해금' : `🔒 Lv.${c.lv}`}</span>
                </div>
                <p class="dossier-text">${open ? escapeHtml(c.text) : `대화를 자연스럽게 이어가다 보면 Lv.${c.lv}에서 블라인드가 열려요.`}</p>
              </div>
            `;
          }).join('')}
        `;
        dossierEl.classList.remove('hidden');
      } else {
        dossierEl.innerHTML = '';
        dossierEl.classList.add('hidden');
      }
    }
    const show = () => {
      if ($('#headerAvatar')) $('#headerAvatar').style.viewTransitionName = '';
      if ($('#profileAvatar')) $('#profileAvatar').style.viewTransitionName = 'partner-avatar';
      $('#profileModal').classList.remove('hidden');
    };
    if ($('#headerAvatar')) $('#headerAvatar').style.viewTransitionName = 'partner-avatar';
    window.HarukaUX?.transition ? window.HarukaUX.transition(show) : show();
  }

  function closeProfileModal() {
    const hide = () => {
      if ($('#profileAvatar')) $('#profileAvatar').style.viewTransitionName = '';
      if ($('#headerAvatar')) $('#headerAvatar').style.viewTransitionName = 'partner-avatar';
      $('#profileModal').classList.add('hidden');
      setTimeout(() => { if ($('#headerAvatar')) $('#headerAvatar').style.viewTransitionName = ''; }, 350);
    };
    window.HarukaUX?.transition ? window.HarukaUX.transition(hide) : hide();
  }

  function renderSilenceSecChips() {
    document.querySelectorAll('#silenceSecChips .silence-chip').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.sec) === pendingSilenceSec);
    });
  }

  // ---------- Settings ----------
  async function openSettings() {
    clearHandsFreeTimers();
    $('#inputApiKey').value = config.apiKey || '';
    $('#selectModel').value = VALID_MODELS.includes(config.model) ? config.model : VALID_MODELS[0];
    const lvlEl = $('#selectLevel');
    if (lvlEl) lvlEl.value = ['beginner', 'intermediate', 'native'].includes(state.level) ? state.level : 'intermediate';
    const uiLangEl = $('#selectUiLang');
    if (uiLangEl) uiLangEl.value = ['auto', 'ko', 'ja', 'en', 'zh', 'es'].includes(state.uiLang) ? state.uiLang : 'auto';
    const r = Number(config.speechRate || 1.15);
    $('#rangeSpeed').value = String(r);
    $('#speedVal').textContent = `${r.toFixed(2)}x`;
    $('#toggleAutoSpeak').checked = Boolean(state.autoSpeak);
    const bl = $('#toggleBlindListening');
    if (bl) bl.checked = Boolean(state.blindListening);
    const hf = $('#toggleHandsFree');
    if (hf) hf.checked = Boolean(state.handsFree);
    pendingSilenceSec = [2, 3, 4, 5].includes(Number(state.handsFreeSilenceSec)) ? Number(state.handsFreeSilenceSec) : 3;
    const hfRow = $('#handsFreeDelayRow');
    if (hfRow) hfRow.classList.toggle('hidden', !state.handsFree);
    renderSilenceSecChips();
    const vas = $('#toggleVoiceAutoSend');
    if (vas) vas.checked = Boolean(state.voiceAutoSend);
    const aiv = $('#toggleAiVoice');
    if (aiv) aiv.checked = Boolean(state.useAiVoice);
    const urd = $('#toggleUserReading');
    if (urd) urd.checked = Boolean(state.showUserReading);
    const ard = $('#toggleAiReading');
    if (ard) ard.checked = Boolean(state.showAiReading);
    const tc = $('#toggleTopicChips');
    if (tc) tc.checked = state.showTopicChips !== false;
    $('#toggleMeaning').checked = Boolean(state.showMeaning);
    const pinRow = $('#adminPinRow');
    if (pinRow) pinRow.classList.add('hidden');
    const adminPanel = $('#adminSecretPanel');
    if (adminPanel) adminPanel.classList.add('hidden');
    const pinInp = $('#inputAdminPin');
    if (pinInp) pinInp.value = '';
    $('#settingsModal').classList.remove('hidden');
  }

  function closeSettings() {
    $('#settingsModal').classList.add('hidden');
  }

  async function saveSettings() {
    const lvlEl = $('#selectLevel');
    if (lvlEl && ['beginner', 'intermediate', 'native'].includes(lvlEl.value)) {
      state.level = lvlEl.value;
    }
    const uiLangEl = $('#selectUiLang');
    if (uiLangEl && ['auto', 'ko', 'ja', 'en', 'zh', 'es'].includes(uiLangEl.value)) {
      state.uiLang = uiLangEl.value;
    }
    state.autoSpeak = $('#toggleAutoSpeak').checked;
    const bl = $('#toggleBlindListening');
    if (bl) state.blindListening = bl.checked;
    const hf = $('#toggleHandsFree');
    if (hf) state.handsFree = hf.checked;
    state.handsFreeSilenceSec = [2, 3, 4, 5].includes(pendingSilenceSec) ? pendingSilenceSec : 3;
    const vas = $('#toggleVoiceAutoSend');
    if (vas) state.voiceAutoSend = vas.checked;
    const aiv = $('#toggleAiVoice');
    if (aiv) state.useAiVoice = aiv.checked;
    const urd = $('#toggleUserReading');
    if (urd) state.showUserReading = urd.checked;
    const ard = $('#toggleAiReading');
    if (ard) state.showAiReading = ard.checked;
    const tc = $('#toggleTopicChips');
    if (tc) state.showTopicChips = tc.checked;
    state.autoSpeakMigratedV2 = true;
    state.voiceDefaultMigratedV3 = true;
    state.voiceAutoSendMigratedV4 = true;
    state.showMeaning = $('#toggleMeaning').checked;
    await saveState();

    config.apiKey = $('#inputApiKey').value.trim();
    config.model = VALID_MODELS.includes($('#selectModel').value) ? $('#selectModel').value : VALID_MODELS[0];
    config.speechRate = Math.min(1.6, Math.max(0.75, Number($('#rangeSpeed').value) || 1.15));
    config.hasApiKey = Boolean(config.apiKey);
    writeLocalJson(LS_CONFIG_KEY, config);

    // Also sync to local file when running on localhost PC
    if (!config.isCloud) {
      fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: config.apiKey,
          model: config.model,
          speechRate: config.speechRate,
          voicevoxEnabled: config.voicevoxEnabled
        })
      }).catch(() => {});
    }

    if (config.hasApiKey) {
      for (const k of Object.keys(state.conversations)) {
        state.conversations[k] = (state.conversations[k] || []).filter((m) => m.role !== 'notice');
      }
      await saveState();
    }
    applyUiLang();
    renderHeader();
    renderPersonaBar();
    renderMessages();
    closeSettings();
    showToast('설정을 내 브라우저에 저장했어요');
  }

  function openDrawer() {
    clearHandsFreeTimers();
    renderStreakWidget();
    renderQuotaWidget();
    updatePhraseCountBadge();
    renderDrawerState();
    $('#modeDrawer').classList.remove('hidden');
    window.HarukaUX?.staggerChildren($('#modeDrawer .drawer-body'), '.toss-item');
  }

  function closeDrawer() {
    $('#modeDrawer').classList.add('hidden');
  }

  function prefetchActiveOpening() {
    const effectiveLang = state.mode === 'opic' ? getCertExamLang() : state.lang;
    const p = getActivePersonaObj();
    const msgs = getMessages(getActiveConversationKey(), effectiveLang);
    const lastAi = [...msgs].reverse().find((m) => m.role === 'ai');
    if (lastAi?.jp) prefetchTts(lastAi.jp, p, effectiveLang);
  }

  async function handleModeAction(action) {
    stopAudio();
    stopMic({ silent: true });
    cancelInFlightChat();
    closeDrawer();

    if (action === 'tmi') {
      state.mode = 'tmi';
      const convKey = `tmi_${state.lang}`;
      const t = await pickFreshTmi(state.lang, state.tmiRegion);
      modeSuggestionsOpen = false;
      state.conversations[convKey] = [t];
      await saveState();
      renderHeader();
      renderPersonaBar();
      renderMessages();
      if (state.autoSpeak) speak(t.jp, TMI_PERSONA, state.lang);
      else prefetchTts(t.jp, TMI_PERSONA, state.lang);
      return;
    }

    if (action === 'dating') {
      modeSuggestionsOpen = false;
      await startRandomDating();
      return;
    }

    if (action === 'crisis') {
      state.mode = 'crisis';
      modeSuggestionsOpen = false;
      const convKey = `crisis_${state.lang}`;
      const c = await pickFreshCrisis(state.lang);
      state.conversations[convKey] = [c];
      await saveState();
      renderHeader();
      renderPersonaBar();
      renderMessages();
      if (state.autoSpeak) speak(c.jp, CRISIS_PERSONA, state.lang);
      else prefetchTts(c.jp, CRISIS_PERSONA, state.lang);
      return;
    }

    if (action === 'free') {
      state.mode = 'free';
      modeSuggestionsOpen = false;
      syncActivePersonaForLang(state.lang);
      await saveState();
      renderHeader();
      renderPersonaBar();
      renderMessages();
      prefetchActiveOpening();
      return;
    }

    if (action === 'random_topic') {
      state.mode = 'free';
      syncActivePersonaForLang(state.lang);
      const convKey = state.activePersonaId;
      const opening = await pickFreshOpening(convKey, state.lang);
      state.conversations[convKey] = [opening];
      await saveState();
      renderHeader();
      renderPersonaBar();
      renderMessages();
      if (state.autoSpeak) speak(opening.jp, getActivePersonaObj(), state.lang);
      else prefetchTts(opening.jp, getActivePersonaObj(), state.lang);
      return;
    }

    if (action === 'opic_coach') {
      state.mode = 'opic';
      modeSuggestionsOpen = false;
      await saveState();
      renderHeader();
      renderPersonaBar();
      renderMessages();
      prefetchActiveOpening();
      return;
    }

    if (action === 'opic_random') {
      state.mode = 'opic';
      modeSuggestionsOpen = false;
      const q = await pickFreshOpicQuestion(state.opicGrade);
      state.conversations.opic_coach_eva = [q];
      await saveState();
      renderHeader();
      renderPersonaBar();
      renderMessages();
      setCertBarCollapsed(true);
      if (state.autoSpeak) speak(q.jp, OPIC_PERSONA, getCertExamLang());
      else prefetchTts(q.jp, OPIC_PERSONA, getCertExamLang());
    }
  }

  // ---------- Events ----------
  function bind() {
    $('#btnMenu').addEventListener('click', openDrawer);
    $('#btnCloseDrawer').addEventListener('click', closeDrawer);
    $('#modeDrawer').addEventListener('click', (e) => {
      if (e.target === $('#modeDrawer')) closeDrawer();
    });

    $('#btnPartnerProfile').addEventListener('click', openProfileModal);
    $('#btnCloseProfile').addEventListener('click', closeProfileModal);
    $('#profileModal').addEventListener('click', (e) => {
      if (e.target === $('#profileModal')) closeProfileModal();
    });
    $('#btnProfileVoice').addEventListener('click', () => {
      const effectiveLang = state.mode === 'opic' ? getCertExamLang() : state.lang;
      const p = getActivePersonaObj();
      const msgs = getMessages(getActiveConversationKey(), effectiveLang);
      const lastAi = [...msgs].reverse().find((m) => m.role === 'ai');
      const fallbackSrc = (effectiveLang === 'en' && p.defaultOpeningEn) ? p.defaultOpeningEn : p.defaultOpening;
      const sampleText = lastAi?.jp || fallbackSrc?.jp || '';
      if (sampleText) speak(sampleText, p, effectiveLang);
    });

    $('#btnLangPair').addEventListener('click', openLangPairModal);
    $('#btnCloseLangPair').addEventListener('click', closeLangPairModal);
    $('#btnApplyLangPair').addEventListener('click', applyLangPair);
    $('#langPairModal').addEventListener('click', (e) => {
      if (e.target === $('#langPairModal')) closeLangPairModal();
    });

    $('#btnSettings').addEventListener('click', openSettings);
    $('#btnCloseSettings').addEventListener('click', closeSettings);
    $('#btnSaveSettings').addEventListener('click', saveSettings);

    const toggleHandsFreeEl = $('#toggleHandsFree');
    if (toggleHandsFreeEl) {
      toggleHandsFreeEl.addEventListener('change', (e) => {
        const hfRow = $('#handsFreeDelayRow');
        if (hfRow) hfRow.classList.toggle('hidden', !e.target.checked);
      });
    }

    const btnOpenPhrases = $('#btnOpenPhrases');
    if (btnOpenPhrases) btnOpenPhrases.addEventListener('click', openPhrasesModal);
    if ($('#btnOpenVocab')) $('#btnOpenVocab').addEventListener('click', openVocabModal);
    if ($('#btnOpenCurriculum')) $('#btnOpenCurriculum').addEventListener('click', openCurriculumModal);
    if ($('#btnCloseCurriculum')) $('#btnCloseCurriculum').addEventListener('click', () => $('#curriculumModal').classList.add('hidden'));
    if ($('#btnOpenQuiz')) $('#btnOpenQuiz').addEventListener('click', openQuizModal);
    if ($('#btnCloseQuiz')) $('#btnCloseQuiz').addEventListener('click', () => $('#quizModal').classList.add('hidden'));
    if ($('#btnOpenTmiOx')) $('#btnOpenTmiOx').addEventListener('click', openTmiOxModal);
    if ($('#btnCloseTmiOx')) $('#btnCloseTmiOx').addEventListener('click', () => $('#tmiOxModal').classList.add('hidden'));
    if ($('#btnTmiOxTrue')) $('#btnTmiOxTrue').addEventListener('click', () => answerTmiOx(true));
    if ($('#btnTmiOxFalse')) $('#btnTmiOxFalse').addEventListener('click', () => answerTmiOx(false));
    if ($('#btnNextTmiOx')) $('#btnNextTmiOx').addEventListener('click', renderNextTmiOx);
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-toggle-crisis-tr]');
      if (!btn) return;
      const box = document.getElementById(`crisisTr_${btn.dataset.toggleCrisisTr}`);
      if (!box) return;
      const willShow = box.classList.contains('hidden');
      box.classList.toggle('hidden', !willShow);
      btn.textContent = willShow ? '🌐 번역 숨기기' : '🌐 번역 보기';
    });
    if ($('#btnNextQuiz')) $('#btnNextQuiz').addEventListener('click', () => { quizCursor += 1; renderQuizCard(); });
    if ($('#btnOpenMemoryFromSettings')) {
      $('#btnOpenMemoryFromSettings').addEventListener('click', () => {
        closeSettings();
        openMemoryModal();
      });
    }
    if ($('#btnCloseWordPop')) $('#btnCloseWordPop').addEventListener('click', () => $('#wordPopModal').classList.add('hidden'));
    document.addEventListener('click', (e) => {
      const pop = $('#wordPopModal');
      if (!pop || pop.classList.contains('hidden')) return;
      const card = pop.querySelector('.word-pop-card');
      if (card && !card.contains(e.target) && !e.target.closest('.tap-word')) {
        pop.classList.add('hidden');
      }
    });
    if ($('#btnWordPopSpeak')) {
      $('#btnWordPopSpeak').addEventListener('click', () => {
        if (activeWordLookup?.word) speak(activeWordLookup.word, null, activeWordLookup.lang);
      });
    }
    if ($('#btnWordPopSave')) {
      $('#btnWordPopSave').addEventListener('click', () => {
        if (!activeWordLookup?.word) return;
        toggleSavedPhrase({
          text: activeWordLookup.word,
          reading: activeWordLookup.reading,
          ko: activeWordLookup.meaning,
          lang: activeWordLookup.lang,
          personaName: '📖 단어 사전'
        });
      });
    }
    if ($('#btnAudioPause')) $('#btnAudioPause').addEventListener('click', togglePauseResumeAudio);
    if ($('#btnAudioStop')) $('#btnAudioStop').addEventListener('click', stopAudio);
    document.querySelectorAll('#enCountryPopover .en-country-opt').forEach((opt) => {
      opt.addEventListener('click', (e) => {
        e.stopPropagation();
        const c = opt.dataset.enCountry || 'US';
        state.enCountry = c;
        const pop = $('#enCountryPopover');
        if (pop) pop.classList.add('hidden');
        const pool = getPersonas('en').filter((p) => {
          if (c === 'UK') return p.id.startsWith('en_uk_');
          if (c === 'AU') return p.id.startsWith('en_au_');
          return !p.id.startsWith('en_uk_') && !p.id.startsWith('en_au_');
        });
        if (pool.length && !pool.some((p) => p.id === state.activePersonaId)) {
          state.activePersonaId = pool[0].id;
          renderHeader();
          renderMessages();
        }
        renderPersonaBar();
        saveState();
        prefetchActiveOpening();
      });
    });
    document.addEventListener('click', (e) => {
      const pop = $('#enCountryPopover');
      if (pop && !pop.classList.contains('hidden') && !pop.contains(e.target) && e.target.id !== 'btnEnCountry') {
        pop.classList.add('hidden');
      }
    });
    // Unified Certification Teacher Mode Exam Selector (OPIc / IELTS / JLPT / HSKK / DELE / TOPIK)
    const CERT_EXAM_META = {
      opic: { lang: 'en', label: '🇺🇸 OPIc 시험관', q: "Let's start your OPIc practice! Tell me about a memorable trip you took recently—who did you go with, and what made it unforgettable?", ko: 'OPIc 실전 연습을 시작할게요! 최근 다녀온 기억에 남는 여행에 대해 누구와 갔고 왜 잊지 못할 경험이었는지 말해 보세요.' },
      ielts: { lang: 'en', label: '🇬🇧 IELTS 시험관', q: "Welcome to IELTS Speaking! Let's begin with Part 1: Do you prefer living in a big city or a quiet town, and why?", ko: 'IELTS 스피킹 Part 1을 시작할게요! 대도시와 조용한 소도시 중 어디에 사는 것을 더 선호하고 그 이유는 무엇인가요?' },
      jlpt: { lang: 'ja', label: '🇯🇵 JLPT 회화 코치', q: 'JLPT実践会話テストを始めましょう！最近あなたが一番興味を持っている社会や生活の話題について、理由も含めて話してみてください。', ko: 'JLPT 실전 회화 테스트를 시작할게요! 최근 가장 관심 있는 사회나 생활 주제에 대해 이유를 포함해 말해 보세요.' },
      hskk: { lang: 'zh', label: '🇨🇳 HSKK 시험관', q: '欢迎参加HSKK口语模拟练习！请谈一谈你平时怎么缓解工作或学习的压力，并举一个具体的例子。', ko: 'HSKK 구술 모의 연습에 오신 걸 환영해요! 평소 일이나 학업 스트레스를 어떻게 푸는지 구체적인 예를 들어 말해 보세요.' },
      dele: { lang: 'es', label: '🇪🇸 DELE 시험관', q: '¡Bienvenido a la prueba oral del DELE! Hábleme de una experiencia que le haya cambiado la forma de ver la vida.', ko: 'DELE 구술 시험 연습에 오신 걸 환영합니다! 삶을 바라보는 시각을 바꿔준 경험에 대해 이야기해 주세요.' },
      topik: { lang: 'ko', label: '🇰🇷 TOPIK 말하기 시험관', q: 'TOPIK 말하기 모의 평가를 시작하겠습니다. 요즘 사람들이 온라인 쇼핑을 선호하는 이유와 장단점에 대해 말씀해 주세요.', ko: 'Welcome to TOPIK Speaking! Explain why people prefer online shopping today and discuss its pros and cons.' }
    };
    document.querySelectorAll('#certExamChips .grade-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const exam = chip.dataset.certExam || 'opic';
        state.certExam = exam;
        document.querySelectorAll('#certExamChips .grade-chip').forEach((c) => c.classList.toggle('active', c.dataset.certExam === exam));
        const info = CERT_EXAM_META[exam] || CERT_EXAM_META.opic;
        state.lang = info.lang;
        state.userSpeakLang = info.lang;
        const msg = {
          role: 'ai',
          jp: info.q,
          ipa: '',
          reading: '',
          ko: info.ko,
          metaTag: `🎓 ${info.label}`,
          suggestions: []
        };
        state.conversations.opic_coach_eva = [msg];
        modeSuggestionsOpen = false;
        renderHeader();
        renderMessages();
        saveState();
        setCertBarCollapsed(true);
        speak(msg.jp, null, info.lang);
      });
    });

    // UI Scale Widget (60% ~ 100%, default 85% compact scale)
    const applyUiScale = (rawScale) => {
      const s = Number(rawScale);
      const valid = [0.6, 0.72, 0.85, 0.92, 1].includes(s) ? s : 0.85;
      document.documentElement.style.setProperty('--ui-scale', String(valid));
      try { localStorage.setItem('haruka_v2_ui_scale_v2', String(valid)); } catch (_) {}
      const valEl = $('#uiScaleVal');
      if (valEl) valEl.textContent = `${Math.round(valid * 100)}%`;
      document.querySelectorAll('#uiScaleChips .silence-chip').forEach((btn) => {
        btn.classList.toggle('active', Math.abs(Number(btn.dataset.uiScale) - valid) < 0.01);
      });
    };
    let savedUiScale = '0.85';
    try { savedUiScale = localStorage.getItem('haruka_v2_ui_scale_v2') || '0.85'; } catch (_) {}
    applyUiScale(savedUiScale);
    document.querySelectorAll('#uiScaleChips .silence-chip').forEach((btn) => {
      btn.addEventListener('click', () => applyUiScale(btn.dataset.uiScale));
    });

    if ($('#btnToggleCertBar')) {
      $('#btnToggleCertBar').addEventListener('click', () => {
        const bar = $('#opicInlineBar');
        if (bar) setCertBarCollapsed(!bar.classList.contains('collapsed'));
      });
    }
    syncCertBarSummary();

    if ($('#btnCloseVocab')) $('#btnCloseVocab').addEventListener('click', () => { stopVocabAutoPlay(); $('#vocabModal').classList.add('hidden'); });
    if ($('#btnToggleVocabBar')) {
      $('#btnToggleVocabBar').addEventListener('click', () => {
        const bar = $('#vocabStickyBar');
        const btn = $('#btnToggleVocabBar');
        if (!bar || !btn) return;
        const nextCollapsed = !bar.classList.contains('collapsed');
        bar.classList.toggle('collapsed', nextCollapsed);
        btn.setAttribute('aria-expanded', nextCollapsed ? 'false' : 'true');
        btn.textContent = nextCollapsed ? '▾ 필터' : '▴ 접기';
      });
    }
    if ($('#vocabLangTabs')) {
      $('#vocabLangTabs').addEventListener('click', (e) => {
        const b = e.target.closest('[data-vlang]');
        if (!b) return;
        stopVocabAutoPlay();
        vocabViewLang = b.dataset.vlang;
        vocabCertFilter = '전체';
        vocabCursor = 0;
        vocabListLimit = 80;
        renderVocabCard();
        ensureVocabLangLoaded(vocabViewLang).then(() => renderVocabCard());
      });
    }
    if ($('#vocabCertTabs')) {
      $('#vocabCertTabs').addEventListener('click', (e) => {
        const b = e.target.closest('[data-vcert]');
        if (!b) return;
        stopVocabAutoPlay();
        vocabCertFilter = b.dataset.vcert;
        vocabCursor = 0;
        ankiAnswerRevealed = false;
        renderVocabCard();
      });
    }
    if ($('#ankiStatusBar')) {
      $('#ankiStatusBar').addEventListener('click', (e) => {
        const b = e.target.closest('[data-anki-filter]');
        if (!b) return;
        stopVocabAutoPlay();
        vocabAnkiFilter = b.dataset.ankiFilter || 'all';
        vocabCursor = 0;
        vocabListLimit = 80;
        ankiAnswerRevealed = false;
        renderVocabCard();
      });
    }
    if ($('#btnAnkiReveal')) {
      $('#btnAnkiReveal').addEventListener('click', () => {
        ankiAnswerRevealed = true;
        window.HarukaUX?.playSound('tap');
        window.HarukaUX?.haptic('light');
        renderVocabCard();
      });
    }
    if ($('#vocabModeTabs')) {
      $('#vocabModeTabs').addEventListener('click', (e) => {
        const b = e.target.closest('[data-vmode]');
        if (!b) return;
        const order = ['card', 'list', 'auto'];
        const prevIdx = order.indexOf(vocabViewMode);
        const nextMode = b.dataset.vmode;
        const nextIdx = order.indexOf(nextMode);
        stopVocabAutoPlay();
        vocabViewMode = nextMode;
        renderVocabCard();
        const panelMap = { card: '#vocabCardPanel', list: '#vocabListPanel', auto: '#vocabAutoPanel' };
        window.HarukaMotion13?.slidePanel($(panelMap[nextMode]), nextIdx >= prevIdx ? 1 : -1);
      });
    }
    if ($('#vocabSearch')) $('#vocabSearch').addEventListener('input', renderVocabList);
    const bindMaskBtn = (id, key) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('click', () => {
        vocabMask[key] = !vocabMask[key];
        el.classList.toggle('active', vocabMask[key]);
        renderVocabList();
      });
    };
    bindMaskBtn('#btnMaskVocabWord', 'word');
    bindMaskBtn('#btnMaskVocabMeaning', 'meaning');
    bindMaskBtn('#btnMaskVocabReading', 'reading');

    if ($('#vocabFullList')) {
      $('#vocabFullList').addEventListener('click', (e) => {
        if (e.target.id === 'btnVocabLoadMore') {
          vocabListLimit += 80;
          renderVocabList();
          return;
        }
        const peek = e.target.closest('.masked-blur');
        if (peek) { peek.classList.toggle('peeked'); return; }
        const sp = e.target.closest('.btn-wb-speak');
        if (sp) { speak(sp.dataset.word, null, vocabViewLang); return; }
        const rst = e.target.closest('.btn-wb-reset-anki');
        if (rst) {
          const rid = rst.dataset.ankiReset;
          if (rid && ankiCardStore[rid]) {
            const prevCard = { ...ankiCardStore[rid] };
            const prevLegacy = vocabSrsMap[rid];
            delete ankiCardStore[rid];
            delete vocabSrsMap[rid];
            writeLocalJson(LS_ANKI_KEY, ankiCardStore);
            writeLocalJson(LS_VOCAB_SRS_KEY, vocabSrsMap);
            updateAnkiStatusCounts();
            renderVocabList();
            if (window.HarukaMotion13?.showUndoToast) {
              window.HarukaMotion13.showUndoToast('새 단어로 초기화했어요.', () => {
                ankiCardStore[rid] = prevCard;
                if (prevLegacy) vocabSrsMap[rid] = prevLegacy;
                writeLocalJson(LS_ANKI_KEY, ankiCardStore);
                writeLocalJson(LS_VOCAB_SRS_KEY, vocabSrsMap);
                updateAnkiStatusCounts();
                renderVocabList();
              });
            } else {
              showToast('↺ 새 단어로 초기화했어요.');
            }
          }
          return;
        }
      });
    }

    if ($('#btnToggleVocabAuto')) {
      $('#btnToggleVocabAuto').addEventListener('click', () => {
        if (vocabAutoRunning) { stopVocabAutoPlay(); return; }
        const deck = getFilteredVocabDeck();
        if (!deck.length) { showToast('재생할 단어가 없어요.'); return; }
        vocabAutoRunning = true;
        $('#btnToggleVocabAuto').textContent = '⏹ 자동 듣기 정지';
        let idx = 0;
        const playStep = () => {
          if (!vocabAutoRunning) return;
          const item = deck[idx % deck.length];
          if ($('#vocabAutoWord')) $('#vocabAutoWord').textContent = item.word;
          if ($('#vocabAutoReading')) $('#vocabAutoReading').textContent = item.reading || '';
          if ($('#vocabAutoMeaning')) $('#vocabAutoMeaning').textContent = `${item.meaning} — ${item.exampleKo || ''}`;
          speak(item.word, null, vocabViewLang, () => {
            if (!vocabAutoRunning) return;
            idx += 1;
            setTimeout(playStep, 1200);
          });
        };
        playStep();
      });
    }

    if ($('#phrasesSearch')) $('#phrasesSearch').addEventListener('input', renderPhrasesList);
    if ($('#btnMaskPhraseText')) {
      $('#btnMaskPhraseText').addEventListener('click', () => {
        phraseMaskText = !phraseMaskText;
        $('#btnMaskPhraseText').classList.toggle('active', phraseMaskText);
        renderPhrasesList();
      });
    }
    if ($('#btnMaskPhraseKo')) {
      $('#btnMaskPhraseKo').addEventListener('click', () => {
        phraseMaskKo = !phraseMaskKo;
        $('#btnMaskPhraseKo').classList.toggle('active', phraseMaskKo);
        renderPhrasesList();
      });
    }
    if ($('#phrasesList')) {
      $('#phrasesList').addEventListener('click', (e) => {
        const peek = e.target.closest('.masked-blur');
        if (peek) peek.classList.toggle('peeked');
      });
    }
    if ($('#btnPlayAllPhrases')) {
      $('#btnPlayAllPhrases').addEventListener('click', () => {
        if (phraseAutoPlaying) { stopPhraseAutoPlay(); return; }
        const list = phrasesFilterLang === 'ALL' ? savedPhrases : savedPhrases.filter((p) => p.lang === phrasesFilterLang);
        if (!list.length) { showToast('재생할 저장 표현이 없어요.'); return; }
        phraseAutoPlaying = true;
        $('#btnPlayAllPhrases').textContent = '⏹ 정지';
        let idx = 0;
        const nextPhrase = () => {
          if (!phraseAutoPlaying || idx >= list.length) { stopPhraseAutoPlay(); return; }
          const p = list[idx++];
          speak(p.text, null, p.lang || 'ja', () => {
            if (!phraseAutoPlaying) return;
            setTimeout(nextPhrase, 900);
          });
        };
        nextPhrase();
      });
    }
    if ($('#btnOpenReport')) $('#btnOpenReport').addEventListener('click', openReportModal);
    if ($('#btnCloseReport')) $('#btnCloseReport').addEventListener('click', () => $('#reportModal').classList.add('hidden'));
    if ($('#btnCloseMemory')) $('#btnCloseMemory').addEventListener('click', () => $('#memoryModal').classList.add('hidden'));
    if ($('#btnFinishOnboarding')) $('#btnFinishOnboarding').addEventListener('click', () => closeOnboardingModal(true));
    if ($('#btnSkipOnboarding')) $('#btnSkipOnboarding').addEventListener('click', () => closeOnboardingModal(false));
    if ($('#btnCloseOnboardingX')) $('#btnCloseOnboardingX').addEventListener('click', () => closeOnboardingModal(false));

    // Unified backdrop-click close for all V2 modals
    for (const mid of ['#vocabModal', '#reportModal', '#planModal', '#memoryModal', '#curriculumModal', '#quizModal', '#tmiOxModal', '#onboardingModal']) {
      const el = $(mid);
      if (el) {
        el.addEventListener('click', (e) => {
          if (e.target === el) {
            if (mid === '#onboardingModal') closeOnboardingModal(false);
            else {
              if (mid === '#vocabModal') stopVocabAutoPlay();
              el.classList.add('hidden');
            }
          }
        });
      }
    }
    if ($('#btnOpenPlan')) $('#btnOpenPlan').addEventListener('click', openPlanModal);
    if ($('#btnClosePlan')) $('#btnClosePlan').addEventListener('click', () => $('#planModal').classList.add('hidden'));
    if ($('#btnPlanCta')) $('#btnPlanCta').addEventListener('click', () => { $('#planModal').classList.add('hidden'); showToast('🌸 로컬 베타에서는 모든 V2 기능이 무료로 열려 있어요!'); });

    if ($('#btnVocabSpeak')) {
      $('#btnVocabSpeak').addEventListener('click', () => {
        const deck = getFilteredVocabDeck();
        const item = deck[vocabCursor % Math.max(1, deck.length)];
        if (item) speak(item.example || item.word, null, vocabViewLang);
      });
    }
    if ($('#btnVocabSlow')) {
      $('#btnVocabSlow').addEventListener('click', () => {
        const deck = getFilteredVocabDeck();
        const item = deck[vocabCursor % Math.max(1, deck.length)];
        if (item) speak(item.example || item.word, null, vocabViewLang, null, 0.75);
      });
    }
    if ($('#btnShareReport')) {
      $('#btnShareReport').addEventListener('click', async () => {
        const txt = `🌸 Haruka V2 오늘의 학습 리포트\n• 평균 자연스러움: ${$('#reportAvgScore').textContent}\n• 연속 출석: ${$('#reportStreak').textContent}\n• 오늘의 BEST 표현: ${$('#reportBestJp').textContent}`;
        try { await navigator.clipboard.writeText(txt); } catch (_) {}
        showToast('📋 오늘의 리포트 카드를 클립보드에 복사했어요!');
      });
    }
    const btnClosePhrases = $('#btnClosePhrases');
    if (btnClosePhrases) btnClosePhrases.addEventListener('click', closePhrasesModal);
    const btnDonePhrases = $('#btnDonePhrases');
    if (btnDonePhrases) btnDonePhrases.addEventListener('click', closePhrasesModal);
    const btnExportPhrases = $('#btnExportPhrases');
    if (btnExportPhrases) btnExportPhrases.addEventListener('click', exportPhrasesCsv);
    const phrasesModalEl = $('#phrasesModal');
    if (phrasesModalEl) {
      phrasesModalEl.addEventListener('click', (e) => {
        if (e.target === phrasesModalEl) closePhrasesModal();
      });
    }

    const btnAdminStats = $('#btnAdminStats');
    const adminPinRow = $('#adminPinRow');
    const adminSecretPanel = $('#adminSecretPanel');
    const btnOpenStatsPage = $('#btnOpenStatsPage');
    const inputAdminPin = $('#inputAdminPin');
    const btnConfirmAdminPin = $('#btnConfirmAdminPin');
    if (btnAdminStats && adminPinRow && inputAdminPin && btnConfirmAdminPin) {
      btnAdminStats.addEventListener('click', () => {
        if (adminSecretPanel && !adminSecretPanel.classList.contains('hidden')) {
          adminSecretPanel.classList.add('hidden');
          adminPinRow.classList.add('hidden');
          return;
        }
        adminPinRow.classList.toggle('hidden');
        if (!adminPinRow.classList.contains('hidden')) {
          inputAdminPin.value = '';
          inputAdminPin.focus();
        }
      });
      const verifyAndUnlockAdmin = async () => {
        const pin = inputAdminPin.value.trim();
        if (!pin) {
          showToast('관리자 비밀번호를 입력해 주세요.');
          return;
        }
        try {
          const r = await fetch('/api/stats', { headers: { 'X-Admin-Pin': pin } });
          if (!r.ok) {
            const err = await r.json().catch(() => ({}));
            showToast(err.message || '비밀번호가 올바르지 않습니다.');
            inputAdminPin.value = '';
            inputAdminPin.focus();
            return;
          }
          try { sessionStorage.setItem('haruka_admin_pin', pin); } catch (_) {}
          adminPinRow.classList.add('hidden');
          if (adminSecretPanel) adminSecretPanel.classList.remove('hidden');
          document.querySelectorAll('.dev-only-menu').forEach((el) => el.classList.remove('hidden'));
          showToast('🔓 개발자·관리자 모드가 활성화되었어요');
        } catch (_) {
          showToast('서버에 연결할 수 없어요.');
        }
      };
      btnConfirmAdminPin.addEventListener('click', verifyAndUnlockAdmin);
      inputAdminPin.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          verifyAndUnlockAdmin();
        }
      });
      if (btnOpenStatsPage) {
        btnOpenStatsPage.addEventListener('click', () => {
          window.open('/stats', '_blank', 'noopener');
        });
      }
    }
    $('#settingsModal').addEventListener('click', (e) => {
      if (e.target === $('#settingsModal')) closeSettings();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!$('#settingsModal').classList.contains('hidden')) closeSettings();
        if (!$('#modeDrawer').classList.contains('hidden')) closeDrawer();
        if (!$('#profileModal').classList.contains('hidden')) closeProfileModal();
        if (!$('#phrasesModal').classList.contains('hidden')) closePhrasesModal();
        if (!$('#langPairModal').classList.contains('hidden')) closeLangPairModal();
        if (!$('#onboardingModal').classList.contains('hidden')) closeOnboardingModal(false);
        if ($('#vocabModal') && !$('#vocabModal').classList.contains('hidden')) stopVocabAutoPlay();
        if ($('#diaryModal') && !$('#diaryModal').classList.contains('hidden')) stopDiaryVoiceIfActive();
        if ($('#shadowModal') && !$('#shadowModal').classList.contains('hidden')) closeShadowModal();
        if ($('#callOverlay') && !$('#callOverlay').classList.contains('hidden')) $('#btnCallEnd')?.click();
        for (const mid of ['#vocabModal', '#reportModal', '#planModal', '#memoryModal', '#curriculumModal', '#quizModal', '#tmiOxModal', '#wordPopModal', '#diaryModal', '#upgradeModal', '#shadowModal']) {
          const el = $(mid);
          if (el && !el.classList.contains('hidden')) el.classList.add('hidden');
        }
      }
    });

    $('#rangeSpeed').addEventListener('input', (e) => {
      $('#speedVal').textContent = `${Number(e.target.value).toFixed(2)}x`;
    });

    $('#btnReset').addEventListener('click', async () => {
      stopAudio();
      stopMic({ silent: true });
      cancelInFlightChat();
      const convKey = getActiveConversationKey();
      const prevSnapshot = Array.isArray(state.conversations[convKey]) ? JSON.parse(JSON.stringify(state.conversations[convKey])) : null;
      if (state.mode === 'opic') {
        const q = await pickFreshOpicQuestion(state.opicGrade);
        state.conversations.opic_coach_eva = [q];
        await saveState();
        renderMessages();
        if (state.autoSpeak) speak(q.jp, OPIC_PERSONA, getCertExamLang());
        else prefetchTts(q.jp, OPIC_PERSONA, getCertExamLang());
      } else if (state.mode === 'crisis') {
        const c = await pickFreshCrisis(state.lang);
        state.conversations[convKey] = [c];
        await saveState();
        renderMessages();
        if (state.autoSpeak) speak(c.jp, CRISIS_PERSONA, state.lang);
        else prefetchTts(c.jp, CRISIS_PERSONA, state.lang);
      } else if (state.mode === 'tmi') {
        const t = await pickFreshTmi(state.lang, state.tmiRegion);
        state.conversations[convKey] = [t];
        await saveState();
        renderMessages();
        if (state.autoSpeak) speak(t.jp, TMI_PERSONA, state.lang);
        else prefetchTts(t.jp, TMI_PERSONA, state.lang);
      } else {
        const opening = buildDefaultOpening(convKey, state.lang);
        state.conversations[convKey] = [opening];
        await saveState();
        renderMessages();
        prefetchTts(opening.jp, getActivePersonaObj(), state.lang);
      }
      if (prevSnapshot && prevSnapshot.length > 1 && window.HarukaMotion13?.showUndoToast) {
        window.HarukaMotion13.showUndoToast('새 대화를 시작했어요.', async () => {
          state.conversations[convKey] = prevSnapshot;
          await saveState();
          renderMessages();
        });
      }
    });

    // Guard IME composition (Japanese Kanji conversion / Korean syllable composition)
    const chatInput = $('#chatInput');
    chatInput.addEventListener('compositionstart', () => { isImeComposing = true; });
    chatInput.addEventListener('compositionend', () => { isImeComposing = false; });
    chatInput.addEventListener('input', () => {
      markUserActive();
      if (!chatInput.value.trim()) draftCameFromVoice = false;
    });
    chatInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.isComposing || isImeComposing || e.keyCode === 229)) {
        e.preventDefault();
      }
    });

    $('#chatForm').addEventListener('submit', (e) => {
      e.preventDefault();
      isImeComposing = false;
      const val = chatInput.value;
      chatInput.blur();
      sendMessage(val);
    });
    if ($('#btnSaveMemProfile')) {
      $('#btnSaveMemProfile').addEventListener('click', () => {
        v2Memory.profile = {
          name: String($('#inputMemName')?.value || '').trim().slice(0, 30),
          goal: String($('#inputMemGoal')?.value || '').trim().slice(0, 80),
          likes: String($('#inputMemLikes')?.value || '').trim().slice(0, 80),
          dislikes: String($('#inputMemDislikes')?.value || '').trim().slice(0, 80),
          notes: String($('#inputMemNotes')?.value || '').trim().slice(0, 160)
        };
        saveV2Memory();
        showToast('🧠 내 고정 프로필을 저장했어요!');
      });
    }
    if ($('#btnNewDating')) $('#btnNewDating').addEventListener('click', () => startRandomDating());
    if ($('#btnShareDating')) {
      $('#btnShareDating').addEventListener('click', async () => {
        const txt = `💘 Haruka V2 랜덤 소개팅 결과\n• 상대: ${datingSession.scenario?.bio || '렌'}\n• 최종 호감도: ${datingSession.affinity}%\n• 결과: ${datingSession.affinity >= 75 ? '💌 애프터 신청 성공!' : '😅 좋은 친구로 남기'}`;
        try { await navigator.clipboard.writeText(txt); } catch (_) {}
        showToast('📋 소개팅 결과를 복사했어요!');
      });
    }

    $('#btnMicToggle').addEventListener('click', () => {
      if (!userWantsRecording) startMic();
    });
    if ($('#btnMicEnd')) {
      $('#btnMicEnd').addEventListener('click', () => {
        if (userWantsRecording) stopMic({ silent: false });
      });
    }
    $('#btnMicReset').addEventListener('click', () => {
      stopMic({ silent: true });
      micConfirmedText = '';
      micLiveText = '';
      draftCameFromVoice = false;
      $('#chatInput').value = '';
      showToast(t('micResetDone'), 1400);
    });

    document.body.addEventListener('touchstart', unlockIosAudioOnce, { once: true, passive: true });
    document.body.addEventListener('click', unlockIosAudioOnce, { once: true, passive: true });

    document.body.addEventListener('click', async (e) => {
      markUserActive();
      const gradeBtn = e.target.closest('#opicGradeChips .grade-chip');
      if (gradeBtn) {
        state.opicGrade = gradeBtn.dataset.grade || 'ALL';
        await saveState();
        renderHeader();
        return;
      }

      const regionBtn = e.target.closest('#tmiRegionChips .grade-chip');
      if (regionBtn) {
        state.tmiRegion = regionBtn.dataset.region || 'ALL';
        await saveState();
        renderHeader();
        return;
      }

      const sugToggleBtn = e.target.closest('[data-toggle-suggestions]');
      if (sugToggleBtn) {
        modeSuggestionsOpen = !modeSuggestionsOpen;
        renderPersonaBar();
        renderTopicChips();
        return;
      }

      const modeBtn = e.target.closest('[data-mode-action]');
      if (modeBtn) {
        await handleModeAction(modeBtn.dataset.modeAction);
        return;
      }

      const myLangBtn = e.target.closest('#mySpeakLangGrid .lp-chip');
      if (myLangBtn) {
        pendingMyLang = myLangBtn.dataset.myLang || 'ja';
        renderLangPairChips();
        return;
      }

      const aiLangBtn = e.target.closest('#aiSpeakLangGrid .lp-chip');
      if (aiLangBtn) {
        pendingAiLang = aiLangBtn.dataset.aiLang || 'ja';
        renderLangPairChips();
        return;
      }

      const pBtn = e.target.closest('.persona-pill');
      if (pBtn) {
        const nextId = pBtn.dataset.persona;
        if (nextId && nextId !== state.activePersonaId) {
          stopAudio();
          stopMic({ silent: true });
          cancelInFlightChat();
          state.activePersonaId = nextId;
          state.activePersonaByLang[state.lang] = nextId;
          await saveState();
          renderHeader();
          renderPersonaBar();
          renderMessages();
          prefetchActiveOpening();
        }
        return;
      }
      const chip = e.target.closest('.topic-chip');
      if (chip) {
        const topic = chip.dataset.topic;
        if (topic) sendMessage(topic, 'chip');
        return;
      }

      const silenceBtn = e.target.closest('#silenceSecChips .silence-chip');
      if (silenceBtn) {
        const sec = Number(silenceBtn.dataset.sec);
        if ([2, 3, 4, 5].includes(sec)) {
          pendingSilenceSec = sec;
          renderSilenceSecChips();
        }
        return;
      }

      const plangBtn = e.target.closest('#phrasesFilter .grade-chip');
      if (plangBtn) {
        phrasesFilterLang = plangBtn.dataset.plang || 'ALL';
        renderPhrasesList();
        return;
      }

      const spkPhrase = e.target.closest('.btn-speak-phrase');
      if (spkPhrase) {
        speak(spkPhrase.dataset.text, null, spkPhrase.dataset.lang || 'ja');
        return;
      }

      const delPhrase = e.target.closest('.btn-del-phrase');
      if (delPhrase) {
        const id = delPhrase.dataset.id;
        savedPhrases = savedPhrases.filter((p) => p.id !== id);
        writeLocalJson(LS_SAVED_PHRASES_KEY, savedPhrases);
        updatePhraseCountBadge();
        renderPhrasesList();
        renderMessages();
        showToast('표현을 삭제했어요');
        return;
      }

      const bmBtn = e.target.closest('.btn-bookmark');
      if (bmBtn) {
        toggleSavedPhrase({
          text: bmBtn.dataset.bmText,
          ipa: bmBtn.dataset.bmIpa,
          reading: bmBtn.dataset.bmReading,
          ko: bmBtn.dataset.bmKo,
          lang: bmBtn.dataset.bmLang,
          personaName: bmBtn.dataset.bmPersona
        });
        return;
      }

      const blindEl = e.target.closest('.blind-wrap.blind-hidden');
      if (blindEl) {
        const key = blindEl.dataset.revealKey;
        if (key) revealedMsgKeys.add(key);
        blindEl.classList.remove('blind-hidden');
        const ov = blindEl.querySelector('.blind-overlay');
        if (ov) ov.remove();
        return;
      }

      const onbBtn = e.target.closest('.onb-bubble');
      if (onbBtn) {
        const topic = onbBtn.dataset.onbTopic;
        if (topic) {
          const idx = v2Memory.interests.indexOf(topic);
          if (idx >= 0) v2Memory.interests.splice(idx, 1);
          else v2Memory.interests.push(topic);
          saveV2Memory();
          renderOnboardingBubbles();
        }
        return;
      }

      const rtBtn = e.target.closest('.routine-step');
      if (rtBtn) {
        const step = rtBtn.dataset.routineStep;
        if (step === 'vocab') openVocabModal();
        else if (step === 'quiz') openQuizModal();
        else { closeDrawer(); showToast('💬 오늘 5턴만 수다 떨면 루틴 완료!'); }
        return;
      }

      const tapWord = e.target.closest('.tap-word');
      if (tapWord && !tapWord.closest('.blind-wrap.blind-hidden')) {
        openWordLookup(tapWord.dataset.word, tapWord.dataset.ctx);
        return;
      }

      const dayBtn = e.target.closest('.btn-start-day');
      if (dayBtn) {
        await startCurriculumDay(dayBtn.dataset.day);
        return;
      }

      const quizOpt = e.target.closest('.quiz-opt-btn');
      if (quizOpt && !quizOpt.disabled) {
        const isVocabOpen = $('#vocabModal') && !$('#vocabModal').classList.contains('hidden');
    const lang = isVocabOpen ? (vocabViewLang || 'ja') : (state.mode === 'opic' ? getCertExamLang() : (state.lang || 'ja'));
        const list = QUIZ_BY_LANG[lang] || QUIZ_BY_LANG.ja || [];
        const q = list[quizCursor % list.length];
        const isCorrect = quizOpt.dataset.quizCorrect === '1';
        document.querySelectorAll('#quizOptions .quiz-opt-btn').forEach((b) => {
          b.disabled = true;
          if (b.dataset.quizCorrect === '1') b.classList.add('correct');
        });
        if (!isCorrect) quizOpt.classList.add('wrong');
        else {
          quizCorrectCount += 1;
          recordTurnForStreak();
        }
        markRoutineStep('quiz');
        $('#quizScoreBadge').textContent = `정답 ${quizCorrectCount}개 · 무음 OK`;
        const fb = $('#quizFeedback');
        fb.textContent = `${isCorrect ? '✓ 정답! (+10 XP) ' : '✕ 아쉬워요! '}${q?.explain || ''}`;
        fb.classList.remove('hidden');
        $('#btnNextQuiz').classList.remove('hidden');
        return;
      }

      const sm2Btn = e.target.closest('.sm2-btn');
      if (sm2Btn) {
        const rating = sm2Btn.dataset.sm2 || 'good';
        const deck = getFilteredVocabDeck();
        const item = deck[vocabCursor % Math.max(1, deck.length)];
        if (item) {
          const prev = getAnkiCard(item.id);
          const next = computeAnkiNext(prev, rating);
          ankiCardStore[item.id] = next;
          vocabSrsMap[item.id] = rating;
          writeLocalJson(LS_ANKI_KEY, ankiCardStore);
          writeLocalJson(LS_VOCAB_SRS_KEY, vocabSrsMap);
          const ivLbl = formatAnkiInterval(next.intervalDays);
          const stName = rating === 'again' ? '🔴 모름' : (rating === 'hard' ? '🟠 어려움' : (rating === 'easy' ? '🏆 외움' : '🟢 안다'));
          showToast(`${stName} · ${ivLbl} 뒤 복습`, 2200);
        }
        // Only advance cursor if item stays in current filtered deck; otherwise next item shifts into current index
        const nextDeck = getFilteredVocabDeck();
        if (nextDeck.length === deck.length) vocabCursor += 1;
        ankiAnswerRevealed = false;
        markRoutineStep('vocab');
        window.HarukaUX?.playSound(rating === 'again' ? 'tap' : 'ok');
        window.HarukaUX?.haptic('light');
        renderVocabCard();
        return;
      }

      // My Voice A/B Playback
      const myVoiceBtn = e.target.closest('[data-play-my-voice]');
      if (myVoiceBtn) {
        try {
          stopAudio();
          const a = new Audio(myVoiceBtn.dataset.playMyVoice);
          a.play().catch(() => {});
        } catch (_) {}
        return;
      }

      // 3-Level Native Sentence Upgrade Modal
      const upgBtn = e.target.closest('[data-upgrade-sentence]');
      if (upgBtn) {
        const sentence = upgBtn.dataset.upgradeSentence;
        const modal = $('#upgradeModal');
        const bodyEl = $('#upgradeBody');
        if (modal && bodyEl && sentence) {
          modal.classList.remove('hidden');
          bodyEl.innerHTML = '<div class="shimmer-box"></div><div class="shimmer-box" style="margin-top:8px;"></div>';
          const effectiveLang = state.mode === 'opic' ? getCertExamLang() : state.lang;
          fetch('/api/ai/upgrade', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sentence, lang: effectiveLang, apiKey: config.apiKey || '', model: config.model || '' })
          }).then((r) => r.json()).then((d) => {
            if (d.error) { bodyEl.innerHTML = `<p style="color:var(--red);">${escapeHtml(d.error)}</p>`; return; }
            const rows = [
              { tag: '① 문법 교정', item: d.grammar },
              { tag: '② 친한 친구 · 원어민 구어체', item: d.casual },
              { tag: '③ 정중 · 비즈니스 버전', item: d.polite }
            ];
            bodyEl.innerHTML = rows.map(({ tag, item }) => item ? `
              <div class="upgrade-card-item">
                <div class="upgrade-card-head">
                  <span>${tag}</span>
                  <button class="quiet-btn btn-speak" data-text="${escapeHtml(item.text || '')}" type="button">🔊 듣기</button>
                </div>
                <div class="upgrade-card-text">${escapeHtml(item.text || '')}</div>
                <div class="upgrade-card-ko">${escapeHtml(item.ko || '')}</div>
              </div>
            ` : '').join('') + (d.tip ? `<div class="diary-key">💡 ${escapeHtml(d.tip)}</div>` : '');
            window.HarukaUX?.playSound('receive');
          }).catch(() => {
            bodyEl.innerHTML = '<p style="color:var(--red);">업그레이드 생성에 실패했어요.</p>';
          });
        }
        return;
      }

      const memTopicBtn = e.target.closest('[data-mem-topic]');
      if (memTopicBtn) {
        const topic = memTopicBtn.dataset.memTopic;
        if (topic) {
          const idx = v2Memory.interests.indexOf(topic);
          if (idx >= 0) v2Memory.interests.splice(idx, 1);
          else v2Memory.interests.push(topic);
          saveV2Memory();
          openMemoryModal();
        }
        return;
      }

      const delMem = e.target.closest('.btn-del-mem');
      if (delMem) {
        v2Memory.episodes = v2Memory.episodes.filter((ep) => ep.id !== delMem.dataset.memId);
        saveV2Memory();
        openMemoryModal();
        return;
      }

      const avatarBtn = e.target.closest('.ai-avatar-btn');
      if (avatarBtn) {
        openProfileModal();
        return;
      }

      const repBtn = e.target.closest('.btn-report-ai');
      if (repBtn) {
        fetch('/api/report', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: state.mode, lang: state.lang, reason: 'user_flagged' })
        }).catch(() => {});
        showToast('🚩 부적절한 표현으로 신고 접수되었어요. 더 안전하게 개선할게요!');
        return;
      }

      const spkSlow = e.target.closest('.btn-speak-slow');
      if (spkSlow) { speak(spkSlow.dataset.text, null, null, null, 0.75); return; }

      const spk = e.target.closest('.btn-speak');
      if (spk) { speak(spk.dataset.text); return; }

      if (e.target.closest('.btn-open-settings')) { openSettings(); return; }
    });

    // ---- PART B: Full-Screen Native Call Mode ----
    let callTimerInt = null;
    let callSec = 0;
    let callSubsOn = true;
    const openCallMode = () => {
      closeDrawer();
      const overlay = $('#callOverlay');
      if (!overlay) return;
      const p = getActivePersonaObj();
      $('#callPartnerName').textContent = getShortPersonaName(p);
      $('#callPartnerRole').textContent = `${getShortPersonaRole(p)} · 실시간 음성 통화`;
      const imgUrl = getAvatarImgUrl(p);
      if (imgUrl && $('#callAvatarImg')) $('#callAvatarImg').src = imgUrl;
      callSec = 0;
      $('#callTimer').textContent = '00:00';
      clearInterval(callTimerInt);
      callTimerInt = setInterval(() => {
        callSec += 1;
        const mm = String(Math.floor(callSec / 60)).padStart(2, '0');
        const ss = String(callSec % 60).padStart(2, '0');
        $('#callTimer').textContent = `${mm}:${ss}`;
      }, 1000);
      overlay.classList.remove('hidden');
      window.HarukaUX?.playSound('receive');
      window.HarukaUX?.haptic('medium');
    };
    const closeCallMode = () => {
      clearInterval(callTimerInt);
      callTimerInt = null;
      stopMic({ silent: true });
      stopAudio();
      $('#callOverlay')?.classList.add('hidden');
      window.HarukaUX?.haptic('light');
    };
    if ($('#btnOpenCallDrawer')) $('#btnOpenCallDrawer').addEventListener('click', openCallMode);
    try {
      if (sessionStorage.getItem('haruka_admin_pin')) {
        document.querySelectorAll('.dev-only-menu').forEach((el) => el.classList.remove('hidden'));
      }
    } catch (_) {}
    if ($('#btnCallEnd')) $('#btnCallEnd').addEventListener('click', closeCallMode);
    if ($('#btnCallSubToggle')) {
      $('#btnCallSubToggle').addEventListener('click', () => {
        callSubsOn = !callSubsOn;
        $('#callCaptionBox')?.classList.toggle('hidden', !callSubsOn);
        $('#callSubLbl').textContent = callSubsOn ? '자막 ON' : '자막 OFF';
      });
    }
    if ($('#btnCallMic')) {
      $('#btnCallMic').addEventListener('click', () => {
        const stage = $('#callAvatarStage');
        const btn = $('#btnCallMic');
        if (userWantsRecording) {
          $('#btnMicEnd')?.click();
          btn.classList.remove('recording');
          stage?.classList.remove('active');
          $('#callMicLbl').textContent = '말하기';
          $('#callStatusPill').textContent = '● 생각 중...';
        } else {
          $('#btnMicToggle')?.click();
          btn.classList.add('recording');
          stage?.classList.add('active');
          $('#callMicLbl').textContent = '전송하기';
          $('#callStatusPill').textContent = '🎙️ 듣는 중...';
        }
      });
    }

    // ---- PART B: Foreign-Language Diary App (5-Lang Selector + Wide Box + Write/Archive 2-Tab Split) ----
    const DIARY_STORE_KEY = 'haruka_v2_diary_entries';
    let lastDiaryData = null;
    let diaryDraftLines = [];
    let diaryRec = null;
    let diaryLang = 'ja';
    let diaryViewTab = 'write';

    function syncDiaryHeaderUI() {
      const langNamesKo = { ja: '일본어', en: '영어', zh: '중국어', es: '스페인어', ko: '한국어' };
      if ($('#diaryWriteInput')) {
        $('#diaryWriteInput').lang = diaryLang;
        $('#diaryWriteInput').placeholder = `${langNamesKo[diaryLang] || '외국어'}로 오늘 있었던 일을 편하게 적어 보세요. 문법·시제만 깔끔하게 교정해 드려요!`;
      }
      if ($('#diaryDate')) {
        $('#diaryDate').textContent = `${new Date().toISOString().slice(0, 10)} · ${langNamesKo[diaryLang] || diaryLang.toUpperCase()} 일기`;
      }
      document.querySelectorAll('#diaryLangTabs .wb-tab').forEach((b) => {
        b.classList.toggle('active', b.dataset.dlang === diaryLang);
      });
      document.querySelectorAll('#diaryViewTabs .wb-mode-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.dtab === diaryViewTab);
      });
      $('#diaryWritePanel')?.classList.toggle('hidden', diaryViewTab !== 'write');
      $('#diaryArchivePanel')?.classList.toggle('hidden', diaryViewTab !== 'archive');
      $('#diaryLangTabs')?.classList.toggle('hidden', diaryViewTab !== 'write');
    }

    if ($('#diaryViewTabs')) {
      $('#diaryViewTabs').addEventListener('click', (e) => {
        const b = e.target.closest('[data-dtab]');
        if (!b) return;
        const prev = diaryViewTab;
        diaryViewTab = b.dataset.dtab || 'write';
        syncDiaryHeaderUI();
        if (diaryViewTab === 'archive') renderDiaryArchive();
        if (prev !== diaryViewTab) {
          window.HarukaMotion13?.slidePanel(
            diaryViewTab === 'archive' ? $('#diaryArchivePanel') : $('#diaryWritePanel'),
            diaryViewTab === 'archive' ? 1 : -1
          );
        }
      });
    }
    if ($('#diaryLangTabs')) {
      $('#diaryLangTabs').addEventListener('click', (e) => {
        const b = e.target.closest('[data-dlang]');
        if (!b) return;
        stopDiaryVoiceIfActive();
        diaryLang = b.dataset.dlang || 'ja';
        syncDiaryHeaderUI();
      });
    }
    function stopDiaryVoiceIfActive() {
      if (diaryRec) {
        try { diaryRec.stop(); } catch (_) {}
        diaryRec = null;
      }
      $('#btnDiaryMic')?.classList.remove('recording');
    }
    const renderDiaryDraftLines = () => {
      const box = $('#diarySentenceList');
      if (!box) return;
      const update = () => {
        box.innerHTML = diaryDraftLines.map((line, i) => `
          <div class="diary-line-row" draggable="true" data-flip-key="dl_${i}_${escapeHtml(line.slice(0, 12))}">
            <span>⋮⋮ ${escapeHtml(line)}</span>
            <button class="diary-line-del" data-del-dline="${i}" type="button" aria-label="문장 삭제">✕</button>
          </div>
        `).join('');
      };
      if (window.HarukaUX?.flipAnimate) window.HarukaUX.flipAnimate(box, update);
      else update();
    };
    if ($('#diarySentenceList') && window.HarukaMotion13?.bindDragReorder) {
      window.HarukaMotion13.bindDragReorder($('#diarySentenceList'), '.diary-line-row', (from, to) => {
        const [moved] = diaryDraftLines.splice(from, 1);
        diaryDraftLines.splice(to, 0, moved);
        renderDiaryDraftLines();
      });
    }
    const pushDiaryLine = (raw) => {
      const t = String(raw || '').trim();
      if (!t) return;
      diaryDraftLines.push(t);
      renderDiaryDraftLines();
    };
    if ($('#diarySentenceList')) {
      $('#diarySentenceList').addEventListener('click', (e) => {
        const del = e.target.closest('[data-del-dline]');
        if (!del) return;
        const idx = Number(del.dataset.delDline);
        const removed = diaryDraftLines.splice(idx, 1)[0];
        renderDiaryDraftLines();
        if (removed && window.HarukaMotion13?.showUndoToast) {
          window.HarukaMotion13.showUndoToast('문장을 삭제했어요.', () => {
            diaryDraftLines.splice(Math.min(idx, diaryDraftLines.length), 0, removed);
            renderDiaryDraftLines();
          });
        }
      });
    }
    if ($('#btnDiaryAddLine')) {
      $('#btnDiaryAddLine').addEventListener('click', () => {
        const inp = $('#diaryWriteInput');
        if (!inp) return;
        pushDiaryLine(inp.value);
        inp.value = '';
      });
    }
    if ($('#btnDiaryMic')) {
      $('#btnDiaryMic').addEventListener('click', () => {
        const btn = $('#btnDiaryMic');
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SR) { showToast('이 브라우저에서는 음성 입력을 지원하지 않아요.'); return; }
        if (diaryRec) {
          try { diaryRec.stop(); } catch (_) {}
          diaryRec = null;
          btn.classList.remove('recording');
          btn.textContent = '🎙 말로 쓰기';
          return;
        }
        const langMap = { ja: 'ja-JP', en: 'en-US', zh: 'zh-CN', es: 'es-ES', ko: 'ko-KR' };
        const rec = new SR();
        rec.lang = langMap[diaryLang] || 'ja-JP';
        rec.interimResults = false;
        rec.continuous = false;
        diaryRec = rec;
        btn.classList.add('recording');
        btn.textContent = '⏹ 듣는 중...';
        rec.onresult = (ev) => {
          const txt = ev.results?.[0]?.[0]?.transcript || '';
          if (txt.trim()) {
            const ta = $('#diaryWriteInput');
            if (ta) {
              ta.value = ta.value.trim() ? `${ta.value.trim()}\n${txt.trim()}` : txt.trim();
            } else {
              pushDiaryLine(txt.trim());
            }
          }
        };
        rec.onerror = () => { btn.classList.remove('recording'); btn.textContent = '🎙 말로 쓰기'; diaryRec = null; };
        rec.onend = () => { btn.classList.remove('recording'); btn.textContent = '🎙 말로 쓰기'; diaryRec = null; };
        try { rec.start(); } catch (_) { btn.classList.remove('recording'); btn.textContent = '🎙 말로 쓰기'; diaryRec = null; }
      });
    }
    const loadDiaryEntries = () => {
      try { return JSON.parse(localStorage.getItem(DIARY_STORE_KEY) || '[]'); } catch (_) { return []; }
    };
    const saveDiaryEntry = (entry) => {
      const list = loadDiaryEntries();
      list.unshift(entry);
      try { localStorage.setItem(DIARY_STORE_KEY, JSON.stringify(list.slice(0, 60))); } catch (_) {}
      renderDiaryArchive();
    };
    const renderDiaryArchive = () => {
      const list = loadDiaryEntries();
      const cntEl = $('#diaryArchiveCount');
      const wrap = $('#diaryArchiveList');
      if (cntEl) cntEl.textContent = String(list.length);
      if (!wrap) return;
      if (!list.length) {
        wrap.innerHTML = '<div style="font-size:0.78rem;color:var(--ink-3);padding:6px 2px;">아직 저장된 일기가 없어요. 오늘 첫 외국어 일기를 써 보세요!</div>';
        return;
      }
      wrap.innerHTML = list.map((item, idx) => `
        <div class="diary-archive-item">
          <div class="diary-archive-top">
            <span>${escapeHtml(item.date || '')} · ${escapeHtml(String(item.lang || 'ja').toUpperCase())}</span>
            <div style="display:flex;gap:6px;">
              <button class="quiet-btn btn-diary-arch-speak" data-text="${escapeHtml(item.diaryText || '')}" data-lang="${escapeHtml(item.lang || 'ja')}" type="button">🔊</button>
              <button class="quiet-btn" data-del-diary="${idx}" type="button">✕</button>
            </div>
          </div>
          <div class="diary-title" style="font-size:0.88rem;">${escapeHtml(item.title || '')}</div>
          <div class="diary-text" style="font-size:0.84rem;">${escapeHtml(item.diaryText || '')}</div>
          <div class="diary-ko" style="font-size:0.76rem;">${escapeHtml(item.diaryKo || '')}</div>
        </div>
      `).join('');
    };
    const showDiaryResult = (data, effectiveLang) => {
      lastDiaryData = data;
      $('#diaryPreviewCard')?.classList.remove('hidden');
      $('#diaryTitle').textContent = data.title || '오늘의 외국어 일기';
      $('#diaryText').textContent = data.diaryText || '';
      $('#diaryKo').textContent = data.diaryKo || '';
      const kp = $('#diaryKeyPhrase');
      if (kp && data.keyPhrase) {
        kp.textContent = `✨ 핵심 표현: ${data.keyPhrase}`;
        kp.classList.remove('hidden');
      }
      const tipEl = $('#diaryTip');
      if (tipEl && data.tip) {
        tipEl.textContent = `💡 ${data.tip}`;
        tipEl.classList.remove('hidden');
      }
      saveDiaryEntry({
        date: new Date().toISOString().slice(0, 10),
        lang: effectiveLang,
        title: data.title || '오늘의 외국어 일기',
        diaryText: data.diaryText || '',
        diaryKo: data.diaryKo || ''
      });
    };
    if ($('#btnOpenDiary')) {
      $('#btnOpenDiary').addEventListener('click', () => {
        closeDrawer();
        diaryLang = state.mode === 'opic' ? getCertExamLang() : (state.lang || 'ja');
        diaryViewTab = 'write';
        syncDiaryHeaderUI();
        renderDiaryDraftLines();
        renderDiaryArchive();
        $('#diaryModal')?.classList.remove('hidden');
      });
    }
    if ($('#btnCloseDiary')) $('#btnCloseDiary').addEventListener('click', () => { stopDiaryVoiceIfActive(); $('#diaryModal')?.classList.add('hidden'); });
    if ($('#btnDiarySpeak')) {
      $('#btnDiarySpeak').addEventListener('click', () => {
        if (lastDiaryData?.diaryText) {
          speak(lastDiaryData.diaryText, null, diaryLang);
        }
      });
    }
    if ($('#diaryArchiveList')) {
      $('#diaryArchiveList').addEventListener('click', (e) => {
        const sp = e.target.closest('.btn-diary-arch-speak');
        if (sp) {
          speak(sp.dataset.text || '', null, sp.dataset.lang || 'ja');
          return;
        }
        const del = e.target.closest('[data-del-diary]');
        if (!del) return;
        const idx = Number(del.dataset.delDiary);
        const list = loadDiaryEntries();
        const removed = list.splice(idx, 1)[0];
        try { localStorage.setItem(DIARY_STORE_KEY, JSON.stringify(list)); } catch (_) {}
        renderDiaryArchive();
        if (removed && window.HarukaMotion13?.showUndoToast) {
          window.HarukaMotion13.showUndoToast('일기를 삭제했어요.', () => {
            const cur = loadDiaryEntries();
            cur.splice(Math.min(idx, cur.length), 0, removed);
            try { localStorage.setItem(DIARY_STORE_KEY, JSON.stringify(cur)); } catch (_) {}
            renderDiaryArchive();
          });
        }
      });
    }
    const runDiaryRequest = async (fromChat = false) => {
      const btn = fromChat ? $('#btnDiaryFromChat') : $('#btnGenerateDiary');
      const effectiveLang = diaryLang || (state.mode === 'opic' ? getCertExamLang() : state.lang);
      const typedNow = ($('#diaryWriteInput')?.value || '').trim();
      const allLines = [...diaryDraftLines, ...(typedNow ? [typedNow] : [])];
      const userEntry = fromChat ? '' : allLines.join('\n');
      const convKey = getActiveConversationKey();
      const msgs = fromChat
        ? getMessages(convKey, effectiveLang)
            .filter((m) => m.role === 'user' || m.role === 'ai')
            .map((m) => ({ role: m.role, text: m.role === 'user' ? m.text : m.jp }))
        : [];
      if (!fromChat && !userEntry) {
        showToast('한 문장이라도 말하거나 적어 보세요!');
        return;
      }
      if (fromChat && msgs.length < 2) {
        showToast('대화를 1~2턴 먼저 나눈 뒤 자동쓰기를 눌러 주세요!');
        return;
      }
      const prevTxt = btn.textContent;
      btn.disabled = true;
      btn.textContent = '✍️ 다듬는 중...';
      try {
        const resp = await fetch('/api/ai/diary', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lang: effectiveLang, userEntry, messages: msgs, apiKey: config.apiKey || '' })
        });
        const data = await resp.json();
        if (!resp.ok || data.error) throw new Error(data.error || '생성 실패');
        showDiaryResult(data, effectiveLang);
        if (!fromChat) {
          diaryDraftLines = [];
          renderDiaryDraftLines();
          if ($('#diaryWriteInput')) $('#diaryWriteInput').value = '';
        }
        window.HarukaUX?.playSound('mission');
        window.HarukaUX?.celebrate('confetti');
        window.HarukaUX?.trackFunnel('diary_saved');
      } catch (err) {
        showToast(err.message || '일기 저장에 실패했어요.');
      } finally {
        btn.disabled = false;
        btn.textContent = prevTxt;
      }
    };
    if ($('#btnGenerateDiary')) $('#btnGenerateDiary').addEventListener('click', () => runDiaryRequest(false));
    if ($('#btnDiaryFromChat')) $('#btnDiaryFromChat').addEventListener('click', () => runDiaryRequest(true));
    if ($('#btnCloseUpgrade')) $('#btnCloseUpgrade').addEventListener('click', () => $('#upgradeModal')?.classList.add('hidden'));
    document.addEventListener('click', (e) => {
      const upg = $('#upgradeModal');
      if (!upg || upg.classList.contains('hidden')) return;
      const card = upg.querySelector('.word-pop-card');
      if (card && !card.contains(e.target) && !e.target.closest('[data-upgrade-sentence]')) {
        upg.classList.add('hidden');
      }
    });
    if ($('#btnDownloadDiaryCard')) {
      $('#btnDownloadDiaryCard').addEventListener('click', () => {
        if (!lastDiaryData) return;
        const cv = document.createElement('canvas');
        cv.width = 1080;
        cv.height = 1920;
        const ctx = cv.getContext('2d');
        const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
        grad.addColorStop(0, '#FDF2F8');
        grad.addColorStop(0.5, '#EFF6FF');
        grad.addColorStop(1, '#F5F3FF');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 1080, 1920);
        // Glass Card
        ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
        ctx.beginPath();
        ctx.roundRect(90, 260, 900, 1360, 56);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.98)';
        ctx.lineWidth = 4;
        ctx.stroke();

        const wrapText = (text, x, y, maxW, lineH) => {
          let line = '';
          let cy = y;
          for (const ch of String(text || '')) {
            const test = line + ch;
            if (ctx.measureText(test).width > maxW && line) {
              ctx.fillText(line, x, cy);
              line = ch;
              cy += lineH;
            } else line = test;
          }
          if (line) { ctx.fillText(line, x, cy); cy += lineH; }
          return cy;
        };

        ctx.fillStyle = '#9D2A63';
        ctx.font = '700 32px Pretendard, sans-serif';
        ctx.fillText(`${new Date().toISOString().slice(0, 10)} · HARUKA V2 DIARY`, 155, 365);

        ctx.fillStyle = '#1D1D1F';
        ctx.font = '800 52px Pretendard, sans-serif';
        let y = wrapText(lastDiaryData.title || '오늘의 외국어 일기', 155, 455, 770, 68);

        ctx.fillStyle = '#0F172A';
        ctx.font = '600 42px Pretendard, "Noto Sans JP", sans-serif';
        y = wrapText(lastDiaryData.diaryText || '', 155, y + 40, 770, 66);

        ctx.fillStyle = '#64748B';
        ctx.font = '500 34px Pretendard, sans-serif';
        y = wrapText(lastDiaryData.diaryKo || '', 155, y + 40, 770, 52);

        if (lastDiaryData.keyPhrase) {
          ctx.fillStyle = '#0369A1';
          ctx.font = '700 34px Pretendard, sans-serif';
          wrapText(`✨ ${lastDiaryData.keyPhrase}`, 155, Math.min(1440, y + 60), 770, 50);
        }

        ctx.fillStyle = '#94A3B8';
        ctx.font = '700 28px Pretendard, sans-serif';
        ctx.fillText('haruka-ai-v2.onrender.com', 155, 1560);

        const a = document.createElement('a');
        a.download = `haruka-diary-${new Date().toISOString().slice(0, 10)}.png`;
        a.href = cv.toDataURL('image/png');
        a.click();
        showToast('📥 9:16 인스타 스토리 카드를 저장했어요!');
      });
    }
    // #10 Grass Calendar Interactive Tap/Click Date Tooltip
    if ($('#grassCalendarGrid')) {
      $('#grassCalendarGrid').addEventListener('click', (e) => {
        const cell = e.target.closest('.grass-cell');
        if (!cell) return;
        const hint = $('#grassCalendarHint');
        if (hint) hint.textContent = `${cell.dataset.gdate} · ${cell.dataset.gcnt}턴 학습`;
        window.HarukaUX?.haptic('light');
      });
    }

    // #8 & #9 Shadowing Pronunciation Diff & Dual-Waveform Modal Controller
    let shadowState = {
      text: '',
      lang: 'ja',
      aiBlob: null,
      aiUrl: '',
      userUrl: '',
      playingAudio: null,
      recording: false,
      recorder: null,
      stream: null,
      stopWave: null,
      recog: null,
      transcript: '',
      autoStopTimer: null
    };

    function cleanupShadowMedia() {
      clearTimeout(shadowState.autoStopTimer);
      shadowState.autoStopTimer = null;
      if (shadowState.stopWave) { try { shadowState.stopWave(); } catch (_) {} shadowState.stopWave = null; }
      if (shadowState.recog) { try { shadowState.recog.abort(); } catch (_) {} shadowState.recog = null; }
      if (shadowState.recorder && shadowState.recorder.state !== 'inactive') {
        try { shadowState.recorder.stop(); } catch (_) {}
      }
      shadowState.recorder = null;
      if (shadowState.stream) {
        try { shadowState.stream.getTracks().forEach((tr) => tr.stop()); } catch (_) {}
        shadowState.stream = null;
      }
      shadowState.recording = false;
      const recBtn = $('#btnShadowRecord');
      if (recBtn) {
        recBtn.classList.remove('recording');
        recBtn.textContent = '🎙 따라 말하기 시작';
      }
    }

    function closeShadowModal() {
      cleanupShadowMedia();
      if (shadowState.playingAudio) {
        try { shadowState.playingAudio.pause(); } catch (_) {}
        shadowState.playingAudio = null;
      }
      if (shadowState.aiUrl) { try { URL.revokeObjectURL(shadowState.aiUrl); } catch (_) {} shadowState.aiUrl = ''; }
      if (shadowState.userUrl) { try { URL.revokeObjectURL(shadowState.userUrl); } catch (_) {} shadowState.userUrl = ''; }
      shadowState.aiBlob = null;
      $('#shadowModal')?.classList.add('hidden');
    }

    async function openShadowModal(text, reading, lang) {
      const cleanText = String(text || '').trim();
      if (!cleanText) return;
      closeShadowModal();
      stopAudio();
      shadowState.text = cleanText;
      shadowState.lang = lang || state.lang || 'ja';
      const localRd = reading || window.HarukaLangEngine?.generateLocalReading(cleanText, shadowState.lang) || '';
      if ($('#shadowTargetText')) $('#shadowTargetText').textContent = cleanText;
      if ($('#shadowTargetReading')) $('#shadowTargetReading').textContent = localRd;
      $('#shadowResultBox')?.classList.add('hidden');
      $('#btnShadowPlayUser')?.classList.add('hidden');
      if ($('#shadowUserWaveLbl')) $('#shadowUserWaveLbl').textContent = '내 목소리 파형 (녹음 대기)';
      // Clear canvases
      ['#shadowAiWave', '#shadowUserWave'].forEach((sel) => {
        const cv = $(sel);
        if (cv) { const c = cv.getContext('2d'); if (c) c.clearRect(0, 0, cv.width, cv.height); }
      });
      $('#shadowModal')?.classList.remove('hidden');

      // Fetch AI TTS audio once to render its Retina waveform (#9)
      try {
        const p = getActivePersonaObj();
        const qs = new URLSearchParams({
          text: cleanText.slice(0, 260),
          lang: shadowState.lang,
          rate: String(Number(config.speechRate) || 1.0),
          edgeVoice: p?.edgeVoice || '',
          qwenVoice: p?.qwenVoice || ''
        });
        const resp = await fetch(`/api/tts?${qs.toString()}`);
        if (resp.ok && shadowState.text === cleanText) {
          const blob = await resp.blob();
          shadowState.aiBlob = blob;
          shadowState.aiUrl = URL.createObjectURL(blob);
          window.HarukaUX?.renderAudioWaveform($('#shadowAiWave'), blob, { color: '#BE185D' });
        }
      } catch (_) {}
    }

    function renderShadowScore(spoken) {
      const box = $('#shadowResultBox');
      if (!box) return;
      const cleanSpoken = String(spoken || '').trim();
      if (!cleanSpoken) {
        showToast('목소리가 잘 인식되지 않았어요. 조금 더 또렷하게 말해 보세요!');
        return;
      }
      const res = window.HarukaLangEngine?.gradeShadowing(shadowState.text, cleanSpoken, shadowState.lang) || { score: 0, grade: 'C', tokens: [] };
      const badge = $('#shadowGradeBadge');
      if (badge) {
        badge.textContent = res.grade;
        badge.className = `shadow-grade-badge grade-${res.grade}`;
      }
      if ($('#shadowScoreText')) $('#shadowScoreText').textContent = `발음 일치율 ${res.score}% (${res.matchedCount}/${res.totalCount})`;
      if ($('#shadowSpokenText')) $('#shadowSpokenText').textContent = `인식됨: "${cleanSpoken}"`;
      const diffEl = $('#shadowDiffTokens');
      if (diffEl) {
        diffEl.innerHTML = res.tokens.map((tk) => (
          `<span class="sh-tok ${escapeHtml(tk.status)}">${escapeHtml(tk.text)}</span>`
        )).join(' ');
      }
      box.classList.remove('hidden');
      window.HarukaUX?.trackFunnel('shadowing_done');
      if (res.score >= 90) {
        window.HarukaUX?.playSound('mission');
        window.HarukaUX?.celebrate('confetti');
        window.HarukaUX?.showCelebrationBanner(`섀도잉 ${res.grade}등급 달성!`, `원어민급 정확도 ${res.score}% 🎯`, 'star');
      } else {
        window.HarukaUX?.playSound('ok');
      }
    }

    async function toggleShadowRecord() {
      const recBtn = $('#btnShadowRecord');
      if (shadowState.recording) {
        // Stop & grade!
        const rec = shadowState.recorder;
        const recog = shadowState.recog;
        if (recog) { try { recog.stop(); } catch (_) {} shadowState.recog = null; }
        if (rec && rec.state !== 'inactive') {
          try { rec.stop(); } catch (_) {}
        } else {
          cleanupShadowMedia();
        }
        return;
      }

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showToast('이 브라우저에서는 마이크 녹음을 지원하지 않아요.');
        return;
      }
      try {
        stopAudio();
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        shadowState.stream = stream;
        shadowState.recording = true;
        shadowState.transcript = '';
        const chunks = [];
        const mime = pickAudioMimeType();
        const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        shadowState.recorder = rec;
        if (recBtn) {
          recBtn.classList.add('recording');
          recBtn.textContent = '■ 녹음 끝내고 채점하기';
        }
        if ($('#shadowUserWaveLbl')) $('#shadowUserWaveLbl').textContent = '내 목소리 녹음 중...';
        shadowState.stopWave = window.HarukaUX?.startLiveWaveform($('#shadowUserWave'), stream, '#0284C7') || null;

        // Parallel Web Speech API for instant 0ms transcript
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SR) {
          try {
            const bcpMap = { ja: 'ja-JP', en: 'en-US', ko: 'ko-KR', zh: 'zh-CN', es: 'es-ES' };
            const r = new SR();
            r.lang = bcpMap[shadowState.lang] || 'ja-JP';
            r.continuous = true;
            r.interimResults = true;
            r.onresult = (ev) => {
              let full = '';
              for (let i = 0; i < ev.results.length; i++) {
                full += ev.results[i][0]?.transcript || '';
              }
              if (full.trim()) shadowState.transcript = full.trim();
            };
            r.onerror = () => {};
            r.start();
            shadowState.recog = r;
          } catch (_) {}
        }

        rec.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };
        rec.onstop = async () => {
          const capturedTranscript = shadowState.transcript;
          cleanupShadowMedia();
          if (!chunks.length) return;
          const blob = new Blob(chunks, { type: mime || 'audio/webm' });
          if (shadowState.userUrl) { try { URL.revokeObjectURL(shadowState.userUrl); } catch (_) {} }
          shadowState.userUrl = URL.createObjectURL(blob);
          if ($('#shadowUserWaveLbl')) $('#shadowUserWaveLbl').textContent = '내 목소리 파형 (비교 준비 완료)';
          $('#btnShadowPlayUser')?.classList.remove('hidden');
          window.HarukaUX?.renderAudioWaveform($('#shadowUserWave'), blob, { color: '#0284C7' });

          let finalTranscript = capturedTranscript;
          if (!finalTranscript && config.groqSttEnabled) {
            try {
              const b64 = await blobToBase64(blob);
              const sttResp = await fetch('/api/stt', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ audioBase64: b64, audioMimeType: mime || 'audio/webm', lang: shadowState.lang })
              });
              if (sttResp.ok) {
                const sttData = await sttResp.json();
                finalTranscript = String(sttData.text || '').trim();
              }
            } catch (_) {}
          }
          renderShadowScore(finalTranscript);
        };

        rec.start();
        window.HarukaUX?.haptic('light');
        shadowState.autoStopTimer = setTimeout(() => {
          if (shadowState.recording) toggleShadowRecord();
        }, 12000);
      } catch (err) {
        cleanupShadowMedia();
        showToast('마이크 권한을 허용해 주세요!');
      }
    }

    document.addEventListener('click', (e) => {
      const shBtn = e.target.closest('.btn-shadow-open');
      if (shBtn) {
        openShadowModal(shBtn.dataset.shadowText, shBtn.dataset.shadowReading, shBtn.dataset.shadowLang);
        return;
      }
      const shModal = $('#shadowModal');
      if (shModal && !shModal.classList.contains('hidden')) {
        const card = shModal.querySelector('.word-pop-card');
        if (card && !card.contains(e.target) && !e.target.closest('.btn-shadow-open')) {
          closeShadowModal();
        }
      }
    });
    if ($('#btnCloseShadow')) $('#btnCloseShadow').addEventListener('click', closeShadowModal);
    if ($('#btnShadowRecord')) $('#btnShadowRecord').addEventListener('click', toggleShadowRecord);
    if ($('#btnShadowPlayAi')) {
      $('#btnShadowPlayAi').addEventListener('click', () => {
        if (shadowState.aiUrl) {
          if (shadowState.playingAudio) { try { shadowState.playingAudio.pause(); } catch (_) {} }
          shadowState.playingAudio = new Audio(shadowState.aiUrl);
          shadowState.playingAudio.play().catch(() => {});
        } else if (shadowState.text) {
          speak(shadowState.text, getActivePersonaObj(), shadowState.lang);
        }
      });
    }
    if ($('#btnShadowPlayUser')) {
      $('#btnShadowPlayUser').addEventListener('click', () => {
        if (!shadowState.userUrl) return;
        if (shadowState.playingAudio) { try { shadowState.playingAudio.pause(); } catch (_) {} }
        shadowState.playingAudio = new Audio(shadowState.userUrl);
        shadowState.playingAudio.play().catch(() => {});
      });
    }

    // Delegated image fallback (replaces inline onerror for cleaner CSP & DOM)
    document.addEventListener('error', (e) => {
      const img = e.target;
      if (img && img.tagName === 'IMG' && img.classList.contains('crisis-img')) {
        img.style.display = 'none';
        if (img.nextElementSibling && img.nextElementSibling.classList.contains('crisis-fallback')) {
          img.nextElementSibling.style.display = 'flex';
        }
      }
    }, true);
  }

  async function init() {
    loadSeenTopics();
    loadSavedPhrases();
    loadV2Data();
    renderStreakWidget();
    renderDailyRoutine();
    renderQuotaWidget();
    setInterval(() => tickStudyTime(10), 10000);
    bind();
    await loadAll();
    syncActivePersonaForLang(state.lang);
    refreshMissionWordsForLang(state.mode === 'opic' ? getCertExamLang() : state.lang);
    applyUiLang();
    renderHeader();
    renderPersonaBar();
    renderMessages();
    prefetchActiveOpening();
    if (!v2Memory.onboarded) {
      setTimeout(() => openOnboardingModal(), 250);
    }
  }

  init();
})();
