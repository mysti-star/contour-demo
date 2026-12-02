// Укажите имя канала/аккаунта без @ и телефон в международном формате.
const contacts = { telegram: 'scf_scf_scf', phone: '+79500000000' };

const stage = document.querySelector('#stage');
const wide = document.querySelector('#wide');
const wideSurface = document.querySelector('#wide-focus');
const detail = document.querySelector('#detail');
const card = detail.querySelector('.card');
const title = document.querySelector('#service');
const price = document.querySelector('.price');
const hotspots = document.querySelectorAll('[data-service]');
const cleaningPoint = document.querySelector('#cleaning-point');
const closeCleaning = document.querySelector('#close-cleaning');
const leatherPoint = document.querySelector('#leather-point');
const leatherCard = document.querySelector('#leather-card');
const closeLeather = document.querySelector('#close-leather');
const leatherTotal = document.querySelector('#leather-total');
const leatherOptions = document.querySelector('#leather-options');
const leatherServices = [
  {name: 'Руль', description: 'Чистка и покраска в заводской мат', rate: 3000, limit: 1},
  {name: 'Боковая поддержка сиденья', rate: 4000, limit: 20},
  {name: 'Подлокотник или ручка КПП', rate: 2000, limit: 1},
  {name: 'Сиденье целиком', rate: 6500, limit: 10},
  {name: 'Керамика для кожи', rate: 2500, limit: 1},
];
const formatPrice = value => new Intl.NumberFormat('ru-RU').format(value) + ' ₽';
const amounts = leatherServices.map(() => 0);
const back = document.querySelector('#back');
const notice = document.querySelector('#notice');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const camera = { duration: 400, easing: 'cubic-bezier(.35,0,.21,1)', fill: 'forwards' };
const sharp = 'blur(0px)';
const defocused = 'blur(16px)';
const blendTiming = {duration: 140, easing: 'ease-in-out', fill: 'forwards'};
const revealAt = camera.duration - 16;
const services = {
  wrap: {
    title: 'Оклейка плёнкой',
    price: 'от 35 000 ₽',
    photo: document.querySelector('#wrap-photo'),
    // Ориентир — ракель, масштаб — расстояние до пальца на плёнке.
    wideAnchor: {x: 716, y: 822, span: 19},
    closeAnchor: {x: 508, y: 699, span: 197},
  },
  polishing: {
    title: 'Полировка кузова',
    price: 'Стоимость по запросу',
    photo: document.querySelector('#polishing-photo'),
    // Середина нижней кромки круга в месте контакта с кузовом.
    wideAnchor: {x: 236, y: 852, span: 28},
    closeAnchor: {x: 709, y: 995, span: 222},
    revealAt: camera.duration,
  },
  headlight: {
    title: 'Полировка фар',
    price: 'от 1 500 ₽ за пару',
    photo: document.querySelector('#headlight-photo'),
    // Центр проектора и ширина контура фары на двух снимках.
    wideAnchor: {x: 269, y: 929, span: 74},
    closeAnchor: {x: 511, y: 575, span: 592},
    revealAt: camera.duration,
  },
  interior: {
    title: 'Салон Porsche',
    photo: document.querySelector('#interior-photo'),
    // Верхняя кромка водительского проёма и расстояние от начала скругления.
    wideAnchor: {x: 570, y: 793, span: 62},
    closeAnchor: {x: 620, y: 507, span: 232},
    revealAt: camera.duration,
  },
};

let revision = 0;
let activePoint;
let closePhoto = services.wrap.photo;
let motion;
let wideFocus;
let closeFocus;
let blend;
let cleaningAnimation;

function configureContact(channel, url) {
  for (const link of document.querySelectorAll(`[data-contact="${channel}"]`)) {
    link.href = url;
    link.removeAttribute('aria-disabled');
  }
}
let connected = 0;
if (/^[a-zA-Z0-9_]{5,32}$/.test(contacts.telegram)) {
  configureContact('telegram', 'https://t.me/' + contacts.telegram);
  connected++;
}
if (/^\+[1-9]\d{6,14}$/.test(contacts.phone)) {
  configureContact('phone', 'tel:' + contacts.phone);
  connected++;
}
for (const note of document.querySelectorAll('[data-contact-note]')) {
  note.hidden = connected === 2;
  if (connected === 1) note.textContent = 'Демо · подключён один способ связи';
}

// Декодируем фотографии заранее, но перед показом всё равно ждём готовности выбранного кадра.
for (const {photo} of Object.values(services)) photo.decode().catch(() => {});

