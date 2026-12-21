# G105 — Abonelik Süresinin Sunucuda Zorlanması — Uygulama Planı

> **For agentic workers:** Yürütme yöntemi SABİT: `fable-opus-sonnet`, dört koşu (A → B → C → D; biri kabul edilmeden sonraki başlamaz). Sonnet `npm run build`, `db reset`, `test db`, docker ve e2e KOŞMAZ (tek istisna: Koşu D kartında açıkça izin verilen tek spec); `npx tsc --noEmit`, hedefli `npx vitest run <dosya>`, `npx eslint <dosya>`, `npx -y deno@2.9.6 check <dosya>` koşar. Opus kapıyı kendisi koşar. Commit'i Fable atar.

**Goal:** Aboneliği geçerli olmayan (süresi dolmuş ya da iptal edilmiş) okul, arayüz atlanarak da ürün verisi yazamasın; okuma, dört muaf sayfa, kimlik akışları, denetim izi ve erişimi / veriyi azaltan işlemler açık kalsın.

**Architecture:** Tek tanım iki SQL yardımcısında (`abonelik_donemi_gecerli`, `abonelik_gecerli`); 84 kapılı işlev katalogdan tek `do` ifadesiyle yeniden yazılır; kapısız 11 işlev açık gövdeyle kapı alır; doğrudan yazılan 9 tablo satır tetikleyicisi, 2 depolama kovası kısıtlayıcı politika alır; 10 Edge Function tarih süzgeci / kapı alır. Bekçiler: pgTAP `139`, vitest Edge Function envanteri, e2e `abonelik-suresi.spec.ts`.

