const still = matchMedia('(prefers-reduced-motion: reduce)');
const $ = (selector, root = document) => root.querySelector(selector);

/* Nabız: set yapınca yükselir, dinlenirken iner; indiği an düğme açılır. */
{
  const box = $('[data-nabiz]'), canvas = $('canvas', box), pen = canvas.getContext('2d'), bpmText = $('[data-bpm]', box), state = $('[data-durum]', box), button = $('[data-set]', box);
  const REST = 112, PEAK = 156, READY = 120;
  let bpm = REST, target = REST, beat = 0, last = 0, frame = 0, visible = false, restFrom = 0;
  const points = new Array(260).fill(0);
  // Bir atımın biçimi, simgedeki çizgiyle aynı: küçük tepe, derin iniş, küçük dönüş.
  const shape = t => t < 0.06 ? t / 0.06 * 0.75 : t < 0.16 ? 0.75 - (t - 0.06) / 0.1 * 1.75 : t < 0.23 ? -1 + (t - 0.16) / 0.07 * 1.45 : t < 0.3 ? 0.45 - (t - 0.23) / 0.07 * 0.45 : 0;
  function draw() {
    const { width, height } = canvas;
    pen.clearRect(0, 0, width, height);
    pen.beginPath();
    points.forEach((value, i) => pen.lineTo(12 + i / (points.length - 1) * (width - 24), height / 2 - value * height * 0.36));
    pen.lineWidth = 9; pen.lineCap = pen.lineJoin = 'round'; pen.strokeStyle = '#bcd0fa'; pen.stroke();
  }
  function say() {
    const calm = bpm <= READY, rising = target > bpm + 1;
    bpmText.textContent = Math.round(bpm);
    state.textContent = rising ? 'Set sürüyor' : calm ? 'Nabzın indi' : 'Nabzın iniyor, bekle';
    button.disabled = rising || !calm;
    button.textContent = rising || calm ? 'Bir set yap' : 'Henüz başlama';
  }
  function tick(now) {
    const gap = Math.min(0.05, (now - last) / 1000); last = now;
    if (target > REST && now > restFrom) target = REST;
    bpm += (target - bpm) * (1 - Math.exp(-gap * (target > REST ? 1.6 : 0.42)));
    for (let left = gap; left > 0; left -= 0.0125) { beat = (beat + 0.0125 * bpm / 60) % 1; points.push(shape(beat)); points.shift(); }
    say(); draw();
    if (visible) frame = requestAnimationFrame(tick);
  }
  for (let i = 0; i < points.length; i++) { beat = (beat + 0.0125 * REST / 60) % 1; points[i] = shape(beat); }
  say(); draw();
  button.addEventListener('click', () => {
    target = PEAK; restFrom = performance.now() + 2600;
    if (still.matches) { bpm = PEAK; target = REST; say(); setTimeout(() => { bpm = REST; say(); }, 4000); }
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && !still.matches;
    cancelAnimationFrame(frame);
    if (visible) { last = performance.now(); frame = requestAnimationFrame(tick); }
  }).observe(box);
}

/* Dış ve derin kaslar */
{
  const group = $('[data-secim]'), faces = $('[data-yuzler]');
  group.addEventListener('click', event => {
    const face = event.target.closest('button')?.dataset.yuz;
    if (!face) return;
    faces.dataset.yuzler = face;
    for (const button of group.children) button.setAttribute('aria-pressed', String(button.dataset.yuz === face));
  });
}

/* Mezura: önceki 84 cm, hata payı 2 cm */
{
  const box = $('[data-mezura]'), input = $('[data-kaydir]', box), before = 84, error = 2;
  const show = () => {
    const now = Number(input.value), change = now - before, size = Math.abs(change);
    $('[data-cm]', box).textContent = now;
    box.style.setProperty('--x', (now - 78) / 12);
    box.classList.toggle('gercek', size >= error);
    $('[data-sonuc]', box).textContent = !size ? 'Değişmedi.' : `${size} cm ${change < 0 ? 'az' : 'fazla'}. ${size < error ? 'Ölçüm hatası içinde.' : change < 0 ? 'Gerçek azalma.' : 'Gerçek artış.'}`;
  };
  input.addEventListener('input', show); show();
}

/* Film: görününce başlar, seçilen şeyle baştan oynar */
{
  const group = $('[data-film]'), video = $('[data-video]');
  let key = 'fil', seen = false;
  const play = () => { video.src = `/film/${key}.mp4`; if (!still.matches) video.play().catch(() => {}); };
  group.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    for (const other of group.children) other.setAttribute('aria-pressed', String(other === button));
    key = button.dataset.ad;
    video.poster = `/film/${key}.jpg`;
    $('[data-kilo]').textContent = button.dataset.kg; $('[data-kadar]').textContent = button.dataset.yazi;
    if (still.matches) { video.removeAttribute('src'); video.load(); } else play();
  });
  new IntersectionObserver(([entry]) => {
    if (still.matches) return;
    if (!entry.isIntersecting) video.pause(); else if (!seen) { seen = true; play(); } else if (!video.ended) video.play().catch(() => {});
  }, { threshold: 0.4 }).observe(video);
}

/* Kurulum: ekranın ortasındaki adım yandaki telefonda görünür */
{
  const items = [...document.querySelectorAll('[data-adim]')], shots = [...document.querySelectorAll('.yapisik img')];
  const watch = new IntersectionObserver(entries => {
    const entry = entries.find(e => e.isIntersecting);
    if (!entry) return;
    const index = items.indexOf(entry.target);
    items.forEach((item, i) => item.classList.toggle('simdi', i === index));
    shots.forEach((shot, i) => shot.classList.toggle('simdi', i === index));
  }, { rootMargin: '-50% 0px -50% 0px' });
  items.forEach(item => watch.observe(item));
}