function matchCut({wideAnchor, closeAnchor}) {
  const frame = wide.getBoundingClientRect();
  const dest = closePhoto.getBoundingClientRect();
  const closeWidth = Number(closePhoto.getAttribute('width'));
  const closeHeight = Number(closePhoto.getAttribute('height'));
  const cover = Math.max(dest.width / closeWidth, dest.height / closeHeight);
  // object-position: center вычисляется как 50% 50%. Проценты относятся к свободному месту, включая обрезку.
  const [positionX, positionY] = getComputedStyle(closePhoto).objectPosition.split(' ').map(value => parseFloat(value) / 100);
  const targetX = dest.left + (dest.width - closeWidth * cover) * positionX + closeAnchor.x * cover;
  const targetY = dest.top + (dest.height - closeHeight * cover) * positionY + closeAnchor.y * cover;
  const wideScale = frame.width / Number(wide.getAttribute('width'));
  const zoom = closeAnchor.span * cover / (wideAnchor.span * wideScale);
  const dx = targetX - frame.left - wideAnchor.x * wideScale * zoom;
  const dy = targetY - frame.top - wideAnchor.y * wideScale * zoom;
  return `translate(${dx}px, ${dy}px) scale(${zoom})`;
}

function restore() {
  ++revision;
  motion?.cancel();
  wideFocus?.cancel();
  closeFocus?.cancel();
  blend?.cancel();
  cleaningAnimation?.cancel();
  cleaningPoint.setAttribute('aria-expanded', 'false');
  hideLeather();
  detail.inert = true;
  back.hidden = true;
  stage.dataset.view = 'overview';
  activePoint.focus({preventScroll: true});
}

async function openDetail(event) {
  if (stage.dataset.view !== 'overview') return;
  activePoint = event.currentTarget;
  const service = services[activePoint.dataset.service];
  closePhoto.hidden = true;
  closePhoto = service.photo;
  closePhoto.hidden = false;
  cleaningPoint.hidden = service !== services.interior;
  leatherPoint.hidden = cleaningPoint.hidden;
  closeCleaning.hidden = cleaningPoint.hidden;
  card.classList.toggle('card--cleaning', !cleaningPoint.hidden);
  card.inert = false;
  card.hidden = service.price === undefined;
  if (card.hidden) {
    detail.removeAttribute('aria-labelledby');
    detail.setAttribute('aria-label', service.title);
  } else {
    detail.removeAttribute('aria-label');
    detail.setAttribute('aria-labelledby', title.id);
  }
  title.textContent = service.title;
  price.textContent = service.price ?? '';
  const current = ++revision;
  stage.dataset.view = 'opening';
  back.hidden = false;
  back.focus({preventScroll: true});
  notice.textContent = '';
  try {
    const animated = !reducedMotion.matches;
    const startedAt = document.timeline.currentTime;
    if (animated) {
      motion = wide.animate([{transform: 'none'}, {transform: matchCut(service)}], camera);
      wideFocus = wideSurface.animate([{filter: sharp}, {filter: defocused}], {
        duration: camera.duration, easing: 'ease-out', fill: 'forwards',
      });
      motion.startTime = startedAt;
      wideFocus.startTime = startedAt;
    }
    await Promise.all([wide.decode(), closePhoto.decode()]);
    if (current !== revision) return;

    if (animated) {
      // Для полировки наложение начинается в момент достижения точки контакта.
      const revealedAt = Math.max(startedAt + (service.revealAt ?? revealAt), document.timeline.currentTime);
      blend = detail.animate([{opacity: 0}, {opacity: 1}], {...blendTiming, fill: 'both'});
      closeFocus = closePhoto.animate([{filter: defocused}, {filter: sharp}], {
        duration: 185, easing: 'cubic-bezier(.55,.08,.36,1)', fill: 'both',
      });
      blend.startTime = revealedAt;
      closeFocus.startTime = revealedAt;
      stage.dataset.view = 'revealing';
      await Promise.all([blend.finished, closeFocus.finished]);
      if (current !== revision) return;
      blend.cancel();
      closeFocus.cancel();
    }
    stage.dataset.view = 'detail';
    detail.inert = false;
  } catch {
    if (current !== revision) return;
    restore();
    notice.textContent = 'Не удалось показать кадр. Нажмите на метку ещё раз.';
  }
}

function toggleCleaning(open) {
  const expanded = cleaningPoint.getAttribute('aria-expanded') === 'true';
  if (stage.dataset.view !== 'detail' || cleaningPoint.hidden || open === expanded) return;
  const opacity = card.hidden ? 0 : Number(getComputedStyle(card).opacity);
  cleaningAnimation?.cancel();
  cleaningPoint.setAttribute('aria-expanded', String(open));
  card.inert = !open;
  if (open) {
    hideLeather();
    title.textContent = 'Химчистка салона';
    price.textContent = 'от 10 000 ₽ за салон';
    card.hidden = false;
    closeCleaning.focus({preventScroll: true});
  } else {
    cleaningPoint.focus({preventScroll: true});
  }
  if (reducedMotion.matches) {
    card.hidden = !open;
    return;
  }
  const animation = card.animate([{opacity}, {opacity: open ? 1 : 0}], {
    duration: 180, easing: 'ease-out', fill: 'forwards',
  });
  cleaningAnimation = animation;
  animation.onfinish = () => {
    if (cleaningAnimation !== animation || animation.playState !== 'finished') return;
    card.hidden = !open;
    animation.cancel();
  };
}

