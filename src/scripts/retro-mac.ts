const root = document.documentElement;
const desk = document.getElementById('desk')!;
const wins = [...document.querySelectorAll<HTMLElement>('.win')];
const wide = matchMedia('(min-width: 800px)');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const openers = new Map<HTMLElement, HTMLElement>();
let z = 10;

const isOpen = (w: HTMLElement) => w.classList.contains('is-open');
const store = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch {} };

function front(w?: HTMLElement) {
  wins.forEach((o) => o.classList.toggle('is-front', o === w));
  if (w) w.style.zIndex = String(++z);
}

function top() {
  return wins.filter(isOpen).sort((a, b) => Number(b.style.zIndex) - Number(a.style.zIndex))[0];
}

// Mantiene la barra de título siempre alcanzable.
function place(w: HTMLElement, x: number, y: number) {
  w.style.left = `${Math.max(60 - w.offsetWidth, Math.min(x, desk.clientWidth - 60))}px`;
  w.style.top = `${Math.max(0, Math.min(y, desk.clientHeight - 22))}px`;
}

function home(w: HTMLElement) {
  w.style.width = w.style.height = '';
  const free = desk.clientWidth - 130;
  w.style.maxHeight = `${desk.clientHeight - 12}px`;
  const x = Math.min(Number(w.dataset.x), Math.max(8, free - w.offsetWidth));
  const y = Math.min(Number(w.dataset.y), Math.max(6, desk.clientHeight - w.offsetHeight - 10));
  place(w, x, y);
}

