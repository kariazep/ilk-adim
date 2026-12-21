# Rapor 102 — G102: HTTPS ve güvenli taşıma uyumu

Tarih: 2026-10-04 (onay ve koşu 2026-10-03) · Dal: `dev` (yerel; push kullanıcı talebiyle) · Yol: bounded (brainstorming) — spec/plan dosyası yok, tasarım sohbette onaylandı.
Yazar: Fable 5.1. Yürütme: `fable-opus-sonnet`, tek koşu `wf_89d683e0` (dosya yoluyla çağrıldı; kabul tur 0; 4 ajan — Opus bölme, Sonnet-A, Sonnet-B, Opus denetim; ≈ 0,99 M token / 216 araç çağrısı / ≈ 51 dk). Kod commit'i: `c61a6776`. Bu rapor: docs commit'i.

## 1. Kapsam ve karar

Kullanıcı talebi (2026-10-03): "Uygulama, HTTPS kurallarına uyacak şekilde düzenlensin."

### 1.1 Keşif ölçümleri (Fable)

| Konu | Ölçüm | Sonuç |
|---|---|---|
| Düz HTTP isteği | `curl -sI http://ilkadimportal.netlify.app/` | `301 Moved Permanently`, `Location: https://ilkadimportal.netlify.app/` — uyumlu |
| HSTS (canlı) | `curl -sI https://ilkadimportal.netlify.app/` | `max-age=31536000; includeSubDomains; preload` (`preload` ekini Netlify koyuyordu; kaynak dosyada yoktu) |
| Kodda düz adres | `grep -rn "http://"` — `apps/web/src`, `packages/shared`, `supabase/functions`, `apps/web/e2e` | 26 geçiş; 18'i `localhost` / `127.0.0.1`; kalan 8'i yorum (`kong`, host'suz `http://`), lisans metni ve SVG `xmlns` ad alanı. Ağ adresi olarak düz `http://` YOK |
| E-posta bağlantıları | `emails/*.html`, `trial-emails/sablon.ts` | yalnız şablon değişkeni (`{{ .ConfirmationURL }}`, `{{ .YukseltmeURL }}`); sabit adres yok |
| Çerez / service worker | `document.cookie`, `serviceWorker` taraması | yok (oturum `Authorization` başlığıyla taşınır) |
| CORS izin listesi | `supabase/functions/_shared/cors.ts` | canlı adres `https://`; `http://localhost:5173` yalnız yerel geliştirme |

### 1.2 İki canlı kusur (Chromium deneyi)

Deney: yerel sunucuda (`127.0.0.1:8765`) `<meta http-equiv="Content-Security-Policy">` taşıyan üç sayfa, Playwright Chromium.

| # | Sayfanın CSP'si | Deneme | Sonuç |
|---|---|---|---|
| 1 | `connect-src https://*.supabase.co` | `new WebSocket('wss://abc.supabase.co/realtime/v1/websocket')` | Konsol: `Connecting to 'wss://…' violates the following Content Security Policy directive: "connect-src https://*.supabase.co". The action has been blocked.` `readyState` 3 (kapalı) |
| 2 | `connect-src https://*.supabase.co wss://*.supabase.co` | aynı çağrı | CSP hatası yok, `readyState` 0 (bağlanıyor) |
| 3 | canlı CSP'nin tamamı | `<video src="https://abc.supabase.co/storage/v1/object/sign/…mp4">` ve aynı adresten `<img>` | Konsol: `Loading media from … violates … "default-src 'self'". Note that 'media-src' was not explicitly set`. `<img>` CSP'ye takılmadı |

Sonuç: canlıda (a) Supabase Realtime hiç bağlanmıyordu — `features/messages/use-messages-realtime.ts` (mesajlar) ve `features/platform-duyuru/use-platform-duyuru-realtime.ts` (platform duyuru şeridi); (b) veli ve öğretmen galerisindeki videolar oynamıyordu (`galeri-karti.tsx`, `galeri-sekmesi.tsx`; kaynak `manage-media` EF `sign-view` imzalı adresi). Fotoğraflar `img-src` sayesinde çalışıyordu.

İki kusur da "yalnız HTTPS" kuralının eksik uygulanmasıdır: CSP yalnız `https:` kaynak tanıyordu; güvenli WebSocket şeması `wss:` ve ayrı bir directive olan `media-src` unutulmuştu. Ölçüm Chromium'da yapıldı; CSP belirtimi diğer tarayıcılarda da aynı eşlemeyi tanımlar.

### 1.3 Onay

| Soru | Kullanıcı yanıtı |
|---|---|
| G102 kapsamı | "Onay — tam kapsam, başlat (Recommended)": iki canlı kusur + `upgrade-insecure-requests` + `preload` + CI ve deploy kapıları + bekçi testi + §12.4 |

Önerilmeyen ve kapsam dışı bırakılan: `Cross-Origin-*` başlıkları ve `form-action` (HTTPS kuralı değil, ayrı iş).

## 2. Değişen dosyalar (5 kod commit'inde, 2 docs commit'inde)

| Dosya | Değişiklik |
|---|---|
| `apps/web/public/_headers` | `/*` bloğu: HSTS'e `preload`; CSP'ye `upgrade-insecure-requests`, `media-src 'self' https://*.supabase.co`, connect-src'e `wss://*.supabase.co`; başlık yorumuna G102 paragrafı. Diğer dört başlık ve önbellek blokları aynen |
| `apps/web/scripts/check-security-headers.mjs` | Yedi yeni zorunluluk: HSTS `max-age` ≥ 31536000, `includeSubDomains`, `preload`; CSP `upgrade-insecure-requests`, connect-src'de `wss://*.supabase.co`, `media-src`'de `https://*.supabase.co`, hiçbir yerde `http:` / `ws:` şeması yok. Yeni `cspDirective` yardımcısı directive ADIYLA ölçer. Yalnız Node yerleşikleri |
| `.github/workflows/saas-deploy.yml` | `npm ci` ile build arasına `VITE_SUPABASE_URL https denetimi (G102)` adımı (yalnız ekleme, 11 satır) |
| `apps/web/tests/https-guard.test.ts` | YENİ, 280 satır, 9 test: ürün kodu düz adres taraması (3 kapsam), `index.html`, `_headers` HSTS, `_headers` CSP, kapsama özdenetimi, iki öz-test |
| `teknik-mimari.md` | §12.4 kanonik `_headers` bloğu kaynakla birebir + REVİZYON 2026-10-03 paragrafı + `check:headers` zorunlu set cümlesi (Sonnet-B, kod commit'i); §12.2 deploy adımı cümlesi + §19 satırı (Fable, docs commit'i) |
| `docs/audit/102-https-uyumu.md` | bu rapor (docs commit'i) |

Değişmeyenler: `index.html`, `apps/web/netlify.toml`, `apps/web/src/**`, `supabase/**`, e2e spec'leri, `saas-ci.yml`, `saas-e2e.yml`, `package.json` (yeni bağımlılık yok).

`/*` bloğunun yeni iki satırı:

```
  Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
  Content-Security-Policy: default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; upgrade-insecure-requests; img-src 'self' data: blob: https://*.supabase.co; media-src 'self' https://*.supabase.co; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.ingest.de.sentry.io; script-src 'self' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; font-src 'self' data:; frame-src https://challenges.cloudflare.com;
```

Mevcut hiçbir kaynak gevşetilmedi: `'unsafe-eval'`, `http:` / `ws:` şeması, `*`, çıplak `https:` / `wss:` kaynağı ve `media-src`'e `blob:` eklenmedi.

## 3. Koşu

| Koşu | Durum | Not |
|---|---|---|
| `wf_89d683e0` | kabul tur 0 | Bölme: A = `_headers` + kapı betiği + deploy iş akışı; B = bekçi testi + §12.4. Devir yok (`kartDisiYonlendirilen` boş), betik bulgusu yok. Sonnet-A üç CRLF dosyayı bayt düzeyinde düzenledi (`sed -i` yalnız `dist` sınama kopyasında). Bölme Opus'u, B sonucunu A'nın zamanlamasından bağımsız kanıtlayabilsin diye bir başlık öz-testi ekledi |

Bölme notlarından:

- **Plan düzeltmesi (Fable plan kusuru).** Planın bekçi izin listesi yalnız beş yerel hostu sayıyordu; `apps/web/src/styles/app.css` satır 591, 620 ve 807'deki SVG data-URI'leri `xmlns='http://www.w3.org/2000/svg'` taşıyor. Plan olduğu gibi uygulansaydı test `apps/web/src` kapsamında kırmızı olurdu; `apps/web/src/**` yasaktı ve adresi `https` yapmak SVG'yi bozar. Bölme Opus'u karta dar istisna yazdı: yalnız tam `http://www.w3.org/2000/svg` ve `http://www.w3.org/1999/xlink` dizgeleri izinli, başka her `www.w3.org` yolu ihlal. Gerekçe: ad alanı adı ağ adresi değildir, tarayıcı onu hiç istemez.
- **Sayı düzeltmesi.** Öz-test durumları 7 geçer / 4 yakalar oldu (plan 6 / 2 diyordu); koşan test sayısı 9.
- **Taban ölçüm.** G102 öncesi kapı, kusurlu CSP için BAŞARILI (çıkış 0) veriyordu. Denetçi bunu eski betik + eski `_headers` ile ayrıca tekrarladı (13 ✓). Kör nokta kanıtı budur.
- **Satır sonu ölçümleri (bu makine, Git Bash).** GNU grep satır sonundaki CR karakterini görmez; CR sayımı `tr -cd '\r' < dosya` çıktısının `wc -c` ile sayılmasıyla yapılır. `sed -i` CRLF dosyanın tamamını LF'e çevirir (60 CR → 0, scratch kopyada ölçüldü).

## 4. Denetim bulguları

| # | Gideren | Ciddiyet | Bulgu | Sonuç |
|---|---|---|---|---|
| 1 | fable | düşük | §12.2 deploy adım sırasını anlatıyor; yeni https denetimi adımı orada geçmiyordu. Plan §12.4 dışını Sonnet'e yasaklamıştı | Docs commit'inde §12.2'ye REVİZYON 2026-10-03 (G102) cümlesi eklendi |
| 2 | fable | düşük | HSTS artık kaynakta `includeSubDomains; preload` taşıyor. Özel alan adı bağlandığında aynı başlık o alan adına da uygulanır; hstspreload.org başvurusu yapılırsa ana alan adı ve TÜM alt alan adları yalnız-HTTPS olur, geri alınması aylar sürer | §8 madde 5 (🔒 kullanıcı); alan adı bağlanmadan önce hatırlatılır |

Ret nedeni bulgu yok. Denetçinin kendi koştukları: `tsc --noEmit` 0 · vitest `https-guard` + `firebase-guard` 15/15 · eslint 0 · `npm run build` 0 · `npm run check:headers` BAŞARILI (yedi yeni ✓) · kapı mutasyonları (a)–(f) altısı da çıkış 1, mesajlar ilgili niteliği adlandırıyor · deploy adımı gövdesi dosyadan çıkarılıp beş değerde koşuldu (`http://` → 1, `https://` → 0, boş → 1, tanımsız → 1, büyük harfli `HTTPS://` → 1) · PyYAML 6.0.3 ile iş akışı ayrıştırıldı (8 adım; sıra `npm ci` → https denetimi → build) · bekçi mutasyonu (`src/__g102_mutasyon.ts`) kırmızı, silinince yeşil · sahiplik `git diff --name-only` ile doğrulandı (5 yol, hepsi kartlarda).

## 5. Kapılar (Fable, kod commit'inden önce)

| Kapı | Sonuç |
|---|---|
| `npm run build` | çıkış 0 (yalnız önceden var olan exceljs > 500 kB parça uyarısı) |
| `npm run check:headers` | BAŞARILI; güvenlik başlıkları bölümünde 16 ✓ (7'si yeni) + kaynak haritası 1 ✓ + önbellek 3 ✓ |
| `npm run lint` | çıkış 0 |
| `npx vitest run` (tam süit) | 481 dosya / 8 568 test geçti |

e2e KOŞULMADI. Gerekçe: uygulama kodu değişmedi; e2e'nin `vite preview` sunucusu `_headers` dosyasını uygulamaz, yani e2e bu değişikliği göremez. Değişikliğin canlı etkisi deploy sonrası dumanla ölçülür (§8).

## 6. Dersler

1. **e2e CSP'yi görmez.** `vite preview` `_headers` dosyasını uygulamaz. CSP'ye dokunan ya da yeni kaynak türü getiren iş (WebSocket, video, iframe, worker) kaynak bekçisi ve kapıyla ölçülür, deploy sonrası oturumlu dumanla doğrulanır.
2. **Kapı host adını değil directive ve şemayı ölçer.** Eski kontrol `connect-src[^;]*supabase\.co` idi; `https://` kaynağıyla da geçiyordu ve `wss://` eksikliğini göremedi.
3. **CSP şema eşlemesi.** `https:` kaynağı `wss:` bağlantısını geçirmez. `media-src`, `worker-src`, `frame-src` ayrı directive'lerdir; yoksa `default-src`e düşerler.
4. **Kimliksiz duman yetmez.** Realtime ve galeri oturum ister; iki kusur bu özellikler canlıya çıktığından beri vardı ve hiçbir duman onları ölçmedi. Oturumlu duman listesine "konsolda Content Security Policy hatası yok" maddesi girer.
5. **Bekçi izin listesi ölçülerek yazılır.** İzin listesi plana yazılmadan önce tarama komutu hedef kapsamda koşulur (`xmlns` ad alanı öngörülmedi). "Plan sayıları komut koşularak yazılır" dersinin tekrarı.
6. **Git Bash satır sonu tuzakları.** `sed -i` CRLF dosyayı LF'e çevirir; GNU grep CR karakterini görmez.

## 7. Kapsam dışı bulgular

| # | Bulgu | Durum |
|---|---|---|
| 1 | `saas-deploy.yml` `check:headers` koşmuyor (yalnız `saas-ci.yml`). Deploy aynı kaynaktan build ettiği için risk düşük | Aday iş: deploy'da build sonrası `npm run check:headers` |
| 2 | Canlı Supabase Auth yönlendirme listesinde `http://localhost:5173/**` duruyor (teknik-mimari'deki Auth ayar tablosu, "Redirect URLs" satırı). Yerel geliştirme yerel Supabase kullanır; canlı projede bu giriş gereksiz | 🔒 öneri, §8 madde 4 |
| 3 | `docs/audit/09` Alan 6 notu "HTTP → HTTPS yönlendirmesi ayrıca doğrulanmadı" | Bu raporla kapandı: 301 ölçüldü (§1.1) |
| 4 | `.env.example` bekçi kapsamı dışında (Vite `.env.*` dosya koruması `?raw` okumayı engeller) | Elle bakıldı: yalnız `http://127.0.0.1:54321` (yerel) |
| 5 | Bölme notundaki "PyYAML yok" tabanı yanlıştı; denetçi PyYAML 6.0.3 buldu | Bilgi: iş akışı dosyası değişen işlerde YAML doğrulaması `python` ile yapılabilir |

## 8. 🔒 Kullanıcı adımları ve deploy sonrası duman

1. **Yayın kararı.** Değişiklik `dev` dalında yereldir; canlı site push + PR + merge sonrasında değişir. İki kusur bugün canlıda sürdüğü için erken yayın önerilir (talep: "şimdi push et", ardından "canlıya çık").
2. **Kimliksiz duman (Fable, deploy sonrası).**
   ```
   curl -sI http://ilkadimportal.netlify.app/ | head -3
   curl -sI https://ilkadimportal.netlify.app/ | grep -i -E "strict-transport|content-security"
   ```
   Beklenen: 301 + `Location: https://…`; HSTS'te `preload`; CSP'de `wss://*.supabase.co`, `media-src`, `upgrade-insecure-requests`.
3. **Oturumlu duman (kullanıcı).** Tarayıcıda F12 → Console açıkken:
   - İki ayrı tarayıcıda iki hesapla Mesajlar ekranı: biri mesaj gönderir, öteki sayfayı yenilemeden görür.
   - Veli ya da öğretmen portalı → Galeri: bir video oynar.
   - Platform panelinden duyuru yayınlanır; açık bir okul oturumunda şerit yenilemeden belirir.
   - Konsolda "Content Security Policy" içeren hata satırı yoktur.
4. **Supabase Auth yönlendirme temizliği (öneri).** Supabase Dashboard → canlı proje → Authentication → URL Configuration → Redirect URLs → `http://localhost:5173/**` satırı silinir → Save.
5. **Özel alan adı bağlanırken.** Netlify → Domain management → HTTPS → "Force HTTPS" açık olmalı. HSTS `includeSubDomains; preload` yeni alan adına da uygulanır: hstspreload.org başvurusu, o alan adının TÜM alt alan adları HTTPS sunmadan YAPILMAZ (geri alınması aylar sürer). Başvuru yapılmadığı sürece `preload` sözcüğü tek başına bir etki doğurmaz.
