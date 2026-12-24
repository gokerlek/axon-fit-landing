# openPT sitesi

openPT'nin tanıtım ve kurulum sayfası. Tek sayfa, bağımlılığı yok.

- `src/page.mjs`: metinler ve sayfa. Uygulama yayınlanınca App Store adresi `APP_STORE_URL`'ye yazılır; boşken "App Store'da yakında" görünür.
- `src/site.css`, `src/site.js`: görünüm ve etkileşimler.
- `src/kaslar.json`: uygulamadaki vücut haritasının çizimleri.
- `public/ekran`: uygulamadan alınmış gerçek ekranlar. `public/film`: uygulamadaki kaldırma videoları.

Node.js 22 ya da yenisiyle:

```bash
npm run dev     # http://localhost:4173
npm run check   # testler ve derleme (dist/)
```

Vercel: Framework Other, Build Command `npm run build`, Output Directory `dist`. `SITE_URL` verilmezse Vercel'in yayın adresi kullanılır. Bu projeye sır ya da danışan verisi konmaz.
