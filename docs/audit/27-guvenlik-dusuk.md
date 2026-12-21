# G27 · Güvenlik Düzeltmeleri — Tur 4: DÜŞÜK — Kapanış Raporu + SERİ KAPANIŞI

**Tarih:** 2026-08-18 · **Dal:** `feat/g27-guvenlik-duzeltmeleri` (bu tur: `1638b31` → `0d7278b`, 14 commit)
**Kaynak rapor:** `docs/audit/09-guvenlik-denetimi.md` · **Plan:** `docs/plans/27-guvenlik-dusuk.md`
**Seri:** KRİTİK → YÜKSEK → ORTA → DÜŞÜK; dört tur da Opus nihai onaylı.
**G27 kartının kod tarafı BİTTİ** — kalan yalnız 🔒 kullanıcı adımları + merge/deploy doğrulamaları (§5).

---

## 1. Bu turda kapatılanlar

| Madde | Çözüm | Commit'ler |
|-------|-------|-----------|
| K4-A (kullanıcı kararı) | `TurnstileWidget` login'de `React.lazy` — entry **0.38 KB** kazanç (ölçülen; plan tahmini ~0.5 idi). İNERT garanti korundu: env yokken Suspense dahil hiçbir şey render edilmez | `c6bf1e0` `7a2fb04` |
| #11 — 4 kovada boyut limiti yok | `20260823130000_g27_bucket_boyut.sql`: foto/logo kovaları **2 MB**, `documents` **10 MB** (7 yazma yolunun EN BÜYÜĞÜ — uygulama doğrulayıcılarından türetildi); pgTAP `78_` 6 kovanın tamamına bekçi. ⚠ Davranış notu: sunucu üretimli PDF yolları (kura tutanağı, devamsızlık mektubu) daha önce sınırsızdı, artık 10 MB tavanına tabi (pratik risk yok) | `99683b6` `c740bca` |
| #12 — 18 EF'te CORS `*` | `_shared/cors.ts`: origin-allowlist yansıtması (prod + localhost ×2 + `CORS_EK_ORIGIN` env genişletmesi), allowlist dışı → prod origin **fail-closed**, `Vary: Origin`; **sınır sarmalayıcısı** `corsUygula` ile 18 EF `Deno.serve` çıkışında tek noktadan geçer — `json()`'ın ~250 çağrı yerine dokunulmadı; 86 assert'lik bekçi (liste bütünlüğü + listeden bağımsız global tarama); `idempotency-key`'li 2 EF'in `Allow-Headers`'ı birebir korundu | `52aa9fa` `23c097a` `c591c8d` `66217fa` `e57f9ba` `4ff27d8` |
| #13 — npm audit | `npm audit fix` (force'suz): `brace-expansion` 5.0.8→5.0.9, `nanoid` 3.3.16→3.3.18 — **2 yüksek kapandı, yüksek/kritik 0** (kart kabul kriteri karşılandı). **2 orta AÇIK-BELGELİ:** `uuid` ← `exceljs` zinciri; düzeltmesi `exceljs@3.4.0` düşürmesi = kırıcı → ayrı bakım görevi adayı (§6) | `1c726b5` |
| [b] (ORTA devri) — 188 ham `throw` | Merkezî istemci `beforeSend` redaksiyonu: `exception.values[].value` + `message` → `redakteEt` + `MESAJ_UZUNLUK_SINIRI`(500); **entry'ye sızmayan dinamik yerleşim** (DSN kontrolünden sonra `import()`, DSN'li deneme build'inde redaksiyon 680 baytlık AYRI chunk, modulepreload'da yok). 188 noktaya toplu dokunma **gerekçeli reddedildi** — kanıt: `.message` taşıyan 5 render noktasının 5'i de kod→etiket eşlemesinden geçiyor (bilinmeyen → jenerik metin), ham render SIFIR | `a574bcc` `0d7278b` |

