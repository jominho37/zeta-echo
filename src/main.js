// 규칙(rules.js)과 화면(zeta.js)을 잇고, 방마다 상태를 저장한다.
(() => {
  let chat = {}; // 지금 방의 { key, room }. 불러오기 전에는 비어 있고, 그동안 보낸 메시지는 건드리지 않는다.

  async function load() {
    const loading = (chat = {}); // 불러오는 사이에 방을 또 옮기면 chat은 새것이 되고, 이것은 버려진다.
    const id = await chrome.runtime.sendMessage('room');
    if (!id) return;
    const key = `room:${id}`;
    const saved = await chrome.storage.local.get(key);
    Object.assign(loading, { key, room: saved[key] ?? Rules.newRoom() });
  }

  Zeta.onSend((text, force) => {
    const sentIn = chat;
    if (!sentIn.room) return { commit() {} };
    const openStar = text.split('*').length % 2 === 0; // 짝이 안 맞는 *가 있으면 붙인 문장이 화면에 드러난다.
    const seed = openStar ? null : force ? sentIn.room.seeds[0] : Rules.pickRecall(sentIn.room);
    const next = Rules.afterSend(sentIn.room, text, seed);
    return {
      note: seed && Rules.writeNote(seed, next.turn),
      commit() {
        chrome.storage.local.set({ [sentIn.key]: next });
      },
    };
  });

  Zeta.watchNotes((text) => {
    const note = Rules.readNote(text);
    return note && `↩ ${note.ago}턴 전 당신의 말 “${note.text}”`;
  });

  // 저장된 것이 기준이다. 같은 방을 연 다른 탭이 저장해도 따라간다.
  chrome.storage.onChanged.addListener((changes) => {
    if (changes[chat.key]) chat.room = changes[chat.key].newValue;
  });
  chrome.runtime.onMessage.addListener(() => void load()); // 방을 옮겼다는 알림(background.js)
  load();
})();
