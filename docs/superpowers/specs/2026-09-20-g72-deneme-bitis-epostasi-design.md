# G72 — Deneme-Bitiş E-postası (Faz 8 madde 8.3, kod tarafı) — Tasarım

**Tarih:** 2026-09-20 · **Yol haritası:** `docs/superpowers/plans/2026-09-09-kalan-isler-yol-haritasi.md` Faz 8 madde 8.3 ("`pg_cron` + Resend;
U3'e bağlı; şablon hazır") · **Üst belgeler:** `emails/README.md` (`deneme-bitis.html` "gelecekteki özel pg_cron+SMTP gönderim işinin kaynağı"),
`teknik-mimari.md` §8.4 (e-posta şablonları, `bilgi@` göndereni, no-reply yasak), §7.2g (`pg_net` yasağı), G24 `scan_attendance_alerts` kalıbı
(`20260816110000_g24_uyari_tarama.sql:55-70`), G57 D1 `purge-storage` (yönetici düğmesi tetikleyici), §4.6 grant modeli.
**Kullanıcı kararları (brainstorm, 2026-09-20):** K1 zamanlama **7 gün + 1 gün önce** (aşama başına tek sefer) · K2 tetikleyici **panel düğmesi +
hazır Actions cron** (secret yokken "atlandı") · K3 alıcı **yalnız kurucu (owner)**, birden fazla owner varsa hepsi · tasarım 6 bölüm onaylandı.
Numaralar: G72 · rapor `docs/audit/73` · migration `20260922100000_g72_deneme_bitis_epostasi.sql` (G71'in `20260921100000`'inden sonra) · pgTAP
`120_g72_deneme_bitis.sql`. **Sıra bağımlılığı:** G71'in `/admin/system` ekranına 5. kart eklenir → G72 uygulaması G71 Dalga B'den sonra.

## 0. Keşif (Fable, koda karşı grep — 2026-09-20)

| Kalem | Bugün | Kaynak |
|---|---|---|
| Şablon | `emails/deneme-bitis.html` — inline CSS, tablo tabanlı, değişkenler `{{ .OkulAdi }}`, `{{ .BitisTarihi }}`, `{{ .YukseltmeURL }}`; Supabase Auth türü olmadığından `config.toml`'a BİLEREK bağlı değil; README "panele kopyalanmaz, gönderim kodunun kaynağı". Sürümleme `v<majör>.<minör>-<yıl>-<ay>`. | `emails/deneme-bitis.html:1-30`, `emails/README.md:53-60` |
| Deneme | `create_organization_with_setup` → `subscriptions(plan_code 'trial', status 'trialing', current_period_end now()+14 gün)`. Uygulama içi şerit `isTrialEndingSoon` (≤ 3 gün, `app-shell.tsx:26`); `isRenewalWarning` ≤ 7 gün (dashboard şeridi). | `20260905120000_g48_onboarding_tek_okul.sql:76`, `features/subscription/api.ts:116-134` |
| Alıcı | `organization_members(organization_id, user_id, role owner/admin/teacher/parent/accounting, status active/suspended)`; e-posta yalnız `auth.users.email` (DEFINER içinden `join auth.users`, `::text` cast — `20260920100000:477` kalıbı). Okulda iletişim e-postası kolonu YOK (`organizations.phone` var). | `20260727214711_platform.sql:37-46` |
| Köprü | `pg_net` YOK; cron'dan EF çağrılmaz (`scan_attendance_alerts` başlığı, `purge-storage/index.ts:11-18` D1 kararı). Actions'ta hiçbir `schedule:` yok; secret'lar `SUPABASE_ACCESS_TOKEN/PROJECT_REF/DB_PASSWORD`, `NETLIFY_*`, `SENTRY_*` (service_role anahtarı Actions'ta YOK). | `.github/workflows/*.yml` |
| EF kalıbı | `purge-storage`: `requireUser` + `resolveRole` + `destekKesmeKodu`, `corsUygula`, `reportError`; `claim_purge_queue`/`finalize_purge_batch` service-role RPC'leri; `console.error` yol/PII taşımaz. `platform-admin` EF aal2 kapısı `mfa_gerekli`. `verify_jwt = false` girişleri `config.toml:441-460` (health/lottery-verify/public-prereg — kendi oran sınırlarıyla). EF ortam değişkenleri yalnız `SUPABASE_URL`, `CORS_EK_ORIGIN` (+ secret'lar); uygulama taban URL'si için değişken YOK. | `supabase/functions/purge-storage/index.ts`, `_shared/rate-limit.ts`, `supabase/config.toml` |
| Outbox emsali | `attendance_alerts(durum bekliyor/gonderildi/hata/iptal, gonderim_tarihi, saglayici_yanit, hata_mesaji, test_modu)`, `unique (organization_id, child_id, rule_id, donem)`; tarama `scan_attendance_alerts(p_bugun date default null) returns integer`, cron `45 1 * * *`. | `20260816100000_g24_uyari_sema.sql:189-213`, `20260816110000_g24_uyari_tarama.sql:186` |
| Resend | Kodda YOK (`manage-staff` "resend" = daveti yeniden gönder). Resend REST: `POST https://api.resend.com/emails` `{from, to[], subject, html}` `Authorization: Bearer <key>`; gönderen domain doğrulaması 🔒 U3. | — |
| EF testleri | Saf TS modülleri vitest'ten relative import (`apps/web/tests/functions/rate-limit-kalan.test.ts` kalıbı: `npm:`/Deno sözdizimi taşımayan dosya); `deno check */index.ts` CI'da (`saas-ci.yml:63-65`). | `apps/web/tests/functions/` |

