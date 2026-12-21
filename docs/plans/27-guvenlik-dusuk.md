# G27 Plan — Güvenlik Düzeltmeleri · Tur 4: DÜŞÜK (SERİNİN SON TURU)

**Tarih:** 2026-08-18 · **Kart:** `docs/gorev-kartlari/G27-guvenlik-duzeltmeleri.md`
**Kaynak rapor:** `docs/audit/09-guvenlik-denetimi.md` · **Önceki turlar:** KRİTİK, YÜKSEK, ORTA (üçü kapalı)
**Dal:** `feat/g27-guvenlik-duzeltmeleri` (devam, uç `1638b31`)
**Kapsam:** #11, #12, #13 + ORTA turu devri **[b]** + **K4 chunk/lazy kararı**. #14/#15: 09 raporu
"değişiklik önerilmiyor" — karar olarak belgelendi, iş yok. Bu tur kapanınca G27 kartının kod
tarafı biter; kalan yalnız 🔒 kullanıcı adımları + merge/deploy doğrulamalarıdır.

---

## Faz 0 — Keşif (TAMAMLANDI)

1. **#11:** `file_size_limit` yalnız `class-media` + `bulletin-photos`'ta (10485760). Eksik 4 kova
   için uygulama-katmanı limitleri (MIME turundaki türetme ilkesiyle — tek doğru kaynak):
   `child-photos` 2 MB (`children/api.ts:622`), `report-photos` 2 MB (`reports/api.ts:284`),
   `org-logos` 2 MB (`settings/api.ts:89`), `documents` 10 MB (guardian `:829`, absence `:200`,
   documents `:270`, drivers doc `:359`; sunucu-üretimli PDF'ler küçük). EF limitleri 10 MB
   (`manage-*` `MAX_UPLOAD_BYTES`). Depolama ⊆ uygulama kuralı korunur.
2. **#12:** CORS `Access-Control-Allow-Origin: '*'` **18 EF'te** birebir aynı satır-içi nesne
   (örnek `manage-media/index.ts:48-49`) — ortak modül YOK. Keşif ajanı "OPTIONS preflight
   handler bulunamadı" dedi — ŞÜPHELİ (Authorization başlıklı istekler preflight gerektirir,
   canlıda çalışıyor); kartta envanter-önce doğrulanacak. Kimlik `Authorization` başlığıyla
   (çerez yok) → CSRF'e dönüşmez; daraltma savunma derinliği.
