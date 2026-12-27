import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../src/rules.js';

const { newRoom, findSeed, pickRecall, afterSend, writeNote, readNote } = globalThis.Rules;
const send = (room, ...messages) => messages.reduce((now, message) => afterSend(now, message, null), room);
const small = (count) => Array(count).fill('응, 그래.');

test('돌려줄 만한 말을 고른다', () => {
  const lines = [
    '비 오는 날은 싫어.', '너무 무서워.', '천둥이 무섭습니다.', '다음에 바다 보러 가자.', '꼭 데리러 갈게.',
    '우산을 잃어버렸어.', '홍차가 좋아.', '너를 좋아해.', '네가 제일 좋아.', '그대를 연모하오.', '약속에 늦지 않을게.', '사실은... 네가 부러웠어.',
  ];
  for (const line of lines) assert.equal(findSeed(`밥 먹었어. ${line}`)?.text, line);
});

test('지문, 질문, 상대 이야기, 부정, 평범한 말은 고르지 않는다', () => {
  const lines = [
    '*약속 장소로 걸어간다.*', '(약속 장소로 걸어간다)', '비 오는 날 싫어해?', '너 그거 싫어하잖아.', '싫어하지 마.',
    '하나도 안 무서워.', '나는 비를 좋아하지 않아.', '아프리카 가봤어.', '아파트 앞이야.', '이제 할게 없네.', '처음부터 말해봐.', '밥 먹었어.',
    '싫어', `싫어 ${'아'.repeat(60)}`,
  ];
  for (const line of lines) assert.equal(findSeed(line), null, line);
});

test('같은 메시지에서는 위에 있는 종류를 먼저 쓴다', () => {
  assert.equal(findSeed('비 오는 날은 싫어. 다음에 바다 보러 가자.').text, '다음에 바다 보러 가자.');
});

test('10턴이 지나고 운이 맞아야 돌려준다', () => {
  const room = send(newRoom(), '비 오는 날은 싫어.', ...small(9));
  assert.equal(pickRecall(room, 0), null);
  assert.equal(pickRecall(send(room, '응.'), 0.9), null);
  assert.equal(pickRecall(send(room, '응.'), 0).text, '비 오는 날은 싫어.');
});

test('돌려준 말은 다시 쓰지 않고, 다음 말까지 10턴을 쉰다', () => {
  let room = send(newRoom(), '비 오는 날은 싫어.', '다음에 바다 보러 가자.', ...small(12));
  room = afterSend(room, '응.', pickRecall(room, 0));
  assert.equal(pickRecall(send(room, ...small(9)), 0), null);
  assert.equal(pickRecall(send(room, ...small(10)), 0).text, '다음에 바다 보러 가자.');
});

test('같은 말을 되풀이해도 하나만 기억한다', () => {
  assert.equal(send(newRoom(), '사랑해, 서윤아.', '응.', '사랑해, 서윤아.').seeds.length, 1);
});

test('기억은 최근 30개까지만 둔다', () => {
  const lines = Array.from({ length: 40 }, (_, i) => `${i}번 버스는 싫어.`);
  const { seeds } = send(newRoom(), ...lines);
  assert.deepEqual([seeds.length, seeds.at(-1).text], [30, '39번 버스는 싫어.']);
});

test('붙인 문장에서 원래 말을 다시 읽을 수 있다', () => {
  const [seed] = send(newRoom(), '나는 “비”가 정말 싫어 :)').seeds;
  const note = writeNote(seed, 13);
  assert.deepEqual(readNote(note), { ago: '12', text: '나는 비가 정말 싫어 :)' });
  assert.ok(note.includes(seed.react));
  assert.equal(readNote('평범한 말'), null);
});