function hideLeather(returnFocus = false) {
  leatherCard.hidden = true;
  leatherPoint.setAttribute('aria-expanded', 'false');
  if (returnFocus) leatherPoint.focus({preventScroll: true});
}

function openLeather() {
  if (stage.dataset.view !== 'detail' || leatherPoint.hidden) return;
  if (!leatherCard.hidden) {
    hideLeather(true);
    return;
  }
  cleaningAnimation?.cancel();
  cleaningPoint.setAttribute('aria-expanded', 'false');
  card.hidden = true;
  leatherPoint.setAttribute('aria-expanded', 'true');
  leatherCard.hidden = false;
  if (!reducedMotion.matches) leatherCard.animate([{opacity: 0}, {opacity: 1}], {duration: 180});
  closeLeather.focus({preventScroll: true});
}

for (const [index, service] of leatherServices.entries()) {
  const row = document.createElement('li');
  row.className = 'calculator-row';
  row.innerHTML = '<strong></strong><span class="calculator-rate"></span><div class="calculator-stepper"><button type="button">−</button><span>0</span><button type="button">+</button></div>';
  const label = row.querySelector('strong');
  label.textContent = service.name;
  if (service.description) label.title = service.description;
  row.querySelector('.calculator-rate').textContent = 'от ' + formatPrice(service.rate);
  const [minus, plus] = row.querySelectorAll('button');
  const count = row.querySelector('.calculator-stepper span');
  minus.setAttribute('aria-label', 'Уменьшить количество: ' + service.name);
  plus.setAttribute('aria-label', 'Увеличить количество: ' + service.name);
  minus.disabled = true;
  function changeAmount(delta) {
    amounts[index] = Math.max(0, Math.min(service.limit, amounts[index] + delta));
    count.textContent = amounts[index];
    minus.disabled = amounts[index] === 0;
    plus.disabled = amounts[index] === service.limit;
    const total = leatherServices.reduce((sum, option, i) => sum + option.rate * amounts[i], 0);
    leatherTotal.textContent = (total ? 'от ' : '') + formatPrice(total);
  }
  minus.addEventListener('click', () => changeAmount(-1));
  plus.addEventListener('click', () => changeAmount(1));
  leatherOptions.append(row);
}

async function goBack() {
  const view = stage.dataset.view;
  if (!['opening', 'revealing', 'detail'].includes(view)) return;
  if (reducedMotion.matches) {
    restore();
    return;
  }
  const current = ++revision;
  detail.inert = true;
  try {
    const from = getComputedStyle(wide).transform;
    const opacity = Number(getComputedStyle(detail).opacity);
    const cutBack = opacity > 0 && from !== 'none';
    const wideBlur = getComputedStyle(wideSurface).filter;
    if (cutBack) {
      // При быстром возврате сохраняем текущий масштаб до смены кадра.
      motion.pause();
      wideFocus.pause();
      const closeBlur = getComputedStyle(closePhoto).filter;
      blend?.cancel();
      closeFocus?.cancel();
      stage.dataset.view = 'returning-detail';
      blend = detail.animate([{opacity}, {opacity: 0}], blendTiming);
      closeFocus = closePhoto.animate([{filter: closeBlur}, {filter: defocused}], blendTiming);
      await Promise.all([blend.finished, closeFocus.finished]);
      if (revision !== current) return;
    }

    motion?.cancel();
    wideFocus?.cancel();
    if (from !== 'none') {
      stage.dataset.view = 'returning';
      blend?.cancel();
      closeFocus?.cancel();
      const timing = {...camera, duration: 250};
      motion = wide.animate([{transform: from}, {transform: 'none'}], timing);
      wideFocus = wideSurface.animate([{filter: wideBlur}, {filter: sharp}], timing);
      await Promise.all([motion.finished, wideFocus.finished]);
    }
  } catch {
    // Смена размера восстанавливает общий план и отменяет активные анимации.
  }
  if (revision === current) restore();
}

for (const hotspot of hotspots) hotspot.addEventListener('click', openDetail);
cleaningPoint.addEventListener('click', () => toggleCleaning(cleaningPoint.getAttribute('aria-expanded') !== 'true'));
closeCleaning.addEventListener('click', () => toggleCleaning(false));
leatherPoint.addEventListener('click', openLeather);
closeLeather.addEventListener('click', () => hideLeather(true));
back.addEventListener('click', goBack);
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  if (!leatherCard.hidden) hideLeather(true);
  else if (cleaningPoint.getAttribute('aria-expanded') === 'true') toggleCleaning(false);
  else goBack();
});
let previousSize = [stage.clientWidth, stage.clientHeight];
new ResizeObserver(() => {
  const size = [stage.clientWidth, stage.clientHeight];
  if (size.some((value, i) => value !== previousSize[i]) && stage.dataset.view !== 'overview') restore();
  previousSize = size;
}).observe(stage);
