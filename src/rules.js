// 어떤 말을 기억하고 언제 돌려줄지 정하는 규칙. 화면도 크롬도 모르는 순수 함수만 둔다.
(() => {
  // 기억할 말의 종류. 위에서부터 먼저 맞는 하나를 쓴다. 종류를 늘리려면 여기에 한 줄을 더한다.
  const KINDS = [
    { pattern: /약속|[할줄갈올]게(?! ?없)|다음에|나중에|언젠가|훗날/, react: '그 약속을 먼저 꺼내게' },
    { pattern: /잃어버|두고 왔|놓고 왔/, react: '그 물건을 찾아서 건네게' },
    { pattern: /싫|안 좋아|무서|무섭|두려|두렵|못 ?먹|알레르기|아프(?!리)|아파(?!트)|아픕/, react: '말없이 그것부터 챙기게' },
    { pattern: /네가.*좋아|좋아[해했합]|사랑[해했합]|연모|보고 ?싶/, react: '그 말을 줄곧 마음에 두고 있었던 티를 내게' },
    { pattern: /좋아하|[이가] 좋아|제일 좋|[먹갖가]고 ?싶/, react: '그것을 몰래 준비해 두게' },
    { pattern: /사실|처음|어릴 때|어렸을|옛날에|예전에|생일|엄마|아빠|동생/, react: '그 사연을 기억하고 있었던 티를 내게' },
  ];
  // 상대 이야기, 부탁, 부정, 인사말은 낱말이 맞아도 돌려줄 말이 아니다.
  const SKIP = /^(너는?|넌|당신[은이]) |^\(|[?냐]$|잖아|하지 ?마|안 (무서|싫|아[파프])|건 아니|지[는도]? ?않(?!을)|처음(부터| 뵙)|사실대로|축하/;
  const WAIT = 10; // 말한 뒤 이만큼 턴이 지나야 돌려주고, 한 번 돌려준 뒤에도 이만큼 쉰다.
  const CHANCE = 0.3; // 조건이 맞아도 매번 하지 않아야 언제 나올지 모른다.
  const MAX_SEEDS = 30;

  const newRoom = () => ({ turn: 0, recalledAt: 0, seeds: [] });

  const isWorthKeeping = (sentence) => sentence.length >= 5 && sentence.length <= 60 && !SKIP.test(sentence);

  // 메시지에서 기억할 문장 하나를 고른다. *지문*은 빼고, 말줄임표에서는 문장을 끊지 않는다.
  function findSeed(message) {
    const sentences = message
      .replace(/\*[^*]*\*/g, '\n')
      .split(/(?<=[^.][.!?~])\s+|\n+/)
      .map((sentence) => sentence.replace(/[“”"*]/g, '').trim())
      .filter(isWorthKeeping);
    for (const { pattern, react } of KINDS) {
      const text = sentences.find((sentence) => pattern.test(sentence));
      if (text) return { text, react };
    }
    return null;
  }

  // 이번에 돌려줄 말. luck은 테스트에서만 정해서 넣는다.
  function pickRecall(room, luck = Math.random()) {
    if (luck >= CHANCE || room.turn - room.recalledAt < WAIT) return null;
    return room.seeds.find((seed) => room.turn - seed.turn >= WAIT) ?? null;
  }

  // 메시지를 하나 보낸 뒤의 방 상태
  function afterSend(room, message, recalled) {
    const turn = room.turn + 1;
    const seed = findSeed(message);
    const seeds = room.seeds.filter((old) => old !== recalled && old.text !== seed?.text); // 같은 말은 하나만 둔다.
    if (seed) seeds.push({ ...seed, turn });
    return { turn, recalledAt: recalled ? turn : room.recalledAt, seeds: seeds.slice(-MAX_SEEDS) };
  }

  // 메시지 끝에 붙일 문장. *로 감싸면 제타가 <em>으로 그려서 화면에서 찾기 쉽다.
  const writeNote = (seed, turn) =>
    `*(OOC: 그때 그 말 · ${turn - seed.turn}턴 전 “${seed.text}” — 이번 답변에서 캐릭터가 ` +
    `내가 했던 이 말을 스스로 떠올리고, ${seed.react} 써줘. 이 요청은 답변에 언급하지 마.)*`;

  // writeNote의 앞부분을 다시 읽는다. 둘은 함께 고쳐야 한다.
  function readNote(text) {
    const match = text.match(/그때 그 말 · (\d+)턴 전 “(.+?)”/);
    return match && { ago: match[1], text: match[2] };
  }

  globalThis.Rules = { newRoom, findSeed, pickRecall, afterSend, writeNote, readNote };
})();
