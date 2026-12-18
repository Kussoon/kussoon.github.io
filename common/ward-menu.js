const menu = document.querySelector('#ward-menu');
const heading = menu.querySelector('h2');
const choices = document.querySelectorAll('#atlas a, .ward-list a');

function showWard(event) {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const exit = document.querySelector(".map-stage.fullscreen #fullscreen");
  if (exit) exit.click();
  const url = event.currentTarget.getAttribute('href');
  const address = new URL(location.href);
  address.searchParams.set('ward',url.split('/').filter(Boolean).pop());
  if (address.href !== location.href) history.replaceState(history.state,'',address);
  const area = document.querySelector('#atlas a[aria-label][href="' + url + '"]');
  const name = area.getAttribute('aria-label');
  for (const link of choices) {
    const selected = link.getAttribute('href') === url;
    link.classList.toggle('selected', selected);
    link.setAttribute('aria-current', String(selected));
  }

  const frame = document.createElement('iframe');
  frame.title = name + 'のメニュー';
  frame.style.visibility = 'hidden';
  frame.onload = () => {
    const doc = frame.contentDocument;
    const content = doc?.querySelector('.menu');
    if (!content) {
      frame.remove();
      return;
    }
    const base = doc.createElement('base');
    base.target = '_top';
    doc.head.prepend(base);
    const styles = doc.createElement('style');
    styles.textContent = `
      label, input, select, button {display:block;width:100%;font-size:16px}
      label {margin-top:12px}
      input, select, button {min-height:44px;margin:6px 0;padding:8px;border:1px solid #87a697;border-radius:8px}
      button {background:#20543e;color:white}
    `;
    doc.head.append(styles);
    doc.body.replaceChildren(content);
    doc.body.style.display = 'block';
    content.style.margin = '0';
    const resize = () => {
      frame.style.height = Math.ceil(content.getBoundingClientRect().height + 16) + 'px';
    };
    new ResizeObserver(resize).observe(content);
    resize();
    frame.style.visibility = 'visible';
  };
  frame.src = url;
  const fallback = document.createElement('a');
  fallback.href = url;
  fallback.textContent = name + 'のページを開く';
  heading.textContent = name + 'のメニュー';
  menu.replaceChildren(heading, frame, fallback);
  menu.hidden = false;
  heading.focus({preventScroll:true});
  if (heading.getBoundingClientRect().bottom > window.innerHeight - 180) {
    heading.scrollIntoView({block:'center'});
  }
}

for (const choice of choices) choice.addEventListener('click', showWard);

const requestedWard = new URLSearchParams(location.search).get('ward');
if (requestedWard) {
  const match = Array.from(choices).find(link =>
    link.getAttribute('href').split('/').filter(Boolean).pop() === requestedWard
  );
  match?.dispatchEvent(new MouseEvent('click', {bubbles:true, cancelable:true}));
}
