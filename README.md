# Open Moves sitesi

Open Moves'un tanıtım ve kurulum sayfası. Tek sayfa, bağımlılığı yok.

- `src/home.html`: ana sayfa ve metinleri. Türkçesi içinde, İngilizcesi `data-en` özniteliğinde.
- `public/site.js`, `public/site.css`: kaydırma, bölümler ve görünüm. `public/figure.js`: WebGL ile çizilen üç boyutlu beden. `public/screens.js`: uygulama ekranlarının hareketli çizimi, örnek kişilerle. `public/atlas.js`: vücut haritası.
- `public/data`: beden ve hareket verileri, sayfadaki kare kod (`qr.json`). `public/img`: ekranlar, kapaklar, kaldırma videoları.
- `src/page.mjs`: ana sayfayı, `/convex` ve `/p` sayfalarını üretir. `src/program.css` bu ikisinin görünümüdür.
- `src/cihaz.js`: `/p` sayfasında “Open Moves’da aç” düğmesini yalnız telefonda gösterir.
- `public/.well-known` ve `/convex`: koç Convex'te izin verince telefondaki uygulamaya bu adresten döner.
- `public/moves.txt`, `public/moves.json`: yapay zekanın okuduğu hareket listesi. Elle yazılmaz; uygulamada `MOVE_LIST_OUT=<bu depo>/public swift test --filter moveList` üretir. Menüde, haritada ve aramada yoktur.
- `/p` (`src/program.mjs`, `src/program-page.mjs`): yapay zekanın verdiği program linkinin kare kodu. Program `#` sonrasında durur, siteye gelmez. `src/qrcode.mjs`: qrcode-generator 2.0.4 (MIT).
- `src/agent-files.mjs`: yapay zekaların siteyi bulması için derlemede üretilen dosyalar: `/index.md` (ana sayfanın markdown hali, `Accept: text/markdown` isteyene `/` adresinden de gider), `/llms.txt`, `/robots.txt`, `/.well-known/ai-catalog.json` ve `/.well-known/agent-skills`. Burada yalnız gerçekten var olan şeyler duyurulur.
- `src/agent-tools.mjs`: tarayıcıdaki yapay zekaya hareket arama ve program linki kurma araçları (WebMCP). Sayfada çalışır, bir şey göndermez.
- `public/fonts`: Inter (OFL).

Node.js 22 ya da yenisiyle:

```bash
npm run dev     # http://localhost:4173
npm run check   # testler ve derleme (dist/)
```

Vercel: Framework Other, Build Command `npm run build`, Output Directory `dist`. Site https://openmoves.vercel.app adresinde. https://axon-fit.vercel.app aynı siteyi açar ve kapatılmaz: uygulama ve eski program linkleri onu kullanır. Bu projeye sır ya da danışan verisi konmaz.
