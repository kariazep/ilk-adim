# G27 · Güvenlik Düzeltmeleri — Tur 2: YÜKSEK — Kapanış Raporu

**Tarih:** 2026-08-18 · **Dal:** `feat/g27-guvenlik-duzeltmeleri` (bu tur: `4d455cb` → `c3a85b2`, 8 commit)
**Kaynak rapor:** `docs/audit/09-guvenlik-denetimi.md` · **Plan:** `docs/plans/27-guvenlik-yuksek.md`
**Önceki tur:** `docs/audit/27-guvenlik-kritik.md` (KRİTİK — kapalı, Opus onaylı)
**Kapsam:** #2, #3, #4 (YÜKSEK) + rapor §4'ün aynı işe bağladığı #7 (ORTA), #9 (ORTA), #16 (DÜŞÜK).

---

## 1. Kapatılan bulgular

| Bulgu | Önem | Çözüm | Commit |
|-------|------|-------|--------|
| #2 + #7 — 6 depolama kovasında MIME beyaz listesi yok (`org-logos` public varyantı dahil); kalıcı XSS yolu | YÜKSEK + ORTA | `20260823110000_g27_bucket_mime.sql` — 6 × `update storage.buckets set allowed_mime_types = ...`; listeler **uygulama doğrulayıcılarından türetildi** (rapordan kopyalanmadı) + bekçi testi `76_g27_bucket_mime.sql` (19 assert) | `3564036` + `e17b98e` |
| #3 kalanı + #9 — CSP/Sentry çelişkisi | YÜKSEK + ORTA | Scrub G26 Bölüm 3'te zaten uygulanmıştı (`lib/sentry.ts:33-44` `sendDefaultPii:false` + `beforeBreadcrumb`); bu tur teyit edildi ve `_headers` `connect-src`'e **yalnız** `https://*.ingest.de.sentry.io` eklendi (en dar kalıp; sıralama kuralı "önce scrub" karşılandı) | `9d011fa` |
| #16 — iki noktada ham PostgREST hata mesajı | DÜŞÜK | `guards.tsx` + `use-organization.tsx`: `throw new Error(error.message)` → `throw new Error('bilinmeyen')` (repo standardı — `auth/api.ts:76` birebir emsal); tüketiciler yalnız `isError` okuyor, davranış değişmedi | `09ebeb9` |
| #4 — parola politikası | YÜKSEK | Yerel `config.toml:182` 6 → 10 (istemci `PASSWORD_MIN=10` ile tutarlı). **Prod tarafı 🔒 kullanıcı panel adımı** (§5) — "prod düzeltildi" DENMİYOR | `c3a85b2` |

## 2. Kova MIME beyaz listeleri (envanterden türetilen nihai değerler)

| Kova | Liste | Türetim kaynağı |
|------|-------|-----------------|
| `org-logos` (public) | png, jpeg | `LOGO_TYPES` (`settings/api.ts:90`) — **webp YOK: G19 kararı** (rapor webp önerse de uygulama doğrulayıcısı esas alındı) |
| `child-photos` | png, jpeg, webp | `CHILD_PHOTO_TYPES` (`children/api.ts:623`) |
| `report-photos` | png, jpeg, webp | `REPORT_PHOTO_TYPES` (`reports/api.ts:285`) |
| `class-media` | jpeg, png, webp, mp4, webm | `CONTENT_TYPE_MAP` (`manage-media/index.ts:92-97`) |
| `documents` | pdf, jpeg, png, webp | **6 yazma yolunun BİRLEŞİMİ** — child/guardian/driver belgeleri + kura tutanağı PDF + devamsızlık mektubu PDF (sunucu üretimli iki yol sabit `application/pdf`; eksik kalsaydı tutanak/mektup üretimi kırılırdı) |
| `bulletin-photos` | jpeg, png, webp | `BULLETIN_PHOTO_ACCEPT_TYPES` (rapor sonrası eklenen 6. kova — G23) |

`image/svg+xml` ve `text/html` hiçbir listede yok (grep-kanıtlı). Hiçbir liste uygulamanın
kabul ettiğinden geniş değil; üst sınır `magic-bytes.ts` 6 türü aşılmadı. Opus envanteri
bağımsız türetip altı kovada da birebir aynı sonuca vardı.

**#2b (savunma derinliği — `download` seçeneği): bilinçli 0 değişiklik.** 10 noktalı tam
envanter: 3 nokta zaten `download`'lu, 3 nokta inline `<img>`/`<video>` kaynağı (download
eklemek gösterimi kırar), 3 nokta "Görüntüle" sekmesi (indirmeye dönüşürdü), 1 nokta iç
Range okuması. Asıl çözüm depolama beyaz listesidir — `text/html` yüklemesi artık depolama
katmanında imkânsız olduğundan XSS zinciri yapısal olarak kesildi; kartın "sıfır değişiklik +
gerekçeli envanter geçerlidir" kuralı uygulandı.

## 3. Doğrulama kanıtları

- **pgTAP:** 76 dosya / **3405** assert PASS (taban 75/3386 + 19; scratchpad 55xxx yöntemi;
  depo `config.toml` temiz, kopya silindi). Yerel `storage.buckets` SELECT çıktısı migration
  değerleriyle birebir. Not: yerel yeşil ≠ prod kapalı — bu testler regresyon bekçisidir.
