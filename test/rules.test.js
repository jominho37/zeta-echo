import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../src/rules.js';

const { newRoom, findSeed, pickRecall, afterSend, writeNote, readNote } = globalThis.Rules;
const send = (room, ...messages) => messages.reduce((now, message) => afterSend(now, message, null), room);
const small = (count) => Array(count).fill('응, 그래.');

test('취향, 약속, 고백처럼 돌려줄 만한 말을 고른다', () => {
  for (const text of ['비 오는 날은 싫어.', '다음에 바다 보러 가자.', '나 사실은 네가 부러웠어.', '우산을 잃어버렸어.', '홍차가 좋아.']) {
    assert.equal(findSeed(`밥 먹었어. ${text}`)?.text, text);
  }
});

test('지문, 질문, 평범한 말, 너무 짧거나 긴 말은 고르지 않는다', () => {
  const others = ['너 그거 싫어하잖아.', '싫어하지 마.', '아프리카 가봤어.', '이제 할게 없네.'];
  for (const text of [...others, '*약속 장소로 걸어간다.*', '비 오는 날 싫어해?', '밥 먹었어.', '싫어', `싫어 ${'아'.repeat(60)}`]) {
    assert.equal(findSeed(text), null, text);
  }
});

test('10턴이 지나기 전에는 돌려주지 않는다', () => {
  const room = send(newRoom(), '비 오는 날은 싫어.', ...small(9));
  assert.equal(pickRecall(room, { luck: 0 }), null);
  assert.equal(pickRecall(send(room, '응.'), { luck: 0 }).text, '비 오는 날은 싫어.');
});

test('운이 맞지 않으면 돌려주지 않는다', () => {
  assert.equal(pickRecall(send(newRoom(), '비 오는 날은 싫어.', ...small(20)), { luck: 0.9 }), null);
});

test('돌려준 말은 다시 쓰지 않고, 다음 말까지 10턴을 쉰다', () => {
  let room = send(newRoom(), '비 오는 날은 싫어.', '다음에 바다 보러 가자.', ...small(12));
  room = afterSend(room, '응.', pickRecall(room, { luck: 0 }));
  assert.equal(pickRecall(send(room, ...small(9)), { luck: 0 }), null);
  assert.equal(pickRecall(send(room, ...small(10)), { luck: 0 }).text, '다음에 바다 보러 가자.');
});

test('바로 회수하면 기다리지 않는다', () => {
  assert.equal(pickRecall(send(newRoom(), '비 오는 날은 싫어.'), { force: true }).text, '비 오는 날은 싫어.');
  assert.equal(pickRecall(newRoom(), { force: true }), null);
});

test('기억은 최근 30개까지만 둔다', () => {
  assert.equal(send(newRoom(), ...Array(40).fill('비 오는 날은 싫어.')).seeds.length, 30);
});

test('붙인 문장에서 원래 말을 다시 읽을 수 있다', () => {
  const [seed] = send(newRoom(), '나는 “비”가 정말 싫어.').seeds;
  assert.deepEqual(readNote(writeNote(seed, 13)), { ago: '12', text: seed.text });
  assert.equal(readNote('평범한 말'), null);
});
