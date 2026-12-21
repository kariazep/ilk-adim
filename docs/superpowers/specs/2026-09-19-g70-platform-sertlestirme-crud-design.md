# G70 — Platform Paneli Sertleştirme + Operatör CRUD — Tasarım

**Tarih:** 2026-09-19 · **Yol haritası:** rapor 61 §5 "ürün kararı isteyen 12 kalem" → rapor 62 §5 "kalan 8 kalem" (Faz 5 devri; Faz 8 kod
kalemleri kapandığı için sıradaki iş) · **Üst belgeler:** `docs/audit/61-platform-paneli-ap5.md` §5, `docs/audit/62-operator-araclari.md` §5,
`teknik-mimari.md` §4.3 (askı — "KAPSAM DIŞI: guardian/teacher org-agnostik yollar", G43 K1 Paket 2 kartı), §7.2q/§7.2t (platform paneli),
§4.6 grant modeli, §7.2c audit kataloğu.
**Kullanıcı kararları (brainstorm, 2026-09-19):** paket seçimi **Paket 1 + Paket 2 birlikte** (7 kalem; Paket 3 trend/kohort/Sentry + Sistem
ekranı ERTELENDİ) · K1 soğuma **30 dakika, okul bazında** · K2 geçmiş oturumlar **son 90 gün, yetkili e-postası DAHİL** · K4 denetim **aktör
filtresi + güne göre gruplama** · K6 kurucu bağlama **"ikisi birden"** (kayıtlı e-posta → doğrudan üyelik; değilse davet bağlantısı) · K7 toplu
eylemler **dördü de** (okul: süre uzat, askı/aktif; talep: reddet; destek: kapat). Bölüm 1-3 tasarımı onaylandı.
Numaralar: G70 · rapor `docs/audit/71` · migration `20260920100000_g70_platform_sertlestirme_crud.sql` (son damga `20260919100000`) · pgTAP
`118_g70_platform_sertlestirme_crud.sql`.

## 0. Keşif (Fable, koda karşı grep — 2026-09-19)

| Kalem | Bugün | Kaynak |
|---|---|---|
| 1 Plan CRUD | `plans` (`code` PK, `name`, `price_monthly`, `currency`, `max_children`, `max_staff`, `features`, `is_active`, `ai_daily_limit`); yalnız `admin_update_plan` (G60b, EF `update_plan`). `subscriptions.plan_code` FK → silme imkânsız. `plans_select` policy `using (is_active)`. | `20260727214711_platform.sql`, `20260914100000_g60b_platform_duyuru.sql` §2.6 |
| 2 Okul açma | Yalnız self-service `create_organization_with_setup(p jsonb)` (çağıran owner olur, `zaten_uye` tek-okul kuralı, `upgrade_legal_texts_v3`, `trial` 14 gün, sınıflar + `teacher` davetleri). Personel davet RPC'si rolü `admin/teacher` ile sınırlar; `invitations.role` kolonunda CHECK yok; `accept_invitation` `v_inv.role`'ü doğrudan üyeliğe yazar. Davet e-postası otomatik GİTMEZ (Resend 🔒); bağlantı elle kopyalanır (`hesaplar.tsx` link diyaloğu, `panoyaKopyala`). | `20260905120000_g48_onboarding_tek_okul.sql`, `20260730150000_staff_invitation_abonelik.sql:30`, `20260805110000_veli_portali_rpc.sql:76-110`, `routes/settings/okul/hesaplar.tsx:126-186` |
| 3 Toplu seçim | `AdminTablo({kolonlar, children, kartlar, etiket})` checkbox'sız; satır eylemleri tekil Radix menü. Tekil RPC'ler: `admin_extend_subscription(p_organization_id, p_new_period_end, p_note)`, `admin_set_org_status(p_organization_id, p_status)`, `admin_resolve_subscription_request(p_request_id, p_status, p_resolution_note)`, `admin_close_support_ticket(p_ticket_id)` — hepsi aal2 kapılı, kendi audit satırını yazar. | `features/platform-admin/components/admin-tablo.tsx`, `20260901130000_g43_aal2_kapisi.sql` |
| 4 Soğuma | Oturum tavanı 2 saat sabit (CHECK `support_sessions_sure`). `admin_start_support_session` kapıları: platform admin, aal2, gerekçe 1-200, okul var, açık oturum çakışması (`cakisma`), 24 saatte 20 (`limit_asildi`), gerçek üyelik varsa `gecersiz_durum`; süresi dolmuş satırları kapatır (D2 a′). Süre dolunca AYNI okula hemen yeni oturum açılabiliyor. | `20260913100000_g60_platform_ap5.sql:51-160` |
| 5 Denetim aktör | `admin_list_audit(p jsonb)`: `kapsam`, `organization_id`, `islem`, `baslangic`, `bitis`, `imlec`; dönüşte `aktor_email`. Aktör filtresi/gruplama yok. Ekran `audit-listesi.tsx` (iki kip: `/admin/audit` ve okul detayı sekmesi; URL eşlemeli filtreler). | `20260828230000_g39_denetim_rpc.sql:106`, `features/platform-admin/components/audit-listesi.tsx` |
| 7 Geçmiş oturum | `get_my_support_session()` yalnız AKTİF oturumu döner; `PlatformDestekKarti` aktif yoksa `null`. `support_sessions_select` policy owner/admin (`org.settings`) + `mfa_aal2_kapisi` restrictive; `admin_id` e-postası RLS ile okunamaz. | `20260828190000_g38_enjeksiyon.sql:89`, `20260828180000_g38_destek_oturumu_sema.sql:65-77`, `features/support-session/components/platform-destek-karti.tsx` |
| 9 Paket L | Askı `current_org_ids()/current_role()/ef_rol_baglami()` kapılı her yolu kapatır; org-agnostik üç yardımcı (`current_guardian_child_ids`, `current_teacher_class_ids`, `current_teacher_child_ids`) org durumuna bakmaz → 5 guardian RPC (`create_kvkk_request`, `set_own_consent`, `mark_thread_read`, `get_child_route_info`, `log_data_export`) + `report_photos_select` guardian dalı + `child-photos`/`report-photos` teacher dalları askı sonrası çalışır. | `teknik-mimari.md` §4.3 "KAPSAM DIŞI (G43 Paket 1 I-1)", `20260805110000_veli_portali_rpc.sql:261-266`, `20260727221226_domain_core.sql:109-118` |

