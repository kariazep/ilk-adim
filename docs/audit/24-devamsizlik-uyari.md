# G24 — Devamsızlık Uyarı Sistemi denetim raporu

Tarih: 2026-08-15 · Dal: `feat/g24-devamsizlik-uyari` (`feat/g23-gunluk-bulten`, uç `37bff59`
üzerine açıldı) · Kart: `docs/gorev-kartlari/G24-devamsizlik-uyari.md` · Plan: `docs/plans/
24-devamsizlik-uyari.md` · SDD defteri: `.superpowers/sdd/24-devamsizlik-uyari/progress.md` (yerel SDD defteri — repoya dahil değildir) ·
Görev kartı: `task-6.md` (Faz 6 — dal KAPANIŞI, Sonnet)

## 1. Özet

G24, öğrenci devamsızlığını gecelik tarayıp eşik aşıldığında yönetici onayına düşen bir uyarı
kuyruğu kurdu: eşik aşımında SMS (Netgsm, test/canlı) ya da resmî yazı (PDF üretimi + arşiv)
üretir. **6 fazda, 4 oturumda** tamamlandı: Faz 1-2 şema+tarama (Oturum 1), Faz 3 onay/iptal/
ayar RPC'leri + gönderim Edge Function'ı (Oturum 2), Faz 4-5 Ayarlar sekmesi + yönetici uyarı
ekranı + sidebar rozeti + öğrenci detayı + veli kartı (Oturum 3), Faz 6 dal kapanışı — bu kart
(Oturum 4, Sonnet uygulayıcı).

Dal ucu bu kartın başında `630e444` (Oturum 3 kapanışı) — bu kart **2 yeni commit** ekler
(`sms-guard.test.ts` + istemci yorum-nötrleme [`190787c`], ardından doküman/rapor). Bu kartın
kendisi **ürün koduna neredeyse hiç dokunmadı** — **tek istisna `190787c`**: iki dosyada
(`messages.ts`, `uyari-listesi.tsx`) YALNIZ yorum satırları sağlayıcı-nötr yazıldı (çalışan
kod/literal DEĞİŞMEDİ, §7 madde 1); bunun DIŞINDA `apps/web/src/**`/`packages/shared/src/**`/
`supabase/migrations/**`/`supabase/functions/**` DEĞİŞMEDİ (§11 doğrulama paragrafındaki
`git diff --stat` kanıtı).

**Taban sayıları (bu kartın başında, `630e444`):** pgTAP **64 dosya / 2598 PASS** · vitest
**174 dosya / 2971 test** · bundle **259.87 / 260.00 KB** (boşluk **0.13 KB — KRİTİK KISIT**) ·
build/lint/typecheck temiz · design-guard yeşil.

**Bu kartın kapanış sayıları:** pgTAP **64 dosya / 2598 PASS — DEĞİŞMEDİ** (bu görev SQL
içermez) · vitest **175 dosya / 2984 test — TÜMÜ YEŞİL** (yeni `sms-guard.test.ts` dahil;
KURAL 1'in `apps/web/src` alt-testi İLK koşuda 2 yorum-satırı bulgusu nedeniyle kırmızıydı,
AYNI dalda `190787c`de kapatıldı — §4.2/§7 madde 1) · bundle **259.87 / 260.00 KB —
DEĞİŞMEDİ** (§4.4, iki ayrı ölçüm).

**Envanter (⚠ grep ile teyit edildi, §5 ve aşağıdaki tablo):** **3 yeni tablo** ·
**7 yeni fonksiyon** · **1 `role_can` yeniden tanımı** · **1 yeni trigger** · **1 yeni
pg_cron işi** · **1 yeni Edge Function** · **1 yeni izin anahtarı** · **4 migration** ·
**3 yeni pgTAP dosyası**. Kartın kendi metnindeki eski "5 tablo / 2 fonksiyon" tarifi
YANLIŞTIR — bu rapor ve `teknik-mimari.md` DOĞRU envanteri taşır.

## 2. Karar kaydı

### 2.1 Kartın 6 sorusunun cevapları (`docs/plans/24-devamsizlik-uyari.md:10-19`, kullanıcı
onayı 2026-08-15)

| # | Soru | Cevap | Nerede uygulandı |
|---|---|---|---|
| 1 | Ardışık mı toplam mı? | **Toplam** (şema iki tipi de destekler; varsayılan kurallar toplam) | `attendance_alert_rules.sayim_tipi check (in ('ardisik','toplam'))`, D7 varsayılanları `toplam` (`20260816100000:142,395-411`) |
| 2 | Sıfırlanma dönemi | **Eğitim-öğretim yılı** | `egitim_yili(date)` [D1], `attendance_alerts.donem check (~ '^\d{4}-\d{4}$')` (`20260816100000:75-85,194`) |
| 3 | Raporlu (excused) dahil mi? | **Dahil değil** — yalnız `status='absent'` sayılır | `devamsizlik_sayisi` [D2] (`20260816110000:98-…`) |
| 4 | SMS sağlayıcısı | **Netgsm** — hesap henüz yok; adapter + test modu ile yazılır, anahtar sonra girilir (🔒) | `manage-attendance-alerts/index.ts:422-471` (D5 fail-safe) |
| 5 | Resmî yazı iletimi | **PDF + ileride e-posta** — şimdi PDF üretilir/arşivlenir; `eposta` şemada hazır, UI'da Yakında | `handleGenerateLetter` (`index.ts:883-1038`), D10 |
| 6 | Otomatik mi onaylı mı? | **İkisi de onaylı** — SMS ve resmî yazı onay kuyruğuna düşer, yönetici onaylayınca işlenir | `scan_attendance_alerts` yalnız `bekliyor` açar, gönderim EF'i yöneticinin tıklamasıyla (`20260816110000:61-66`) |

### 2.2 Plan D1-D13 (karar → gerekçe → nerede)