**Tech Stack:** Supabase (Postgres 15, PL/pgSQL, RLS, pgTAP, Edge Functions / Deno), vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-10-06-g105-abonelik-suresi-sunucu-zorlamasi-design.md` (Sürüm 2, onaylı: `2944a48b` + `05876b24`). Bölüm numaraları (§) o belgeye aittir.

## 0. Onay kaydı

- Kullanıcı kararları (birebir): K-G105-1 "İşlemler + doğrudan yazma (Önerilen)" · K-G105-2 "Bittiği an (Önerilen)" · K-G105-3 "Destek oturumu muaf (Önerilen)" · K-G105-4 azaltıcı dört işlem "Açık kalsın (Önerilen)" · K-G105-5 kura sınırı "Kabul, önce süreyi uzatırım (Önerilen)" · K-G105-6 belge "Onaylıyorum, planı yaz (Önerilen)" · K-G105-7 bayat test notları "Evet, ekle (Önerilen)".
- Plan onayı (2026-10-06) — soru: "G105 uygulama planını onaylıyor musunuz? Onaylarsanız Koşu A'yı hemen başlatırım." — yanıt birebir: "Onayla, Koşu A'yı başlat (Önerilen)". Seçeneğin açıklaması: veritabanı tarafı ilk koşuda yazılır (iki Sonnet paralel, Opus denetler); kabul gelince commit atılıp B, C ve D sırayla başlatılır; push yok.

## 1. Global Constraints

- Migration damgaları `supabase/migrations/` dizinindeki en büyük damgadan (`20261005120000`) büyük: Koşu A `20261006100000_g105_abonelik_suresi.sql`, Koşu B `20261006110000_g105_kapisiz_islevler.sql`. Dosya başında yalnız `--` satırlarıyla geri alma bloğu (`/* */` YASAK). İşlev kuran her migration G40 üçlü revoke'unu yazar (`revoke all on function … from public, anon, authenticated;`); yalnız-DEFINER-içi yardımcıda `service_role`'den de. Yeni migration'larda `not in (select` YASAK (`migration-not-in-guard.test.ts`); literal liste yerine `<> all (array[…])` kullanılır.
- Yeni `admin_*` işlevi YOK (G91 sayımı 45 değişmez).
- Yerel Supabase komutları pinli `npx -y supabase@2.116.0 …`; Deno `npx -y deno@2.9.6 check …`; e2e `npx playwright test --config=e2e/playwright.config.ts`. Edge Function değişince e2e / mutasyon öncesi `docker restart supabase_edge_runtime_anaokulu` (Fable ya da Opus).
- pgTAP her zaman TEMİZ veritabanında ölçülür (`db reset` → `test db`); e2e artığı olan veritabanında `110` ve `119` kırılır.
- Hiçbir test iddiası gevşetilmez; fikstür düzeltmeleri yalnız `subscriptions` satırı ekler. Değiştirilen her dosyanın satır sonu biçimi korunur (§2'deki ölçüm; `git ls-files --eol`); `git diff --check` temiz.
- Arayüz metni, istemci davranışı, `isExpired`, muaf adres listesi DEĞİŞMEZ. Yeni npm paketi yok; `.env` yok; prod'a hiçbir şey uygulanmaz; push yok.
- Kanıtta grep yorum satırlarını da sayar; her "→ 0" ölçütü §2'de tabanda ölçüldü.

## 1b. Review Focus (spec'in söylemediği, kullanıcıyı ısıracak beş durum — testi sahibi göreve yazıldı)

1. **Deneme çalışma saatinde dolar** (kayıt anı + 30 gün): doğrudan güncelleme açık `abonelik_yok` verir, sessizce 0 satır değil — T3 (tetikleyici davranış testleri), T11 (e2e 2. adım).
2. **Hiç abonelik satırı olmayan okul**: kapılar ve tetikleyici reddeder, okuma açık — T3 beşinci fikstür okulu.
3. **İki okulun üyesi kullanıcı** (biri geçerli, biri süresi dolmuş): geçerli okula yazar, dolmuşa yazamaz — T3.
4. **Destek oturumu aal1 ile**: muaf DEĞİL; servis rolüyle çağrılan kura adımları muaf DEĞİL — T3.
5. **`INSERT … ON CONFLICT DO UPDATE` (yoklama üst-yazımı)** süresi dolmuş okulda `abonelik_yok` — T3 (`save_attendance`).

## 2. Ölçümler (Fable, 2026-10-05 / 06, HEAD `05876b24`, yerel veritabanı taze)

Ayrıntılı ölçümler spec §2'de; plan için gerekenler:

- Kapılı işlev 86 / kapı 88; istisna iki işlev (`admin_get_org_usage`, `get_pending_counts`) → yeniden yazım **84 işlev / 86 kapı**. Deneme 3 bu sayıları ve nitelik korunumunu doğruladı; `test db` 143 dosyanın 8'inde fikstür etkisi (T4).
- `139_*` dosyası YOK; pgTAP 142 + `veli_portali.sql` = 143 dosya, 6893 test; Koşu A sonrası 144 dosya.
- `apps/web/tests/ef-abonelik-kapisi.test.ts` YOK; `apps/web/e2e/abonelik-suresi.spec.ts` YOK; e2e spec 30.
- `supabase/functions` altında `gt('current_period_end'` 0 kez; `.in('status', ['active', 'trialing'])` 9 dosyada birer kez (satırlar: `ai-assistant/index.ts:333`, `help-center:55`, `manage-attendance-alerts:180`, `manage-bulletin-photos:272`, `manage-child-documents:260`, `manage-driver-documents:245`, `manage-finance-documents:172`, `manage-guardian-documents:222`, `manage-media:251`).
- `manage-payment-receipts/index.ts`: `handleRequestUpload` :167–214 (`resolveRole` :182, `destekKesmeKodu` :183, `createSignedUploadUrl` :210); `handleDelete` :330–382 (`resolveRole` :361, `destekKesmeKodu` :363, `update({ deleted_at …})` :373, `remove` :378); `ERROR_STATUS` `abonelik_yok: 402` :50; `abonelikKapisiAtlanirMi` ve `hasActiveSubscription` dosyada YOK; `_shared/rol-mantik.ts` içe aktarımı :29 (`destekKesmeKodu`).
- `CLAUDE.md`: damga satırı :229 ("bugün: `20261005120000`"); G91 kuralı :233–240; `abonelik_donemi_gecerli` anması 0.
- `teknik-mimari.md` (§19 `:7913`'ten başlar; DOKUNULMAZ): §4.6 `:441`; §5.4 `:803`; §6.2 G43 Y2 cümlesi `:1136–1138` ("Abonelik yaşam döngüsü cron'u … ürün kararı bekliyor (denetim Y2-d)"); §6.3 `:1206`, "AÇIK — G105" notu `:1219`'dan başlayan paragraf; §7.1 `past_due` notu `:1442`'den başlayan paragraf; §11.2 #22 `:6841`'den başlayan madde; `G105` anması 3.
- `apps/web/src/routes/guards.tsx` I2 notu `:241–249` (yorum; `w/crlf`).
- `apps/web/e2e/helpers/kurulum.ts` (`w/crlf`): servis anahtarı sabiti `:41–43`; servis rolüyle PATCH emsali `ceremonyAtiGecmiseCek` `:385`; `sinifEkle` `:471`; `cocukEkle` `:529`; `girisYap` `:613`; `uyeOrganizasyonuGetir` `:633`; `destekOturumuEkle` `:1173`.
- Satır sonları (`git ls-files --eol`, çalışma ağacı): `w/lf` — `CLAUDE.md`, `teknik-mimari.md`, `03_operations.sql`, `114_g67_organization_settings.sql`, `116_g68_veliler.sql`, `130_g88_taslak_paylasim_devir_borc.sql`, `help-center`, `manage-attendance-alerts`, `manage-bulletin-photos`, `manage-driver-documents`, `manage-finance-documents`, `manage-guardian-documents`, `manage-payment-receipts` (index.ts). `w/crlf` — `10_attendance.sql`, `11_daily_reports.sql`, `30_announcement_templates.sql`, `45_locations.sql`, `46_lokasyon_izolasyon.sql`, `92_g43_guvenlik_cekirdegi.sql`, `94_g43_oturum_kasasi.sql`, `110_g60b_operator_araclari.sql`, `115_g67_yil_devri.sql`, `ai-assistant`, `manage-child-documents`, `manage-media` (index.ts), `guards.tsx`, `kurulum.ts`. Yeni dosyalar LF yazılır.
- Fikstür dosyaları (okul `insert into organizations` satırları · mevcut `insert into subscriptions` adedi · `plan()`): `03_operations` (:15 · 0 · 11) · `10_attendance` (:25 · 0 · 25) · `11_daily_reports` (:26 · 0 · 51) · `30_announcement_templates` (:27 · 0 · 23) · `45_locations` (:44 · 0 · 32) · `46_lokasyon_izolasyon` (:36 · 0 · 59) · `92_g43_guvenlik_cekirdegi` (:43, :206, :367, :450 · 2 · 28) · `110_g60b_operator_araclari` (:52, :64 · 1 · 64) · `114_g67_organization_settings` (:22 · 0 · 21) · `115_g67_yil_devri` (:37, :223 · 0 · 80) · `116_g68_veliler` (:36 · 0 · 39) · `130_g88_taslak_paylasim_devir_borc` (:34 · 0 · 26). Kalıp: `08_staff_classes.sql:21-22` — `insert into subscriptions (organization_id, plan_code, status, current_period_end) values ('<okul>','trial','trialing', now() + interval '14 days');`.
- K-G105-7 bayat notlar: `94_g43_oturum_kasasi.sql:427` `-- Liste davranışı — E94 (bayraklı, aal2 GEREKMEZ) (47-54).`; `:522` `-- log_password_reset — bayrakli E94, aal2 GEREKMEZ (64-66). R1/M-2: org …`; `110_g60b_operator_araclari.sql:361` iddia açıklaması `'d: gecerli export cagrisi lives_ok (aal2 gerekmez)'` (iddia 46).
- Kapı eklenecek 11 işlevin tabanı (katalog; `pg_proc`):

| İşlev | Son tanım (kaynak) | Okul ifadesi | İlk `yetkisiz` bloğu | `md5(prosrc)` | gövde satırı |
|---|---|---|---|---|---|
| `apply_academic_year_rollover(p jsonb)` | `20260917150000_g67_yil_devri.sql:506` | `v_org` | `role_can(coalesce(public.current_role(v_org), ''), 'org.settings')` | `aceb6eb8a839697e829a305580c77a3f` | 359 |
| `save_academic_year_rollover(p jsonb)` | `20260917150000_g67_yil_devri.sql:273` | `v_org` | `role_can(coalesce(public.current_role(v_org), ''), 'org.settings')` | `bffd5fa6dd8ab7611b300a9f4961c6e5` | 217 |
| `save_organization_settings(p_org uuid, p jsonb)` | `20260917140000_g67_organization_settings.sql:85` | `p_org` | `role_can(v_role, 'org.settings')` | `11cbf920dba1a478c80042259ce257f9` | 41 |
| `save_contract_terms(p jsonb)` | `20260912100000_g46_contract_terms.sql:58` | `v_org` | `role_can(v_role, 'org.settings')` | `b77c367d1ddf24f54f960b5bfc8b4e16` | 57 |
| `share_distribution(p_org uuid, p_id uuid, p_paylas boolean)` | `20260924140000_g88_taslak_paylasim_devir_borc.sql:45` | `p_org` | `role_can(coalesce(public.current_role(p_org), ''), 'lottery.manage')` | `b4ef6efbb10d81bd1ae0f6d8740a72c1` | 28 |
| `set_child_photo(p_child_id uuid, p_photo_url text)` | `20260812140000_g20_lokasyon_yetki.sql:1219` | `v_org` | `role_can(coalesce(public.current_role(v_org), ''), 'child.create')` (2 `yetkisiz` dalı; İLKİ) | `12296bc0cd23cee03c2e6a54223fd443` | 32 |
| `update_guardian(p jsonb)` | `20260918100000_g68_veliler_rpc.sql:52` | `v_org` | `role_can(coalesce(public.current_role(v_org), ''), 'child.create')` | `56e5efe703c3037758c542c9bd93b2eb` | 110 |
| `link_guardian_child(p jsonb)` | `20260918100000_g68_veliler_rpc.sql:180` | `v_org` | `role_can(coalesce(public.current_role(v_org), ''), 'child.create')` | `f58cb7e03ab230274e938c6fabec32a4` | 118 |
| `change_member_role(p_member_id uuid, p_new_role text)` | `20260808180000_muhasebe_davet.sql:117` | `v_mem.organization_id` | `role_can(coalesce(public.current_role(v_mem.organization_id), ''), 'member.invite')` (3 `yetkisiz` dalı; İLKİ) | `82be77c9760dd16c2a2f40be7ac3d559` | 51 |
| `resend_staff_invitation(p_invitation_id uuid)` | `20260808130000_merkez_rpc_uyelik.sql:166` | `v_inv.organization_id` | `role_can(coalesce(public.current_role(v_inv.organization_id), ''), 'member.invite')` | `9fb4186985194620895b2337fcb18441` | 30 |
| `resend_parent_invitation(p_org uuid, p_guardian_id uuid)` | `20260923190000_g83_veli_davet_yenile.sql:28` | `p_org` | `role_can(coalesce(public.current_role(p_org), ''), 'org.admin')` | `e696f308c0ec7c0eabfd121b789fb1f2` | 40 |

On birinde de `proconfig = search_path=public`, SECURITY DEFINER, VOLATILE, ACL `{postgres, authenticated, service_role}` EXECUTE. Katalogdaki güncel gövde kaynak dosyadaki gövdeyle aynıdır (G92 `search_path` pini bu on biri etkilemedi; `proconfig` zaten kaynakta).

## 3. Koşu A — veritabanı, var olan yüzey

### T1 — Migration `supabase/migrations/20261006100000_g105_abonelik_suresi.sql` (Sonnet-A)

**Files:** Create: `supabase/migrations/20261006100000_g105_abonelik_suresi.sql` (LF).

**Interfaces (produces):** `public.abonelik_donemi_gecerli(p_org uuid, p_bitis timestamptz) returns boolean` (DEFINER, STABLE; EXECUTE hiçbir role yok) · `public.abonelik_gecerli(p_org uuid) returns boolean` (DEFINER, STABLE; EXECUTE `authenticated`, `service_role`) · `public.abonelik_yazma_bekci() returns trigger` (INVOKER; EXECUTE hiçbir role yok) · dokuz tabloda tetikleyici `abonelik_yazma_bekci` · `storage.objects`'te `abonelik_kapisi_insert / update / delete`.

- [ ] **Adım 1 — başlık ve geri alma bloğu** (yalnız `--` satırları): dosya adı, G105, spec §5; GERİ ALMA sırası: (1) `drop policy if exists abonelik_kapisi_insert / update / delete on storage.objects`; (2) dokuz tabloda `drop trigger if exists abonelik_yazma_bekci on public.<tablo>`; (3) `drop function if exists public.abonelik_yazma_bekci()`; (4) ters `do` bloğu: `public` şemasında `prosrc ~ 'abonelik_donemi_gecerli\('` olan, adı `abonelik_gecerli` olmayan her işlevin `pg_get_functiondef` metninden `\s+and\s+public\.abonelik_donemi_gecerli\([^()]*\)` deseni silinip `execute` edilir, sayım 84 / 86 değilse hata; (5) yardımcıları düşürmeden önce denetim: yardımcıların kendisi hariç gövdesinde `abonelik_gecerli\(` ya da `abonelik_donemi_gecerli\(` geçen işlev varsa hata (Koşu B / C'nin işlevleri önce geri alınmalıdır — spec §8); (6) `drop function public.abonelik_gecerli(uuid)`, `drop function public.abonelik_donemi_gecerli(uuid, timestamptz)`.
- [ ] **Adım 2 — yardımcı 1** (spec §5.1 (1) metniyle BİREBİR): `create or replace function public.abonelik_donemi_gecerli(p_org uuid, p_bitis timestamptz) … language sql stable security definer set search_path = public …` + `revoke all on function public.abonelik_donemi_gecerli(uuid, timestamptz) from public, anon, authenticated, service_role;`. Gövde: `case when p_bitis > now() then true else exists (select 1 from support_sessions ss where ss.admin_id = auth.uid() and ss.organization_id = p_org and ss.ended_at is null and ss.expires_at > now() and (select pr.is_platform_admin from profiles pr where pr.id = auth.uid()) and coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2') end`.
- [ ] **Adım 3 — yeniden yazım, tek `do` ifadesi** (spec §5.2 "Uygulama biçimi" 1–3 BİREBİR):
  - Geçici tablo (`on commit drop`): `oid, ad, eski, yeni, kapi, nitelik jsonb, aciklama`.
  - Seçim: `pg_proc`, `pronamespace = 'public'::regnamespace`, `prokind = 'f'`, `prosrc ~ $r$\mstatus\s+in\s*\(\s*'(active|trialing)'\s*,\s*'(active|trialing)'\s*\)$r$`, `proname <> all (array['admin_get_org_usage','get_pending_counts','abonelik_gecerli','abonelik_donemi_gecerli'])`, `prosrc !~ 'abonelik_donemi_gecerli\('`.
  - Desen `$r$((\w+\.)?)\mstatus(\s+in\s*\(\s*'(?:active|trialing)'\s*,\s*'(?:active|trialing)'\s*\))$r$`; yerine `'\1status\3 and public.abonelik_donemi_gecerli(\1organization_id, \1current_period_end)'`, `regexp_replace(…, 'g')` `pg_get_functiondef(oid)` metnine.
  - Doğrulama (uygulamadan ÖNCE): işlev 84 ve kapı 86 değilse `raise exception`; `yeni = eski` olan varsa hata; `regexp_replace(yeni, $r$\s+and\s+public\.abonelik_donemi_gecerli\((\w+\.)?organization_id,\s*(\w+\.)?current_period_end\)$r$, '', 'g') <> eski` olan varsa hata (adlarıyla).
  - Uygula: ad sırasıyla `execute yeni`; her işlevde `to_jsonb(p) - 'prosrc' - 'xmin'` ve `obj_description(oid, 'pg_proc')` önce / sonra `is distinct from` ise hata.
  - Son denetim: dönem koşulsuz kapı kalan işlev kümesi `{admin_get_org_usage, get_pending_counts}` değilse hata (desen: kapı ardından `\s+and\s+public\.abonelik_donemi_gecerli\(` GELMEYEN; negatif ileri bakış).
  - `raise notice` ile sayım.
- [ ] **Adım 4 — yardımcı 2** (spec §5.1 (3) BİREBİR; `coalesce(… , false)` ile): `create or replace function public.abonelik_gecerli(p_org uuid) …` + `revoke all … from public, anon, authenticated;` + `grant execute on function public.abonelik_gecerli(uuid) to authenticated, service_role;`.
- [ ] **Adım 5 — tetikleyici işlevi** (spec §5.3 BİREBİR; `security invoker`, `set search_path = public`; `current_user in ('authenticated', 'anon')`; UPDATE / DELETE'te `old.organization_id`, INSERT / UPDATE'te `new.organization_id`; DELETE'te `return old`) + `revoke all on function public.abonelik_yazma_bekci() from public, anon, authenticated, service_role;`.
- [ ] **Adım 6 — tetikleyiciler ve politikalar** (dosyanın SONU): `set lock_timeout = '5s';` → `do` bloğu: katalogdan `authenticated` rolünün tablo düzeyinde INSERT / UPDATE / DELETE hakkı olan `public` tabloları (`has_table_privilege('authenticated', c.oid, 'INSERT' | 'UPDATE' | 'DELETE')`, `relkind = 'r'`) seçilir; küme tam olarak `{announcement_templates, announcements, attendance, class_teachers, classes, daily_reports, events, locations, user_locations}` değilse hata (sayım kilidi); her birinde `create trigger abonelik_yazma_bekci before insert or update or delete on public.%I for each row execute function public.abonelik_yazma_bekci()`. Ardından üç `create policy … on storage.objects as restrictive …` (spec §5.3 metni; `case when bucket_id in ('child-photos', 'report-photos') then public.abonelik_gecerli(((storage.foldername(name))[1])::uuid) else true end`; update'te `using` + `with check`, delete'te `using`). `reset lock_timeout;`.
- [ ] **Adım 7 — kanıt:** `grep -c "^drop\|^/\*" <dosya>` → gövdede `/*` 0 ve `not in (select` 0; `grep -c "lock_timeout" <dosya>` → 2; `tr -cd '\r' < <dosya> | wc -c` → 0. Veritabanı KOŞULMAZ (Opus kapısı). Sözdizimi: `npx -y supabase@2.116.0` kullanılmaz; Sonnet yalnız metni gözden geçirir.

### T2 — `CLAUDE.md` (Sonnet-A)

**Files:** Modify: `CLAUDE.md:229` (damga), `:240`'tan sonra yeni madde (G91 maddesinin ardına).

- [ ] Damga: "bugün: `20261005120000`'den sonra" → "bugün: `20261006100000`'den sonra".
- [ ] Yeni madde "(G105, 2026-10-06)": (a) abonelik kapısı yazan ya da kapılı bir işlevi yeniden kuran HER migration, durum koşulunun hemen ardına `and public.abonelik_donemi_gecerli(<takma ad>organization_id, <takma ad>current_period_end)` yazar; (c) `authenticated` rolüne doğrudan yazma hakkı açan migration aynı tabloya `abonelik_yazma_bekci` tetikleyicisini ekler ya da tabloyu `139`'daki istisna listesine gerekçesiyle yazar. Zorlayıcı kapı: `supabase/tests/database/139_g105_abonelik_suresi.sql`; sayım / `plan()` değişen her işte güncellenir. (İşlev kuralı (b) Koşu B'de, Edge Function kuralı (d) Koşu C'de eklenir.)
- [ ] Kanıt: `grep -c "20261006100000" CLAUDE.md` → 1 (taban 0); `grep -c "abonelik_donemi_gecerli" CLAUDE.md` → 1 (taban 0); `git diff --numstat -- CLAUDE.md` yalnız bu iki yer.

### T3 — pgTAP `supabase/tests/database/139_g105_abonelik_suresi.sql` (Sonnet-B)

**Files:** Create: `supabase/tests/database/139_g105_abonelik_suresi.sql` (LF; iskelet `133_g91_platform_mfa_zorlamasi.sql`: `begin; create extension if not exists pgtap with schema extensions; select plan(N); … select * from finish(); rollback;`; ID öneki `139`). Fikstür kalıpları: platform yetkilisi + doğrulanmış faktör + bayrak `133:17-27, :57`; destek oturumu `90_g38_destek_oturumu.sql:113-118` ve `:183-185` (kimlik temizlenerek, `set_config('request.jwt.claims', '', true)` sonra INSERT — aynı kimlikle `subscriptions` / `support_sessions` yazmak `destek_oturumu_yasak` verir); rol geçişi `set local role authenticated` + `set_config('request.jwt.claims', '{"sub":…,"role":"authenticated","aal":"aal2"}', true)`, `reset role`.

**Consumes:** T1'in üç işlevi, tetikleyici ve politikaları.

- [ ] **Fikstür:** beş okul — A geçerli deneme (`trialing`, bitiş `now() + 30 days`), B süresi dolmuş deneme (`trialing`, bitiş `now() - 10 days`), C süresi dolmuş ücretli (`active`, plan `baslangic`, bitiş `now() - 1 day`), D iptal (`cancelled`), E abonelik satırı HİÇ yok. Her okulda kurucu; bir kullanıcı hem A hem B'de kurucu (çok okullu); platform yetkilisi (faktörlü, bayraklı); her okulda en az bir sınıf ve `user_locations` satırı (fikstür satırları `postgres` olarak yazılır — bekçi `current_user = postgres`'i atlar).
- [ ] **Yapı (≈ 12 iddia):** üç işlev var (`has_function`), `abonelik_donemi_gecerli` ve `abonelik_gecerli` `prosecdef`, `abonelik_yazma_bekci` INVOKER; üçünde `proconfig` `search_path=public`; `has_function_privilege`: `abonelik_donemi_gecerli` anon / authenticated / service_role EXECUTE YOK; `abonelik_gecerli` authenticated ve service_role VAR, anon YOK; `abonelik_yazma_bekci` anon / authenticated / service_role YOK.
- [ ] **Dinamik kapı bekçisi (spec §6.1):** yorumlar `regexp_replace(prosrc, '--[^\n]*', '', 'g')` ile ayıklanıp desenler `~*` ve `\m` ile uygulanır. (a) `prosrc ~* '\msubscriptions\M'` olan `public` işlevlerinden durum kapısı taşımayanların kümesi tam olarak 16 ad: `{12 admin_* işlevi (adları katalogdan yazılır), create_organization_with_setup, create_subscription_request, destek_yazma_bekci, scan_trial_notifications}` (sabit dizi; `abonelik_gecerli` kapılıdır, `abonelik_donemi_gecerli` ve `abonelik_yazma_bekci` `subscriptions`'ı anmaz); (b) kapılı işlev sayısı `87::bigint`; (c) her kapılı işlevde durum koşulu sayısı = `… and public.abonelik_donemi_gecerli((\w+\.)?organization_id, (\w+\.)?current_period_end)` ile devam eden sayısı — istisna `admin_get_org_usage` ve `get_pending_counts` (bu ikisinde dönemli 0, durum 1); dönemli kapı toplamı `87::bigint`.
- [ ] **Dinamik yazma bekçisi:** `authenticated`, `anon`, `public` için `has_any_column_privilege(rol, c.oid, 'INSERT' | 'UPDATE')` ya da `has_table_privilege(rol, c.oid, 'DELETE')` olan her `public` tablosu (`relkind in ('r','p','v','m','f')`) ya `pg_trigger`'da `tgname = 'abonelik_yazma_bekci'`, `tgenabled <> 'D'`, satır düzeyi (`tgtype & 1 = 1`), BEFORE (`tgtype & 2 = 2`), INSERT + DELETE + UPDATE (`tgtype & 4`, `& 8`, `& 16`), `tgfoid = 'public.abonelik_yazma_bekci()'::regprocedure` taşır ya da `{organizations, profiles}` istisnasındadır; tetikleyicili tablo sayısı `9::bigint`. Depolama: `pg_policies` `storage.objects`'te üç politika `permissive = 'RESTRICTIVE'`, `'authenticated' = any(roles)`, `cmd` INSERT / UPDATE / DELETE, `qual` / `with_check` metni `abonelik_gecerli` ve iki kova adını içerir; doğrudan yazma (permissive INSERT) politikası olan kova kümesi tam olarak `{child-photos, report-photos, org-logos}`.
- [ ] **Davranış — kapılı işlevler:** A'nın kurucusu için `lives_ok` / `abonelik_yok` olmayan sonuç, B / C / D / E kurucuları için `throws_ok … 'P0001', 'abonelik_yok'`: `import_teachers_to_staff(p_org)` (takma adlı yazım), `save_prereg_settings(p_org, …)`, bir takma adsız yazım işlevi (ör. `lottery_lock` — argüman imzası katalogdan okunur), iki çok kapılı işlevden biri (`import_staff`), `effective_feature(org, 'messaging')` → A `true`-ya-da-`false` ama B / C `false` (postgres olarak çağrılır), `get_prereg_form` → B'de `acik = false`. İstisnalar: `admin_get_org_usage(B)` platform yetkilisi aal2 ile `plan_var = true`; `get_pending_counts(B, null)` B kurucusuyla `lives_ok`; `get_pending_counts(D, null)` D kurucusuyla `abonelik_yok`. Bitiş ileri alınınca (postgres `update`) B kurucusu `import_teachers_to_staff(B)` artık `abonelik_yok` vermez.
- [ ] **Davranış — destek muafiyeti:** platform yetkilisi + açık destek oturumu (B) + aal2 → `import_teachers_to_staff(B)` `abonelik_yok` DEĞİL; aal1 → `abonelik_yok`; oturum `ended_at` dolu → `abonelik_yok`; D'de oturum + aal2 → `abonelik_yok`; oturum A'da olan yetkili B'de → `abonelik_yok`; `lottery_set_stage` / `lottery_draw` (servis rolü benzetimi: `set local role service_role` ya da postgres, `request.jwt.claims` boş) B'de `actor_id` platform yetkilisi iken → `abonelik_yok` (K-G105-5 sınırı).
- [ ] **Davranış — doğrudan yazma (tetikleyici):** B kurucusu dokuz tablonun her birinde, hakkı olan her komutta (`announcement_templates` I / D, `announcements` I / U, `attendance` I / U, `class_teachers` I / D, `classes` I / U, `daily_reports` I / U, `events` I / U / D, `locations` I / U, `user_locations` I / D) `throws_ok … 'abonelik_yok'`; E kurucusu `classes` INSERT `abonelik_yok`; A kurucusu `classes` INSERT / UPDATE ve `user_locations` DELETE `lives_ok`; çok okullu kurucu A'ya INSERT `lives_ok`, B'ye `abonelik_yok`; B kurucusu `classes` SELECT satır ≥ 1; `organizations` UPDATE (ad) ve `profiles` UPDATE (`full_name`) B kurucusuyla `lives_ok`; `save_attendance` ve `save_daily_reports` B'de `abonelik_yok` (gövde `insert … on conflict` kalıbıyla üst-yazım dahil), A'da `abonelik_yok` değil; postgres bağlamında B'de `classes` UPDATE `lives_ok`. Depolama: B kurucusu `storage.objects` INSERT `child-photos` ve `report-photos` → `42501`; `org-logos` → `lives_ok`; A kurucusu `child-photos` → `lives_ok`.
- [ ] **Davranış — muaf alanlar:** B kurucusu `create_subscription_request(B, 'upgrade', 'standart', null, 'monthly')`, `open_support_ticket(B, …)`, `set_consent(…)`, `soft_delete_guardian(B, <bağsız veli>)`, `export_organization_pii(B, …)` (imzaları katalogdan) `abonelik_yok` vermez.
- [ ] **Sızıntı ve NULL:** A kurucusu `abonelik_gecerli(B)` → `false`; `abonelik_gecerli(null)` → `false` (`is(…, false)`, NULL değil); postgres `abonelik_donemi_gecerli(B, null)` → `false`.
- [ ] `plan(N)` dosyadaki iddia sayısına eşittir; dosya sonunda `select * from finish(); rollback;`. Kanıt: `grep -c "^select \(ok\|is\|isnt\|throws_ok\|lives_ok\|has_function\|hasnt_function\|function_privs_are\|is_empty\|isa_ok\|results_eq\)(" <dosya>` = N'den küçük ya da eşit (dinamik sorgular ayrıca sayılır; Sonnet sayımı raporda açıklar). DB koşulmaz.

### T4 — Fikstür düzeltmeleri + K-G105-7 (Sonnet-B)

**Files:** Modify: `03_operations.sql`, `10_attendance.sql`, `11_daily_reports.sql`, `30_announcement_templates.sql`, `45_locations.sql`, `46_lokasyon_izolasyon.sql`, `92_g43_guvenlik_cekirdegi.sql`, `110_g60b_operator_araclari.sql`, `94_g43_oturum_kasasi.sql` (hepsi `supabase/tests/database/`).

- [ ] Her dosyada, abonelik satırı olmayan HER fikstür okulu için (`insert into organizations` satırlarının hemen ardına, `08_staff_classes.sql:21-22` kalıbıyla) `insert into subscriptions (organization_id, plan_code, status, current_period_end) values ('<okul>','trial','trialing', now() + interval '14 days');` eklenir. `92` ve `110`'da zaten satırı olan okullara dokunulmaz (hangi okulların eksik olduğunu Sonnet dosyadan ölçer ve raporda yazar). İddia, iddia açıklaması, `plan()`, `-- N` işaretleri DEĞİŞMEZ.
- [ ] K-G105-7: `94:427` `(bayraklı, aal2 GEREKMEZ)` → `(bayraklı, aal2 ile)`; `94:522` `bayrakli E94, aal2 GEREKMEZ` → `bayrakli E94, aal2 ile`; `110:361` açıklama `'d: gecerli export cagrisi lives_ok (aal2 gerekmez)'` → `'d: gecerli export cagrisi lives_ok (aal2 ile)'` (yalnız dize; iddia sayısı ve `plan()` aynı).
- [ ] Satır sonu: `03` LF; diğer sekizi CRLF korunur (`git ls-files --eol` → tabandaki değer; CR sayısı = satır sayısı).
- [ ] Kanıt: `git diff --numstat` ile her dosyada yalnız eklenen `insert into subscriptions` satırları (+ `94` / `110`'da birer değişen satır); `grep -c "aal2 GEREKMEZ" 94…` → 0 (taban 2); `grep -c "(aal2 gerekmez)" 110…` → 0 (taban 1).

### Koşu A kabul ölçütleri

1. Opus kapısı: `npx -y supabase@2.116.0 db reset` çıkış 0 (yeni migration uygulandı, `raise notice` 84 / 86) → `npx -y supabase@2.116.0 test db` **144 dosya**, tüm dosyalar yeşil (6893 + `139`'un N iddiası).
2. psql: dönemli kapı taşıyan işlev 85 (84 + `abonelik_gecerli`); dönemsiz kalan kapılı işlev kümesi tam `{admin_get_org_usage, get_pending_counts}`; `abonelik_yazma_bekci` tetikleyicisi 9; `abonelik_kapisi_%` politikası 3 (`storage.objects`); `has_function_privilege` üç işlev için T3 yapı iddialarıyla aynı; kapılı 84 işlevde `proacl`, `proconfig`, `prosecdef`, `provolatile` G104 tabanıyla aynı (örnekleme: `import_teachers_to_staff`, `record_payment`, `lottery_draw`, `effective_feature`).
3. Yalnız fikstür değişti: `git diff -U0 -- <8 fikstür>` eklenen satırların tamamı `insert into subscriptions` / `values (` satırlarıdır; `94`'te iki, `110`'da bir satır değişti (K-G105-7); `grep -o "select plan([0-9]*)" <dosya>` değerleri tabanla aynı (11 / 25 / 51 / 23 / 32 / 59 / 28 / 64; `94` 69). *(Düzeltme 2026-10-06, koşu sonrası: ilk metin "94'te birer satır" diyor ve `grep -c` ile değer ölçmeye çalışıyordu — bölme Opus'u ve denetçi düzeltti.)*
4. `apps/web`: `npx tsc --noEmit` 0; `npx vitest run tests/migration-not-in-guard.test.ts tests/platform-sabit-sql-paritesi.test.ts` yeşil; tam vitest Opus kapısında yeşil (484 dosya / 8880 test).
5. `grep -c "20261006100000" CLAUDE.md` → 1; `grep -c "abonelik_donemi_gecerli" CLAUDE.md` → 1.
6. `git status --porcelain --untracked-files=all` yalnız Koşu A kapsamındaki 12 dosyayı gösterir; satır sonları §2 ile aynı; `git diff --check` temiz.
7. e2e KOŞULMAZ (Edge Function ve istemci değişmedi; e2e kapısı Koşu C ve D'de).

### Koşu A kapsamı

Sonnet-A: `supabase/migrations/20261006100000_g105_abonelik_suresi.sql` (yeni), `CLAUDE.md`.
Sonnet-B: `supabase/tests/database/139_g105_abonelik_suresi.sql` (yeni), `03_operations.sql`, `10_attendance.sql`, `11_daily_reports.sql`, `30_announcement_templates.sql`, `45_locations.sql`, `46_lokasyon_izolasyon.sql`, `92_g43_guvenlik_cekirdegi.sql`, `94_g43_oturum_kasasi.sql`, `110_g60b_operator_araclari.sql`.

### Koşu A yasakları

Eski migration dosyaları; §2.2'deki 11 işlev (Koşu B); Edge Function'lar, `apps/web/**`, `teknik-mimari.md` (Koşu C / D); `133` ve `95` bekçileri (sayımları değişmez; kırılırsa plan kusuru → `engeller`); adı geçmeyen pgTAP dosyaları; istemci; yeni npm paketi; `.env`; Sonnet DB / docker / e2e / build / tam vitest koşmaz.

### Koşu A sonuç kaydı (2026-10-06)

- Koşu `wf_42794a26-353` (dosya yoluyla): **kabul, tur 0**; devir yok; 4 ajan, ≈ 1,85 M token, 455 araç çağrısı, ≈ 84 dk. Kod commit'i `2a467a5c`.
- Opus kapısı: `tsc` 0, tam vitest 484 / 8880, `db reset` 0 (259 migration), `test db` **144 dosya / 7011 test** (6893 + 118), psql dönemli 85 / dönemsiz {`admin_get_org_usage`, `get_pending_counts`} / tetikleyici 9 / politika 3; geri alma bloğu işlem içinde denendi ve tabanı birebir geri getirdi. Fable kapısı: `tsc` 0, `lint` 0, `build` 0, 245,66 KB / 260 KB, vitest 484 / 8880.
- Bölme notları: fikstür kuralı iki okul için harfiyen uygulanamadı (92'de GB2 satırını :279'da alır; 110'da Mavi bilinçli aboneliksiz) → kart 18 okulu dosya:satır ile sabitledi; `effective_feature` testi `'lottery'` anahtarıyla (`'messaging'` hiçbir planda yok); platform yetkilisi B'nin üyesi yapıldı ki destek iddiaları kapıya ulaşsın (`yetkisiz` kapısı önce gelir).
- Bulgular (hepsi düşük): Sonnet — `139` F25/F26 `throws_ok(…, '42501', null, …)` iletiyi sabitlemiyor (Koşu B'de `139` genişletilirken ileti `new row violates row-level security policy "abonelik_kapisi_insert" for table "objects"` ile sabitlenir). Fable — (1) kabul ölçütü 3'ün metni (yukarıda düzeltildi); (2) `abonelik_gecerli` `service_role` ile çağrılınca `current_org_ids()` koşulu yüzünden geçerli okulda da `false` döner — `service_role` EXECUTE'u fail-closed ve tüketicisizdir; Koşu B'nin 11 işlevi yalnız kullanıcı kimliğiyle çağrılır (spec §2.2), testler de öyle çağırır (spec §5.1'e not eklendi); (3) T3 spec §6.1'i daraltmıştı: `enroll_application` davranış iddiası yok, `save_distribution` / `get_prereg_form` / `submit_prereg` yalnız A ve B'de, servis rollü kura işlevinin A dalı yok → Koşu B'nin `139` genişletmesine eklendi (T6).

## 4. Koşu B — veritabanı, kapısız 11 işlev

### T5 — Migration `supabase/migrations/20261006110000_g105_kapisiz_islevler.sql` (Sonnet-A)

**Files:** Create: `supabase/migrations/20261006110000_g105_kapisiz_islevler.sql` (LF).

- [ ] Başlık + geri alma bloğu (`--`): her işlev için "önceki tanım `<kaynak dosya>:<satır>` aralığı yeniden uygulanır" (§2 tablosu; eski gövde KOPYALANMAZ) ve ACL / `search_path` değişmediği notu.
- [ ] 11 işlevin her biri için `create or replace function …` — kaynak dosyadaki son tanımın (§2 tablosu) başlığı ve gövdesi BİREBİR (argüman adları, `returns`, `language plpgsql`, `security definer`, `set search_path = public`), tek fark: ilk `yetkisiz` bloğunun kapanış `end if;` satırının hemen ardına, aynı girintiyle şu üç satır + yorum:

  ```
  <girinti>-- Kapı 2: abonelik (G105)
  <girinti>if not public.abonelik_gecerli(<okul>) then
  <girinti>  raise exception 'abonelik_yok';
  <girinti>end if;
  ```

  `<okul>` §2 tablosundaki ifade. `set_child_photo` ve `change_member_role`'de yalnız İLK `yetkisiz` bloğundan sonra. Başka hiçbir satır eklenmez / değişmez (yorumlar dahil). `create or replace` ACL'i korur; migration `grant` / `revoke` YAZMAZ (işlev yeni kurulmuyor; üçlü revoke zaten kaynakta uygulanmış, `95` bekçisi ölçer).
- [ ] Kanıt: her işlev için kaynak gövdenin `$$ … $$` arası metniyle yeni gövdenin farkı yalnız dört eklenen satırdır (`diff <(…) <(…)` ya da Sonnet'in kendi karşılaştırma betiği; komut ve özet raporda). CR 0. DB koşulmaz.

### T6 — pgTAP `139` genişletme (Sonnet-B)

**Files:** Modify: `supabase/tests/database/139_g105_abonelik_suresi.sql`.

- [ ] **Dinamik işlev bekçisi (spec §6.1):** `authenticated` ya da `anon` rolünün çağırabildiği, `prorettype <> 'trigger'::regtype`, adı `admin_` ile başlamayan, `provolatile = 'v'` olan her `public` işlevi üçünden birindedir: dönemli durum kapısı taşır · yorum ayıklı gövdesinde `if not public\.abonelik_gecerli\(` ve `raise exception 'abonelik_yok'` vardır · istisna dizisindedir (37 ad: spec §2.2 satır 2 (4) + satır 3 (2) + satır 4 (31)). Kümeyi dışarıda bırakan işlev sayısı `0::bigint`; ek: aynı rollerin çağırabildiği `provolatile <> 'v'` işlevlerde `insert into|update \w+ set|delete from` geçen 0 ve uçucu `public` işlev çağıran 0 (ad listesi katalogdan türetilir).
- [ ] **Davranış:** 11 işlevin her biri B (süresi dolmuş) ve D (iptal) kurucusuyla `throws_ok … 'abonelik_yok'` (girdi `yetkisiz` kapısını geçecek biçimde: ilgili kayıtlar fikstürde; `gecersiz_girdi` öncelikli olanlarda geçerli girdi verilir); A kurucusuyla `abonelik_yok` vermez. Dört azaltıcı işlem (`set_member_status`, `cancel_staff_invitation`, `unlink_guardian_child`, `soft_delete_child`) B kurucusuyla `abonelik_yok` vermez.
- [ ] **Koşu A denetiminden devreden eklemeler:** F25 ve F26 (`storage.objects` `child-photos` / `report-photos` INSERT, `throws_ok … '42501'`) ikinci argümanı `null` yerine tam ileti `new row violates row-level security policy "abonelik_kapisi_insert" for table "objects"` ile sabitlenir (iddia sayısı değişmez). Spec §6.1 davranış listesinin eksik kalan parçaları eklenir: `enroll_application` (bir takma adlı + bir takma adsız kapı) A'da kapıdan geçer (`abonelik_yok` değil), B / C / D'de `abonelik_yok`; `save_distribution`, `get_prereg_form` (`acik = false`), `submit_prereg` C ve D'de de reddeder; servis rolüyle çağrılan kura işlevi (`lottery_lock` ya da `lottery_set_stage`) A'da kapıdan geçer (`abonelik_yok` değil).
- [ ] `plan(N)` güncellenir; dosya başı notuna Koşu B eklemesi yazılır.

### T7 — Fikstür düzeltmeleri (Sonnet-B)

**Files:** Modify: `114_g67_organization_settings.sql`, `115_g67_yil_devri.sql`, `116_g68_veliler.sql`, `130_g88_taslak_paylasim_devir_borc.sql`.

- [ ] T4 kalıbıyla her fikstür okuluna (`115`'te altı okul, iki ekleme yeri — *düzeltme 2026-10-06, koşu sonrası: ilk metin "iki okul" diyordu*) abonelik satırı; iddia / açıklama / `plan()` değişmez; satır sonları: `114`, `116`, `130` LF; `115` CRLF.

### T8 — `CLAUDE.md` (Sonnet-A)

- [ ] Damga → `20261006110000`; G105 maddesine (b): okul kullanıcısının çağırabildiği yeni bir yazma işlevi ya kapı taşır (`if not public.abonelik_gecerli(<okul>) then raise exception 'abonelik_yok'`) ya da `139`'daki istisna listesine gerekçesiyle yazılır.

### Koşu B kabul ölçütleri

1. Opus: `db reset` 0 → `test db` 144 dosya yeşil. psql: 11 işlevde (*düzeltme 2026-10-06: §2 tablosundaki md5 değerleri yerel katalogdan ölçüldü ve CRLF kaynaklı üç işlevde — `set_child_photo`, `change_member_role`, `resend_staff_invitation` — CR karakterlerini içeriyordu; doğru hedef CR'siz gövdenin md5'idir; `set_child_photo`'da ayrıca tek satırlık `not exists` sapması vardır*) `md5(regexp_replace(prosrc, $r$\n[ \t]*-- Kapı 2: abonelik \(G105\)\n[ \t]*if not public\.abonelik_gecerli\([^)]*\) then\n[ \t]*raise exception 'abonelik_yok';\n[ \t]*end if;$r$, ''))` §2 tablosundaki taban md5 ile aynı; `proconfig`, `proacl`, `prosecdef`, `provolatile` tabanla aynı; her birinde `abonelik_gecerli(` tam 1 kez.
2. `grep -c "abonelik_gecerli(" <migration>` → 11; migration'da `grant` / `revoke` 0; `/*` 0.
3. Dört fikstür dosyasında yalnız `insert into subscriptions` satırları eklendi; `plan()` 21 / 80 / 39 / 26 aynı.
4. `CLAUDE.md`: `grep -c "20261006110000"` → 1, `grep -c "20261006100000"` → 0.
5. tam vitest yeşil; `git status` yalnız 7 dosya; `git diff --check` temiz. e2e koşulmaz.

### Koşu B kapsamı / yasakları

Sonnet-A: migration (yeni), `CLAUDE.md`. Sonnet-B: `139`, `114`, `115`, `116`, `130`. Yasak: Koşu A'nın migration'ı, diğer pgTAP dosyaları, 11 işlev dışındaki işlevler, Edge Function'lar, `apps/web/**`, `teknik-mimari.md`.

### Koşu B sonuç kaydı (2026-10-06)

- Koşu `wf_8cd5786a-b22` (dosya yoluyla): **kabul, tur 0**; devir yok; 4 ajan, ≈ 1,44 M token, 377 araç çağrısı, ≈ 62 dk. Kod commit'i `ff8e171f`.
- Opus kapısı: `tsc` 0, tam vitest 484 / 8880, `db reset` 0 (260 migration), `test db` **144 dosya / 7064 test** (`139` plan 171); 11 işlevde bloksuz gövde md5'i CR'siz kaynakla aynı, nitelikler tabanla aynı; Koşu A değişmezleri korundu (dönemli 85, tetikleyici 9, politika 3). Fable kapısı: `tsc` 0, `lint` 0, `build` 0, 245,66 KB / 260 KB, vitest 484 / 8880.
- **Bölme kararı — plan kuralları çelişiyordu (Fable bulgusu):** T5 "gövde BİREBİR" derken §1 yeni migration'da `not in (select` yasaklıyor; `set_child_photo`'nun kaynak satırı (`20260812140000_g20_lokasyon_yetki.sql:1244`) bu deseni taşıyordu. Bölme Opus'u satırı `if not exists (select 1 from public.current_location_ids(v_org) x where x = v_location_id) then` biçimine çevirdi (G57 A1 emsali); denetçi davranış eşdeğerliğini ölçtü (ilgili üç kolon NOT NULL; `49_lokasyon_yetki` kampüs iddiaları yeşil). Kullanıcıya bildirildi.
- Fable bulguları (düşük): (1) §2 md5 tablosu CRLF kaynaklı üç işlevde CR'li ölçülmüştü (yukarıda düzeltildi; ders: yerel katalogdaki `prosrc`, kaynak migration Windows kopyasında CRLF ise CR taşır — md5 CR'siz alınır); (2) T5/§1 çelişkisi (yukarıda); (3) "115'te iki okul" yanlıştı, altı okul / iki ekleme yeri (düzeltildi). Sonnet-B bulgusu (düşük): `139:26` baş notu "servis rolü yalnız L11'de" diyor; E3/E4 de servis rolü kullanıyor — yalnız yorum; açık kalem (kapanışta kullanıcıya sorulur).

## 5. Koşu C — Edge Function'lar ve envanter bekçisi

### T9 — Dokuz Edge Function'a tarih süzgeci + `manage-payment-receipts` kapısı (Sonnet-A)

**Files:** Modify: `supabase/functions/{ai-assistant,help-center,manage-attendance-alerts,manage-bulletin-photos,manage-child-documents,manage-driver-documents,manage-finance-documents,manage-guardian-documents,manage-media,manage-payment-receipts}/index.ts`.

- [ ] Dokuz dosyada §2'deki satırın hemen altına, aynı girintiyle `.gt('current_period_end', new Date().toISOString())` (tek satır; başka değişiklik yok).
- [ ] `manage-payment-receipts/index.ts`: `../_shared/rol-mantik.ts` içe aktarımına `abonelikKapisiAtlanirMi` eklenir; `manage-media/index.ts:246-254` kalıbıyla `hasActiveSubscription(userClient, organizationId)` yardımcısı (sorgu `.select('status').eq('organization_id', …).in('status', ['active', 'trialing']).gt('current_period_end', new Date().toISOString()).maybeSingle()`); `handleRequestUpload`'da `destekKesmeKodu` denetiminin HEMEN ardından (içerik türü doğrulamasından ve fatura aramasından ÖNCE; bu aksiyonda rol kapısı yoktur, yetki `invoices` RLS'indedir) ve `handleDelete`'te `destekKesmeKodu` denetiminin hemen ardından (`update` / `remove`'dan ÖNCE): `if (!abonelikKapisiAtlanirMi(baglam) && !(await hasActiveSubscription(userClient, <okul>))) return err('abonelik_yok');` (dosyadaki `err` / `ERROR_STATUS` kalıbıyla 402). `finalize` ve `sign-view` değişmez.
- [ ] Kanıt: `grep -c "gt('current_period_end'" supabase/functions -r` → 10 (taban 0); her dosyada `npx -y deno@2.9.6 check supabase/functions/<ad>/index.ts` → 0; `git diff --numstat` dokuz dosyada 1 / 0, onuncuda ≈ 15 / 1; satır sonları §2.

### T10 — Edge Function envanter bekçisi + kural + yorum (Sonnet-B)

**Files:** Create: `apps/web/tests/ef-abonelik-kapisi.test.ts`. Modify: `CLAUDE.md` (kural (d)), `apps/web/src/routes/guards.tsx:241-249` (yorum).

- [ ] Test, `ef-cors-guard.test.ts` kalıbıyla (`import.meta.glob('../../../supabase/functions/*/index.ts', { query: '?raw', eager: true })`) üç sabit liste tanımlar: KENDİ KAPISI (10 ad), SQL KAPISI (6 ad → her biri için beklenen `rpc('…')` ad kümesi; `manage-child`: `upsert_child_with_guardians`, `import_children`, `set_child_photo`, `soft_delete_child` (*düzeltme 2026-10-06, koşu sonrası: ilk metinde `import_children` eksikti; kart ve test dört adla yazıldı*); `manage-staff`: `create_staff_invitation`, `cancel_staff_invitation`, `resend_staff_invitation`, `change_member_role`, `set_member_status`; diğer dördü kaynaktan ölçülerek yazılır), MUAF (10 ad + gerekçe). İddialar: dizin kümesi = üç listenin birleşimi, kesişim boş; kendi kapılı her dosyada `.in('status', ['active', 'trialing'])` sayısı ≥ 1 ve `.gt('current_period_end'` sayısı ona eşit; SQL kapılı her dosyada `rpc('x'` adları beklenen kümenin alt kümesi; `manage-payment-receipts` `hasActiveSubscription` ve `abonelikKapisiAtlanirMi` içerir.
- [ ] `CLAUDE.md` G105 maddesine (d): yeni Edge Function `apps/web/tests/ef-abonelik-kapisi.test.ts`'teki üç sınıftan birine kaydedilir.
- [ ] `guards.tsx` I2 notu: "sunucu tarafında abonelik kapısı TAŞIMIYOR; bu guard … TEK uygulayıcısı" cümlesi G105 ile güncellenir (yalnız yorum; CRLF korunur; kod satırı değişmez — `git diff -U0 | grep -vE '^[-+]\s*//'` boş).
- [ ] Kanıt: `npx vitest run tests/ef-abonelik-kapisi.test.ts tests/ef-cors-guard.test.ts` yeşil; `npx eslint tests/ef-abonelik-kapisi.test.ts src/routes/guards.tsx` 0.

### Koşu C kabul ölçütleri

1. Opus: on Edge Function `deno check` 0; tam vitest yeşil (485 dosya); `tsc` 0; `docker restart supabase_edge_runtime_anaokulu` → tüm e2e spec'leri (30) yeşil (`db reset` sonrası).
2. `grep -rc "gt('current_period_end'" supabase/functions` toplam 10; `grep -c "abonelikKapisiAtlanirMi" supabase/functions/manage-payment-receipts/index.ts` ≥ 3.
3. `git status` yalnız 13 dosya (10 EF + test + CLAUDE.md + guards.tsx); satır sonları §2; `git diff --check` temiz.

### Koşu C kapsamı / yasakları

Sonnet-A: on `index.ts`. Sonnet-B: `apps/web/tests/ef-abonelik-kapisi.test.ts` (yeni), `CLAUDE.md`, `apps/web/src/routes/guards.tsx`. Yasak: `_shared/**`, diğer Edge Function'lar, `apps/web/src` (yorum dışı), `apps/web/e2e/**`, `teknik-mimari.md`, migration'lar, pgTAP.

### Koşu C sonuç kaydı (2026-10-06)

- Koşu `wf_4b151fc5-ba6` (dosya yoluyla): **kabul, tur 0**; devir yok; 4 ajan, ≈ 1,10 M token, 292 araç çağrısı, ≈ 55 dk. Kod commit'i `e5cd8745`.
- Opus kapısı: on Edge Function `deno check` 0, `tsc` 0, tam vitest **485 dosya / 8966 test** (yeni bekçi 86), `db reset` → edge runtime yeniden başlatma → e2e 30 spec / 51 test; çalışma zamanı dumanı: süresi dolmuş okulda `manage-payment-receipts` request-upload ve `manage-attendance-alerts` sign-letter-url 402 `abonelik_yok`, geçerli okulda 401 / 404. Fable kapısı: deno check 10/10, `tsc` 0, `lint` 0, `build` 0, 245,66 KB / 260 KB, vitest 485 / 8966.
- Fable bulguları: (orta) T11 adım 4 ve spec §6.4 "Edge Function isteği 404" diyordu; `manage-payment-receipts` geçerli okulda 401 `yetkisiz` döner (yukarıda ve spec'te düzeltildi). (düşük) `help-center/index.ts:45-46` yorumu tarih süzgecini anmıyor (koşu yasağı gereği dokunulmadı; açık kalem). (düşük) CLAUDE.md G105 maddesi "Zorlayıcı kapı" cümlesi tekil — kapanışta Fable çoğul yapar. (düşük) T10 metninde `manage-child` kümesinden `import_children` eksikti (düzeltildi). (düşük) Sonnet-B raporundaki "37 ad" yanlış; test ve katalog 36.
- Sonnet bulgusu (düşük): bekçinin `RPC_DEGISKENLI_DESENI` deseni, adı yazılı ama paranteze boşluk / satır sonuyla başlayan `.rpc(` çağrısını "değişkenli" sayıyor (yanlış kırmızı verebilir, sahte yeşil vermez) — açık kalem.

## 6. Koşu D — tarayıcı testi ve belgeler

Fable Koşu D'den ÖNCE `docker restart supabase_edge_runtime_anaokulu` koşar ve veritabanını sıfırlar.

### T11 — e2e `apps/web/e2e/abonelik-suresi.spec.ts` + yardımcı (Sonnet-A; BU KARTTA yalnız bu spec'i koşma izni var: `npx playwright test --config=e2e/playwright.config.ts e2e/abonelik-suresi.spec.ts`)

**Files:** Create: `apps/web/e2e/abonelik-suresi.spec.ts` (LF). Modify: `apps/web/e2e/helpers/kurulum.ts` (CRLF): yeni `export async function abonelikBitisiAyarla(okul: YeniOkul, bitisIso: string): Promise<void>` — `ceremonyAtiGecmiseCek` (`:385`) kalıbıyla servis rolü başlıklarıyla `PATCH /rest/v1/subscriptions?organization_id=eq.<id>&status=in.(trialing,active,past_due)` gövde `{ current_period_end: bitisIso }`, yanıt 2xx değilse hata.

- [ ] Fikstür: `yeniOkulKur` → `sinifEkle` → `cocukEkle` (süre dolmadan) → `girisYap` ile kurucu jetonu → `abonelikBitisiAyarla(okul, dünkü ISO)`.
- [ ] Adım 1: kurucu tarayıcıda giriş yapar → URL `/subscription-expired` ve sayfa başlığı (mevcut `subscription-expired.tsx` metninden, kapsayıcıya bağlı locator; çıplak `getByText` YASAK).
- [ ] Adım 2 (jetonla doğrudan, `page.request` ya da `fetch`): `POST /rest/v1/rpc/import_teachers_to_staff` `{p_org}` → 400 ve gövdede `abonelik_yok`; `POST /rest/v1/classes` → 400 / `abonelik_yok`; `PATCH /rest/v1/classes?id=eq.<sınıf>` → `abonelik_yok`; `GET /rest/v1/children?organization_id=eq.<org>&select=id` → 200 ve dizi uzunluğu 1; `POST /functions/v1/manage-attendance-alerts` `{action:'sign-letter-url', organization_id, alert_id:<rastgele uuid>}` → 402 `abonelik_yok`; `POST /functions/v1/manage-payment-receipts` `{action:'request-upload', organization_id, invoice_id:<rastgele uuid>, content_type:'image/jpeg'}` → 402 `abonelik_yok` (bu aksiyonda rol kapısı yoktur; yetki fatura görünürlüğündedir ve kapı fatura aramasından ÖNCE çalışır — T9).
- [ ] Adım 3: `page.on('response')` dinleyicisiyle `/rpc/get_pending_counts` yanıtı 200; `/settings/abonelik/plan`'da talep diyaloğundan talep gönderilir (`abonelik.spec.ts` emsali); `/settings/abonelik/destek`'te talep açılır; `/settings/kayit/kvkk` sayfası başlığı görünür.
- [ ] Adım 4: `abonelikBitisiAyarla(okul, +30 gün)` → `page.goto('/')` tam yükleme → pano görünür; `POST /rest/v1/classes` 201; `manage-attendance-alerts` isteği 404 `bulunamadi`, `manage-payment-receipts` isteği 401 `yetkisiz` (kapı geçildi; rastgele fatura görünmez — *düzeltme 2026-10-06, Koşu C denetimi çalışma zamanında ölçtü; ilk metin ikisi için 404 diyordu*).
- [ ] Başlık yorumu: ısınma listesi notu (`abonelik.spec.ts` emsali), ilk Edge Function çağrısının soğuk olabileceği (zaman aşımı payı).
- [ ] Kanıt: spec'in kendi koşusu yeşil (komut + özet); `npx eslint e2e/abonelik-suresi.spec.ts e2e/helpers/kurulum.ts` 0; `npx tsc --noEmit -p e2e/tsconfig.json` varsa 0.

### T12 — `teknik-mimari.md` (Sonnet-B)

**Files:** Modify: `teknik-mimari.md` — §19 ve adı geçmeyen bölümler DOKUNULMAZ.

- [ ] §6.3 "AÇIK — G105" paragrafı (`:1219`'dan başlayan) kuralın kendisiyle değişir: tek tanım, yardımcılar, 84 + 11 işlev, iki istisna, tetikleyici (9 tablo), depolama (2 kova), 10 Edge Function, destek muafiyeti ve iki sınırı, bekçiler, K-G105-1…7.
- [ ] §6.2 `:1136–1138` cümlesi: "ürün kararı bekliyor (denetim Y2-d)" → K-G105-2 ile kapandı (tarih, cron yerine kapıda tarih).
- [ ] §7.1 `past_due` paragrafı (`:1442`'den): "kapılar yalnız durumu ölçer" ifadesi "durumu ve bitiş tarihini ölçer (G105)" diye güncellenir; fark (istemci `past_due`'yu bitiş geçmediyse geçerli sayar) korunur.
- [ ] §5.4 destek oturumu notuna: SQL kapılarında yalnız tarih koşulundan muafiyet (aal2 şartı), iki sınır (kura adımları; Edge Function katmanı).
- [ ] §11.2 #22 gövdesine: sunucu zorlaması (kapı artık tek uygulayıcı değil).
- [ ] §4.6: `authenticated`'a EXECUTE verilen DEFINER yardımcıları listesine (`:74` civarı) `abonelik_gecerli`; `abonelik_donemi_gecerli` ve `abonelik_yazma_bekci` "hiçbir role EXECUTE yok" örneği.
- [ ] Kanıt: `grep -c "G105" teknik-mimari.md` ≥ 10 (taban 3); `grep -c "AÇIK — G105" teknik-mimari.md` → 0 (taban 1); §19 özeti (`awk '/^## 19\. /{a=1} /^## 20\. /{a=0} a' | md5sum`) HEAD ile aynı; `node .claude/araclar/tablo-tara.js teknik-mimari.md` 0/0/0; LF korunur.

### Koşu D kabul ölçütleri

1. Opus: `db reset` → `test db` 144 yeşil → edge runtime yeniden başlatma → tüm e2e (31 spec) yeşil; tam vitest yeşil; `tsc` 0.
2. `git status` yalnız 3 dosya; `git diff --check` temiz; `kurulum.ts` CRLF korunur.

### Koşu D sonuç kaydı (2026-10-06)

- Koşu `wf_50aba3fa-4a5` (dosya yoluyla): **kabul, tur 0**; devir yok; 4 ajan, ≈ 1,60 M token, 403 araç çağrısı, ≈ 61 dk. Kod commit'i `7b1c3424`.
- Opus kapısı: `tsc` 0, tam vitest **485 dosya / 8967 test**, `db reset` → `test db` 144 / 7064 → edge runtime yeniden başlatma → **e2e 31 spec / 52 test** (yeni spec edge yeniden başlatmasından sonraki ilk test olarak 6,5 sn'de geçti); `tablo-tara` 0/0/0; §19 özeti aynı. Fable kapısı: `tsc` 0, `lint` 0, `build` 0, 245,66 KB / 260 KB, vitest 485 / 8967.
- Bulgular: (orta, Sonnet-B) §6.3'te dekont `delete` aksiyonu için "rol kapısı yok" cümlesi yanlıştı (sahiplik kapısı var, K-G34-2) — Fable kapanışta düzeltti. (düşük, Sonnet-A) spec yorumu `:41-43` tetikleyici-RLS sırasını UPDATE için yanlış anlatıyor, `:159` "84 kapı" → "84 işlev / 86 kapı" — açık kalem. (düşük, Fable) spec §5.3 ve migration `20261006100000:290-292` aynı yanlış mekanizma cümlesi (spec düzeltildi; migration yorumu açık kalem); §6.4 / §7.2 / §11.2 #24'teki bayat kapı tarifleri T12 kapsamında değildi (Fable kapanışta güncelledi). (düşük, Sonnet-B) kanıt komutu kısaltılmış, 272 → 271 eklenen satır.

## 7. Fable kapısı ve kapanış

Her koşudan sonra: `tsc`, `lint`, `build`, `check:bundle` (bütçe 260 KB; istemci değişmediği için 245,66 KB beklenir), tam vitest, `deno check` (Koşu C), `tablo-tara` (Koşu D); commit türleri: A `feat(g105)`, B `feat(g105)`, C `feat(g105)`, D `test(g105)` / `docs(g105)`. Kapanış: `docs/audit/105-abonelik-suresi-sunucu-zorlamasi.md`, `teknik-mimari.md` §19 satırı, hafıza; rapor 104 §10'daki 7–8 numaralı bulgular "kapandı" diye işaretlenir. Push yok. 🔒 kullanıcı adımları: yayın kararı; yayın öncesi canlıda salt-okunur ölçüm (spec §8; kullanıcı onayıyla); canlıdaki süresi dolmuş iki deneme okulu.

## 8. Koşu G105-1 — kapanıştan kalan altı düşük kalem (mini koşu)

**Onay (2026-10-06):** soru — "G105'ten kalan altı düşük kalem (dört yorum / not düzeltmesi, bir test deseni, mimari belgede 28 eski adres satırı) için mini koşu açayım mı?" — yanıt birebir: **"Evet, hepsini kapat (Önerilen)"**. Seçeneğin açıklaması: tek mini koşu; yorum / not düzeltmeleri, bekçi deseninin düzeltilmesi (kendi öz-testiyle) ve mimari belgedeki 28 eski adresin güncel adreslere çekilmesi (tarihçe notları korunur); davranış değişmez; test sayıları korunur; push yok.

### 8.1 Ölçümler (Fable, 2026-10-06, HEAD `bc8be5c8`)

- Altı dosyanın tümü `w/lf` (`git ls-files --eol`, dosya dosya ölçüldü).
- **(1)** `supabase/migrations/20261006100000_g105_abonelik_suresi.sql:290-292` — `--` yorumu (kod değil): "satır tetikleyicisi satır düzeyi güvenlikten ÖNCE çalıştığı için INSERT, UPDATE ve DELETE'te aynı, açık hata verir (kısıtlayıcı politika UPDATE / DELETE'te satırı sessizce süzerdi …)". Gerçek mekanizma (spec §5.3 düzeltilmiş metni): INSERT'te BEFORE ROW tetikleyicisi `with check`ten önce çalışır; UPDATE / DELETE'te `using` süzgeci önce uygulanır, tetikleyici yalnız kullanıcının gördüğü satırlarda çalışır — okulun kendi kullanıcısı satırları gördüğü için üç komutta da açık `abonelik_yok` alır; kısıtlayıcı politika olsaydı UPDATE / DELETE'te satır sessizce süzülürdü.
- **(2)** `apps/web/e2e/abonelik-suresi.spec.ts:41-43` — `//` başlık yorumu, aynı yanlış cümle ("tetikleyici satır düzeyi güvenlikten ÖNCE çalışır"); `:159` yorumu "(Koşu A: 84 var olan kapı yeniden yazıldı)" → "84 işlev / 86 kapı".
- **(3)** `supabase/tests/database/139_g105_abonelik_suresi.sql:25-26` — `--` baş notu "Servis rolü yalnız L11'de kullanılır"; Koşu A'nın E3 / E4 bölümleri (servis rollü kura adımları) de servis rolü kullanır.
- **(4)** `supabase/functions/help-center/index.ts:45-46` — `//` yorumu yardımcının gövdesini "(subscriptions, status in ['active','trialing'], maybeSingle)" diye sayar; G105'ten beri gövdede bitiş tarihi süzgeci de var (`:56`). **Bekçi tuzağı:** `ef-abonelik-kapisi.test.ts` ham kaynakta `.in('status', ['active', 'trialing'])` ile `.gt('current_period_end'` düz dizgelerini sayar ve EŞİT ister; yorum bu iki dizgeyi ve `.from('subscriptions')` dizgesini İÇEREMEZ (yalın `current_period_end` sözcüğü serbest).
- **(5)** `apps/web/tests/ef-abonelik-kapisi.test.ts:168` — `const RPC_DEGISKENLI_DESENI = /\.rpc\(\s*(?!')/g;`: `\s*` geri izleyince bakış koşulu bir boşluğu / satır sonunu görüp geçer; adı yazılı ama paranteze boşluk ya da satır sonuyla başlayan `.rpc(` çağrısı "değişkenli" sayılır (yanlış kırmızı; sahte yeşil değil). Bugün hiçbir EF kaynağında bu biçim yok (`grep -rnE "\.rpc\(\s*$|\.rpc\( " supabase/functions` boş) — `:421` beklenen sayılar (manage-lottery 1, diğerleri 0) DEĞİŞMEZ. Öz-testler `:462-500`; `:476` `rpcAdlari` için satır sonlu örnek zaten var, `degiskenliRpcSayisi` için yok. Dosya 86 test.
- **(6)** `teknik-mimari.md`: §11.2 (`:6899-7359`) ve §19 (`:8166-8390`) dışında dört eski ayar adresini anan **28 satır**. Ölçüm komutu: `awk '/^### 11\.2 /{a=1} /^## 12\. /{a=0} /^## 19\. /{b=1} /^## 20\. /{b=0} { if(!a && !b) print NR": "$0 }' teknik-mimari.md | grep -cE "/settings/(support|subscription|profile|privacy)"` → 28. Satırlar ve bölümleri: 350 (§4.3) · 872, 933 (§5.4) · 1148–1151, 1164 (§6.2 G37 / G55 notları) · 2302 (§7.2c) · 3323 (§7.2k) · 3416 (§7.2l) · 3497, 3535 (§7.2m) · 3953 (§7.2p) · 5818 (§9.3) · 6087–6088 (§9.7) · 6807–6809, 6848, 6854, 6863, 6865 (§11.1) · 7784, 7788, 7792 (§14) · 8039 (§16). Bunların **18**'i tarihçe işareti taşımıyor (aynı boru hattına `| grep -vE "eski|yönlendir|bugün|G36|G37|G42|TAMAMLANDI|REVİZYON|\|" | wc -l` eklenince) — ölçüt 4'ün tabanı. Güncel adresler (`apps/web/src/features/settings/ayar-rotalari.ts:40-45`): `/settings/support` → `/settings/abonelik/destek` (+ `/:id`), `/settings/subscription` → `/settings/abonelik/plan`, `/settings/profile` → `/settings/hesabim`, `/settings/privacy` → `/settings/kayit/kvkk`. §19 özeti (taban): `awk '/^## 19\. /{a=1} /^## 20\. /{a=0} a' teknik-mimari.md | md5sum` → `5a20db9821cdf00b6b2fdb26232b1b24`.

### 8.2 Görevler

**H1 (Sonnet-A) — dört yorum / not, yalnız yorum satırları:**
1. Migration `:290-292`: cümle gerçek mekanizmayla yeniden yazılır (`--` satırları; satır sayısı değişebilir). Korunacak sonuç: okulun kendi kullanıcısı üç komutta da açık `abonelik_yok` (P0001) alır; kısıtlayıcı politikanın UPDATE / DELETE'te satırı sessizce süzeceği karşılaştırması kalır. `supabase/migrations` bekçileri: `/*` yorumu YASAK, yalnız `--`.
2. e2e spec `:41-43`: aynı düzeltme (`//` yorumu; "PATCH'in 204 DEĞİL 400 dönmesi bilinçlidir" cümlesi kalır — gerekçesi "UPDATE'te `using` süzgeci kullanıcının gördüğü satırı geçirir, tetikleyici açık hata verir"); `:159` "84 var olan kapı yeniden yazıldı" → "84 işlev / 86 kapı yeniden yazıldı".
3. `139:25-26`: "Servis rolü Koşu B bölümlerinde yalnız L11'de kullanılır (Koşu A'nın E3 / E4 bölümleri de servis rolüyle çalışır)". `plan(171)` ve iddialar değişmez.
4. `help-center:45-46`: yorum gövdeyi doğru sayar — durum süzgeci + bitiş tarihi süzgeci (G105) + maybeSingle; `.in('status'`, `.gt('current_period_end'`, `.from('subscriptions')` düz dizgeleri yoruma YAZILMAZ. `manage-media` ile "AYNI gövde" iddiası korunur (iki gövde bugün de aynıdır — Sonnet-A `diff` ile doğrular, aynı değilse engel olarak raporlar).

**H2 (Sonnet-B) — bekçi deseni (kırmızı-önce):** önce öz-teste (`:479` `it` bloğuna ya da yeni bir `it`) üç örnek eklenir: `degiskenliRpcSayisi("client.rpc( 'x', {")` → 0, `degiskenliRpcSayisi("client\n  .rpc(\n    'x',\n    {},\n  )")` → 0, `degiskenliRpcSayisi('client.rpc( ad, {')` → 1; `vitest run` ile kırmızı görülür (kanıt); sonra `:168` deseni `/\.rpc\(\s*(?![\s'])/g` (ya da eşdeğeri; rapor gerekçeler) olur; yeşil. Diğer sabitler, listeler ve beklenen sayılar değişmez.

**H3 (Sonnet-B) — `teknik-mimari.md` 28 satır:** her satır okunur, iki sınıftan birine konur ve rapor satır satır listeler. (a) **Güncel davranış** anlatan cümle → eski adres güncel adrese çevrilir; gerekirse "(eski `/settings/…`)" notu. (b) **Tarihçe** (G36 / G37 / G42 / G55 kararları, §9.7 ve §11.1 numaralandırma notları, §14 plan satırları, §16 "TAMAMLANDI" notu, §11.1 tablosundaki bilinçli "eski … yönlendirir" satırları) → metin korunur; satır işaret sözcüğü taşımıyorsa yalnız "(bugün `/settings/…`)" eki alır. Hiçbir karar kaydı ya da tarihli not silinmez; §11.2 ve §19 DOKUNULMAZ; tablo satırlarında hücre (dikey çizgi) sayısı korunur; kod aralığı içindeki dikey çizgi `\|` diye kaçışlanır (hafıza: markdown tablo dersi). Belgeyi okuyan 24 vitest bekçi dosyası (ölçüm: `cd apps/web && grep -rlE "teknik-mimari|mimari\.md" tests --include=*.test.ts --include=*.test.tsx | wc -l` → 24) yeşil kalmalıdır — Sonnet-B bunları hedefli koşar: `cd apps/web && npx vitest run $(grep -rlE "teknik-mimari|mimari\.md" tests --include=*.test.ts --include=*.test.tsx | tr '\n' ' ')`; ayrıca `node .claude/araclar/tablo-tara.js teknik-mimari.md` ve §19 md5'ini koşar.

### 8.3 Kabul ölçütleri

1. (H1) `grep -c "satır düzeyi güvenlikten ÖNCE" supabase/migrations/20261006100000_g105_abonelik_suresi.sql` → 0 (taban 1); `grep -c "satır düzeyi güvenlikten ÖNCE" apps/web/e2e/abonelik-suresi.spec.ts` → 0 (taban 1); `grep -c "84 var olan kapı" apps/web/e2e/abonelik-suresi.spec.ts` → 0 (taban 1) ve `grep -c "84 işlev / 86 kapı" apps/web/e2e/abonelik-suresi.spec.ts` → 1 (taban 0); `grep -c "yalnız L11'de kullanılır" supabase/tests/database/139_g105_abonelik_suresi.sql` → 0 (taban 1) ve `grep -c "E3 / E4" supabase/tests/database/139_g105_abonelik_suresi.sql` ≥ 1 (taban 0); `grep -c "bitiş tarihi" supabase/functions/help-center/index.ts` ≥ 1 (taban 0); `grep -c "gt('current_period_end'" supabase/functions/help-center/index.ts` → 1 (taban 1 — yorum dizgeyi eklemedi); `grep -c "using" supabase/migrations/20261006100000_g105_abonelik_suresi.sql` ≥ 3 (taban 2 — yeni yorum `using` süzgecini anar); `help-center` ile `manage-media`'nın `hasActiveSubscription` gövdeleri bugün AYNI (Fable `diff` ile ölçtü) — "AYNI gövde" iddiası korunur.
2. (H1) Dört dosyada yalnız yorum satırları değişti: `git diff -U0 -- <dört dosya> | grep -E '^[-+]' | grep -vE '^(\+\+\+|---)' | grep -vE '^[-+]\s*(//|--)'` → boş; `grep -c "select plan(171)" supabase/tests/database/139_g105_abonelik_suresi.sql` → 1; `npx -y deno@2.9.6 check supabase/functions/help-center/index.ts` → 0; `cd apps/web && npx vitest run tests/ef-abonelik-kapisi.test.ts` yeşil (help-center yorumu bekçiyi kırmadı).
3. (H2) `grep -c "(?!\[\\\\s'\])" apps/web/tests/ef-abonelik-kapisi.test.ts` ≥ 1 ya da eşdeğer desen (rapor açıklar); öz-testte boşluklu ve satır sonlu adlı çağrı örnekleri ile boşluklu değişkenli örnek var; kırmızı-önce kanıtı raporda (HEAD deseniyle öz-test koşusu kırmızı, çıktı özeti); `cd apps/web && npx vitest run tests/ef-abonelik-kapisi.test.ts` yeşil, test sayısı ≥ 86.
4. (H3) `teknik-mimari.md`: işaretsiz eski adres sayımı (8.1'deki boru hattı) 18 → **0**; §11.2 ve §19 dışı eski adres satırı toplamı ≤ 28 (yeni eski-adres satırı eklenmez); §19 md5 `5a20db9821cdf00b6b2fdb26232b1b24` aynı; §11.2 aralığı `git diff`te görünmez; `node .claude/araclar/tablo-tara.js teknik-mimari.md` 0/0/0; `git ls-files --eol teknik-mimari.md` `w/lf`; raporda 28 satırın sınıf listesi.
5. (Opus kapısı) `cd apps/web && npx tsc --noEmit` 0; tam `npx vitest run` yeşil (485 dosya; mimari belgeyi okuyan 24 bekçi dahil); `npx -y supabase@2.116.0 db reset` → `npx -y supabase@2.116.0 test db` 144 dosya yeşil (139 yorumu değişti); e2e ve `npm run build` KOŞULMAZ (davranış değişmedi; Fable kapısı build + lint + bundle koşar).
6. `git status` yalnız altı dosya; `git diff --check` temiz; altı dosyada LF korunur.

### 8.4 Kapsam / yasaklar

- Sonnet-A: `supabase/migrations/20261006100000_g105_abonelik_suresi.sql`, `apps/web/e2e/abonelik-suresi.spec.ts`, `supabase/tests/database/139_g105_abonelik_suresi.sql`, `supabase/functions/help-center/index.ts` — yalnız yorum satırları.
- Sonnet-B: `apps/web/tests/ef-abonelik-kapisi.test.ts`, `teknik-mimari.md`.
- Yasak: yorum dışı her satır (SQL ifadeleri, TS kodu, iddialar, `plan()`, beklenen sayılar); `teknik-mimari.md` §11.2 ve §19; listedeki altı dosya dışında dosya; Sonnet tarafından e2e / `db reset` / `test db` / docker / `npm run build` / tam vitest koşulmaz (yalnız hedefli `vitest run <dosya>`, `tsc --noEmit`, `deno check`, `tablo-tara`).

### Koşu G105-1 sonuç kaydı (2026-10-06)

- Koşu `wf_4e76f0fd-964` (dosya yoluyla): **kabul, tur 0**; devir yok; 4 ajan, ≈ 0,95 M token, 288 araç çağrısı, ≈ 55 dk. Commit `8b357071`.
- Opus kapısı: `tsc` 0, tam vitest **485 / 8967**, `db reset` → `test db` **144 / 7064**, deno 0, eslint 0; `teknik-mimari.md` 28 → 19 eski adres satırı, işaretsiz 18 → 0, §19 md5 aynı, `tablo-tara` 0/0/0. Fable kapısı: `tsc` 0, `lint` 0, `build` 0, 245,66 KB / 260 KB, vitest 485 / 8967, deno 0.
- Bölme düzeltmeleri: "E3 / E4" tabanı 0 değil 3 → ölçüt ≥ 4 / başlık bölgesi ≥ 2; H1.3 önerilen cümle ile ölçüt dizgesi çelişiyordu → dizgesiz yazıldı; plan dışı ek: `139:521-522` aynı yanlış mekanizma (yalnız yorum, Kart A 6. adım). Fable bulguları (4 düşük) ve üç yeni kalem: rapor 105 §8 ve §8.1.
- Ölçüt 8.3/3'teki kaçışlı grep yerine kartta `grep -cxF` kullanıldı (aynı şeyi ölçer, kaçış hatasına kapalı).

## 9. Koşu G105-2 — G105-1'den kalan üç düşük kalem (mini koşu)

**Onay (2026-10-06):** soru — "G105-1'den çıkan üç yeni düşük kalem (iki belge satırı + router.tsx'te iki yorum) için ne yapalım?" — yanıt birebir: **"Evet, G105-2 mini koşu aç"** (seçeneğin açıklaması: üç kalemi tek mini koşuda kapatırım; yalnız yorum / belge; router.tsx kapsama girer; plan bölümü + koşu + kapı + commit; push yok).

### 9.1 Ölçümler (Fable, 2026-10-06, HEAD `361ccc49`)

- Satır sonu (dosya dosya): `teknik-mimari.md` `w/lf`; `apps/web/src/routes/router.tsx` **`w/crlf`** (korunur).
- **(1)** `teknik-mimari.md:3323-3324` (§7.2k): cümle "`/settings/kayit/kvkk` → "Saklama ve İmha" kartı (`routes/settings/`" ile bitip 3324'te "`privacy.tsx`, `org.privacy` owner+admin — G55, önceden owner-only) …" diye sürer; yol satıra bölünmüş. Dosya bugün `apps/web/src/routes/settings/kayit/kvkk.tsx` (`routes/settings/privacy.tsx` yok). Tabanlar: `grep -c "privacy\.tsx" teknik-mimari.md` → 1 (yalnız 3324); `grep -c "kayit/kvkk\.tsx" teknik-mimari.md` → 0.
- **(2)** `teknik-mimari.md:6089` (§9.7) "(veli-erişilebilir, 2 rota);" ve `:6865-6866` (§11.1) "(veli-erişilebilir, 2" + satır sonu + "rota);" — ölçüm tarihli (2026-08-31). G96'dan beri `/help` de `RequireStaff` dışında doğrudan `AppShell` çocuğu (`router.tsx:465`; §11.1 #29 `:6839`); bugün 3. Tabanlar: `grep -c "2 rota" teknik-mimari.md` → 1 (6866'daki bölünmüş olanı saymaz — ölçüt olarak KULLANILMAZ); `grep -c "bugün 3" teknik-mimari.md` → 0. §19 özeti (taban, G105-1 kapanış notundan sonra): `ba6fa332ed97928d6ac73a58e600a698`. Satır sayısı 8461 (sabit kalır: satır eklenmez, yeniden sarılmaz).
- **(3)** `apps/web/src/routes/router.tsx` `//` yorumları (kod değil): `:201` "(/admin/audit + /settings/privacy) girer" → rota `/settings/kayit/kvkk`; `:424-426` "İSTİSNA /settings/subscription + /settings/profile (guards.tsx exemption listesi — …)" → bugün muafiyet `guards.tsx:217-218`'de `ayar-rotalari.ts` `abonelikMuaf` bayrağından türetilir (`/settings/abonelik/plan`, `/settings/abonelik/destek` + `/:id` öneki, `/settings/hesabim`, `/settings/kayit/kvkk`) + `/subscription-expired`; `:437-439` "DOĞRUDAN çocukları: /portal/parent ve /settings/profile (Topbar'dan çıkış/profil — …)" → `/portal/parent`, `/settings/hesabim` ve `/help` (G96). `:466` "G55 — eski /settings/profile AYNI dalda yönlendirir" bilinçli tarihçe — DEĞİŞMEZ. Tabanlar: `grep -c "settings/profile" router.tsx` → 3 (:424, :437, :466); `grep -c "settings/subscription"` → 1; `grep -c "settings/privacy"` → 1; `grep -c "settings/hesabim"` → 3; `grep -c "/help"` → 5; `wc -l` → 739 (sabit: depoda `router.tsx:NNN` atıfları var — `e2e/muhasebe.spec.ts`, `admin-shell.tsx`, `parent-portal/api.ts`, `platform-admin/api.ts`; yeni metin AYNI sayıda satıra sığdırılır). Bekçiler: `tests/features/ayar-rotalari-bekci.test.ts` router kaynağında yalnız `path: '<eskiRota>'` literal'i arar (yorum serbest), `tests/appshell-lazy-guard.test.ts` lazy-import desenlerini arar — yorum değişikliği ikisini de etkilemez.
- Kapsam dışı (bu koşuya GİRMEZ; kullanıcı kararı): ürün kodunda `privacy.tsx` adını anan 9 yorum (`bekleyen-mazeretler.tsx:36,71`, `health-card.tsx:75`, `health/messages.ts:34`, `privacy/api.ts:300`, `erisim-kayitlari.tsx:20`, `privacy/messages.ts:362`, `ayar-dizini.ts:18`, `admin/index.tsx:58`) + 2 test yorumu (`hukuki-metin.test.tsx:209`, `settings-privacy.test.tsx:46`); `docs/audit` ve `.superpowers` altındaki geçmiş raporlar tarihçedir.

### 9.2 Görevler

**I1 (Sonnet-A) — `teknik-mimari.md`, üç satır, satır sayısı sabit:** (1) `:3324` satır başındaki "`privacy.tsx`" → "`kayit/kvkk.tsx`" (3323 değişmez; yol "`routes/settings/`" + "`kayit/kvkk.tsx`" olur; istenirse "G55" notu zaten satırda). (2) `:6089` "(veli-erişilebilir, 2 rota);" → "(veli-erişilebilir, 2 rota; bugün 3 — `/help`, G96);". (3) `:6866` satır başındaki "rota);" → "rota; bugün 3 — `/help`, G96);" (6865 değişmez). Başka satır değişmez; §11.2 ve §19 dokunulmaz.

**I2 (Sonnet-B) — `router.tsx`, üç yorum bloğu, satır sayısı sabit (739), CRLF korunur:** (1) `:201` "/settings/privacy" → "/settings/kayit/kvkk". (2) `:424-426` üç yorum satırı yeniden yazılır: muafiyetlerin `guards.tsx`'te `ayar-rotalari.ts` `abonelikMuaf` bayrağından türetildiği (plan, destek + `/:id`, hesabım, KVKK; `/subscription-expired`) ve gerekçe (owner durumu görebilsin / çıkış yapabilsin) — üç satıra sığar. (3) `:437-439`: "/portal/parent, /settings/hesabim ve /help (G96)"; parantez içi gerekçe korunur; üç satıra sığar. `:466` DEĞİŞMEZ. Yalnız Edit aracı; satır sonu CRLF bozulmaz (`git ls-files --eol` `w/crlf`; `git diff --check` temiz).

### 9.3 Kabul ölçütleri

1. (I1) `grep -c "privacy\.tsx" teknik-mimari.md` → 0 (taban 1); `grep -c "kayit/kvkk\.tsx" teknik-mimari.md` → 1 (taban 0); `grep -c "bugün 3" teknik-mimari.md` → 2 (taban 0; 6089 ve 6866); `wc -l` 8461; `git diff -U0 --numstat -- teknik-mimari.md` → 3/3; değişen satırlar yalnız 3324, 6089, 6866; §19 md5 `ba6fa332ed97928d6ac73a58e600a698` aynı; `tablo-tara` 0/0/0; `w/lf`; belgeyi anan 24 bekçi dosyası yeşil (`cd apps/web && npx vitest run $(grep -rlE "teknik-mimari|mimari\.md" tests --include=*.test.ts --include=*.test.tsx | tr '\n' ' ')`).
2. (I2) `grep -c "settings/profile" apps/web/src/routes/router.tsx` → 1 (taban 3; kalan :466); `grep -c "settings/subscription" …router.tsx` → 0 (taban 1); `grep -c "settings/privacy" …router.tsx` → 0 (taban 1); `grep -c "settings/hesabim" …router.tsx` ≥ 4 (taban 3); `grep -c "/help" …router.tsx` ≥ 6 (taban 5); `grep -c "abonelikMuaf" …router.tsx` ≥ 1 (taban 0 — yeni :424-426 yorumu bayrağı anar); `wc -l` 739; yalnız yorum: `git diff -U0 -- apps/web/src/routes/router.tsx | grep -E '^[-+]' | grep -vE '^(\+\+\+|---)' | grep -vE '^[-+]\s*//'` → boş; `git ls-files --eol apps/web/src/routes/router.tsx` → `w/crlf`; `cd apps/web && npx tsc --noEmit` 0; `npx eslint src/routes/router.tsx` 0; `npx vitest run tests/features/ayar-rotalari-bekci.test.ts tests/appshell-lazy-guard.test.ts tests/routes/guards.test.tsx tests/h1-parite-guard.test.ts` yeşil.
3. (Opus kapısı) `cd apps/web && npx tsc --noEmit` 0; tam `npx vitest run` yeşil (485 dosya / 8967 test); `db reset` / `test db` / e2e / build KOŞULMAZ (SQL ve davranış değişmedi; Fable kapısı build + lint koşar).
4. `git status --porcelain` yalnız iki dosya; `git diff --check` temiz.

### 9.4 Kapsam / yasaklar

- Sonnet-A: `teknik-mimari.md` (yalnız 3324, 6089, 6866). Sonnet-B: `apps/web/src/routes/router.tsx` (yalnız `//` yorum satırları :201, :424-426, :437-439).
- Yasak: yorum dışı her satır; `router.tsx:466`; `teknik-mimari.md` §11.2 ve §19 ve listelenen üç satır dışındaki satırlar; satır ekleme / silme (iki dosyada satır sayısı sabit); satır sonu biçimi değişikliği; iki dosya dışında dosya; Sonnet tarafından e2e / db / docker / build / tam vitest. Push yok.

### Koşu G105-2 sonuç kaydı (2026-10-06)

- Koşu `wf_7099cec5-158` (dosya yoluyla): **kabul, tur 0**; devir yok; Fable bulgusu yok; 4 ajan, ≈ 0,61 M token, 161 araç çağrısı, ≈ 31 dk. Commit `4089f9fa`.
- Opus kapısı: `tsc` 0, eslint 0, hedefli bekçiler 5 / 128 (Opus `router-admin-login-guard.test.ts`'i ekledi) ve 24 / 635, tam vitest **485 / 8967**; HEAD ile satır satır karşılaştırma (router 201, 424-426, 437-438; belge 3324, 6089, 6866); 739 CRLF / 8461 LF bayt düzeyinde; §19 md5 aynı; `tablo-tara` 0/0/0. Fable kapısı: `tsc` 0, `lint` 0, `build` 0, 245,66 KB / 260 KB, vitest 485 / 8967.
- Bölme ayrıntıları: `:437-439`'da yalnız 437-438 değişti; gerekçeye "hesabım:" öneki (`/help` muafiyette değil). Düşük bulgu (açık, kabulü değiştirmedi): `router.tsx:426` gerekçe cümlesinin kapsamı — rapor 105 §9. Ölçüm tuzağı: `grep -c $'\r$'` bu ortamda yanlış sayar; CR kanıtı `tr -cd '\r' < dosya | wc -c`.

## 10. Koşu G105-3 — kalan düşük kalemler, Dalga 1: ürün kodu + ortak paket (65 dosya, yalnız yorum)

**Onay (2026-10-06):** kullanıcı mesajı "Kalan düşük kalemlerin tamamını çözelim"; kapsam sorusu — "Kalan düşük kalemlerin kapsamı ne olsun?" — yanıt birebir: **"Hepsi: küçük + büyük küme (Önerilen)"** (seçeneğin açıklaması: iki dalga — (1) ürün kodu + ortak paket (~65 dosya), (2) testler + e2e + mimari belge (~26 dosya); yalnız yorum / test etiketi; eski adres → güncel adres, eski dosya yolu → yeni yol (satır numaraları yeniden ölçülmezse düşürülür), tarihçe notları korunur; push yok).

### Ortak tanımlar (Dalga 1 ve 2)

- **Tarama A (eski ayar rotası):** `grep -rnE "/settings/(organization|locations|members|academic-year|prereg|evrak|bulletins|attendance-alerts|subscription|support|profile|privacy)\b" <dizinler> --include=*.ts --include=*.tsx | grep -v ayar-rotalari | grep -vE "eski|yönlendir|G55|önceden|bugün|REVİZYON"` (Dalga 2'de ayrıca `tests/routes/guards.test.tsx` ve `e2e/ayarlar-yonlendirme.spec.ts` hariç — ikisi eski yolların yönlendirme / muafiyet testidir, bilinçli). **Tarama B (eski ayar dosya adı):** `grep -rnE "settings/(organization|locations|members|academic-year|prereg|evrak|privacy|bulletins|attendance-alerts|subscription|support|profile)\.tsx|(^|[^a-z/-])(privacy|profile|support|subscription)\.tsx" <dizinler> --include=*.ts --include=*.tsx | grep -v "settings/kayit/evrak\.tsx" | grep -v ayar-rotalari | grep -vE "eski|yönlendir|G55|önceden|bugün|REVİZYON"`. İşaret sözcükleri: `eski`, `yönlendir`, `G55`, `önceden`, `bugün`, `REVİZYON` — bunlardan birini taşıyan satır tarihçe sayılır ve ölçülmez.
- **Eski → yeni rota** (`apps/web/src/features/settings/ayar-rotalari.ts:33-45`): `/settings/organization` → `/settings/okul/bilgiler` · `/settings/locations` → `/settings/okul/kampusler` · `/settings/members` → `/settings/okul/hesaplar` · `/settings/academic-year` → `/settings/okul/egitim-yili` · `/settings/prereg` → `/settings/kayit/on-kayit` · `/settings/evrak` → `/settings/kayit/evrak` · `/settings/privacy` → `/settings/kayit/kvkk` · `/settings/bulletins` → `/settings/isleyis/gunluk-akis` · `/settings/attendance-alerts` → `/settings/isleyis/devamsizlik` · `/settings/subscription` → `/settings/abonelik/plan` · `/settings/support`(+`/:id`) → `/settings/abonelik/destek`(+`/:id`) · `/settings/profile` → `/settings/hesabim`.
- **Eski → yeni dosya** (G55 planı `docs/superpowers/plans/2026-09-08-g55-ayarlar-yeniden-tasarim.md:151-162`; hepsi `apps/web/src/routes/settings/` altında): `organization.tsx` → `okul/bilgiler.tsx` · `locations.tsx` → `okul/kampusler.tsx` · `members.tsx` → `okul/hesaplar.tsx` · `academic-year.tsx` → `okul/egitim-yili.tsx` · `prereg.tsx` → `kayit/on-kayit.tsx` · `evrak.tsx` → `kayit/evrak.tsx` · `privacy.tsx` → `kayit/kvkk.tsx` · `bulletins.tsx` → `isleyis/gunluk-akis.tsx` · `attendance-alerts.tsx` → `isleyis/devamsizlik.tsx` · `subscription.tsx` → `abonelik/plan.tsx` · `support.tsx` → `abonelik/destek.tsx` · `support-detail.tsx` → `abonelik/destek-detay.tsx` · `profile.tsx` → `hesabim/profil.tsx`. (`routes/lottery/prereg.tsx` ve `hooks/use-locations.tsx` BAŞKA, canlı dosyalardır — dokunulmaz.)
- **Satır kuralı:** her anma iki sınıftan birine konur. **(a) güncel davranış / konum** → eski rota yeni rotaya, eski dosya yolu yeni yola çevrilir; `dosya.tsx:NN` biçimindeki satır numarası, yeni dosyada aynı kod bulunup satır YENİDEN ÖLÇÜLMEDİKÇE düşürülür ve yerine simge adı yazılır (G104-1 §11.2 emsali). **(b) tarihçe** (tarihli görev notu, "eskiden", karar kaydı) → metin korunur; satır işaret sözcüğü taşımıyorsa "(bugün `…`)" ya da "(eski `…`)" eki alır. Sonuçta kalan HER eski anma işaret sözcüğü taşır → Tarama A ve B 0 döner. Sonnet raporu her değişen satır için sınıfı (a / b) ve yapılan değişikliği listeler.
- **Biçim:** yalnız Edit aracı; satır sonu biçimi dosya dosya korunur (ek listede `lf` / `crlf`); `git diff --check` temiz; yorum dışı satır değişmez. "Yalnız yorum" kanıtı: her değişen `.ts` / `.tsx` dosya için `node -e` ile `require('apps/web/node_modules/typescript').transpileModule(kaynak, { compilerOptions: { removeComments: true, jsx: 'preserve', target: 'ESNext', module: 'ESNext' } }).outputText` HEAD sürümü (`git show HEAD:<dosya>`) ile çalışma kopyası için AYNI olmalıdır (CRLF normalize edilerek). JSX blok yorumunun (`{/* … */}`) gövde satırları (ör. `child-form.tsx:310`, `admin/index.tsx:354`) yorumdur; `//` ile başlamadığı için ham süzgeçte görünür, transpile karşılaştırması onları da kapsar.
- **Bekçiler:** hiçbir vitest bekçisi bu yorum metinlerini sabitlemez (`ayar-rotalari-bekci.test.ts` (d) taraması yalnız `to:` / `href:` literal'lerine bakar ve yorumu serbest bırakır; `design-guard`, `h1-parite-guard` kod desenlerine bakar). Sonnet: `cd apps/web && npx tsc --noEmit` 0, `npx eslint <değişen dosyalar>` 0, değişen dosyalara ait hedefli testler. Opus: tam `npx vitest run` (485 / 8967). e2e, `db reset`, `test db`, build KOŞULMAZ (Fable kapısı build + lint koşar).

### 10.1 Ölçümler (Fable, 2026-10-06, HEAD `a03518b7`)

- Dalga 1 kümesi: **65 dosya / 102 satır** (85'i işaretsiz); 39 dosya CRLF, 26 LF (ek listede). Tabanlar (dizinler `apps/web/src packages/shared`): **Tarama A → 61**, **Tarama B → 42**. Ek listedeki `*` işareti satırın bugün işaret sözcüğü taşıdığını gösterir (sınıf b adayı; gözden geçirilir, çoğunlukla değişmez).
- Küçük küme kalemleri (bu dalgada, `router.tsx`): **(1)** `:199` "103 kayıtlık etiket sözlüğü" bayat — bugün `features/audit/etiketler.ts` `AUDIT_ISLEM_ETIKETLERI` 145 (`:33-235`) + `AUDIT_KAYIT_TURU_ETIKETLERI` 49 (`:241-305`); yorum sayıyı "2026-10-06'da 145 + 49" diye tarihli anar ya da sayısız yazar ("yüzlerce kayıtlık"). Tabanlar: `grep -c "103 kayıtlık"` → 1; `grep -c "AUDIT_ISLEM_ETIKETLERI"` → 0. **(2)** `:424-426` gerekçe cümlesi (G105-2 düşük bulgusu): "owner durumu görebilsin, Topbar'dan çıkış yapabilsin" muafiyetlerin tamamına bağlıymış gibi okunuyor; `guards.tsx:212-216` gerekçeleri ayırır (KVKK: `set_consent` ÜÇ KAPI'sız; destek: `open/reply` ÜÇ KAPI'sız; plan / hesabım: durum görme ve çıkış). Üç satıra sığacak biçimde ayrıştırılır. Taban: `grep -c "ÜÇ KAPI" router.tsx` → 0. **(3)** `router.tsx` diğer anmalar: `:260`, `:298`, `:557` (işaretsiz), `:466` (G55 tarihçesi, değişmez).
- Satır sayısı sabit kalan iki dosya (belgelerde satır numarasıyla anılır): `router.tsx` 739, `guards.tsx` 397 (ikisi CRLF). Diğer dosyalarda satır eklemek serbesttir ama tercih edilmez; eklenen her satır raporda anılır.
- Tek yazar: `router.tsx` ile `guards.tsx` aynı Sonnet'e; bölme dizine göre (ör. `features/` bir Sonnet, `routes/` + `components/` + `hooks/` + `lib/` + `packages/shared` öbürü) — Opus dengeler (≈ 32 / 33 dosya).

### 10.2 Ek — Dalga 1 dosyaları (satır sonu; anılan satırlar, `*` = işaretli)

- `apps/web/src/components/layout/notification-bell.tsx` (lf): 38, 77
- `apps/web/src/features/attendance/components/bekleyen-mazeretler.tsx` (crlf): 36, 71
- `apps/web/src/features/auth/hooks/use-profile.ts` (crlf): 11
- `apps/web/src/features/auth/messages.ts` (crlf): 334
- `apps/web/src/features/children/components/child-form.tsx` (crlf): 310
- `apps/web/src/features/children/components/health-card.tsx` (lf): 75
- `apps/web/src/features/children/messages.ts` (crlf): 93, 262, 736
- `apps/web/src/features/documents/api.ts` (crlf): 276
- `apps/web/src/features/documents/components/evrak-matrisi.tsx` (crlf): 551
- `apps/web/src/features/drivers/components/sofor-listesi.tsx` (lf): 25
- `apps/web/src/features/drivers/messages.ts` (lf): 47, 72
- `apps/web/src/features/fees/messages.ts` (crlf): 51
- `apps/web/src/features/health/messages.ts` (crlf): 33, 34
- `apps/web/src/features/locations/components/kampus-form-dialog.tsx` (crlf): 25
- `apps/web/src/features/locations/components/kampus-personel-atama.tsx` (crlf): 36, 39
- `apps/web/src/features/lottery/api.ts` (crlf): 2256
- `apps/web/src/features/lottery/components/aday-karti.tsx` (lf): 63
- `apps/web/src/features/lottery/messages.ts` (crlf): 1033
- `apps/web/src/features/mfa/components/guvenlik-bolumu.tsx` (lf): 20, 23
- `apps/web/src/features/mfa/messages.ts` (crlf): 268
- `apps/web/src/features/parent-portal/messages.ts` (crlf): 290
- `apps/web/src/features/privacy/api.ts` (crlf): 10, 300, 607, 610
- `apps/web/src/features/privacy/components/erisim-kayitlari.tsx` (crlf): 19, 20
- `apps/web/src/features/privacy/components/hukuki-metin-duzenleyici.tsx` (crlf): 22
- `apps/web/src/features/privacy/components/hukuki-metin-modal.tsx` (crlf): 56
- `apps/web/src/features/privacy/components/sistemdeki-verilerim.tsx` (crlf): 13, 14, 19, 48
- `apps/web/src/features/privacy/messages.ts` (crlf): 8, 362, 421
- `apps/web/src/features/privacy/reveal-api.ts` (lf): 5, 6
- `apps/web/src/features/privacy/reveal-messages.ts` (lf): 5
- `apps/web/src/features/settings/api.ts` (crlf): 4, 5, 69
- `apps/web/src/features/settings/ayar-dizini.ts` (lf): 18
- `apps/web/src/features/settings/components/evrak-katalog-dialog.tsx` (lf): 35
- `apps/web/src/features/settings/components/evrak-katalog-listesi.tsx` (crlf): 42, 100
- `apps/web/src/features/staff-members/api.ts` (crlf): 24
- `apps/web/src/features/staff/api.ts` (crlf): 6
- `apps/web/src/features/staff/messages.ts` (crlf): 3, 144
- `apps/web/src/features/subscription/api.ts` (crlf): 7, 39
- `apps/web/src/features/subscription/messages.ts` (crlf): 4, 50
- `apps/web/src/features/support-session/components/platform-destek-karti.tsx` (lf): 24
- `apps/web/src/features/support/messages.ts` (lf): 2
- `apps/web/src/features/support/zaman.ts` (lf): 2
- `apps/web/src/routes/admin/index.tsx` (lf): 53, 58, 354
- `apps/web/src/routes/children/detail.tsx` (crlf): 221, 371
- `apps/web/src/routes/classes/detail.tsx` (crlf): 43
- `apps/web/src/routes/dashboard.tsx` (crlf): 423
- `apps/web/src/routes/dev/showcase/group2-section.tsx` (crlf): 263
- `apps/web/src/routes/guards.tsx` (crlf): 181*, 321*
- `apps/web/src/routes/mfa-zorunlu.tsx` (lf): 14
- `apps/web/src/routes/router.tsx` (crlf): 260, 298, 466*, 557
- `apps/web/src/routes/settings/abonelik/destek-detay.tsx` (lf): 35*, 37
- `apps/web/src/routes/settings/abonelik/destek.tsx` (lf): 30*, 32
- `apps/web/src/routes/settings/abonelik/plan.tsx` (crlf): 36*
- `apps/web/src/routes/settings/hesabim/profil.tsx` (lf): 34*
- `apps/web/src/routes/settings/isleyis/devamsizlik.tsx` (lf): 18*
- `apps/web/src/routes/settings/isleyis/gunluk-akis.tsx` (lf): 19*
- `apps/web/src/routes/settings/kayit/evrak.tsx` (lf): 14*, 16
- `apps/web/src/routes/settings/kayit/kvkk.tsx` (crlf): 72, 112*, 113*
- `apps/web/src/routes/settings/kayit/on-kayit.tsx` (lf): 42*, 44
- `apps/web/src/routes/settings/okul/bilgiler.tsx` (lf): 48*
- `apps/web/src/routes/settings/okul/egitim-yili.tsx` (lf): 16*
- `apps/web/src/routes/settings/okul/hesaplar.tsx` (lf): 68*
- `apps/web/src/routes/settings/okul/kampusler.tsx` (lf): 20*
- `packages/shared/src/audit-actions.ts` (crlf): 62
- `packages/shared/src/permissions.ts` (crlf): 11
- `packages/shared/src/staff-members.ts` (crlf): 17

### 10.3 Kabul ölçütleri

1. Tarama A (`apps/web/src packages/shared`) → **0** (taban 61); Tarama B → **0** (taban 42).
2. Yalnız yorum: değişen her dosya için transpile karşılaştırması (ortak tanımlar) AYNI; `git diff --check` temiz; değişen dosyalar ek listenin alt kümesi (`git status --porcelain`).
3. Satır sonu: ek listedeki her değişen dosya için `git ls-files --eol` listedeki biçimle aynı (CRLF dosyada `tr -cd '\r' < dosya | wc -c` = satır sayısı; LF dosyada 0).
4. `router.tsx`: `grep -c "103 kayıtlık"` → 0 (taban 1); `grep -c "AUDIT_ISLEM_ETIKETLERI"` ≥ 1 (taban 0); `grep -c "ÜÇ KAPI"` ≥ 1 (taban 0); `wc -l` 739; `:466` değişmedi. `guards.tsx`: `wc -l` 397.
5. `cd apps/web && npx tsc --noEmit` 0; `npx eslint <değişen dosyalar>` 0; Opus: tam `npx vitest run` yeşil (485 / 8967).
6. Rapor: değişen her satır için sınıf (a / b) ve değişiklik; düşürülen satır numarası atıfları listelenir; yeniden ölçülüp korunan atıflar kanıtıyla.

### 10.4 Kapsam / yasaklar

- Kapsam: yalnız 10.2'deki 65 dosya. Yasak: yorum dışı her satır (kod, dize, i18n metni, test); `ayar-rotalari.ts`; `router.tsx:466`; `router.tsx` / `guards.tsx` satır sayısı; satır sonu biçimi; yeni dosya / bağımlılık; e2e / db / docker / build / tam vitest Sonnet tarafından; commit; push.

## 11. Koşu G105-4 — kalan düşük kalemler, Dalga 2: testler + e2e + mimari belge (25 dosya)

**Onay:** §10 ile aynı ("Hepsi: küçük + büyük küme (Önerilen)"); Dalga 2 Dalga 1'in kapanışından sonra koşar.

### 11.1 Ölçümler (Fable, 2026-10-06, HEAD `a03518b7`)

- Dalga 2 kümesi: **24 test / e2e dosyası, 36 satır** (28'i işaretsiz; e2e'deki 3 satırın hepsi işaretli — gözden geçirilir); 16 CRLF, 8 LF (ek listede). Tabanlar (dizinler `apps/web/tests apps/web/e2e`, `guards.test.tsx` ve `ayarlar-yonlendirme.spec.ts` hariç): **Tarama A → 22**, **Tarama B → 8**. `muhasebe.spec.ts:166` "(eski /settings/organization)" bilinçli — kapsam dışı.
- Yorum dışı tek istisna: `tests/routes/settings-evrak.test.tsx` `describe('/settings/evrak …` etiketleri (6 adet; `grep -c "describe('/settings/evrak"` → 6) → `describe('/settings/kayit/evrak …` (test adı değişir, iddia değişmez; dosya LF).
- Küçük küme kalemleri (`teknik-mimari.md`, LF, satır sayısı sabit; §19 md5 tabanı `4f06e16660d738129b7fdf30b037f511`): **(1)** §9.7 `:6089-6093` ve §11.1 `:6866-6871` rota sayıları 2026-08-31 ölçümü (47 personel rotası = 9 doğrudan + 38 `RequireNotAccounting` altında). Bugün (ölçüm 2026-10-06, `router.tsx:472-621`, `RequireStaff` alt ağacı): `path:` 54 + `index: true` 1 = **55**; doğrudan 9 (`:474-478, :483, :488, :493, :497`: index, `/children`, `/fees`, `/fees/plans`, `/fees/receipts`, `/finance/analytics`, `/reminders/manual`, `/reminders/rules`, `/settings`); `RequireNotAccounting` altında (`:498-619`) **46**. Tarihli ölçüm korunur; "**47**" ve "**38'i**" anmalarının yanına "(bugün 55 / 46 — ölçüm 2026-10-06)" eki gelir; "9" değişmedi. Tabanlar: `grep -c "bugün 55"` → 0 (hedef 2); `grep -c "47 personel rotası"` → 1 ve `grep -c "kalan \*\*47 rota\*\*"` → 1 (korunur). **(2)** `:3323-3324` kod aralığı satıra bölünmüş (Markdown'da "routes/settings/ kayit/kvkk.tsx" boşluklu görünür): 3323 "… kartı" ile biter, 3324 "(`routes/settings/kayit/kvkk.tsx`, `org.privacy` …" ile başlar — iki satır, satır sayısı sabit. Taban: `grep -c 'kartı (`routes/settings/kayit/kvkk.tsx`'` → 0 (hedef 1). §11.2 (`:6899-7359`) ve §19 (`:8166-8390`) dokunulmaz; `tablo-tara` 0/0/0.
- Belgeyi anan 24 vitest bekçisi yeşil kalır (`cd apps/web && npx vitest run $(grep -rlE "teknik-mimari|mimari\.md" tests --include=*.test.ts --include=*.test.tsx | tr '\n' ' ')` → 24 / 635).

### 11.2 Ek — Dalga 2 dosyaları (satır sonu; anılan satırlar, `*` = işaretli)

- `apps/web/e2e/davet-giris.spec.ts` (lf): 20*, 66*
- `apps/web/e2e/iletisim.spec.ts` (lf): 63*
- `apps/web/tests/features/hukuki-metin.test.tsx` (crlf): 209
- `apps/web/tests/features/kart-basligi-paritesi.test.ts` (lf): 110
- `apps/web/tests/features/settings-api.test.ts` (crlf): 2
- `apps/web/tests/routes/children-detail.test.tsx` (crlf): 987
- `apps/web/tests/routes/documents.test.tsx` (crlf): 491
- `apps/web/tests/routes/fees-plans.test.tsx` (crlf): 3
- `apps/web/tests/routes/lottery-applications.test.tsx` (crlf): 869*
- `apps/web/tests/routes/settings-attendance-alerts.test.tsx` (crlf): 2
- `apps/web/tests/routes/settings-bulletins.test.tsx` (lf): 2
- `apps/web/tests/routes/settings-evrak.test.tsx` (lf): 2, 176, 312, 362, 419, 461*, 536
- `apps/web/tests/routes/settings-locations.test.tsx` (crlf): 2
- `apps/web/tests/routes/settings-members.test.tsx` (lf): 2
- `apps/web/tests/routes/settings-organization.test.tsx` (crlf): 2
- `apps/web/tests/routes/settings-prereg.test.tsx` (crlf): 2
- `apps/web/tests/routes/settings-privacy.test.tsx` (crlf): 2, 46
- `apps/web/tests/routes/settings-profile.test.tsx` (crlf): 2, 24, 243, 262
- `apps/web/tests/routes/settings-support-detail.test.tsx` (lf): 1
- `apps/web/tests/routes/settings-support.test.tsx` (lf): 1
- `apps/web/tests/routes/subscription-expired.test.tsx` (crlf): 209*
- `apps/web/tests/ui/kabuk-bildirim.test.tsx` (crlf): 190*, 249
- `apps/web/tests/ui/layout.test.tsx` (crlf): 1087*
- `apps/web/tests/ui/sidebar.test.tsx` (crlf): 228
- `teknik-mimari.md` (lf): 3323-3324, 6089-6093, 6866-6871 (küçük küme kalemleri)

### 11.3 Kabul ölçütleri

1. Tarama A (`apps/web/tests apps/web/e2e`; `guards.test.tsx` ve `ayarlar-yonlendirme.spec.ts` hariç) → **0** (taban 22); Tarama B → **0** (taban 8).
2. Yalnız yorum (transpile karşılaştırması) — tek istisna `settings-evrak.test.tsx`'in 6 `describe` etiketi: `grep -c "describe('/settings/evrak"` → 0 (taban 6), `grep -c "describe('/settings/kayit/evrak"` → 6 (taban 0); o dosyada `it(` / `expect(` satırları değişmez.
3. Satır sonu dosya dosya korunur; `git diff --check` temiz; değişen dosyalar ek listenin alt kümesi.
4. `teknik-mimari.md`: `grep -c "bugün 55"` → 2 (taban 0); `grep -c 'kartı (`routes/settings/kayit/kvkk.tsx`'` → 1 (taban 0); `grep -c "47 personel rotası"` → 1 ve `grep -c "kalan \*\*47 rota\*\*"` → 1; `wc -l` HEAD ile aynı (8461); §19 md5 `4f06e16660d738129b7fdf30b037f511` aynı; §11.2 aralığı diff'te yok; `tablo-tara` 0/0/0; `w/lf`.
5. `cd apps/web && npx tsc --noEmit` 0; `npx eslint <değişen dosyalar>` 0; değişen test dosyaları hedefli `vitest run` yeşil; belge bekçileri 24 / 635; Opus: tam `npx vitest run` yeşil (485 / 8967).
6. Rapor: değişen her satır için sınıf (a / b) ve değişiklik.

### 11.4 Kapsam / yasaklar

- Kapsam: 11.2'deki 24 dosya + `teknik-mimari.md`. Yasak: yorum dışı satır (6 `describe` etiketi hariç); `guards.test.tsx`, `ayarlar-yonlendirme.spec.ts`, `muhasebe.spec.ts`; `teknik-mimari.md` §11.2 / §19 ve listelenen aralıklar dışı; satır sonu biçimi; yeni dosya; e2e / db / docker / build / tam vitest Sonnet tarafından; commit; push.

## 12. Koşu G105-5 — kalan düşük kalemler, Dalga 3: kalıntı (24 ürün kodu + 3 test dosyası, yalnız yorum)

**Onay (2026-10-06):** soru — "Kalıntı (24 ürün kodu + 6 test/e2e dosyası, yalnız yorum) için ne yapalım?" — yanıt birebir: **"Evet, Dalga 3 aç (Önerilen)"** (seçeneğin açıklaması: Dalga 2 bitip commit'lendikten sonra tek koşu; aynı kurallar — yorum, satır sonu, satır sayısı sabit, tarihçe korunur; push yok). Dalga 1 `ef98ee7b`, Dalga 2 `78ffe28d`. Test / e2e kümesi 6 → 3 dosya: `settings-privacy.test.tsx:46` ve `settings-profile.test.tsx:24, :243, :262` Dalga 2'nin kartında, `child-form.test.tsx:21` ve `e2e/helpers/kurulum.ts:584` Dalga 2'nin düzeltme turunda (devir) kapandı; Dalga 2 bölme notu 5 yeni bir bayat iddia buldu (`settings-profile.test.tsx:24-25`, aşağıda).

### 12.1 Neden kalıntı var (Fable)

Dalga 1-2'nin Tarama B'si öneksiz eski dosya adlarından yalnız dördünü (`privacy|profile|support|subscription`) tarıyordu; `organization.tsx`, `locations.tsx`, `members.tsx`, `bulletins.tsx`, `attendance-alerts.tsx`, `prereg.tsx`, `evrak.tsx` öneksiz anmaları ve iki satıra bölünmüş adresler yakalanmadı (Dalga 1 denetimi 23 düşük bulguyla gösterdi). Ayrıca Dalga 1 denetimi altı bayat iddia buldu (tüketici sayısı, "HEMEN ARDINA", bayat satır numarası).

### 12.2 Ölçümler (Fable, 2026-10-06)

- **Tarama C (öneksiz eski ayar dosya adı):** `grep -rnE "(^|[^A-Za-z0-9/_.-])(organization|locations|members|academic-year|prereg|evrak|privacy|bulletins|attendance-alerts|subscription|support-detail|support|profile)\.tsx([^A-Za-z0-9]|$)" <dizinler> --include=*.ts --include=*.tsx | grep -vE "eski|yönlendir|G55|önceden|bugün|REVİZYON"`. Tabanlar: `apps/web/src packages/shared` → **20** (hepsi yorum); `apps/web/tests apps/web/e2e` (`guards.test.tsx`, `ayarlar-yonlendirme.spec.ts` hariç) → Dalga 2 sonrası **2** (Dalga 2 öncesi 8). Dikkat: `routes/lottery/prereg.tsx` canlı bir dosyadır — "prereg.tsx" anması bağlamına göre ya `kayit/on-kayit.tsx`'tir (ayar sayfası; `keepDirtyValues` kalıbı orada) ya da canlı kura dosyasıdır; `kayit/evrak.tsx` de canlıdır (öneksiz "evrak.tsx" eski ayar dosyasını kastediyorsa yeni yol `kayit/evrak.tsx`).
- **Tarama D (iki satıra bölünmüş):** satır `/settings/` ya da `routes/settings/` ile bitip sonraki satır eski segmentle başlıyor — üç yer: `routes/settings/isleyis/devamsizlik.tsx:20-21` ("İskelet `routes/settings/`" ⏎ "bulletins.tsx` BİREBİR"), `routes/subscription-expired.tsx:119-120` ("ama /settings/" ⏎ "subscription ekranı owner-only"), `tests/ui/sidebar.test.tsx:231-232` ("/settings/" ⏎ "members'ın etiketi"). Satır bazlı Tarama A/B bunları görmez; ölçüt dosya bazlı grep'le yazıldı.
- **Bayat iddialar (Dalga 1 denetimi; Fable koda karşı doğruladı):** (1) `features/privacy/messages.ts:8-9` "/settings/kayit/kvkk … TEK" ⏎ "tüketicisi — bu rota LAZY olduğundan bu dosya EAGER giriş paketine GİRMEZ" (ifade satıra bölünmüş: `:8` "TEK" ile biter, `:9` "// tüketicisi" ile başlar — satır bazlı `grep "TEK tüketicisi"` 0 döner, ölçüt `^// tüketicisi — bu rota LAZY` ile yazıldı): tüketici iddiası YANLIŞ — `grep -rl PRIVACY_METIN apps/web/src | grep -v features/privacy/` → 8 dosya (`children/child-form.tsx`, `children/health-card.tsx`, `data-export/paketler.ts`, `lottery/sihirbaz-adimlari.tsx`, `parent-portal/riza-ozeti.tsx`, `parent-portal/messages.ts`, `routes/settings/hesabim/profil.tsx`, `routes/settings/kayit/kvkk.tsx`); giriş paketi iddiası DOĞRU — 2026-10-06 build'inde `PRIVACY_METIN` dizgeleri yalnız `dist/assets/messages-*.js` chunk'ında, `index-*.js` giriş paketinde değil (Fable ölçtü; cümle "ölçüm 2026-10-06" notuyla korunur). (2) `features/privacy/reveal-api.ts:5-7` "o dosyalar yalnız lazy `/settings/kayit/kvkk` rotası içindir" ve (3) `reveal-messages.ts:5` "o sözlük yalnız lazy … rotasına bağlıdır": YANLIŞ (aynı 8 tüketici); "EAGER chunk'lara sürüklenmemesi" amacı doğru, cümle tüketicileri doğru anlatacak biçimde yazılır (bundle iddiası yalnız ölçülen hâliyle). (4) `features/settings/api.ts:8-9` "updateProfile Görev 9'un ekranı tarafından tüketilecek" (gelecek zaman): bugün `routes/settings/hesabim/profil.tsx` tüketir (içe aktarım `:19`, `mutationFn` `:100`) — tarihçe olarak kalırsa "(bugün hesabim/profil.tsx tüketir)" eki. (5) `routes/router.tsx:615` "/settings/kayit/on-kayit'in HEMEN ARDINA": on-kayit `:590`'da, /ozet rotaları `:616-617`'de; arada evrak, kvkk, günlük akış, devamsızlık, plan, destek, grup kökleri ve eski yönlendirmeler var — "HEMEN" kaldırılır ya da gerçek konum yazılır; `router.tsx` 739 satır / CRLF sabit (`:535` "/lottery/results'ın HEMEN ARDINA" DOĞRU — `/lottery/prereg` `:536`'da; dokunulmaz). (6) `routes/mfa-zorunlu.tsx:16` "(§ guards.tsx satır 542-550 yorumu)" ve `:30-31` "guards." ⏎ "tsx satır 542-550" (ikinci, satıra bölünmüş anma): `guards.tsx` 397 satır; `:16`'da kastedilen `RequireOrg`'un (`guards.tsx:103`) üyeliksiz platform admin dalını anlatan "G38 Task 8 fix round 1 (I1b)" yorumu (`guards.tsx:84`), `:30-31`'de kastedilen `RequirePlatformAdmin`'in hiçbir kabuk altında olmadığını anlatan yorum — numaralar düşer, simge / çıpa adıyla anılır; satır sayısı 90 sabit. (7) `routes/subscription-expired.tsx:119-120`: bugünkü rota `/settings/abonelik/plan`; `plan.tsx` `can('org.subscription')` ile hâlâ owner-only — ":120 subscription ekranı" → "abonelik/plan ekranı" (:119 aynen).
- Satır sayıları (sabit kalır; HEAD ile aynı): ek listede. Satır sonu dosya dosya ek listede. `hooks/use-locations.tsx` canlı dosyadır; yalnız `:34` yorumundaki "organization.tsx" anması değişir.
- Bekçiler: Dalga 1-2 ile aynı (yorumları sabitleyen bekçi yok; `ayar-rotalari-bekci` (d) yalnız `to:`/`href:`). Sonnet: `tsc --noEmit` 0, `eslint <değişen>` 0, değişen test dosyaları hedefli vitest. Opus: tam vitest 485 / 8967. e2e / db / build koşulmaz.

### 12.3 Ek — Dalga 3 dosyaları (satır sonu; anılan satırlar)

**Ürün kodu (24):**
- `apps/web/src/features/attendance-alerts/components/kural-listesi.tsx` (lf): 30, 80 — "bulletins.tsx'in" → "isleyis/gunluk-akis.tsx'in"
- `apps/web/src/features/attendance-alerts/components/sablon-duzenleyici.tsx` (lf): 25 — "(attendance-alerts.tsx)" → "(routes/settings/isleyis/devamsizlik.tsx)"
- `apps/web/src/features/bulletins/components/bulten-formu.tsx` (lf): 111 — "organization.tsx:82-87 emsali" → "okul/bilgiler.tsx'teki `resetOptions: { keepDirtyValues: true }` emsali" (numara düşer ya da yeniden ölçülür)
- `apps/web/src/features/children/components/photo-section.tsx` (crlf): 14 — "organization.tsx'teki logoMutation" → "okul/bilgiler.tsx'teki logoMutation"
- `apps/web/src/features/children/messages.ts` (crlf): 689 — "members.tsx'teki" → "okul/hesaplar.tsx'teki"
- `apps/web/src/features/locations/components/kampus-personel-atama.tsx` (crlf): 64 — "organization.tsx'teki" → "okul/bilgiler.tsx'teki"
- `apps/web/src/features/mfa/messages.ts` (crlf): 270 — "(members.tsx" → "(okul/hesaplar.tsx"
- `apps/web/src/features/privacy/messages.ts` (crlf): 7-9 — bayat iddia (1)
- `apps/web/src/features/privacy/reveal-api.ts` (lf): 5-7 — bayat iddia (2)
- `apps/web/src/features/privacy/reveal-messages.ts` (lf): 5 — bayat iddia (3)
- `apps/web/src/features/settings/api.ts` (crlf): 8-9 — bayat iddia (4)
- `apps/web/src/features/settings/components/evrak-katalog-listesi.tsx` (crlf): 209 — "prereg.tsx/kural-listesi.tsx" → "kayit/on-kayit.tsx/kural-listesi.tsx" (`keepDirtyValues` kalıbı on-kayit.tsx'te; canlı `routes/lottery/prereg.tsx`'te yok)
- `apps/web/src/hooks/use-locations.tsx` (crlf): 34 — "organization.tsx" → "okul/bilgiler.tsx" (yalnız yorum)
- `apps/web/src/routes/mfa-zorunlu.tsx` (lf, 90 satır): 16, 30-31 — bayat iddia (6)
- `apps/web/src/routes/router.tsx` (crlf): 615 — bayat iddia (5); 739 satır sabit
- `apps/web/src/routes/settings/hesabim/profil.tsx` (lf): 93 — "organization.tsx'teki" → "okul/bilgiler.tsx'teki" (:21, :36-37, :82, :226-230 başka yorumlarca anılır — satır sabit)
- `apps/web/src/routes/settings/isleyis/devamsizlik.tsx` (lf): 21 — "bulletins.tsx`" → "isleyis/gunluk-akis.tsx`" (:20 aynen; bölünmüş kod aralığı iki satırda kalır)
- `apps/web/src/routes/settings/isleyis/gunluk-akis.tsx` (lf): 21 — "`organization.tsx`" → "`okul/bilgiler.tsx`"
- `apps/web/src/routes/settings/kayit/kvkk.tsx` (crlf): 294, 304 — "attendance-alerts.tsx'teki" → "isleyis/devamsizlik.tsx'teki"
- `apps/web/src/routes/settings/kayit/on-kayit.tsx` (lf): 75 — "organization.tsx kalıbı" → "okul/bilgiler.tsx kalıbı" (:180 `baglanti` başka yorumlarca anılır — satır sabit)
- `apps/web/src/routes/settings/okul/hesaplar.tsx` (lf): 49, 74 — "organization.tsx'teki" → "okul/bilgiler.tsx'teki" (:271, :312, :322, :367, :377 başka yorumlarca anılır — satır sabit)
- `apps/web/src/routes/settings/okul/kampusler.tsx` (lf): 23 — "members.tsx kalıbı" → "okul/hesaplar.tsx kalıbı" (:34-35, :41, :265 anılır — satır sabit)
- `apps/web/src/routes/subscription-expired.tsx` (crlf): 120 — bayat iddia (7)
- `apps/web/src/routes/transport/index.tsx` (crlf): 292 — "locations.tsx:222 İLE AYNI mount kalıbı" → "settings/okul/kampusler.tsx'teki form dialogu `key` mount kalıbı İLE AYNI" (numara düşer ya da yeniden ölçülür: `kampusler.tsx:265`)

**Test (3):**
- `apps/web/tests/features/kart-basligi-paritesi.test.ts` (lf, 170 satır): 113, 115 — G45 Faz 2 Görev 9 tarihli ölçüm notu (:110 Dalga 2'de "(bugün …)" ekiyle işaretlendi); "evrak.tsx" anmaları (b) tarihçe — aynı satıra "(bugün kayit/evrak.tsx)" eki ya da :110'daki biçim
- `apps/web/tests/ui/sidebar.test.tsx` (crlf, 496 satır): 231-232 — "/settings/" ⏎ "members'ın etiketi" → "/settings/okul/" ⏎ "hesaplar'ın etiketi" (iki satırda kalır; Dalga 2 kartı bu satırları yasaklamıştı — Fable bulgusu). Dalga 2 denetçisi ayrıca :236 testinin ("Hesaplar & Davetler" öğesi yok) G16'dan beri her rolde koşulsuz geçtiğini not etti — bu koşuda YALNIZ yorum düzeltilir; test tasarımı ayrı karar
- `apps/web/tests/routes/settings-profile.test.tsx` (crlf, 986 satır): 24-25 — "(eski profile.tsx'in KENDİSİ hâlâ `useOrganization` ÇAĞIRMAZ, yalnız kabuk içindeki dolaylı bağımlılık için gerekli)" iddiası BUGÜN YANLIŞ: `routes/settings/hesabim/profil.tsx:32` içe aktarır, `:77` `useOrganization()` çağırır (G69, `dca80605`, 2026-09-18); eski `profile.tsx` silinirken çağırmıyordu (tarihçe doğru). Cümle bugünkü gerçeğe göre yazılır: mock hem kabuk hem sayfanın kendi çağrısı için gerekli; "eski profile.tsx çağırmıyordu" tarihçesi kalabilir. Satır sayısı sabit (iki satırda kalır)

### 12.4 Kabul ölçütleri

1. Tarama C (`apps/web/src packages/shared`) → **0** (taban 20); Tarama C (`apps/web/tests apps/web/e2e`, iki yönlendirme testi hariç) → **0** (taban 2); Tarama A ve B (Dalga 1-2 tanımları, iki dizin kümesi) → 0 kalır.
2. Bölünmüş adresler: `grep -c "^// bulletins.tsx" apps/web/src/routes/settings/isleyis/devamsizlik.tsx` → 0 (taban 1); `grep -c "subscription ekranı" apps/web/src/routes/subscription-expired.tsx` → 0 (taban 1) ve `grep -c "abonelik/plan ekranı" …` → 1 (taban 0); `grep -c "members'ın etiketi" apps/web/tests/ui/sidebar.test.tsx` → 0 (taban 1) ve `grep -c "hesaplar'ın etiketi" …` → 1 (taban 0).
3. Bayat iddialar: `grep -c "useOrganization. ÇAĞIRMAZ" apps/web/tests/routes/settings-profile.test.tsx` → 0 (taban 1; nokta ters tırnağın yerini tutar — grep deseninde ters tırnak YAZILMAZ, GNU grep onu tampon başı çapası sayar) ve `grep -c "doğrudan çağırır" apps/web/tests/routes/settings-profile.test.tsx` ≥ 1 (taban 0); `grep -c "^// tüketicisi — bu rota LAZY" apps/web/src/features/privacy/messages.ts` → 0 (taban 1; "TEK tüketicisi" satıra bölünmüş olduğundan düz grep 0 döner, ölçüt satır başına göre yazıldı); `grep -c "yalnız lazy" apps/web/src/features/privacy/reveal-api.ts` → 0 (taban 1) ve `grep -c "yalnız lazy" apps/web/src/features/privacy/reveal-messages.ts` → 0 (taban 1); yeni cümleler sekiz tüketiciyi ya da "features/privacy dışında da tüketilir" ifadesini ve "ölçüm 2026-10-06: giriş paketinde değil, ayrı messages chunk'ında" notunu taşır; `grep -c "tüketilecek" apps/web/src/features/settings/api.ts` → 0 (taban 1) ya da aynı satırda "(bugün hesabim/profil.tsx tüketir)" eki; `grep -c "on-kayit'in HEMEN ARDINA" apps/web/src/routes/router.tsx` → 0 (taban 1; `:535` "/lottery/results'ın HEMEN ARDINA" doğru ve kalır — `grep -c "HEMEN ARDINA"` → 1, taban 2); `grep -c "542-550" apps/web/src/routes/mfa-zorunlu.tsx` → 0 (taban 2 — `:16` ve `:31`).
4. Yalnız yorum: değişen her `.ts` / `.tsx` dosya için transpile karşılaştırması (Dalga 1 tanımı, `fileName` geçirilerek) AYNI; `git diff --check` temiz; `git status --porcelain` yalnız 12.3 listesindeki dosyalar (alt küme).
5. Satır sonu ve satır sayısı dosya dosya korunur (`git ls-files --eol` liste ile aynı; `wc -l` HEAD ile aynı; `router.tsx` 739, `guards.tsx` değişmez).
6. `cd apps/web && npx tsc --noEmit` 0; `npx eslint <değişen dosyalar>` 0; değişen test dosyaları hedefli vitest yeşil; Opus: tam `npx vitest run` yeşil (485 / 8967).
7. Rapor: değişen her satır için sınıf (a / b) ve değişiklik; düşürülen / yeniden ölçülen satır numarası atıfları.

### 12.5 Kapsam / yasaklar

- Kapsam: 12.3'teki 27 dosya. Yasak: yorum dışı her satır; satır ekleme / silme; satır sonu biçimi; `ayar-rotalari.ts`; `router.tsx:466` ve `:424-426` (Dalga 1'de yazıldı); `guards.test.tsx` / `ayarlar-yonlendirme.spec.ts` / `muhasebe.spec.ts`; canlı `routes/lottery/prereg.tsx` ve `routes/settings/kayit/evrak.tsx` (anılan yoldur, düzenlenmez); giriş paketi iddiası ölçülen hâlinin dışında yazılmaz; e2e / db / docker / build / tam vitest Sonnet tarafından; commit; push.

## 13. Koşu G105-6 — kalan düşük kalemler, Dalga 4: son üç yorum satırı (3 dosya)

**Onay (2026-10-06):** soru — "Son kalıntı (3 yorum satırı, 3 dosya) için ne yapalım?" — yanıt birebir: **"Evet, son mini koşu (Önerilen)"** (tek koşu, 3 dosya; ≈ 30 dk; ardından kapanış belgeleri + rapor; push yok). Dalga 3 `5be2e392` ile kapandı; bu üç satır Dalga 3 denetiminin kapsam dışı bulgularıdır.

### 13.1 Ölçümler (Fable, 2026-10-06, HEAD `5be2e392`)

- **(1)** `apps/web/src/routes/router.tsx:298` (CRLF, 739 satır): "// bu iki rota /settings/prereg'in (bugün /settings/kayit/on-kayit) HEMEN ARDINDA (aşağıda) kaydedilir (K-E4:" — `:615`'te Dalga 3'te düzeltilen yanlış konum iddiasının kardeşi. Gerçek: on-kayit rotası `:590`, /ozet rotaları `:616-617` (RequireNotAccounting bloğunun sonu; arada `:591-613` Ayarlar rotaları, grup kökleri, eski yol yönlendirmeleri). `:126` "ReportsNewPage'in HEMEN ARDINDA" DOĞRU (`:127` ReportsAnalyticsPage) — dokunulmaz; `:297` "RemindersManualPage satırının HEMEN ARDI" lazy-import sırasını anlatır, değişmez. Tabanlar: `grep -c "HEMEN ARDINDA" router.tsx` → 2; `grep -c "on-kayit) HEMEN ARDINDA" router.tsx` → 1.
- **(2)** `apps/web/tests/h1-parite-guard.test.ts:70-71` (CRLF, 157 satır): dizi literal'i içindeki `//` yorum satırları — ":70 … kendi tam-sayfa kabuğunu taşır (guards." ⏎ ":71 // tsx satır 542-550 — RequirePlatformAdmin hiçbir kabuğun altında değildir)." Atıf bayat ve dosyası da yanlış: `guards.tsx` 397 satır (eklendiği `0cb3978d`'de 390); 542-550 aralığı o tarihte `router.tsx`'teki "Aşama 13 Görev 4 — /admin ağacı (§11.1 #23)" yorumuydu (bugün `router.tsx:630`). Taban: `grep -c "542-550" …h1-parite-guard.test.ts` → 1.
- **(3)** `apps/web/tests/routes/auth-h1-sozlesmesi.test.tsx:293` (LF, 323 satır): "// kabuğu YOKTUR (guards.tsx satır 542-550: RequirePlatformAdmin AppShell'i" — aynı bayat atıf. Taban: `grep -c "542-550" …auth-h1-sozlesmesi.test.tsx` → 1.
- Bekçiler: `h1-parite-guard.test.ts` kendisi bir bekçidir (yorum değişikliği davranışını değiştirmez; dosya hedefli koşulur); `ayar-rotalari-bekci` router'da yalnız `path: '` literal'lerine bakar. Transpile karşılaştırması (Dalga 1 tanımı) üç dosyada AYNI olmalı.

### 13.2 Görevler (tek Sonnet yeter; Opus isterse ikiye böler)

- `router.tsx:298`: "/settings/prereg'in (bugün /settings/kayit/on-kayit) HEMEN ARDINDA (aşağıda)" → gerçek konum: "RequireNotAccounting bloğunun SONUNDA (aşağıda; Ayarlar rotaları ve eski yol yönlendirmelerinin ardında)" — Dalga 3'te `:615`'e yazılan ifadeyle tutarlı; satır tek satır kalır; "HEMEN" sözcüğü bu satırda kalmaz.
- `h1-parite-guard.test.ts:70-71`: "(guards." ⏎ "tsx satır 542-550 — …" → iki satırda kalacak biçimde "(router.tsx'teki" ⏎ "\"Aşama 13 Görev 4 — /admin ağacı\" yorumu — RequirePlatformAdmin hiçbir kabuğun altında değildir)." (girinti ve `//` öneki aynen; dizi öğesi `'/src/routes/mfa-zorunlu.tsx',` değişmez).
- `auth-h1-sozlesmesi.test.tsx:293`: "(guards.tsx satır 542-550: RequirePlatformAdmin AppShell'i" → "(router.tsx'teki \"Aşama 13 Görev 4 — /admin ağacı\" yorumu: RequirePlatformAdmin AppShell'i" (satırın geri kalanı ve `:294` aynen).
- Kurallar Dalga 1-3 ile aynı: yalnız yorum; satır eklenmez / silinmez; satır sonu biçimi korunur (`router.tsx` ve `h1-parite-guard` CRLF, `auth-h1-sozlesmesi` LF); yalnız Edit aracı (önce Read); grep deseninde ters tırnak yazılmaz.

### 13.3 Kabul ölçütleri

1. `grep -c "on-kayit) HEMEN ARDINDA" apps/web/src/routes/router.tsx` → 0 (taban 1); `grep -c "HEMEN ARDINDA" apps/web/src/routes/router.tsx` → 1 (taban 2; `:126` kalır); `grep -c "RequireNotAccounting bloğunun SONUN" apps/web/src/routes/router.tsx` → 2 (taban 1 — `:615` Dalga 3'ten "bloğunun SONUNA" yazdı; yeni `:298` "SONUNDA" ya da "SONUNA" — önek ikisini de sayar); `wc -l` 739.
2. `grep -c "542-550" apps/web/tests/h1-parite-guard.test.ts` → 0 (taban 1) ve `grep -c "/admin ağacı" …h1-parite-guard.test.ts` ≥ 1 (taban 0); `wc -l` 157. `grep -c "542-550" apps/web/tests/routes/auth-h1-sozlesmesi.test.tsx` → 0 (taban 1) ve `grep -c "/admin ağacı" …auth-h1-sozlesmesi.test.tsx` ≥ 1 (taban 0); `wc -l` 323. Depo genelinde `grep -rn "542-550" apps/web/src apps/web/tests apps/web/e2e packages/shared --include=*.ts --include=*.tsx` → boş (taban 2).
3. Yalnız yorum: üç dosyada transpile karşılaştırması AYNI; `git diff --check` temiz; `git status --porcelain` yalnız üç dosya; satır sonları: `git ls-files --eol` → router `w/crlf`, h1-parite-guard `w/crlf`, auth-h1-sozlesmesi `w/lf`.
4. `cd apps/web && npx tsc --noEmit` 0; `npx eslint` üç dosyada 0; `npx vitest run tests/h1-parite-guard.test.ts tests/routes/auth-h1-sozlesmesi.test.tsx tests/features/ayar-rotalari-bekci.test.ts tests/appshell-lazy-guard.test.ts` yeşil; Opus: tam `npx vitest run` yeşil (485 / 8967).
5. Rapor: üç satırın eski / yeni metni.

### 13.4 Kapsam / yasaklar

- Kapsam: `apps/web/src/routes/router.tsx` (yalnız `:298`), `apps/web/tests/h1-parite-guard.test.ts` (yalnız `:70-71`), `apps/web/tests/routes/auth-h1-sozlesmesi.test.tsx` (yalnız `:293`). Yasak: başka satır / dosya; `router.tsx:126, :297, :424-426, :466, :535, :615`; yorum dışı satır; satır ekleme / silme; satır sonu biçimi; e2e / db / docker / build / tam vitest Sonnet tarafından; commit; push.

### Koşu G105-3 / G105-4 / G105-5 sonuç kayıtları (2026-10-06)

- **G105-3 (Dalga 1)** `wf_da2f3a70-b53`: kabul, tur 0, devir yok; 56 dosya / 89 satır; kod `ef98ee7b`. Opus: Tarama A 61 → 0, B 42 → 0; transpile 56 AYNI; tsc 0, eslint 0, vitest 485 / 8967. 23 düşük kapsam dışı bulgu → Dalga 3. Bölme notu: 24 bekçi dosyası değil, belgeyi gerçekten okuyan tek test (`audit-katalog-dokuman-paritesi`); transpile sondası JSX yorumunu da siler.
- **G105-4 (Dalga 2)** `wf_f5915e6a-33d`: kabul, **tur 1** (tur 0 ret: `hukuki-metin.test.tsx:299-300` satıra bölünmüş "privacy.tsx", `child-form.test.tsx:21` ve `kurulum.ts:584` öneksiz adlar — son ikisi DEVİR, Sonnet-A); 22 dosya / 41 satır; kod `78ffe28d`. Fable bulguları: koşu metninde "6092" (doğrusu 6093 — commit'li plan doğruydu), ters tırnaklı grep ölçütü (hep 0), Tarama A/B kör noktaları → §12. Bölme notu 5: `settings-profile.test.tsx:24-25` iddiası bugün yanlış → Dalga 3.
- **G105-5 (Dalga 3)** `wf_b344d612-37b`: kabul, tur 0; 27 dosya / 44 satır; kod `5be2e392`; ≈ 1,0 M token, ≈ 59 dk. Bölme düzeltmesi: `use-locations.tsx:33-34` canlı `use-organization.tsx` (plan hatası); plan dışı ek `hesaplar.tsx:175`; Fable bulguları: Sonnet-B'nin betikle düzenleme sapması (etkisiz), Tarama C eğik çizgi kör noktası, `router.tsx:298` + iki test dosyasında "542-550" → Dalga 4.
- **G105-6 (Dalga 4)** `wf_25f7a919-2ea`: kabul, tur 0; 3 dosya / 3 satır; kod `a6d7a475`; ≈ 0,44 M token, ≈ 24 dk. tek Sonnet; Opus plan metinlerini depo dışı kopyada önceden sınadı. Denetçinin bulgusu (düşük, kullanıcı kararı): bu programın sınıfı (G55 eski ayar adresleri / dosya adları + bulunan bayat iddialar) kapandı; AYRI bir sınıf olan satır numaralı `router.tsx` / `guards.tsx` atıfları (`grep -rnE "(router|guards)\.tsx(:| satır )[0-9]+"` → 21 satır / 15 dosya; doğrulanmış bayat örnekler: `admin-shell.tsx:20` ve `platform-admin/api.ts:15` "router.tsx:147", `dikkat-href-senkron.test.tsx:101` "router.tsx:487", `dashboard.tsx:342-343` "guards.tsx:73" ve "router.tsx:295-297", `e2e/muhasebe.spec.ts:137, :168` "router.tsx:465, 540") sürüyor — ayrı iş ve kullanıcı kararı.
- Fable kapısı (üç dalga): tsc 0, lint 0, build 0 (245,66 KB / 260 KB), vitest 485 / 8967. Kapanış: rapor 105 §10, rapor 104 §10 9. satır, §19 notu, hafıza.
