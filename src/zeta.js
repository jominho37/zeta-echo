// 제타 화면을 읽고 누르는 코드. 제타 화면이 바뀌면 이 파일만 고친다.
(() => {
  const SELECTOR = {
    input: 'textarea[name="message"]',
    send: '[data-testid="chat-send-button"]',
    turn: '[data-index][data-key]',
    myNote: '.bg-bubble-user em',
    writing: '[data-streaming-reply]',
  };
  const MAX_INPUT = 4500; // 제타 입력창은 5,000자까지 받는다. 붙일 문장 자리를 남긴다.
  const CHECK_AFTER = 1000; // 보낸 뒤 이만큼 지나면 정말 보내졌는지 본다.

  const find = (selector) => document.querySelector(selector);

  // 리액트 입력창은 값만 바꾸면 모른다. 원래 설정자로 넣고 input 이벤트로 알린다.
  function write(box, text) {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(box, text);
    box.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // 한글 조합 중의 Enter는 글자 확정, Shift+Enter는 줄바꿈이라 보내기가 아니다.
  function isSend(event) {
    if (event.type === 'click') return event.target.closest(SELECTOR.send);
    return event.target.matches(SELECTOR.input) && event.key === 'Enter' && !event.shiftKey && !event.isComposing;
  }

  // 유저가 보낼 때마다 prepare(글, 바로 회수할지)를 부른다. 돌려받은 note가 있으면 붙여서 보내고,
  // 정말 보내졌으면 commit을 부른다.
  function onSend(prepare) {
    let checking = false; // 연속 Enter나 아래에서 대신 누른 클릭에 문장이 또 붙지 않게 한다.

    const handle = (event) => {
      if (checking || !isSend(event)) return;
      const box = find(SELECTOR.input);
      const button = find(SELECTOR.send);
      if (!box || !button || button.disabled) return; // 답변을 쓰는 중에는 보내지지 않는다.
      const text = box.value;
      if (!text.trim() || text.length > MAX_INPUT) return;
      const { note, commit } = prepare(text, event.altKey);

      if (note) {
        event.preventDefault();
        event.stopImmediatePropagation();
        write(box, `${text}\n\n${note}`);
        setTimeout(() => find(SELECTOR.send)?.click());
      }
      checking = true;
      setTimeout(() => {
        checking = false;
        if (note && box.value.includes(note)) write(box, box.value.replace(note, '').trimEnd());
        else if (!box.value.includes(text)) commit();
      }, CHECK_AFTER);
    };
    document.addEventListener('keydown', handle, true);
    document.addEventListener('click', handle, true);
  }

  const onFocus = (callback) =>
    document.addEventListener('focusin', ({ target }) => target.matches(SELECTOR.input) && callback());

  // 붙인 문장을 가렸다가, 답변이 끝나면 짧은 표시로 바꾼다. 글자는 그대로 두고 속성만 단다(모양은 style.css).
  function labelNotes(toLabel) {
    const turns = [...document.querySelectorAll(SELECTOR.turn)].sort((a, b) => a.dataset.index - b.dataset.index);
    for (const note of document.querySelectorAll(SELECTOR.myNote)) {
      const label = toLabel(note.textContent);
      if (!label) continue;
      const reply = turns[turns.indexOf(note.closest(SELECTOR.turn)) + 1];
      note.dataset.echo = reply && !reply.querySelector(SELECTOR.writing) ? label : '';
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