## 1. Kararlar

- **K0 Mimari:** üç katman — (1) DB: outbox tablosu + günlük `pg_cron` taraması (satır AÇAR, göndermez) + service-role claim/finalize RPC'leri +
  platform admin özet RPC'si; (2) yeni Edge Function `trial-emails` (gönderici; Resend); (3) tetikleyiciler: `/admin/system` düğmesi ve
  `.github/workflows/trial-emails.yml`. `pg_net`/webhook köprüsü YOK (doktrin korunur).
- **K1 Aşamalar:** `asama in ('7g','1g')`; hedef gün = `(timezone('Europe/Istanbul', current_period_end))::date - p_bugun` ∈ {7, 1}. Aynı döngüde
  (`period_end` aynı) aşama başına tek satır (`unique`). Süre uzatılırsa (`period_end` değişir) yeni döngü → yeni satırlar (kasıtlı: uzatılan
  deneme yeniden hatırlatılır). Uygulama içi şerit (≤ 3 gün) değişmez.
- **K2 Tetikleyici:** EF her çağrıda en fazla 50 satır işler; iki kimlik yolu (§3). Actions cron günlük `15 5 * * *` UTC (08:15 İstanbul;
  tarama `0 5` UTC'den 15 dk sonra). Secret'lar yokken cron adımı "atlandı" mesajıyla YEŞİL biter (kırmızı CI üretmez).
- **K3 Alıcı:** o okulda `organization_members.role = 'owner' and status = 'active'` olan HER üyenin `auth.users.email`'i (`email_confirmed_at`
  şartı aranmaz — davet/kayıt akışı zaten doğrulatır). E-posta outbox'ta SAKLANMAZ, gönderim anında çözülür (veri minimizasyonu). Kurucu yoksa
  satır `hata` + `alici_yok` (yeniden denenmez — `deneme_sayisi` 3'e çekilir).
- **K4 Kanal fail-closed:** `RESEND_API_KEY`, `TRIAL_EMAIL_FROM`, `APP_BASE_URL` üçü de tanımlı değilse EF `{kanal: 'yapilandirilmamis'}` döner,
  outbox'a DOKUNMAZ; panel bilgi metni gösterir. Yarım yapılandırmayla gönderim YOK.
- **K5 Yeniden deneme:** Resend hatası → `durum = 'hata'`, `deneme_sayisi + 1`, `hata_mesaji` (200 karakter, redaksiyondan geçmiş —
  `_shared/redaksiyon.ts`); `deneme_sayisi < 3` satırlar sonraki çağrıda yeniden claim edilir. `claimed_at` 10 dakikadan eskiyse kilit
  düşmüş sayılır (çöken EF çağrısı satırı sonsuza dek kilitlemez).
- **K6 Audit:** katalog DEĞİŞMEZ; outbox satırları (`sent_at`, `saglayici_id`) kaydın kendisidir. Düğme tıklaması EF içinde `console.info`
  (sayı; e-posta yok).
- **K7 Şablon tek kaynak:** `emails/deneme-bitis.html` KAYNAK kalır; EF `supabase/functions/trial-emails/sablon.ts` içinde aynı HTML'i dışa
  aktarır (`export const DENEME_BITIS_HTML = \`…\``); vitest parite bekçisi iki içeriğin (satır sonu normalize) BİREBİR eşit olmasını zorlar.
  Konu satırı: README tablosundaki "Deneme süreniz yakında bitiyor" (`sablon.ts` `KONU`; `1g` aşamasında "Deneme süreniz yarın bitiyor").

## 2. Sunucu — `20260922100000_g72_deneme_bitis_epostasi.sql`

Rollback yorumu: `cron.unschedule('scan-trial-notifications')`, 4 `drop function`, `drop table trial_notifications`.

### 2.1 Tablo

```sql
create table trial_notifications (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  asama text not null check (asama in ('7g','1g')),
  period_end timestamptz not null,
  durum text not null default 'bekliyor' check (durum in ('bekliyor','gonderildi','hata')),
  deneme_sayisi int not null default 0 check (deneme_sayisi >= 0),
  claimed_at timestamptz,
  sent_at timestamptz,
  saglayici_id text,
  hata_mesaji text,
  created_at timestamptz not null default now(),
  constraint trial_notifications_dongu_key unique (organization_id, asama, period_end)
);
create index on trial_notifications (durum, created_at);
alter table trial_notifications enable row level security;   -- policy YOK: istemci tam kapalı
```

Grant modeli kapalı (G40): tabloya HİÇ grant yazılmaz; yalnız DEFINER RPC'ler ve `service_role` (Supabase'in `service_role`'e verdiği
varsayılan ayrıcalıklar `public` şemasında G40 ile KALDIRILDI → claim/finalize RPC'leri DEFINER, tabloya doğrudan `service_role` erişimi de
gerekmez).