Audit kataloğu 4 yer: `admin_audit_actions()` (son tanım `20260914100000`), `packages/shared/src/audit-actions.ts`, `teknik-mimari.md` §7.2c,
`apps/web/tests/audit-katalog-dokuman-paritesi.test.ts`. Mevcut platform anahtarları: `org.suspended/reactivated`, `plan.catalog_updated`
(entity `plan`, `entity_id` NULL — `plans.code` metin PK), `support.session_started/ended`, `platform.*`.

## 1. Kararlar

- **K0 Mimari:** yeni iş kuralları **doğrudan DEFINER RPC** (G60b `admin_save_platform_announcement` emsali); `platform-admin` Edge Function'a
  dokunulmaz. Her RPC: `is_platform_admin` + `auth.jwt()->>'aal' = 'aal2'` (`mfa_gerekli`) + G40 üçlü revoke. Yeni rota YOK.
- **K1 Soğuma (kalem 4):** okul bazında, admin-bağımsız, **30 dakika**. **Rev. 2 (2026-09-19, Dalga A yükseltmesi — kullanıcı kararı):**
  soğumayı YALNIZ **kasıtlı kapanışlar** başlatır (`ended_by in ('admin','school','incident')` ve `ended_at > now() - interval '30 minutes'`);
  süresi dolan (`expired`, D2 a′ ile kapatılan) oturum soğuma başlatmaz — G60'ın "süresi dolmuş satır kapatılıp hemen yeni oturum açılabilir"
  sözleşmesi (`109_g60_platform_ap5.sql`) korunur. Soğuma bitişi yeni `admin_get_support_cooldown` RPC'sinden (Rev. 1).
- **K2 Geçmiş oturumlar (kalem 7):** `list_my_support_sessions()` DEFINER; çağıranın okulunda `org.settings` (owner/admin); son 90 gün; en fazla
  50 satır; yetkili e-postası DAHİL.
