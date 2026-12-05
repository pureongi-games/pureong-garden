// 게임 콘텐츠 데이터: 아이템, 적, 마법, 퀘스트, 인물, NPC 대사.
// 독자 IP 버전 "아르세아: 잊혀진 새벽의 리본". 모든 이름·설정은 이 프로젝트의 창작물이다.

export const ITEMS = {
  herb: { name: '약초', type: 'consumable', price: 25, max: 10, use: { hpPct: 0.30 }, desc: 'HP를 30% 회복한다.' },
  potion: { name: '회복 물약', type: 'consumable', price: 90, max: 10, use: { hpPct: 0.65 }, desc: 'HP를 65% 회복한다.' },
  mana_water: { name: '마력수', type: 'consumable', price: 60, max: 10, use: { mpPct: 0.40 }, desc: 'MP를 40% 회복한다. 마법을 배운 뒤에 쓸 수 있다.' },
  return_stone: { name: '귀환석', type: 'consumable', price: 100, max: 5, use: { returnTown: true }, desc: '루미아 마을로 돌아간다. 보스와 싸우는 중에는 쓸 수 없다.' },

  weapon_wood_01: { name: '목검', type: 'weapon', atk: 4, price: 20, desc: '연습용 나무 검. 가볍다.' },
  weapon_bronze_01: { name: '청동검', type: 'weapon', atk: 12, price: 260, desc: '아르세아 대장장이의 청동검.' },
  shield_wood_01: { name: '나무 방패', type: 'shield', def: 2, price: 20, desc: '두꺼운 떡갈나무 방패.' },
  shield_bronze_01: { name: '청동 방패', type: 'shield', def: 5, price: 200, desc: '가론의 할아버지 대부터 전해진 방패 틀로 만들었다.' },
  armor_cloth_01: { name: '여행복', type: 'armor', def: 1, price: 10, desc: '카엘이 입고 온 회색 여행복.' },
  armor_leather_01: { name: '가죽 갑옷', type: 'armor', def: 4, price: 180, desc: '단단하게 무두질한 가죽 갑옷.' },
  acc_wind_01: { name: '바람의 부적', type: 'accessory', atk: 2, def: 1, price: 120, desc: '숲의 바람을 담은 작은 부적. 공격 +2, 방어 +1.' },

  key_compass: { name: '청동 나침반', type: 'key', desc: '카엘의 나침반. 바늘이 북쪽이 아닌 숲 깊은 곳을 가리킨다.' },
  key_silver_flower: { name: '은빛 꽃', type: 'key', max: 3, desc: '바람의 숲에 피는 은빛 꽃. 치유사 미르나가 찾고 있다.' },
  key_hammer: { name: '오래된 망치', type: 'key', desc: '대장장이 가론의 할아버지가 쓰던 망치.' },
};

export const SLOT_LABEL = { weapon: '검', shield: '방패', armor: '갑옷', accessory: '장신구' };

export const SPELLS = [
  { id: 'fire', name: '불꽃', mp: 2, cd: 0.35, desc: '앞으로 화염탄을 쏜다. 가시덩굴을 태울 수 있다.', where: '1장 · 오래된 샘' },
  { id: 'moon', name: '달빛', mp: 4, cd: 1.0, desc: '숨은 길과 환영을 드러낸다.', where: '2장' },
  { id: 'frost', name: '서리', mp: 5, cd: 0.8, desc: '적을 느리게 하고 물을 얼린다.', where: '3장' },
  { id: 'echo', name: '잔향', mp: 6, cd: 2.0, desc: '정해진 장소의 두 시간을 오간다.', where: '4장' },
  { id: 'guise', name: '변신', mp: 6, cd: 1.0, desc: '마물로 모습을 바꾼다.', where: '5장' },
  { id: 'ward', name: '별의 방벽', mp: 8, cd: 2.0, desc: '받는 피해를 줄인다.', where: '6장' },
];