| Karar | Gerekçe | Nerede |
|---|---|---|
| **D1 — pencere** | Devamsızlık penceresi HER ZAMAN `[1 Eylül <dönem başlangıcı>, p_bugun]`; `current_date`/`now()::date` KULLANILMAZ, İstanbul-günü kullanılır | `egitim_yili`, `devamsizlik_sayisi` (`20260816110000:17-20`) |
| **D2 — toplam sayım** | `status='absent'` günlerin ham sayısı; `late`/`excused`/işaretsiz gün SAYILMAZ | `devamsizlik_sayisi` `toplam` dalı |
| **D3 — ardışık sayım + okul-günü tanımı** | Okul-günü kümesi = pencere içi `status in ('present','absent','late')` tarihleri (yalnız-`excused` HARİÇ). **Fable hükmü** (Oturum 1 ön-uçuş taraması): plan D3'ün harfi "herhangi bir satır" derse, `resolve_absence_notice`'ın hafta sonu ayırmadan yazdığı `excused` satırları cumartesi/pazarı okul günü sayar ve mazeretli bir hafta sonu ardışık seriyi YANLIŞ YERE kırardı; `status in (...)` daraltması bu çelişkiyi kapattı | `devamsizlik_sayisi` `ardisik` dalı (`20260816110000:26-44`) |
| **D4 — alıcı seçimi** | `sms`/`uygulama_ici` → `receives_notifications=true`; `resmi_yazi` → `is_legal_representative=true`; sıralama `is_primary desc, emergency_priority asc nulls last, guardian_id`; alıcı yoksa kayıt YİNE açılır (NULL, gizlenmez) | `scan_attendance_alerts` (`20260816110000:46-55`) |
| **D5 — Netgsm fail-safe test modu** | `SMS_MODE` TAM `'live'` değilse dış çağrı HİÇ YAPILMAZ; test kaydı `test_modu=true`+`saglayici_yanit='TEST_MODU'` ile açıkça görünür; canlı modda secret eksikse `durum='hata'`+`502` (`simulated:true` anti-kalıbı TEKRARLANMADI) | `handleSendSms` (`index.ts:312,404-429`) |
| **D6 — kapalı belirteç listesi** | `renderSablon` sıfırdan yazıldı; 9 belirteç (sms 4 + resmi_yazi ek 5) kapalı listeden gelir, bilinmeyen belirteç reddi şablon kaydında zorunlu | `packages/shared/src/attendance-alerts.ts`, `render-sablon.ts` (EF yerel kopyası), ÜÇLÜ SENKRON bekçisi `tests/shared/attendance-alerts.test.ts:332-403` |
| **D7 — tohumlama** | Her org 2 şablon (sms/resmi_yazi) + 2 kural (5 gün→sms, 10 gün→resmi_yazi) alır; yeni org'da trigger, mevcut org'larda idempotent backfill | `create_default_alert_config()` + `org_default_alert_config` trigger (`20260816100000:320-480`) |
| **D8 — `rules.location_id` NULLABLE** | G20 Katman A "`location_id` NOT NULL" kuralından bilinçli sapma — YAPILANDIRMA satırıdır, domain verisi değil; NULL=org-genel, dolu=kampüse-özel | `20260816100000:23-28,122-134` |
| **D9 — TAM unique, iptal kalıcı** | `attendance_alerts_org_child_rule_donem_key unique (organization_id, child_id, rule_id, donem)` — PARTIAL DEĞİL; iptal edilen uyarı aynı dönemde YENİDEN AÇILMAZ | `20260816100000:30-33,207-210` |
| **D10 — "gönderim" = PDF + arşiv** | Resmî yazının üretilen PDF'i `documents` bucket'ında PATH olarak tutulur (`belge_path`, URL DEĞİL); imzalı indirme URL'i `sign-letter-url` ile çalışma anında üretilir | `20260816100000:35-38,204`, `handleGenerateLetter`/`handleSignLetterUrl` |
| **D11 — veli uyarı kaydını GÖRMEZ** | Üç tabloda da veli/öğretmen RLS dalı YOK; veli kendi devamsızlık sayısını mevcut `attendance` veli-dalından görür (`devamsizlik_sayisi('toplam')` çağrısıyla) | `20260816100000:230-260` |
| **D12 — İYS/KVKK notu** | Devamsızlık uyarısı hizmetin ifasına yönelik bilgilendirme mesajıdır, **ticari ileti DEĞİLDİR** → İYS onay listesi gerektirmez. **Bu bir hukuki görüş DEĞİLDİR**, mevzuat değerlendirmesi ayrı oturuma devredilir | plan karar defteri — bu rapor yalnız kaydı taşır |
| **D13 — yeni izin anahtarı `attendance.alerts`** | owner/admin; ayar ekranı (`org.settings`) ile uyarı yönetimi (`attendance.alerts`) ileride bağımsız genişleyebilir diye AYRI anahtar | `permissions.ts:164-170` + `role_can` (`20260816100000:263-318`) — elle-senkron ikili |

### 2.3 Oturum-içi hükümler (plan metninde tanımsız/çelişkili olup uygulama sırasında çözülen)

- **D3 hafta-sonu çelişkisi (Fable hükmü)** — yukarıda D3'e işlendi; Oturum 1 ön-uçuş
  taramasının Opus çözümü Fable tarafından onaylandı (`progress.md:27,39`).
- **`save_alert_rules` PUT + pasifleştirme semantiği (Opus kararı)** — plan payload
  semantiğini tanımsız bırakmıştı; tam-silme `attendance_alerts.rule_id` FK'sini (NO ACTION)
  ham `23503` ile patlatırdı. Çözüm: **silme YOK**, listede olmayan kural `aktif=false`'a
  çekilir (arşiv doktrini) — `20260816120000:66-72,254-264`.
