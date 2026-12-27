// 채팅창은 다른 주소의 iframe이라 자기가 어느 방인지 모른다. 탭 주소에서 방 번호를 읽어 알려준다.
chrome.runtime.onMessage.addListener((_message, sender, reply) => {
  reply(sender.tab?.url?.match(/^https:\/\/zeta-ai\.io\/.*\/?rooms\/([0-9a-f-]{36})/)?.[1] ?? null);
});