export const ENEMIES = {
  slime: { name: '이끼 슬라임', hp: 16, atk: 6, def: 1, speed: 52, aggro: 120, leash: 240, guard: 6, backMul: 1.0, exp: 8, gold: [2, 5], r: 10, ai: 'slime', drops: [['herb', 0.08]] },
  rabbit: { name: '뿔토끼', hp: 22, atk: 8, def: 2, speed: 68, aggro: 150, leash: 260, guard: 8, backMul: 1.0, exp: 12, gold: [3, 6], r: 10, ai: 'rabbit', drops: [['herb', 0.10]] },
  beetle: { name: '가시 딱정벌레', hp: 30, atk: 9, def: 4, speed: 44, aggro: 110, leash: 220, guard: 15, backMul: 1.3, exp: 16, gold: [4, 8], r: 11, ai: 'beetle', drops: [['herb', 0.12], ['mana_water', 0.05]] },
};

export const BOSS = {
  branto: { name: '가시뿌리 수호수 브란토', hp: 180, atk: 14, def: 6, exp: 120, gold: 150, r: 26, guard: 40 },
};

export const QUESTS = {
  q01_awaken: {
    title: '낯선 숲에서 눈뜨다', main: true,
    hint: (g) => {
      if (!g.flag('got_gear')) return '기록관에서 세리아와 이야기하자.';
      const n = (g.flag('asked_mirna') ? 1 : 0) + (g.flag('asked_bram') ? 1 : 0);
      return `마을 사람들에게 숲으로 가는 길을 묻자. (${n}/2) 촌장 미르나, 북쪽 경비병 브람`;
    },
  },
  q01_child: {
    title: '숲으로 사라진 아이', main: true,
    hint: (g) => g.qs('q01_child') === 'READY_TO_TURN_IN' ? '리노가 집으로 돌아갔다. 광장의 하나에게 가 보자.' : '북쪽 바람의 숲 어딘가에서 리노를 찾자. 숲 북동쪽 공터가 수상하다.',
  },
  q01_guardian: {
    title: '오래된 샘의 수호수', main: true,
    hint: (g) => {
      if (g.qs('q01_guardian') === 'READY_TO_TURN_IN') return '돌판의 글을 세리아에게 알리자. (기록관)';
      const n = ['seal_1', 'seal_2', 'seal_3'].filter((k) => g.flag(k)).length;
      if (n < 3) return `숲 동쪽 끝의 오래된 샘에서 봉인석을 깨우자. (${n}/3)`;
      return '샘 북쪽의 문이 열렸다. 수호수를 진정시키자.';
    },
  },
  sq01_flower: {
    title: '은빛 꽃 세 송이', main: false,
    hint: (g) => {
      const n = g.count('key_silver_flower');
      return n >= 3 ? '은빛 꽃을 모두 모았다. 미르나에게 가져가자.' : `바람의 숲에서 은빛 꽃을 찾자. (${n}/3)`;
    },
  },
  sq02_hammer: {
    title: '대장장이의 망치', main: false,
    hint: (g) => g.has('key_hammer') ? '망치를 찾았다. 대장간의 가론에게 돌려주자.' : '오래된 샘 어딘가에 가론의 망치가 있다고 한다.',
  },
};

// 인물: 초상화 사양(art.js가 그림)
export const CHARS = {
  kael: { name: '카엘', portrait: 'kael' },
  seria: { name: '세리아', portrait: 'seria' },
  mirna: { name: '미르나', portrait: 'mirna' },
  dora: { name: '도라', portrait: 'dora' },
  garon: { name: '가론', portrait: 'garon' },
  hana: { name: '하나', portrait: 'hana' },
  lino: { name: '리노', portrait: 'lino' },
  bram: { name: '브람', portrait: 'bram' },
  tim: { name: '팀', portrait: 'tim' },
  branto: { name: '브란토', portrait: null },
};

