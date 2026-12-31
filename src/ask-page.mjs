import { areas, buildPrompt, goals, levels, wishLimit } from './ask.mjs';

const isTurkish = (navigator.language || 'tr').startsWith('tr');
document.documentElement.lang = isTurkish ? 'tr' : 'en';
const say = isTurkish ? {
  title: 'Yapay zekandan program iste', intro: 'Seç, metni kopyala, kullandığın yapay zekaya yapıştır. Sana koç gibi davranır ve programı link olarak verir.',
  goal: 'Ne istiyorsun?', goals: { muscle: 'Kas yapmak', strength: 'Güçlenmek', weight: 'Kilo vermek', endurance: 'Dayanıklılık', mobility: 'Daha rahat hareket etmek', health: 'Genel sağlık' },
  days: 'Haftada kaç gün?', day: n => `Haftada ${n} gün`, level: 'Ne kadar zamandır çalışıyorsun?', levels: { new: 'Yeni başlıyorum', returning: 'Uzun ara verdim', prepared: '2 haftalık hazırlığı bitirdim', regular: 'Düzenli çalışıyorum' },
  pain: 'Ağrıyan yerin var mı?', none: 'Ağrım yok', noPain: 'Ağrım yok', areas: { neck: 'Boyun', shoulder: 'Omuz', elbow: 'Dirsek', wrist: 'El bileği', upperBack: 'Sırt', lowerBack: 'Bel', hip: 'Kalça', knee: 'Diz', ankle: 'Ayak bileği' },
  care: 'Ne zaman başladığını ve ne kadar şiddetli olduğunu aşağıya yaz. Şiddetliyse, yeniyse ya da uyuşma varsa önce bir sağlık uzmanına git.',
  doctor: 'Kalp, damar, şeker ya da böbrek hastalığın, hamileliğin, yeni doğum ya da ameliyatın varsa programa başlamadan önce doktoruna sor.',
  note: 'Başka ne bilsin?', noteHint: 'Hastalığın, aletlerin, ölçülerin, sevmediğin hareketler', copy: 'Metni kopyala', copied: 'Kopyalandı. Yapay zekana yapıştır.', manual: 'Kopyalanamadı. Aşağıdaki metni seçip kopyala.', show: 'Metnin tamamı',
  safe: 'Seçtiklerin bu sayfada kalır, siteye gönderilmez.', failed: 'Metin yüklenemedi. Sayfayı yenile.', fallback: { wish: 'Bana uygun, dengeli bir program.', level: 'belirtmedim' },
} : {
  title: 'Ask your AI for a program', intro: 'Choose, copy the text and paste it into the AI you use. It acts as your trainer and gives you the program as a link.',
  goal: 'What do you want?', goals: { muscle: 'Build muscle', strength: 'Get stronger', weight: 'Lose weight', endurance: 'Endurance', mobility: 'Move more freely', health: 'General health' },
  days: 'How many days a week?', day: n => n === 1 ? 'One day a week' : `${n} days a week`, level: 'How long have you been training?', levels: { new: 'Just starting', returning: 'After a long break', prepared: 'I finished the 2-week preparation', regular: 'I train regularly' },
  pain: 'Does anything hurt?', none: 'Nothing hurts', noPain: 'Nothing hurts', areas: { neck: 'Neck', shoulder: 'Shoulder', elbow: 'Elbow', wrist: 'Wrist', upperBack: 'Upper back', lowerBack: 'Lower back', hip: 'Hip', knee: 'Knee', ankle: 'Ankle' },
  care: 'Write below when it started and how strong it is. If it is severe or new, or you feel numbness, see a health professional first.',
  doctor: 'If you have heart, vascular or kidney disease or diabetes, are pregnant, or recently gave birth or had surgery, ask your doctor before you start.',
  note: 'Anything else it should know?', noteHint: 'Health conditions, equipment, measurements, exercises you dislike', copy: 'Copy the text', copied: 'Copied. Paste it into your AI.', manual: 'Couldn’t copy. Select the text below and copy it.', show: 'The full text',
  safe: 'Your choices stay on this page. They aren’t sent to the site.', failed: 'The text didn’t load. Refresh the page.', fallback: { wish: 'A balanced program that fits me.', level: 'not stated' },
};
document.title = `${say.title} · Open Moves`;
const root = document.getElementById('ask');
const add = (parent, tag, text = '', attributes = {}) => { const element = document.createElement(tag); element.textContent = text; for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value); parent.append(element); return element; };