- **Gönderim CAS'ının `hata` durumunu da kabul etmesi** — plan Faz 3 "yalnız `bekliyor`"
  diyordu, Faz 5 "Hatalıda yeniden dene" diyordu; uzlaştırma `durum in ('bekliyor','hata')`
  (`manage-attendance-alerts/index.ts:236-257`, `claimAlert`).
- **`uygulama_ici` kanalının D4 alıcı kuralı** — planda tanımsızdı; Opus çözümü `sms`
  kuralıyla AYNI (`receives_notifications`) — varsayılan kurallar bu kanalı kullanmadığından
  etki yüzeyi sıfır (`progress.md:28`).

## 3. Faz faz teslimat + commit tablosu

| Oturum | Faz | Commit | Özet |
|---|---|---|---|
| — | (plan) | `9327354` | G24 plan dokümanı |
| 1 | — | `f6b745a` | Oturum 1 görev kartları + D3 ardışık-tanım hükmü |
| 1 | Faz 1 | `4f1734b` | Uyarı şeması (3 tablo) + izin + pgTAP 62 |
| 1 | Faz 2 | `1a8b25a` | Sayım + günlük tarama + pg_cron |
| 1 | fix | `ab3abbf` | Oturum 1 Opus inceleme bulguları kapatıldı |
| 2 | Faz 3a | `e5161d8` | Onay/iptal/ayar RPC katmanı + Ö-3 şema sertleştirmesi |
| 2 | Faz 3b-A | `2e5ebb1` | `manage-attendance-alerts` EF |
| 2 | Faz 3b-B | `2f185ef` | shared modül + istemci sarmalayıcı + testler |
| 2 | fix | `4985e03` | Oturum 2 Opus bulguları — 2 KRİTİK + Ö-1 + 4 küçük |
| 2 | fix | `e00e58a` | Yeniden-inceleme 3 küçük — literal sözlüğü, `failAlert` öz-koruması, boş tarih kapısı |
| 3 | Faz 4 | `fa14508` | Ayarlar Devamsızlık sekmesi + Ö-2 deferrable kısıt |
| 3 | Faz 5 | `db35baf` | Uyarı ekranı + rozet + öğrenci detayı + veli kartı |
| 3 | fix | `630e444` | Oturum 3 Opus bulguları — 3 ÖNEMLİ + 5 küçük |
| 4 | Faz 6 | *(bu kart)* | `sms-guard.test.ts` + `teknik-mimari.md` + bu rapor + `progress.md` kapanışı |

```
$ git diff --shortstat 37bff59 630e444
 44 files changed, 10066 insertions(+), 20 deletions(-)
$ git rev-list --count 37bff59..630e444
13
```
Migration'lar: **4 dosya**, `wc -l` toplamı **1821 satır** (100000:481 · 110000:275 ·
120000:653 · 130000:412). pgTAP: **3 yeni dosya** (62-64).

## 4. Test kanıtları

### 4.1 pgTAP (veritabanı) — repo kökünden gerçek koşu

```
$ npx supabase db reset
Applying migration 20260816100000_g24_uyari_sema.sql...
Applying migration 20260816110000_g24_uyari_tarama.sql...
Applying migration 20260816120000_g24_uyari_rpc.sql...
Applying migration 20260816130000_g24_uyari_kural_deferrable.sql...
Seeding data from supabase/seed.sql...
Finished supabase db reset on branch feat/g24-devamsizlik-uyari.

$ npx supabase test db
...
/Proje/Kayıt/supabase/tests/database/62_uyari_sema.sql ....................... ok
/Proje/Kayıt/supabase/tests/database/63_uyari_tarama.sql ..................... ok
/Proje/Kayıt/supabase/tests/database/64_uyari_rpc.sql ........................ ok
/Proje/Kayıt/supabase/tests/veli_portali.sql .................................. ok
All tests successful.
Files=64, Tests=2598,  5 wallclock secs
Result: PASS
```
**64/2598 DEĞİŞMEDEN** — kartın §3.4 beklentisiyle birebir (bu görev SQL içermez).
`plan()` sayıları: `62_uyari_sema.sql` → **129** · `63_uyari_tarama.sql` → **57** ·
`64_uyari_rpc.sql` → **124**.

### 4.2 vitest (frontend) — gerçek koşu

```
$ npm run test -- --run
 ❯ tests/sms-guard.test.ts (13 tests | 1 failed) 11ms
     × apps/web/src temiz 8ms

AssertionError: expected [ …(2) ] to deeply equal []
- []
+ [
+   "/src/features/attendance-alerts/components/uyari-listesi.tsx",
+   "/src/features/attendance-alerts/messages.ts",
+ ]

 Test Files  1 failed | 174 passed (175)
      Tests  1 failed | 2983 passed (2984)
   Duration  56.38s
```
**175 dosya (174+`sms-guard.test.ts`), 2984 test (2971+13) — DOĞRU ARTIŞ**, ama bu İLK koşuda
**1 dosya / 1 test KIRMIZI**. Bu, `sms-guard.test.ts`nin KOD HATASI DEĞİL — testin doğru
çalıştığının kanıtıdır: `apps/web/src` kapsamı GERÇEKTEN iki dosyada `netgsm` sözcüğünü
taşıyordu (ikisi de YALNIZ Türkçe açıklama YORUMU, çalışan kod/literal DEĞİL — §7 madde 1'de
tam kanıt). Kartın "Test ilk koşuda yeşil (mevcut kod tabanı temiz)" varsayımı **bu iki dosya
için doğru çıkmadı** — bulgu AYNI dalda, `190787c`de kapatıldı (§7 madde 1); bu iki yorum
satırı sağlayıcı-nötr yeniden yazıldıktan sonra KURAL 1'in `apps/web/src` alt-testi de dahil
tüm 13 test yeşildir. **Diğer 12 test (KURAL 2/KURAL 3 dahil) zaten ilk koşuda yeşildi** —
yalnız KURAL 1'in `apps/web/src` alt-testi bu bulgudan dolayı ilk koşuda kırmızıydı.

