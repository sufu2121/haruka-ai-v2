// Haruka V2 — 6-Role Culturally Optimized Personas (ZH, ES, KO) with 18 Unique Qwen3-TTS Voices + 5-Language Starter Vocab
window.HARUKA_V2_EXTRA_PERSONAS = {};

window.HARUKA_V2_VOCAB = {
  ja: [
    { id: 'ja_1', word: 'せっかく', reading: '셋카쿠', meaning: '모처럼, 기껏', level: 'JLPT N3', example: 'せっかく東京に来たんだから、美味しいラーメン食べようよ。', exampleKo: '모처럼 도쿄에 왔으니까 맛있는 라멘 먹자.' },
    { id: 'ja_2', word: 'ちなみに', reading: '치나미니', meaning: '참고로, 덧붙이자면', level: 'JLPT N3', example: 'ちなみに、あのお店は月曜日がお休みだよ。', exampleKo: '참고로 저 가게는 월요일이 휴무야.' },
    { id: 'ja_3', word: 'なるほど', reading: '나루호도', meaning: '과연, 그렇구나', level: 'JLPT N4', example: 'なるほど、そういう理由だったんだね！', exampleKo: '그렇구나, 그런 이유였구나!' },
    { id: 'ja_4', word: 'とりあえず', reading: '토리아에즈', meaning: '일단, 우선', level: '생활회화', example: 'とりあえずアイスコーヒーを一つ頼もうかな。', exampleKo: '일단 아이스커피 하나 시킬까.' },
    { id: 'ja_5', word: 'やっぱり', reading: '얏파리', meaning: '역시, 생각대로', level: 'JLPT N4', example: 'やっぱり週末は家でゆっくりするのが一番だね。', exampleKo: '역시 주말엔 집에서 푹 쉬는 게 최고야.' },
    { id: 'ja_6', word: 'そろそろ', reading: '소로소로', meaning: '슬슬, 이제 곧', level: 'JLPT N5', example: 'そろそろ帰る時間だね。また明日話そう！', exampleKo: '슬슬 돌아갈 시간이네. 내일 또 얘기하자!' },
    { id: 'ja_7', word: 'きっかけ', reading: '킷카케', meaning: '계기, 시작점', level: 'JLPT N2', example: 'アニメがきっかけで日本語の勉強を始めたんだ。', exampleKo: '애니가 계기가 되어 일본어 공부를 시작했어.' },
    { id: 'ja_8', word: '妥協する', reading: '다쿄오스루', meaning: '타협하다', level: 'JLPT N1', example: '自分の夢だけは絶対に妥協したくないんだ。', exampleKo: '내 꿈만큼은 절대 타협하고 싶지 않아.' },
    { id: 'ja_sl1', word: 'マジで', reading: '마지데', meaning: '진짜로, 레알 (찐 구어)', level: '🔥 슬랭/유행어', example: 'えっ、マジで！？それ本当の話？', exampleKo: '어, 진짜로?! 그거 실화야?' },
    { id: 'ja_sl2', word: 'エモい', reading: '에모이', meaning: '감성 터지다, 뭉클하다', level: '🔥 슬랭/유행어', example: '夕焼けの海、めっちゃエモいね！', exampleKo: '노을 지는 바다, 진짜 감성 미쳤다!' },
    { id: 'ja_sl3', word: 'ワンチャン', reading: '완찬', meaning: '혹시 몰라, 한 번 해볼 만해', level: '🔥 슬랭/유행어', example: '今から走ればワンチャン終電間に合うかも！', exampleKo: '지금부터 뛰면 혹시 막차 탈 수 있을지도!' },
    { id: 'ja_sl4', word: '尊い', reading: '토오토이', meaning: '최애가 너무 귀하다/존귀하다', level: '🔥 슬랭/유행어', example: '推しの新曲MV、マジで尊すぎる…。', exampleKo: '최애 신곡 뮤비 진짜 너무 귀하고 감동이야...' },
    { id: 'ja_sl5', word: '草', reading: '쿠사', meaning: 'ㅋㅋㅋ (웃김, www에서 유래)', level: '🔥 슬랭/유행어', example: 'それ面白すぎてマジで草生えるわ。', exampleKo: '그거 너무 웃겨서 진짜 빵 터지네 ㅋㅋㅋ.' }
  ],
  en: [
    { id: 'en_1', word: 'actually', reading: '/ˈæktʃuəli/ · 액추얼리', meaning: '사실은, 실제로', level: 'NGSL', example: 'Actually, I ended up loving that movie way more than I expected.', exampleKo: '사실 그 영화 기대했던 것보다 훨씬 좋아하게 됐어.' },
    { id: 'en_2', word: 'worth it', reading: '/wɜːrθ ɪt/ · 워스 잇', meaning: '그럴 만한 가치가 있는', level: 'Daily', example: 'The line was long, but the coffee was totally worth it.', exampleKo: '줄이 길었는데 커피가 진짜 기다릴 만했어.' },
    { id: 'en_3', word: 'figure out', reading: '/ˈfɪɡjər aʊt/ · 피겨 아웃', meaning: '알아내다, 해결하다', level: 'NGSL', example: "Don't worry, we'll figure out a better plan together.", exampleKo: '걱정 마, 같이 더 좋은 계획을 찾아보자.' },
    { id: 'en_4', word: 'keep in mind', reading: '/kiːp ɪn maɪnd/ · 킵 인 마인드', meaning: '명심하다, 염두에 두다', level: 'OPIc/IELTS', example: 'Keep in mind that the last train leaves at midnight.', exampleKo: '막차가 자정에 떠난다는 걸 기억해 둬.' },
    { id: 'en_5', word: 'makes sense', reading: '/meɪks sɛns/ · 메익스 센스', meaning: '말이 되네, 이해가 가', level: 'Daily', example: 'Oh, that totally makes sense now. Thanks for explaining!', exampleKo: '아, 이제 완전히 이해됐어. 설명해 줘서 고마워!' },
    { id: 'en_6', word: 'reimburse', reading: '/ˌriːɪmˈbɜːrs/ · 리임버스', meaning: '비용을 환급·정산하다', level: 'TOEIC', example: 'The company will reimburse all your travel expenses.', exampleKo: '회사에서 출장 경비를 전액 정산해 줄 것입니다.' },
    { id: 'en_7', word: 'touch base', reading: '/tʌtʃ beɪs/ · 터치 베이스', meaning: '간단히 연락·상황 공유하다', level: '비즈니스', example: "Let's touch base tomorrow morning before the client call.", exampleKo: '내일 아침 클라이언트 통화 전에 간단히 상황 공유해요.' },
    { id: 'en_sl1', word: 'no cap', reading: '/noʊ kæp/ · 노 캡', meaning: '거짓말 안 하고 진짜, 레알', level: '🔥 슬랭/유행어', example: 'That ramen spot is the best in town, no cap.', exampleKo: '저 라멘집 이 동네 원탑이야, 진짜 거짓말 안 하고.' },
    { id: 'en_sl2', word: 'lowkey', reading: '/ˈloʊkiː/ · 로우키', meaning: '은근히, 살짝', level: '🔥 슬랭/유행어', example: "I'm lowkey obsessed with this song right now.", exampleKo: '나 요즘 이 노래에 은근히 꽂혔어.' },
    { id: 'en_sl3', word: 'hits different', reading: '/hɪts ˈdɪfrənt/ · 히츠 디프런트', meaning: '느낌이 남다르다, 유독 좋다', level: '🔥 슬랭/유행어', example: 'Iced coffee on a rainy morning just hits different.', exampleKo: '비 오는 아침에 마시는 아이스커피는 느낌이 진짜 남달라.' },
    { id: 'en_sl4', word: 'bet', reading: '/bɛt/ · 벳', meaning: '콜! 당연하지, 알겠어', level: '🔥 슬랭/유행어', example: 'Meet at 7 by the station? — Bet!', exampleKo: '7시에 역 앞에서 볼래? — 콜!' },
    { id: 'en_sl5', word: 'ghost', reading: '/ɡoʊst/ · 고스트', meaning: '잠수타다, 연락 끊다', level: '🔥 슬랭/유행어', example: 'He texted me all week and then totally ghosted me.', exampleKo: '일주일 내내 연락하더니 갑자기 완전 잠수탔어.' }
  ],
  zh: [
    { id: 'zh_1', word: '喜欢', reading: 'xǐhuan · 시환', meaning: '좋아하다', level: 'HSK 1~2', example: '我特别喜欢这家店的拿铁。', exampleKo: '저는 이 가게 라떼를 정말 좋아해요.' },
    { id: 'zh_2', word: '其实', reading: 'qíshí · 치스', meaning: '사실은', level: 'HSK 3', example: '其实我每天都在练习说中文。', exampleKo: '사실 저는 매일 중국어 말하기를 연습하고 있어요.' },
    { id: 'zh_3', word: '顺便', reading: 'shùnbiàn · 슌비엔', meaning: '가는 길에, 겸사겸사', level: 'HSK 4', example: '我去超市，顺便帮你买杯咖啡吧。', exampleKo: '마트 가는 길에 겸사겸사 커피 한 잔 사다 줄게.' },
    { id: 'zh_4', word: '原来如此', reading: 'yuánlái rúcǐ · 위엔라이 루츠', meaning: '그렇구나, 과연 그렇군', level: 'HSK 4', example: '原来如此，怪不得今天人这么多！', exampleKo: '그렇구나, 어쩐지 오늘 사람이 많더라!' },
    { id: 'zh_5', word: '效率', reading: 'xiàolǜ · 샤오뤼', meaning: '효율', level: 'HSK 5', example: '早睡早起真的能提高工作效率。', exampleKo: '일찍 자고 일찍 일어나면 정말 업무 효율이 올라가요.' },
    { id: 'zh_6', word: '不言而喻', reading: 'bùyán-éryù · 부옌얼위', meaning: '말할 필요도 없이 자명하다', level: 'HSK 6', example: '语言在跨文化交流中的作用不言而喻。', exampleKo: '다문화 교류에서 언어의 역할은 말할 필요도 없이 중요하다.' },
    { id: 'zh_sl1', word: '躺平', reading: 'tǎngpíng · 탕핑', meaning: '드러눕기(과도한 경쟁 포기·휴식)', level: '🔥 슬랭/유행어', example: '周末我只想在家躺平看剧。', exampleKo: '주말엔 그냥 집에서 아무것도 안 하고 누워서 드라마 보고 싶어.' },
    { id: 'zh_sl2', word: '内卷', reading: 'nèijuǎn · 네이쥐엔', meaning: '지나친 내부 경쟁, 치열한 스펙 경쟁', level: '🔥 슬랭/유행어', example: '现在这个行业真的太内卷了。', exampleKo: '요즘 이 업계 경쟁이 진짜 너무 치열해.' },
    { id: 'zh_sl3', word: '种草', reading: 'zhòngcǎo · 중차오', meaning: '영업당하다, 사고 싶어지다', level: '🔥 슬랭/유행어', example: '看了你的推荐，我立刻被种草了！', exampleKo: '네 추천 보고 바로 영업당해서 사고 싶어졌어!' },
    { id: 'zh_sl4', word: '破防', reading: 'pòfáng · 포팡', meaning: '마음이 무너지다, 감동/충격으로 뚫리다', level: '🔥 슬랭/유행어', example: '电影最后那一幕直接让我破防了。', exampleKo: '영화 마지막 장면에서 완전 눈물 터져버렸어.' },
    { id: 'zh_sl5', word: '绝了', reading: 'juéle · 쥐에러', meaning: '미쳤다, 레전드다, 개꿀', level: '🔥 슬랭/유행어', example: '这家店的烤肉味道真是绝了！', exampleKo: '이 집 고깃집 맛 진짜 미쳤다!' }
  ],
  es: [
    { id: 'es_1', word: 'por favor', reading: '뽀르 파보르', meaning: '부탁합니다, 제발', level: 'DELE A1', example: 'Un café con leche, por favor.', exampleKo: '카페라떼 한 잔 부탁드려요.' },
    { id: 'es_2', word: 'por cierto', reading: '뽀르 시에르또', meaning: '그건 그렇고, 참고로', level: 'DELE A2', example: 'Por cierto, ¿ya probaste esa cafetería nueva?', exampleKo: '참고로 저 새로 생긴 카페 가봤어?' },
    { id: 'es_3', word: 'vale la pena', reading: '발레 라 뻬나', meaning: '가치가 있다', level: 'DELE B1', example: 'El viaje es largo, pero realmente vale la pena.', exampleKo: '여정은 길지만 정말 가볼 만한 가치가 있어.' },
    { id: 'es_4', word: 'aprovechar', reading: '아쁘로베차르', meaning: '기회를 잘 활용하다', level: 'DELE B2', example: 'Quiero aprovechar el fin de semana para descansar.', exampleKo: '주말을 잘 활용해서 푹 쉬고 싶어.' },
    { id: 'es_5', word: 'imprescindible', reading: '임쁘레스신디블레', meaning: '필수 불가결한', level: 'DELE C1', example: 'La práctica diaria es imprescindible para hablar con fluidez.', exampleKo: '유창하게 말하려면 매일 연습하는 것이 필수적이다.' },
    { id: 'es_sl1', word: 'molar', reading: '몰라르', meaning: '완전 멋지다, 마음에 쏙 들다 (스페인)', level: '🔥 슬랭/유행어', example: '¡Tu chaqueta nueva mola muchísimo!', exampleKo: '네 새 자켓 진짜 완전 멋있다!' },
    { id: 'es_sl2', word: 'flipar', reading: '플리빠르', meaning: '깜짝 놀라다, 미치도록 좋다', level: '🔥 슬랭/유행어', example: 'Vas a flipar cuando pruebes estos tacos.', exampleKo: '이 타코 먹어보면 완전 깜짝 놀랄걸.' },
    { id: 'es_sl3', word: 'qué chido', reading: '께 치도', meaning: '개꿀, 완전 짱이다 (멕시코)', level: '🔥 슬랭/유행어', example: '¡Qué chido que vengas a visitarme!', exampleKo: '놀러 온다니 진짜 완전 좋다!' },
    { id: 'es_sl4', word: 'currar', reading: '꾸라르', meaning: '빡세게 일하다 (구어)', level: '🔥 슬랭/유행어', example: 'Esta semana he currado diez horas al día.', exampleKo: '이번 주에 하루 10시간씩 빡세게 일했어.' },
    { id: 'es_sl5', word: 'qué fuerte', reading: '께 후에르떼', meaning: '헐 대박, 실화야?!', level: '🔥 슬랭/유행어', example: '¡Qué fuerte! No puedo creer que pasó eso.', exampleKo: '헐 대박! 그런 일이 있었다니 믿기지가 않아.' }
  ],
  ko: [
    { id: 'ko_1', word: '약속', reading: 'yak-sok', meaning: 'Promise / appointment', level: 'TOPIK 1~2', example: '오늘 저녁에 친구랑 성수동에서 약속이 있어요.', exampleKo: 'I have plans with a friend in Seongsu tonight.' },
    { id: 'ko_2', word: '어쩐지', reading: 'eo-jjeon-ji', meaning: 'No wonder / somehow', level: 'TOPIK 3~4', example: '어쩐지 오늘 날씨가 유난히 따뜻하더라!', exampleKo: 'No wonder the weather felt unusually warm today!' },
    { id: 'ko_3', word: '막상', reading: 'mak-sang', meaning: 'When it actually comes to it', level: 'TOPIK 3~4', example: '막상 해보니까 생각보다 재밌어!', exampleKo: 'Once I actually tried it, it was more fun than expected!' },
    { id: 'ko_4', word: '겸사겸사', reading: 'gyeom-sa-gyeom-sa', meaning: 'Killing two birds with one stone', level: 'TOPIK 5~6', example: '친구도 만나고 겸사겸사 성수동 구경했어.', exampleKo: 'Met a friend and looked around Seongsu at the same time.' },
    { id: 'ko_5', word: '눈치', reading: 'nun-chi', meaning: 'Social awareness / reading the room', level: '생활회화', example: '그 사람은 눈치가 빨라서 같이 일하기 편해.', exampleKo: 'They read the room quickly, so it is easy to work together.' },
    { id: 'ko_6', word: '갓생', reading: 'gat-saeng', meaning: 'Productive, well-lived daily life', level: '🔥 슬랭/유행어', example: '이번 달부터 아침 운동하면서 갓생 살 거야!', exampleKo: 'Starting this month, I am doing morning workouts and living my best productive life!' },
    { id: 'ko_sl1', word: '개꿀', reading: 'gae-kkul', meaning: 'Super sweet / awesome deal / easy win', level: '🔥 슬랭/유행어', example: '오늘 수업 일찍 끝나서 완전 개꿀이야!', exampleKo: 'Class ended early today—total win!' },
    { id: 'ko_sl2', word: '킹받네', reading: 'king-bat-ne', meaning: 'Hilariously annoying / mildly infuriating', level: '🔥 슬랭/유행어', example: '친구가 자꾸 놀려서 진짜 킹받네ㅋㅋ', exampleKo: 'My friend keeps teasing me, it is hilariously annoying!' },
    { id: 'ko_sl3', word: '내돈내산', reading: 'nae-don-nae-san', meaning: 'Bought with my own money (honest review)', level: '🔥 슬랭/유행어', example: '이 카페는 광고 아니고 진짜 내돈내산 추천이야.', exampleKo: 'Not sponsored—this cafe is a 100% honest recommendation.' },
    { id: 'ko_sl4', word: '갑분싸', reading: 'gap-bun-ssa', meaning: 'Sudden awkward silence / killed the vibe', level: '🔥 슬랭/유행어', example: '농담을 잘못해서 갑자기 갑분싸가 됐어.', exampleKo: 'I told a bad joke and suddenly killed the vibe.' }
  ]
};