- **K3 Paket L (kalem 9):** üç yardımcıya `organizations.status = 'active'` koşulu — tek nokta, fail-closed. Aktif okulda davranış aynen.
- **K4 Denetim (kalem 5):** `admin_list_audit` `p->>'aktor'` (uuid) filtresi + `admin_list_audit_actors()`; gruplama istemcide, güne göre.
- **K5 Plan (kalem 1):** `admin_create_plan(p jsonb)` + `admin_set_plan_active(p_code, p_active)`; **silme yok**; `trial` pasifleştirilemez.
- **K6 Okul açma (kalem 2):** `admin_create_organization(p jsonb)`; sınıf oluşturma yok; tek-okul kuralı korunur. **Rev. 2 (2026-09-19,
  Dalga A yükseltmesi — kullanıcı kararı):** kurucu bağlama YALNIZ **kayıtlı kullanıcı** yoluyla; "davet" yolu KALKTI — `invitations_role_check`
  (`20260827120000_g34_davet_check_daraltma.sql`, kalıcı karar K-G34-3 "owner hiçbir akışta davet edilmez") owner davetini reddeder ve karar
  korunur. Kayıtsız e-posta → `bulunamadi` (ekran: "Kurucu önce hesap açmalı"); admin kişiye hesap açtırıp yeniden dener.
- **K7 Toplu (kalem 3):** 4 RPC, `uuid[]` ≤ 50, tek işlem hepsi-ya-hiç, satır başına tekil RPC (kural + audit korunur).

## 2. Sunucu — `20260920100000_g70_platform_sertlestirme_crud.sql`

Başta rollback SQL yorumu (drop function ×N, üç yardımcının önceki gövdeleri, `admin_list_audit`/`admin_start_support_session`/
`admin_get_organization`/`admin_audit_actions` önceki tanımlarına dönüş).

### 2.1 K3 — org-agnostik yardımcılar (`create or replace`, imza aynı)

```sql
current_guardian_child_ids():  … join children c on c.id = cg.child_id
                               join organizations o on o.id = c.organization_id and o.status = 'active' …
current_teacher_class_ids():   … join classes k on k.id = ct.class_id
                               join organizations o on o.id = k.organization_id and o.status = 'active' …
current_teacher_child_ids():   … join organizations o on o.id = c.organization_id and o.status = 'active' …
```

`security definer`, `stable`, `set search_path = public` korunur. Sayılan 5 RPC + storage policy'ler DEĞİŞMEZ (yardımcı üzerinden kapanırlar).

### 2.2 K1 — `admin_start_support_session` (`create or replace`, imza aynı)

D2 a′ kapatma adımından SONRA, `cakisma` kontrolünden ÖNCE (Rev. 2 süzgeci — yalnız kasıtlı kapanış):

```sql
if exists (select 1 from support_sessions s where s.organization_id = v_org
           and s.ended_by in ('admin', 'school', 'incident')
           and s.ended_at > now() - interval '30 minutes') then
  raise exception 'sogum_suresi';
end if;
```

`admin_get_support_cooldown` aynı süzgeci kullanır: `max(s.ended_at) + interval '30 minutes'` yalnız `ended_by in ('admin','school','incident')`
satırları üzerinden; süresi dolmuş satırlar hesaba girmez.

Soğuma bitişi için yeni, dar bir DEFINER RPC (**Rev. 1, plan yazımı 2026-09-19:** `admin_get_organization`'ın jsonb'si `platform-admin`
EF `get_org` dalında alan alan eşlenir; K0 "EF'e dokunulmaz" gereği alan oraya EKLENMEZ):

```sql
create or replace function public.admin_get_support_cooldown(p_organization_id uuid) returns timestamptz
-- platform admin kapısı (aal2 ŞART DEĞİL — salt okuma, kişisel veri yok); okul yoksa null
-- select nullif(greatest(max(coalesce(s.ended_at, s.expires_at)) + interval '30 minutes', now()), now())
--   from support_sessions s
--  where s.organization_id = p_organization_id
--    and (s.ended_at is not null or s.expires_at <= now())
```

Yani bitmiş/süresi dolmuş son oturumun bitişi + 30 dk; bu an geçmişse `null`. Açık (aktif) oturum varken de `null` — ekran o durumda düğmeyi
zaten "açık oturum" kuralıyla kapatıyor. İstemci `platformAdminKeys.sogum(orgId)` anahtarıyla 30 sn'de bir yoklar (oturum yoklamasıyla aynı
ritim).

### 2.3 K2 — `list_my_support_sessions(p_organization_id uuid) returns table(...)`

