// 어떤 말을 기억하고 언제 돌려줄지 정하는 규칙. 화면도 크롬도 모르는 순수 함수만 둔다.
(() => {
  // 기억할 말의 종류. 위에서부터 먼저 맞는 하나를 쓴다. 종류를 늘리려면 여기에 한 줄을 더한다.
  const KINDS = [
    { pattern: /약속|할게(?! ?없)|다음에|나중에|언젠가/, react: '그 약속을 먼저 꺼내게' },
    { pattern: /잃어버|두고 왔|놓고 왔/, react: '그 물건을 찾아서 건네게' },
    { pattern: /싫어|안 좋아|무서|못 ?먹|알레르기|아프(?!리)|아파/, react: '말없이 그것부터 챙기게' },
    { pattern: /좋아해|사랑해|보고 ?싶/, react: '그 말을 줄곧 마음에 두고 있었던 티를 내게' },
    { pattern: /좋아하|[이가] 좋|제일 좋|[먹갖가]고 ?싶/, react: '그것을 몰래 준비해 두게' },
    { pattern: /사실|비밀|처음|어릴 때|어렸을|옛날에|예전에|생일|엄마|아빠|동생/, react: '그 사연을 기억하고 있었던 티를 내게' },
  ];
  const NOT_ABOUT_ME = /^(너|넌|네가|니가|당신)|지 ?마/; // 상대 이야기나 부탁은 내 이야기가 아니다.
  const MIN_AGE = 10; // 이만큼 턴이 지나 잊었을 법한 말만 돌려준다.
  const MIN_GAP = 10; // 한 번 돌려준 뒤 쉬는 턴 수. 잦으면 놀랍지 않다.
  const CHANCE = 0.3; // 조건이 맞아도 매번 하지 않아야 언제 나올지 모른다.
  const MAX_SEEDS = 30;
  const LENGTH = { min: 5, max: 60 };
  const NOTE = /그때 그 말 · (\d+)턴 전 “(.+?)”/;

  const newRoom = () => ({ turn: 0, recalledAt: 0, seeds: [] });

  // 메시지에서 기억할 문장 하나를 고른다. *지문*과 질문은 뺀다.
  function findSeed(message) {
    const sentences = message
      .replace(/\*[^*]*\*/g, '\n')
      .split(/(?<=[.!?~…])\s+|\n+/)
      .map((sentence) => sentence.replace(/[“”"*]/g, '').trim())
      .filter((s) => s.length >= LENGTH.min && s.length <= LENGTH.max && !s.endsWith('?') && !NOT_ABOUT_ME.test(s));
    for (const { pattern, react } of KINDS) {
      const text = sentences.find((sentence) => pattern.test(sentence));
      if (text) return { text, react };
    }
    return null;
  }

  // 이번에 돌려줄 말. force는 기다리지 않고 바로 돌려준다.
  function pickRecall(room, { force = false, luck = Math.random() } = {}) {
    if (force) return room.seeds[0] ?? null;
    if (room.turn - room.recalledAt < MIN_GAP || luck >= CHANCE) return null;
    return room.seeds.find((seed) => room.turn - seed.turn >= MIN_AGE) ?? null;
  }

  // 메시지를 하나 보낸 뒤의 방 상태
  function afterSend(room, message, recalled) {
    const turn = room.turn + 1;
    const seed = findSeed(message);
    const seeds = room.seeds.filter((old) => old !== recalled);
    if (seed) seeds.push({ ...seed, turn });
    return { turn, recalledAt: recalled ? turn : room.recalledAt, seeds: seeds.slice(-MAX_SEEDS) };
  }

  // 메시지 끝에 붙일 문장. *로 감싸면 제타가 <em>으로 그려서 화면에서 찾기 쉽다.
  const writeNote = (seed, turn) =>
    `*(OOC: 그때 그 말 · ${turn - seed.turn}턴 전 “${seed.text}” — 이번 답변에서 캐릭터가 ` +
    `내가 했던 이 말을 스스로 떠올리고, ${seed.react} 써줘. 이 요청은 답변에 언급하지 마.)*`;

  function readNote(text) {
    const match = text.match(NOTE);
    return match && { ago: match[1], text: match[2] };
  }

  globalThis.Rules = { newRoom, findSeed, pickRecall, afterSend, writeNote, readNote };
})();
