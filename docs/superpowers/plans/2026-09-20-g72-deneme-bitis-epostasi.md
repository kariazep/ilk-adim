# G72 — Deneme-Bitiş E-postası (8.3, kod tarafı) — Uygulama Planı

> **For agentic workers:** `fable-opus-sonnet` iş akışıyla dalga dalga koşulur (Opus böler → Sonnet-A ‖ Sonnet-B → Opus denetler). Fable kod yazmaz.
> Her Workflow çağrısından ÖNCE `cd "E:/Proje/Kayıt"`. **Sıra:** G71 Dalga B commit'inden SONRA (5. kart `/admin/system`'e biner).

**Hedef:** deneme aboneliği bitişine 7 gün ve 1 gün kala kurucuya e-posta — DB outbox + günlük `pg_cron` taraması (satır açar, göndermez) +
yeni `trial-emails` Edge Function (Resend; secret'lar yoksa fail-closed) + `/admin/system`'de "Deneme e-postaları" kartı ve Gönder düğmesi +
günlük Actions cron dosyası (secret yoksa "atlandı"). Gerçek gönderim 🔒 U3 (Resend/domain) sonrası açılır.
**Spec:** `docs/superpowers/specs/2026-09-20-g72-deneme-bitis-epostasi-design.md` (§0 keşif, K0-K7, §2 SQL, §3 EF, §4 istemci, §5 Actions,
§6 test, §7 güvenlik, §8 🔒). **Plan Rev. 1:** claim/finalize RPC'leri gövde içi `auth.role()` kapısı yerine `claim_purge_queue` emsali
(`20260909160000_g57_purge_queue_rpc.sql:30-35`) — EXECUTE yalnız `service_role`'a grant, gövdede ek kapı yok (pgTAP `authenticated` → 42501).

## Küresel kısıtlar

- Migration **`supabase/migrations/20260922100000_g72_deneme_bitis_epostasi.sql`** (G71 `20260921100000`'den BÜYÜK). Rollback yorumu başta.
  Yeni tablo `trial_notifications` RLS AÇIK + policy YOK + grant YOK (grant modeli kapalı; DEFINER RPC'ler okur/yazar). Fonksiyonlar: üçlü
  revoke; `scan_trial_notifications` + `claim_…` + `finalize_…` → `grant execute … to service_role` (yalnız); `admin_trial_notification_summary` →
  `grant execute … to authenticated` (kapı gövdede, `is_platform_admin`). `NOT IN (select …)` YASAK. `cron.schedule` idempotent blok
  (`20260816110000_g24_uyari_tarama.sql:269-275` kalıbı). pgTAP `supabase/tests/database/120_g72_deneme_bitis.sql`.
- Edge Function `supabase/functions/trial-emails/` — `config.toml` `[functions.trial-emails] verify_jwt = false` (yorumlu; `health` emsali
  `config.toml:451-454`). İskelet `purge-storage/index.ts` (corsHeaders/json/err + `corsUygula` + `reportError` + dış try/catch +
  `Deno.serve(async (req) => corsUygula(await handleRequest(req), req))`). `assertRate(service, key, limit, windowSec)` (`_shared/rate-limit.ts:58`),
  `RateLimitExceededError`, `redakteEt` (`_shared/redaksiyon.ts:94`). Deno'ya özgü sözdizimi YALNIZ `index.ts`'te; `sablon.ts`/`tarih.ts`/
  `sonuc.ts` SAF TS (vitest relative import — `tests/functions/rate-limit-kalan.test.ts` kalıbı). `deno check supabase/functions/trial-emails/index.ts`.
- UI metni yalnız `features/platform-admin/messages.ts` (`sistemEkrani.denemeEpostalari.*`, `sistemEkrani.cronIsleri` +1). Ham `<button>` YOK;
  `ConfirmDialog`, `Badge` (5 tone), `Button`, `Card`. `dark:`/hex YASAK.
- Testler: pgTAP 120 (`plan(N)` gerçek; K4 sahte-yeşil kuralı); vitest hedefli; `tsc --noEmit`; Sonnet'ler `npm run build` KOŞMAZ, commit ATMAZ.
  Yerel Supabase `npx -y supabase@2.116.0 db reset` / `test db`. Opus kapısı: sahiplik + `tsc` + vitest + `test db` (A) + `deno check` (B).

---

## Dalga A — SQL + pgTAP · EF saf modüller + sözlük + API (1 koşu · `G72-A`)

> **A KAPANDI 2026-09-21** — `wf_a82268a2` (4 ajan, ≈ 0,70 M, 32 dk, kabul tur 0). Commit `1878caa8`. Plan boşlukları: yeni RLS tablo → `mfa_aal2_kapisi` + `destek_yazma_bekci` (bekçiler 66/90, Sonnet ekledi); `95_g40` kapalı liste (B'ye kondu); `doldur()` baştaki HTML yorumunu düşürür (şablon yorumunda örnek `{{ .X }}`). Takvim testi hijyeni de bu koşuda (26 test yeşil).

**Arayüz (A ↔ B, ÖNCEDEN sabit — spec §2):**

| Öğe | Sözleşme |
|---|---|
| `trial_notifications` | spec §2.1 DDL birebir (`asama '7g'\|'1g'`, `durum 'bekliyor'\|'gonderildi'\|'hata'`, `deneme_sayisi`, `claimed_at`, `sent_at`, `saglayici_id`, `hata_mesaji`, `unique (organization_id, asama, period_end)` adı `trial_notifications_dongu_key`) |
| `scan_trial_notifications(p_bugun date default null) returns integer` | eklenen satır sayısı; hedef gün `(timezone('Europe/Istanbul', s.current_period_end))::date - v_bugun` ∈ {7 → '7g', 1 → '1g'}; `s.status='trialing' and s.plan_code='trial' and o.status='active'`; `on conflict on constraint trial_notifications_dongu_key do nothing`; cron `scan-trial-notifications` `0 5 * * *` |
| `claim_trial_notifications(p_limit int default 50) returns table (id uuid, organization_id uuid, okul_adi text, asama text, period_end timestamptz, alici_epostalar text[])` | `p_limit` 1..100 dışı → `gecersiz_girdi`; aday `durum in ('bekliyor','hata') and deneme_sayisi < 3 and (claimed_at is null or claimed_at < now() - interval '10 minutes')`, `order by created_at`, `for update skip locked`, `limit p_limit`; seçilenlere `claimed_at = now()`; `alici_epostalar = array(select u.email::text from organization_members m join auth.users u on u.id = m.user_id where m.organization_id = t.organization_id and m.role = 'owner' and m.status = 'active' order by u.email)` |
| `finalize_trial_notification(p_id uuid, p_durum text, p_saglayici_id text default null, p_hata text default null) returns void` | `p_durum ∉ ('gonderildi','hata')` → `gecersiz_girdi`; satır yok → `bulunamadi`; `gonderildi` → `sent_at=now(), saglayici_id, hata_mesaji=null, claimed_at=null`; `hata` → `deneme_sayisi+1, hata_mesaji=left(p_hata,200), claimed_at=null`; `p_hata='alici_yok'` → `deneme_sayisi=3` |
| `admin_trial_notification_summary() returns jsonb` | `{"bekleyen","hatali","yeniden_denenecek","son_gonderim"}` (`hatali` = `durum='hata' and deneme_sayisi>=3`, `yeniden_denenecek` = `durum='hata' and deneme_sayisi<3`, `son_gonderim` = `max(sent_at)` ISO ya da null); `is_platform_admin` kapısı → `yetkisiz` |
| `supabase/functions/trial-emails/sablon.ts` | `export const DENEME_BITIS_HTML: string` (= `emails/deneme-bitis.html` içeriği BİREBİR, satır sonları `\n`) · `export const KONU = { '7g': 'Deneme süreniz yakında bitiyor', '1g': 'Deneme süreniz yarın bitiyor' } as const` · `export function htmlKacis(s: string): string` (`& < > " '`) · `export function doldur(d: { okulAdi: string; bitisTarihi: string; yukseltmeUrl: string }): string` (üç `{{ .X }}` değişkeni `replaceAll`; `okulAdi` kaçışlı; kalan `{{` varsa `throw new Error('sablon_degiskeni')`) |
| `trial-emails/tarih.ts` | `export function bitisTarihiMetni(iso: string): string` — `Intl.DateTimeFormat('tr-TR', { dateStyle: 'long', timeZone: 'Europe/Istanbul' })` |
| `trial-emails/sonuc.ts` | `export interface GonderimSonucu { kanal: 'resend' \| 'yapilandirilmamis'; gonderilen: number; hatali: number; atlandi: number }` · `export function bosSonuc(kanal): GonderimSonucu` |
| `api/trial-emails.ts` | `export interface TrialNotificationSummary { bekleyen: number; hatali: number; yenidenDenenecek: number; sonGonderim: string \| null }` · `fetchAdminTrialNotificationSummary(): Promise<TrialNotificationSummary>` · `export type TrialEmailKanal = 'resend' \| 'yapilandirilmamis'` · `export interface TrialEmailSonuc { kanal: TrialEmailKanal; gonderilen: number; hatali: number; atlandi: number }` · `sendTrialEmails(): Promise<TrialEmailSonuc>` (`supabase.functions.invoke('trial-emails', { body: { action: 'send' } })`; `error` → `throw new Error(<gövde error kodu ?? 'bilinmeyen'>)`) |
| `keys.ts` | `trialEmails: () => ['platform-admin','veri','trial-emails'] as const` |
| `messages.ts` | aşağıdaki blok |

**Sonnet-A — migration + pgTAP.** Dosyalar: `supabase/migrations/20260922100000_g72_deneme_bitis_epostasi.sql` (YENİ), `supabase/tests/database/
120_g72_deneme_bitis.sql` (YENİ).

1. Rollback yorumu: `select cron.unschedule('scan-trial-notifications'); drop function if exists public.admin_trial_notification_summary();
   drop function if exists public.finalize_trial_notification(uuid, text, text, text); drop function if exists public.claim_trial_notifications(int);
   drop function if exists public.scan_trial_notifications(date); drop table if exists public.trial_notifications;`.
2. Tablo (spec §2.1 DDL birebir) + `create index on trial_notifications (durum, created_at);` + `alter table … enable row level security;` (policy yok).
3. `scan_trial_notifications`:

   ```sql
   create or replace function public.scan_trial_notifications(p_bugun date default null)
   returns integer language plpgsql security definer set search_path = public, pg_temp as $$
   declare v_bugun date := coalesce(p_bugun, (timezone('Europe/Istanbul', now()))::date); v_sayi int;
   begin
     insert into trial_notifications (organization_id, asama, period_end)
     select s.organization_id,
            case (timezone('Europe/Istanbul', s.current_period_end))::date - v_bugun when 7 then '7g' else '1g' end,
            s.current_period_end
       from subscriptions s
       join organizations o on o.id = s.organization_id and o.status = 'active'
      where s.status = 'trialing' and s.plan_code = 'trial'
        and (timezone('Europe/Istanbul', s.current_period_end))::date - v_bugun in (7, 1)
     on conflict on constraint trial_notifications_dongu_key do nothing;
     get diagnostics v_sayi = row_count;
     return v_sayi;
   end; $$;
   ```
   Üçlü revoke + `grant execute … to service_role`. Cron: `do $$ begin if not exists (select 1 from cron.job where jobname =
   'scan-trial-notifications') then perform cron.schedule('scan-trial-notifications', '0 5 * * *', $c$select public.scan_trial_notifications()$c$);
   end if; end $$;` (`20260816110000:269-275` biçimi).
4. `claim_trial_notifications` — arayüz tablosu; gövde: `update trial_notifications t set claimed_at = now() where t.id in (select c.id from
   trial_notifications c where … order by c.created_at for update skip locked limit p_limit) returning t.id, t.organization_id,
   (select o.name from organizations o where o.id = t.organization_id), t.asama, t.period_end, array(...)`. (`in (select` → pozitif liste, bekçi yalnız
   `not in (select` tarar.) `p_limit` kapısı en başta. Üçlü revoke + `grant execute … to service_role`.
5. `finalize_trial_notification` — arayüz; `get diagnostics` ile satır yoksa `bulunamadi`. Üçlü revoke + `service_role` grant.
6. `admin_trial_notification_summary` — `is_platform_admin` kapısı (`20260913100000_g60_platform_ap5.sql:72-74`), `stable`; `jsonb_build_object(
   'bekleyen', …, 'hatali', …, 'yeniden_denenecek', …, 'son_gonderim', (select max(sent_at) …))`. Üçlü revoke + `grant execute … to authenticated`.
7. pgTAP 120 — iskelet `118:56-60`; önek `aaaaaa72-…`, okullar `72101010-…` (7 gün), `72202020-…` (1 gün), `72303030-…` (8 gün), `72404040-…`
   (7 gün ama `suspended`), `72505050-…` (ücretli `g72_test` plan, `active`). Kullanıcılar: U1 platform admin, U2 owner (okul 1, `owner-72@test.local`),
   U3 admin (okul 1 — alıcı OLMAMALI), U4 owner (okul 2), U5 ikinci owner (okul 1, `owner2-72@test.local`). `v_bugun` sabit: `(timezone(
   'Europe/Istanbul', now()))::date`; abonelik `current_period_end = timezone('Europe/Istanbul', (v_bugun + 7)::timestamp + interval '10 hours')`
   (İstanbul 10:00) vb. Assert'ler: (a) `scan(v_bugun)` = 2; satırlar `('7g', okul1)`, `('1g', okul2)`; okul 3/4/5 satırsız; (b) tekrar `scan` = 0;
   (c) `update subscriptions set current_period_end = +37 gün` (okul 1) → `scan(v_bugun + 30)` = 1 yeni satır (eski satır duruyor → toplam 3);
   (d) `set local role authenticated` (U2 jwt) → `claim_trial_notifications(50)` `throws_ok` 42501 (`permission denied for function`);
   `admin_trial_notification_summary()` → `yetkisiz`; `select count(*) from trial_notifications` → 42501 (RLS + grant yok → izin hatası);
   (e) `set local role service_role` → claim(50) 3 satır, `claimed_at` dolu, okul 1 satırında `alici_epostalar = array['owner-72@test.local',
   'owner2-72@test.local']` (U3 admin yok), `okul_adi` dolu; ikinci claim 0; `update … set claimed_at = now() - interval '11 minutes'` → claim 3;
   (f) `finalize(id1, 'gonderildi', 're_123')` → `sent_at` dolu, `durum='gonderildi'`; `finalize(id2, 'hata', null, 'x')` ×3 → `deneme_sayisi=3`,
   claim'de artık yok; `finalize(id3, 'hata', null, 'alici_yok')` → `deneme_sayisi=3`; `finalize(gen_random_uuid(), 'gonderildi')` → `bulunamadi`;
   `finalize(id1, 'bekliyor')` → `gecersiz_girdi`; `claim(0)`/`claim(101)` → `gecersiz_girdi`; (g) U1 → `summary` `bekleyen=0, hatali=2,
   yeniden_denenecek=0, son_gonderim` dolu; (h) `cron.job` `scan-trial-notifications` var, `schedule='0 5 * * *'`; (i) fonksiyon nitelikleri
   (`prosecdef`, `proconfig`), tablo `relrowsecurity = true`, `has_table_privilege('authenticated','trial_notifications','select') = false`.

Kabul (A): `db reset` temiz; `test db` TÜM PASS (120 dahil); `grep -c "revoke all on function"` = 4; `grep -c "grant execute"` = 4 (3 service_role
+ 1 authenticated); `grep -ci "not in (select"` = 0; `git diff --name-only` yalnız 2 dosya.

**Sonnet-B — EF saf modüller + sözlük + API + config.** Dosyalar: `supabase/functions/trial-emails/sablon.ts`, `tarih.ts`, `sonuc.ts` (3 YENİ),
`apps/web/tests/functions/trial-emails-sablon.test.ts` (YENİ), `supabase/config.toml` (+1 blok), `apps/web/src/features/platform-admin/messages.ts`
(EKLEME), `apps/web/src/features/platform-admin/api/trial-emails.ts` (YENİ), `api/keys.ts` (+1), `api.ts` (+1 `export *`).

1. `sablon.ts`: `DENEME_BITIS_HTML` = `emails/deneme-bitis.html` dosyasının TAM içeriği (template literal; backtick/`${` karakteri varsa kaçış);
   `KONU`, `htmlKacis`, `doldur` (arayüz). `tarih.ts`, `sonuc.ts` arayüz.
2. `tests/functions/trial-emails-sablon.test.ts`: (a) parite — `readFileSync('emails/deneme-bitis.html')` (`\r\n` → `\n`, sondaki boşluk kırp) ===
   `DENEME_BITIS_HTML` aynı normalize; (b) `doldur({okulAdi: 'A & B <x>', …})` çıktısında `A &amp; B &lt;x&gt;`, üç değişken yok, `{{` yok;
   (c) eksik değişken senaryosu: `DENEME_BITIS_HTML`'de olmayan bir `{{ .Y }}`'li sahte şablonla `doldur` → hata (fonksiyon şablonu parametre
   alabilmeli: `doldur(d, sablon = DENEME_BITIS_HTML)`); (d) `bitisTarihiMetni('2026-10-01T20:59:59Z')` = `'1 Ekim 2026'`, `('2026-10-01T21:00:00Z')`
   = `'2 Ekim 2026'`; (e) `KONU['7g']`/`['1g']` metinleri; (f) `bosSonuc('yapilandirilmamis')` sıfırlar.
3. `config.toml`: `[functions.trial-emails]` + yorum ("cron yolu JWT taşımaz; kimlik EF içinde iki yolla — x-cron-secret ya da platform admin aal2;
   kendi oran sınırı trial-emails:{kimlik} 10/saat") + `verify_jwt = false`.
4. `messages.ts` — `sistemEkrani` içine:

   ```ts
   denemeEpostalari: {
     baslik: 'Deneme e-postaları',
     aciklama: 'Deneme süresi bitmek üzere olan okulların kurucularına hatırlatma (7 gün ve 1 gün kala).',
     bekleyen: 'Bekleyen', yenidenDenenecek: 'Yeniden denenecek', hatali: 'Gönderilemedi',
     sonGonderim: (zaman: string) => `Son gönderim: ${zaman}`, sonGonderimYok: 'Henüz gönderim yapılmadı.',
     gonder: 'Gönder',
     onayBaslik: 'E-postalar gönderilsin mi?',
     onayAciklama: (n: number) => `${n} bekleyen hatırlatma e-postası kurucu adreslerine gönderilecek.`,
     sonuc: (g: number, h: number, a: number) => `${g} gönderildi, ${h} gönderilemedi, ${a} alıcısız atlandı.`,
     kanalYok: 'Kanal yapılandırılmadı',
     kanalYokAciklama: 'Resend anahtarı ve gönderen adresi tanımlanınca etkinleşir.',
     mfaGerekli: 'Gönderim için iki aşamalı doğrulama gerekir.',
     hata: 'Gönderim başlatılamadı.',
   },
   ```
   ve `cronIsleri`'ne `'scan-trial-notifications': { ad: 'Deneme bitiş hatırlatmalarını tara', zaman: 'Her gün 08:00' }`.
5. `api/trial-emails.ts` + `keys.ts` + `api.ts` arayüz.

Kabul (B): `npx vitest run tests/functions/trial-emails-sablon.test.ts tests/cron-etiket-paritesi.test.ts` yeşil (cron bekçisi A'nın migration'ı
ile 8 ad — Opus tek koşuda ölçer; A'sız koşuda kırmızı BEKLENİR ve raporda not düşülür); `tsc` temiz; `git diff --name-only` yalnız 8 dosya.

**Opus kapısı (A):** `db reset` + `test db` TÜM PASS; `tsc`; iki vitest (cron bekçisi 8 ad); `git diff --name-only` = 10 dosya. Fable: build +
lint + commit `feat(g72): Dalga A …`.

---

## Dalga B — EF gövdesi · kart + Actions (1 koşu · `G72-B`; A commit'inden SONRA)

> **B KAPANDI 2026-09-21** — `wf_f6ab980d` (7 ajan, ≈ 0,85 M, 25 dk, kabul tur 1: `tests/ef-cors-guard.test.ts` EF sayısı 22→23 SAHİPSİZDİ). Commit `524e68fd`. `deno` yerelde yok → `npx -y deno@2.9.6 check`. Görsel tur: Gönder → aal2 → EF `yapilandirilmamis` → bilgi modu, outbox dokunulmadı; yeni EF için yığın `stop`+`start` gerekti (`docker restart` 404). Kusurlar V-4 Badge / V-5 Gönder tam genişlik → D-1.

**Sonnet-A — `supabase/functions/trial-emails/index.ts`** (YENİ; tek dosya).

1. İskelet `purge-storage/index.ts:37-100` (corsHeaders, `json`, `ERROR_STATUS` {yetkisiz 401, gecersiz_girdi 400, hiz_siniri 429, mfa_gerekli 403},
   `serviceClient()`, dış try/catch + `reportError(e, { fn: 'trial-emails', … })`, `Deno.serve(async (req) => corsUygula(await handleRequest(req), req))`).
2. Kimlik: (a) `const cronSecret = Deno.env.get('TRIAL_EMAIL_CRON_SECRET') ?? ''; const verilen = req.headers.get('x-cron-secret') ?? '';`
   `cronSecret.length > 0 && sabitZamanliEsit(verilen, cronSecret)` → `kimlik = { tur: 'cron' }` (`sabitZamanliEsit`: uzunluklar farklıysa false,
   `crypto.subtle.timingSafeEqual(new TextEncoder().encode(a), new TextEncoder().encode(b))`); (b) aksi hâlde `Authorization` → `userClient`
   (`platform-admin/index.ts:160-186` kalıbı: `auth.getUser`, `profiles.is_platform_admin`), aal: token payload `JSON.parse(atob(token.split('.')[1]
   .replace(/-/g,'+').replace(/_/g,'/')))?.aal !== 'aal2'` → `json(403, { error: 'mfa_gerekli' })` (token `getUser` ile doğrulandı; claim aynı token'dan);
   `kimlik = { tur: 'admin', userId }`. Hiçbiri → `json(401, { error: 'yetkisiz' })`. Oran: `assertRate(service, 'trial-emails:' + (cron ? 'cron' :
   userId), 10, 3600)` → `RateLimitExceededError` → 429 `hiz_siniri`.
3. Gövde `{ action: 'send' }` değilse 400. Kanal: `RESEND_API_KEY`, `TRIAL_EMAIL_FROM`, `APP_BASE_URL` — biri boşsa `json(200, bosSonuc(
   'yapilandirilmamis'))` (outbox'a DOKUNMAZ). Aksi: `service.rpc('claim_trial_notifications', { p_limit: 50 })`; her satır: `alici_epostalar`
   boş → `finalize(id, 'hata', null, 'alici_yok')`, `atlandi++`; değilse `html = doldur({ okulAdi, bitisTarihi: bitisTarihiMetni(period_end),
   yukseltmeUrl: APP_BASE_URL.replace(/\/$/, '') + '/settings/abonelik/plan' })`, `fetch('https://api.resend.com/emails', { method: 'POST',
   headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', 'Idempotency-Key': id + '-' + denemeNo }, body: JSON.stringify({
   from, to: alici_epostalar, subject: KONU[asama], html }) })`; `res.ok` → `finalize(id, 'gonderildi', (await res.json()).id ?? null)`,
   `gonderilen++`; değilse `finalize(id, 'hata', null, redakteEt((await res.text()).slice(0, 200)))`, `hatali++`. `denemeNo` claim satırında yok →
   `Idempotency-Key` = `id + '-' + Date.now()` YERİNE `id` (Resend idempotency 24 s; yeniden denemede aynı anahtar aynı sonuç — kabul edilebilir,
   yorumla). `console.info('trial-emails', { kanal: 'resend', gonderilen, hatali, atlandi })`. Dönüş `json(200, { kanal: 'resend', gonderilen, hatali, atlandi })`.
4. Log/rapor satırlarında e-posta/okul adı YOK.

Kabul (B-A): `deno check supabase/functions/trial-emails/index.ts` temiz; `npx vitest run tests/ef-cors-guard.test.ts tests/sentry-ctx-guard.test.ts`
yeşil; `grep -c "console.error\|console.info" index.ts` satırlarında `email`/`okul` sözcüğü yok (grep kanıtı); `git diff --name-only` yalnız 1 dosya.

**Sonnet-B — kart + `/admin/system` bağlama + test + Actions.** Dosyalar: `apps/web/src/features/platform-admin/components/deneme-epostalari-karti.tsx`
(YENİ), `apps/web/src/routes/admin/system.tsx` (5. kart mount), `apps/web/tests/routes/admin-system.test.tsx` (EKLEME), `.github/workflows/trial-emails.yml` (YENİ).

1. `DenemeEpostalariKarti()`: `ozetQuery = useQuery({ queryKey: platformAdminKeys.trialEmails(), queryFn: fetchAdminTrialNotificationSummary,
   refetchInterval: 60_000, retry: 1 })`; `gonderMutation = useMutation({ mutationFn: sendTrialEmails, onSuccess: (s) => { s.kanal ===
   'yapilandirilmamis' ? setKanalYok(true) : toast.success(M.sonuc(s.gonderilen, s.hatali, s.atlandi)); queryClient.invalidateQueries({ queryKey:
   platformAdminKeys.trialEmails() }) }, onError: (e) => toast.error(e.message.includes('mfa_gerekli') ? M.mfaGerekli : M.hata) })`. `Card`:
   3 sayı (`Stat` ×3 `grid sm:grid-cols-3`), `p.text-caption` son gönderim (`formatDestekZamani`) / `sonGonderimYok`; `kanalYok` durumunda
   `Badge tone="neutral"` `M.kanalYok` + caption `M.kanalYokAciklama`, düğme YOK; aksi `Button` `M.gonder` (`disabled={bekleyen === 0 ||
   gonderMutation.isPending}`) → `ConfirmDialog` (`M.onayBaslik`, `M.onayAciklama(bekleyen)`). `kanalYok` bilgisi ilk gönderim denemesinden gelir
   (özet RPC'si kanal bilmez) — düğme ilk tıklamada `yapilandirilmamis` dönerse kart kalıcı bilgi moduna geçer (state).
2. `system.tsx`: Oran kartından sonra `<DenemeEpostalariKarti />` (`md:col-span-2` değil, tek hücre).
3. Test eklemeleri (`fetchAdminTrialNotificationSummary` + `sendTrialEmails` mock): (a) sayılar + `sonGonderim`; (b) `bekleyen 0` → düğme disabled;
   (c) Gönder → ConfirmDialog → onay → `sendTrialEmails` çağrısı + toast `M.sonuc(3,0,1)` + özet yeniden çekilir; (d) `yapilandirilmamis` →
   `M.kanalYok` + düğme yok; (e) `Error('mfa_gerekli')` → `M.mfaGerekli` toast; (f) `refetchInterval` 60 000.
4. `.github/workflows/trial-emails.yml`:

   ```yaml
   name: trial-emails
   # G72 K2 — günlük deneme-bitiş e-posta gönderimi. `schedule` yalnız varsayılan
   # dalda (main) çalışır; secret'lar tanımsızken adım "atlandı" ile YEŞİL biter.
   on:
     schedule:
       - cron: '15 5 * * *'   # 08:15 Europe/Istanbul; DB taraması 0 5 (08:00)
     workflow_dispatch: {}
   concurrency:
     group: trial-emails
     cancel-in-progress: false
   jobs:
     send:
       runs-on: ubuntu-latest
       timeout-minutes: 5
       steps:
         - name: Gönderim ucunu çağır
           env:
             SECRET: ${{ secrets.TRIAL_EMAIL_CRON_SECRET }}
             REF: ${{ secrets.SUPABASE_PROJECT_REF }}
           run: |
             if [ -z "$SECRET" ] || [ -z "$REF" ]; then
               echo "atlandı: TRIAL_EMAIL_CRON_SECRET ya da SUPABASE_PROJECT_REF tanımsız" >> "$GITHUB_STEP_SUMMARY"; exit 0; fi
             curl --fail-with-body -sS -X POST "https://$REF.supabase.co/functions/v1/trial-emails" \
               -H "x-cron-secret: $SECRET" -H "content-type: application/json" -d '{"action":"send"}' | tee -a "$GITHUB_STEP_SUMMARY"
   ```

Kabul (B-B): `npx vitest run tests/routes/admin-system.test.tsx tests/features/kart-basligi-paritesi.test.ts tests/design-guard.test.ts` yeşil;
`tsc` temiz; `git diff --name-only` yalnız 4 dosya; yml'de `secrets.` yalnız `env:` altında.

**Opus kapısı (B):** `deno check`; vitest; `tsc`; sahiplik 5 dosya. Fable: build + `check:bundle` + lint + commit `feat(g72): Dalga B …`.

---

## Dalga C — e2e adımı (1 Sonnet · `G72-C`) + Fable görsel turu

> **C KAPANDI 2026-09-21** — `wf_09e962fb` (5 ajan, ≈ 0,51 M, 22 dk, kabul tur 1: cron sayacı 9→10 bayattı — A/B kapanışında e2e koşulmuyor). Commit `8f0b5171`. e2e 3/3 (~6 s). **D-1** `wf_06175c8a` (3 ajan, ≈ 0,25 M, 8 dk, tur 0) commit `56fefab6`: V-4/V-5 + cron sayacı `cronIsleri` anahtar sayısından.

**Sonnet-A:** `apps/web/e2e/platform-sistem-egilim.spec.ts` (EKLEME): `/admin/system`'de `getByRole('heading', { name:
PLATFORM_ADMIN_METIN.sistemEkrani.denemeEpostalari.baslik })` görünür; Gönder düğmesi (bekleyen 0 → disabled) ya da — `yeniOkulKur` deneme
aboneliği 14 günlük olduğundan tarama satır açmaz — `bekleyen` "0"; `page.request.post('/functions/v1/trial-emails', { headers: { apikey }, data:
{ action: 'send' } })` → 401 (`yetkisiz`; ne secret ne JWT). Kabul: spec 3 ardışık koşu yeşil; `git diff --name-only` 1 dosya.
**Fable görsel tur:** 5. kart iki durum (kanal yok / normal — yerelde kanal yok), 1280/375, iki tema. Kusurlar `G72-D1`.

## Dalga D — Fable belge kapanışı

> **D KAPANDI 2026-09-21** — rapor 73, §7.2ab, §8.4 notu, §19, CLAUDE.md damga `20260922100000`, `emails/README.md`, U3 checklist, yol haritası 8.3, hafıza.

`docs/audit/73-deneme-bitis-epostasi.md`; `teknik-mimari.md` §7.2ab + §8.4 ("gönderim işi yazıldı, 🔒 U3") + §7.2g köprü doktrini notu + §19;
`CLAUDE.md` damga `20260922100000`; `emails/README.md` `deneme-bitis.html` satırı ("kaynak: `trial-emails/sablon.ts` parite bekçisi");
`docs/superpowers/checklists/2026-09-20-g72-u3-kullanici-adimlari.md` (4 secret + Resend/domain + GitHub secret + spam testi + `main` merge);
yol haritası 8.3 KAPANDI (🔒 U3 notu); hafıza. Commit `docs(g72): …`.

## Öz-inceleme

- Spec kapsamı: §2.1-2.5 → A-A · §3 → B-A + A-B-1/3 · §4 → B-B-1/2 + A-B-4/5 · §5 → B-B-4 · §6 → A-A-7, A-B-2, B-B-3, C · §8 → D. Boşluk yok.
- Tip tutarlılığı: `TrialNotificationSummary`/`fetchAdminTrialNotificationSummary`/`sendTrialEmails`/`TrialEmailSonuc`/`platformAdminKeys.trialEmails`/
  `sistemEkrani.denemeEpostalari.*`/`KONU`/`doldur`/`bitisTarihiMetni`/`bosSonuc` adları dalgalar arasında aynı.
- Rev. 1: claim/finalize gövde içi `auth.role()` kapısı YOK (grant tabanlı emsal); spec §2.3/§2.4 metni bu planla okunur.
