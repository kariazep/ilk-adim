# Rapor 101 — G101: Üst panel düğme görünürlüğü (iki tema)

Tarih: 2026-10-02 · Dal: `dev` (yerel; push kullanıcı talebiyle) · Yol: bounded (brainstorming) — spec/plan dosyası yok, tasarım sohbette onaylandı.
Yazar: Fable 5.1. Yürütme: `fable-opus-sonnet`, iki koşu (dosya yoluyla çağrıldı): ana koşu `wf_ccbbf944` (kabul tur 0; 4 ajan — Opus bölme, Sonnet-A, Sonnet-B, Opus denetim; ≈ 1,14 M token / 349 araç çağrısı / ≈ 51 dk) ve D-1 `wf_cbc491e8` (kabul tur 0; 3 ajan; ≈ 0,40 M token / 99 araç çağrısı / ≈ 20 dk). Kod commit'i: `c7868044`; D-1 commit'i: `51843515`. Bu rapor: docs commit'i.

## 1. Kapsam ve karar

Kullanıcı talebi (2026-10-02): "Rollerde üst panelde yer alan butonlar daha görünür hale getirilsin. Beyaz zeminde fark edilmiyorlar; hem gece hem gündüz teması için revize edilsin."

Keşif ve ölçüm (Fable; `kontrast.test.ts` ile aynı WCAG göreli parlaklık formülü):

