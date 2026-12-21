# G83 — C1-E1: Kanal Bağımsız E-posta İşleri (Envanter Rev. 2 C1, Paket E birinci yarı) — Uygulama Planı

> **For agentic workers:** `fable-opus-sonnet` ile tek dalga (Opus böler → Sonnet-A ‖ Sonnet-B → Opus denetler). Fable kod yazmaz. Her Workflow
> çağrısından ÖNCE `cd "E:/Proje/Kayıt"`. Temiz çalışma ağacıyla başlanır (`git status` boş, `dev`; canlı `aa9b3fed`). Brainstorming
> sınıflandırması: **bounded** (var olan davet/outbox/şablon/abonelik akışlarına dar eklemeler; kullanıcı 2026-09-22 "4 kalem, başlat").

**Hedef:** Resend/domain (A1 🔒) gelmeden değer üreten dört e-posta kalemi: (T1) **veli davetini yenile** (yeni bağlantı + 7 gün; personel
"yeniden gönder" ikizi) · (T2) **e-posta kuyruğu ekranı `/admin/emails`** (`trial_notifications` listesi + hatalı satırı yeniden dene) · (T3)
**şablon bekçisi + `emails/sure-doldu.html`** (deneme süresi doldu şablonu; gönderimi E-2) · (T4) **okul tarafında görünürlük** (Ayarlar › Abonelik
› Plan: deneme bitiş hatırlatmalarının durumu). Kanal gerektirenler (gerçek gönderim, davet e-postası, `attendance_alerts` kanalı, `/reminders/rules`,
Duyurular "Toplu İletişim", planlı bakım e-postası, kura sonuç özeti gönderimi) **E-2**'de (A1 sonrası).

**Mimari:** İki migration: `20260923190000_g83_veli_davet_yenile.sql` (`resend_parent_invitation`) ve `20260923200000_g83_eposta_kuyrugu.sql`
(`admin_list_trial_notifications`, `admin_retry_trial_notification`, `trial_notifications` org-select politikası + `grant select`, denetim
`trial_email.retried` → **üç bekçi**: `packages/shared/src/audit-actions.ts`, pgTAP 91/94 kardinalite 29→30, `DENETIM_MIGRATION_EKI`). İstemci:
`resendParentInvitation` + veli detayında "Daveti yenile" + bağlantı kopyalama (çocuk detayı `panoyaKopyala` + `inviteLink` kalıbı); `/admin/emails`
rotası (`AdminTablo`, durum süzgeci, yeniden dene) + nav + Sistem kartından bağlantı; `emails/sure-doldu.html` + README; abonelik planı sayfasında
hatırlatma durumu bloğu. EF DEĞİŞMEZ (`trial-emails` kanal fail-closed aynen).

**Stack:** PostgreSQL/pgTAP; React 19 + TanStack Query + react-router; `components/ui` (`Button`, `Select`, `Badge`, `EmptyState`, `Skeleton`,
`AdminTablo`); vitest/RTL; Playwright.

**Spec:** bu planın §0'ı. Kaynak: envanter Rev. 2 C1, G72 spec §8 kapsam dışı, rapor 73 §5, `emails/README.md`, teknik-mimari §8.4.

---

## §0 Keşif ve karar kaydı (Fable, 2026-09-22)

