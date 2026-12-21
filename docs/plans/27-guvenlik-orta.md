# G27 Plan — Güvenlik Düzeltmeleri · Tur 3: ORTA

**Tarih:** 2026-08-18 · **Kart:** `docs/gorev-kartlari/G27-guvenlik-duzeltmeleri.md`
**Kaynak rapor:** `docs/audit/09-guvenlik-denetimi.md` · **Önceki turlar:** `docs/audit/27-guvenlik-kritik.md`, `docs/audit/27-guvenlik-yuksek.md`
**Dal:** `feat/g27-guvenlik-duzeltmeleri` (devam, uç `6e0c817`)
**Kapsam:** #6 (Turnstile), #8 (AI PII), #10 (`set_updated_at` search_path) + YÜKSEK turunun
devrettiği **[a]** (EF `reportError` `exception.value` ham mesaj). Bitince dur; DÜŞÜK turu onaya kalır.

---

## Faz 0 — Keşif (TAMAMLANDI)

1. **#8 BÜYÜK ÖLÇÜDE ZATEN KAPALI (rapor sonrası G26 işi):** `ai-assistant/gizle.ts`
   (`8dc7ab1` "G26 Gemini için redaksiyon + ad belirteci yardımcıları" — 09 denetiminden
   SONRA): `redakteEt()` IBAN→TCKN→telefon→e-posta maskesi (sıra kritik), `AD_BELIRTEC` +
   `belirtecCoz`. Serbest sohbet yolu `index.ts:478` **her mesajı** `redakteEt(m.text)`
   ile maskeleyerek modele gönderiyor; resmi-yazı amacı da redakteli (`:891`).
   `packages/shared/src/mask.ts` ikizi web'de; EF Deno sınırı gereği yerel kopya
   (ikiz-senkron test bekçisi mevcut). → Bu turda #8 işi: **kapsam doğrulaması +
   kanıtlı belgeleme**; yalnız "net kalıp" boşluğu çıkarsa dar düzeltme.
2. **#6:** Widget yalnız register'da (`register.tsx:37`, env yoksa render yok;
   `captchaToken` yalnız doluysa `signUp`'a geçer — güvenli/İNERT tasarım).
   **Login'de captcha desteği YOK** (`login.tsx`) — panel captcha'yı zorunlu kılarsa
   `signInWithPassword` captchaToken'sız KIRILIR. `saas-deploy.yml:35-41` env bloğunda
   `VITE_TURNSTILE_SITE_KEY` yok. `config.toml`'da captcha bölümü yok.
3. **#10:** `set_updated_at()` tanımı `20260727214711_platform.sql:129-131` —
   `set search_path` YOK (3 trigger: organizations/profiles/subscriptions).
   Emsaller (`handle_new_user:161-162`, `on_class_soft_delete`) sabitli. Prod advisor
   `function_search_path_mutable` İKİ fonksiyon listeliyor: `set_updated_at` **ve**
   `lottery_shuffle` (09 §6: lottery_shuffle pratik risk yok — DEFINER değil,
   anon/auth yetkisi yok; yine de advisor WARN veriyor). pgTAP `proconfig` search_path
   assert emsali: `64_uyari_rpc.sql:145-152`. Sıradaki test dosyası **77_**.
4. **[a]:** `_shared/sentry.ts:123-124` `exception.value = message` (ham
   `e.message`); `guvenliCtx` yalnız `extra`'yı süzer. **15 çağrı noktası** — hepsi
   `reportError` merkezinden geçiyor → tek yerde düzelir.

**Anti-kalıplar (YASAK):** prod'a uygulama yok (Actions + panel) · CI dosyasında yalnız
planlanan tek env satırı, deneme-yanılma yok · captcha kodu anahtar yokken İNERT kalmalı
(register'daki koşullu kalıp emsal; koşulsuz `captchaToken: undefined` EKLENMEZ —
`auth/api.ts:16-19` yorumu bağlayıcı) · `gizle.ts`/`mask.ts` ikiz-senkron bozulamaz ·
`reportError` çağrı imzaları değişmez (merkez düzeltme) · kapsam dışı refactor yok ·
yerel yeşil ≠ prod kapalı.

---

## Faz 1 — #10: search_path migration (Sonnet)

1. Migration `20260823120000_g27_search_path.sql`:
   `alter function public.set_updated_at() set search_path = public;`
   (+ K3 kabulünde `lottery_shuffle` için aynısı). `create or replace` YOK — `alter ... set`
   gövdeye ve ACL'e dokunmaz. GERİ ALMA: `alter function ... reset search_path;`
2. pgTAP `77_g27_search_path.sql`: `proconfig` assert'leri (emsal `64_uyari_rpc.sql:145-152`) —
   `set_updated_at` (+K3: `lottery_shuffle`) `search_path=public` sabitli.