3. **#13:** `npm audit`: 2 **yüksek** (`brace-expansion`, `nanoid` — ikisi de geçişli,
   `npm audit fix` ile kırıcı olmayan düzeltme mevcut) + 2 **orta** (`uuid` ≤ exceljs zinciri —
   düzeltmesi `exceljs@3.4.0`'a DÜŞÜRME = kırıcı; kart kabul kriteri yalnız "yüksek/kritik
   kalmadı" → orta ikili AÇIK-BELGELİ bırakılır, dokunulmaz).
4. **[b]:** 188 ham `throw new Error(error.message)` (38 dosya). İstemcide explicit
   `captureException` YOK; tek Sentry yolu `GlobalHandlers` (yakalanmamış hatalar).
   **Kilit fırsat:** `lib/sentry.ts` `@sentry/react`'i **dinamik** import ediyor — merkezî
   `beforeSend` redaksiyonu (web ikizi `@shared/redaksiyon` ile) eklenebilir ve doğru
   yerleştirilirse **entry bundle'a girmez**. 188 noktayı tek tek yeniden yazmak REDDEDİLİR
   (dev risk, davranış yüzeyi; mesajlar UI'a basılmıyor — `messages.ts` kod→etiket haritaları
   bilinmeyeni genel metne düşürür, kartta kanıt taraması yapılacak).
5. **K4 verisi:** bundle 259.94/260.00 (boşluk 0.06). `TurnstileWidget` login'de DÜZ import
   (widget 133 satır, npm paketi yok — CDN script). `check-bundle-budget.mjs` yalnız entry
   script + modulepreload ölçer — **lazy chunk'lar bütçe DIŞI**. Router'da 30+ `React.lazy`
   emsali; eager tek rota `LoginPage` (kritik yol — bilinçli).

**Anti-kalıplar (YASAK):** limit/liste rapordan kopyalanmaz — uygulama doğrulayıcılarından
türetilir · depolama uygulamadan geniş/gevşek olamaz · `npm audit fix --force` YASAK (exceljs
kırıcı) · 188 throw'a toplu dokunma YOK · CORS daraltması yerel geliştirmeyi (`localhost`)
kırmamalı · prod'a uygulama yok · yerel yeşil ≠ prod kapalı · bundle bütçesi aşılırsa DUR.

---

## Faz 1 — K4 uygulaması: Turnstile lazy (Sonnet) — [b]'den ÖNCE (boşluk açar)

K4 kararına bağlı (aşağıda). Öneri A kabulünde: `TurnstileWidget` login (+ gerekiyorsa
forgot-password/register kullanımıyla tutarlı biçimde) `React.lazy` + `Suspense fallback={null}`
ile yüklenir — env anahtarı yokken zaten render edilmediğinden davranış İNERT kalır; mevcut
turnstile testleri yeşil kalmalı (lazy sarmalayıcı testlerde `findBy*` bekleme gerektirebilir —
test niyeti değişmez). Beklenti: entry ~0.5 KB geri kazanır (ölçümle kanıtlanır).

## Faz 2 — #11: file_size_limit migration (Sonnet)

Migration `20260823130000_g27_bucket_boyut.sql`: 4 kovaya `update storage.buckets set
file_size_limit = ...` (child-photos/report-photos/org-logos 2097152; documents 10485760);
`class-media`/`bulletin-photos`'a dokunulmaz. GERİ ALMA (null). pgTAP `78_g27_bucket_boyut.sql`:
6 kova × limit assert (mevcut 2 dahil — tam envanter bekçisi). MIME turu kalıbı birebir.

## Faz 3 — #12: CORS daraltma (Sonnet)

1. Envanter-önce: 18 EF'in CORS nesneleri + OPTIONS ele alışı dosya:satır tablosu.
2. `_shared/cors.ts` ortak modülü: istek `Origin`'i allowlist'e karşı yansıtılır —
   allowlist: prod origin (`https://ilkadimportal.netlify.app`) + yerel geliştirme
   (`http://localhost:5173`, `http://127.0.0.1:5173`); liste ENV ile genişletilebilir
   (`CORS_EK_ORIGIN` gibi — Opus kartta netleştirir). Allowlist dışı → prod origin döner
   (fail-closed). 18 EF tek tek ortak modüle geçirilir (mekanik, davranış eşdeğer).
3. Doğrulama: EF kaynak bekçisi (vitest `?raw` kalıbı — `'*'` ACAO kalmadığı + 18 EF'in ortak
   modülü import ettiği) + yerel duman notu (tam tarayıcı doğrulaması 🔒 canlı duman).

## Faz 4 — #13: npm audit fix (Sonnet)

`apps/web`'de `npm audit fix` (force YOK) → 2 yüksek kapanır; `package-lock.json` diff'i
raporlanır; tam vitest + build + bundle. Kalan 2 orta (`uuid`/exceljs) kapanış raporunda
AÇIK-BELGELİ: düzeltme kırıcı, izleme notuyla; exceljs güncellemesi ileride ayrı bakım görevi.

## Faz 5 — [b]: merkezî istemci Sentry redaksiyonu (Sonnet)

1. `lib/sentry.ts`'ye `beforeSend`: `event.exception.values[].value` (+ `message`) web ikizi
   `redakteEt`'ten geçer + adlandırılmış uzunluk sınırı ([a] EF emsali). **Yerleşim kuralı:**
   redaksiyon importu entry chunk'a SIZMAMALI — `@sentry/react` dinamik import bölgesinde/
   dinamik import ile; `check:bundle` ölçümüyle kanıtlanır (Faz 1 sonrası boşluğa rağmen
   sızıntı kabul edilmez).
2. 188 nokta İÇİN KARAR BELGESİ: toplu yeniden yazma reddi + gerekçe (UI'a basılmadığının
   grep kanıtı: `error.message`'ı doğrudan render eden bileşen taraması; çıkan varsa DUR).
3. Bekçi: `lib/sentry.ts` kaynak testi (beforeSend var + redakteEt çağrılı + ikiz-senkron
   bekçisine web tarafı zaten dahil).

## Faz 6 — Doğrulama + SERİ KAPANIŞI (Opus denetim, Fable rapor)

1. Tam pgTAP (beklenen 78 dosya) + vitest + build + lint + **bundle (Faz 1 kazanımı ölçülür,
   Faz 5 sonrası ≤ 260 teyit)** + check:headers + `dist`'te `service_role` 0.
2. Salt-okunur prod teyitleri + kapanış-sonrası doğrulama listesi.
3. Opus inceleme(ler) → nihai onay → **tur raporu `docs/audit/27-guvenlik-dusuk.md` + G27 SERİ
   KAPANIŞ ÖZETİ** (4 tur, tüm 16 bulgu + [a]/[b] durum tablosu, 🔒 bekleyen kullanıcı adımları
   konsolide listesi, merge/deploy sonrası doğrulama komutları) + hafıza. Kart SIRA kuralı
   tamamlandı — DUR.

---

## Kullanıcı kararı (2026-08-18 — ONAYLANDI)

**K4 = ÖNERİ A:** `TurnstileWidget` `React.lazy`'ye alınır — bütçe 260 KB SABİT kalır,
~0.5 KB entry kazanımı ölçümle kanıtlanır. B (bütçe yükseltme) reddedildi; C (geniş chunk
stratejisi, AppShell lazy) bu turun kapsamı DIŞI — ayrı görev adayı olarak seri kapanış
raporuna yazılır. Faz 1'e işlendi.

## Roller

Fable: plan + seri kapanış raporu. Opus: kartlar + incelemeler. Sonnet: kod/SQL. En çok 3 ajan.
Push/PR yok; prod'a uygulama yok.
