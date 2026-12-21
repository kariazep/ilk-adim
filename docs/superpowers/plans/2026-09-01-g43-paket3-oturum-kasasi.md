# G43 Paket 3 — Destek Oturumu Kasası Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development
> (recommended) or superpowers:executing-plans to implement this plan task-by-task.
> Steps use checkbox (`- [ ]`) syntax for tracking.
>
> REVİZYON 1 (2026-09-01): 3 eksenli karşıt doğrulama (verify-1/2/3, scratchpad g43p3/)
> — 5 BLOKER + 9 ÖNEMLİ + 15 KÜÇÜK bulgunun tamamı işlendi. Kullanıcı kararı (2026-09-01):
> davet tazeleme **MFA kapılı + link operatöre gösterilmez** modeli.

**Goal:** Impersonation'ı "kanıtlanabilir, envanterli erişim" modeline taşımak:
`/admin/sessions` envanteri (aktif + 30 gün geçmiş, satır başına Kapat, önizlemeli
"Tümünü kapat"), oturum açılışında isteğe bağlı destek talebi bağı (`ticket_id`),
Personel→**Kullanıcılar** sekmesi destek aksiyonları (bekleyen personel davetleri +
MFA'lı davet tazeleme [link gösterilmez] + Turnstile'lı şifre sıfırlama [platform-audit'li]).

**Architecture:** İki migration + pgTAP 94. Oturum RPC'leri doğrudan `supabase.rpc`
(G38 K10). `admin_start_support_session`'a parametre **drop+create** ile (overload/42725
tuzağı — recon-5 §5a). Yeni audit anahtarları (`invitation.platform_resent`,
`security.password_reset_requested`) TÜM zinciriyle tek görevde: SQL izin listesi + shared
katalog + etiketler + iki bekçi testi + 91 pgTAP (doğrulama BLOKER-1 çözümü — okul-içi
`invitation.resent` satırları platform denetimine SIZMAZ, ayrı anahtar yalnız platform
RPC'lerince yazılır).

**Tech Stack:** React 19 + TanStack Query v5 + Radix + Supabase (DEFINER RPC + pgTAP) +
mevcut `TurnstileWidget`. YENİ npm paketi YOK.

**Spec:** `docs/audit/43-platform-admin-denetimi.md` §3b (madde 2/3/5), §2 matrisi
(162/168/176/177), §6; G38 spec `docs/superpowers/specs/2026-08-26-platform-admin-panel-ap4-design.md`
(K2/K6/K7/K10); `teknik-mimari.md` §5.4 (G43 K2/Y5 revizyonlu). Keşif+doğrulama:
scratchpad `g43p3/` (silinmişse karttaki VERBATIM alıntılar yeterli).

## Global Constraints

- Dal: doğrudan `dev`; görev başına TEK commit; Türkçe gövde + İngilizce tip
  (`feat|fix|docs|test|refactor|chore`) + trailer `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`.
- Push/PR/deploy YOK.
- Migration damgaları: `20260901150000` (oturum kasası) ve `20260901160000` (davet/audit).
  Rollback yorumu ZORUNLU.
- G40: YENİ fonksiyon → `revoke all … from public, anon, authenticated;` + dar
  `grant execute … to authenticated;` (tek-satır kalıp). İmzası değişen fonksiyon
  (drop+create) YENİ sayılır — ACL yeni imzayla. İSTİSNA: `admin_audit_actions()`
  create-or-replace'inde `set search_path` YAZILMAZ ve IMMUTABLE korunur —
  91_g39:281-288 `provolatile='i'` + `proconfig NULL` assert'leri (inline/indeks
  gerekçesi 20260828230000:15-17); ACL'i create-or-replace zaten korur.
- Kaynak HER ZAMAN dizindeki EN BÜYÜK damgalı tanım (grep ile doğrula); şüphede DUR.
- **aal2 kuralı:** okuma RPC'leri kapısız; `admin_resend_invitation` aal2 KAPILI
  (kullanıcı kararı — Kilit karar 7); kill-switch MUAF kalır.
- i18n; DB enum/CHECK değişmez, etiket label map; `reason` audit diff'ine girmez.
- Tasarım: token dışı sınıf yasak; Badge tone=durum; `<CardTitle>` `font-display
  font-bold`; ham `<h1>` yasak.
- pgTAP: 92/93 iskeleti + `…94-…`/`G94` önekleri; superuser fikstür öncesi claim temizliği
  (90 başındaki FİKSTÜR KURALI).
- Pinli CLI `npx -y supabase@2.116.0`; kapanışta tam süit + `check:bundle` (260 KB; 240.71).
- Uygulayıcı YALNIZ kart Files listesine dokunur; ilgisizi "Kapsam dışı bulgular"a yazar.

## Kilit tasarım kararları (bağlayıcı)

1. **start drop+create**: önce `drop function if exists public.admin_start_support_session(uuid, boolean, text);`
   sonra 4-param (`p_ticket_id uuid default null`); gövde 20260901130000:260-356'dan
   BİREBİR + ticket ekleri; aal2 bloğu YERİNDE; ACL 4-param imzayla. 3-named-arg istemci
   çağrısı ve 3-positional pgTAP çağrıları (92:462) TEK adaya çözülür (eski imza düştü —
   doğrulama onayladı). İmza-bağımlı tek assert 90:721 — 4-param dizisine güncellenir.
2. **ticket İSTEĞE BAĞLI**; verilirse AYNI org'un talebi (`support_tickets.organization_id
   = v_org` değilse `gecersiz_girdi`); durum kısıtı yok; `ticket_id` audit
   `session_started` diff'ine girer, `reason` girmez.
3. **end_support_session üçüncü dal**: bayraklı platform admin + sahip değil →
   `ended_by='incident'` (audit `actor_id=auth.uid()` — iz sürülür; doğrulama onayladı).
   Bugün fiilen ölü dal (tek operatör) — denetim §3b/2 "satır başına Kapat" taahhüdünün
   ikinci-operatör günü için altyapısı; pgTAP C kanıtlar. Bilinen davranış değişimi
   (karta yazılır): bayraklı-VE-okul-owner'ı melez kullanıcı eskiden `yetkisiz` alırdı,
   artık `incident` — bugün böyle kullanıcı olamaz (start üyeliği engelliyor), kabul.
4. **`admin_list_support_sessions(p jsonb)`** — aal2 YOK; p = { durum:
   'aktif'|'gecmis'|'tumu' (zorunlu), imlec_ts, imlec_id (ops., ya hiç ya çift) };
   `returns table` TAM 16 kolon (doğrulama BLOKER-2/3 çözümü — admin_id EKLENDİ):

```sql
returns table (
  id uuid, organization_id uuid, okul_ad text, admin_id uuid, admin_email text,
  admin_ad text, started_at timestamptz, expires_at timestamptz, ended_at timestamptz,
  ended_by text, write_requested boolean, write_decision text, salt_okuma boolean,
  reason text, ticket_id uuid, daha_var boolean
)
```

   Pencere: 'gecmis'/'tumu' → `started_at > now() - interval '30 days'` ('tumu'da OR
   aktifler); 'aktif' penceresiz (`ended_at is null and expires_at > now()`). Sıralama
   `started_at desc, id desc`; keyset `(started_at,id) < (v_ts,v_id)`; limit 51/50 +
   `count(*) over () > 50`. Yeni indeks YOK. `reason` dönüşü G38 §3.6'yı ihlal etmez.
5. **"Tümünü kapat" `/admin/sessions`'a taşınır**; audit.tsx'ten sökülür. Düğme
   KOŞULSUZ etkin (acil araç — doğrulama Ö7); disabled YALNIZ "liste başarıyla yüklendi
   ∧ 0 aktif satır". Önizleme: liste başarılıysa `oturumlar.tumunuKapat.onizleme(n,
   okulAdlari)`; `dahaVar` true ise n yerine "50'den fazla" metni; hata/pending'de
   sayısız genel açıklama (taşınan `aciklama`). RPC/API değişmez (aal2-muaf kalır).
6. **Aktif satırda canlı kalan-süre**: seridi kalıbı (`simdi` 30 sn tazeleme + her
   render'da `Math.max(0, Math.ceil(...))`); liste sorgusu `refetchInterval: 30_000`.
   **Mod rozeti 4 durumlu** (doğrulama K8): platform-destek-karti `modRozeti` mantığı —
   yazma açık (danger) / reddedildi (warning) / onay bekleniyor (warning) / salt-okuma
   (warning); `writeRequested`+`writeDecision` listede var. **Bitiş etiketi 5 halli**
   (doğrulama K1): admin/school/expired/incident label map + `endedAt===null &&
   expiresAt<=simdi` türetilmiş hali "Süresi doldu (kapanmamış)".
7. **Davet aksiyonları (KULLANICI KARARI 2026-09-01 — MFA kapılı + link gösterilmez):**
   - `admin_list_org_invitations(p_org uuid)` — OKUMA, aal2'siz; YALNIZ personel
     davetleri: `i.role in ('owner','admin','teacher','accounting')` (veli davetleri
     DÖNMEZ — doğrulama Ö5/KVKK); `accepted_at is null`; dönüş: id, email, role,
     created_at, expires_at, suresi_dolmus (türetilmiş). **token DÖNMEZ.**
   - `admin_resend_invitation(p_invitation_id uuid)` — bayrak + **STRICT aal2**
     (`mfa_gerekli` bloğu 20260901130000 literali); yalnız personel-rollü ve kabul
     edilmemiş davet (`bulunamadi`/`gecersiz_durum`); token+expires tazeleme mantığı
     `resend_staff_invitation`'ın SON tanımından (`20260808130000_merkez_rpc_uyelik.sql:166-200`
     — doğrulama Ö2; 20260729 sürümü BAYAT) — okul-yetki kapısı yerine platform kapıları;
     dönüş `jsonb {email, expires_at}` — **token DÖNMEZ, UI link GÖSTERMEZ** (okul linki
     kendi Üyeler ekranından kopyalar — `staffInviteLink`); audit:
     `invitation.platform_resent` + `public.request_ip()` (start emsali).
   - §5.4 `invitations` kara-liste istisnası Task 6'da AÇIKÇA belgelenir (kara liste
     destek-OTURUMU bekçisidir; bu RPC oturumsuz ama aal2+bayrak+audit'li dar bir
     platform yolu — kullanıcı onaylı model).
8. **Şifre sıfırlama**: `sendPasswordReset(email, captchaToken?)` panelden — Turnstile
   KOŞULLU (forgot-password.tsx:31-37 kalıbı BİREBİR: `captchaRequired =
   Boolean(turnstileSiteKey)`; site-key yoksa widget render edilmez, token'sız gönderilir
   — doğrulama Ö3; bileşen adı `TurnstileWidget`). İzlenebilirlik (doğrulama Ö7-e2):
   başarı sonrası best-effort `admin_log_password_reset(p_org, p_email)` DEFINER RPC'si
   (bayrak kapılı, aal2'siz) `audit_log`'a `security.password_reset_requested` yazar
   (yorum: eylemle atomik değil — tetikleme anının izi; auth ucu anon olduğundan tek iz
   budur).
9. **Audit anahtar zinciri TEK görevde (Task 4) — doğrulama BLOKER-1:** iki yeni anahtar
   (`invitation.platform_resent`, `security.password_reset_requested`)
   `admin_audit_actions()` dizisinin SONUNA + `packages/shared/src/audit-actions.ts`
   (AUDIT_ACTIONS katalogu + PLATFORM_AUDIT_ACTIONS 19→21, AYNI sırayla sona) +
   `apps/web/src/features/audit/etiketler.ts` iki etiket +
   `apps/web/tests/shared/platform-audit-actions.test.ts` (`DENETIM_MIGRATION_EKI`
   sabiti YENİ migration dosyasına güncellenir — parser SON tanımın yaşadığı dosyayı
   okumalı; 19→21 sayıları) + `supabase/tests/database/91_g39_denetim_kullanim.sql`
   (iki cardinality/distinct asserti 19→21; plan(83) DEĞİŞMEZ — assert sayısı aynı).
   Mevcut `invitation.resent` LİSTEYE GİRMEZ (okul-içi satırlar platforma sızmaz).
10. **Anahtar evi**: yeni sorgu anahtarları `features/platform-admin/api/keys.ts`'te —
    `oturumlar: (durum) => ['platform-admin','veri','oturumlar',durum]`,
    `invitations: (orgId) => ['platform-admin','veri','invitations',orgId]`;
    keys.ts başlık yorumu güncellenir (oturum LİSTESİ artık veri uzayında —
    `supportSessionKeys.self/okul` hâlâ DIŞARIDA; audit.tsx'teki eş yorum da).
    `fetchAdminSupportSessions` `features/platform-admin/api/oturumlar.ts`'te (LAZY —
    support-session/api.ts EAGER pakette, doğrulama K3).
11. **Nav**: Sistem grubu Paketler → **Oturumlar** (`History` ikonu — lucide'de var) →
    Denetim Kayıtları; sıra asserti 6→7; router lazy + iki bayat yorum tazelenir;
    rota dosyası `routes/admin/sessions.tsx`.
12. **pgTAP `94_g43_oturum_kasasi.sql`** — fikstür (doğrulama BLOKER-4 çözümü):
    İKİ org (A94 + B94); kullanıcılar: E94 (bayraklı, test öznesi), F94 (bayraklı,
    ikinci operatör), D94 (bayraksız, hiçbir org'a üye değil), A94-owner; E94/F94 HİÇBİR
    org'a üye değil (start `gecersiz_durum` engeli); oturumlar: S1 = F94@A94 AKTİF
    (ended_at null), S2 = F94@B94 KAPALI (`ended_by='admin'`, dünkü), S3 = F94@A94
    KAPALI (`ended_by='expired'`, started_at 31 gün önce, expires_at started+2h,
    ended_at dolu — CHECK'ler sağlanır; 30-gün penceresi negatifi); talepler: T94a@A94 +
    T94b@B94. Bölüm sırası: A (liste — S1 aktif, S2 gecmis'te, S3 pencere dışı) →
    B (E94 aal2 claim'le B94'e ticket'lı start: T94a [A94'ün talebi] → `gecersiz_girdi`;
    T94b → başarılı, satırda ticket_id + audit diff ticket_id var/reason yok; org-uidx
    çakışmaz — B94'te açık oturum yok) → C (E94, F94'ün S1'ini kapatır → incident +
    audit actor E94; D94 → `yetkisiz`). 52'lik yığın YOK (sayfalama asserti: liste
    'tumu' + imleçle S-serisi sürekliliği — küçük kümeyle sınır-dışlama, 93 Assert 20-24
    deseni).

---

### Task 1: Migration A — oturum kasası DB + pgTAP 94 A-C

**Files:**
- Create: `supabase/migrations/20260901150000_g43_oturum_kasasi.sql`
- Create: `supabase/tests/database/94_g43_oturum_kasasi.sql` (Bölüm A-C; D Task 4'te)
- Modify: `supabase/tests/database/90_g38_destek_oturumu.sql` (YALNIZ :721 imza asserti
  `array['uuid','boolean','text','uuid']`)

**Interfaces:**
- Produces: `support_sessions.ticket_id uuid null references support_tickets(id)`;
  4-param start (Kilit karar 1-2); end üçüncü dal (KK3);
  `admin_list_support_sessions(p jsonb)` — KK4'teki 16 kolonlu returns table AYNEN.

- [ ] **Step 1: Migration** — rollback yorumu (drop list_sessions; drop 4-param start +
  3-param'ı 20260901130000:260-356 + ACL 20260828210000:145-148'den geri; end'i
  20260828210000:156-202'den geri; `alter table support_sessions drop column ticket_id`).
  Sıra: (1) `alter table support_sessions add column ticket_id uuid references
  support_tickets(id);` + comment; (2) start drop+create (KK1-2: aal2 bloğu korunur;
  `bulunamadi` sonrası ticket-org kontrolü `gecersiz_girdi`; insert + audit diff'e
  `'ticket_id', v_ticket`; G40 ACL 4-param); (3) end create-or-replace (KK3 dalı —
  kaynak 20260828210000:156-202 grep'le teyit; ACL korunur, yorumla); (4)
  admin_list_support_sessions (KAPI: bayrak → p null → durum kapalı üçlü → imleç
  cast-sarma + ya-hiç-ya-çift; gövde iç sorgu case-when pencere/imleç/limit 51 +
  dış join'ler `join organizations` + `left join auth.users u` (`u.email::text`) +
  `left join profiles pr` + limit 50; DEFINER + search_path=public + G40 ACL).
- [ ] **Step 2: pgTAP 94 A-C** — KK12 fikstürü ve bölüm sırası AYNEN. Asgari assert'ler:
  A: has_function(jsonb)+prosecdef+search_path+ACL(anon/public false, authenticated true);
  bayraksız D94 → yetkisiz; p null / durum bozuk / imleç tek-kanat → gecersiz_girdi;
  'aktif' → yalnız S1; 'gecmis' → S2 var + S3 YOK (30g penceresi) + S1 YOK; 'tumu' →
  S1+S2, S3 YOK; salt_okuma türetimi (S1 decision null → true); admin_id/admin_email
  dolu; imleç sınır-dışlama (S1'in (started_at,id) imleciyle 'tumu' → S1 dönmez, S2
  döner). B: ticket negatif/pozitif + audit kanıtları (KK12). C: incident dalı + D94
  yetkisiz. plan(N) gerçek sayıyla.
- [ ] **Step 3: 90:721 imza güncelle.**
- [ ] **Step 4: Koş** — `npx -y supabase@2.116.0 test db` TÜM dosyalar yeşil (95 bekçisi
  dahil).
- [ ] **Step 5: Commit** — `feat(admin): G43 P3 — ticket bağı + start 4-param (drop+create) + end üçüncü dal + admin_list_support_sessions + pgTAP 94 A-C`

### Task 2: `/admin/sessions` ekranı + nav/router + "Tümünü kapat" taşıması

**Files:**
- Create: `apps/web/src/routes/admin/sessions.tsx`
- Create: `apps/web/src/features/platform-admin/api/oturumlar.ts` (KK10 — LAZY ev)
- Modify: `apps/web/src/features/platform-admin/api.ts` (barrel re-export)
- Modify: `apps/web/src/features/platform-admin/api/keys.ts` (`oturumlar(durum)` +
  başlık yorumu güncellemesi — KK10)
- Modify: `apps/web/src/components/layout/admin-nav-items.ts` (Oturumlar + History)
- Modify: `apps/web/src/routes/router.tsx` (lazy + rota + 2 bayat yorum)
- Modify: `apps/web/src/routes/admin/audit.tsx` (tumunuKapat sökümü + :36-42 eş-yorum
  güncellemesi; ölen import'lar: useState/useMutation/useQueryClient/Button/
  ConfirmDialog/toast/platformAdminKeys/endAllSupportSessions/mapSupportSessionError —
  doğrulama listesi)
- Modify: `apps/web/src/features/platform-admin/messages.ts` (`kabuk.oturumlar` +
  `oturumlar` ekran bloğu; `denetim.tumunuKapat.*` oturumlara TAŞINIR, ölü anahtar yok)
- Test: `apps/web/tests/routes/admin-sessions.test.tsx` (yeni),
  `apps/web/tests/routes/admin-audit.test.tsx` (tumunuKapat describe kalkar + "sayfada
  yok" asserti), `apps/web/tests/components/admin-shell.test.tsx` (7 öğe + sıra + ad),
  `apps/web/tests/features/platform-admin-messages.test.ts` (tumunuKapat referansları
  yeni yuvaya + :105-108 bayat "6. nav" test adı — doğrulama Ö2-e3)

**Interfaces:**
- Consumes: Task 1 RPC'si; `endSupportSession`/`endAllSupportSessions` (support-session
  api — değişmez); `useSession` (kendi-oturum tespiti).
- Produces: `fetchAdminSupportSessions(durum, imlec?): Promise<{ satirlar:
  AdminOturumSatiri[]; dahaVar: boolean }>` — `AdminOturumSatiri` 15 camelCase alan
  (16 kolon − daha_var); `imlec.ts` HAM `startedAt` (Date dönüşümü YASAK — P2 dersi);
  `platformAdminKeys.oturumlar(durum)`.

- [ ] **Step 1: API** — oturumlar.ts (doğrudan RPC, snake→camel, null'lu imleç); keys.ts
  anahtar + yorum.
- [ ] **Step 2: Ekran** — sessions.tsx (max-w-6xl + PageHeader):
  - Aktif bölüm: `useQuery(oturumlar('aktif'), …, { refetchInterval: 30_000 })`; kolonlar
    okul(link)/operatör(ad+e-posta)/mod(KK6 4-durumlu rozet)/gerekçe(truncate+title)/
    bağlı talep(link ya da tire)/kalan süre(KK6 canlı)/Kapat (ConfirmDialog →
    `endSupportSession(id)`; başarıda `veri()` invalidate + `satir.adminId ===
    session.user.id` ise `supportSessionKeys.self(userId)` setQueryData(null) —
    useSession'dan).
  - Geçmiş bölüm: `oturumlar('gecmis')` + "Daha fazla" (ekSatirlar kalıbı); kolonlar
    okul/operatör/başlangıç–bitiş/bitiş etiketi (KK6 5-halli `OTURUM_BITIS_ETIKETLERI`)/
    mod/bağlı talep.
  - Tümünü kapat: PageHeader actions; KK5 davranışı (koşulsuz etkin; disabled yalnız
    success∧0; önizleme n ya da "50'den fazla"; hata/pending'de sayısız açıklama).
  - 4 durum; yeni CardTitle'lar font-display font-bold.
- [ ] **Step 3: Nav + router + audit sökümü** (Files listesindeki kalemler).
- [ ] **Step 4: Testler** — sessions: aktif tablo + canlı süre (setSystemTime) + Kapat
  (kendi/başkası ayrımı — setQueryData yalnız kendinde) + önizleme (n + okul adları;
  dahaVar'da "50'den fazla"; liste HATALIYKEN düğme etkin asserti) + geçmiş birikimi +
  5-halli etiket; audit: düğme yok; shell: 7+sıra; messages: yeni yuva.
- [ ] **Step 5: Koş** — `npm run test -- admin-sessions admin-audit admin-shell
  platform-admin-messages kart-basligi` + `npm run typecheck`. Yeşil.
- [ ] **Step 6: Commit** — `feat(admin): G43 P3 — /admin/sessions envanteri + Tümünü kapat önizlemeli taşındı`

### Task 3: Oturum başlatma diyaloğuna isteğe bağlı talep bağı

**Files:**
- Modify: `apps/web/src/features/support-session/api.ts` (`startSupportSession` +
  `ticketId?` → `p_ticket_id`)
- Modify: `apps/web/src/features/support-session/components/oturum-baslat-dialog.tsx`
- Modify: `apps/web/src/features/support-session/messages.ts`
- Test: `apps/web/tests/features/use-destek-oturumu.test.tsx` (:127-137 payload asserti
  += p_ticket_id); diyaloğun kendi test dosyası VARSA o da (uygulayıcı
  `grep -rl OturumBaslatDialog apps/web/tests` çıktısını rapora yazar; yoksa davranış
  testleri use-destek-oturumu dosyasına eklenir — YENİ dosya açılmaz)

**Interfaces:** Task 1 4-param RPC; `fetchAdminSupportTickets('acik')` + istemci org
süzgeci (⚠ doğrulama K6: RPC global `limit 200` tavanlı — 200+ açık talepte okulun
talebi listeye gelmeyebilir ve alan sessizce gizlenir; KABUL, koda yorum + devir notu).

- [ ] **Step 1: API imzası** (`p_ticket_id: input.ticketId ?? null`).
- [ ] **Step 2: Diyalog** — gerekçe altına isteğe bağlı "Bağlı destek talebi" Select
  (SENTINEL "Bağlanmasın" varsayılan; org süzgeci; talep yoksa alan render edilmez;
  sorgu hatasında gizli — başlatma engellenmez, yorumlu).
- [ ] **Step 3: Testler** — payload (null varsayılan / seçimle uuid); org süzgeci;
  talepsizde alan yok.
- [ ] **Step 4: Koş** — ilgili vitest + typecheck. Yeşil.
- [ ] **Step 5: Commit** — `feat(admin): G43 P3 — oturum başlatmada isteğe bağlı destek talebi bağı`

### Task 4: Migration B — davet/audit zinciri + pgTAP 94-D

**Files:**
- Create: `supabase/migrations/20260901160000_g43_davet_aksiyonlari.sql`
- Modify: `supabase/tests/database/94_g43_oturum_kasasi.sql` (Bölüm D + plan(N))
- Modify: `supabase/tests/database/91_g39_denetim_kullanim.sql` (:272-276 iki sayı
  asserti 19→21 — plan(83) değişmez)
- Modify: `packages/shared/src/audit-actions.ts` (katalog + PLATFORM_AUDIT_ACTIONS
  19→21, SQL ile AYNI sırada sona)
- Modify: `apps/web/src/features/audit/etiketler.ts` (iki yeni etiket:
  `invitation.platform_resent: 'Davet platformca yenilendi'`,
  `security.password_reset_requested: 'Şifre sıfırlama gönderildi'`)
- Modify: `apps/web/tests/shared/platform-audit-actions.test.ts` (`DENETIM_MIGRATION_EKI`
  → `'20260901160000_g43_davet_aksiyonlari.sql'`; 19→21; sıra asserti yeni dizilimle)

**Interfaces:**
- Produces: `admin_list_org_invitations(p_org uuid)` → table(id uuid, email text,
  role text, created_at timestamptz, expires_at timestamptz, suresi_dolmus boolean) —
  personel rolleri süzgeçli, token'sız (KK7); `admin_resend_invitation(p_invitation_id
  uuid)` → jsonb {email, expires_at} — bayrak+aal2, audit `invitation.platform_resent`+ip;
  `admin_log_password_reset(p_org uuid, p_email text)` → void — bayrak, audit
  `security.password_reset_requested` (diff'te email; KK8);
  `admin_audit_actions()` 21 anahtar.

- [ ] **Step 1: Migration** — rollback yorumu; (a) list_invitations (KAPI: bayrak +
  p_org null `gecersiz_girdi` + org yok `bulunamadi`; where org + `accepted_at is null`
  + `i.role in ('owner','admin','teacher','accounting')`; order created_at desc;
  `(i.expires_at < now()) as suresi_dolmus`); (b) resend (bayrak → aal2 STRICT blok →
  davet yok/`accepted_at` dolu/rol personel-dışı → `bulunamadi`/`gecersiz_durum`;
  token+expires mantığı `20260808130000:166-200` SON tanımından — token
  `replace(gen_random_uuid()::text,'-','')`, `expires_at now()+interval '7 days'`
  kalıbı; dönüşte token YOK; audit `invitation.platform_resent` + `request_ip()`);
  (c) log_password_reset (bayrak; audit satırı; yorum: tetikleme-anı izi, eylemle
  atomik değil — auth ucu anon, tek iz budur); (d) admin_audit_actions
  create-or-replace — SON tanım `20260828230000` grep'le; diziye SONA iki anahtar;
  ⚠ IMMUTABLE + `set search_path` YAZILMAZ (Global Constraints istisnası; 91:281-288
  bekçileri). Üç yeni fonksiyonda G40 ACL.
- [ ] **Step 2: Zincir dosyaları** — shared katalog + PLATFORM listesi + etiketler +
  bekçi testi + 91 (Files listesi). `invitation.resent` (okul-içi) LİSTEYE GİRMEZ.
- [ ] **Step 3: pgTAP 94-D** — fikstüre A94'e personel daveti (bekleyen) + veli daveti
  (role='parent') + kabul edilmiş davet; assert'ler: iki yeni fonksiyon has_function +
  ACL; bayraksız → yetkisiz; liste: bekleyen personel DÖNER, veli DÖNMEZ, kabul edilmiş
  DÖNMEZ, kolonlarda token YOK; suresi_dolmus; resend aal2'siz → mfa_gerekli; aal2'yle:
  token DEĞİŞİR + expires ileri + audit `invitation.platform_resent` + dönüş jsonb'de
  token anahtarı YOK; kabul edilmişe → gecersiz_durum; veli davetine → gecersiz_durum;
  log_password_reset audit satırı; `admin_audit_actions()` 21 + yeni iki anahtar içerir.
  plan(N) güncellenir.
- [ ] **Step 4: Koş** — `npx -y supabase@2.116.0 test db` + `cd apps/web && npm run
  test -- platform-audit-actions audit-etiketleri` + `npm run typecheck`. Yeşil.
- [ ] **Step 5: Commit** — `feat(admin): G43 P3 — davet aksiyonları (MFA'lı platform resend, linksiz) + şifre-sıfırlama izi + audit zinciri 21 anahtar + pgTAP 94-D`

### Task 5: "Kullanıcılar" sekmesi — davet tablosu + yenile + şifre sıfırlama

**Files:**
- Modify: `apps/web/src/routes/admin/organizations/detail.tsx` (sekme YENİDEN
  YAPILANDIRILIR — doğrulama K7: staff-boş erken dönüş kalkar, iki bağımsız bölüm)
- Modify: `apps/web/src/features/platform-admin/api/organizations.ts`
  (`fetchOrgInvitations` + `resendOrgInvitation` + `logPasswordReset` — doğrudan RPC)
- Modify: `apps/web/src/features/platform-admin/api/keys.ts` (`invitations(orgId)`)
- Modify: `apps/web/src/features/platform-admin/messages.ts` (`sekmeler.personel` →
  `'Kullanıcılar'`; personel bloğuna davet/şifre metinleri)
- Modify: `apps/web/src/features/platform-admin/messages.ts` hata haritası gerekiyorsa
  (`mfa_gerekli` zaten var — P1)
- Test: `apps/web/tests/routes/admin-org-detail.test.tsx` (davet tablosu + resend +
  sekme adı) + Create: `apps/web/tests/routes/admin-org-detail-turnstile.test.tsx`
  (şifre akışı — `vi.stubEnv('VITE_TURNSTILE_SITE_KEY',…)` kalıbı,
  forgot-password-turnstile.test.tsx:79,104 emsali — doğrulama Ö3)

**Interfaces:**
- Consumes: Task 4 RPC'leri; `sendPasswordReset` (auth/api.ts:56-62); `TurnstileWidget`
  (forgot-password.tsx:119 kullanım kalıbı).

- [ ] **Step 1: API** — üç fetch (snake→camel; resend dönüşü `{email, expiresAt}` —
  token alanı YOK).
- [ ] **Step 2: Sekme** — etiket 'Kullanıcılar'; erken dönüş yapısı bölünür: (a) aktif
  üyeler tablosu (mevcut içerik + satır aksiyonu "Şifre sıfırlama gönder": onay diyaloğu
  — kime gideceği yazılı; Turnstile KOŞULLU [KK8]; onayda `sendPasswordReset(email,
  token?)` → başarıda toast + best-effort `logPasswordReset(orgId, email)` [hatası
  yutulur, yorumlu]); (b) "Bekleyen davetler" bölümü (bağımsız sorgu/durumlar): kolonlar
  e-posta/rol(RoleBadge+toRole)/oluşturulma/durum çipi (Bekliyor info · Süresi dolmuş
  warning)/aksiyon "Daveti yenile" (onay diyaloğu → `resendOrgInvitation` → başarı
  toast'ı `personel.davetYenilendi` — metinde LINK YOK, "okul yeni linki Üyeler
  ekranından kopyalayabilir" cümlesi; `mfa_gerekli` hatası mapPlatformAdminError'la) +
  invalidate `invitations(orgId)`. Boş/hata halleri bölüm-yerel.
- [ ] **Step 3: Testler** — ana dosya: sekme adı, davet tablosu (veli davetinin
  GÖRÜNMEDİĞİ asserti fetch mock'uyla anlamsız — RPC süzüyor; yerine bekleyen/dolmuş
  çipleri), yenile → RPC + toast'ta token/link OLMADIĞI; turnstile dosyası: stubEnv'li
  — widget render + token'sız buton disabled + token'la sendPasswordReset doğru
  e-postayla + logPasswordReset çağrısı; stubEnv'siz describe: widget yok + doğrudan
  gönderilebilir.
- [ ] **Step 4: Koş** — `npm run test -- admin-org-detail kart-basligi` + typecheck. Yeşil.
- [ ] **Step 5: Commit** — `feat(admin): G43 P3 — Kullanıcılar sekmesi: bekleyen personel davetleri + MFA'lı linksiz yenileme + Turnstile'lı şifre sıfırlama`

### Task 6: Kapanış — doküman + tam süit + duman

**Files:**
- Modify: `teknik-mimari.md` (§5.4'e G43 P3 revizyon bloğu: envanter + ticket bağı +
  end üçüncü dal + davet istisnası [kara-liste ilişkisi AÇIKÇA] + şifre-izi; §5'teki
  cross-tenant DEFINER RPC sayacı güncellenir — P2'nin `admin_search_organizations`'ı
  dahil yeniden sayılır [doğrulama K7-e3]; üslup: recon-8 §7 kalıbı)
- Modify: `docs/audit/43-platform-admin-denetimi.md` (§3b 2/3/5 ✅; matris 162 tam ✅,
  168/176/177 ✅; §6 notları; ⚠ üç adlandırılmış "Paket 3 devri" ibaresi
  [:116, :161, :172 — sıralama, support-200, requests-imleç] "Paket 3 sonrası devir
  (bilinçli açık)" diye tazelenir — doğrulama Ö6)
- (Kod dosyası YOK)

- [ ] **Step 1: Tam süit** — pgTAP + vitest + build + lint + check:bundle; çıktılar rapora.
- [ ] **Step 2: Canlı duman** (Playwright MCP; sıfırıncı adım TOTP/aal2 — P1/P2 kalıbı):
  (a) /admin/sessions nav + aktif oturum (ticket bağlı aç) + canlı süre + talep linki;
  (b) satır Kapat → şerit anında; (c) Tümünü kapat önizlemesi; (d) audit'te düğme yok;
  (e) Kullanıcılar: bekleyen davet + "Daveti yenile" → toast'ta LINK YOK + okul
  panelinde (Üyeler) linkin değiştiği; (f) şifre sıfırlama: yerelde Turnstile İNERT
  (site-key yok — captcha yolu yalnız prod'da; doğrulama Ö3) → gönder → e-posta yerel
  SMTP kutusuna düşer (`config.toml [local_smtp]`, port 54324 — Inbucket adı BAYAT;
  ⚠ `email_sent` saatlik 2 sınırı: tek deneme yap) + audit satırı SQL'le kanıtla.
  İki temada tur; fikstürler geri alınır.
- [ ] **Step 3: Doküman commit'i** — `docs(admin): G43 P3 kapanış — teknik-mimari §5.4 revizyonu + denetim işaretleri + devir tazelemeleri`.

---

## Devir (BİLİNÇLİ kapsam dışı — adlarıyla)
- **Denetim raporunun adlandırılmış üç devri (Paket 3 SONRASI):** okul listesi kullanıcı
  seçimli sıralama; /admin/support 200 sınırının görünür/imleçli hâle gelmesi;
  /admin/requests imleçli sayfalama (doğrulama Ö6 — Task 6 raporda tazeler).
- Talep-seçim listesinin 200'lük global tavanı (Task 3 yorumu).
- `ended_by='incident'` üç üreticisinin (kill-switch / bayrak-trigger / operatör-kapatma)
  envanterde tek etikette birleşmesi — aktör kolonu ayrıştırır, ayrı etiket YAGNI.
- Okul tarafında geçmiş oturum görünürlüğü; 2 saat tavanında soğuma; denetim aktör
  filtresi/CSV; /admin/operators; P1/P2 devirleri.
