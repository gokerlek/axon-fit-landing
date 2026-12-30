import { readFileSync } from 'node:fs';

/** Uygulama yayınlanınca adresi buraya yazılır; boşken "yakında" görünür. */
export const APP_STORE_URL = '';
/** Mac uygulamasının DMG adresi; boşken Mac'ten girene "yakında" görünür. */
export const MAC_APP_URL = '';
export const REPO_URL = 'https://github.com/gokerlek/openPT';

const atlas = JSON.parse(readFileSync(new URL('./kaslar.json', import.meta.url), 'utf8'));
const escape = value => String(value).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Uygulamadaki haritanın aynısı: asıl çalışan dolu, yardımcı çizgili. */
const main = /^(quads|gluteus-maximus|chest|lats|deltoid-front)/, side = /^(hamstrings|lower-back|triceps|biceps|deltoid-side|traps-mid|abs)/;
const body = (parts, x) => `<g transform="translate(${-x} 0)">${parts.map(({ id, d }) => `<path d="${d}"${main.test(id) ? ' class="asil"' : side.test(id) ? ' class="yan"' : ''}/>`).join('')}</g>`;
const map = `<svg class="harita" viewBox="0 0 76 93" role="img" aria-label="Önden ve arkadan vücut haritası: göğüs, sırt, ön bacak ve kalça dolu; yardımcı kaslar çizgili"><defs><pattern id="cizgi" width="1.7" height="1.7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.7" height="1.7" fill="#dfe8fb"/><rect width=".8" height="1.7" fill="#1f5fe0"/></pattern></defs>${body(atlas.front, 0)}${body(atlas.back, 0)}</svg>`;

const deep = [
  ['Derin karın', 'Belini korur', 5], ['Bel iç kasları', 'Omurgayı dik tutar', 5], ['Omuz döndürücüler', 'Omzu yerinde tutar', 7],
  ['Kürek altı', 'Kolu yukarı taşır', 4], ['Kalça döndürücüler', 'Dizi hizalar', 5], ['Leğen tabanı', 'Karın basıncını taşır', 5],
];

const lifts = [['goril', 'Goril', '160', 'Bir goril kadar'], ['kopekbaligi', 'Köpek balığı', '1.000', 'Bir köpek balığı kadar'], ['fil', 'Fil', '5.000', 'Bir fil kadar'], ['balina', 'Balina', '30.000', 'Bir balina kadar']];

const coach = [
  ['Program', 'Haftanın günlerine antrenman koy, şablondan başla ya da boş aç. Süperset için iki hareketi zincirle.'],
  ['Canlı takip', 'Danışan seti kaydedince sen de görürsün.'],
  ['Haftalık yük', 'Hangi kasa kaç set düştüğü vücut haritasında durur.'],
  ['Öneriler', 'Yapay zekâ kayıtlara bakıp öneri hazırlar. Sen onaylamadan programa girmez.'],
  ['İzinler', 'Neyi takip edeceğini seçersin, danışan tek tek onaylar.'],
];
const client = [
  ['Ağırlığı görerek seç', 'Bar, plaka, dambıl ya da makine: kiloyu değiştirdikçe resmi de değişir.'],
  ['Alet dolu, ağrım var', 'Tek dokunuşla yerine aynı işi gören hareket gelir.'],
  ['Apple Watch', 'Seti saatten kaydet, dinlenmeyi bilekten takip et.'],
  ['Yürüyüş ve su', 'Isınma, soğuma ve gün içi yürüyüşü, içtiğin su aynı yerde.'],
  ['Kendi günün', 'Koçunun programı boşsa kendi antrenmanını kurarsın.'],
];