const chosen = { goal: '', days: '3', level: '', pain: new Set() };
/** Yan yana düğmeler: gerçek radio ya da checkbox, klavyeyle de seçilir. */
function group(title, name, options, type = 'radio') {
  const box = add(form, 'fieldset'); add(box, 'legend', title); const row = add(box, 'div', '', { class: `secenekler ${name}` });
  for (const [value, text, label] of options) {
    const choice = add(row, 'label'), input = add(choice, 'input', '', { type, name, value, ...(label ? { 'aria-label': label } : {}) }); add(choice, 'span', text);
    if (chosen[name] === value) input.checked = true;
  }
  return box;
}
add(root, 'h1', say.title); add(root, 'p', say.intro);
const form = add(root, 'form');
group(say.goal, 'goal', goals.map(id => [id, say.goals[id]]));
group(say.days, 'days', [1, 2, 3, 4, 5, 6, 7].map(n => [String(n), String(n), say.day(n)]));
group(say.level, 'level', levels.map(id => [id, say.levels[id]]));
const pain = group(say.pain, 'pain', [['none', say.none], ...areas.map(id => [id, say.areas[id]])], 'checkbox');
const care = add(pain, 'p', say.care, { class: 'not', hidden: '' }); add(pain, 'p', say.doctor, { class: 'not' });
const noteBox = add(form, 'label', '', { class: 'yazi' }); add(noteBox, 'b', say.note); const note = add(noteBox, 'textarea', '', { rows: 3, maxlength: String(wishLimit), 'aria-describedby': 'ipucu' }); add(noteBox, 'span', say.noteHint, { class: 'not', id: 'ipucu' });
const button = add(form, 'button', say.copy, { class: 'dugme', type: 'submit', disabled: '' }), status = add(form, 'p', '', { class: 'durum', role: 'status' });
add(form, 'p', say.safe, { class: 'not' });
const full = add(root, 'details'); add(full, 'summary', say.show); const shown = add(full, 'pre', '', { tabindex: '0' });

let words;
function draw() {
  if (!words) return;
  const now = new Date(), today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  shown.textContent = buildPrompt(words, { goalText: say.goals[chosen.goal], note: note.value, days: chosen.days, level: chosen.level, painText: [...chosen.pain].map(id => id === 'none' ? say.noPain : say.areas[id]), today, fallback: say.fallback });
}
form.addEventListener('input', event => {
  const { name, value, checked } = event.target;
  if (name === 'pain') {
    // "Ağrım yok" ile bir yer birlikte seçilmez.
    if (checked && value === 'none') chosen.pain.clear(); else if (checked) chosen.pain.delete('none');
    checked ? chosen.pain.add(value) : chosen.pain.delete(value);
    for (const input of form.elements.pain) input.checked = chosen.pain.has(input.value);
    care.hidden = !chosen.pain.size || chosen.pain.has('none');
  } else if (name) chosen[name] = value;
  status.textContent = ''; draw();
});
form.addEventListener('submit', async event => {
  event.preventDefault(); draw();
  try { await navigator.clipboard.writeText(shown.textContent); status.textContent = say.copied; }
  catch {
    // Bazı uygulama içi tarayıcılar panoya yalnız seçili yazıyı aldırır; o da olmazsa yazı seçili kalır.
    full.open = true; getSelection().selectAllChildren(shown);
    if (document.execCommand('copy')) { getSelection().removeAllRanges(); full.open = false; status.textContent = say.copied; } else status.textContent = say.manual;
  }
});
try { const answer = await fetch('/data/coach-prompt.json'); if (!answer.ok) throw new Error(); words = (await answer.json())[isTurkish ? 'tr' : 'en']; button.disabled = false; draw(); }
catch { status.textContent = say.failed; }