### 2.2 `scan_trial_notifications(p_bugun date default null) returns integer`

`security definer`, `set search_path = public, pg_temp`. `v_bugun = coalesce(p_bugun, (timezone('Europe/Istanbul', now()))::date)`.
Kaynak: `subscriptions s join organizations o … where s.status = 'trialing' and s.plan_code = 'trial' and o.status = 'active'`; hedef gün
`(timezone('Europe/Istanbul', s.current_period_end))::date - v_bugun`; `7 → '7g'`, `1 → '1g'`; `insert … on conflict on constraint
trial_notifications_dongu_key do nothing`; `return` eklenen satır sayısı. Üçlü revoke; `grant execute … to service_role` (cron `postgres`
olarak koşar — grant gerekmez, `pg_cron` emsali). `select cron.schedule('scan-trial-notifications', '0 5 * * *', $$select
public.scan_trial_notifications()$$);` — `cron.job` varlık kontrolüyle idempotent (emsal `20260816110000:269-275`).

### 2.3 `claim_trial_notifications(p_limit int default 50) returns table (id uuid, organization_id uuid, okul_adi text, asama text, period_end timestamptz, alici_epostalar text[])`

`security definer`; **kapı:** `auth.role() = 'service_role'` değilse `yetkisiz` (emsal `claim_purge_queue`). `p_limit` 1..100 dışı →
`gecersiz_girdi`. Aday: `durum in ('bekliyor','hata') and deneme_sayisi < 3 and (claimed_at is null or claimed_at < now() - interval '10
minutes')`, `order by created_at`, `for update skip locked`, `limit p_limit`; seçilenlere `claimed_at = now()`; dönüşte `alici_epostalar =
array(select u.email::text from organization_members m join auth.users u on u.id = m.user_id where m.organization_id = t.organization_id and
m.role = 'owner' and m.status = 'active' order by u.email)`. `not in (select` YASAK.