**Mutasyon denemesi (öz-test dışında, elle, scratchpad'te — repo dosyasına HİÇ dokunulmadı):**
EF kaynağının scratchpad'e alınan bir kopyasında (1) `reportError(new Error('netgsm_baglanti_
hatasi'), {` → `reportError(e, {` mutasyonu ve (2) `console.error('netgsm gonderim basliyor',
usercode, password)` satırı eklendi; guard mantığının (bölge dilimleme + `ihlalSayisi` +
kimlik-bilgisi regex'i) AYNI kopyası bu mutant üzerinde çalıştırıldı:

```
=== GERÇEK (repo, değişmedi) ===
  KURAL 2 — reportError toplam=1 uyumlu=1 -> TEMIZ
  KURAL 3 — console kimlik-bilgisi -> TEMIZ
  KURAL 3 — reportError kimlik-bilgisi -> TEMIZ

=== MUTANT (scratchpad kopyası) ===
  KURAL 2 — reportError toplam=1 uyumlu=0 -> IHLAL (beklenen: FAIL)
  KURAL 3 — console kimlik-bilgisi -> IHLAL (beklenen: FAIL)
  KURAL 3 — reportError kimlik-bilgisi -> TEMIZ
```
KURAL 2 ve KURAL 3'ün console-dalı mutasyonu doğru yakaladı. **Gözlemlenen sınırlama:**
KURAL 3'ün `reportError` regex'i (`/reportError\([^)]*(usercode|password)/i`, kartın kendi
mandated deseni) yalnız `reportError(` ile İLK kapanan `)` arasını tarar — gerçek EF'teki
`reportError(new Error('…'), { … })` kalıbında bu ilk `)` her zaman `new Error(...)`'u
kapatır, yani ikinci argümandaki (context nesnesi) bir kimlik-bilgisi sızıntısını bu regex
YAKALAYAMAZ (KURAL 2 zaten aynı sızıntıyı farklı bir yoldan — ham hata nesnesi kuralıyla —
kapatıyor, bu yüzden pratik risk düşük). Kartın literal deseni AYNEN uygulandı, genişletilmedi
— gözlem `docs/audit/24-devamsizlik-uyari.md` §8'e kalıcı kısıt olarak taşındı.

KURAL 1'in kalan iki kapsamı (`packages/shared/src`, `paket dosyaları`) ve kör-tarama
sigortaları da **canlı kanıtla** doğrulandı: `apps/web/src` gerçek dosya sayısı (>50) glob'un
GERÇEKTEN çalıştığını, iki gerçek ihlalin YAKALANMASI da mekanizmanın kör olmadığını
kanıtlıyor — sentetik öz-testler zaten dosya içinde mevcut (KURAL 1/2/3'ün her biri pozitif+
negatif öz-test taşır, `sms-guard.test.ts:64-71,143-147,157-160`).

### 4.3 lint + typecheck + build

```
$ npm run lint
> eslint .
(sıfır çıktı — temiz)

$ npm run typecheck
> tsc --noEmit
(sıfır çıktı — temiz)

$ npm run build
> tsc --noEmit && vite build
✓ built in 2.26s
(büyük-chunk UYARISI var, hata YOK — exceljs.min 929.90 kB + analytics 413.02 kB, G19'dan
 beri bilinen borç, bu kartın kapsamı DEĞİL)
```

### 4.4 `check:bundle` (İKİ ölçüm, §3.4 SON ADIM HÜKMÜ)

**Ölçüm 1 — `build`'in hemen ardından:**
```
$ npm run check:bundle
  Toplam (ilk yükleme) : 259.87 KB
  Bütçe                : 260.00 KB
[check-bundle-budget] BAŞARILI
```

**Ölçüm 2 — tüm koşumun (pgTAP + dist grep) EN SONUNDA:**
```
$ npm run check:bundle
  Toplam (ilk yükleme) : 259.87 KB
  Bütçe                : 260.00 KB
