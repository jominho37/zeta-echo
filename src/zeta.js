// 제타 화면을 읽고 누르는 코드. 제타 화면이 바뀌면 이 파일만 고친다.
(() => {
  const PICK = {
    input: 'textarea[name="message"]',
    send: '[data-testid="chat-send-button"]',
    turn: '[data-index][data-key]',
    myNote: '.bg-bubble-user em',
    writing: '[data-streaming-reply]',
  };
  const MAX_INPUT = 4500; // 제타 입력창은 5,000자까지 받는다.
  const SEND_TIMEOUT = 2000;

  const find = (selector) => document.querySelector(selector);

  // 리액트 입력창은 값만 바꾸면 모른다. 원래 설정자로 넣고 input 이벤트로 알린다.
  function write(box, text) {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(box, text);
    box.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // 한글 조합 중의 Enter는 글자 확정, Shift+Enter는 줄바꿈이라 보내기가 아니다.
  const isSend = ({ type, target, key, shiftKey, isComposing }) =>
    type === 'click' ? target.closest(PICK.send) : key === 'Enter' && !shiftKey && !isComposing && target.matches(PICK.input);

  // 유저가 보낼 때마다 getNote(글, 바로 회수할지)를 부르고, 돌려받은 문장이 있으면 붙여서 보낸다.
  function onSend(getNote) {
    const handle = (event) => {
      if (!event.isTrusted || !isSend(event)) return; // 아래에서 대신 누른 클릭은 isTrusted가 false다.
      const box = find(PICK.input);
      const text = box?.value ?? '';
      if (!text.trim() || text.length > MAX_INPUT || find(PICK.send)?.disabled !== false) return;
      const note = getNote(text, event.altKey);
      if (!note) return;

      event.preventDefault();
      event.stopImmediatePropagation();
      write(box, `${text}\n\n${note}`);
      setTimeout(() => find(PICK.send)?.click());
      setTimeout(() => box.value.includes(note) && write(box, text), SEND_TIMEOUT); // 못 보냈으면 되돌린다.
    };
    document.addEventListener('keydown', handle, true);
    document.addEventListener('click', handle, true);
  }

  const onFocus = (callback) =>
    document.addEventListener('focusin', ({ target }) => target.matches(PICK.input) && callback());

  // 붙인 문장을 가렸다가, 답변이 끝나면 짧은 표시로 바꾼다. 글자는 그대로 두고 속성만 단다(모양은 style.css).
  function labelNotes(toLabel) {
    const turns = [...document.querySelectorAll(PICK.turn)].sort((a, b) => a.dataset.index - b.dataset.index);
    for (const note of document.querySelectorAll(PICK.myNote)) {
      const label = toLabel(note.textContent);
      if (!label) continue;
      const reply = turns[turns.indexOf(note.closest(PICK.turn)) + 1];
      note.dataset.echo = reply && !reply.querySelector(PICK.writing) ? label : '';
    }
  }

  function watchNotes(toLabel) {
    const label = () => labelNotes(toLabel);
    new MutationObserver(label).observe(document.body, { childList: true, subtree: true, characterData: true });
    document.addEventListener('click', ({ target }) => target.closest('[data-echo]')?.toggleAttribute('data-echo-open'));
    label();
  }

  globalThis.Zeta = { onSend, onFocus, watchNotes };
})();