DEFINER. Kapı: `p_organization_id` çağıranın `current_org_ids()` kümesinde değilse ya da `role_can(current_role(p_organization_id),
'org.settings')` sağlanmıyorsa `yetkisiz` (üyelik ön kapısı ÖNCE — varlık oracle'ı yok; G69 `log_staff_export` dersi). Dönüş: `id, started_at, ended_at, ended_by, reason, write_requested, write_decision, admin_email` (`auth.users.email`
join). Süzgeç `started_at > now() - interval '90 days'`, `order by started_at desc limit 50`. Aktif oturum (ended_at null, expires_at > now())
listede yer ALMAZ (kart onu ayrıca gösterir). Grant: `authenticated` execute (üyelik kapısı fonksiyon içinde).

### 2.4 K4 — `admin_list_audit(p jsonb)` (`create or replace`) + `admin_list_audit_actors()`

- `v_aktor := nullif(p->>'aktor','')::uuid`; `where` zincirine `and (v_aktor is null or al.actor_id = v_aktor)`. Sayfalama/imleç aynen.
- `admin_list_audit_actors() returns table(id uuid, email text)`: platform admin + aal2; `select distinct p.id, u.email from audit_logs al join
  profiles p on p.id = al.actor_id join auth.users u on u.id = p.id where p.is_platform_admin and al.created_at > now() - interval '90 days'
  and al.action = any(admin_audit_actions()) order by u.email`. Okul kullanıcıları hiçbir koşulda dönmez.

### 2.5 K5 — plan RPC'leri