// 월드 스프라이트 사양
export const SPRITES = {
  kael: { hair: ['#5e2a22', '#9a4630', '#d0704a'], skin: '#f2c8a0', top: ['#3d4a5a', '#6d7c8c'], bottom: '#3a3530', cape: '#8a8a86', hairStyle: 'messy', sword: true, shield: true },
  seria: { hair: ['#4a2c1c', '#7b4a2e', '#a8704a'], skin: '#f5d2b0', top: ['#cfc3a2', '#efe6cc'], bottom: '#e4dbc0', cape: '#2f5e8c', hairStyle: 'long', ribbon: '#2aa39a' },
  mirna: { hair: ['#a8a088', '#dcd6bc', '#f6f2e0'], skin: '#efc6a2', top: ['#2f5a36', '#4f8a54'], bottom: '#2f5a36', hairStyle: 'bun', robe: true },
  dora: { hair: ['#6a3a2a', '#9a5a3a', '#c07a50'], skin: '#f0c49c', top: ['#8a4a3a', '#b66a4a'], bottom: '#5a4a3a', hairStyle: 'bun', apron: '#e8dcc0' },
  garon: { hair: ['#2a2420', '#4a4038', '#6a5e52'], skin: '#d8a074', top: ['#5a4030', '#7a5a40'], bottom: '#3a3028', hairStyle: 'short', apron: '#4a3a2a', beard: true },
  hana: { hair: ['#3a2a3a', '#5a405a', '#7a5a78'], skin: '#f2caa4', top: ['#7a5a8a', '#a07ab0'], bottom: '#5a4a6a', hairStyle: 'long' },
  lino: { hair: ['#6a4a1a', '#9a7030', '#c09848'], skin: '#f5ceaa', top: ['#3a6a9a', '#5a8ac0'], bottom: '#5a4a3a', hairStyle: 'short', child: true },
  bram: { hair: ['#3a2a1a', '#5a4026', '#7a5a3a'], skin: '#e0b088', top: ['#6a6e72', '#9aa0a4'], bottom: '#4a3a30', hairStyle: 'short', helmet: true, spear: true },
  tim: { hair: ['#1e2a3a', '#2e4058', '#4a6080'], skin: '#f2c8a0', top: ['#3a3a6a', '#5a5a90'], bottom: '#3a3040', hairStyle: 'short', glasses: true },
};

// ───────────── NPC 대사 ─────────────
// 스크립트 명령: ['say', who, face, text] ['choice', [a,b], [..], [..]] ['give', id, n] ['gold', n]
// ['flag', k, v] ['quest', id, state] ['warp', map, tx, ty, dir] ['heal'] ['learn', id] ['toast', t]
// ['sfx', n] ['fn', f] ['shop', id] ['save'] ['equip', id] ['wait', s] ['fade']

export const SHOPS = {
  general: { name: '도라의 잡화점', owner: 'dora', goods: ['herb', 'potion', 'mana_water', 'return_stone'] },
  smith: { name: '가론의 대장간', owner: 'garon', goods: ['weapon_bronze_01', 'shield_bronze_01', 'armor_leather_01', 'acc_wind_01'] },
};

function checkAsked(g) {
  if (g.flag('asked_mirna') && g.flag('asked_bram') && g.qs('q01_awaken') === 'ACTIVE') {
    return [
      ['quest', 'q01_awaken', 'COMPLETE'],
      ['toast', '퀘스트 완료: 낯선 숲에서 눈뜨다'],
      ['quest', 'q01_child', 'ACTIVE'],
      ['toast', '새 퀘스트: 숲으로 사라진 아이'],
    ];
  }
  return [];
}

