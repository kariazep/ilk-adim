# Platform Admin Paneli — Alt Proje 4: Destek Oturumu (Impersonation) + Denetim + Kullanım (Tasarım)

Tarih: 2026-08-26 · Durum: ONAYLI (kullanıcı, bölüm bölüm) + iki inceleme turu (1. tur 4
mercek — olgu · güvenlik-çürütme · tutarlılık · frontend fizibilite: 10 Critical / 38
Important / 44 Minor; 2. tur — kapanış tablosu 88/92 + taze çürütme: 2 Critical / 8
Important / 9 Minor; tamamı bu revizyonda işlendi) · Görev serileri: **G38** (AP4-1) ve
**G39** (AP4-2)
Seri bağlamı: 4 alt projelik platform paneli serisinin 4.sü ve SONUNCUSU (AP1 = G35,
AP2 = G36, AP3 = G37 kapandı — docs/superpowers/specs/2026-08-25-platform-admin-panel-ap3-design.md).
Bağlayıcı üst tasarım: teknik-mimari.md §5.4 (destek oturumu, "tasarımı bugünden bağlayıcı").

**Uygulama iki plana bölünür** (tek plan 20+ görev olurdu):
- **AP4-1 = G38: Destek oturumu** — §3, §4, §5, §6 + §8.1 + §9'un ilgili satırları.
  pgTAP `90_g38_destek_oturumu.sql`; kapanış raporu `docs/audit/38-destek-oturumu.md`.
- **AP4-2 = G39: Denetim görüntüleyici + kullanım kartı** — §7 + §8.2 + §9'un ilgili
  satırları. pgTAP `91_g39_denetim_kullanim.sql`; kapanış raporu `docs/audit/39-denetim-kullanim.md`.
AP4-2, AP4-1'in `support_sessions` tablosuna ve `support.*` audit anahtarlarına bağlıdır;
sıra sabittir. İki planın da dokunduğu ortak dosyalar §6.8'de listelenir.

**Migration kuralı (her iki plan):** yeni damgalar dizindeki en büyük damga
`20260828170000_g37_destek_admin_rpc.sql`'den BÜYÜK olmalıdır (CLAUDE.md'deki
`20260826100000` notu bayattır); her migration'ın başına rollback SQL'i yorum olarak yazılır.

**Uygulama revizyonu 2026-08-26 (G38 kapanış, Task 11B):** AP4-1 (G38) kod TAMAM ve
`docs/audit/38-destek-oturumu.md`'de kapandı — bu revizyon uygulama sırasında ortaya
çıkan (final review + final düzeltme dalgası) beş sapmayı spec metnine işler: §3.2'nin
"ek maliyet sıfır" ifadesi düzeltildi, §3.5'in indeksi org-başına da TEK aktif oturumu
zorlayan UNIQUE'e çevrildi, §5'in `manage-mfa admin-reset`/`ai-assistant` satırları
gerçeklenen davranışla hizalandı, §6.1'in kapanış-yan-etkisi sahipliği
`use-organization`'a taşındı ve §6.5'in başarı akışı yarış-güvenli hale getirildi. AP4-2
(G39) bu revizyondan ETKİLENMEZ — henüz başlamadı.

## 1. Mevcut durum (AP3 sonrası, 2026-08-26 — keşif raporlarından olgular)

- Platform admin okulu **kendi gözünden göremez**; destek yazışma (G37) üzerinden yürür.
  `support_sessions`/impersonation için repoda **sıfır kod izi** var (yalnız §5.4 tasarım
  metni, `legal/incident.md` "Adım 2", audit anahtarları `support.session_started/ended`
  ve Türkçe etiketleri hazır).
- RLS temeli iki DEFINER fonksiyona dayanır: `public.current_org_ids()` ve
  `public.current_role(org)` (`20260727214711_platform.sql:95-121`, hiç değiştirilmemiş).
  Yürürlükteki 162 policy'nin 134'ü ve 97 DEFINER RPC bu ikisinden geçer; 25 "sabit rol
  listesi" policy'si de karşılaştırmanın solunda `current_role()` taşır. `is_platform_admin`
  **hiçbir policy'de geçmez** (0). `role_can` DEFINER DEĞİLDİR ve `search_path` taşımaz
  (bilinçli) — enjeksiyon noktası olamaz.
- Yazma tarafı: 43 yazma policy'sinin 42'si `role_can(current_role(...))`'a bağlı; ama
  RESTRICTIVE policy DEFINER RPC'yi kesmez (gövde sahibin yetkisiyle koşar). Repoda
  "her tabloya aynı kapı" emsali: `mfa_aal2_kapisi` (DO döngüsü + kör-tarama pgTAP
  `66_mfa_aal_politika.sql`).
- Frontend org bağlamı `use-organization.tsx` `organization_members … eq('user_id', uid)`
  sorgusundan gelir; platform admin'in satırı olmadığından enjeksiyon tek başına
  AppShell'e giriş SAĞLAMAZ (`RequireOrg` → `/no-organization`). `OrganizationProvider`
  router ağacının DIŞINDADIR (`main.tsx` → `Providers` → `RouterProvider`), yani
  `useNavigate` orada çağrılamaz. `guards.tsx`'teki `platformAdminSelfKey`/
  `fetchIsPlatformAdmin` modül-yerel (export yok) ve yalnız `/admin/*`'da koşar.
- Edge Function'ların 10'u rolü `organization_members`'tan doğrudan okur (aynı
  `resolveRole(userClient, organizationId, userId)` gövdesinin kopyası; `manage-mfa` iki
  çağrı noktası taşır); `lottery-report` rolü hiç okumaz (yalnız RLS — "Kalıp B") ve
  `documents` bucket'ına `service_role` ile yazar. 6 yükleyici EF'te `delete` adlandırılmış
  aksiyon DEĞİL, dispatch zincirinin fall-through'udur ve `service_role` ile yazar.
  `ai-assistant`'ta `ERROR_STATUS` haritası yoktur (her dal kendi `json(status, …)`'ını yazar).
- Oran sınırı `rate_limit_hit` yalnız `service_role`'e grant'lı → PostgREST RPC'den
  uygulanamaz; `platform-admin` EF'inde service_role client ve `assertRate` yok.
- `audit_log`: tek indeks `(organization_id, created_at desc)`; `organization_id is null`
  satırları (`plan.catalog_updated`, `member.2fa_recovery_used`) hiçbir ekranda okunamıyor;
  `admin_list_org_audit` 13 aksiyonluk kapalı listeye kilitli, imleç yok, `actor_email`
  ham döner; `purge_audit_log` org'un `islem_kaydi` süresine göre siler (bugün prod'da
  hiçbir org'da politika yok — inert). `get_pending_counts` owner/admin dalı bugün
  **8 anahtar** döner (`mazeret, izin, uyari, geciken_fatura, bayat_riza, dekont, on_kayit,
  destek_yaniti`); AP4 **4. genişleme** olur.
- Analitik için hazır ham veri yok (sayaç kolonu/materialized view/pg_stat yok);
  org-öncü bileşik indeksler `attendance (org,date)`, `daily_reports (org,date)`,
  `announcements (org,published_at)`, `invoices (org,due_date)`, `audit_log (org,created_at)`
  org-başına "son 30 gün" sorgularını taşır; `messages` yalnız `(thread_id, created_at)`.