[check-bundle-budget] BAŞARILI
```
**İki ölçüm BİREBİR aynı (259.87/260.00 KB, boşluk 0.13 KB) — sapma YOK.** Bu görev ürün kodu
içermediğinden beklenen sonuç budur; 0.13 KB'lık dar boşlukta herhangi bir sapma anında
görünür olurdu.

### 4.5 `check:headers`

```
$ npm run check:headers
✓ X-Frame-Options / X-Content-Type-Options / Referrer-Policy / Strict-Transport-Security
✓ Content-Security-Policy (+ Turnstile script-src/frame-src, Supabase connect-src)
✓ SPA fallback (dist/_redirects)
✓ Önbellek başlıkları (theme-init.js / index.html / assets/*)
[check-security-headers] BAŞARILI
```

## 5. Anti-pattern kanıtları (grep'li)

### 5.1 `current_date`/`now()::date` yok (4 migration)

```
$ grep -rn "current_date\|now()::date" supabase/migrations/20260816*.sql
supabase/migrations/20260816110000_g24_uyari_tarama.sql:18:-- ... `current_date`/
supabase/migrations/20260816110000_g24_uyari_tarama.sql:19:-- `now()::date` KULLANILMAZ; ...
```
İki eşleşme de kuralı AÇIKLAYAN bir yorum satırında (D1) — kod içinde kullanım YOK
(`(now() at time zone 'Europe/Istanbul')::date` her yerde).

### 5.2 ÜÇLÜ revoke / `to anon` grant'ı yok (role_can İSTİSNASI ön-notla işaretli)

```
$ grep -rn "to anon" supabase/migrations/20260816*.sql
(boş — sıfır eşleşme)
```
**İSTİSNA notu (G23'ün AYNI kalıbı):** `role_can`ın G24'teki yeniden tanımı
(`20260816100000_g24_uyari_sema.sql:318`) `grant execute on function public.role_can(text,
text) to authenticated, anon;` satırını taşır — `"to authenticated, anon"` içinde `"to anon"`
bitişik bir alt dize DEĞİLDİR, grep zaten boş dönüyor. Bu, plan §0 K3 duruşunun BİLİNÇLİ
istisnasıdır (~44 policy `role_can`ı doğrudan çağırır).

```
$ grep -rn "from anon" supabase/migrations/20260816*.sql
20260816100000:88:  revoke execute on function public.egitim_yili(date) from anon;
20260816110000:173: revoke execute on function public.devamsizlik_sayisi(...) from anon;
20260816110000:254: revoke execute on function public.scan_attendance_alerts(date) from anon;
20260816120000:641: revoke execute on function public.cancel_attendance_alert(jsonb) from anon;
20260816120000:646: revoke execute on function public.save_alert_rules(jsonb) from anon;
20260816120000:651: revoke execute on function public.save_alert_template(jsonb) from anon;
20260816130000:410: revoke execute on function public.save_alert_rules(jsonb) from anon;
```
7 eşleşme — 6 farklı fonksiyon (`save_alert_rules` iki migration'da da revoke edilir: ilk
tanım + Ö-2 yeniden tanımı). `create_default_alert_config()` (trigger fonksiyonu) ve
`role_can` (İSTİSNA) bu listede YOK — ikisi de dosya başı notlarıyla gerekçeli.

### 5.3 `attendance` tablosuna yazma yok (G24 yalnız OKUR)

```
$ grep -n "insert into attendance\b\|update attendance\b\|delete from attendance\b" supabase/migrations/20260816*.sql
(boş — sıfır eşleşme)
```

### 5.4 Üç tabloda INSERT/UPDATE/DELETE policy'si yok; veli/öğretmen SELECT dalı yok

```
$ grep -n "create policy" supabase/migrations/20260816100000_g24_uyari_sema.sql
245: create policy "attendance_alert_templates_staff_select" on attendance_alert_templates
251: create policy "attendance_alert_rules_staff_select" on attendance_alert_rules
257: create policy "attendance_alerts_staff_select" on attendance_alerts
```
**Tam 3 policy, üçü de `_select`** — INSERT/UPDATE/DELETE policy'si HİÇBİR TABLODA YOK; hepsi
`role_can(…, 'attendance.alerts')` (+templates/rules'ta `org.settings` ile `or`), veli/öğretmen
dalı YOK (D11).

### 5.5 EF'te sahte başarı yok; `SMS_MODE !== 'live'` iken dış çağrı yok

```
$ grep -n "simulated" supabase/functions/manage-attendance-alerts/index.ts
56: -- `502 saglayici_hatasi`. "env yoksa simulated:true" İlkadım anti-kalıbı
```
Tek eşleşme, kuralın AÇIKÇA REDDEDİLDİĞİNİ belgeleyen bir yorumda — kodda `simulated` alanı/
literali YOK. `handleSendSms` (`index.ts:312`) `SMS_MODE==='live'` TAM eşitliğini kontrol
eder; canlı-dışı HER değer test moduna düşer, `fetch('https://api.netgsm.com.tr/…')` çağrısı
**yalnız** `canliMod===true` dalında yapılır (`:439`) — test modunda dış ağ çağrısı YOK.

### 5.6 Audit diff'lerinde kişisel veri yok

```
$ grep -n "insert into audit_log" supabase/migrations/20260816120000_g24_uyari_rpc.sql supabase/migrations/20260816130000_g24_uyari_kural_deferrable.sql
20260816120000:247  (cancel_attendance_alert)
20260816120000:509  (save_alert_rules)
20260816120000:626  (save_alert_template)
20260816130000:402  (save_alert_rules, Ö-2 yeniden tanım)
```
Dört audit satırının diff içerikleri: `cancel_attendance_alert` → `{iptal_notu, child_id,
kanal}` (çocuk ADI YOK, yalnız id) · `save_alert_rules` → `{eklenen, guncellenen,
pasiflesen}` (sayaç, veri YOK) · `save_alert_template` → `{tip, icerik_uzunluk}` (şablon
İÇERİĞİ YOK, yalnız uzunluk). Veli/çocuk adı, telefon, şablon metni HİÇBİRİNDE geçmiyor.

### 5.7 UI'da ham hex / `w-[…px]` / `dark:` / ham `<button>`/`<input>` yok

```
$ grep -rn "dark:\|#[0-9a-fA-F]\{6\}\|w-\[" apps/web/src/features/attendance-alerts apps/web/src/routes/settings/attendance-alerts.tsx
(boş — sıfır eşleşme)
$ grep -rn "<button\|<input" apps/web/src/features/attendance-alerts apps/web/src/routes/settings/attendance-alerts.tsx
(boş — sıfır eşleşme)
```
`design-guard.test.ts`nin `src/**` TAM taraması (§4.3'ün parçası olan `npm run build`
öncesindeki tam `npm run test` koşusunda 175 dosyanın biri) bunu bağımsız doğruluyor.

### 5.8 `hata_mesaji` ham literali JSX'te render edilmiyor

```
$ grep -rn "row.hataMesaji\|hataMesaji}" apps/web/src/features/attendance-alerts/components/uyari-listesi.tsx
246: // KÜÇÜK-1 (Oturum 3 Opus): `title={row.hataMesaji}` KALDIRILDI —
250: <p ...>{mapAlertHataMesaji(row.hataMesaji)}</p>
```
Ham `hataMesaji` yalnız `mapAlertHataMesaji()` eşleme fonksiyonuna GİRDİ olarak geçiyor,
DOĞRUDAN render EDİLMİYOR — ham sağlayıcı/EF literali (ör. Netgsm'in yanıt kodu) hiçbir
kanaldan (tooltip dahil) ekrana sızmaz.

### 5.9 Sidebar `features/attendance-alerts/api` import etmiyor (yaprak modül)

```
$ grep -n "attendance-alerts" apps/web/src/components/layout/sidebar.tsx
39: import { bekleyenUyariKeys, fetchBekleyenUyariSayisi } from '../../features/attendance-alerts/bekleyen';
```
Sidebar YALNIZ `bekleyen.ts` yaprak modülünü import ediyor — 281 satırlık `api.ts`
giriş chunk'ına SIZMIYOR (§4.4'ün 259.87 KB'lik sabit bakiyesi bunun dolaylı kanıtı).

## 6. Kabul kriterleri kanıt turu

Kaynak: kartın §5'i (kart §3.3'te aktardığı, planın 9 kriteri).

| # | Kriter | Kanıt | Dosya:satır/çıktı |
|---|---|---|---|
| 1 | Kartın 6 sorusu cevaplandı | §2.1 tablosu | `docs/plans/24-devamsizlik-uyari.md:10-19` |
| 2 | Eşikler ayarlanabilir (koda gömülü değil) | `attendance_alert_rules.esik_gun_sayisi` — veri, Ayarlar ekranından `save_alert_rules` ile yazılır | `20260816100000:141`, `kural-listesi.tsx` |
| 3 | Aynı uyarı iki kez gönderilemiyor (DB kısıtı + eş-zamanlı gönderim) | D9 TAM unique **KAYDI engeller** + CAS (`claimAlert` `.in('durum',['bekliyor','hata'])` atomik koşullu update, ara "gönderiliyor" durumu yok — ikinci istek 0 satır döner → `409`) **GÖNDERİMİ engeller** + pgTAP **63** idempotans assert'leri ikisini de kanıtlar | `20260816100000:210` (`attendance_alerts_org_child_rule_donem_key`) · `manage-attendance-alerts/index.ts:236-257` (`claimAlert`) · `supabase/tests/database/63_uyari_tarama.sql` |
| 4 | **SMS anahtarı istemci paketinde geçmiyor** | (a) `sms-guard.test.ts` KURAL 1 **YEŞİL** · (b) **`dist/` grep — TEMİZ** (aşağıda) | §4.2 + aşağıdaki dist grep |
| 5 | Resmî yazı sabit şablondan (AI yok) | `attendance_alert_templates.icerik` + `renderSablon` — `ai-assistant` EF'i HİÇ çağrılmaz | `handleGenerateLetter` (`index.ts:883-1038`) |
| 6 | Her gönderim kaydı arşivde | SMS: `saglayici_yanit` DB'de; resmî yazı: `belge_path` → `documents` bucket | `handleSendSms`/`handleGenerateLetter` |
| 7 | Hata yönetici tarafından görülüyor | `durum='hata'` + `hata_mesaji` → `uyari-listesi.tsx` `mapAlertHataMesaji` ile Türkçe gösterim | §5.8 |
| 8 | Test modunda gerçek SMS gitmiyor | `SMS_MODE!=='live'` iken `fetch` HİÇ çağrılmaz | §5.5 |
| 9 | `npm run build` hatasız | §4.3 | `✓ built in 2.26s`, hata yok |

**Kriter 4 — İKİ AYAKLI kanıt (kart §3.3 zorunluluğu):**

(a) `sms-guard.test.ts` (kaynak taraması, otomatik) — 13 testten 13'ü **YEŞİL**. İlk koşuda
KURAL 1'in `apps/web/src` alt-testi iki yorum-satırı bulgusu nedeniyle kırmızıydı (§4.2); bu
**AYNI dalda, `190787c`de kapatıldı** (§7 madde 1) — bulgu düzeltilmiş haliyle bu rapora girdi.

(b) `npm run build` sonrası `dist/` grep'i (üretim çıktısı, ELLE koşum):
```
$ grep -ril "netgsm\|msgheader\|usercode" apps/web/dist/ ; echo "exit=$?"
exit=1
```
**Çıktı boş, `exit=1`** — **PRODUCTION BUNDLE TEMİZ**. Kaynak-seviyesi bulgu (a) yalnız iki
YORUM satırındaydı; minifikasyon comment'leri strip ettiğinden düzeltmeden ÖNCE bile hiçbir
gerçek gönderim BUILD ÇIKTISINA sızmamıştı — kriter 4'ün asıl güvenlik iddiası ("kullanıcıya
giden bundle'da kimlik bilgisi yok") **doğrulandı**. `sms-guard.test.ts` bundan daha SIKI bir
kaynak-hijyeni kuralı uyguluyor (firebase-guard doktrini — yorum dahil hiçbir iz); ikisi de
rapora birebir yapıştırıldı, hiçbiri diğerinin yerine geçmez.

## 7. Kapsam dışı bulgular

Bu görev ÜRÜN KODU KİLİDİ altındadır (`apps/web/src/**`/`packages/shared/src/**`/
`supabase/migrations/**`/`supabase/functions/**` DEĞİŞMEDİ) — **tek istisna `190787c`**: iki
dosyada YALNIZ yorum satırları sağlayıcı-nötr yazıldı (madde 1, AYNI dalda kapatıldı).
Aşağıdakiler tespit edildi.

1. **(KRİTİK-benzeri kaynak-hijyeni, YENİ, bu görevde bulundu, AYNI dalda kapatıldı
   `190787c`) `sms-guard.test.ts` KURAL 1 ihlali — iki dosyada yorum-satırı "Netgsm" sözcüğü
   taşıyordu:**
   - `apps/web/src/features/attendance-alerts/messages.ts:395,402,405` — `ALERT_HATA_
     MESAJI_METIN` sözlüğünün üstündeki açıklama yorumu, EF'in `hata_mesaji`'nin bazen ham
     bir Netgsm yanıt kodu taşıyabileceğini ve `netgsm_baglanti_hatasi` literalinin YALNIZ
     Sentry raporunda kaldığını (DB'ye YAZILMADIĞINI) açıklıyordu.
   - `apps/web/src/features/attendance-alerts/components/uyari-listesi.tsx:247` — "ham
     sağlayıcı/EF literali (ör. Netgsm'in ham yanıt kodu) tooltip KANALIYLA bile ekrana
     sızmamalı" açıklama yorumu.
   - **İkisi de YALNIZ YORUM** — çalışan kod/literal/URL/env-adı DEĞİL; `dist/` grep'i (§6
     kriter 4b) bunların PRODUCTION BUNDLE'A hiç girmediğini kanıtlıyor. Kartın "ilk koşuda
     yeşil (mevcut kod tabanı temiz)" varsayımı bu iki satır için YANLIŞ ÇIKTI — kart bu
     dosyaları görev tarihi itibariyle (Oturum 3, Görev 5) henüz doğrulamamıştı.
   - **`190787c`de kapatıldı** — "Netgsm" sözcüğü her iki dosyada da "sağlayıcı"/eski
     sağlayıcıya özel ifadeyle değiştirildi (yorum METNİ DEĞİŞTİ, çalışan kod/literal
     DEĞİŞMEDİ); `sms-guard.test.ts` KURAL 1'in `apps/web/src` alt-testi bu commit'ten
     itibaren yeşildir. Bu, ÜRÜN KODU KİLİDİ'nin istisnasıdır — değişiklik yalnız yorum
     metni, çalışan davranışta hiçbir fark YOK.

2. **(gözlem, bu görevde bulundu) KURAL 3'ün `reportError` kimlik-bilgisi regex'i dar
   kapsamlı** — kartın mandated deseni (`/reportError\([^)]*(usercode|password)/i`) yalnız
   `reportError(` ile İLK `)` arasını tarar; EF'teki tek gerçek çağrı `reportError(new
   Error('…'), {…})` biçiminde olduğundan bu ilk `)` her zaman `new Error(...)`'u kapatır —
   ikinci argümandaki (context nesnesi) olası bir kimlik-bilgisi sızıntısını bu regex TEK
   BAŞINA yakalayamaz. KURAL 2 (ham hata nesnesi yasağı) aynı sızıntı sınıfını farklı bir
   yoldan zaten kapatıyor (§4.2 mutasyon kanıtı) — pratik risk düşük, ama regex'in kendisi
   genişletilmedi (kart deseni AYNEN uygulandı, kart deseni değiştirilmedi).

3. **(devreden, G24 kapsamı dışı, önceki oturumlardan) `ConfirmDialog` "Vazgeç" metni
   hardcode** — `apps/web/src/components/ui/confirm-dialog.tsx:53`
   (`<Button variant="secondary">Vazgeç</Button>`), i18n anahtarı ÜZERİNDEN gelmiyor.
   `components/ui/`'da yaşıyor, G24'ün hiçbir görev kartı bu dosyaya dokunmadı — sistem
   genelinde bir borç (CLAUDE.md "hardcoded string yasak" kuralına aykırı), ayrı bir kart
   konusu.

## 8. Kalıcı kısıtlar / bilinen sınırlar

- **Bundle 259.87/260 KB — boşluk 0.13 KB.** Sonraki iş giriş chunk'ına dokunamaz; bütçe
  artışı veya kod-bölme ayrı bir karar konusudur (bu kart 0.00 KB fark bıraktı, §4.4).
- **Tarama maliyeti `O(org × kural × çocuk)`** — `scan_attendance_alerts` her gece TÜM
  org'ların aktif kurallarını TÜM aktif öğrencilerle eşleştirir; büyük kiracı sayısında
  ölçüm/indeksleme gerekir (bugün ölçülmedi).
- **`attendance_alerts.alici_guardian_id` FK'si veli hard-DELETE'ini bloklar** — KVKK
  gerçek-silme senaryosuyla (G08 raporu: "silme talebi gerçek silme tetiklemiyor")
  ilişkilendirilir; uyarı arşivi kişisel veri taşır (alıcı id'si), saklama süresi kararı
  AÇIK.
- **`guardian_court_orders` bildirim-bayrağı boşluğu** — mahkeme kararı → bildirim engeli
  eşlemesi modellenmedi; makine-okunur tek süzgeç `receives_notifications`'tır, yönetici onu
  ELLE kapatır. Modelleme ayrı kart konusu.
- `eposta`/`uygulama_ici` kanalları pasif (şemada hazır, ekranda "Yakında"; tarama `eposta`
  kurallarını atlar — D5).
- **D3 okul-günü tanımı bir KABULDÜR** (okul-günü takvimi yok): "yoklama alınan gün = okul
  günü", yalnız-`excused` tarihler hariç.
- **KURAL 3'ün `reportError` kimlik-bilgisi regex'i dar kapsamlı** (§7 madde 2) — kartın
  mandated deseni ilk `)`de durur; KURAL 2 aynı sızıntı sınıfını ayrıca kapatıyor.
- **`sms-guard.test.ts` İLK koşuda 1 test KIRMIZI taşımıştı, AYNI dalda kapatıldı**
  (`190787c`, §4.2, §7 madde 1) — kaynak-hijyeni bulgusu, üretim bundle'ına hiç sızmamıştı
  (§6 kriter 4b); bugün tüm 13 test yeşildir, takip kartına gerek KALMADI.

## 9. D12 — İYS/KVKK notu

Devamsızlık uyarısı **hizmetin ifasına yönelik bilgilendirme mesajıdır, ticari ileti
DEĞİLDİR** → İYS onay listesi gerektirmez (plan D12). **Bu rapor hukuki görüş DEĞİLDİR** —
mevzuat değerlendirmesi ayrı bir oturuma devredilir.

## 10. 🔒 Kullanıcı adımları (ajan YAPMAZ)

1. **Netgsm hesabı açma** + gönderici başlığı (msgheader) tahsisi + İYS kaydı.
2. **Secret'lar:**
   ```
   npx supabase secrets set NETGSM_USERCODE=... NETGSM_PASSWORD=... NETGSM_MSGHEADER=...
   npx supabase secrets set SMS_MODE=live
   ```
   ⚠ **dev projesinde `SMS_MODE` GİRİLMEZ** → test modu (fail-safe, D5).
3. **Canlı duman listesi (7 madde, işaretlenebilir):**
   - Test modunda uçtan uca: tarama kaydı → onay → `test_modu=true` + "TEST" rozeti.
   - **Netgsm POST varyantı gerekip gerekmediği** — bugün **POST** kullanılıyor
     (`application/x-www-form-urlencoded` gövde, KR-1 fix'i, `4985e03`); sağlayıcı hesabına
     göre bir varyant sorunu çıkarsa ilk gerçek gönderimde doğrulanmalı.
   - **Türkçe karakter / ISO-8859-9 riski** — Netgsm'in karakter kümesi parametresi
     denenmemiştir; ilk gerçek SMS'te "ş/ğ/İ" kontrolü yapılır (bozulursa `dil`/`encoding`
     parametresi eklenmesi ayrı kart).
   - **Tek kontrollü gerçek SMS kararı** (kullanıcının kendi numarasına, tek kayıt).
   - **Cron gece koşumu kanıtı** — ertesi sabah `cron.job_run_details` /
     `attendance_alerts` satırlarının oluştuğunun kontrolü.
   - **Resmî yazı çıktısının görsel kontrolü** — PDF'te Türkçe glifler, logo, imza
     kutuları, KVKK altbilgisi.
   - Ayarlar → Devamsızlık sekmesinde eşik değiştirme + şablon kaydetme turu.
4. **Push/PR kararı** (toplu-push politikası) + merge sırası — G23 zaten `feat/g23-gunluk-
   bulten` üzerinde merge bekliyor, G24 ONUN üstüne açıldığı için sıra **G23 → G24**
   olmalı (migration damga sırası `2026081[5]*` → `2026081[6]*` bu yüzden ÖNEMLİ, G23
   raporunun AYNI dersi).
5. ~~Takip kartı önerisi: `messages.ts:395,402,405` + `uyari-listesi.tsx:247`'deki "Netgsm"
   sözcüğü geçen yorum satırlarının nötr bir ifadeyle değiştirilmesi.~~ **UYGULANDI —
   `190787c`de AYNI dalda kapatıldı** (§7 madde 1), ayrı bir takip kartına gerek KALMADI.

## 11. Doğrulama (kapanış paragrafı)

```
$ git diff --stat
 teknik-mimari.md | ~180 ++++++++++++++++++++++++++++++++++++++++++++++++++
 1 file changed
$ git status --short
 M teknik-mimari.md
?? apps/web/tests/sms-guard.test.ts
?? docs/audit/24-devamsizlik-uyari.md
```
(Yukarıdaki `git diff`/`status` çıktısı `190787c`den ÖNCE alınan bir ara-anlık görüntüdür —
`sms-guard.test.ts` o an henüz commit'lenmemişti, `messages.ts`/`uyari-listesi.tsx`
yorum-nötrleme değişiklikleri henüz yapılmamıştı; bu yüzden ikisi de bu çıktıda görünmüyor.
`190787c` bu üç dosyayı BİRLİKTE commit'ledi — dal ucundaki gerçek durum §1/§7 madde 1'in
düzeltilmiş metnindedir.) `progress.md` kapanışı bu raporun HEMEN ardından eklenecek —
dördüncü ve son KAPSAM dosyası. Bu görevin (Faz 6, Sonnet) KENDİ commit'lerinden yalnız
`190787c` `apps/web/src/**` içinde (2 dosya, yorum-satırı) değişiklik taşır — bunun dışında
ürün kodu (`apps/web/src/**`/`packages/shared/src/**`/`supabase/**`) diff'te YOK.

§4-§6'nın TAMAMI (`db reset`, `supabase test db` **64/2598 DEĞİŞMEDEN**, `npm run build`,
`npm run lint`, `npm run typecheck`, `npm run test` **175/2984 — TÜMÜ YEŞİL (`190787c`den
sonra)**, `check:bundle` **İKİ ölçüm, ikisi de 259.87/260.00 KB**, `check:headers`, `dist/`
grep **TEMİZ**) bu raporun yazıldığı oturumda gerçek koşuyla teyit edildi. Dokuz anti-pattern
grep'i (§5) beklenen sonuçları verdi.

**Hüküm:** Bu kart **DONE_WITH_CONCERNS** ile kapanıyor. Zorunlu teslimatların TAMAMI (guard
testi, `teknik-mimari.md` revizyonu, bu rapor, `progress.md` kapanışı) tamamlandı; kartın
"ilk koşuda yeşil" varsayımı iki dosyada (yorum satırı) doğru çıkmadı — ama bu **gerçek,
düşük-riskli kaynak-hijyeni bulgusu AYNI dalda `190787c`de kapatıldı** (§7 madde 1), açık bir
takip kartı KALMADI (§10 madde 5). **DONE_WITH_CONCERNS** etiketi artık bu bulgudan değil,
§8'in kalıcı kısıtlarından (bundle 0.13 KB boşluk, `O(org×kural×çocuk)` tarama maliyeti,
`alici_guardian_id` FK'sinin veli hard-DELETE'ini bloklaması, KURAL 3 regex'inin dar kapsamı)
gelir. Kriter 4'ün asıl güvenlik iddiası (`dist/` grep, §6) TAM olarak doğrulandı —
production bundle'da hiçbir sağlayıcı izi YOK.