- Okul üst çubuğu (`components/layout/topbar.tsx`, 5 düğme + `notification-bell.tsx` zil) ve platform üst şeridi (`components/layout/admin-shell.tsx`, 3 düğme) ikon düğmeleri `variant="ghost"` idi: kenarlık ve zemin yok. İkon rengi okunur (beyazda 8,04:1) ama düğme SINIRI algılanmıyordu.
- `secondary` kenarlığı `natural-border` (#DCEAE0) beyaz kartta 1,24:1; koyu `#22302A` koyu kartta 1,20:1 — WCAG 1.4.11 arayüz eşiği (3:1) çok altında. "+ Yeni" (`quick-actions.tsx`, `secondary`) bu yüzden görünmüyordu.
- Hover zemini `natural-hover` beyazla 1,15 / koyu 1,14.

| Soru | Kullanıcı yanıtı |
|---|---|
| Kapsam: yalnız üst panel (yeni `outline` varyantı) mı, tüm ikincil düğmeler mi | "Tüm ikincil düğmeler" — `secondary` kenarlığı uygulama genelinde güçlendi; yeni varyant açılmadı |
| "+ Yeni" nasıl görünsün | "Dolu yeşil (primary)" |
| Kampüs seçicinin kenarlığı da güçlensin mi | "Evet, güçlendir" — `SelectTrigger strong` |
| Tasarım + 18 dosyalık kapsam | "Onayla, koşuyu başlat" |

Tasarım kararı: yeni token `natural-border-strong` — açık `#748B7D` (= `natural-text-muted` #5D6F64 kanallarının ×1,25 ölçeklemesi; ton 143° korunur, G30 Faz 1 ×0,84 emsali) / koyu `#68786C` (= koyu `natural-text-muted` #8AA090 ×0,75). Ölçüm: açık beyaz kart 3,66 · sayfa zemini 3,46 · hover zemini 3,20; koyu kart 3,54 · zemin 3,96 · hover 3,11 · cream 3,31 (kayıt). `natural-border` / `natural-border-subtle` (alan, kart, tablo kenarlıkları) değişmedi — düğme kenarlığı güçlü, alan kenarlığı hafif (§9.4 md.15).

Alternatifler elendi: marka yeşili tonlu "chip" (`natural-accent-bg` + accent ikon) — sidebar'ın yeşiliyle yarışır, 5-6 yeşil kare üst çubuğu yorar; yalnız hover zemini tonlu dolgu — beyazla 1,15, sorunu çözmez.

## 2. Değişen dosyalar (18)

| Dosya | Değişiklik |
|---|---|
| `apps/web/src/styles/app.css` | `--color-natural-border-strong` `@theme` #748B7D ve `.dark` #68786C (türetme + ölçüm yorumları) |
| `apps/web/src/components/ui/button.tsx` | `secondary`: `border-natural-border` → `border-natural-border-strong`; kontrast yorumuna G101 paragrafı; diğer varyantlar aynen |
| `apps/web/src/components/ui/select.tsx` | `SelectTrigger strong?: boolean` cva varyantı; `compoundVariants` ile `error` her zaman kazanır (tailwind-merge `border-<renk>` tek grup, sonuncu kazanır — ölçüldü); `strong` destructure edilir (DOM'a sızmaz) |
| `apps/web/src/components/layout/topbar.tsx` | mobil menü, masaüstü menü, arama, yardım bağlantısı, profil → `secondary` (className/size/aria-label aynen) |
| `apps/web/src/components/layout/notification-bell.tsx` | zil → `secondary` |
| `apps/web/src/components/layout/quick-actions.tsx` | "+ Yeni" → `primary` |
| `apps/web/src/components/layout/admin-shell.tsx` | üst şerit mobil menü, arama, Çıkış → `secondary` |
| `apps/web/src/features/locations/components/kampus-secici.tsx` | `<SelectTrigger … strong>` |
| `apps/web/src/routes/dev/showcase/button-section.tsx` | kontrast notuna secondary cümlesi |
| `apps/web/src/routes/dev/showcase/form-section.tsx` | 5. Select kartı "Strong" (`id="select-strong"`) |
| `apps/web/src/routes/dev/showcase/tokens-section.tsx` | iki token girdisi; sayılar 78→79, 12→13, 65→66 |
| `apps/web/tests/kontrast.test.ts` | `describe('G101 …')` 6 oran kapısı (≥ 3 + `toBeCloseTo`) |
| `apps/web/tests/tokens.test.ts` | `colorTokenNames` + açık/koyu değer çapası |
| `apps/web/tests/ui/button.test.tsx` | secondary border-strong var / `border-natural-border` yok; ghost kenarlıksız |
| `apps/web/tests/ui/form-controls.test.tsx` | strong / strong+error / varsayılan + DOM sızıntısı (console.error casusu) |
| `apps/web/tests/ui/topbar-yardim.test.tsx` | 6 düğme border-strong; "+ Yeni" `bg-natural-sage` |
| `apps/web/tests/components/admin-shell.test.tsx` | 3 düğme border-strong |
| `teknik-mimari.md` | §9.2 Yüzey/metin satırı (yapısal çizgi 4 → 4), §9.3 Grup 1, §9.4 md.15, §19 satırı |

Değişmeyenler: `ghost`/`primary`/`danger`/`dangerSecondary` tanımları, Input/Textarea alan kenarlıkları, üst çubuk px sınıfları (G96-D2c 320 px düzeni), e2e spec'ler, `index.html`/`theme-init.js`.

Etki alanı: `variant="secondary"` 308 kullanım / 166 dosya — yalnız görünüm (kenarlık tonu) değişti, kod değişmedi.

## 3. Koşular

| Koşu | Durum | Not |
|---|---|---|
| `wf_ccbbf944` (ana) | kabul tur 0 | Bölme: Sonnet-A 13 yol (bileşen + tüketiciler + bileşen testleri), Sonnet-B 5 yol (token + bekçiler + belge). Bölme notu 4 627 karakter: planın 4 sayı/yol kusurunu düzeltti ("üçüncü örnek" aslında 5. kart; audit-katalog test yolu `tests/shared/…`; K12 tabanı 320 değil 346; tokens-section paragraf sayıları 78/65 → 79/66), tailwind-merge kenarlık grubu tuzağını ölçüp karta yazdı, 320 px statik genişlik modeli (278 ≤ 288, pay ≈ 10 px). Denetçi 27 komut koştu: tsc 0, 10 kapı dosyası 359/359, tam vitest 480/8 558, Tailwind derleyicisiyle iki yeni sınıfın üretimi, cva mutasyon kanıtı (compoundVariants silinince strong+error yanlış), `tablo-tara.js` 624 satır çıkış 0. Devir yok, Fable bulgusu yok. |
| `wf_cbc491e8` (D-1) | kabul tur 0 | Tek parça (Sonnet-A, yalnız `app.css`). Bölme Opus'u değişikliği scratchpad kopyasında prova etti (CRLF korunumu, beklenen hunk `@@ -672 +672,2 @@`, blob özeti), kartı Edit aracına kilitledi (sed/heredoc/PowerShell yazımı yasak — Türkçe karakter ve CRLF bozulur). Denetçi 30 komut: yorumsuz özdeşlik iki ayrıştırıcıyla, 6 app.css bekçisi (kontrast, tokens, paritesi, odak-halkasi, firebase, sms) yeşil, tsc 0. Bulgu yok. Ortam dersi: Git Bash'te `grep -U -c $'\r$'` karışık satır sonunu yakalamıyor; EOL kanıtı `git ls-files --eol` ya da bayt sayımıyla alınır. |

## 4. Denetim bulguları

| # | Koşu | Gideren | Ciddiyet | Bulgu | Sonuç |
|---|---|---|---|---|---|
| 1 | ana, tur 0 | sonnet (B) | düşük | `app.css` `.dark` G101 yorumu koyu `natural-cream` 3,31 ölçümünü "(kontrast.test.ts G101)" atfıyla veriyordu; o describe cream'i ölçmüyor (değer doğru: 3,306). | Ret nedeni değil; D-1 koşusunda (`wf_cbc491e8`, kabul tur 0) satır ikiye bölündü: "natural-hover 3.11 (kontrast.test.ts G101 — üçü kapılı); natural-cream 3.31 yalnız ölçüm kaydı, testte DEĞİL." Fable kusuru: yorum metnini plan dikte etmişti, atıf doğrulanmadan yazıldı. |

Opus'un "Fable'a açık kalanlar" listesi (bulgu değil): (a) 320/360 px e2e kapısı — Fable koştu, §5; (b) üst çubukta olmayan 4 `ghost` düğme (alt gezinme, komut kutusu, platform duyuru şeridi ×2) ve diğer araç çubuğu Select'leri kapsam dışı kaldı — §8.

`kartDisiYonlendirilen`: boş (devir yok). `fableBulgulari`: boş.

## 5. Kapılar (Fable)

| Kapı | Sonuç |
|---|---|
| `npx tsc --noEmit` | 0 hata |
| `npx vitest run` (tüm paket) | 480 dosya / 8 558 test yeşil (G100 tabanı 8 545 + 13) |
| `npm run build` | yeşil; `check:bundle` 243,29 / 260 KB |
| `npm run lint` | yeşil |
| e2e `yardim-merkezi.spec` + `komut-kutusu.spec` (üst çubuk; 320/360/1280 çakışma ve genişlik bekçileri dahil) | 14/14, 46 s |
| `db reset` → tam e2e (33 spec) | 49/49, 4,2 dk; teardown 32 okul / 47 hesap sildi |
| Görsel tur (Playwright MCP, `vite preview` 4173, demo yönetici) | Açık 1280: kenarlık `rgb(116,139,125)` = #748B7D, "+ Yeni" `rgb(18,161,80)` dolu; koyu 1280: kenarlık `rgb(104,120,108)` = #68786C, zemin #16211B; 320 px iki tema: 6 düğme, 0 çakışma, 0 taşma (sağ kenar 295/320). Görüntüler `.playwright-mcp/g101-topbar-{acik,koyu}-{1280,320}.png` (gitignore). |

Platform üst şeridi (`AdminShell`) görsel tura girmedi (platform admin girişi MFA ister); değişiklik aynı türde (ghost → secondary) ve `admin-shell.test.tsx` bekçisiyle kilitli.

🔒 Kullanıcı adımları: deploy kararı (toplu push politikası); canlıda iki temada üst çubuk + bir form ekranındaki ikincil düğmelere göz; platform panelinde üst şerit (menü, arama, Çıkış) göz kontrolü.

## 6. Dersler

- `transition-colors` taşıyan öğede sınıf değişiminin hemen ardından `getComputedStyle` eski değeri verir (geçiş başlangıcı); ölçüm ≥ geçiş süresi kadar beklenerek alınır (burada 600 ms).
- Yerel `db reset` sürerken açık tarayıcı oturumu 503/hata ekranı görür — görsel tur önce, sıfırlama + e2e sonra sıralanır.
- tailwind-merge'de her `border-<renk>` sınıfı tek çakışma grubudur ve sonuncu kazanır: `error` gibi öncelikli durumlar cva `compoundVariants` ile açıkça kurulur, sınıf sırasına güvenilmez.
- Plan sayıları (kart sayısı, test yolu, taban test sayısı) komut koşularak yazılmalı; Opus bölme notu bu kez üçünü de düzeltti — kusur Fable'da.
- Fable'ın dikte ettiği yorum metnindeki her ölçüm atfı, atfedilen testin gerçekten o değeri ölçtüğü doğrulanarak yazılır.

## 7. Kapsam dışı bulgular

- `components/layout` içinde üst çubukta olmayan 4 `ghost` düğme: `alt-gezinme.tsx` (veli alt menü), `komut-kutusu.tsx`, `platform-duyuru-seridi.tsx` ×2 — talep üst panelle sınırlıydı; istenirse ayrı iş.
- Araç çubuğu dışındaki Select'ler `natural-border`da kaldı (§9.4 md.15 kuralı gereği alan kenarlığı); başka bir araç çubuğu Select'i çıkarsa `strong` alır.
- Yerel Docker'da `supabase_vector_anaokulu` konteyneri yeniden başlatma döngüsünde görüldü (`docker ps`: "Restarting"); e2e ve uygulama etkilenmedi, altyapı notu.

## 8. Kapanış sonrası D-2 — kapsam dışı devirler (2026-10-02)

Kullanıcı: "Kapsam dışı bulguları çözelim." İki karar sorusu: `vector` için "Analytics'i kapat"; düğme planı "Onayla". Koşu `wf_61499345` (kabul tur 0; 4 ajan — Opus bölme, Sonnet-A, Sonnet-B, Opus denetim; ≈ 0,68 M token / 222 araç çağrısı / ≈ 35 dk). Commit `65f855eb`.

| Kalem | Karar / değişiklik |
|---|---|
| Duyuru şeridi "Kapat" ve "N duyuru daha" (`platform-duyuru-seridi.tsx`) | `ghost` → `secondary` sm — aynı konumdaki destek oturumu şeridi zaten `secondary` sm; yan yana tutarsızlık giderildi. Bekçi: `platform-duyuru-seridi.test.tsx` 24. test (iki düğmede `border-natural-border-strong` + `h-8`; kırmızı → yeşil kanıtı Opus'ta yeniden üretildi). |
| Veli alt gezinme "Menü" (`alt-gezinme.tsx`) ve komut kutusu sonuç satırları (`komut-kutusu.tsx`) | `ghost` KALIR (kullanıcı kararı): biri sekme çubuğu durağı (4 kardeş `Link` ile aynı dil), öbürü liste satırı (aktif satır vurgusu). Kural `teknik-mimari.md` §9.4 md.15'e "`components/layout/` altında ghost istisnası" olarak yazıldı; §19 G101 satırına D-2 eki. |
| `supabase_vector_anaokulu` restart döngüsü | Kök neden: konteyner `DOCKER_HOST=http://host.docker.internal:2375`; Docker Desktop'ta "Expose daemon on tcp://localhost:2375 without TLS" kapalı → `docker_logs` kaynağı "Connection refused" (os 111) → 1404 yeniden başlatma. Çözüm (kullanıcı kararı): `supabase/config.toml` `[analytics] enabled = false` (gerekçe yorumu dosyada); analytics yalnız yerel Studio Logs'u besliyordu. CI/e2e/pgTAP bağımlılığı yok (iş akışları analytics/logflare/54327 anmıyor). |

Denetim: ret nedeni yok; 2 düşük Fable bulgusu — (1) plan D2-K3 ölçütündeki `grep -A3` penceresi `backend` satırını göstermiyordu (bölme Opus'u `-A4` ile düzeltti; ders: grep penceresi beklenen tüm satırları kapsamalı) · (2) ortam adımı: yığın yeniden başlatılmalı. Devir yok.

Kapılar (Fable): tsc 0 · vitest (şerit + admin-shell + layout) 115/115, Opus tam süit 480/8 559 · build + bundle 243,32/260 KB · lint 0 · `supabase stop` + `start` (analytics kapalı: `vector`/`analytics` konteyneri yok) · `db reset` → pgTAP 142/6 840 PASS → tam e2e 49/49 (4,6 dk) · görsel doğrulama (Fable'ın scratchpad betiği: platform yetkilisi + TOTP, 3 geçici duyuru, iki kabukta iki tema; sonra silindi): platform üst şeridi arama/Çıkış/mobil menü ve duyuru şeridi Kapat / "1 duyuru daha" kenarlığı açık `rgb(116,139,125)` / koyu `rgb(104,120,108)`, şerit düğmeleri 32 px (sm). Görüntüler `.playwright-mcp/g101d2-*.png` (gitignore). Bu doğrulama §5'teki "platform üst şeridi görsel tura girmedi" borcunu da kapattı.

Ders: toplu PostgREST insert'inde her satır AYNI anahtar kümesini taşır (`PGRST102 All object keys must match`) — isteğe bağlı kolon `null` ile açıkça yazılır.