- Storage yazma yolları iki eksende ayrılır: **doğrudan yükleme** (tarayıcı, kullanıcı JWT,
  `storage.objects` policy'si değerlendirilir) yalnız 3 bucket — `child-photos`,
  `report-photos`, `org-logos`; **imzalı URL + `service_role`** (policy DEĞERLENDİRİLMEZ)
  5 bucket — `documents`, `class-media`, `bulletin-photos`, `payment-receipts`,
  `support-attachments`. Okuma tarafında `child-photos`/`report-photos`/`documents`
  `current_role((foldername)[1]::uuid)` policy'si taşır; `org-logos` SELECT'i org
  izolasyonsuz (D13, ayrı hijyen kalemi).
- Realtime yayınında tek tablo `messages`; RLS mesaj başına yeniden değerlendirilir.
  `useMessagesRealtime` rota bileşenlerinde mount edilir (AppShell'de değil).

## 2. Kullanıcı kararları (bu tasarımın sabitleri)

| # | Karar | Seçim |
|---|-------|-------|
| K1 | Kapsam | Üçü birden: destek oturumu + denetim görüntüleyici + kullanım kartı (iki plan) |
| K2 | Yazma modu | Varsayılan **salt-okuma**; yazma yalnız **okul onayıyla** (oturum başına, ≤ 2 saat) |
| K3 | Onay kanalı | Uygulama-içi onay kartı (`/settings/support`) + zil sayacı; e-posta YOK |
| K4 | Analitik | Temel kullanım kartı (okul detayında; tek RPC, anlık hesap, grafik/cron YOK) |
| K5 | Denetim ekranı | Platform-geneli liste `/admin/audit` + okul detayında aynı bileşen (okul sabit) |
| K6 | Denetim kapsamı | Genişletilmiş **kapalı** izin listesi: platform + abonelik + destek + destek oturumu olayları + platform-seviyesi (org NULL) satırlar. Okulun operasyonel audit'i platforma GÖRÜNMEZ — **tek istisna** (inceleme sonucu, K6'nın ruhunu korur): platform operatörünün **destek oturumu penceresi içinde kendi yaptığı** eylemler (§7.1 korelasyon dalı) |
| K7 | Okul kontrolü | Okul aktif oturumu **görür + bitirebilir** (owner/admin); yazma onayı aynı kartta |
| K8 | Oturum rolü | DB düzeyinde etkin rol **`owner`** (Kurucu ⊇ Yönetici ⊇ Muhasebe ekranları); arayüz kimliği **"Platform Desteği"** (rol rozeti yerine accent pili) |
| K9 | Salt-okuma zorlama | **Yaklaşım 1** — fonksiyon enjeksiyonu + statement-trigger bekçisi (RESTRICTIVE-policy+RPC-kapısı yolu ve başlık-tabanlı opt-in REDDEDİLDİ) |
| K10 | Transport | Oturum RPC'leri **doğrudan `supabase.rpc`**; 20 oturum/gün limiti `support_sessions` tablosunun kendi sayımıyla DB'de (rate_limits'e girmez); AP4'ün TÜM yeni panel çağrıları da doğrudan RPC (platform-admin EF'e yeni action EKLENMEZ) |
| K11 | EF farkındalığı | `_shared/rol.ts` ortak `resolveRole` yardımcısı; 11 EF refactor (10 kopya + `lottery-report`); okuma aksiyonları oturumda esner, salt-okumada **allow-list dışı her aksiyon** `salt_okuma` |

## 3. Mimari — sinyal, enjeksiyon, yazma bekçisi

### 3.1 Sinyal: oturum-boyu koşulsuz

Aktif `support_sessions` satırı varken platform admin'in **her** isteği o okulun
bağlamındadır — PostgREST, Realtime ve Storage aynı iki fonksiyondan geçtiği için üçü
birden esner (başlık/GUC tabanlı istek-başı opt-in Realtime ve Storage'da `request.headers`
GUC'u olmadığından sessizce kırılırdı — reddedildi).

**Bekçi org-agnostik ve statement düzeyindedir** (yazılan satırı göremez, yalnız tabloyu
görür) — sonuçları açık kabul edilir:
- Oturum açıkken admin `/admin` paneline dönebilir; kara liste (§3.3) tablolarına yazan
  panel eylemleri (abonelik uzat/plan değiştir/özellik/askıya al/talep sonuçlandır/plan
  kataloğu) **her iki modda** `destek_oturumu_yasak` alır — §5.4 md.5 "destek oturumundayken
  abonelik/rol değiştirme YASAK" 18 admin RPC'ye elle yazılmadan sağlanır. Panelde bu
  düğmeler aktif oturum varken devre dışıdır ve yanlarında görünür metin durur:
  "Önce destek oturumunu kapat" (§6.5).
- Platform destek yazışması (`support_tickets`/`support_messages`, G37) oturumdan
  BAĞIMSIZ çalışmaya devam eder (istisna listesi, §3.3) — operatör tipik akışta bir talepten
  yola çıkıp oturum açar ve talebe yanıt yazabilmelidir. Bunun bedeli §4'te kapatılır:
  okul-tarafı destek RPC'leri oturumdaki admin'in "okul adına" talep açmasını reddeder.
- Admin oturum boyunca KENDİ üyelik/davet işlemlerini de yapamaz (`organization_members`,
  `invitations` kara listede; örn. başka bir okuldan gelen daveti kabul edemez) ve kendi
  `profiles` satırını güncelleyemez. Kabul.

**"Anında düşür" garantisinin gerçek sınırı (bilinçli kayıt):** enjeksiyon fonksiyonları
`stable`dır; Postgres sonucu **ifade başına bir kez** hesaplar, istekler arası önbellek
yoktur → süre dolumu/iptal en fazla **bir SQL ifadesi kadar** gecikir. Realtime'da RLS
mesaj başına yeniden koşar. İmzalı URL'ler (EF `sign-view`, TTL 3600 sn) oturum bitişini
duymaz — 2 saatlik tavana karşı en fazla 1 saatlik pencere KABUL edilir (§10). Frontend
30 sn poll'u en fazla 30 sn eski durum gösterir; §6.3 şeridi süre dolduğunda istemci
saatine göre de kapanışı tetikler.

### 3.2 Okuma enjeksiyonu (iki fonksiyon, policy metni DEĞİŞMEZ)

```sql
-- current_org_ids(): üyelik ∪ aktif destek oturumu (bayrak ŞART)
select organization_id from organization_members
 where user_id = auth.uid() and status = 'active'
union
select s.organization_id from support_sessions s
 where s.admin_id = auth.uid() and s.ended_at is null and s.expires_at > now()
   and exists (select 1 from profiles p where p.id = auth.uid() and p.is_platform_admin);

-- current_role(org): üyelik varsa o; yoksa aktif oturum (+bayrak) varsa 'owner'
select coalesce(
  (select role from organization_members
    where user_id = auth.uid() and organization_id = org and status = 'active' limit 1),
  (select 'owner' from support_sessions s
    where s.admin_id = auth.uid() and s.organization_id = org
      and s.ended_at is null and s.expires_at > now()
      and exists (select 1 from profiles p where p.id = auth.uid() and p.is_platform_admin)
    limit 1));
```

- **`is_platform_admin` koşulu ZORUNLU:** bayrağı geri alınan (ayrılan / ele geçirilen)
  operatörün erişimi o anda kesilir; bayrak yalnız UI'ı değil enjeksiyonu da kapatır.
  Bayrak koşulu **yazma bekçisine EKLENMEZ** (orada bayrak yokluğu yazmayı serbestleştirirdi).
  Uygulamada `exists` yerine skaler alt sorgu (`and (select p.is_platform_admin from profiles p
  where p.id = auth.uid())`) — planlayıcı InitPlan'a çıkarır; `coalesce` kısa devresi sayesinde
  üyelikli okul kullanıcısında ikinci dal HİÇ değerlendirilmez (134 policy için ek maliyet sıfır).
  **(REVİZYON 2026-08-26, G38 kapanış — Task 11B):** bu ifade tam doğru DEĞİL —
  `current_org_ids()`'in UNION dalı HER sorguda `support_sessions` üzerinde küçük bir
  partial-index bakışı yapar; ek maliyetin sıfıra indiği yer yalnız `current_role()`'ün
  `coalesce` KISA DEVRESİDİR (üyelikli-kullanıcı yolunda ikinci alt sorgu hiç koşmaz).
- Aktiflik koşulu (`ended_at is null and expires_at > now()`) ayrı yardımcı fonksiyona
  ÇIKARILMAZ — her kullanım noktasında aynı iki koşul yazılır (ayrı fonksiyon `stable`
  initplan zincirini gereksiz uzatır); pgTAP her noktada ayrı doğrular.
- Her iki fonksiyon `security definer stable set search_path = public` kalır; `revoke`
  durumu DEĞİŞMEZ (varsayılan PUBLIC EXECUTE — 134 policy bunlara bağlı).

Kapsanan: 134/162 public policy + 97 DEFINER RPC + `current_location_ids` owner dalı
(tüm kampüsler) + okuma policy'li 3 storage bucket + Realtime `messages`. Kapsanmayan
**28 policy** (7 saf `auth.uid()` + 21 veli-kapsam) fail-closed (boş küme); kapsanan 28
öğretmen-kapsam policy'si de `owner` rolünde boş küme üretir (owner o dalları kullanmaz).
`mfa_aal2_kapisi` admin'in KENDİ MFA durumuna bakar; kilitlenme yok.

### 3.3 Yazma bekçisi `public.destek_yazma_bekci()` (trigger, statement düzeyi)

```sql
create or replace function public.destek_yazma_bekci()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_salt boolean;
begin
  if v_uid is null then return null; end if;               -- service_role / cron: sıfır maliyet
  select (s.write_decision is distinct from 'approved') into v_salt   -- NULL-güvenli
    from support_sessions s
   where s.admin_id = v_uid and s.ended_at is null and s.expires_at > now()
   limit 1;
  if not found then return null; end if;                    -- aktif oturum yok
  v_salt := coalesce(v_salt, true);                         -- savunma satırı
  if tg_table_name in ('organization_members','invitations','subscriptions',
                       'subscription_requests','plans','user_locations',
                       'retention_policies','purge_queue','legal_texts') then
    raise exception 'destek_oturumu_yasak';                 -- kara liste: her iki modda
  end if;
  if v_salt then raise exception 'salt_okuma'; end if;
  return null;                                              -- yazma modu: geç
end $$;
```

- **Karar bekleyen oturum salt-okumadır:** `write_requested = true, write_decision = null`
  durumunda `is distinct from` `true` üretir (üç-değerli mantık tuzağı — inceleme C1).
  Aynı NULL-güvenli yazım §3.4, §4 (`salt_okuma` alanı) ve §5 (`ef_rol_baglami`) için
  bağlayıcıdır; pgTAP "karar bekleyen oturum" fikstürünü ÜÇ katmanda ayrı test eder.
- **Kara liste ölçütü** (gelecekteki tablolar için karar kuralı): "okulun kendi kararına
  ait / rol-abonelik / geri dönülemez / oturumdan SONRA etkili" — üyelik ve davet (rol),
  abonelik ve talep ve plan kataloğu (abonelik), kampüs-rol ataması, saklama politikası ve
  imha kuyruğu (cron'la oturumdan sonra geri dönülemez imha), hukuki metinler.
  `organizations` kara listede DEĞİL (künye düzeltmesi tipik destek işi). Bedeli iki katmanda
  ödenir: (a) **kolon kilidi** — `organizations_update` policy'si `org.settings` ile enjekte
  owner'a da açık olduğundan ve tabloda kolon-grant olmadığından `revoke update on table
  public.organizations from authenticated; grant update (name, phone, address, city, logo_url)
  on table public.organizations to authenticated;` (istemcinin bugün yazdığı tek küme —
  `features/settings/api.ts`; repo idiomu `20260818120000_g26_kolon_sigortalari.sql`). Böylece
  `status`/`slug`/`timezone` istemciden — okulun kendi owner'ı dahil — yazılamaz (yan kazanç:
  askıya alınmış okul kendini `active` yapamaz); (b) `status`'u yazan tek DEFINER yol
  `admin_set_org_status`'a açık oturum kapısı (§4). pgTAP: oturumdaki admin YAZMA modunda
  `organizations.status`'u doğrudan yazamaz (42501), `name`'i yazabilir.
- **Bağlama:** `create trigger destek_yazma_bekci before insert or update or delete or
  truncate on public.<t> for each statement execute function public.destek_yazma_bekci()`
  — DO döngüsü `pg_class` üzerinden `relkind in ('r','p')` ve **RLS koşulu OLMADAN**
  (public şemasındaki her yazılabilir tablo; RLS'siz gelecek tablo kör nokta olmasın),
  istisna listesi hariç. Bölümlenmiş tablo (`'p'`) TRUNCATE trigger'ı kabul etmediğinden
  döngü iki ifade üretir: `'r'` için `… or truncate`, `'p'` için `insert or update or delete`
  (bugün `'p'` tablo yok — sigorta); kör-tarama olay kümesini relkind'e göre bekler. **İstisna (trigger konmaz):** `audit_log` (okuma yan-etkileri:
  `pii.viewed`, `health.viewed`, `data.exported` salt-okumada da yazılır — istenen),
  `support_sessions`, `support_tickets`, `support_messages` (platform destek kanalı,
  okulun verisi değil). `rate_limits`/`idempotency_keys` istisna DEĞİL — yalnız
  `service_role` yazar, `uid null` dalı zaten geçirir.
- Neden trigger: DEFINER RPC'ler RLS'i atlar ama trigger'ı atlayamaz; `auth.uid()`
  `request.jwt.claims` GUC'undan okunduğu için DEFINER gövdesinde de doğru değeri verir.
  Böylece 42 yazma policy'si + `current_role`/`role_can`/`current_org_ids` çağıran 97 DEFINER
  RPC'nin yazan olanları + 18 admin RPC tek fonksiyondan kesilir.
- **KISIT (tek savunmanın EF olduğu yollar):** `service_role`-only RPC'ler
  (`finalize_media_row`, `finalize_bulletin_photo_row`, `finalize_support_attachment_row`,
  `delete_media_row`, `delete_bulletin_photo_row`, `replace_mfa_recovery_codes` …) ve
  EF'lerin `serviceClient` ile yaptığı doğrudan tablo/storage yazmaları `auth.uid()` null
  olduğu için trigger'a GÖRÜNMEZ; bu yolların bekçisi YALNIZ §5'teki EF allow-list'idir.
- Maliyet: statement başına bir çağrı; uid null → hemen döner; aktif oturum yoksa tek
  partial-index bakışı. Row-level DEĞİL.
- Kör-tarama pgTAP: "public şemasındaki her `r`/`p` tabloda `destek_yazma_bekci` trigger'ı
  var (istisna listesi hariç) VE tetikleyici olayları `insert/update/delete/truncate`'i
  içeriyor" + istisna süzgecinin gerçekten filtrelediği sigortası. Yeni tablo açan gelecek
  migration trigger'ı elle ekler (`mfa_aal2_kapisi` emsali).
- Trigger fonksiyonu için üçlü `revoke execute` (public/anon/authenticated).

### 3.4 Storage (`storage.objects`, 3 RESTRICTIVE policy — yalnız doğrudan-yükleme yolu)

`public.destek_yazma_engelli() returns boolean` (`security definer stable set search_path =
public, pg_temp`; aynı NULL-güvenli mantık: aktif oturum yok → false; salt-okuma → true;
yazma modu → false; kara liste storage'da yok). Policy'ler `as restrictive to authenticated`:
`for insert with check (not public.destek_yazma_engelli())`, `for update using (…) with
check (…)`, `for delete using (…)`. Üçlü revoke + `grant execute to authenticated`.

**Kapsam dürüstçe:** bu policy'ler yalnız tarayıcıdan kullanıcı JWT'siyle yapılan
doğrudan yüklemeleri keser (`child-photos`, `report-photos`, `org-logos`). İmzalı URL +
`service_role` ile yazılan 5 bucket (`documents`, `class-media`, `bulletin-photos`,
`payment-receipts`, `support-attachments`) ve `lottery-report`/`manage-attendance-alerts`'in
`documents`'a doğrudan `service_role` yazmaları policy değerlendirmesini ATLAR — o yolların
tek bekçisi §5'teki EF allow-list'idir. §8 pgTAP assert'i yalnız doğrudan-yükleme yolunu
kanıtlar; yeşil dönmesi diğer 5 bucket hakkında bir şey söylemez.

### 3.5 Veri modeli `support_sessions`

```sql
create table support_sessions (
  organization_id uuid not null references organizations(id) on delete cascade,  -- İLK kolon
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references auth.users(id),
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  ended_at timestamptz,
  ended_by text check (ended_by in ('admin','school','expired','incident')),
  write_requested boolean not null default false,
  write_decision text check (write_decision in ('approved','rejected')),
  write_decided_at timestamptz,
  write_decided_by uuid references auth.users(id),
  reason text not null check (char_length(btrim(reason)) between 1 and 200),
  constraint support_sessions_sure check (expires_at > started_at
                                          and expires_at <= started_at + interval '2 hours'),
  constraint support_sessions_bitis check ((ended_at is null) = (ended_by is null)),
  constraint support_sessions_karar check (
    (write_decision is null) = (write_decided_at is null)
    and (write_decision is null) = (write_decided_by is null)
    and (write_decision is null or write_requested))
);
create unique index support_sessions_aktif_admin_idx
  on support_sessions (admin_id) where ended_at is null;        -- admin başına TEK açık satır
create unique index support_sessions_aktif_org_uidx
  on support_sessions (organization_id) where ended_at is null; -- org başına TEK açık satır
create index support_sessions_admin_baslangic_idx
  on support_sessions (admin_id, started_at desc);               -- 20/gün sayımı + geçmiş
```

**(REVİZYON 2026-08-26, G38 kapanış — Task 11B, final review I2):** `organization_id`
indeksi başlangıçta NON-UNIQUE'ti — okul kartı (§6.6) `data[0]` alarak yalnız BİR açık
oturumu gösteriyordu; iki farklı platform admin AYNI okula AYNI ANDA girebiliyordu (bu
bir spec BOŞLUĞUYDU). `support_sessions_aktif_org_idx` yerine partial **UNIQUE**
`support_sessions_aktif_org_uidx` kondu (migration `20260828220000_g38_org_tek_
oturum.sql`); `admin_start_support_session`'ın mevcut `exception when unique_violation
then raise exception 'cakisma'` sarmalı hem admin- hem org-uidx ihlalini AYNI hata
koduna çevirdiği için RPC gövdesi DEĞİŞMEDİ. Bedel (kabul): iki farklı platform admin
aynı okula aynı anda giremez. **Bilinen uç (kabul, AP5 adayı):** org-uidx yalnız
`ended_at is null` koşuludur; başka bir adminin süresi dolmuş ama henüz kapatılmamış
açık satırı, `expire_support_sessions` cron'unun **5 dakikalık penceresi** içinde yeni
bir denemeye `cakisma` verebilir (veri/güvenlik etkisi yok).

- Etkin mod: **yazma** = `write_decision = 'approved'` (yalnız `write_requested` iken
  mümkün — CHECK); `write_decision is distinct from 'approved'` = salt-okuma (karar
  bekleyen dahil). `reason` kısa gerekçe (okula gösterilir; audit diff'ine GİRMEZ).
- "Açık satır" (`ended_at is null`) ile "aktif oturum" (`ended_at is null and expires_at >
  now()`) farklı kümelerdir; aradaki fark = süresi dolmuş ama henüz kapatılmamış satır.
  `admin_start_support_session` bu satırları kendisi kapatır (§4) — partial unique index
  ham 23505 üretmez.
- RLS AÇIK; `support_sessions_select` `for select using (organization_id in (select
  public.current_org_ids()) and public.role_can(coalesce(public.current_role(organization_id),
  ''), 'org.settings'))` — okul kartı. Yazma policy'si YOK (tüm yazma DEFINER RPC).
  `mfa_aal2_kapisi` RESTRICTIVE policy'si elle (66 kör-taraması otomatik kapsar —
  dosya DEĞİŞTİRİLMEZ). `revoke all on table … from public, anon, authenticated` (68
  TRUNCATE kör-taraması) + `grant select to authenticated`. `service_role` grant YOK.
- **Değişmez (doğru ifade):** oturumu OLMAYAN platform admin bu tabloyu okuyamaz (doğrudan
  SELECT 0 satır); aktif oturumdaki admin enjeksiyon yoluyla YALNIZ hedef okulun satırlarını
  görür, başka org'ların satırlarını görmez (pgTAP iki negatif). Admin'in kendi oturumunu
  okuma kaynağı `get_my_support_session()`'dır.

### 3.6 Audit (katalog-ÖNCE)

- Mevcut: `support.session_started` — org = hedef, actor = admin, `ip = public.request_ip()`
  (RPC doğrudan PostgREST'ten çağrıldığı için doğal gelir), diff
  `{write_requested, expires_at}`; `support.session_ended` — diff `{ended_by, write_enabled}`
  (`write_enabled` = kararın 'approved' olup olmadığı), actor = bitiren (expired/incident
  dalında `auth.uid()` — cron için null).
- YENİ (`audit-actions.ts` + etiket sözlüğü exhaustive Record + §7.2c):
  `support.write_approved` / `support.write_rejected` — org = okul, actor = okul kullanıcısı,
  entity `support_session`, diff `{}` (oturum id `entity_id`'de). Kayıt türü etiketi
  `support_session: 'Destek oturumu'`.
- **Purge muafiyeti:** `purge_audit_log()` `and split_part(al.action, '.', 1) not in
  ('support', 'support_ticket')` alır — destek oturumu kanıtı (`legal/incident.md` Adım 2
  dayanağı) VE platformun kendi destek yazışma kaydı (`support_ticket.*`, G37) okulun
  `islem_kaydi` politikasıyla SİLİNMEZ (ikisi de platformun kaydıdır, okulun operasyonel verisi
  değil). **Aynı koşul `get_retention_summary`'nin `islem_kaydi_imha_bekleyen` alt sorgusuna
  da girer** (dosyadaki "eşik ifadesi purge ile BİREBİR aynı olmalı" sözleşmesi —
  `20260822130000_g26_erisim_log_saklama.sql`; iki fonksiyon yeni migration'da CREATE OR
  REPLACE). pgTAP (74'e assert): muaf iki önek purge sonrası durur, `child.created` gider,
  purge sonrası `imha_bekleyen = 0`.
- Oturum içi yazmalar için satır-bazlı EK audit YOK (§5.4 md.1'in "ek audit" hükmü bu
  kararla değiştirilir — §9): ilgili RPC'nin doğal satırı (actor = admin uuid) yazılır ve
  §7.1'in **oturum-korelasyon dalı** bu satırları (okulun operasyonel anahtarları dahil)
  platform denetim ekranında görünür kılar. Salt-okumadaki okuma yan-etkileri (`pii.viewed`,
  `health.viewed`, `data.exported`) da aynı dalla görünür.

### 3.7 Hata literalleri

- **YENİ:** `salt_okuma`, `destek_oturumu_yasak` — trigger/`raise exception` yolunda
  PostgREST **400** (`P0001`); EF yolunda `ERROR_STATUS` ile **403**.
- **Yeni bağlamda kullanılan mevcutlar:** `limit_asildi` (20/gün — okul tarafındaki
  "20 açık talep" metninden FARKLI metin), `cakisma` (aktif oturum zaten var),
  `gecersiz_durum` (bitmiş oturum / karar zaten verilmiş / yazma istenmemiş / hedef okulda
  gerçek üyelik var).
- **Mevcut:** `yetkisiz`, `gecersiz_girdi`, `bulunamadi`.

## 4. RPC katmanı (tümü `security definer set search_path = public`, üçlü revoke)

Platform kapısı = koşulsuz ilk satır (`if coalesce((select p.is_platform_admin from profiles p
where p.id = auth.uid()), false) <> true then raise exception 'yetkisiz'; end if;`).
**Gerçek-okul kapısı** (enjeksiyon-bağışık): `exists (select 1 from organization_members m
where m.user_id = auth.uid() and m.organization_id = v_org and m.status = 'active' and
m.role in ('owner','admin')) and not coalesce((select p.is_platform_admin from profiles p
where p.id = auth.uid()), false)` — `current_role()` KULLANILMAZ (enjeksiyon admin'e 'owner'
verir) ve platform admin hedef okulda GERÇEK üye olsa bile onaylayan taraf OLAMAZ.

| RPC | Kapı | Davranış |
|---|---|---|
| `admin_start_support_session(p_org uuid, p_write_requested boolean, p_reason text) → jsonb {id, expires_at}` | platform → `gecersiz_girdi` (org null, reason 1-200 dışı) → `bulunamadi` → hedef okulda aktif gerçek üyelik var `gecersiz_durum` → aktif oturum var `cakisma` → kayan 24 saat sayımı (`started_at > now() - interval '24 hours'`, bitmiş satırlar DAHİL) ≥ 20 → `limit_asildi` → **kendi süresi dolmuş açık satırlarını kapat** (`with kapanan as (update … where admin_id = auth.uid() and ended_at is null and expires_at <= now() returning …) insert into audit_log … from kapanan` — tek ifade, cron'la yarışta çift `session_ended` yazılmaz) | insert (`expires_at = now() + interval '2 hours'`; `now()` — `clock_timestamp()` DEĞİL, CHECK sınırı) `exception when unique_violation then raise exception 'cakisma'` sarmalı; audit `session_started` |
| `end_support_session(p_id uuid) → void` | `bulunamadi` → yetki: `admin_id = auth.uid()` (`ended_by='admin'`) VEYA gerçek-okul kapısı (`'school'`) yoksa `yetkisiz` → bitmiş `gecersiz_durum` | `for update`; `ended_at = now()`; audit `session_ended` |
| `decide_support_write(p_id uuid, p_approve boolean) → void` | `bulunamadi` → gerçek-okul kapısı yoksa `yetkisiz` → aktif değil / `write_requested=false` / karar var → `gecersiz_durum` | `for update`; karar + `decided_at/by`; audit `write_approved`/`write_rejected` |
| `get_my_support_session() → jsonb` (null = yok) | platform (bayraksız → `yetkisiz`) | aktif oturum: `{id, organization_id, okul_ad, logo_url, started_at, expires_at, salt_okuma, write_requested, write_decision, reason}`; `salt_okuma = (write_decision is distinct from 'approved')` |
| `ef_rol_baglami(p_org uuid) → jsonb {role, kaynak, salt_okuma}` | `p_org` null → `gecersiz_girdi`; **MFA kapısı**: DEFINER olduğu için `mfa_aal2_kapisi`'ne tabi değildir — aynı ifade (`coalesce((select auth.jwt()->>'aal'),'aal1') = 'aal2' or not (select public.mfa_dogrulanmis_faktor_var())`) gövdede tekrarlanır, sağlanmazsa rol YOK (EF'lerin eski RLS-yolu davranışı korunur); boş → `{role:null, kaynak:null, salt_okuma:false}` | üyelik varsa `{role, 'uyelik', false}`; yoksa aktif oturum (+bayrak) varsa `{'owner', 'destek', <salt>}`; §5 EF yardımcısı için tek round-trip |
| `admin_end_all_support_sessions() → integer` | platform | tüm aktif oturumlar `ended_by='incident'`, her biri için audit; sayı döner (`legal/incident.md` Adım 2 gerçek olur) |
| `expire_support_sessions() → integer` | yalnız `service_role` (üçlü revoke) | `expires_at <= now() and ended_at is null` → `'expired'` + audit (actor null); `cron.schedule('expire-support-sessions','*/5 * * * *', …)` idempotent unschedule bloğuyla (boş slot; mevcut 8 iş saat-bazlı) |
| `admin_set_org_status` (CREATE OR REPLACE) | mevcut kapılar + **aktif destek oturumu varsa `destek_oturumu_yasak`** | `organizations` kara listede olmadığından `status` yazan tek yol burada kilitlenir |
| `open_support_ticket` / `reply_support_ticket` / `close_support_ticket` / `mark_support_ticket_read` (CREATE OR REPLACE, G37) | mevcut kapılar + **çağıranın bu org'da aktif destek oturumu varsa `destek_oturumu_yasak`** | oturumdaki admin (enjekte owner) okul adına talep açamaz/yanıtlayamaz; `support_tickets` trigger istisnasının bedeli burada ödenir. Aynı kural `manage-support` EF'inin okul dalında (`request-upload`/`finalize` — §5): oturumdaki admin okul adına ek YÜKLEYEMEZ (her iki modda `destek_oturumu_yasak`) |
| `purge_audit_log` / `get_retention_summary` (CREATE OR REPLACE, G26) | değişmez | §3.6 muafiyet koşulu iki gövdede birebir |
| `get_pending_counts` 4. genişleme | mevcut owner/admin dalı (8 → **9** anahtar) | `'destek_yazma_onayi'` = org'da `write_requested and write_decision is null and ended_at is null and expires_at > now()` satır sayısı |

Oturum süresi SABİT 2 saat (parametre yok). 20/gün sayımı **kayan** 24 saat penceresidir
(`rate_limits`'in sabit-pencere semantiğinden bilinçli sapma; süre tavanı değil, açılış
sayısıdır — §9 §8.9 revizyonu). Hata → metin eşlemesi `features/support-session/messages.ts`
`mapSupportSessionError` (§6.7).

## 5. Edge Function katmanı — `_shared/rol.ts`

```ts
export interface RolBaglami { role: Role | null; kaynak: 'uyelik' | 'destek' | null; saltOkuma: boolean }
export async function resolveRole(userClient: SupabaseClient, organizationId: string): Promise<RolBaglami>
// tek round-trip: userClient.rpc('ef_rol_baglami', { p_org: organizationId })
```
- `userId` parametresi kaldırılır (RPC `auth.uid()` kullanır). Dokunuş envanteri (**24**;
  plan incelemesi 2026-08-26 ile düzeltildi): 9 yerel `resolveRole` kopyası, mevcut çağrı
  noktası **17** — `manage-attendance-alerts` 1, `manage-bulletin-photos` 3,
  `manage-child-documents` 2, `manage-driver-documents` 2, `manage-guardian-documents` 2,
  `manage-media` 3, `manage-mfa` 1 (yalnız `admin-reset`), `manage-payment-receipts` 1,
  `manage-support` 2 (okul dalı) — + `ai-assistant`'ın kendi adlı yardımcısı
  `fetchActiveRole` **4** çağrı (aynı yardımcıya taşınır; `yetkisiz` 401 sözleşmesi
  korunur; dört handler'ın artık kullanılmayan `userId` parametresi düşer) +
  **`lottery-report`** 1 YENİ çağrı (üst-düzey catch'i olmadığından çağrı yerinde
  sarılır) + `manage-payment-receipts` `request-upload`/`finalize` 2 YENİ çağrı (bugün rol
  okumuyorlar; yazma sınıfı oldukları için fail-closed kesme zorunlu) (bugün rol okumaz, "Kalıp B";
  `organization_id` istek gövdesinden gelir — çağrı yalnız oturum farkındalığı içindir,
  yetki kapısı DEĞİLDİR, RLS kapısı korunur). `role === null` → EF mevcut `yetkisiz` dalı.
- **Salt-okuma kesme kuralı = ALLOW-LIST (fail-closed), org-kapsamlı aksiyonlarda:**
  `kaynak === 'destek' && saltOkuma` iken yalnız okuma sınıfı geçer — `sign-view` (6 yükleyici
  EF + `manage-support` okul dalı) ve `sign-letter-url` (`manage-attendance-alerts`);
  **adı ne olursa olsun diğer her org-kapsamlı aksiyon** (`request-upload`, `finalize`,
  adlandırılmamış fall-through `delete`, `ai-assistant`'ın tüm aksiyonları — Gemini
  çağrısından ÖNCE, okulun `assistant:{org}` kotası yanmaz —, `generate-letter`/`send-sms`,
  `lottery-report` üretimi) `salt_okuma` alır. `manage-mfa`'nın kullanıcı-kapsamlı aksiyonları
  (`verify`, `recovery-*`) org taşımadığından yardımcıya uğramaz, kesilmez (aal2 adımı
  kilitlenmez). Yazma modunda geçer; DB tarafında trigger kara listeyi yine uygular.
- **Abonelik kapısı muafiyeti:** `kaynak === 'destek'` iken EF'lerdeki `hasActiveSubscription`
  / `commonGate` abonelik kontrolü ATLANIR (süresi dolmuş okulda `sign-view` bile
  `abonelik_yok` almasın — §6.2 kararının EF karşılığı; okul RPC'lerinin ÜÇ KAPI'sı ayrı,
  o yol `abonelik_yok` vermeye devam eder ve salt-okumada zaten yazma yoktur). **(REVİZYON
  2026-08-26, G38 kapanış — Task 11B, final review M3):** bu muafiyet `ai-assistant`'ta
  Task 6'nın ilk sürümünde EKSİKTİ (kendi `checkAiSubscriptionGate` çağrısı
  `abonelikKapisiAtlanirMi`'yi hiç kullanmıyordu — yazma modunda süresi dolmuş okulda
  `402` alınabiliyordu); final düzeltme dalgasında dört handler'a AYRI bir sarmal eklendi:
  `abonelikKapisiAtlanirMi(baglam)` true ise sabit `DESTEK_AI_GUNLUK_LIMIT = 20` günlük
  tavanı kullanılır, değilse normal `checkAiSubscriptionGate` yolu işler.
- **Her iki modda kesilen (kara liste sınıfı):** `manage-mfa` `admin-reset` (okul kurucusunun
  2FA'sını kaldırmak hesap güvenliği kontrolüdür; `replace_mfa_recovery_codes` service_role
  → trigger kör) ve `manage-support` okul dalı `request-upload`/`finalize` (oturumdaki
  admin okul adına ek yükleyemez — §4'teki 4 okul RPC kapısıyla tutarlı;
  `finalize_support_attachment_row` service_role → trigger kör) → `destek_oturumu_yasak`.
  Not: `manage-support`'ta `isPlatformAdmin` yalnız `sign-view`'de vardır (yükleme için
  platform dalı YOKTUR — bugün platform admin talebe ek yükleyemez; bu spec o yolu AÇMAZ).
  **`admin-reset`'in KENDİ aal2 gereksinimi bu kesmeden BAĞIMSIZDIR (REVİZYON 2026-08-26,
  G38 kapanış — Task 11B, ledger Task 6/final review):** Task 6'nın ilk sürümü EF içine
  AÇIK bir `decodeJwtAal !== 'aal2'` kontrolü eklemişti — bu, MFA'sı olmayan bir yöneticiyi
  de kilitliyordu (G32'den beri MFA isteğe bağlı) ve G38-öncesi tabana göre bir
  SIKILAŞTIRMAYDI; final düzeltme dalgasında KALDIRILDI. Bugünkü aal2 kuralı yalnız
  `ef_rol_baglami`nin DEFINER gövdesindeki `mfa_aal2_kapisi` kopyasından gelir (§4 tablosu)
  — G38-öncesi (RLS-dolaylı) davranışla BİREBİR aynı taban. "`admin-reset` için aal2
  DOĞRUDAN zorunlu olsun mu" ürün davranışını sessizce daraltmayan, AÇIK bir ürün kararı
  olarak kullanıcıya bırakılmıştır (`docs/audit/38-destek-oturumu.md` §6d).
- Hata haritası: iki literal `_shared/hata-kodlari.ts`'te sabit; `ERROR_STATUS` haritası
  taşıyan **15** EF'e `salt_okuma: 403`, `destek_oturumu_yasak: 403` (mesaj→kod eşlemesi
  yalnız 8'inde var — `manage-child`, `manage-fees`, `manage-staff`, `manage-lottery`,
  `manage-payment-receipts`, `manage-support`, `platform-admin`, `public-prereg` — trigger
  hatası bu yollardan istemciye 403 taşınır; diğer 7'sinde yayılım biçimsel tekdüzelik için
  yazılır ve inert olduğu yorumda belirtilir) + `accept-invite`/`create-organization`'ın
  `known` dizileri + `manage-lottery` `errorResult`; `ai-assistant` doğrudan
  `json(403, { error })`. `includes` sırası: iki yeni literalin mevcutlarla
  alt-dize çakışması yok.
- `ef-cors-guard` EF sayısı 21 sabit (yeni EF yok). EF dumanı matrisi 11 EF × (okuma geçer /
  süresi dolmuş okulda `sign-view` geçer / salt-okumada yazma 403 / tanınmayan aksiyon 403 /
  yazma modunda geçer / `admin-reset` + support yükleme her iki modda 403) + `manage-child`,
  `manage-fees`, `accept-invite` üzerinden trigger hatasının 403 olarak taşınması — §8.1.

## 6. Frontend

### 6.1 Org bağlamı — sanal üyelik (`hooks/use-organization.tsx`)

- `Membership` +`destekOturumu?: { id: string; bitis: string; saltOkuma: boolean;
  yazmaIstendi: boolean; yazmaKarari: 'approved' | 'rejected' | null; gerekce: string }`
  (`okulAd` ayrıca TAŞINMAZ — `organization.name` tek kaynak).
- **Tek sahip hook `useDestekOturumu()`** (`features/support-session/use-destek-oturumu.ts`,
  yaprak: `supabase` + `@tanstack/react-query` + kendi api'si): queryKey
  `['platform-admin', 'self-session', userId]` (literal — `platformAdminKeys` eager tarafa
  İTHAL EDİLMEZ, guards.tsx kararı), `queryFn` `get_my_support_session()`, `yetkisiz` →
  `null` (bayraksız kullanıcı için sessiz), `refetchInterval: 30_000`. **`enabled`** hook'a
  parametre olarak gelir ve ÜYELİK SORGUSU ÇÖZÜLDÜKTEN SONRA değerlendirilir:
  `uyelikQuery.isSuccess && (memberships.length === 0 || localStorage['anaokulu.destek-oturumu']
  === '1' || queryClient.getQueryData(['platform-admin','self',userId]) === true)` —
  (i) pending penceresinde `memberships` `[]` olduğu için erken tetiklenmez (her kullanıcıya
  +1 RPC ve açılış gecikmesi olmaz); (ii) işaret oturum başlatma dialogunda yazılır, bitişte
  silinir; sahte işaret yalnız bir `yetkisiz` RPC'ye mal olur; (iii) `RequirePlatformAdmin`'in
  ısıttığı önbellek girdisi (aynı literal anahtar; `guards.tsx`'teki anahtar+fetcher yaprak
  modül `hooks/use-platform-admin-self.ts`'e taşınır, guards oradan tüketir — döngüsel import
  yok) işaretsiz durumda da `/admin`'den gelen admin'i yakalar. `enabled` false iken hook
  `null` döner (`enabled ? query.data : null` — önbellekte kalan eski veri "donmuş şerit"
  üretmez). AdminShell `RequirePlatformAdmin` altında olduğundan orada `enabled` her zaman
  true. Sonuç: üyelikli okul kullanıcıları için **ek istek SIFIR** (vitest: mock çağrı sayacı
  0); org'suz kullanıcı (onboarding öncesi) tek `yetkisiz` RPC. **Kabul edilen boşluk:**
  üyelikli platform admin, işareti olmayan yeni tarayıcıda okul kabuğunu açarsa şerit
  görünmez; yazma denemesi `salt_okuma` toast'ı alır ve toast "Panelden kapat" bağlantısıyla
  `/admin`'e götürür (AdminShell şeridi her zaman çalışır). `use-organization` ve iki kabuk
  aynı hook'u tüketir (queryKey/queryFn tek yerde).
- `use-organization` birleştirme: `sanalUyelik` varsa `organization` memo'su **find'dan ÖNCE
  kısa devre** eder (`if (sanalUyelik) return sanalUyelik;`) — bayat localStorage'daki kendi
  okulu kazanamaz; `memberships` = `[sanalUyelik, ...gercekler]`; `setActiveOrganization`
  oturum varken no-op (localStorage'a yazmaz). `status` türetimi zinciri kapsar:
  `sessionStatus === 'authenticated' && (uyelikQuery.isPending || (oturumSorgusuEtkin &&
  oturumQuery.isPending))` → `'loading'` (`oturumSorgusuEtkin` yukarıdaki `enabled` ile aynı
  ifade — üyelikli kullanıcıda false, gecikme yok) — `RequireOrg` oturum çözülmeden
  `/no-organization`'a YÖNLENDİRMEZ (F5 / yeni sekme regresyon testi).
- **Oturum bitişi yan etkileri (REVİZYON 2026-08-26, G38 kapanış — Task 11B, ledger Task
  8 ruling):** ilk tasarım bu etkinin sahibini şerit bileşeni sayıyordu; UYGULAMA farklı
  bir sahiplikle kapandı çünkü üyeliksiz platform admin için oturum bitince şerit ağaçtan
  ATILIYOR ve kapanış effect'i hiç koşmuyordu (final review I1'in bulduğu boşluk). Gerçek
  sahiplik: `useDestekOturumu`'nun "vardı → yok" geçişini **`use-organization`** hook'u
  izler (router dışı, "vardı → yok" geçişini kendisi takip eder) — `localStorage`
  (`anaokulu.aktif-org-id`, `active_location:<orgId>`, `anaokulu.destek-oturumu`) temizliği
  + invalidate'ler ORADA çalışır; **şerit bileşeni yalnız `navigate` çağırır**. Bunu
  mümkün kılan ikinci değişiklik: **`RequireOrg`** artık üyelik boşken
  `usePlatformAdminSelf(userId)`e bakar — sorgu `pending` iken `loading`, bayrak `true`
  VE sorgu hatasız (**`!isError &&`** koşulu, `RequirePlatformAdmin`'in kendi fail-closed
  duruşuyla tutarlı) ise **`/admin`**'e yönlendirir (org'suz platform admin artık
  `/no-organization` GÖRMEZ), sorgu hata verirse `/no-organization`'da kalır (fail-closed).
  Sonuç: üyeliksiz bir platform admin oturumu okul kabuğundan kapatınca **`/admin`**'e
  iner (org detayına DEĞİL — kabul edilen davranış), F5 de aynı yere düşer. Aynı mekanizma
  üç yolu kapsar: "Oturumu kapat", okulun kapatması/süre dolumu (poll null döner), istemci
  saatine göre `bitis` geçmesi. Realtime kanalları rota bileşenlerinin unmount'uyla kapanır
  (yönlendirme okul rotasını düşürür).
- **Çıkış (logout):** Topbar/AdminShell çıkış akışı, aktif oturum varsa `signOut`'tan önce
  best-effort `end_support_session` çağırır (başarısızsa yine çıkar; cron 2 saatte kapatır).
- **Çoklu sekme:** her sekme kendi 30 sn poll'unu taşır; bir sekmede kapatma diğerinde
  ≤ 30 sn gecikir (kabul; `storage` olayı dinlenmez — §10).
- `usePermission` DOKUNULMAZ. Salt-okumada yazma denemeleri DB'den `salt_okuma` döner;
  `MutationCache.onError` **`providers.tsx`'te** kurulur (`createQueryClient({ mutationCache })`
  — `lib/` yaprak kalır, `features/` ithal etmez): hata mesajı `salt_okuma` ya da
  `destek_oturumu_yasak` içeriyorsa TEK sonner toast (`SUPPORT_SESSION_METIN.hatalar.*`;
  `salt_okuma` toast'ı "Panelden kapat" eylemiyle `/admin`'e gider).
  Feature'ların kendi `onError` toast'ları ('bilinmeyen') bastırılmaz — küçük çift-toast
  KABUL (spec kaydı). Sonner zaten eager (auth-layout) — entry bütçesi etkilenmez.
  Mesajın ulaşması feature api'lerinin `throw new Error(error.message)` kalıbına bağlıdır;
  EF yolu `edgeErrorCode` kodu döndürür (uyumlu). Plan, mesajı normalize eden yazma
  yollarını (varsa) tarar.

### 6.2 Guards

- `RequireActiveSubscription`: `organization?.destekOturumu` varsa `<Outlet/>` (süresi dolmuş
  okula destek verilebilmeli — G37'nin "abonelik-muaf destek" kararıyla aynı gerekçe).
- `RequireStaff`/`RequireNotAccounting`: owner geçer, değişiklik yok. `/admin/*` ağacı
  değişmez; admin oturumdayken `/admin`'e şerit üzerindeki "Panele dön" bağlantısıyla gider
  (AppShell'de `/admin`'e başka bağlantı yok).

### 6.3 Şerit `DestekOturumuSeridi` (`components/layout/destek-oturumu-seridi.tsx`)

- Yeni `ui/` primitifi YOK — `TrialBanner` kalıbı (`role="status"`, `data-print-hidden`,
  tam genişlik, `bg-semantic-danger-bg text-semantic-danger border-b border-semantic-danger/30`,
  `flex flex-wrap`; 375 px'te okul adı `truncate`, düğme ikinci satıra sarar).
- İçerik: "Destek oturumu · Okul: {ad} · {mod} · Bitiş {SS:DD} ({kalan} dk)" — kalan süre
  30 sn'de bir yenilenir (istemci saati; `bitis` geçince §6.1 effect'i kapanışı tetikler);
  mod: `Salt-okuma` / `Düzenleme açık` / `Düzenleme onayı bekleniyor` / `Düzenleme
  reddedildi`; salt-okumada ek not "Kayıt değiştirilemez; tüm kayıtlar görüntülenebilir."
  Düğmeler: **"Oturumu kapat"** (`secondary` `sm`; ConfirmDialog onay etiketi 'Evet, kapat'
  — G37 dersi) ve AppShell'de **"Panele dön"** (`/admin`), AdminShell'de **"Okula git"** (`/`).
  Saat biçimi `features/support/zaman.ts`'e eklenen `formatDestekSaati(iso)` ("SS:DD",
  aynı `formatToParts` kalıbı — üçüncü kopya açılmaz).
- **4 durum:** sorgu pending → şerit yok ama `RequireOrg` zaten `loading` (§6.1); sorgu
  HATA → şerit yine çizilir: "Destek oturumu durumu alınamadı · Yenile" (fail-visible;
  `TrialBanner`'ın sessiz `null` kalıbı bu bileşende KULLANILMAZ); veri null → çizilmez.
- **İki kabukta da** mount: `AppShell` (`TrialBanner`'ın ÜSTÜNDE) ve `AdminShell` (`<header>`
  ile `<main>` arası). AdminShell'in "org-bağımlı parça YOK" beyanı tek istisnayla revize:
  şerit `useOrganization` değil `useDestekOturumu()` kullanır (org bağımlılığı eklenmez).
  `admin-shell.test.tsx` `SessionProvider` (mock) ile güncellenir.
- Bundle: iki kabuk da lazy; eager tarafa `use-organization` + `providers.tsx` dokunuşu
  ölçülür (bugünkü marj 228.77 → 260).

### 6.4 Sidebar kimliği

`sidebar.tsx`: `organization.destekOturumu` varsa `RoleBadge` yerine `ROZET_BICIM` +
`bg-accent-purple-bg text-accent-purple` accent pili **"Platform Desteği"** (Kurucu rozetiyle
aynı renk ailesi — ayrım metinden; kimlik etiketi semantic tone almaz, §9). `notification-bell`:
`destekOturumu` varken `destek_yazma_onayi` satırı gizlenir (admin kendi isteğini görmez).

### 6.5 Panel — oturum başlatma

- `/admin/organizations/:id` `PageHeader.actions` 5. düğme **"Destek oturumu"**; `PageHeader`
  eylem kapsayıcısına `flex-wrap` eklenir (375 px taşması). Veri kaynağı `useDestekOturumu()`:
  bu okulda aktif → **"Okula git"** (`/`); başka okulda aktif → düğme devre dışı + yanında
  görünür metin "Önce açık destek oturumunu kapat" (tooltip disabled düğmede tetiklenmez);
  yok → dialog. Aynı hook'la mevcut 4 düğme (Uzat / Paket Değiştir / Özellikler / Askıya Al)
  aktif oturum varken devre dışı + aynı metin (§3.1 kara listesi).
- `OturumBaslatDialog`: gerekçe `Textarea` (zorunlu, ≤200, sayaç), `Checkbox` "Düzenleme
  izni isteyeceğim (okul onaylamalı)", bilgi satırları "Süre: 2 saat · Salt-okuma · Okul
  oturumu görür ve kapatabilir · **Bu oturumda platform ekibi okulun tüm kayıtlarını —
  gizli bilgiler ve dışa aktarma dahil — görüntüleyebilir; işlem kaydına yazılır**".
  Gönderim pending'de düğme devre dışı (çift gönderim ayrıca `cakisma` ile kesilir).
  **Başarı yolu (REVİZYON 2026-08-26, G38 kapanış — Task 11B, final düzeltme dalgası
  I5):** `localStorage['anaokulu.destek-oturumu']='1'` işareti `try/catch` içinde yazılır
  (private mod/kota sessizce yutulur, akış sürer) → `await queryClient.refetchQueries({
  queryKey: supportSessionKeys.self(userId), exact: true })` (oturum sorgusunun cache'e
  GERÇEKTEN girmesi beklenir — ilk tasarımdaki `invalidateQueries` sırası bir yarış
  barındırıyordu: üyelik sorgusu henüz çözülmeden `/` değerlendirilip `RequireOrg`
  kullanıcıyı geri `/admin`'e atabiliyordu) → ardından üyelik anahtarını invalidate et →
  `navigate('/')`. Hatalar `mapSupportSessionError`.
- teknik-mimari §11.1 #38 rotası → **dialog + AppShell** (ayrı rota YOK). `/admin/organizations`
  liste ekranına oturum göstergesi EKLENMEZ (§10).

### 6.6 Okul tarafı — `/settings/support` "Platform desteği" kartı

- Sayfanın ÜSTÜNE `PlatformDestekKarti` (`features/support-session/components/`): sorgu
  `supabase.from('support_sessions').select(…).is('ended_at', null)` (RLS) + istemci
  süzgeci `expires_at > now` (süresi dolmuş satır 5 dakikaya kadar hayalet kart göstermesin),
  `queryKey ['org', orgId, 'support-session']`, `refetchInterval: 30_000`.
- **4 durum:** pending → `Skeleton` satırı; hata → kart içinde "Destek oturumu bilgisi
  alınamadı · Tekrar dene" (kart KAYBOLMAZ — şeffaflık K7); aktif satır yok → kart render
  edilmez; aktif → içerik.
- İçerik: "Platform desteği okulunuzu görüntülüyor" · başlangıç/bitiş (`formatDestekZamani`)
  · mod rozeti (`Badge` `warning` salt-okuma / `danger` düzenleme açık — DURUM bildirir,
  semantic tone meşru) · gerekçe · destek personelinin kimliği GÖSTERİLMEZ (okul için
  "Platform desteği" yeterli; e-posta sızdırılmaz) · bilgilendirme satırı "Salt-okumada da
  tüm kayıtlar görüntülenebilir." · **yazma isteği bekliyorsa** "Düzenleme izni ver"
  (ConfirmDialog 'Evet, izin ver') / "Reddet" · her durumda **"Oturumu sonlandır"**
  (ConfirmDialog 'Evet, sonlandır', `danger` — repoda `destructive` varyantı YOK,
  REVİZYON 2026-08-27 Task 6B fix 1). Sorgu kolon listesi SABİT: `id,
  organization_id, started_at, expires_at, write_requested, write_decision, reason`
  (`admin_id` istemciye İNMEZ). `organization.destekOturumu` doluyken (kartı gören oturumdaki
  admin) onay/ret düğmeleri gizlenir ve sayfanın "Yeni talep / Yanıtla / Kapat" düğmeleri
  devre dışı + `panel.onceKapat` metni (§4'ün 4 RPC kapısı UI'da görünür olsun).
- Zil: `destek_yazma_onayi` satırı → "Platform desteği düzenleme izni istiyor" →
  `/settings/support`. `PendingCounts.destek_yazma_onayi?`.

### 6.7 i18n envanteri (AP4-1; anahtar adları bağlayıcı, metinler plan'da aynen)

`features/support-session/messages.ts` `SUPPORT_SESSION_METIN`:
`serit.{baslik, okul, mod: {saltOkuma, yazmaAcik, onayBekleniyor, reddedildi}, bitis(saat, kalanDk),
saltOkumaNotu, kapat, paneleDon, okulaGit, hata, yenile}` · `kapatOnay.{baslik, aciklama,
onayla: 'Evet, kapat'}` · `pil.platformDestegi` · `dialog.{baslik(okulAd), gerekce,
gerekceSayac(uzunluk, tavan), yazmaIste, bilgi: {sure, mod, okulGorur, gizlilik}, baslat,
iptal}` · `panel.{destekOturumu, onceKapat, okulaGit, paneldenKapat}` · `kart.{baslik,
baslangic, bitis, gerekce, gizlilikNotu, izinVer, reddet, sonlandir, izinOnay: {baslik,
aciklama, onayla: 'Evet, izin ver'}, sonlandirOnay: {baslik, aciklama, onayla: 'Evet,
sonlandır'}, hata, tekrarDene}` (ConfirmDialog `description` zorunlu prop — `aciklama`
anahtarları bu yüzden; plan incelemesi 2026-08-26) · `hatalar.{salt_okuma, destek_oturumu_yasak,
limit_asildi, cakisma, gecersiz_durum, bulunamadi, gecersiz_girdi, yetkisiz, bilinmeyen}` +
`mapSupportSessionError(e: unknown): string` (`.includes` sırası: `destek_oturumu_yasak`,
`salt_okuma`, `limit_asildi`, `cakisma`, `gecersiz_durum`, `bulunamadi`, `gecersiz_girdi`,
`yetkisiz`). `layout/messages.ts` `destekYazmaOnayi`. `privacy/audit-etiketleri.ts`
(AP4-1'de yerinde; AP4-2 taşır) +2 etiket + `support_session`.

**AP4-2 i18n (`features/platform-admin/messages.ts`):** `kabuk.denetim` · `denetim.{baslik,
aciklama, filtre: {kapsam, kapsamTumu, kapsamPlatform, islem, islemTumu, baslangic, bitis},
sutun: {tarih, okul, islem, yapan, kayitTuru, ip}, platformSatiri, oturumPili, dahaFazla,
bos, hata, yetkisiz, tumunuKapat: {dugme, baslik, aciklama, onayla: 'Evet, tümünü kapat',
sonuc(n), sifir}}` · `detay.sekmeler.kullanim` · `kullanim.{sonGiris, sonIslem, cocukLimit,
son30g: {baslik, yoklamaGunu, gunlukRapor, duyuru, fatura, destekTalebi}, hic}` ·
`mapPlatformAdminError` mevcut (yeni kod yok — `admin_list_audit`/`admin_get_org_usage`
yalnız `yetkisiz`/`gecersiz_girdi`/`bulunamadi`). `features/audit/etiketler.ts` yerel yedek
`kayitTuruBilinmiyor`.

### 6.8 Dosya yerleşimi ve plan sınırları

**AP4-1 (G38):** `apps/web/src/features/support-session/{api.ts, messages.ts,
use-destek-oturumu.ts, components/{oturum-baslat-dialog.tsx, platform-destek-karti.tsx}}` ·
`components/layout/destek-oturumu-seridi.tsx` · değişen: `hooks/use-organization.tsx`,
`routes/guards.tsx`, `providers.tsx`, `lib/query.ts` (mutationCache parametresi),
`hooks/use-platform-admin-self.ts` (YENİ yaprak: anahtar + fetcher, guards.tsx'ten taşınır),
`components/layout/{app-shell,admin-shell,sidebar,topbar,notification-bell}.tsx` +
`layout/messages.ts`, `components/ui/page-header.tsx` (`flex-wrap`),
`routes/admin/organizations/detail.tsx` (5. düğme + 4 düğme devre dışı kuralı),
`routes/settings/support.tsx` (kart + düğme devre dışı), `features/support/zaman.ts`
(+`formatDestekSaati`), `features/notifications/api.ts`, `packages/shared/src/audit-actions.ts`
(+2), `features/privacy/audit-etiketleri.ts` (+2, +entity), `supabase/functions/_shared/rol.ts`
+ `_shared/hata-kodlari.ts` (YENİ) + 11 EF (21 çağrı noktası) + 16 EF `ERROR_STATUS` +
`manage-lottery` `errorResult`, migration'lar: şema + enjeksiyon + trigger/storage +
`organizations` kolon kilidi + oturum RPC'leri + G37 4 okul RPC + `admin_set_org_status` +
G26 `purge_audit_log`/`get_retention_summary` + `get_pending_counts` + cron;
`apps/web/tests/features/kart-basligi-paritesi.test.ts` (glob + `support-session/components`),
`apps/web/tests/components/admin-shell.test.tsx`.

**AP4-2 (G39):** `routes/admin/audit.tsx` (YENİ), `features/platform-admin/components/{audit-listesi.tsx,
kullanim-sekmesi.tsx, limitli-sayi-karti.tsx}` (son ikisi detail.tsx'ten çıkarılır/yeni),
`features/audit/etiketler.ts` (YENİ yaprak — §7.2), `features/privacy/audit-etiketleri.ts`
(yeni modüle yönlendirme), `features/platform-admin/{api.ts, messages.ts}`,
`components/layout/admin-shell.tsx` (nav 6. öğe), `routes/admin/organizations/detail.tsx`
(5. sekme + `islemGecmisi` bileşen değişimi), `packages/shared/src/audit-actions.ts`
(`PLATFORM_AUDIT_ACTIONS`), `apps/web/tests/shared/platform-audit-actions.test.ts` (YENİ),
`supabase/functions/platform-admin/index.ts` (`list_audit` silinir).

**Ortak dosyalar (sıra AP4-1 → AP4-2, çakışma değil; kartların KAPSAM bölümüne yazılır):**
`admin-shell.tsx`, `routes/admin/organizations/detail.tsx`, `packages/shared/src/audit-actions.ts`,
`features/privacy/audit-etiketleri.ts`, `features/platform-admin/messages.ts`.

## 7. AP4-2 — Denetim görüntüleyici + kullanım kartı

### 7.1 `admin_list_audit(p jsonb) → table` (YENİ; `get_audit_entries` kalıbı)

- Girdi (`p`): `kapsam text` (`'tumu'` | `'platform'` = yalnız `organization_id is null` |
  `'okul'` = `organization_id` zorunlu), `organization_id`, `islem` (tek aksiyon; null = süzgeç
  yok), `baslangic`/`bitis` (date), `imlec` (bigint). Cast-sarma dörtlüsü → `gecersiz_girdi`;
  `baslangic > bitis` → `gecersiz_girdi`; `p is null` / `kapsam` geçersiz / `'okul'` iken org
  null → `gecersiz_girdi`. Kapı: platform koşulsuz ilk satır. ÜÇ KAPI yok.
- **Görünürlük = iki dalın birleşimi — `OR` DEĞİL, `UNION` (indeks kullanılabilsin):**
  ```sql
  where al.id in (
    select a1.id from audit_log a1
     where a1.action = any(public.admin_audit_actions()) and <kapsam/org/islem/tarih/imlec>
    union
    select a2.id from audit_log a2
      join support_sessions s on s.admin_id = a2.actor_id and s.organization_id = a2.organization_id
     where a2.created_at between s.started_at and coalesce(s.ended_at, s.expires_at)
       and <kapsam/org/islem/tarih/imlec>)
  ```
  1. kapalı izin listesi dalı — `(action, id desc)` indeksi;
  2. **oturum-korelasyon dalı** — platform operatörünün oturum penceresinde o okulda yaptığı
     HER eylem (okulun operasyonel anahtarları dahil) görünür; `support_sessions` üzerine
     **tam** `(admin_id, organization_id, started_at)` indeksi (partial org indeksi bitmiş
     oturumları kapsamaz). K6'nın ilkesi korunur (okulun kendi kullanıcılarının eylemleri
     görünmez), platformun kendi operatörü izlenebilir olur (`legal/incident.md` kanıt yüzeyi).
     (Korelasyonlu `EXISTS … OR …` biçimi semi-join'e çevrilemez ve her iki indeksi de
     kullanılamaz kılardı — bilinçli olarak `UNION`.)
  `islem` verildiyse her iki dalda `action = v_islem` (liste dışı değer → boş küme, hata değil).
- Dönüş: `id bigint, created_at timestamptz, organization_id uuid, okul_ad text` (NULL org →
  null; ekran "Platform"), `action text, entity_type text, entity_id uuid, aktor_email text`
  (bugünkü `admin_list_org_audit` duruşu korunur), `destek_oturumu_id uuid` (korelasyon
  dalından; null = oturum dışı — rozet BUNDAN türetilir, bugünkü bayraktan DEĞİL: tarihsel
  doğruluk), `ip inet` (**REVİZYON 2026-08-27 — Task 6B, I-2 güvenlik düzeltmesi:** yalnız
  `destek_oturumu_id is not null` YA DA aktör platform operatörü olan satırlarda dolu;
  `organization_id is null` ÖLÇÜT DEĞİLDİR — `audit_log.organization_id` FK'si `on delete
  set null` olduğundan silinmiş bir okulun personel satırları da org-NULL'a düşer, eski
  ölçüt onların IP'sini platforma açardı; okul kullanıcısının aktör olduğu satırlarda NULL
  — okul personelinin IP'si platforma açılmaz), `daha_var boolean`. **`diff` DÖNMEZ**
  (ekranda gösterilmiyor;
  korelasyon dalının `child.*`/`health.*` diff'leri ağ yanıtına bile inmez) ve `aktor_ad`
  DÖNMEZ (yeni PII açmamak için; e-posta bugün zaten dönüyor).
- Sayfalama: `limit 51` sondası + `id desc` imleci (`id < v_imlec`, her dalda), dış `limit 50`.
- **İzin listesi tek kaynak:** `public.admin_audit_actions() returns text[] language sql
  immutable` — `subscription.extended · subscription.plan_changed · subscription.upgrade_requested ·
  org.suspended · org.reactivated · feature.override_changed · subscription_request.created ·
  subscription_request.resolved · support_ticket.opened · support_ticket.replied ·
  support_ticket.closed · support_ticket.priority_changed · support_ticket.attachment_uploaded ·
  support.session_started · support.session_ended · support.write_approved ·
  support.write_rejected · plan.catalog_updated · member.2fa_recovery_used` (19). TS aynası
  `packages/shared/src/audit-actions.ts` `PLATFORM_AUDIT_ACTIONS` (ayrı `const`, `satisfies
  readonly AuditAction[]`; değer import'u yalnız bu 19'luk diziyi kapsar — 375 satırlık
  `AUDIT_ACTIONS` chunk'a girmez); bekçi `apps/web/tests/shared/platform-audit-actions.test.ts`
  migration'daki `array[...]` literalini ayrıştırıp TS dizisiyle küme-eşitliği doğrular.
  Sızıntı negatifi pgTAP'ta kalır (`child.created` korelasyonsuz DÖNMEZ; korelasyonlu DÖNER).
- İndeksler (aynı migration): `audit_log (action, id desc)` (izin-listesi dalı, org
  filtresiz) ve `support_sessions (admin_id, organization_id, started_at)` (korelasyon dalı).
  `audit_log (organization_id, id desc)` EKLENMEZ — org-filtreli dal mevcut
  `(organization_id, created_at desc)` bileşiğinden satır alır (`created_at` ↔ `id`
  monotonluğu), `id desc` için küçük bir sort yapar; ölçülmeden en sık yazılan tabloya
  üçüncü indeks konmaz (§10 borç).
- `admin_list_org_audit` **DROP** (`drop function … (uuid, integer)`; G36 DROP emsali);
  `platform-admin` EF `list_audit` action'ı silinir (18 → 17); `features/platform-admin/api.ts`
  `fetchOrgAudit` + `platformAdminKeys.audit` silinir; 87 pgTAP'ın ilgili assert'leri yeni
  RPC'ye taşınır. `M.islemGecmisi.aksiyonEtiketi` sözlüğü SİLİNİR (tek kaynak yeni etiket modülü).
- Grant: üçlü revoke + `grant execute to authenticated`. Transport: doğrudan `supabase.rpc`.

### 7.2 Ekran `/admin/audit` + okul sekmesi (REVİZYON 2026-08-27 — Task 6B: `aktor_ad`/`destructive` düzeltmeleri)

- AdminShell nav 6. öğe **"Denetim"** (`ScrollText`, `kabuk.denetim`); rota lazy
  (`routes/admin/audit.tsx`), `PageHeader` (h1-parite). `PageHeader.actions`: **"Tüm destek
  oturumlarını kapat"** (`danger` `sm` — repoda `destructive` varyantı YOK; ConfirmDialog 'Evet, tümünü kapat';
  `admin_end_all_support_sessions` → toast "{n} destek oturumu kapatıldı"; 0 → "Açık destek
  oturumu yok") — `legal/incident.md` Adım 2'nin UI karşılığı.
- **Etiket sözlükleri yaprak modüle taşınır:** `features/audit/etiketler.ts` —
  `AUDIT_ISLEM_ETIKETLERI`, `AUDIT_KAYIT_TURU_ETIKETLERI`, `kayitTuruEtiketi` (nötr yedek
  metin yerel sabit; `PRIVACY_METIN` ithal ETMEZ); `features/privacy/audit-etiketleri.ts`
  yeni modülü yeniden dışa aktarır (privacy testleri aynı yoldan geçer). Böylece 532 satırlık
  privacy sözlüğü panel chunk'ına girmez (`support/zaman.ts` doktrini). 103 kayıtlık etiket
  Record'unun panel chunk'ına girmesi KABUL (lazy; ölçülür).
- `AuditListesi({ organizationId?: string })` (`features/platform-admin/components/audit-listesi.tsx`):
  `usePermission` KULLANMAZ (org'suz admin'de her izin false olurdu); yetkisiz durumu RPC
  `yetkisiz` kodundan türetilir. Filtre çubuğu — kapsam/okul `Select` ("Tümü" → `kapsam:'tumu'`,
  "Platform (okulsuz)" → `'platform'`, okul → `'okul'`+id; `fetchAdminOrganizations`
  `enabled: !organizationId`; prop verilmişse gizli), işlem `Select` (`PLATFORM_AUDIT_ACTIONS` ×
  etiket; "Tümü" = `__tumu__` sentinel), tarih `Input type="date"` ×2 (`erisim-kayitlari`
  kalıbıyla aynı; `DatePicker` bağımlılığı eklenmez); tablo — Tarih · Okul · İşlem · Yapan
  (`aktor_email` — `aktor_ad` §7.1'in dönüşünde YOKTUR, ekran ondan türetmez; `destek_oturumu_id`
  → accent pili "Destek oturumu") · Kayıt türü · IP; "Daha fazla" birikimli sayfalama
  (`erisim-kayitlari` kalıbı); 4 durum
  (yükleniyor/boş/hata/yetkisiz — sonuncusu RPC kodundan). `diff` gösterilmez (§10).
- Okul detayı `islemGecmisi` sekmesi: `<AuditListesi organizationId={orgId} />` (kapsam
  sabit `'okul'`, okul filtresi gizli).
- queryKey: `platformAdminKeys.auditList(filtre)` (`['platform-admin','audit-list', filtre]`;
  `filtre = { kapsam, organizationId, islem, baslangic, bitis }`).

### 7.3 `admin_get_org_usage(p_org uuid) → jsonb` + "Kullanım" sekmesi

- Kapı: platform → `gecersiz_girdi` → `bulunamadi`.
- Dönüş: `son_giris` (max `auth.users.last_sign_in_at`, aktif üyeler; null olabilir),
  `son_islem` (max `audit_log.created_at where organization_id = p_org` — indeksli),
  `aktif_personel`, `aktif_veli`, `cocuk` (active, deleted_at null), `plan_var boolean`
  (güncel abonelik `active|trialing` eşleşti mi) + `cocuk_limit` (`plans.max_children`;
  null = sınırsız — YALNIZ `plan_var` true iken anlamlı), `son_30g: { yoklama_gunu (count
  distinct attendance.date ≥ current_date - 30), gunluk_rapor (daily_reports.date), duyuru
  (announcements.published_at), fatura (invoices — org-öncü indeks, `created_at` sonra süzülür),
  destek_talebi (support_tickets.created_at) }`. `mesaj` sayacı YOK (`messages`'ta org
  indeksi yok; sırf sayaç için indeks eklenmez — §10).
- Ekran: `kullanim-sekmesi.tsx` (ayrı dosya; detail.tsx 507 satır). Üst satır 3 kart: Son
  giriş · Son işlem (`Stat`) · Çocuk / limit — `plan_var` ise `LimitliSayiKarti` (detail.tsx'ten
  `limitli-sayi-karti.tsx`'e çıkarılıp export edilir; "Sınırsız"ı yalnız gerçek plan
  eşleşmesinde yazar — kayıtlı karar), değilse düz `Stat`; "Son 30 gün" başlığı altında 5'li
  `Stat` grid (`md:grid-cols-2 lg:grid-cols-3`); 4 durum. Tarih `formatAbonelikBitisi`.
- `admin_dashboard_stats` DEĞİŞMEZ; indeks borcu §10. queryKey `platformAdminKeys.usage(orgId)`.

## 8. Test planı ve kapanış ölçütleri

### 8.1 AP4-1 (G38)

**pgTAP `90_g38_destek_oturumu.sql`:** şema/CHECK'ler (süre tavanı, bitiş çifti, karar
üçlüsü, reason sınırı) · `organizations` kolon kilidi (authenticated `status`/`slug` UPDATE
42501, `name` geçer — okul owner'ı ve oturumdaki admin yazma modunda) · RLS: izolasyon negatifi (başka org owner 0 satır), teacher/
accounting/parent 0, oturumsuz platform admin doğrudan SELECT 0, **oturumdaki admin başka
org'un satırlarını görmez**, anon 42501, `mfa_aal2_kapisi` var, TRUNCATE revoke ·
**enjeksiyon:** oturumda admin `children`/`classes`/`audit_log` görür, `current_role` =
'owner', `current_location_ids` tüm kampüsler; oturum bitince / `expires_at` geçince /
**bayrak `false` yapılınca** 0 satır · **bekçi:** kör-tarama (`relkind in ('r','p')`, istisna
4 tablo, olaylar `truncate` dahil) + istisna süzgeci sigortası; salt-okumada `children` INSERT
→ `salt_okuma` (doğrudan) ve DEFINER RPC (`upsert_child_with_guardians`) → `salt_okuma`;
**karar bekleyen oturumda** (write_requested=true, karar null) INSERT → `salt_okuma` (ÜÇ
katman: trigger, `destek_yazma_engelli`, `ef_rol_baglami.salt_okuma=true`); yazma modunda
geçer; kara liste (`subscriptions` UPDATE, `organization_members` INSERT, `retention_policies`
`save_retention_policy`, `admin_change_plan`, `admin_set_org_status`) → `destek_oturumu_yasak`
her iki modda; `open_support_ticket` oturumdaki admin → `destek_oturumu_yasak`,
`admin_reply_support_ticket` oturumda ÇALIŞIR; okul kullanıcısı/`service_role` etkilenmez;
`admin_start` süresi dolmuş satırı kapatırken cron'la yarışta ÇİFT `session_ended` yazılmaz ·
storage RESTRICTIVE: salt-okumada `child-photos` INSERT reddedilir, yazma modunda geçer
(yalnız doğrudan-yükleme yolu — assert açıklaması) · RPC kapıları: `admin_start` platform
negatifi, `bulunamadi`, reason sınırı, hedef okulda gerçek üye → `gecersiz_durum`, süresi
dolmuş açık satır varken başlatma → BAŞARI (eski satır `expired`), 21. oturum `limit_asildi`
(20 fikstür satırı `ended_at`/`ended_by` DOLU + `started_at` geriye kaydırılmış), `cakisma`;
`end` üç yetki dalı + `gecersiz_durum`; `decide` gerçek-okul kapısı (oturumdaki admin
`yetkisiz`; **hedef okulda owner olan platform admin de `yetkisiz`**), karar tekrarı
`gecersiz_durum`; **(REVİZYON 2026-08-26, G38 kapanış — Task 11B, final review I2):**
`cakisma` iki kaynaktan gelir — admin-uidx (aynı admin ikinci oturum açar) VE org-uidx
(FARKLI admin AYNI okulda oturum açar); AYNI admin FARKLI okulda başarıyla açar; eski
`support_sessions_aktif_org_idx` artık `pg_indexes`'te YOK, yeni `support_sessions_
aktif_org_uidx` `pg_index.indisunique` ile GERÇEKTEN unique; `ef_rol_baglami` DÖRT dal
(üyelik/destek/boş/**MFA aal2 negatifi** — `verified` TOTP fikstürüyle aal1/aal2 çifti);
`expire_support_sessions` authenticated 42501 +
service_role çalışır + audit; `admin_end_all` · audit: 4 anahtar, `ip` dolu (`request.headers`
set_config), diff içerikleri; purge muafiyeti (74'e assert: `support.session_started` ve
`support_ticket.opened` DURUR, `child.created` GİDER, purge sonrası `imha_bekleyen = 0`) ·
`get_pending_counts` 9 anahtar (80 güncellenir) · `prosecdef` + `search_path` yapısal assert'ler.

**Vitest:** `use-organization` (sanal üyelik memo önceliği + bayat localStorage, `status`
zinciri — F5'te `/no-organization`'a düşmez, `enabled` kuralı: üyelikli kullanıcıda
`get_my_support_session` HİÇ çağrılmaz — pending penceresi dahil, mock çağrı sayacı 0 —,
`enabled` false → hook `null`, `setActiveOrganization` no-op) · `use-platform-admin-self`
yaprak modül (guards aynı anahtarı tüketir) · `guards.test.tsx` abonelik muafiyeti · şerit
(iki kabuk; 4 mod; hata durumu; kapat → navigate-ÖNCE sırası; süre dolunca kapanış) ·
sidebar pili + zil satırı gizleme · `oturum-baslat-dialog` (hata eşlemeleri, pending) ·
`platform-destek-karti` (4 durum, 3 düğme, admin görünümünde gizli düğmeler) ·
`kabuk-bildirim` yeni satır · `providers` MutationCache toast · `admin-org-detail` 5. düğme
+ 4 düğme devre dışı · `audit-etiketleri` +2 · `support-session/messages` sözlük bütünlüğü ·
`ef-cors-guard` 21 · `apps/web/tests/functions/rol-mantik.test.ts` (saf mantık `_shared/rol-mantik.ts`'te,
import'suz; Deno taşıyan `rol.ts` vitest'ten ithal edilemez) · `admin-shell.test.tsx` SessionProvider · `kart-basligi`
glob · `appshell-lazy-guard`/`h1-parite`/`design-guard` yeşil.

**EF dumanı (yerel):** 11 EF × (okuma geçer / süresi dolmuş okulda `sign-view` ve
`sign-letter-url` geçer / salt-okumada yazma 403 / tanınmayan aksiyon 403 / yazma modunda
geçer / `admin-reset` + support yükleme her iki modda 403) + `manage-child`/`manage-fees`/
`accept-invite` üzerinden trigger hatası 403 `salt_okuma`/`destek_oturumu_yasak` (500 değil)
+ `platform-admin` reply oturumda çalışır + oturum yaşam döngüsü (başlat → okul kartı → onay
→ yazma → bitir → audit) + `expire` elle.

**İki-tema tur:** şerit (AppShell + AdminShell; açık/koyu; 375/1024/1440), dialog, okul
kartı, sidebar pili, detay düğmeleri. 0 konsol hatası.

**Kapanış (AP4-1):** pgTAP + vitest yeşil; lint 0; build OK; entry ≤ 260 KB (eager
dokunuş ölçülür); Opus final 0 bloker; `docs/audit/38-destek-oturumu.md`; §9'un AP4-1
satırları teknik-mimari'de.

### 8.2 AP4-2 (G39)

**pgTAP `91_g39_denetim_kullanim.sql`:** `admin_list_audit` platform negatifi, `gecersiz_girdi`
(dörtlü + kapsam/org), sızıntı negatifi (`child.created` korelasyonsuz DÖNMEZ), korelasyon
pozitifi (oturum penceresinde admin'in `child.updated`'ı DÖNER + `destek_oturumu_id` dolu;
pencere dışı aynı actor DÖNMEZ), `kapsam='platform'` yalnız NULL-org (`plan.catalog_updated`
fikstürü), `'tumu'` ikisini de, `islem` liste dışı → boş, imleç sayfalama (`daha_var`),
`admin_audit_actions()` 19 eleman + tamamı katalogda · dönüşte `diff`/`aktor_ad` kolonu YOK;
okul kullanıcısının aktör olduğu `support_ticket.opened` satırında `ip` NULL, korelasyonlu
satırda dolu · `admin_list_org_audit` yok (`has_function` negatifi; 87 güncellenir) ·
`admin_get_org_usage`: kapılar, sayılar fikstürle (`ok(>=)`), `plan_var=false` dalı,
`cocuk_limit` null/sınırsız dalı · yeni iki indeks var (`audit_log (action, id desc)`,
`support_sessions (admin_id, organization_id, started_at)`).

**Vitest:** `admin-audit.test.tsx` (kapsam/okul/işlem/tarih filtreleri, sayfalama, 4 durum
— yetkisiz RPC kodundan, "Platform" satırı, oturum pili, tümünü-kapat düğmesi + toast) ·
`admin-org-detail` 5. sekme + `islemGecmisi` bileşen değişimi + `plan_var` dalları ·
`platform-audit-actions.test.ts` bekçisi · `features/audit/etiketler` (privacy testleri
yeni yoldan yeşil) · `admin-shell` 6 nav · `platform-admin-messages` (silinen sözlük).

**İki-tema tur:** `/admin/audit` filtreli liste + tümünü-kapat, "Kullanım" sekmesi,
`islemGecmisi` sekmesi (375/1024/1440).

**Kapanış (AP4-2):** aynı ölçütler; `docs/audit/39-denetim-kullanim.md`; §9'un AP4-2 satırları.

## 9. Doküman revizyonları (teknik-mimari.md — tek doğru kaynak)

- **§5.4** uygulama revizyonu (AP4-1): etkin rol `owner` + "Platform Desteği" kimliği; sinyal
  oturum-boyu; enjeksiyon iki fonksiyon (+`is_platform_admin` koşulu); trigger bekçisi +
  kara liste ölçütü + istisnalar; storage RESTRICTIVE'in gerçek kapsamı; "anında düşür"
  sınırı; oturum RPC'leri doğrudan PostgREST; 20/gün kayan pencere tablo sayımı; okul
  görür/bitirir/onaylar; EF `_shared/rol.ts` allow-list; rota = dialog + AppShell;
  **md.1'in "ek audit" hükmü** → "doğal RPC satırı + §7.1 korelasyon dalı" ile değiştirildi;
  **md.3'ün `read_only` alanı** → `write_requested`/`write_enabled` ikilisi.
- **§5.1** cross-tenant DEFINER RPC listesi (+`admin_start_support_session`,
  `admin_end_all_support_sessions`, `get_my_support_session`, `ef_rol_baglami` (AP4-1);
  +`admin_list_audit`, `admin_get_org_usage`, −`admin_list_org_audit` (AP4-2)).
- **§7.2c** katalog +`support.write_approved`, `support.write_rejected`; purge muafiyeti
  (`support.*` + `support_ticket.*`, `get_retention_summary` eşleşmesi);
  `admin_list_org_audit` 13-liste notu → `admin_audit_actions()` 19-liste + korelasyon dalı.
- **§4.2 / §7.1 `organizations`** kolon kilidi kaydı (istemci yalnız 5 künye kolonunu yazar;
  `status`/`slug`/`timezone` yalnız DEFINER yol).
- **§7.2p** (YENİ, AP4-1) destek oturumu; **§7.2q** (YENİ, AP4-2) denetim + kullanım.
- **§8.9** `support_session:{admin}` satırı → "TAMAMLANDI G38 — uygulama: `support_sessions`
  kayan 24 saat sayımı (`rate_limits` sabit-pencere semantiğinden bilinçli sapma)"; doküman
  imzası `assertRate(service, key, limit, windowSec)` olarak düzeltilir.
- **§11.1** #38 → dialog + AppShell (✅ G38); YENİ satır `/admin/audit` (✅ G39);
  `/admin/organizations/:id` 5 sekme.
- `legal/incident.md` Adım 2: aksiyon adları `support.session_started/ended` (katalog biçimi;
  dosyadaki alt çizgili yazım yanlış) + "v1.1 no-op" notu → `admin_end_all_support_sessions()`
  / `/admin/audit` düğmesi.
- CLAUDE.md migration damga notu güncellenir (`20260828170000` + AP4 damgaları).
- **Task 6B (bu revizyon, spec'in KENDİ hataları — final review 4.12):** §7.1 `ip` ölçütü
  `organization_id is null` yerine "`destek_oturumu_id` dolu VEYA aktör platform operatörü"
  olarak düzeltildi (I-2 ile kod↔doküman hizası — kod baştan beri doğruydu, spec metni bayattı);
  §7.2 VE §6.6 `destructive` → `danger` (repoda `destructive` varyantı hiç YOK; §6.6 düzeltmesi Task 6B fix 1'de yapıldı).

## 10. Kapsam DIŞI (bilinçli) ve devreden borçlar

- Satır-bazlı ek audit (`support.write_performed`) — korelasyon dalı yeterli.
- Alan-bazlı görüntüleme kısıtı (salt-okumada PII maskesi/dışa aktarma kapatma) — bilinçli
  borç; bilgilendirilmiş onay metinleriyle (§6.5, §6.6) dengelenir.
- 24 saatte toplam aktif süre tavanı (20/gün açılış sayısıdır).
- 30 günlük trend/cron özet; platform-geneli pasif okul listesi; `admin_dashboard_stats`
  indeksleri; `messages` org indeksi (mesaj sayacı bu yüzden yok); `audit_log (organization_id,
  id desc)` indeksi (ölçülmeden eklenmez) — AP5/v1.2.
- `audit_log.organization_id on delete set null` + `support_sessions` cascade: okul silinince
  oturum kanıtının korelasyon yüzeyi kaybolur (bilinen sınır; `support.session_*` satırları
  org-NULL'a düşer ve `kapsam='platform'` dalında görünmeye devam eder).
- AdminShell'de şeridin mobil `Sheet` menüsüyle etkileşimi: şerit header'ın altında, menü
  overlay'i şeridi örter (kabul).
- Bekçi org-agnostiktir: aktif oturum süresince platform admin'in GERÇEK üyesi olduğu başka
  okuldaki yazmaları da kesilir; `create_organization_with_setup`/`accept_invitation` her iki
  modda `destek_oturumu_yasak`. Bilinçli sadeleştirme (statement-level trigger satırı göremez);
  pgTAP'ta dondurulur.
- `/settings/support/:id` Yanıtla/Kapat düğmelerinin oturumdaki admin için UI-öncesi kilidi
  (DB `destek_oturumu_yasak` reddeder; yalnız uyarı metni eksik) — G39/AP5 borcu.
- `/admin/organizations` liste ekranında aktif oturum göstergesi.
- E-posta/SMS; Realtime onay iletimi; sekmeler arası `storage` olayı senkronu (30 sn poll).
- İmzalı URL TTL kısaltma (1 saat pencere kabul); `org_logos_select` org izolasyonu (D13);
  `idempotency_keys` actor kolonu; `pg_temp` kuralının repo geneline yayılması (yalnız iki
  yeni bekçi fonksiyonunda).
- Oturum süresi/rolü seçimi; teacher/parent portallarını "o gözden" görme.
- Denetim satırında `diff` görüntüleme; audit dışa aktarma; `user_agent`.
- `is_platform_admin` yönetim UI'ı (AP1 kararı).
- G36/G37 borçları (liste sayfalama, KategoriPill, Select kalıbı vb.) AP5'e devreder; bu
  spec'e alınan tek ders: `SUPPORT_OPEN_LIMIT`↔SQL elle senkronunun `PLATFORM_AUDIT_ACTIONS`
  bekçisiyle tekrarlanmaması.
- `public.admin_audit_actions()` BİLEREK `set search_path` TAŞIMAZ (SET'li SQL fonksiyonu
  inline/constant-fold EDİLEMEZ → `audit_log (action, id desc)` indeksi kullanılamaz).
  Supabase advisor bunu `function_search_path_mutable` diye işaretler; kapı
  `91_g39_denetim_kullanim.sql` assert #9'dur (`proconfig is null`).
- `kapsam_idler` UNION'ı `limit 51`'den ÖNCE tamamen maddeleşir (ölçek borcu — planlayıcı
  UNION'ın tekilleştirme adımını atlayamaz, `limit` içeri itilemez). Task 6A'nın `EXPLAIN
  (analyze, buffers)` ölçümü (60 satırlık fikstürde): `Sort Method: quicksort` (bellek-içi),
  `external merge` YOK; planlayıcı `audit_log`'u Seq Scan ile taradı (tablo küçük, indekse
  değmedi); `support_sessions_admin_org_baslangic_idx` korelasyon dalında Index Scan Backward
  ile ÇALIŞIYOR. Bugünkü hacimde sorun değil; `audit_log` büyüdükçe yeniden ölçülüp gerekirse
  korelasyon dalı imleç/tarih penceresine zorunlu bağlanacak.
- `ip` görünürlüğü `is_platform_admin` bayrağının ANLIK değerine bağlıdır (olay-anı anlık
  görüntüsü/snapshot tutulmaz) — bayrağı sonradan kaldırılan bir platform operatörünün tarihî
  IP'leri maskelenir, sonradan bayrak verilen bir okul kullanıcısının eski okul-tarafı
  satırlarının IP'leri açılır (pratik risk düşük — Task 1 review M4).
- Özet ve Kullanım sekmeleri "plan var mı" sorusunu FARKLI ölçütle yanıtlıyor: Kullanım
  sekmesi `plan_var`ı (yalnız `trialing|active`) kullanırken Özet sekmesi durum süzgeci
  taşımayan `eslesenPlan`'ı kullanıyor — `past_due`/`cancelled` bir okulda iki sekme
  birbirinin tersini söyleyebilir (final review 4.9); tek ölçüte hizalama AP5 kararı.