### 2.4 `finalize_trial_notification(p_id uuid, p_durum text, p_saglayici_id text default null, p_hata text default null) returns void`

`security definer`; `service_role` kapısı; `p_durum in ('gonderildi','hata')` değilse `gecersiz_girdi`; `gonderildi` → `sent_at = now(),
saglayici_id, hata_mesaji = null, claimed_at = null`; `hata` → `deneme_sayisi = deneme_sayisi + 1, hata_mesaji = left(p_hata, 200), claimed_at =
null`; `p_hata = 'alici_yok'` → `deneme_sayisi = 3` (K3). Satır yoksa `bulunamadi`.

### 2.5 `admin_trial_notification_summary() returns jsonb`

`security definer`, `stable`; `is_platform_admin` kapısı. `{bekleyen: count(durum='bekliyor'), hatali: count(durum='hata' and deneme_sayisi >= 3),
yeniden_denenecek: count(durum='hata' and deneme_sayisi < 3), son_gonderim: max(sent_at)}`. `grant execute … to authenticated` + üçlü revoke.

## 3. Edge Function `supabase/functions/trial-emails/index.ts`

- `config.toml`: `[functions.trial-emails] verify_jwt = false` — yorum: cron yolu JWT taşımaz; kimlik EF içinde iki yolla zorunlu, kendi oran sınırı.
- **Kimlik:** (a) `x-cron-secret` başlığı — `TRIAL_EMAIL_CRON_SECRET` ile sabit-zamanlı karşılaştırma (`crypto.subtle.timingSafeEqual` /
  uzunluk eşit değilse red; secret tanımsızsa yol KAPALI); (b) `Authorization: Bearer <JWT>` — `userClient.auth.getUser()` + `is_platform_admin`
  + `aal = 'aal2'` (`platform-admin` EF `mfa_gerekli` kalıbı). İkisi de yoksa `401 yetkisiz`. Oran sınırı `assertRate(service,
  'trial-emails:' + (cron ? 'cron' : user.id), 10, 3600)`.
- **Gövde:** `{action: 'send'}` (tek eylem; başka → `gecersiz_girdi`). Kanal kontrolü K4 → `{kanal: 'yapilandirilmamis', gonderilen: 0,
  hatali: 0, atlandi: 0}`. Aksi hâlde `claim_trial_notifications(50)` → her satır: `alici_epostalar` boşsa `finalize(hata,'alici_yok')`
  (`atlandi++`); değilse `sablon.ts` `doldur({okulAdi, bitisTarihi, yukseltmeUrl})` (HTML kaçışlı okul adı; `bitisTarihi` =
  `Intl.DateTimeFormat('tr-TR', {dateStyle: 'long', timeZone: 'Europe/Istanbul'})`; `yukseltmeUrl = APP_BASE_URL + '/settings/abonelik/plan'`),
  Resend `POST` (`from: TRIAL_EMAIL_FROM`, `to: alici_epostalar`, `subject`, `html`; `Idempotency-Key: <satır id>-<deneme>`); 2xx →
  `finalize(gonderildi, resend id)`; değilse `finalize(hata, redakteEt(mesaj))`. Dönüş `{kanal: 'resend', gonderilen, hatali, atlandi}`.