const steps = [
  ['Uygulamayı aç', 'openPT’yi indir, açılış ekranında “Koç girişi”ne dokun.', 'kur-1', 'openPT açılış ekranı: kare kod okutma ve altında Koç girişi'],
  ['Google ile gir, izin ver', 'Açılan sayfada Google hesabınla Convex’e gir ve openPT’ye izin ver. Convex, danışan kayıtlarının duracağı yer; hesap senin olur.', 'kur-2', 'Koç girişi ekranı: Convex’e Google ile gir, izin ver, kurulum kendiliğinden biter'],
  ['Bekle, kendi kurulur', 'Veritabanın açılır, hareketler yüklenir. Senin bir şey yapman gerekmez.', 'kur-3', 'Uygulaman kuruluyor ekranı: hesap, veritabanı, hareketler, giriş'],
  ['Adını ve rengini seç', 'Danışanların seni bu adla ve bu renkle görür.', 'kur-4', 'Koçun adını ve rengini seçtiği ekran'],
  ['İlk danışanını ekle', 'Adını yaz, çıkan kare kodu telefonuyla okutsun. Bir kez okutması yeter.', 'kur-5', 'Danışanın telefonuyla okutacağı kare kod'],
];

const screen = (name, alt, height = 1104, extra = '') => `<img src="/ekran/${name}.webp" alt="${escape(alt)}" width="640" height="${height}"${extra}>`;
const phone = (inner, name = '') => `<div class="telefon ${name}">${inner}</div>`;
const list = items => `<dl>${items.map(([title, text]) => `<div><dt>${title}</dt><dd>${text}</dd></div>`).join('')}</dl>`;
const pulse = '<svg class="nabiz-isareti" viewBox="8 18 48 28" aria-hidden="true"><path d="M10 32h13l5-10 8 20 6-14 4 4h8" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export function renderPage({ origin, appStore = APP_STORE_URL, macApp = MAC_APP_URL }) {
  // Üçü de sayfada durur; cihaz.js hangisinin görüneceğini boyamadan önce seçer. Telefon ve tablete dosya verilmez.
  const offer = (target, url, ready, soon) => url ? `<a class="dugme" data-icin="${target}" href="${escape(url)}"${target === 'mac' ? ' download' : ' target="_blank" rel="noopener noreferrer"'}>${ready}</a>` : `<span class="yakinda" data-icin="${target}">${soon}</span>`;
  const store = offer('telefon', appStore, 'App Store’dan indir', 'App Store’da yakında') + offer('mac', macApp, 'Mac için indir', 'Mac için yakında') + offer('oteki', appStore, 'App Store’da gör', 'iPhone, iPad ve Mac için yakında');
  const title = 'openPT: kasların ötesine bakan açık kaynak PT uygulaması';
  const description = 'Program ve setlerin yanında sinir sistemine, derin kaslara ve ölçümlere bakan açık kaynak PT uygulaması. iPhone, iPad ve Apple Watch için.';
  return `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#bcd0fa"><title>${title}</title><meta name="description" content="${description}"><link rel="canonical" href="${origin}/"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:type" content="website"><meta property="og:url" content="${origin}/"><meta property="og:image" content="${origin}/paylas.png"><link rel="icon" href="/simge.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/simge.png"><link rel="preload" href="/fonts/outfit-latin.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/site.css"><script src="/cihaz.js"></script><script src="/site.js" defer></script></head>
<body><a class="atla" href="#icerik">İçeriğe geç</a>
<header class="ust"><div class="ic"><a class="marka" href="#icerik" aria-label="openPT, başa dön"><span>${pulse}</span>openPT</a><nav aria-label="Bölümler"><a href="#bakis">Neye bakar</a><a href="#ozellikler">Özellikler</a><a href="#veriler">Veriler</a></nav><a class="dugme kucuk" href="#kurulum">Kurulum</a></div></header>
<main id="icerik">
<section class="giris"><div class="ic"><h1>Kasların ötesine bakan PT uygulaması</h1><p>openPT programı ve setleri tutar. Bunların yanında sinir sistemine, derin kaslara ve ölçümlere bakar. Açık kaynak; iPhone, iPad ve Apple Watch için.</p><div class="dugmeler">${appStore ? store : ''}<a class="dugme${appStore ? ' acik' : ''}" href="#kurulum">Nasıl kurulur?</a>${appStore ? '' : store}</div></div>
<div class="sahne"><div class="telefonlar">${phone(screen('derin', 'Sağlık ekranı: son 7 günde çalışan altı derin kas grubu'), 'sol')}${phone(screen('agirlik', 'Squat ekranı: bar ve plakaların resmi, 55 kilo, 8 tekrar', 1104, ' fetchpriority="high"'), 'orta')}${phone(screen('gun', 'Danışanın kendi gününü kurduğu ekran'), 'sag')}</div><div class="deniz" aria-hidden="true"></div></div></section>

<section class="sinir" id="bakis"><div class="ic iki"><div><h2>Sinir sistemi de yorulur</h2><p>Kas hazır görünse de gece uyumamış, gergin bir vücut her zamanki kiloda zorlanabilir. openPT antrenmandan önce enerjini, uykunu, sakinliğini ve kaslarını sorar; dinlenme nabzını saatinden alır.</p><p>Setler arasında da nabzına bakar. İnmeden yeni seti başlatmanı önermez.</p><p class="not">openPT sinir sistemini doğrudan ölçmez. Uykuna, nabzına ve verdiğin cevaplara bakar.</p></div>
<div class="nabiz" data-nabiz><div class="nabiz-ust"><strong data-bpm>118</strong><span data-durum>Nabzın indi</span></div><canvas width="1040" height="240" aria-hidden="true"></canvas><button class="dugme acik" type="button" data-set>Bir set yap</button></div></div></section>

<section class="derin" id="derin"><div class="ic iki"><div class="derin-yazi"><h2>Derin kaslar gözden kaçmasın</h2><p>Aynada görünmeyen altı kas grubu eklemleri yerinde tutar. openPT son yedi günde her birine kaç set düştüğünü ayrı gösterir. Eksik kalanı koç da danışan da görür.</p></div>
<div class="kart"><div class="secim" role="group" aria-label="Kas görünümü" data-secim><button type="button" aria-pressed="false" data-yuz="dis">Dış kaslar</button><button type="button" aria-pressed="true" data-yuz="ic">Derin kaslar</button></div><div class="yuzler" data-yuzler="ic"><div class="yuz dis">${map}<p class="aciklama"><span class="kutu dolu"></span>Asıl çalışan<span class="kutu cizgili"></span>Yardımcı</p></div><ul class="yuz icte">${deep.map(([name, what, sets]) => `<li><b>${name}</b><span>${what}</span><i>${sets} set</i><em style="--k:${(sets / 7).toFixed(3)}"></em></li>`).join('')}</ul></div></div></div></section>

<section class="olcum" id="olcum"><div class="ic"><h2>Ölçüm hatası gelişme sayılmaz</h2><div class="iki"><div><p>Mezura her seferinde bir iki santim oynar. openPT hata payı bilinen ölçümlerde payı hesaba katar; içinde kalan değişime gelişme demez.</p><ul class="duz"><li><b>Vücut</b> Kilo, bel, kalça, kol ve bacak çevresi</li><li><b>Güç</b> Hareketin en iyi seti, gövde dayanıklılığı, otur kalk</li><li><b>Hareket</b> Squat, omuz ve ayak bileği açıklığı testleri</li><li><b>Kamera</b> Eklem açıları, yakında. Hesap telefonda yapılacak, görüntü telefondan çıkmayacak.</li></ul></div>
<div class="kart mezura" data-mezura><p class="mezura-ad">Bel çevresi</p><p class="mezura-deger"><strong data-cm>83</strong> cm</p><div class="cizelge" aria-hidden="true"><div class="pay"></div><div class="once"></div><div class="simdi" data-nokta></div></div><label><span>Son ölçümü değiştir</span><input type="range" min="78" max="90" step="1" value="83" data-kaydir></label><output data-sonuc>1 cm az. Ölçüm hatası içinde.</output><p class="mezura-not">Önceki ölçüm 84 cm, hata payı 2 cm.</p></div></div></div></section>

<section class="film" id="film"><div class="ic iki"><div><h2>Bugün bunu kaldırdım</h2><p>Antrenman bitince kaldırdığın toplam kilo kısa bir filme dönüşür. İstediğin sayfaları seç, videoyu paylaş ya da telefonuna kaydet. Nabzın ve ağrıların filmde görünmez.</p><div class="secenekler" role="group" aria-label="Kaldırılan şey" data-film>${lifts.map(([key, name, kg, line], i) => `<button type="button" aria-pressed="${i === 2}" data-ad="${key}" data-kg="${kg}" data-yazi="${line}">${name}</button>`).join('')}</div></div>
<div class="film-karesi"><video muted playsinline preload="none" poster="/film/fil.jpg" data-video aria-label="Uygulamadaki karakter seçilen şeyi başının üstüne kaldırıyor"></video><p><span>Bugün bunu kaldırdım</span><strong><span data-kilo>5.000</span> kilo</strong><span data-kadar>Bir fil kadar</span></p></div></div></section>

<section class="ozellikler" id="ozellikler"><div class="ic iki"><div><h2>Koç için</h2>${list(coach)}</div><div><h2>Danışan için</h2>${list(client)}</div></div></section>

<section class="veriler" id="veriler"><div class="ic"><h2>Kayıtlar koçun hesabında durur. Biz göremeyiz.</h2><div class="iki"><p>Danışanların adları, antrenmanları ve ölçümleri yalnız koçun kendi Convex hesabındadır. Uygulama oraya doğrudan bağlanır; araya bizim bir sunucumuz girmez.</p><p>Sağlıkla ilgili hiçbir şey danışan onaylamadan tutulmaz. Oluşturduğu videolar da yalnız kendi telefonunda kalır. Kodun tamamı açık, <a href="${REPO_URL}" target="_blank" rel="noopener noreferrer">GitHub’da okuyabilirsin</a>.</p></div></div></section>

<section class="kurulum" id="kurulum"><div class="ic"><div class="kurulum-bas"><h2>Koç bir kez kurar</h2><p>Bilgisayar gerekmez, hepsi telefonda biter. Danışanın hiçbir şey kurmaz; uygulamayı açıp kare kodunu okutur.</p></div>
<div class="adimlar"><ol>${steps.map(([name, text, image, alt], i) => `<li data-adim="${i}"${i ? '' : ' class="simdi"'}><div><h3>${name}</h3><p>${text}</p>${i ? '' : `<p class="magaza">${store}</p>`}</div>${phone(screen(image, alt, 1294, ' loading="lazy"'), 'uzun')}</li>`).join('')}</ol><div class="yapisik" aria-hidden="true">${phone(steps.map(([, , image], i) => `<img src="/ekran/${image}.webp" alt="" width="640" height="1294" loading="lazy"${i ? '' : ' class="simdi"'}>`).join(''), 'uzun')}</div></div></div></section>
</main>
<footer class="alt"><div class="ic"><h2>Programı sen yaz, gerisini openPT tutsun</h2><div class="dugmeler"><a class="dugme acik" href="#kurulum">Nasıl kurulur?</a>${store}</div><div class="alt-satir"><span class="marka"><span>${pulse}</span>openPT</span><a href="${REPO_URL}" target="_blank" rel="noopener noreferrer">GitHub</a><p>openPT teşhis koymaz, tedavi önermez.</p></div></div></footer>
</body></html>`;
}

/** Koç izin verince Convex buraya döner. Uygulama adresi sayfa açılmadan yakalar; bu yazı yalnız yakalayamazsa görünür. */
export const renderReturn = () => `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer"><meta name="robots" content="noindex"><title>openPT</title><link rel="icon" href="/simge.svg" type="image/svg+xml"><link rel="stylesheet" href="/site.css"></head>
<body><main class="donus"><h1>Uygulamaya dönülemedi</h1><p>Bu sayfayı kapat, openPT’yi telefonunda aç ve “Koç girişi”ne yeniden dokun.</p></main></body></html>`;

/** Program linkinin sayfası: kare kodu ve günleri gösterir. Program # sonrasında durur, siteye gelmez. */
export const renderProgram = () => `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="referrer" content="no-referrer"><meta name="robots" content="noindex"><title>openPT</title><link rel="icon" href="/simge.svg" type="image/svg+xml"><link rel="stylesheet" href="/site.css"><script src="/cihaz.js"></script><script type="module" src="/program-page.mjs"></script></head>
<body><main class="program"><a class="marka" href="/"><span>${pulse}</span>openPT</a><div id="program" aria-live="polite"></div></main></body></html>`;
