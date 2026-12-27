// 진짜 크롬에 확장을 올리고, 제타 주소에 가짜 채팅 페이지를 띄워 확인한다.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('..', import.meta.url));
const roomUrl = (n) => `https://zeta-ai.io/ko/rooms/00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
let browser, page, chat, box, roomNumber = 0;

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
  box = chat.locator('textarea');
  await box.click();
  await page.waitForTimeout(200); // 확장이 방을 불러올 시간
}

// 글을 쓰고 보낸 뒤, 확장이 보내졌는지 확인할 때까지(CHECK_AFTER) 기다린다.
async function say(text, key = 'Enter') {
  await box.fill(text);
  await box.press(key);
  await page.waitForTimeout(1100);
}
const finish = () => chat.evaluate(() => window.finish());
const lastBubble = () => chat.locator('.bg-bubble-user').last();
const note = () => lastBubble().locator('em');
const fontSize = () => note().evaluate((el) => getComputedStyle(el).fontSize);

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
  assert.equal(await note().getAttribute('data-echo'), '↩ 1턴 전 당신의 말 “비 오는 날은 싫어.”');
  assert.equal(await fontSize(), '0px');
  await note().click();
  assert.notEqual(await fontSize(), '0px');
});

test('새로고침해도 기억한다', async () => {
  await say('비 오는 날은 싫어.');
  await openRoom(roomNumber);
  await say('나 왔어.', 'Alt+Enter');
  assert.equal(await note().count(), 1);
});

test('새로고침 없이 방을 옮겨도 다른 방의 말은 섞지 않는다', async () => {
  await say('비 오는 날은 싫어.');
  await finish();
  await page.evaluate((url) => history.pushState({}, '', url), roomUrl((roomNumber += 1)));
  await page.waitForTimeout(200);
  await say('여긴 다른 방.', 'Alt+Enter');
  assert.equal(await note().count(), 0);
});

test('같은 방을 두 탭에서 열어도 기억을 덮어쓰지 않는다', async () => {
  const other = await browser.newPage();
  await other.goto(roomUrl(roomNumber));
  await other.waitForTimeout(300);
  await say('비 오는 날은 싫어.');
  const otherBox = other.frames().find((frame) => frame.url().includes('pingpong')).locator('textarea');
  await otherBox.fill('응.');
  await otherBox.press('Enter');
  await other.waitForTimeout(1100);
  await other.close();
  await finish();
  await say('나 왔어.', 'Alt+Enter');
  assert.equal(await note().count(), 1);
});

test('못 보낸 말은 기억하지 않고, 붙인 문장만 떼어 낸다', async () => {
  await say('비 오는 날은 싫어.');
  await finish();
  await chat.evaluate(() => (window.refuse = true));
  await say('사실 나 비밀이 있어.');
  await box.press('Enter');
  await box.pressSequentially(' 정말'); // 못 보낸 글을 고쳐도 보낸 것으로 보지 않는다.
  await page.waitForTimeout(1100);
  await box.fill('나 왔어.');
  await box.press('Alt+Enter');
  await box.press('Control+Home');
  await box.pressSequentially('안녕! '); // 되돌리기 전에 고친 글도 살아 있어야 한다.
  await page.waitForTimeout(1100);
  assert.equal(await box.inputValue(), '안녕! 나 왔어.');

  await chat.evaluate(() => (window.refuse = false));
  await say('다시 왔어.', 'Alt+Enter');
  assert.match(await note().textContent(), /비 오는 날은 싫어/); // 실패한 회수는 기억을 쓰지 않는다.
  await finish();
  await say('또 왔어.', 'Alt+Enter');
  assert.equal(await note().count(), 0);
});

test('줄바꿈과 한글 조합 중의 Enter는 보내기로 보지 않는다', async () => {
  await say('비 오는 날은 싫어.');
  await finish();
  await box.fill('나 왔어');
  await box.press('Alt+Shift+Enter');
  const keyboard = await browser.newCDPSession(chat).catch(() => browser.newCDPSession(page));
  await keyboard.send('Input.imeSetComposition', { text: '요', selectionStart: 1, selectionEnd: 1 });
  await box.press('Alt+Enter');
  await page.waitForTimeout(200);
  assert.doesNotMatch(await box.inputValue(), /OOC/);
  assert.equal(await note().count(), 0);
});

test('버튼으로 보내도 기억한다', async () => {
  await box.fill('비 오는 날은 싫어.');
  await chat.locator('button').click();
  await page.waitForTimeout(1100);
  await finish();
  await say('나 왔어.', 'Alt+Enter');
  assert.equal(await note().count(), 1);
});

test('*의 짝이 안 맞는 글에는 붙이지 않는다', async () => {
  await say('비 오는 날은 싫어.');
  await finish();
  await say('안녕 *웃는다', 'Alt+Enter');
  assert.doesNotMatch(await lastBubble().textContent(), /OOC/);
});

test('답변을 쓰는 중에는 보낸 것으로 세지 않는다', async () => {
  await say('첫 마디야.');
  await say('비 오는 날은 싫어.'); // 아직 보낼 수 없다.
  await finish();
  await say('나 왔어.', 'Alt+Enter');
  assert.equal(await note().count(), 0);
});

test('화면이 느릴 때 연속으로 눌러도 한 번만 붙인다', async () => {
  await say('비 오는 날은 싫어. ');
  await finish();
  await say('홍차가 좋아.');
  await finish();
  await box.fill('나 왔어.');
  await box.evaluate((el) => {
    const enter = () => el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', altKey: true, bubbles: true, cancelable: true }));
    enter();
    enter(); // 대신 누른 클릭이 일어나기 전에 한 번 더
  });
  await page.waitForTimeout(1100);
  assert.equal((await lastBubble().textContent()).match(/OOC/g).length, 1);
});