- **Saf modüller (vitest'ten import edilebilir, Deno sözdizimi yok):** `sablon.ts` (`DENEME_BITIS_HTML`, `KONU`, `doldur()`, `htmlKacis()`),
  `tarih.ts` (`bitisTarihiMetni(iso)`), `sonuc.ts` (`ozetle()` sayaçları). `index.ts` yalnız orkestrasyon.
- Log: `console.info('trial-emails', {gonderilen, hatali, atlandi})`; e-posta/okul adı log satırına YAZILMAZ; `reportError` Sentry (redaksiyonlu).

## 4. İstemci — `/admin/system` 5. Card "Deneme e-postaları" (G71 ekranı)

- `api/trial-emails.ts`: `fetchAdminTrialNotificationSummary()` (`supabase.rpc('admin_trial_notification_summary')`), `sendTrialEmails()`
  (`supabase.functions.invoke('trial-emails', {body: {action: 'send'}})` → `{kanal, gonderilen, hatali, atlandi}`); `keys.ts` `trialEmails()`.
- `components/deneme-epostalari-karti.tsx`: 3 sayı (bekleyen · yeniden denenecek · kalıcı hatalı) + son gönderim (`formatDestekZamani`) +
  "Gönder" (`ConfirmDialog`: "N bekleyen e-posta gönderilecek"). Sonuç toast: "3 gönderildi, 0 hatalı" / kanal yapılandırılmamış → kalıcı
  bilgi metni (Badge `neutral` "Kanal yapılandırılmadı" + caption "Resend anahtarı ve gönderen adresi tanımlanınca etkinleşir") ve düğme
  devre dışı; `mfa_gerekli` → mevcut MFA yönlendirme metni; `yetkisiz` → kart içi hata. 60 s yenileme (G71 K5 ile aynı). `bekleyen = 0` →
  düğme devre dışı. Metinler `messages.ts` `sistem.denemeEpostalari.*`; `sistem.cronIsleri`'ne `scan-trial-notifications` ("Deneme bitiş
  hatırlatmalarını tara · Her gün 08:00") — cron-etiket paritesi bekçisi zorlar.

## 5. Actions — `.github/workflows/trial-emails.yml`

`on: schedule: - cron: '15 5 * * *'` + `workflow_dispatch`. Tek iş `send`, `timeout-minutes: 5`, `concurrency: trial-emails`. Adım: secret'lar
(`TRIAL_EMAIL_CRON_SECRET`, `SUPABASE_PROJECT_REF`) env'e alınır; boşsa `echo "atlandı: secret tanımsız"` + `exit 0`; doluysa `curl --fail-with-body
-X POST https://$REF.supabase.co/functions/v1/trial-emails -H "x-cron-secret: $SECRET" -H "content-type: application/json" -d '{"action":"send"}'`
ve yanıtı adım özetine yazar. Kota: < 1 dk/gün. Not: `schedule` yalnız varsayılan dalda (`main`) çalışır — `dev`'de dosya durur, canlıya
merge'de etkinleşir (K8 dersi; dokümante).

## 6. Testler

- **pgTAP `120_g72_deneme_bitis.sql`:** fikstür 4 okul (deneme bitişine 7 gün / 1 gün / 8 gün / 7 gün ama `suspended`) + 1 ücretli okul. Assert:
  `scan(p_bugun)` 2 satır (`7g`, `1g`) · tekrar tarama 0 · 8 gün ve askıdaki okul satırsız · ücretli okul satırsız · uzatma sonrası yeni
  `period_end` ile 7 gün → yeni satır (eski satır duruyor) · `claim` service_role dışı `yetkisiz` · claim 2 satır + `claimed_at` dolu +
  `alici_epostalar` yalnız owner e-postası (admin/teacher hariç) · ikinci claim 0 (kilit) · `claimed_at` 11 dk geriye çekilince yeniden claim ·
  `finalize(gonderildi)` → `sent_at`, `finalize(hata)` ×3 → aday dışı · `alici_yok` → `deneme_sayisi = 3` · `admin_trial_notification_summary`
  platform admin değil → `yetkisiz`; sayılar · RLS: `authenticated` olarak `select` 0 satır / `insert` 42501 · `cron.job` `scan-trial-notifications`
  var · üçlü revoke (95 otomatik) · `not in` bekçisi otomatik.
- **vitest:** `tests/functions/trial-emails-sablon.test.ts` (parite bekçisi `emails/deneme-bitis.html` ↔ `sablon.ts`; `doldur` üç değişkeni
  değiştirir, HTML kaçış, `{{` kalıntısı yok; `bitisTarihiMetni('2026-10-01T20:59:59Z')` → "1 Ekim 2026" İstanbul) · `tests/routes/admin-system.
  test.tsx` 5. kart (bekleyen sayı, kanal yapılandırılmamış dalı, Gönder → invoke çağrısı + toast, `mfa_gerekli`, `bekleyen = 0` devre dışı) ·
  `cron-etiket-paritesi` (+1) · `ef-cors-guard` otomatik.
- **e2e:** `platform-sistem-egilim.spec.ts`'e (G71) ek adım: 5. kart görünür, yerelde secret yok → "Kanal yapılandırılmadı" metni.
- **deno:** `deno check supabase/functions/trial-emails/index.ts` (CI `*/index.ts` kapsar).

## 7. Güvenlik ve KVKK

Kurucu e-postası yalnız DEFINER içinde çözülür, tabloda/logda tutulmaz; `hata_mesaji` redaksiyonlu ve 200 karakter. EF cron yolu secret'sız
KAPALI (secret tanımsızken başlık gelse bile red). `verify_jwt = false` yalnız bu EF; oran sınırı 10/saat. Resend'e giden içerik: okul adı,
bitiş tarihi, yükseltme URL'si — kişisel veri yalnız alıcı adresi (sözleşme ilişkisi, KVKK m.5/2-c). Gönderen `bilgi@…` (no-reply yasak
korunur; `TRIAL_EMAIL_FROM` secret'ı). Şablon HTML'i platform-nötr üstbilgi kuralını korur (README).

## 8. Kapsam dışı / 🔒 kullanıcı adımları

- 🔒 U3: Resend hesabı + domain (SPF/DKIM/DMARC) · Supabase EF secret'ları `RESEND_API_KEY`, `TRIAL_EMAIL_FROM`, `APP_BASE_URL`,
  `TRIAL_EMAIL_CRON_SECRET` · GitHub secret `TRIAL_EMAIL_CRON_SECRET` · ilk gerçek gönderimde spam testi · `main`'e merge (schedule etkinleşir).
  `docs/superpowers/checklists/` altına G72 checklist.
- Kapsam dışı: "süre doldu" e-postası (şablon yok) · kura sonuç özeti şablonu (ayrı borç) · outbox listesi ekranı · okul tarafında
  "hatırlatma gönderildi" görünürlüğü · SMS · `attendance_alerts` e-posta kanalı (G24 D5 pasif kalır).

## 9. Uygulama sırası (writing-plans için öneri)

Dalga A (Sonnet-A: migration + pgTAP 120; Sonnet-B: `trial-emails/{sablon,tarih,sonuc}.ts` + vitest + `config.toml` + `messages.ts` metinleri +
`api/trial-emails.ts` + `keys.ts`) → Dalga B (Sonnet-A: `trial-emails/index.ts` + `deno check`; Sonnet-B: `deneme-epostalari-karti.tsx` +
`/admin/system` bağlama + test + Actions yml) → Dalga C (e2e adımı + görsel tur ön düzeltmeleri) → Dalga D (Fable: görsel tur; docs —
teknik-mimari §7.2ab, §8.4 güncelleme, §19; CLAUDE.md damga `20260922100000`; `emails/README.md` "gönderim işi yazıldı" notu; checklist; rapor 73;
hafıza).
