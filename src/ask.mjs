// Uygulaması olmayanın kendi yapay zekasına vereceği metin. Parçalar uygulamadan gelir (public/data/coach-prompt.json); burada yalnız seçilenler yerine konur.
export const wishLimit = 600;
export const goals = ['muscle', 'strength', 'weight', 'endurance', 'mobility', 'health'];
export const levels = ['new', 'returning', 'prepared', 'regular'];
export const areas = ['neck', 'shoulder', 'elbow', 'wrist', 'upperBack', 'lowerBack', 'hip', 'knee', 'ankle'];

/** words: coach-prompt.json'un bir dili. goalText ve areaText seçilenlerin o dildeki adı. */
export function buildPrompt(words, { goalText = '', note = '', days = 3, level = '', painText = [], today, fallback }) {
  const wish = [goalText, note.trim().slice(0, wishLimit)].filter(Boolean).join('. ') || fallback.wish;
  const values = { wish, days: String(days), level: words.levels[level] ?? fallback.level, today };
  const wants = words.wants.replace(/\{(wish|days|level|today)\}/g, (_, key) => values[key]);
  const pain = painText.length ? [`## ${words.painTitle}\n${painText.map(line => `- ${line}`).join('\n')}`] : [];
  return [words.head, wants, ...pain, words.thinking, words.answering, words.list].join('\n\n');
}