function zoom(from: DOMRect, to: DOMRect) {
  if (still.matches) return;
  const g = ghost(from);
  const box = (r: DOMRect) => ({ left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  g.animate([box(from), box(to)], { duration: 180, easing: 'steps(6)' }).finished.finally(() => g.remove());
}

function ghost(r: DOMRect) {
  const g = document.createElement('div');
  g.className = 'ghost';
  Object.assign(g.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  document.body.append(g);
  return g;
}

// El texto de cada entrada se trae de su página al abrirla, para no duplicarlo en la home.
async function loadPost(w: HTMLElement) {
  const slot = w.querySelector<HTMLElement>('[data-post]');
  if (!slot) return;
  const url = slot.dataset.post!;
  slot.removeAttribute('data-post');
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    const prose = new DOMParser().parseFromString(await res.text(), 'text/html').getElementById('prose');
    if (!prose) throw new Error('no prose');
    slot.replaceChildren(...prose.childNodes);
  } catch { location.href = url; }
}

function open(id: string, from?: HTMLElement) {
  const w = document.getElementById(id);
  if (!w) return;
  loadPost(w);
  if (!isOpen(w)) {
    w.classList.add('is-open');
    if (!w.style.left && wide.matches) home(w);
    if (from) {
      const r = from.getBoundingClientRect();
      if (r.width) zoom(r, w.getBoundingClientRect());
      openers.set(w, from);
    }
  }
  front(w);
  w.focus({ preventScroll: true });
}

function close(w?: HTMLElement) {
  if (!w) return;
  const from = openers.get(w);
  const r = from?.getBoundingClientRect();
  if (r?.width) zoom(w.getBoundingClientRect(), r);
  w.classList.remove('is-open', 'is-front');
  front(top());
  (from?.offsetParent ? from : top())?.focus({ preventScroll: true });
}

// Como en el original, al arrastrar solo se mueve el contorno.
function drag(e: PointerEvent, w: HTMLElement, resize: boolean) {
  if (!wide.matches || e.button) return;
  e.preventDefault();
  const r = w.getBoundingClientRect();
  const g = ghost(r);
  const target = e.target as HTMLElement;
  target.setPointerCapture(e.pointerId);
  let dx = 0, dy = 0;
  const size = () => [Math.max(240, r.width + dx), Math.max(130, r.height + dy)];
  const move = (m: PointerEvent) => {
    dx = m.clientX - e.clientX; dy = m.clientY - e.clientY;
    if (resize) { const [a, b] = size(); g.style.width = `${a}px`; g.style.height = `${b}px`; }
    else { g.style.left = `${r.left + dx}px`; g.style.top = `${r.top + dy}px`; }
  };
  const end = (m: PointerEvent) => {
    target.removeEventListener('pointermove', move);
    target.removeEventListener('pointerup', end);
    target.removeEventListener('pointercancel', end);
    g.remove();
    if (m.type !== 'pointerup') return;
    if (resize) { const [a, b] = size(); w.style.width = `${a}px`; w.style.height = `${b}px`; }
    else { const d = desk.getBoundingClientRect(); place(w, r.left - d.left + dx, r.top - d.top + dy); }
  };
  target.addEventListener('pointermove', move);
  target.addEventListener('pointerup', end);
  target.addEventListener('pointercancel', end);
}

wins.forEach((w) => {
  w.addEventListener('pointerdown', () => { if (!w.classList.contains('is-front')) front(w); });
  w.addEventListener('focusin', () => { if (isOpen(w) && !w.classList.contains('is-front')) front(w); });
  w.querySelector('.bar')!.addEventListener('pointerdown', (e) => {
    if (!(e.target as Element).closest('.close')) drag(e as PointerEvent, w, false);
  });
  w.querySelector('[data-grow]')?.addEventListener('pointerdown', (e) => drag(e as PointerEvent, w, true));
});

// Menús
const menus = [...document.querySelectorAll<HTMLButtonElement>('.menu > button')];
const active = () => menus.find((m) => m.getAttribute('aria-expanded') === 'true');
const show = (m?: HTMLButtonElement) => menus.forEach((o) => o.setAttribute('aria-expanded', String(o === m)));
const items = (m: HTMLButtonElement) => [...m.nextElementSibling!.querySelectorAll<HTMLElement>('a, button')];
menus.forEach((m) => {
  m.addEventListener('click', () => show(active() === m ? undefined : m));
  m.addEventListener('pointerenter', () => { if (active()) show(m); });
});

// Acomodo inicial en dos columnas: Léeme sobre Proyectos, Stack sobre Educación.
// Si falta altura, las ventanas se encogen (su contenido hace scroll) en vez de encimarse.
const byId = (id: string) => document.getElementById(id)!;
const [hello, folder, stack, studies] = ['w-hello', 'w-projects', 'w-stack', 'w-studies'].map(byId);
const twoColumns = () => desk.clientWidth >= 1280;

function tidy() {
  wins.filter(isOpen).forEach(home);
  const H = desk.clientHeight;
  if (H >= 768) return;
  const gap = 14;
  if ([hello, folder].every(isOpen)) {
    const y = 14 + hello.offsetHeight + gap;
    if (H - y - 10 >= 150) {
      place(hello, 40, 14);
      folder.style.height = `${Math.min(260, H - y - 10)}px`;
      place(folder, 43, y);
    } else place(folder, Math.min(620, desk.clientWidth - 130 - folder.offsetWidth), Math.max(6, H - folder.offsetHeight - 10));
  }
  if ([stack, studies].every(isOpen) && twoColumns()) {
    const h = Math.min(292, Math.round((H - 24 - gap) * 0.45));
    stack.style.height = `${h}px`;
    place(stack, 651, 14);
    studies.style.height = `${Math.min(360, H - 14 - h - gap - 10)}px`;
    place(studies, 639, 14 + h + gap);
  }
}

const actions: Record<string, () => void> = {
  close: () => close(top()),
  'close-all': () => { wins.forEach((w) => w.classList.remove('is-open', 'is-front')); },
  lang: () => { root.lang = root.lang === 'es' ? 'en' : 'es'; store('lang', root.lang); tick(); },
};

document.addEventListener('click', (e) => {
  const t = e.target as Element;
  const menu = active();
  if (!t.closest('.menu > button')) show();
  const opener = t.closest<HTMLElement>('[data-open]');
  if (opener instanceof HTMLAnchorElement) {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return; // abrir en otra pestaña sigue funcionando
    e.preventDefault();
  }
  if (opener) {
    open(opener.dataset.open!, opener.closest('.menu') ? menu : opener);
    opener.closest('.win-alert')?.classList.remove('is-open');
  }
  else if (t.closest('[data-close]')) close(t.closest<HTMLElement>('.win')!);
  else { const a = t.closest<HTMLElement>('[data-action]'); if (a) actions[a.dataset.action!](); }
});

document.addEventListener('keydown', (e) => {
  const m = active();
  if (m) {
    const list = items(m);
    const i = list.indexOf(document.activeElement as HTMLElement);
    const step = (d: number) => { const n = menus[(menus.indexOf(m) + d + menus.length) % menus.length]; show(n); n.focus(); };
    if (e.key === 'Escape') { show(); m.focus(); }
    else if (e.key === 'ArrowDown') list[(i + 1) % list.length].focus();
    else if (e.key === 'ArrowUp') list[(i <= 0 ? list.length : i) - 1].focus();
    else if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
    else { if (e.key === 'Tab') show(); return; }
    e.preventDefault();
    return;
  }
  if (e.key === 'Escape' && (wide.matches || top()?.matches('.win-post'))) close(top());
});

// El iframe del CV tiene su propio teclado: Esc también debe cerrar la ventana.
const cv = document.querySelector<HTMLIFrameElement>('#w-cv iframe')!;
const cvEsc = () => cv.contentWindow?.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(top()); });
cv.addEventListener('load', cvEsc);
if (cv.contentDocument?.readyState === 'complete') cvEsc();

// Reloj y cambio de tamaño
const clock = document.getElementById('clock')!;
function tick() { clock.textContent = new Date().toLocaleTimeString(root.lang === 'es' ? 'es-MX' : 'en-US', { hour: 'numeric', minute: '2-digit' }); }
tick();
setInterval(tick, 10000);

function layout() {
  root.classList.toggle('desktop', wide.matches);
  if (wide.matches) wins.filter(isOpen).forEach((w) => (w.style.left ? place(w, w.offsetLeft, w.offsetTop) : home(w)));
}
addEventListener('resize', layout);
if (wide.matches && !twoColumns()) [stack, studies].forEach((w) => w.classList.remove('is-open'));
layout();
if (wide.matches) tidy();
document.fonts.ready.then(() => { if (wide.matches) tidy(); });
front(document.getElementById('w-projects')!);
front(document.getElementById('w-hello')!);
