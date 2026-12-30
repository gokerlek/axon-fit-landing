# Open Moves sitesi

Open Moves'un tanıtım ve kurulum sayfası. Tek sayfa, bağımlılığı yok.

- `src/page.mjs`: metinler ve sayfa. Uygulama yayınlanınca App Store adresi `APP_STORE_URL`'ye yazılır; Mac DMG'sinin adresi `MAC_APP_URL`'ye; boşken "yakında" görünür.
- `src/cihaz.js`: indirme yazısını cihaza göre seçer. iPhone ve iPad App Store'a, yalnız Mac DMG'ye gider.
- `public/.well-known` ve `/convex`: koç Convex'te izin verince telefondaki uygulamaya bu adresten döner.
- `public/moves.txt`, `public/moves.json`: yapay zekanın okuduğu hareket listesi. Elle yazılmaz; uygulamada `MOVE_LIST_OUT=<bu depo>/public swift test --filter moveList` üretir. Menüde, haritada ve aramada yoktur.
- `/p` (`src/program.mjs`, `src/program-page.mjs`): yapay zekanın verdiği program linkinin kare kodu. Program `#` sonrasında durur, siteye gelmez. `src/qrcode.mjs`: qrcode-generator 2.0.4 (MIT).
- `src/site.css`, `src/site.js`: görünüm ve etkileşimler.
- `src/kaslar.json`: uygulamadaki vücut haritasının çizimleri.
- `public/ekran`: uygulamadan alınmış gerçek ekranlar. `public/film`: uygulamadaki kaldırma videoları.

Node.js 22 ya da yenisiyle:

```bash
npm run dev     # http://localhost:4173
npm run check   # testler ve derleme (dist/)
```

Vercel: Framework Other, Build Command `npm run build`, Output Directory `dist`. Site https://openmoves.vercel.app adresinde. https://axon-fit.vercel.app aynı siteyi açar ve kapatılmaz: uygulama ve eski program linkleri onu kullanır. Bu projeye sır ya da danışan verisi konmaz.