## Faz 2 — [a]: reportError mesaj temizliği (Sonnet)

1. `_shared/sentry.ts` içinde `exception.value`'ya giren mesaj merkezî temizlikten geçer:
   net PII kalıpları (TCKN/telefon/IBAN/e-posta — `redakteEt` ile AYNI regex seti) maskelenir
   + makul uzunluk kırpması. Uygulama biçimi (yerel kopya vs `gizle.ts`'i `_shared`'a taşıma)
   Opus kartında netleşir; ikiz-senkron bekçisi ve 15 çağrı imzası korunur.
2. Doğrulama: temizlik fonksiyonuna birim test (EF tarafında test altyapısı neyse o;
   yoksa pgTAP-dışı hızlı Deno testi veya vitest'e taşınabilir saf fonksiyon — Opus karar verir).

## Faz 3 — #8: AI PII kapanış doğrulaması (Sonnet doğrular, Opus hükmeder)

1. Serbest sohbet yolunun TÜM metin girdilerinin `redakteEt`'ten geçtiğini uçtan uca izle
   (geçmiş mesajlar dahil — `:478` map'i); diğer aksiyonların veri-azaltma yaklaşımını
   satır kanıtlarıyla tablola.
2. `redakteEt` kalıplarının rapor beklentisini ("TCKN/telefon gibi net kalıplar") karşıladığını
   assert eden testin varlığını doğrula (ikiz-senkron bekçisi); eksik net-kalıp çıkarsa
   YALNIZ o kalıbı ekle (hem `gizle.ts` hem `mask.ts` — ikiz senkron).
3. Sonuç raporda "rapor sonrası G26'da kapandı — bu turda kanıtlandı" diliyle belgelenir.

## Faz 4 — #6: Turnstile tamamlama (Sonnet kod; 🔒 kullanıcı: hesap+panel)

1. **Login'e captcha desteği:** register'daki İNERT kalıbın birebiri — widget (env yoksa
   render yok) + `signInWithPassword`'e koşullu `captchaToken`. Amaç: panel captcha'yı
   zorunlu kıldığında girişin kırılmaması. Parola sıfırlama akışı da `resetPasswordForEmail`
   captcha istiyorsa aynı kalıpla ele alınır (envanterle netleşir; kapsam dışıysa raporda not).
2. **CI:** `saas-deploy.yml` env bloğuna tek satır: `VITE_TURNSTILE_SITE_KEY` (GitHub
   `vars`'tan). Anahtar tanımlı değilken build davranışı DEĞİŞMEZ (boş → widget yok).
3. **🔒 Kullanıcı adımları (rapora sıralı yazılır; SIRA KRİTİK):** (1) Cloudflare Turnstile
   site oluştur, site key + secret al → (2) GitHub repo `vars`'a `VITE_TURNSTILE_SITE_KEY`
   ekle → (3) deploy (widget'lar canlıda görünür, henüz zorunlu değil) → (4) Supabase panel →
   Auth → Bot and Abuse Protection → Turnstile secret ile captcha'yı AÇ. (4)'ü (3)'ten önce
   yapmak girişi kırar — raporda kalın uyarı.

## Faz 5 — Doğrulama + kapanış (Opus denetim, Fable rapor)

1. Tam pgTAP (beklenen 77 dosya) + vitest + build + lint + bundle (≤260; login widget'ı
   bundle'a girer — pay kontrol edilir, gerekirse lazy) + check:headers + dist `service_role` 0.
2. Salt-okunur prod teyitleri + kapanış-sonrası doğrulama listesi (advisor'da
   `function_search_path_mutable`'ın düşmesi vb.).
3. Opus inceleme → düzeltmeler → nihai onay → kapanış raporu `docs/audit/27-guvenlik-orta.md`
   + hafıza. DUR — DÜŞÜK turu (#11, #12, #13 + [b]) onaya kalır.

---

## Kullanıcı kararı (2026-08-18 — ONAYLANDI)

**K3 — `lottery_shuffle` search_path sabitlemesi: DAHİL.** Kullanıcı kararı: 09 raporu #10
yalnız `set_updated_at` derdi; §6 lottery_shuffle için "pratik etkisi yok" hükmü vermişti ama
prod advisor ikisini de WARN'lıyor. `alter function ... set search_path` davranışsız
sertleştirmedir, kura akışına dokunmaz, advisor tamamen temizlenir. Faz 1'e işlendi
(migration + pgTAP her iki fonksiyonu kapsar).

## Roller

Fable: plan + nihai rapor. Opus: kartlar + inceleme. Sonnet: kod/SQL. En çok 3 ajan.
Push/PR yok; prod'a uygulama yok.
