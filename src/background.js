// 채팅창은 다른 주소의 iframe이라 자기가 어느 방인지 모른다. 탭 주소에서 방 번호를 읽어 알려준다.
const ROOM = /^https:\/\/zeta-ai\.io\/(?:[^?#]*\/)?rooms\/([0-9a-f-]{36})/;

chrome.runtime.onMessage.addListener((_message, sender, reply) => {
  reply(sender.tab?.url?.match(ROOM)?.[1] ?? null);
});

chrome.tabs.onUpdated.addListener((tabId, { url }) => {
  if (url) chrome.tabs.sendMessage(tabId, 'moved').catch(() => {}); // 채팅창이 없는 탭이면 받을 곳이 없다.
});
