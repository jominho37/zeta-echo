// 규칙(rules.js)과 화면(zeta.js)을 잇고, 방마다 상태를 저장한다.
(() => {
  let key = null;
  let room = null; // 불러오기 전에는 null. 그동안 보낸 메시지는 건드리지 않는다.

  async function load() {
    room = null;
    const id = await chrome.runtime.sendMessage('room');
    if (!id) return;
    key = `room:${id}`;
    room = (await chrome.storage.local.get(key))[key] ?? Rules.newRoom();
  }

  Zeta.onSend((text, force) => {
    if (!room) return { commit() {} };
    const seed = force ? room.seeds[0] : Rules.pickRecall(room);
    const next = Rules.afterSend(room, text, seed);
    return {
      note: seed && Rules.writeNote(seed, next.turn),
      commit() {
        room = next;
        chrome.storage.local.set({ [key]: room });
      },
    };
  });

  Zeta.watchNotes((text) => {
    const note = Rules.readNote(text);
    return note && `↩ ${note.ago}턴 전 당신의 말 “${note.text}”`;
  });

  Zeta.onFocus(load); // 방을 옮기면 입력창을 다시 누르게 되므로 이때 방을 확인한다.
  load();
})();