export const NPC_TALK = {
  seria(g) {
    const q1 = g.qs('q01_awaken'), qc = g.qs('q01_child'), qg = g.qs('q01_guardian');
    if (!g.flag('got_gear')) {
      return [
        ['say', 'seria', 'smile', '여기가 제가 일하는 기록관이에요. 오래된 석판과 두루마리가 잔뜩 있죠.'],
        ['say', 'seria', 'worry', '그런데… 맨손으로 마을 밖을 다니는 건 위험해요. 요즘 숲에 이상한 균열이 생겨서 짐승들이 사나워졌거든요.'],
        ['say', 'seria', 'normal', '기록관 창고에 있던 연습용 장비예요. 받아 주세요.'],
        ['give', 'weapon_wood_01', 1], ['give', 'shield_wood_01', 1], ['give', 'herb', 2],
        ['equip', 'weapon_wood_01'], ['equip', 'shield_wood_01'],
        ['flag', 'got_gear'],
        ['say', 'seria', 'normal', '적에게 몸을 부딪치면 공격할 수 있어요. 정면으로 들이받기보다 옆이나 뒤로 비껴 들어가는 게 훨씬 효과적이에요.'],
        ['say', 'seria', 'smile', '돌아갈 길을 찾으려면 마을 사람들에게 이것저것 물어보세요. 촌장 미르나 님과 북쪽 길을 지키는 브람 씨라면 알 거예요.'],
        ['toast', '메뉴 → 장비에서 장비를 확인할 수 있다'],
      ];
    }
    if (q1 === 'ACTIVE') return [['say', 'seria', 'normal', '미르나 님은 광장 동쪽 집에, 브람 씨는 마을 북쪽 출구에 있어요.']];
    if (qc === 'ACTIVE') return [['say', 'seria', 'worry', '리노가 숲에 들어갔다고요? 북쪽 숲 깊은 곳은 길이 복잡해요. 조심해서 다녀오세요!']];
    if (qc === 'READY_TO_TURN_IN') return [['say', 'seria', 'smile', '리노를 데려와 줬군요! 하나 씨가 광장에서 기다리고 있을 거예요.']];
    if (qc === 'COMPLETE' && !qg) {
      return [
        ['say', 'seria', 'smile', '카엘 씨, 리노를 구해 줘서 고마워요. 마을 사람들이 전부 당신 이야기뿐이에요.'],
        ['say', 'seria', 'resolve', '그리고… 당신이 가진 나침반의 문양을 조사해 봤어요. 기록관 석판에 같은 문양이 있었어요.'],
        ['say', 'seria', 'normal', '숲 동쪽 끝, "오래된 샘"의 봉인 돌판이래요. 그곳을 지키는 수호수가 깨어나면서 숲에 균열이 생긴 것 같아요.'],
        ['say', 'seria', 'worry', '샘 안의 봉인석 세 개를 다시 깨우면 수호수가 있는 곳으로 갈 수 있을 거예요. 이건 제 선물이에요. 꼭 입고 가세요.'],
        ['give', 'armor_leather_01', 1], ['equip', 'armor_leather_01'],
        ['quest', 'q01_guardian', 'ACTIVE'],
        ['toast', '새 퀘스트: 오래된 샘의 수호수'],
      ];
    }
    if (qg === 'ACTIVE') return [['say', 'seria', 'worry', '오래된 샘은 바람의 숲 동쪽 끝이에요. 봉인석 세 개를 모두 깨워야 해요.']];
    if (qg === 'READY_TO_TURN_IN') {
      return [
        ['say', 'seria', 'surprise', '수호수를 진정시켰다고요? 돌판에는 뭐라고 쓰여 있었어요?'],
        ['say', null, null, '카엘은 돌판에서 본 날짜를 전했다. 세리아의 얼굴이 굳는다.'],
        ['say', 'seria', 'surprise', '이 날짜가 맞다면… 당신의 고향은 아직 태어나지도 않았어요. 2,000년이나 뒤의 이야기예요.'],
        ['say', 'seria', 'sad', '2,000년 후에는 이 숲도, 이 마을도 없을까요?'],
        ['choice', ['분명 누군가 기억하고 있을 거라고 말한다', '함께 기록을 남기자고 제안한다'],
          [['say', 'seria', 'smile', '…그렇겠죠. 누군가는 기억해 줄 거예요. 그렇게 믿을래요.']],
          [['say', 'seria', 'smile', '그래요. 우리가 남기면 되겠네요.']]],
        ['say', 'seria', 'resolve', '카엘 씨. 당신이 돌아갈 방법, 제가 함께 찾을게요. 기록관 견습생의 명예를 걸고요!'],
        ['quest', 'q01_guardian', 'COMPLETE'],
        ['flag', 'chapter1_clear'],
        ['fn', (gg) => gg.chapterEnd()],
      ];
    }
    return [['say', 'seria', 'smile', '석판 보관소로 가는 길을 정리하고 있어요. 다음 여정이 준비되면 알려 드릴게요. (2장은 아직 개발 중입니다)']];
  },

  tim(g) {
    if (!g.flag('got_gear')) return [['say', 'tim', 'normal', '세리아 선배라면 저쪽 책상에 있어요. 손님이 오셨다고 아까부터 들떠 있었다니까요.']];
    if (g.flag('fire_learned')) return [['say', 'tim', 'surprise', '불꽃 마법이라고요? 문양 없이 마법을 쓰는 사람은 처음 봐요! 가시덩굴 정도는 쉽게 태우겠는데요?']];
    return [
      ['say', 'tim', 'normal', '기록관 조수 팀이에요. 별의 석단에 손을 대면 상처가 낫고, 여행 기록을 남길 수 있어요.'],
      ['say', 'tim', 'normal', '숲 곳곳에 단단한 가시덩굴이 있는데, 불이라도 있으면 모를까 칼로는 못 베요.'],
    ];
  },

  mirna(g) {
    const out = [];
    if (g.flag('got_gear') && !g.flag('asked_mirna')) {
      out.push(
        ['say', 'mirna', 'normal', '자네가 세리아가 데려온 여행자로군. 루미아 마을 촌장이자 치유사인 미르나라네.'],
        ['say', 'mirna', 'worry', '숲으로 가는 길은 마을 북쪽 출구뿐이야. 그런데 숲 깊은 곳에서 시간이 일그러진 듯한 균열이 보인다는 소문이 있어.'],
        ['say', 'mirna', 'normal', '다치면 광장의 별의 석단을 찾게. 그리고 위험하면 언제든 돌아오게나.'],
        ['flag', 'asked_mirna'],
        ['fn', (gg) => gg.runAppend(checkAsked(gg))],
      );
      return out;
    }
    const fq = g.qs('sq01_flower');
    if (!fq && g.flag('got_gear')) {
      return [
        ['say', 'mirna', 'worry', '부탁이 하나 있네. 바람의 숲에 피는 은빛 꽃으로 해열제를 만들어야 하는데, 요즘 숲이 위험해서 아무도 못 가고 있어.'],
        ['choice', ['도와주겠다고 한다', '나중에 하겠다고 한다'],
          [['say', 'mirna', 'smile', '고맙네! 은빛 꽃은 숲 곳곳에 세 송이쯤 피어 있을 걸세.'], ['quest', 'sq01_flower', 'ACTIVE'], ['toast', '새 퀘스트: 은빛 꽃 세 송이']],
          [['say', 'mirna', 'normal', '그래, 마음이 내키면 다시 오게.']]],
      ];
    }
    if (fq === 'ACTIVE') {
      if (g.count('key_silver_flower') >= 3) {
        return [
          ['say', 'mirna', 'smile', '오오, 은빛 꽃 세 송이! 이걸로 마을 아이들의 열을 내릴 수 있겠어.'],
          ['fn', (gg) => { gg.removeAll('key_silver_flower'); }],
          ['gold', 30], ['give', 'mana_water', 1],
          ['quest', 'sq01_flower', 'COMPLETE'], ['toast', '퀘스트 완료: 은빛 꽃 세 송이'],
        ];
      }
      return [['say', 'mirna', 'normal', `은빛 꽃은 바람의 숲에 피어 있다네. 지금 ${g.count('key_silver_flower')}송이를 모았구먼.`]];
    }
    if (g.qs('q01_child') === 'ACTIVE') return [['say', 'mirna', 'worry', '리노가 아직 돌아오지 않았다지? 부디 무사해야 할 텐데…']];
    if (g.flag('chapter1_clear')) return [['say', 'mirna', 'smile', '숲의 바람이 다시 부드러워졌어. 자네 덕분일세.']];
    return [['say', 'mirna', 'normal', '몸조심하게, 젊은이.']];
  },

  bram(g) {
    if (!g.flag('got_gear')) return [['say', 'bram', 'normal', '여행자인가? 맨손으로 숲에 들어가겠다는 건 아니겠지. 먼저 기록관의 세리아를 만나 보게.']];
    if (!g.flag('asked_bram')) {
      return [
        ['say', 'bram', 'normal', '루미아 경비병 브람이다. 숲으로 가는 길? 이 길을 따라 북쪽으로 가면 바람의 숲이지.'],
        ['say', 'bram', 'worry', '요즘은 뿔토끼가 돌진해 오고, 가시 딱정벌레는 정면이 단단해서 칼이 잘 안 들어. 뒤로 돌아가서 치는 게 요령이야.'],
        ['flag', 'asked_bram'],
        ['fn', (gg) => gg.runAppend(checkAsked(gg))],
      ];
    }
    if (g.qs('q01_child') === 'ACTIVE') return [['say', 'bram', 'worry', '하나 씨네 리노가 숲으로 들어갔다고 들었네. 내가 자리를 비울 수 없으니… 부탁하네!']];
    return [['say', 'bram', 'normal', '숲에서 무리하지 말게. 위험하면 돌아오는 것도 용기야.']];
  },

  hana(g) {
    const qc = g.qs('q01_child');
    if (qc === 'READY_TO_TURN_IN') {
      return [
        ['say', 'hana', 'tear', '리노가… 리노가 돌아왔어요! 정말, 정말 고마워요!'],
        ['say', 'lino', 'smile', '형 덕분이야! 이제 혼자서 숲에 안 갈게.'],
        ['say', 'hana', 'smile', '변변치 않지만 받아 주세요.'],
        ['give', 'herb', 1], ['gold', 50],
        ['quest', 'q01_child', 'COMPLETE'], ['toast', '퀘스트 완료: 숲으로 사라진 아이'],
        ['say', 'hana', 'normal', '세리아가 당신을 찾고 있었어요. 기록관에 가 보세요.'],
      ];
    }
    if (qc === 'ACTIVE') return [['say', 'hana', 'worry', '리노가 숲에 들어갔어요… 은빛 새를 쫓아간다고 했는데. 제발 찾아 주세요!']];
    if (qc === 'COMPLETE') return [['say', 'hana', 'smile', '리노가 당신 이야기만 해요. 언젠가 모험가가 되겠대요.']];
    return [['say', 'hana', 'worry', '우리 리노를 못 보셨나요? 아침부터 보이지 않아서…']];
  },

  lino_home(g) {
    return [['say', 'lino', 'smile', '형! 다음에 숲에 가면 은빛 새를 보여 줄게. 진짜 있었다니까!']];
  },

  lino_forest(g) {
    if (g.aliveGroup('lino_guard') > 0) return [['say', 'lino', 'worry', '무, 무서워요! 저 녀석들 좀 쫓아 주세요!']];
    return [
      ['say', 'lino', 'tear', '흑… 은빛 새를 따라왔는데 길을 잃어버렸어요.'],
      ['say', 'lino', 'smile', '형이 구해 줬어! 엄마한테 혼나겠지만… 바로 집에 갈게요!'],
      ['flag', 'lino_saved'],
      ['quest', 'q01_child', 'READY_TO_TURN_IN'],
      ['fn', (gg) => gg.removeNpc('lino_forest')],
      ['toast', '리노가 마을로 돌아갔다'],
    ];
  },

  dora() {
    return [
      ['say', 'dora', 'smile', '어서 오세요, 도라의 잡화점이에요! 약초부터 귀환석까지 다 있답니다.'],
      ['shop', 'general'],
    ];
  },

  garon(g) {
    if (g.qs('sq02_hammer') === 'ACTIVE' && g.has('key_hammer')) {
      return [
        ['say', 'garon', 'surprise', '이건… 할아버지의 망치! 정말 찾아 줬구먼!'],
        ['fn', (gg) => gg.removeAll('key_hammer')],
        ['say', 'garon', 'smile', '이 망치로 처음 두드리는 방패는 자네 몫이야. 받아 두게!'],
        ['give', 'shield_bronze_01', 1],
        ['quest', 'sq02_hammer', 'COMPLETE'], ['toast', '퀘스트 완료: 대장장이의 망치'],
      ];
    }
    if (!g.qs('sq02_hammer') && g.flag('got_gear')) {
      return [
        ['say', 'garon', 'normal', '대장장이 가론이다. 쓸 만한 장비가 필요하면 말해.'],
        ['say', 'garon', 'worry', '그런데 말이야… 할아버지가 쓰시던 망치를 오래된 샘 근처에서 잃어버렸다는 이야기가 있어. 혹시 그쪽에 가면 찾아봐 주겠나?'],
        ['quest', 'sq02_hammer', 'ACTIVE'], ['toast', '새 퀘스트: 대장장이의 망치'],
        ['shop', 'smith'],
      ];
    }
    return [['say', 'garon', 'normal', '좋은 쇠는 거짓말을 안 하지. 뭘 보겠나?'], ['shop', 'smith']];
  },
};
