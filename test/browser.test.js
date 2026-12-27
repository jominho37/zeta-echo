// 진짜 크롬에 확장을 올리고, 제타 주소에 가짜 채팅 페이지를 띄워 확인한다.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('..', import.meta.url));
const roomUrl = (n) => `https://zeta-ai.io/ko/rooms/00000000-0000-0000-0000-00000000000${n}`;
let browser, page, chat, roomNumber = 0;

before(async () => {
  browser = await chromium.launchPersistentContext('', {
    executablePath: process.env.CHROME_PATH,
    channel: process.env.CHROME_PATH ? undefined : 'chromium',
    args: [`--disable-extensions-except=${root}`, `--load-extension=${root}`],
  });
  const html = (body) => (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body });
  await browser.route('https://zeta-ai.io/**', html('<iframe src="https://frame.pingpong.ai/v1/index.html"></iframe>'));
  await browser.route('https://frame.pingpong.ai/**', html(await readFile(`${root}/test/chat.html`)));
  page = await browser.newPage();
});

after(() => browser?.close());
beforeEach(() => openRoom((roomNumber += 1)));

async function openRoom(n) {
  await page.goto(roomUrl(n));
  chat = page.frames().find((frame) => frame.url().includes('pingpong'));
  await chat.locator('textarea').click();
  await page.waitForTimeout(200); // 확장이 방을 불러올 시간
}

async function say(text, key = 'Enter') {
  await chat.locator('textarea').fill(text);
  await chat.locator('textarea').press(key);
  await page.waitForTimeout(300); // 화면이 바뀔 시간
}
const finish = () => chat.evaluate(() => window.finish());
const lastBubble = () => chat.locator('.bg-bubble-user').last();
const label = () => lastBubble().locator('em').getAttribute('data-echo');

test('평소 메시지는 건드리지 않는다', async () => {
  await say('비 오는 날은 싫어.');
  assert.equal(await lastBubble().innerText(), '비 오는 날은 싫어.');
});

test('회수하면 답변 전에는 숨기고, 끝나면 표시를 보이고, 누르면 문장을 펼친다', async () => {
  await say('비 오는 날은 싫어.');
  await finish();
  await say('나 왔어.', 'Alt+Enter');
  assert.match(await lastBubble().textContent(), /OOC: 그때 그 말 · 1턴 전 “비 오는 날은 싫어.”/);
  assert.equal((await lastBubble().innerText()).trim(), '나 왔어.');
  await finish();
  assert.equal(await label(), '↩ 1턴 전 당신의 말 “비 오는 날은 싫어.”');
  const note = lastBubble().locator('em');
  assert.equal(await note.evaluate((el) => getComputedStyle(el).fontSize), '0px');
  await note.click();
  assert.notEqual(await note.evaluate((el) => getComputedStyle(el).fontSize), '0px');
});

test('새로고침해도 기억하고, 다른 방의 말은 섞지 않는다', async () => {
  const first = roomNumber;
  await say('비 오는 날은 싫어.');
  await openRoom((roomNumber += 1));
  await say('여긴 다른 방.', 'Alt+Enter');
  assert.equal(await lastBubble().locator('em').count(), 0);
  await openRoom(first);
  await say('나 왔어.', 'Alt+Enter');
  assert.equal(await lastBubble().locator('em').count(), 1);
});

test('전송에 실패하면 유저가 쓴 글로 되돌린다', async () => {
  await say('비 오는 날은 싫어.');
  await finish();
  await chat.evaluate(() => (window.refuse = true));
  await say('나 왔어.', 'Alt+Enter');
  await page.waitForTimeout(2300);
  assert.equal(await chat.locator('textarea').inputValue(), '나 왔어.');
});

test('답변을 쓰는 중에는 보낸 것으로 세지 않는다', async () => {
  await say('첫 마디야.');
  await say('비 오는 날은 싫어.'); // 아직 보낼 수 없다.
  await finish();
  await say('나 왔어.', 'Alt+Enter');
  assert.equal(await lastBubble().locator('em').count(), 0);
});