- **vitest:** 189/3324 birebir · **build** ✓ · **lint** temiz · **check:headers** BAŞARILI
  (build sonrası, `dist/_headers` yeni CSP'yi içeriyor) · **bundle 259.41/260.00 KB**
  (taban 259.42'den 0.01 düşüş — kısalan hata dizeleri) · `dist`'te `service_role` 0.
- **Prod salt-okunur kanıtlar (2026-08-18):**
  - `storage.buckets`: 5 kovada `allowed_mime_types = null` (beklenen — migration zincirde,
    henüz deploy edilmedi); `bulletin-photos` prod'da henüz yok (G23 zincirde).
  - **`storage.objects` BOŞ (0 nesne)** → beyaz liste yalnız yeni yüklemeleri kapıladığından
    sorulan "eski tehlikeli nesne" kalıntı riski **bugün sıfır**. ⚠ Bu sorgu
    **merge/deploy gününde tekrarlanmalı** (o güne dek yükleme olursa durum değişebilir):
    `select bucket_id, metadata->>'mimetype', count(*) from storage.objects group by 1,2;`
  - **Advisor:** `auth_leaked_password_protection` WARN **açık** (beklenen — §5 panel adımı
    sonrası düşmeli; kapanış doğrulaması budur).
- **Kapanış-sonrası (merge+deploy) doğrulama listesi:** kovalarda `allowed_mime_types`
  dolu; `text/html` içerikli yükleme depolamadan reddediliyor (yerel yığında zararsız dosyayla
  denenebilir, 09 raporu §3.1 yöntemi); canlı pakette DSN host'unun `*.ingest.de.sentry.io`
  deseniyle örtüştüğü; Sentry'ye olay düştüğü (gözlemlenebilirlik #9'un amacı).

## 4. İnceleme zinciri

Opus iki SIRALI kart üretti (A: kova MIME + #2b; B: CSP + #16 + #4). Kart A: Sonnet
envanter-önce uyguladı; koşumda kendi test dosyasında SQL sözdizim hatası yakalayıp düzeltti
(`= any((select …))` → `@>`; Opus hükmü: "assert değişikliği değil, meşru sözdizim düzeltmesi
— DUR gerektirmezdi; ayrı commit + açık beyan doğru davranış"). Opus 10 maddeyi bizzat koştu,
envanteri bağımsız yeniden türetti → ONAY + 1 mikro yorum-atıf düzeltmesi (`2c11898`).
Kart B: scrub teyidi CSP'den önce; Opus 5 maddeyi bizzat koştu; `_headers` yorum güncellemesi
"değişiklikle yanlışlaşan yorumu düzeltmek kapsam dahilidir" emsaliyle meşru bulundu;
`'bilinmeyen'` dizesi repo standardı teyit edildi → **NİHAİ ONAY, kodda açık madde 0**.

## 5. 🔒 Kullanıcı adımları (uygulanmadı — panel işi)

1. Supabase panel → **prod** projesi (`anaokulu-prod`) → Authentication → parola politikası:
   **minimum uzunluk 10**.
2. Aynı ekranda **"Leaked password protection"** (HaveIBeenPwned) **AÇ**.
3. Doğrulama: advisor yeniden çekilir → `auth_leaked_password_protection` uyarısı düşmeli
   (istenirse salt-okunur çekimi biz yaparız).
4. Deploy sonrası: canlı paketteki DSN host'unun `https://*.ingest.de.sentry.io` deseniyle
   örtüştüğü teyit edilmeli (CSP'nin doğru host'a açıldığının tek kanıtı) + Sentry'ye test
   olayının düştüğü görülmeli.

## 6. Kapsam dışı bulgular ve devirler (düzeltme YAPILMADI)

- **[a] EF `reportError` — `exception.value` ham `e.message` taşıyor** (`_shared/sentry.ts`;
  `guvenliCtx` yalnız `extra`'yı filtreler). Tarayıcı CSP kararını etkilemez (EF göndericisi
  CSP kapsamında değil — Opus analizi). **ORTA turuna İSİMLİ MADDE olarak devredildi**
  (#3/#8 ailesi; 12 `reportError` noktası, dar ve kapatılabilir yüzey).
- **[b] Ham `throw new Error(error.message)` yüzeyi.** Ölçüm (Opus): desen repoda
  **38 dosyada 188 kez**; bunun **14 dosyalık alt kümesi** doğrudan `supabase.from()`
  (PostgREST) çağrısı da içeriyor (Sonnet'in ölçütü buydu). React Query yakalıyor, otomatik
  Sentry'ye gitmiyor — sertleştirme işi, **DÜŞÜK turuna devredildi**.
- Migration yorumundaki tek dosya-atıf hatası inceleme sırasında bulunup düzeltildi (`2c11898`).

## 7. Durum ve sonraki adım

Bu tur "zincire eklendi" durumundadır — **canlıda kapanma YOK**: G27 zinciri merge+deploy
bekliyor, K1 kararı gereği hotfix de bekletiliyor (KRİTİK delik dahil canlı durum
`docs/audit/27-guvenlik-kritik.md` §3c'de). Push/PR yapılmadı. Kart SIRA kuralı gereği duruldu:

- **ORTA turu KULLANICI ONAYINDA:** #6 (Turnstile — 🔒 iki adımlı kullanıcı işi ağırlıklı),
  #8 (AI serbest-metin PII filtresi sunucu tarafı), #10 (`set_updated_at` search_path)
  **+ yeni [a]** (reportError exception.value scrub'ı).
- **DÜŞÜK turu:** #11 (`file_size_limit` eksikleri), #12 (EF CORS daraltma),
  #13 (`npm audit fix`) **+ yeni [b]**. (#14/#15: 09 raporu "değişiklik önerilmiyor" —
  karar olarak belgelendi, iş yok.)