- `admin_create_plan(p jsonb) returns text` — `code` (`^[a-z0-9_]{2,32}$`, `gecersiz_girdi`; varsa `cakisma`), `name` (1-60), `price_monthly`
  (≥ 0), `max_children`/`max_staff` (null ya da ≥ 1), `features` (jsonb nesne), `ai_daily_limit` (≥ 0) — doğrulama `admin_update_plan` ile
  birebir (ortak kontrol kopyalanmaz, `admin_update_plan`'ın kuralları yorumla referanslanır). `is_active = true`. Audit `plan.created`
  (entity `plan`, `entity_id` NULL, diff `{code}`).
- `admin_set_plan_active(p_code text, p_active boolean) returns void` — plan yoksa `bulunamadi`; `p_code = 'trial'` ve `p_active = false` →
  `gecersiz_durum`; zaten aynı durumdaysa sessiz no-op (audit yazılmaz). Audit `plan.activated` / `plan.deactivated` (diff `{code}`).
- `plans_select` policy değişmez: pasif plan halka kapanır; `admin_list_plans` (mevcut okuma yolu) pasifleri de döner (`is_active` alanı zaten
  dönüyor; yoksa eklenir) — istemci sonda sıralar.

### 2.6 K6 — `admin_create_organization(p jsonb) returns jsonb`

Girdi: `name` (≥ 3), `city` (zorunlu), `phone`/`address` (isteğe bağlı), `plan_code` (aktif plan; yoksa `gecersiz_girdi`), `period_end`
(`plan_code <> 'trial'` ise zorunlu, `> now()`; `trial`'da yok sayılır → `now() + 14 days`, status `trialing`; diğerlerinde status `active`),
`owner_email` (lower/trim, biçim kontrolü).

Adımlar (tek işlem; Rev. 2 — kurucu ÖNCE çözülür, okul satırı yazılmadan): `select id into v_user from auth.users where lower(email) =
v_owner_email limit 1` → yoksa `bulunamadi`; o kullanıcının herhangi bir `organization_members` aktif satırı varsa `zaten_uye` → slug üretimi
(`generate_org_slug`) → `insert organizations` → `perform upgrade_legal_texts_v3(v_org_id, auth.uid())` → `insert subscriptions` →
`insert organization_members (v_org, v_user, 'owner', 'active', invited_by = auth.uid())`. Dönüş `{organization_id, slug}`.
Audit `org.created` (entity `organization`, aktör platform yetkilisi, diff `{plan_code}` — e-posta YAZILMAZ). `invitations` tablosuna
YAZILMAZ; `accept_invitation` değişmez. Hata sırası: `yetkisiz` → `mfa_gerekli` → `gecersiz_girdi` → `bulunamadi` → `zaten_uye`.

### 2.7 K7 — toplu RPC'ler (hepsi `returns int` — işlenen satır sayısı)

Ortak: platform admin + aal2; `p_ids` null/boş → `gecersiz_girdi`; `array_length > 50` → `limit_asildi`; `select distinct unnest(p_ids)`
üzerinde döngü, her satırda ilgili tekil RPC çağrılır (o RPC'nin kendi kapıları ve audit satırı aynen çalışır); herhangi bir satır hata
fırlatırsa istisna `'<kod>:<id>'` biçiminde yeniden fırlatılır (`raise exception '%:%', sqlerrm, v_id`) → tüm işlem geri alınır.

- `admin_bulk_extend_subscription(p_ids uuid[], p_days int, p_note text)` — `p_days` 1..365; her okul için
  `admin_extend_subscription(id, greatest(current_period_end, now()) + p_days, p_note)`.
- `admin_bulk_set_org_status(p_ids uuid[], p_status text)` — `p_status in ('active','suspended')`; hedef durumda olan satır atlanır
  (sayılmaz); diğerleri `admin_set_org_status`.
- `admin_bulk_reject_subscription_requests(p_ids uuid[], p_note text)` — yalnız `pending` satırlar; diğerleri `gecersiz_durum:<id>`;
  `admin_resolve_subscription_request(id, 'rejected', p_note)`.
- `admin_bulk_close_support_tickets(p_ids uuid[])` — yalnız `open`; diğerleri `gecersiz_durum:<id>`; `admin_close_support_ticket(id)`.

### 2.8 Katalog + bekçiler

- `admin_audit_actions()` (`create or replace`): + `plan.created`, `plan.activated`, `plan.deactivated`, `org.created`.
- `packages/shared/src/audit-actions.ts` aynı 4 anahtar (platform bölümü + etiketler); `teknik-mimari.md` §7.2c tablosu; parite testi.
- Revoke üçlüsü: tüm yeni fonksiyonlar + `create or replace` edilenler (`95_g40_grant_paritesi` ölçer). `list_my_support_sessions` → grant
  `authenticated`; admin RPC'leri → grant `authenticated` (kapı fonksiyon içinde; mevcut admin RPC kalıbı).

## 3. İstemci

- **E1 Soğuma** — `features/platform-admin/components/okul-detay-eylemler.tsx`: hook içinde `useQuery(platformAdminKeys.sogum(orgId),
  fetchSupportCooldown, refetchInterval 30_000)`; değer doluysa "Destek oturumu başlat" `disabled` + caption
  `PLATFORM_ADMIN_METIN.detay.sogum.acilabilir(saat)` ("Yeni oturum HH:mm'de açılabilir", Europe/Istanbul, `formatDestekSaati`). Hata
  eşlemesi `SUPPORT_SESSION_METIN.hatalar.sogum_suresi`. `features/platform-admin/api/oturumlar.ts` içine `fetchSupportCooldown(orgId):
  Promise<string | null>` (RPC `admin_get_support_cooldown`).
- **E2 Geçmiş oturumlar** — yeni `features/support-session/components/gecmis-oturumlar-karti.tsx` (`GecmisOturumlarKarti({orgId})`), api
  `fetchGecmisOturumlar` + `supportSessionKeys.gecmis(orgId)`; `routes/settings/abonelik/destek.tsx` içinde `PlatformDestekKarti` altına.
  Satır: `dd.MM.yyyy HH:mm – HH:mm` · yetkili e-postası · gerekçe · yazma izni etiketi (`istenmedi/verildi/reddedildi`) · bitiş nedeni
  etiketi (`admin→"Yetkili kapattı"`, `school→"Okul kapattı"`, `expired→"Süre doldu"`, `incident→"Kesildi"`; label map, enum değişmez).
  4 durum; yalnız owner/admin (`role_can(...,'org.settings')`), diğer rollerde kart render edilmez.
- **E3 Denetim** — `audit-listesi.tsx`: filtre çubuğuna "Yetkili" `Select` (`fetchAuditActors`, sentinel `SENTINEL_TUMU`, URL `?aktor=`
  iki kipte de); `AuditFiltre` tipine `aktor`; liste ve mobil kartlar güne göre gruplu (`gunBasligi(tarih)`: "Bugün" / "Dün" / `dd.MM.yyyy`,
  Europe/Istanbul; saf yardımcı `features/platform-admin/gun-gruplama.ts`, birim testli). `use-excel-aktar` filtre nesnesi `aktor` taşır.
- **E4 Planlar** — `routes/admin/plans.tsx`: `PageHeader action` "Yeni paket" → `PlanDuzenleDialog` `kip: 'yeni' | 'duzenle'` (kod alanı
  yalnız `yeni`); satırda `Badge tone="success"` "Yayında" / `tone="warning"` "Yayında değil"; satır menüsü "Yayından kaldır"/"Yayınla"
  (`ConfirmDialog`), `trial`'da gizli; pasifler sonda. api: `createAdminPlan`, `setAdminPlanActive`; `platformAdminKeys.plans()` invalidate.
- **E5 Okul aç** — `routes/admin/organizations/index.tsx` `PageHeader action` "Okul aç" → yeni
  `features/platform-admin/components/okul-ac-dialog.tsx` (react-hook-form + zod; alanlar §2.6; paket `Select` aktif planlar; `period_end`
  `Input type="date"` yalnız `trial` dışı). Sonuç → toast "Kurucu hesabı okula bağlandı", `navigate('/admin/organizations/:id')` (Rev. 2: davet adımı YOK; diyalog açıklaması
  kurucunun ÖNCE hesap açması gerektiğini söyler). Hata eşlemesi: `bulunamadi` → "Bu e-postayla kayıtlı hesap yok. Kurucu önce hesap açmalı;
  sonra yeniden deneyin.", `zaten_uye`, `gecersiz_girdi`, `cakisma`, `mfa_gerekli`.
- **E6 Toplu seçim** — yeni `features/platform-admin/components/secim-cubugu.tsx` (`SecimCubugu({sayi, tavan, eylemler, onTemizle})`,
  yapışkan, `bg-natural-surface border-natural-border`), `use-satir-secimi.ts` (Set<string>; sayfa değişince/filtre değişince temizlenir;
  "tümünü seç" yalnız görünen satırlar). Üç ekranda ilk sütun `Checkbox` (`components/ui/checkbox`; başlıkta tümünü seç, aria-label
  sözlükten), mobil kartta sol üst. Diyaloglar: `TopluSureUzatDialog` (gün 1-365 + not), `TopluDurumDialog` (askı/aktif; etkilenen adlar),
  `TopluReddetDialog` (gerekçe), `TopluKapatDialog` — hepsi `ConfirmDialog`/`Dialog` üzerinde, etkilenen kayıt adlarını listeler, 50'den fazla
  seçimde düğme kapalı + caption. Başarıda ilgili kök anahtar invalidate + seçim temizlenir; hata toast'ı `'<kod>:<id>'` mesajını ada çevirir
  (seçili satırlar bellekte). Showcase `/dev/showcase`'e `SecimCubugu` demosu.
- Sözlük: `PLATFORM_ADMIN_METIN.plan.*`, `.okulAc.*`, `.toplu.*`, `.denetim.aktor*`, `.gun.*`; `SUPPORT_SESSION_METIN.sogum.*`, `.gecmis.*`.

## 4. Testler

- **pgTAP `118_g70_platform_sertlestirme_crud.sql`** (bölümler A-G): A K3 — askıdaki okulda üç yardımcı boş, aktif okulda önceki sonuçla aynı
  (`results_eq`), yeniden aktif edilince geri; `set_own_consent`/`get_child_route_info` askıda `yetkisiz`/boş · B K1 — bitişten 29 dk sonra
  `sogum_suresi`, 31 dk sonra başarı, farklı admin de reddedilir, `sogum_bitis` değeri · C K2 — 90 gün dışı görünmez, teacher `yetkisiz`,
  başka okul satırı dönmez, aktif oturum listede yok, e-posta dolu · D K4 — `aktor` filtresi yalnız o aktör; `admin_list_audit_actors` okul
  kullanıcısı içermez, aal1 `mfa_gerekli` · E K5 — kod deseni ret, çift kod `cakisma`, `trial` pasifleştirme `gecersiz_durum`, no-op audit
  yazmaz, audit anahtarları · F K6 — kayıtlı kurucu → `owner` üyelik; kayıtsız → `owner` daveti + `accept_invitation` ile owner olur;
  `zaten_uye`; kayıtsız e-posta → `bulunamadi` ve `organizations` satır sayısı DEĞİŞMEZ (Rev. 2); `period_end` kuralı; slug çakışması; aal1
ret; audit diff e-posta içermez · G K7 — hepsi-ya-hiç (1 geçersiz id → hiçbir
  değişiklik, hata `<kod>:<id>`), 51 id `limit_asildi`, audit satır sayısı = işlenen sayı, yinelenen id tek sayılır, yanlış durum atlama/ret
  kuralları.
- **Bekçiler:** `95_g40_grant_paritesi`, `66` MFA politikası (yeni aal2 RPC'leri listeye), audit katalog paritesi (4 yer), `firebase-guard`,
  design-guard (ham `<input type="checkbox">` yok).
- **Vitest:** `tests/routes/admin-plans.test.tsx` (yeni paket, yayından kaldır, trial gizli), `admin-organizations.test.tsx` (okul aç iki yol,
  toplu süre uzat/askı), `admin-requests.test.tsx` (toplu reddet), `admin-support*.test.tsx` (toplu kapat), `admin-audit.test.tsx` +
  `admin-org-detail.test.tsx` (aktör filtresi URL, gün grupları, soğuma düğmesi), `tests/routes/settings-destek.test.tsx` (geçmiş kart 4 durum,
  teacher'da yok); bileşen: `secim-cubugu`, `use-satir-secimi`, `gun-gruplama`, `okul-ac-dialog`; api testleri (RPC adı + parametre kilidi).
- **E2E `apps/web/e2e/destek-gecmis-aski.spec.ts`:** service-role fikstürü ile biten bir `support_sessions` satırı → okul kurucusu
  `/settings/abonelik/destek`'te satırı ve yetkili e-postasını görür; okul service-role ile `suspended` yapılınca veli portalı çocuk verisi
  görmez (`/organization-suspended` + API boş) → `active`'e dönünce görür. Admin paneli e2e'si YOK (aal2; vitest + görsel tur).
- **Fable görsel turu (Dalga C):** Playwright MCP, iki tema, 375/1280; E1-E6 ekran görüntüleri rapora.

## 5. Güvenlik ve KVKK

- Tüm admin RPC'leri platform admin + aal2; `list_my_support_sessions` üyelik + `org.settings`; G40 üçlü revoke.
- K3 fail-closed: askıdaki okulun veli/öğretmen yolları kapanır; aktif okulda davranış değişmez (pgTAP `results_eq`).
- Yetkili e-postası yalnız okulun owner/admin'ine ve yalnız o okulun oturumları için; `admin_list_audit_actors` yalnız platform yetkilileri.
- K6 audit diff'inde e-posta yok; davet YOK (Rev. 2, K-G34-3 korunur); tek-okul kuralı korunur.
- Eski test sözleşmeleri (Rev. 2 ile netleşti): `90_g38` kasıtlı kapanış sonrası "hemen yeniden aç" beklentisi soğumaya göre güncellenir;
  `91_g39`/`94_g43` `admin_audit_actions()` kardinalitesi 24 → 28; `platform-audit-actions.test.ts` son tanım migration'ı `20260920100000`.
- K7 tavan 50, tek işlem geri alınır, satır başına audit korunur; hata mesajı id taşır (istemci ada çevirir, id kullanıcıya gösterilmez).

## 6. Kapsam dışı / bilinçli sınırlar

- Paket 3: trend/kohort/Sentry oranı (Sentry API token 🔒), Sistem kartı ayrı ekran — ayrı brainstorm.
- Plan silme (FK); toplu paket değiştirme; "tüm sayfaları seç"; otomatik davet e-postası (Resend 🔒 — gelince bağlantı adımı e-postaya döner);
  okul açarken sınıf/personel oluşturma (kurucu kendi panelinden).
- Soğuma süresi sabit 30 dk (ayar tablosu yok); geçmiş oturum penceresi sabit 90 gün / 50 satır (sayfalama yok).

## 7. Uygulama sırası (writing-plans için öneri)

A — migration `20260920100000` + pgTAP 118 + katalog 4 yer + `@shared` tipler/etiketler · B1 — Paket 1 istemci (E1, E2, E3 + testler) ·
B2 — Paket 2 istemci (E4, E5, E6 + testler + showcase) · C — e2e + Fable görsel turu · D — docs (rapor 71, teknik-mimari §7.2z yeni bölüm +
§4.3 paket L kapanış notu + §7.2c katalog + §7.2q `sogum_bitis`, CLAUDE.md damga `20260920100000`, yol haritası, hafıza).