**Ön değerlendirme kanıtı ([b]):** `redakteEt`'in lookbehind regex'i Safari<16.4'te parse hatası
verir — proje hedefi Vite 8.1.5 `baseline-widely-available` = **safari16.4 tabanı** (vite.config
override'ı ve browserslist yok, Vite kaynağından kanıtlı) → risk hedef DIŞI, güvenle eklendi.

**Doğrulama tabanları:** pgTAP **78/3415** · vitest **193/3449** · build/lint/headers temiz ·
**bundle 259.56/260.00 (boşluk 0.44)** · `dist`'te `service_role` 0. CORS'un canlı tarayıcı
davranışı test edilmedi — 🔒 canlı duman (iddia kurulmuyor).

## 2. Kart hataları ve çürütmeler (dürüstlük kaydı — üçü de görev kartlarına ait)

- "OPTIONS handler yok" keşif iddiası **yanlıştı** — 18/18 EF'te mevcut (satır kanıtlı envanterle çürütüldü).
- Kartın `lottery-report` PDF genişlemesi öngörüsü **gerçekleşmedi** — 18 EF'te `json()` dışı yanıt noktası 0.
- Grup A/B yapısal ayrımı, Opus'un sınır-sarmalayıcısı hükmüyle **gereksiz kılındı** (iki taraf da ayrımı bağımsız doğrulayamamıştı — kayıtta).

## 3. Süreç dersleri (seri boyunca üç kez sınandı, tutarlı)

- **Kendi test/dosyanın sözdizimi-biçimi = düzelt** (ayrı commit + açık beyan) · **üründe işlev
  kırılması = DUR** · **kodunu bekçiye uydur, bekçiyi koduna değil.**
- Yeni EF ikiz dosyaları **CRLF** yazılır (bekçi bayt düzeyinde karşılaştırır); kaynak-tarama
  bekçileri bare-referans görmez; kısmi staging (`git add -p`) tercih edilir.
- `set search_path` sabitlemesi gövdenin şema bağımlılıkları envanterlenmeden yazılmaz (pgcrypto dersi).
- Sayılar doğrulanmadan karta taşınmaz (`reportError` 15→12 düzeltmesi).

---

## 4. G27 SERİ ÖZETİ — 16 bulgu + 2 devir, nihai durum

| # | Önem | Bulgu | Durum | Tur |
|---|------|-------|-------|-----|
| 1 | KRİTİK | Medya RPC'leri anon'a açık | ✅ Zincirde kapalı — **⚠ CANLIDA AÇIK** (K1: hotfix beklemede) | KRİTİK |
| 2 | YÜKSEK | Kova MIME listesi yok | ✅ 6 kova beyaz listeli | YÜKSEK |
| 3 | YÜKSEK | Sentry scrub'sız | ✅ Scrub G26'da; CSP + teyit | YÜKSEK |
| 4 | YÜKSEK | Parola politikası | ✅ Kod (yerel 10) — **🔒 panel adımı bekliyor** | YÜKSEK |
| 5 | ORTA | invoice_status_recompute anon | ✅ (K2 kararıyla KRİTİK turda) | KRİTİK |
| 6 | ORTA | Turnstile devre dışı | ✅ Kod (login+sıfırlama İNERT+CI) — **🔒 4 sıralı adım** | ORTA |
| 7 | ORTA | org-logos public+MIME'sız | ✅ (#2 ile) | YÜKSEK |
| 8 | ORTA | AI PII yalnız istem-tabanlı | ✅ Sohbet G26'da + gelişim-raporu boşluğu kapatıldı | ORTA |
| 9 | ORTA | CSP/Sentry çelişkisi | ✅ (#3 ile) | YÜKSEK |
| 10 | ORTA | set_updated_at search_path | ✅ (+K3: lottery_shuffle `public, extensions`) | ORTA |
| 11 | DÜŞÜK | file_size_limit eksik | ✅ 4 kova | DÜŞÜK |
| 12 | DÜŞÜK | EF CORS `*` | ✅ 18 EF allowlist | DÜŞÜK |
| 13 | DÜŞÜK | npm audit 2 yüksek | ✅ Yüksekler kapalı; **2 orta açık-belgeli** | DÜŞÜK |
| 14 | DÜŞÜK | Davet önizleme e-postası | 📄 Karar belgelendi — iş yok (09 önerisi) | — |
| 15 | DÜŞÜK | e2e demo anahtarı | 📄 Karar belgelendi — iş yok (09 önerisi) | — |
| 16 | DÜŞÜK | Ham hata mesajları (2 nokta) | ✅ Sabit kod | YÜKSEK |
| [a] | devir | reportError ham exception.value | ✅ Merkezî redaksiyon (12 çağrı) | ORTA |
| [b] | devir | 38/188 ham throw yüzeyi | ✅ Merkezî beforeSend + kanıtlı karar belgesi | DÜŞÜK |

**Seri toplamı:** `2924780` tabanından bu rapora **43 commit**. Migration'lar `20260823100000`-`130000`
(4 adet) + pgTAP 75-78 (4 dosya) + EF/web değişiklikleri. Her tur: plan (kullanıcı onaylı) →
Opus kartları → Sonnet uygulama → Opus bizzat-koşan inceleme → nihai onay.

## 5. 🔒 Kullanıcı adımları — KONSOLİDE (kapanış ön koşulları)

1. **K1 kararı hâlâ geçerli:** hotfix `fix/g09-medya-anon@676052e` push edilmedi → **KRİTİK delik
   CANLIDA AÇIK**; kapanma G27 merge+deploy'unda (veya hotfix push'unda). Damga notu: hotfix önce
   giderse g20+ merge'ünde `supabase db push --include-all` gerekebilir.
2. **Turnstile (SIRA KRİTİK):** (1) Cloudflare sitesi → (2) GitHub `vars`'a
   `VITE_TURNSTILE_SITE_KEY` → (3) deploy → **(4) EN SON** panel captcha AÇ.
   **(4) önce = canlı giriş kırılır.**
3. **Panel parola:** minimum 10 + Leaked password protection AÇ → advisor teyidi.
4. **Deploy sonrası:** DSN host `*.ingest.de.sentry.io` teyidi; Sentry'ye olay düştüğünün görülmesi.
5. **Canlı duman:** CORS (tarayıcıdan), kova MIME+boyut redleri, Turnstile akışları, medya/belge
   yükleme-görüntüleme regresyonu.
6. **Merge/deploy sonrası salt-okunur doğrulamalar:** üç fonksiyonda `has_function_privilege`
   hepsi `false`; advisor'da `function_search_path_mutable` ve (panel sonrası)
   `auth_leaked_password_protection` düşmüş; `storage.buckets` MIME+limit dolu;
   `storage.objects` MIME sorgusu tekrarı (kalıntı-risk taraması).
7. **EF deploy şartı:** [a]/#8/#12 değişiklikleri yalnız `supabase functions deploy` (Actions
   içinde otomatik) sonrası etkilidir.

## 6. Ayrı görev adayları (bu seriden doğan)

- **K4-C — geniş chunk/AppShell lazy stratejisi:** boşluk 0.44 KB'a çıktı ama yapısal sıkışıklık
  sürüyor; bir sonraki büyük UI işi öncesi planlanmalı.
- **exceljs yükseltmesi:** 2 orta `uuid` açığını kapatır (bugünkü düzeltme yolu kırıcı downgrade).
- **Üç-kopya redaksiyon konsolidasyonu:** 🔒 dosya-silme onayı gerektirir (bekçili üç ikiz çalışıyor).
- **CORS bakım notu:** prod origin tek sabitte (`_shared/cors.ts`) — domain değişirse 18 EF değil
  o tek satır güncellenir; `CORS_EK_ORIGIN` bugün tanımsız.

## Kapsam dışı bulgular

Turun kapsam dışı kayıtları §1-2'ye işlendi; düzeltme yapılmadı. **"Canlıda kapandı" iddiası
yoktur** — G27 zinciri merge+deploy bekliyor.