| # | Kalem | Bulgu / karar |
|---|---|---|
| K1 | **T1 davet yenile** | Veli daveti bugün e-postayla DEĞİL bağlantı kopyalamayla iletiliyor (`create_parent_invitation` `{invitation_id, token, email, role}` döner; çocuk detayı `routes/children/detail.tsx:359-368` `panoyaKopyala(inviteLink(token))`; `/guardians` yalnız toast). Bekleyen davet varken RPC `davet_zaten_var` → toast. Personelde `resend_staff_invitation(p_invitation_id)` (`20260808130000:166-198`: `davet_bulunamadi` / `yetkisiz` [`member.invite`] / `davet_kullanilmis`; yeni token + 7 gün; denetim `invitation.resent` [katalogda VAR]). **Karar:** `resend_parent_invitation(p_org uuid, p_guardian_id uuid) returns jsonb {invitation_id, token, email}` — kapılar `yetkisiz` (`org.admin`, `create_parent_invitation` ile aynı) → `gecersiz_girdi` (veli yok / silinmiş / başka org) → `zaten_bagli` (`guardians.user_id` dolu) → `davet_bulunamadi` (bekleyen [accepted_at null] davet yok — süresi dolmuş olsa da bekleyen sayılır, yenilenir) → yeni token + `expires_at = now() + 7 gün` + denetim `invitation.resent` (`diff {email, guardian_id}`). Veli detayında `portalDurumu === 'davet_gonderildi'` iken "Daveti yenile" → RPC → bağlantı panoya + toast (çocuk detayı kalıbı AYNEN); ayrıca "Portala davet et" başarı toast'ı da bağlantıyı panoya kopyalar (bugün kopyalamıyor — tutarlılık). |
| K2 | **T2 kuyruk ekranı** | `trial_notifications` (`20260922100000:42-56`: `asama 7g/1g`, `durum bekliyor/gonderildi/hata`, `deneme_sayisi`, `claimed_at`, `sent_at`, `saglayici_id`, `hata_mesaji`); RLS açık, yalnız `mfa_aal2_kapisi` restrictive (:68); `admin_trial_notification_summary()` DEFINER, kapı yalnız `is_platform_admin` (aal2 yok — e2e yorumu), `grant execute … to authenticated`. Panelde yalnız özet kartı; satır listesi/yeniden deneme yok. **Karar:** `admin_list_trial_notifications(p_durum text default null, p_limit int default 200) returns table (id, organization_id, organization_name, asama, durum, deneme_sayisi, period_end, claimed_at, sent_at, saglayici_id, hata_mesaji, created_at)` DEFINER, kapı özetle AYNI (`is_platform_admin`), `created_at desc`, `p_limit` 1..500 (`gecersiz_girdi`), `p_durum` yalnız üç değer ya da null; `admin_retry_trial_notification(p_id uuid) returns void` DEFINER — `is_platform_admin` + `aal2` (`mfa_gerekli`; yazma eylemi, g70 admin RPC kalıbı), yalnız `durum = 'hata'` → `durum = 'bekliyor', hata_mesaji = null, claimed_at = null` (`deneme_sayisi` KORUNUR), aksi `gecersiz_girdi`; `bulunamadi`; denetim `trial_email.retried` (`organization_id` = satırın org'u, `entity_type 'trial_notification'`, `entity_id` = id, `diff {asama, deneme_sayisi}`). Ekran `/admin/emails`: durum `Select` (tümü/bekliyor/gonderildi/hata), `AdminTablo` (okul, aşama, durum `Badge` [bekliyor `neutral`, gonderildi `success`, hata `danger`], deneme, dönem sonu, gönderim/hata zamanı, hata mesajı kısaltılmış, "Yeniden dene" yalnız hatalıda → `ConfirmDialog`), 4 durum, `refetchInterval 60_000`; nav "Sistem" grubuna "E-postalar" (nav H1 paritesi: `kabuk.epostalar === epostaKuyrugu.baslik`); `DenemeEpostalariKarti`'ye "Kuyruğu aç" bağlantısı (`Link to="/admin/emails"`). |
| K3 | **T3 şablon bekçisi** | `emails/` 4 dosya; `config.toml` `[auth.email.template.invite/confirmation/recovery]` `content_path ./emails/*.html` (:257-267); `deneme-bitis.html` sablon.ts ile parite testi VAR (`tests/functions/trial-emails-sablon.test.ts`, `node:fs` kalıbı). "Süre doldu" şablonu yok. **Karar:** `apps/web/tests/emails-sablon-paritesi.test.ts` (yeni; `readFileSync` kalıbı): (a) `config.toml`'daki her `content_path` dosyası var; (b) `emails/*.html` içinde Auth türü olanlar (`davet`, `dogrulama`, `sifre-sifirlama`) `config.toml`'da TAM BİR kez bağlı; (c) her `.html` başında `SÜRÜM v<majör>.<minör>-<yyyy>-<aa>` etiketi; (d) README "Şablon seti" tablosu her dosyayı listeler. `emails/sure-doldu.html` (yeni; `deneme-bitis.html` tasarım kurallarıyla — README §"Tasarım kuralları"; değişkenler `{{ .OkulAdi }}`, `{{ .BitisTarihi }}`, `{{ .YukseltmeURL }}` + `{{ .DestekEposta }}`; ton kurumsal, terimsiz: deneme süresi doldu, giriş yapılabilir ama okul işlemleri kapalı [`/subscription-expired` davranışı], paket seçilince kaldığı yerden devam; veri saklama süresi VAADEDİLMEZ [A3 hukukçu]); `SÜRÜM v1.0-2026-09`; README tabloya satır (Supabase türü YOK, bağlanmaz, gönderimi E-2) + Sürüm Geçmişi satırı. `config.toml` ve `sablon.ts` DEĞİŞMEZ. |
| K4 | **T4 okul tarafı görünürlük** | `/settings/abonelik/plan` (`routes/settings/abonelik/plan.tsx`, `features/subscription/api.ts` `fetchSubscription`, `isTrialEndingSoon`). Okul `trial_notifications`'ı okuyamaz (politika yok, grant yok). **Karar:** politika `trial_notifications_org_select` `for select using (public.role_can(coalesce(public.current_role(organization_id), ''), 'org.admin'))` + `grant select on public.trial_notifications to authenticated` (G40 kapalı grant modeli — açık grant; `mfa_aal2_kapisi` restrictive aynen); istemci `fetchTrialNotificationsForOrg(orgId)` (PostgREST `select asama,durum,sent_at,created_at` `order created_at desc`), yalnız `status === 'trialing'` iken "Deneme hatırlatmaları" bloğu: 7 gün / 1 gün satırları — `gonderildi (tarih)` / `bekliyor` / `gönderilemedi` / henüz yok; sözlük `SUBSCRIPTION_METIN.hatirlatmalar.*`. |
| K5 | Denetim kataloğu | `trial_email.retried` YENİ → (1) `packages/shared/src/audit-actions.ts` (migration literali testi `tests/shared/audit-actions.test.ts`), (2) `admin_audit_actions()` `create or replace` 30 eleman + pgTAP 91/94 kardinalite 29→30, (3) `tests/shared/platform-audit-actions.test.ts` `DENETIM_MIGRATION_EKI` → `20260923200000_g83_eposta_kuyrugu.sql`, (4) `features/audit/etiketler.ts` "E-posta yeniden kuyruğa alındı". `invitation.resent` zaten katalogda (etiket var). |
| K6 | Damgalar | `20260923190000` < `20260923200000` (ikisi de `20260923180000`'den büyük); CLAUDE.md damga Fable kapanışta. |
| K7 | Kapsam dışı | gerçek gönderim / Resend (E-2) · davet e-postası · `sure-doldu` için `trial-emails` `0g` aşaması (E-2; DB `asama` check'i değişmez) · kura sonuç özeti şablonu (E-2, ayrı içerik kararı) · kuyrukta toplu yeniden dene · okul tarafında yeniden gönder. |

## Küresel kısıtlar

- Migration: rollback yorumu; fonksiyon yaratan migration üçlü revoke + `grant execute … to authenticated` (yazma RPC'si de authenticated — kapı gövdede);
  `not in (select` YASAK; DB enum/check DEĞİŞMEZ; `95_g40` yeşil; yeni tablo politikası + açık `grant select`.
- pgTAP: `plan(N)` hizalı; mevcut assert'ler DEĞİŞMEZ (91/94 kardinalite assert'i hariç); Sonnet'ler `db reset`/`test db` KOŞMAZ (psql -f sözdizimi
  denemesi `begin … rollback`); uygulama + kırmızı-önce Opus/Fable.
- `apps/web`: metin yalnız sözlükten; ham `<button>`/`<input>`/`<a>` (iç rota için `Link`) yok; Badge 5 tone; nav H1 paritesi (`tests/h1-parite-guard.test.ts`
  ve `admin-shell.test.tsx` nav sayımı güncellenir); 4 durum (yükleniyor/boş/hata/yetkisiz); `npm run build` KOŞMAZ.
- `emails/*.html`: README tasarım kuralları; Go-template `{{ .X }}` değişkenleri; Türkçe, jargonsuz; marka `İLK ADIM PORTAL`.
- Fable taslak dokümanları scratchpad'de; kapsam adları `ls`'ten; grep ölçütleri yorum saymaz.

## Arayüzler (Opus bölmeden ÖNCE sabit)

- **SQL:** `public.resend_parent_invitation(p_org uuid, p_guardian_id uuid) returns jsonb` → `{ invitation_id, token, email }`; hatalar `yetkisiz | gecersiz_girdi |
  zaten_bagli | davet_bulunamadi`. `public.admin_list_trial_notifications(p_durum text default null, p_limit int default 200) returns table (…K2…)`; hatalar
  `yetkisiz | gecersiz_girdi`. `public.admin_retry_trial_notification(p_id uuid) returns void`; hatalar `yetkisiz | mfa_gerekli | bulunamadi | gecersiz_girdi`.
- **İstemci API:** `resendParentInvitation(orgId: string, guardianId: string): Promise<{ invitationId: string; token: string; email: string }>`
  (`features/guardians/api.ts`); `fetchAdminTrialNotifications(durum: TrialDurum | null): Promise<TrialNotificationRow[]>` ve
  `retryTrialNotification(id: string): Promise<void>` (`features/platform-admin/api/trial-emails.ts`; `TrialNotificationRow` camelCase);
  `platformAdminKeys.trialEmailList(durum)` = `['platform-admin','veri','trial-emails','list', durum ?? 'tumu']`; `fetchTrialNotificationsForOrg(orgId):
  Promise<Array<{ asama: '7g' | '1g'; durum: 'bekliyor' | 'gonderildi' | 'hata'; sentAt: string | null; createdAt: string }>>` (`features/subscription/api.ts`),
  `subscriptionKeys.hatirlatmalar(orgId)`.
- **Sözlük:** `GUARDIANS_METIN.davet.yenile`, `.yenilendi` ("Yeni davet bağlantısı panoya kopyalandı."), `.kopyalandi`; hata `davet_bulunamadi`;
  `PLATFORM_ADMIN_METIN.kabuk.epostalar` = `PLATFORM_ADMIN_METIN.epostaKuyrugu.baslik` ("E-postalar"); `epostaKuyrugu.{aciklama, suzgec{tumu,bekliyor,gonderildi,
  hata}, kolon{okul,asama,durum,deneme,donemSonu,zaman,hata}, asama{7g,1g}, durum{bekliyor,gonderildi,hata}, yenidenDene, yenidenDeneOnay{baslik,aciklama,onayla},
  yenidenKuyrukta, bos, hata{baslik,aciklama,tekrarDene}}`; `denemeEpostalari.kuyruguAc`; `etiketler.ts` `'trial_email.retried'`; `SUBSCRIPTION_METIN.hatirlatmalar.
  {baslik, aciklama, asama{7g,1g}, durum{gonderildi(tarih), bekliyor, hata, yok}}`.

---

## Dalga A — Tek koşu (`G83-A`) — Sonnet-A ‖ Sonnet-B

Opus dengeleme serbest: T3 (`emails/sure-doldu.html` + README + parite testi) ve T4 istemci Sonnet-A'ya verilebilir.

### Sonnet-A — SQL + denetim bekçileri + T3 (yalnız bu dosyalar)

**Dosyalar (yalnız bunlar):**
- Create: `supabase/migrations/20260923190000_g83_veli_davet_yenile.sql`, `supabase/migrations/20260923200000_g83_eposta_kuyrugu.sql`
- Modify: `supabase/tests/database/116_g68_veliler.sql` (`plan(32)` → +6), `supabase/tests/database/120_g72_deneme_bitis.sql` (`plan(59)` → +9),
  `supabase/tests/database/91_g39_denetim_kullanim.sql`, `supabase/tests/database/94_g43_oturum_kasasi.sql` (kardinalite 29 → 30)
- Modify: `packages/shared/src/audit-actions.ts`, `apps/web/tests/shared/platform-audit-actions.test.ts`
- Create: `emails/sure-doldu.html`, `apps/web/tests/emails-sablon-paritesi.test.ts` · Modify: `emails/README.md`

**Adımlar:**
1. `20260923190000`: rollback yorumu; `resend_parent_invitation` (K1; `resend_staff_invitation` gövde kalıbı + `create_parent_invitation` kapıları;
   bekleyen davet: `invitations where organization_id = p_org and guardian_id = p_guardian_id and accepted_at is null order by created_at desc limit 1`);
   üçlü revoke + `grant execute … to authenticated`.
2. `20260923200000`: rollback yorumu; `admin_list_trial_notifications`, `admin_retry_trial_notification` (K2); politika `trial_notifications_org_select` +
   `grant select on public.trial_notifications to authenticated` (K4); `admin_audit_actions()` 30 eleman (`create or replace`, `immutable`, son dizi +
   `'trial_email.retried'`); üçlü revoke + grant'lar.
3. pgTAP 116 +6 (has_function; admin yeniler → token değişti + `expires_at` > önceki + `invitation.resent` satırı; bekleyen davet yok → `davet_bulunamadi`;
   `user_id` dolu → `zaten_bagli`; teacher → `yetkisiz`; başka org'un velisi → `gecersiz_girdi`). pgTAP 120 +9 (list: platform admin ≥ 1 satır + `p_durum='hata'`
   süzer; üye → `yetkisiz`; `p_limit 0` → `gecersiz_girdi`; retry: hata → bekliyor + `hata_mesaji` null + `deneme_sayisi` korunur + audit satırı; bekliyor →
   `gecersiz_girdi`; aal1 → `mfa_gerekli`; org-select: owner kendi org'unun satırlarını görür [≥1], başka org 0, teacher 0). 91/94 kardinalite 30.
4. `audit-actions.ts` iki diziye `'trial_email.retried'`; `platform-audit-actions.test.ts` `DENETIM_MIGRATION_EKI = '20260923200000_g83_eposta_kuyrugu.sql'`.
5. T3: `emails/sure-doldu.html` (K3) + README tablo/sürüm satırı; `emails-sablon-paritesi.test.ts` (a-d) — kırmızı önce: (c) eksik sürüm etiketiyle geçici
   dosya değil, mevcut dosyalarla yeşil; bekçinin kırmızı kanıtı Opus mutasyonuyla (README satırı silinince KIRMIZI).
6. `psql -f` sözdizimi denemesi (iki migration); `git diff --name-only` yalnız kapsam.

**Kabul (Sonnet-A):** (1) iki migration rollback + revoke/grant, `not in (select` 0, damgalar K6; (2) üç RPC imzası ve hata kodları Arayüzler ile birebir;
politika + grant; `admin_audit_actions` 30; (3) pgTAP 116 `plan(38)`, 120 `plan(68)`, 91/94 kardinalite 30; mevcut assert'ler değişmedi; (4) `audit-actions.ts` +
`DENETIM_MIGRATION_EKI` güncel; (5) `sure-doldu.html` sürüm etiketi + 4 değişken + README satırları; parite testi 4 assert grubu yeşil; (6) diff yalnız kapsam.

### Sonnet-B — İstemci: davet yenile · kuyruk ekranı · abonelik hatırlatmaları + testler (yalnız bu dosyalar)

**Dosyalar (yalnız bunlar):**
- Modify: `apps/web/src/features/guardians/api.ts`, `apps/web/src/features/guardians/use-veliler.ts`, `apps/web/src/features/guardians/messages.ts`,
  `apps/web/src/features/guardians/components/veli-detay-sheet.tsx`
- Modify: `apps/web/src/features/platform-admin/api/trial-emails.ts`, `apps/web/src/features/platform-admin/api/keys.ts`,
  `apps/web/src/features/platform-admin/messages.ts`, `apps/web/src/features/platform-admin/components/deneme-epostalari-karti.tsx`,
  `apps/web/src/components/layout/admin-nav-items.ts`, `apps/web/src/routes/router.tsx`, `apps/web/src/features/audit/etiketler.ts`
- Create: `apps/web/src/routes/admin/emails.tsx`
- Modify: `apps/web/src/features/subscription/api.ts`, `apps/web/src/features/subscription/messages.ts`, `apps/web/src/routes/settings/abonelik/plan.tsx`
- Modify (test): `apps/web/tests/features/guardians/veli-detay-sheet.test.tsx`, `apps/web/tests/features/guardians/use-veliler.test.tsx`,
  `apps/web/tests/routes/admin-system.test.tsx`, `apps/web/tests/components/admin-shell.test.tsx`, `apps/web/tests/h1-parite-guard.test.ts` (yalnız liste
  güncellemesi gerekiyorsa), `apps/web/tests/routes/settings-subscription.test.tsx`, `apps/web/tests/features/platform-admin-api.test.ts`
- Create (test): `apps/web/tests/routes/admin-emails.test.tsx` · Modify (e2e): `apps/web/e2e/platform-sistem-egilim.spec.ts`

**Adımlar:**
1. **T1:** `resendParentInvitation` (rpc `resend_parent_invitation` `{p_org, p_guardian_id}`); `use-veliler.ts` `davetYenile` mutation (başarıda
   `panoyaKopyala(inviteLink(token), …)` — çocuk detayı `routes/children/detail.tsx:359-368` kalıbı; `panoyaKopyala`/`inviteLink` mevcut modüllerden import) ve
   mevcut `davetGonder` başarısı da bağlantıyı kopyalar; `veli-detay-sheet.tsx` `portalDurumu === 'davet_gonderildi'` iken "Daveti yenile" (`onDavetYenile`,
   `davetYenileniyor` prop'ları). Hata sözlüğü `davet_bulunamadi`. Testler: veli-detay-sheet +2 (düğme yalnız `davet_gonderildi`'de; tık → prop), use-veliler +2
   (rpc gövdesi; başarıda pano + toast).
2. **T2:** `trial-emails.ts` `fetchAdminTrialNotifications` / `retryTrialNotification` + `TrialNotificationRow`; keys; `routes/admin/emails.tsx` (K2; `AdminTablo`
   emsali `routes/admin/organizations/index.tsx`; yetkisiz `YetkisizTamSayfa`; `PageHeader` H1 = `epostaKuyrugu.baslik`); `router.tsx` lazy + `{ path: '/admin/emails' }`
   (`/admin/system` yanına); `admin-nav-items.ts` Sistem grubuna `{ to: '/admin/emails', label: kabuk.epostalar, icon: Mail }` (lucide); `deneme-epostalari-karti.tsx`
   `Link` "Kuyruğu aç"; `etiketler.ts`. Testler: `admin-emails.test.tsx` (yeni: yükleniyor / boş / hata / yetkisiz / liste 3 satır + rozet tonları / yeniden dene
   yalnız hatalıda → ConfirmDialog → `retryTrialNotification(id)` + invalidate); `admin-system.test.tsx` +1 (bağlantı `href="/admin/emails"`); `admin-shell.test.tsx`
   nav sayımı; `h1-parite-guard.test.ts` gerekirse; `platform-admin-api.test.ts` +1 (anahtar `veri()` önekiyle). e2e +2 (nav'dan `/admin/emails`, H1 + boş/liste
   durumu; yerel DB'de satır olmayabilir → `bos` ya da tablo, ikisinden biri).
3. **T4:** `subscription/api.ts` `fetchTrialNotificationsForOrg` + `subscriptionKeys.hatirlatmalar`; `plan.tsx` yalnız `trialing`de "Deneme hatırlatmaları" bloğu
   (7g / 1g satırı, `durum.*`); sözlük. Test `settings-subscription.test.tsx` +2 (trialing'de blok + gönderildi tarihi; active'de blok YOK).
4. `npx tsc --noEmit` 0; `npx eslint` değişen dosyalar 0; hedefli vitest (yukarıdaki 8 test dosyası + `design-guard` + `h1-parite-guard` + `platform-admin-messages`)
   yeşil. Kırmızı önce: T1/T2/T4 yeni testleri eski kodda KIRMIZI.

**Kabul (Sonnet-B):** (1) API imzaları/anahtarlar Arayüzler ile birebir; (2) "Daveti yenile" yalnız `davet_gonderildi`de; her iki davet başarısı bağlantıyı panoya
kopyalar; (3) `/admin/emails` 4 durum + süzgeç + yeniden dene (yalnız hata) + nav + kart bağlantısı; H1 = nav etiketi; (4) abonelik bloğu yalnız `trialing`; (5) metin
yalnız sözlükten; Badge tone yalnız neutral/success/danger; (6) testler: veli-detay-sheet +2, use-veliler +2, admin-emails yeni, admin-system +1, admin-shell güncel,
settings-subscription +2, api +1, e2e +2; tsc/eslint 0; (7) diff yalnız kapsam.

### Opus kapısı (Dalga A)

- Sahiplik: A (`supabase/**`, `packages/shared/src/audit-actions.ts`, `platform-audit-actions.test.ts`, `emails/**`, `emails-sablon-paritesi.test.ts`), B (kalan
  `apps/web/**`); ortak yok.
- `npx -y supabase@2.116.0 db reset` + `test db` → 128 dosya, **6134 + 6 + 9 = 6149** PASS; `95_g40` yeşil; `migration-not-in-guard` yeşil; `tests/shared/audit-actions.test.ts`
  + `platform-audit-actions.test.ts` yeşil (üç bekçi). `tsc` 0, `eslint apps/web/src apps/web/tests packages/shared/src` 0; hedefli vitest + bekçiler yeşil; e2e
  `platform-sistem-egilim` yerelde yeşil.
- Mutasyonlar: (a) `resend_parent_invitation`'dan `accepted_at is null` koşulu çıkınca 116 `davet_kullanilmis`/`zaten_bagli` assert'i KIRMIZI; (b) retry'dan `durum = 'hata'`
  koşulu çıkınca 120 `gecersiz_girdi` assert'i KIRMIZI; (c) politika `org.admin` → `org.staff` olunca teacher-0 assert'i KIRMIZI; (d) README tablosundan `sure-doldu.html`
  satırı silinince parite testi KIRMIZI; (e) `emails.tsx`'te "Yeniden dene" tüm satırlara çıkınca test KIRMIZI; (f) `plan.tsx` bloğu `active`de de çıkınca test KIRMIZI.
- Karar: kabul / ret (bulgu → sahibi, en fazla 2 tur) / yükseltildi.

> **A KAPANDI 2026-09-22** — `wf_ac629657` (10 ajan ≈ 1,88 M, 76 dk, kabul tur 2). Commit'ler `be926815` (A) · `46fa824b` (B). **G83 KAPANDI** — rapor `docs/audit/83-eposta-kanal-bagimsiz.md`.

## Kapanış (Fable)

`npm run build` + `npm run lint` + `check:bundle` + TAM vitest + `db reset`/`test db` (6149) + e2e → iki `feat(g83)` commit'i → rapor
`docs/audit/83-eposta-kanal-bagimsiz.md` → teknik-mimari §7.2x (davet yenile), §7.2ab (kuyruk ekranı + retry + org-select), §8.4 (şablon seti +
bekçi), §7.2q (katalog), §19 → CLAUDE.md damga `20260923200000` → envanter C1 (E-1 KAPANDI, E-2 kalemleri) → `emails/README.md` zaten A'da → hafıza.
Push YOK.

**Tahmin:** 1 koşu · 4-7 ajan ≈ 1,4–1,8 M · ≈ 55 dk.
