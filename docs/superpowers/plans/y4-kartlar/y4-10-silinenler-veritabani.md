# Y4-10 — Silinenler, veritabanı: mesaj / gelişim / okundu tabloları, veliye özgü işlevler, ölü program ve şemalar (paket kartı)

> **DURUM: KAPANDI 2026-11-30** (onay: kullanıcı "Onaylıyorum"; yazıldı 2026-11-29; P1 ‖ P2 birlikte koştu; lider
> kabulü ve koşu kaydı aşağıda; commit onayı "Evet, commit at").
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — lider Fable 5.2 (efor `high`) kod yazmaz; her paket ayrı bir Opus 5.5 alt
> oturumudur (`start_session`, `user_asked`, `fresh`, `wake_when_done`; `use_worktree` yok — aynı klasör, `dev` dalı).
> Aşama planı: `docs/superpowers/plans/2026-11-17-y4-tek-yonetici-ekranlar-plani.md` (Y4-10 satırı, Global Constraints,
> Review Focus 3 ve 4). Tasarım: `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` ("Kaldırılanlar").

**Hedef:** Arayüzü Y4-9a / Y4-9b / Y4-9c'de silinen özelliklerin veritabanı ve sunucu tarafı da kalkar: beş tablo, on iki
işlev, üç işlevdeki ölü dallar, çağıranı kalmayan `manage-staff` programı ve tüketicisi kalmayan ortak paket şemaları.

**Yaklaşım:** Tek migration (P1): önce işlevler, sonra tablolar düşer; üç işlev ölü dalı olmadan yeniden yazılır; seed ve
pgTAP aynı pakette uyarlanır. P2 veritabanına dokunmadan sunucu programını, ortak paketi, istemcideki tip kalıntılarını,
bekçileri ve belgeleri temizler. İki paket dosyada çakışmaz ve birlikte koşar.

**Taban:** HEAD `c9315336` (`dev`, origin'in 15 commit önünde; çalışma ağacı temiz). Yerel katalog (`db reset` sonrası,
2026-11-29): public işlev **211** · tablo **79** · politika **151** · pgTAP dosyası 119 (`ls supabase/tests/database/*.sql`;
Y4-7 kaydı 120 / 5 515 — P1 koşu başında `test db` ile yeniden ölçer) · sunucu programı 17 · vitest 399 / 7 379 · e2e
31 spec · build 249,60 KB. Son migration damgası `20261123100000`. Yeni npm paketi YOK.

## Kanıt (lider ölçtü, 2026-11-29; katalog sorguları `docker exec supabase_db_anaokulu psql`)

| Olgu | Ölçüm |
|---|---|
| Düşecek tablolar | `messages` (1 politika), `message_threads` (3), `development_reports` (3 politika, 2 tetikleyici: `set_updated_at`, `set_location_default` — ortak tetikleyici işlevleri KALIR), `announcement_reads` (0), `bulletin_reads` (3). Toplam 10 politika. Bu tablolara DIŞARIDAN yabancı anahtar YOK |
| Tabloları okuyan / yazan işlevler | `send_message`, `mark_thread_read`, `unread_summary`, `bulletin_unread_summary`, `mark_bulletin_read`, `mark_announcements_read`, `save_development_report`, `publish_development_report`, `get_pending_counts` (yalnız `parent` dalı). `role_can` ve `delete_child_contact` eşleşmesi tablo değil (`messages.center` izin anahtarı; yorum) |
| Veliye özgü, arayüzde çağıranı olmayan işlevler | `request_child_contact`, `get_guardian_documents`, `set_own_consent`, `get_development_stats` · `submit_payment_receipt` içindeki veli dalı (yönetim dalı `manage-payment-receipts` programından çağrılıyor — KALIR) |
| Arayüzde çağrı | `grep -rnE "rpc\('<on iki işlev>'" apps/web/src` → 0 satır; beş tabloya `from('…')` → 0 satır. Tek rol adlı çağrı `reminders/api.ts` → `accounting_children_list` (yönetici de kullanıyor — F4) |
| Başka nesnelerde bağlılık | başka tabloların politikalarında, görünümlerde, depolama politikalarında beş tablo ve on iki işlev → 0 eşleşme. Sekiz yaşayan işlevde (`add_child_contact`, `create_absence_notice`, `create_staff_leave`, `log_medication`, `publish_bulletin`, `resolve_absence_notice`, `save_daily_bulletin`, `save_health_profile`) adlar yalnız YORUM satırında geçiyor — çağrı değil (F6) |
| `messages.center` | `role_can` içinde bir `when` dalı; kullanan tek politika `message_threads_staff_select` (tabloyla düşer); ortak pakette `permissions.ts`; testlerde `tests/shared/permissions-bekci.test.ts`, `tests/shared/permissions.test.ts`; `src` ve sunucu programlarında 0 |
| Canlı yayın | `supabase_realtime` yayınında tek tablo: `messages` (tablo düşünce yayından çıkar); `src` içinde `.channel(` / `postgres_changes` → 0 |
| Seed | `supabase/seed.sql`: `message_threads` + `messages` ekleme bloğu, `development_reports` ekleme bloğu ve onları anan yorumlar |
| pgTAP | on iki işlev ya da beş tabloyu anan 24 dosya: tümü bu konuya ait `27_messages.sql` (plan 39), `33_development_reports.sql` (plan 44); kısmen `101_g45_uyum`, `103_g45_faz3`, `106_g57_riza_aal2`, `123_g79_yardimci_null`, `127_g87_analytics_a`, `128_g87_analytics_b`, `142_g114_duyuru_hedef_rls`, `31_child_health_profiles`, `32_medication_logs`, `34_child_documents`, `35_absence_notices`, `36_child_contacts`, `44_muhasebe_rol`, `46_lokasyon_izolasyon`, `48_lokasyon_okuma`, `49_lokasyon_yetki`, `60_bulletins_sema`, `61_bulletins_rpc`, `71_g26_dortlu_bekci`, `80_g30_bildirim_sayaclari`, `86_g34_roller`, `95_g40_grant_paritesi` |
| `manage-staff` programı | beş aksiyon (`invite`, `cancel`, `resend`, `change-role`, `set-status`); Y4-9c'den beri `apps/web/src` içinde çağıranı yok; `supabase/config.toml`de bloğu yok; `tests/ef-cors-guard.test.ts` listesinde |
| Ortak paket | `packages/shared/src/development.ts` (tek tüketici `tests/shared/development.test.ts`), `messages.ts` (tüketici 0), `staff.ts` (`STAFF_ROLES`, `staffInviteSchema`; tek tüketici `tests/shared/staff-classes.test.ts`), `auth.ts` `inviteAcceptSchema` + `InviteAcceptInput` (tek tüketici `tests/shared/auth.test.ts`) |
| İstemci kalıntısı | `features/notifications/api.ts` `PendingCounts` tipinde `okunmamis_mesaj`, `okunmamis_bulten`, `bekleyen_onay`; `features/bulletins/api.ts` `bulletinKeys.parentList` |
| Planda adı geçip değişmeyecekler | `search_komut_kutusu` (yalnız `parent` rol kapısı — Y5), `delete_child_contact` (yalnız yorum), `analytics_communication` (Y4-5a'da düştü) |

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **F1 — Düşen tablolar (5):** `messages`, `message_threads`, `development_reports`, `announcement_reads`,
  `bulletin_reads` — politikaları, tetikleyicileri ve dizinleriyle. Veri göçü YOK (K-YW-2; tablolarda yalnız seed verisi).
- **F2 — Düşen işlevler (12):** `send_message`, `mark_thread_read`, `unread_summary`, `bulletin_unread_summary`,
  `mark_bulletin_read`, `mark_announcements_read`, `save_development_report`, `publish_development_report`,
  `get_development_stats`, `request_child_contact`, `get_guardian_documents`, `set_own_consent`. Her biri tam imzasıyla
  `drop function` (imzalar koşu başında katalogdan okunur).
- **F3 — Yeniden yazılan işlevler (3; gövde KATALOGDAN alınır, migration metninden değil):**
  - `get_pending_counts`: `parent` dalı ve yalnız onun kullandığı üç değişken çıkar; `parent` rolü boş nesne (`{}`) alır.
    `owner` / `admin`, `teacher` ve `accounting` dallarının çıktısı BİREBİR aynı kalır (öğretmen / muhasebe dalları Y5).
  - `submit_payment_receipt`: veli dalı çıkar; `fees.manage` izni olmayan her rol `yetkisiz` alır. Yönetim dalının
    davranışı, hata anahtarları ve denetim kaydı BİREBİR aynı kalır.
  - `role_can`: yalnız `messages.center` dalı çıkar; öbür 29 izin anahtarı ve rol kümeleri değişmez.
  `create or replace` kullanılır (sahiplik ve haklar korunur; yeni işlev yok — G40 üçlü revoke gerekmez).
- **F4 — `accounting_children_list` KALIR:** Aidatlar › Hatırlatmalar ekranında yönetici de bu yoldan geçiyor; işlev rol
  temizliğiyle birlikte Y5'te ele alınır. `member.invite` izni de KALIR (davet işlevleri `invitations` tablosuyla Y5'te).
- **F5 — Y5'e bırakılanlar (DOKUNULMAZ — aşama planı Global Constraints):** öbür tablolardaki veli / öğretmen
  politikaları, `current_teacher_*`, `current_guardian_child_ids`, `guardian_sees_class_on`, `invitations` + davet
  işlevleri, `set_member_status`, `user_locations`, `organization_members.role` kısıtı, pgTAP rol dosyalarının yeniden
  yazımı, seed'deki demo hesaplar. Kişi talebi onay akışı (`contacts.approve`, bekleyen kişi kayıtları) bu koşuda
  değişmez — talep açan işlev düştüğü için yeni talep oluşmaz; kalan akış Y5 devridir.
- **F6 — Yorumlar kalır:** yaşayan sekiz işlevin gövdesinde düşen işlev adlarını anan yorum satırları için o işlevler
  yeniden YAZILMAZ (cerrahi değişiklik). Kabul taraması çağrı ve tablo düzeyinde ölçülür, yorum satırları hariç.
- **F7 — Migration:** tek dosya `supabase/migrations/20261129100000_y4_silinenler_veritabani.sql`. Başında geri alma
  yorumu (düşen her nesnenin son tanımını taşıyan migration adı + yeniden yazılan üç işlevin önceki gövdesinin kaynağı).
  Sıra: işlevler → tablolar → üç `create or replace`. `drop … cascade` YALNIZ tablo düşürmede ve yalnız kendi
  politika / tetikleyici / dizinleri için; işlev düşürmede `cascade` YOK (beklenmeyen bağlılık varsa migration patlasın).
  `not in (alt sorgu)` yazılmaz. CLAUDE.md damga satırını lider commit'te günceller.
- **F8 — `manage-staff` programı silinir** (17 → 16): çağıranı yok; çağırdığı veritabanı işlevleri Y5'e kalır.
  `manage-payment-receipts` ve `create-organization` programlarına DOKUNULMAZ (veli yorumları ve `invitations` alanı Y5).
- **F9 — Ortak paket:** `development.ts`, `messages.ts`, `staff.ts` silinir; `auth.ts`ten `inviteAcceptSchema` ve
  `InviteAcceptInput` çıkar; `permissions.ts`ten `messages.center` çıkar. `onboarding.ts` `invitationsStepSchema`,
  `children-import.ts`teki `portal` alanı ve `audit-actions.ts`teki geçmiş eylem adları KALIR (Y5 / geçmiş kayıt).
- **F10 — Sahte yeşil yasağı (Review Focus 3):** pgTAP'te bir iddia yalnız düşen nesneyi sınıyorsa silinir; yaşayan bir
  nesneyi düşen bir nesne ÜZERİNDEN sınıyorsa (ör. mesaj tablosuyla kurulan izolasyon iddiası) yaşayan başka bir tabloya
  TAŞINMAZ — silinir ve raporda "kalan kapsam" satırıyla hangi dosyanın aynı kuralı hâlâ ölçtüğü yazılır. Her dosyada
  `plan()` farkı ve silinen `organization_members` / fikstür eklemeleri gerekçesiyle raporlanır.
- **F11 — Liste dışı test dosyası (ÖNCEDEN ONAYLI istisna; onay bu kartla alınır — Y4-9b F9 kalıbı):** bir paket, KENDİ
  sildiği / değiştirdiği nesneyi sınayan, listede olmayan bir test dosyasıyla (`apps/web/tests/**` ya da
  `supabase/tests/database/**`) karşılaşırsa durmaz — yalnız o iddiaları uyarlar ya da siler, başka iddiaya dokunmaz ve
  raporda dosyayı, iddiaları ve gerekçeyi yazar. Sayım / liste iddiası için CLAUDE.md sayım istisnası geçerlidir. Liste
  dışı kaynak, migration, sunucu programı ya da belge dosyası için kural değişmez: DUR ve sor.

## Silme listesi (birebir — 10 dosya)

- pgTAP (2): `supabase/tests/database/27_messages.sql`, `supabase/tests/database/33_development_reports.sql`
- Sunucu programı (1): `supabase/functions/manage-staff/index.ts` (klasörde başka dosya varsa P2 ölçer ve DURUR)
- Ortak paket (3): `packages/shared/src/development.ts`, `packages/shared/src/messages.ts`, `packages/shared/src/staff.ts`
- Test (2): `apps/web/tests/shared/development.test.ts`, `apps/web/tests/shared/staff-classes.test.ts`
- (`messages.ts`i sınayan ayrı bir test dosyası varsa P2 F11 ile siler ve raporlar; lider ölçümünde ithal eden dosya 0.)

Yeni dosya (1): `supabase/migrations/20261129100000_y4_silinenler_veritabani.sql`.

> **Koşu içi düzeltme 1 (2026-11-30; LİDER KUSURU — P2 buldu, lider doğruladı; kullanıcı onayı soru penceresiyle:
> "Dosya kalsın" + "Üçünü de düzeltsin").**
> - `apps/web/tests/shared/staff-classes.test.ts` SİLİNMEZ: yaşayan `classFormSchema`nın tek şema testini de taşıyor
>   (kart "tek konu `@shared/staff`" saymıştı). Yalnız iki `@shared/staff` describe bloğu ve ithali çıkar. Silme listesi
>   10 → **9**.
> - P2 dosya listesine üç dosya eklendi, her birinde tek değişiklik: `supabase/functions/manage-child/index.ts` ve
>   `supabase/functions/manage-fees/index.ts` (yalnız `manage-staff`i anan "Kalıp:" yorum satırı),
>   `docs/runbooks/restore.md` (yalnız "Edge Function örnek çağrısı" adımındaki örnek program).

> **Koşu içi düzeltme 2 (2026-11-30; LİDER KUSURU — P1 buldu, lider doğruladı; kullanıcı onayı soru penceresiyle:
> "Evet, silsin").** `supabase/tests/veli_portali.sql` (`test db`nin koştuğu 120. dosya; `database/` klasörünün DIŞINDA
> olduğu için lider taraması ve F11 yolu kaçırdı) P1 listesine eklendi: yalnız `set_own_consent` bölümünün 26 iddiası
> (31–56) silinir, `plan(57)` → `plan(31)`; öbür iddialar değişmez. Taban pgTAP dosya sayısı 119 değil **120**; koşu
> sonu beklentisi `database/` altında 117, toplam **118**.

> **Koşu içi düzeltme 3 (2026-11-30; LİDER KUSURU — P2 buldu, lider doğruladı; kullanıcı onayı soru penceresiyle:
> "Evet + kuralı genişlet").** `apps/web/e2e/saglik-kayit.spec.ts` P2 listesine eklendi: `IZOLASYON_TABLOLARI`
> dizisinden yalnız `'development_reports'` çıkar, "6 D3 tablosu" yorumu 5 olur. **F11 bu koşu için genişledi:**
> önceden onaylı istisna `apps/web/e2e/**` klasörünü de kapsar (yalnız o; `supabase/tests/` altında `database/` dışı
> dosya için onay tek tek alınır — `veli_portali.sql` düzeltme 2'de alındı) —
> kural aynı (yalnız düşen nesneyi sınayan iddia; raporda dosya + satırlar + gerekçe). Yalnız yorumda geçen adlar için
> dosya açılmaz (Y4-11 devri). Lider taraması (tüm depo, 17 ad): başka çağrı / tablo kalıntısı yok; izlenecek tek dosya
> `apps/web/tests/features/data-export-paketler.test.ts` (migration ayrıştıran bekçi, F11 kapsamında).

## Paketler arası arayüz (önceden sabit)

- **Sıra:** P1 ‖ P2 birlikte açılır. Veritabanı komutlarını (`db reset`, `test db`) YALNIZ P1 koşar. P2 tam vitest'i
  kendi işi bitince koşar (veritabanı gerektirmez). e2e'yi iki paket de KOŞMAZ — lider koşar.
- **`messages.center` sözleşmesi:** P1 `role_can`den, P2 `permissions.ts`ten ve iki vitest dosyasından AYNI anahtarı
  çıkarır; başka izin anahtarı değişmez. pgTAP'teki `role_can` iddiaları P1'in, vitest'teki ayna P2'nindir.
- **`get_pending_counts` çıktısı:** yönetim dalının yedi anahtarı (`mazeret`, `izin`, `uyari`, `geciken_fatura`,
  `bayat_riza`, `eksik_evrak`, `gorusme_takip`) değişmez — P2 `PendingCounts` tipinden yalnız üç veli anahtarını çıkarır.
- `supabase/config.toml`, `supabase/seed.sql`, `supabase/migrations/**`, `supabase/tests/**` yalnız P1'indir;
  `supabase/functions/**`, `packages/**`, `apps/web/**` ve belgeler yalnız P2'nindir.

## Paketler

### P1 — Migration + seed + pgTAP · efor `high`

**Yeni:** `supabase/migrations/20261129100000_y4_silinenler_veritabani.sql`

**Silinir:** `supabase/tests/database/27_messages.sql`, `supabase/tests/database/33_development_reports.sql`

**Değişir (tam liste):** `supabase/seed.sql` (yalnız `message_threads` / `messages` / `development_reports` ekleme
blokları ve onları anan yorumlar) · `supabase/tests/database/` altında: `101_g45_uyum.sql`, `103_g45_faz3.sql`,
`106_g57_riza_aal2.sql`, `123_g79_yardimci_null.sql`, `127_g87_analytics_a.sql`, `128_g87_analytics_b.sql`,
`142_g114_duyuru_hedef_rls.sql`, `31_child_health_profiles.sql`, `32_medication_logs.sql`, `34_child_documents.sql`,
`35_absence_notices.sql`, `36_child_contacts.sql`, `44_muhasebe_rol.sql`, `46_lokasyon_izolasyon.sql`,
`48_lokasyon_okuma.sql`, `49_lokasyon_yetki.sql`, `60_bulletins_sema.sql`, `61_bulletins_rpc.sql`,
`71_g26_dortlu_bekci.sql`, `80_g30_bildirim_sayaclari.sql`, `86_g34_roller.sql`, `95_g40_grant_paritesi.sql`

**İş:** F1, F2, F3, F6, F7, F10. Adımlar ve doğrulamaları:
1. Taban: `npx -y supabase@2.122.0 db reset` → `npx -y supabase@2.122.0 test db` → dosya ve test sayısı kaydedilir.
2. Katalogdan (`pg_get_functiondef`) on iki işlevin imzası ve üç işlevin gövdesi alınır → scratchpad'e yazılır.
3. Yeniden yazılacak üç işlev için ÖNCE pgTAP iddiaları yazılır ve KIRMIZI görülür: `get_pending_counts` veli rolünde
   boş nesne döner, yönetim rolünde yedi anahtarı döner · `submit_payment_receipt` veli rolünde `yetkisiz` verir,
   yönetim rolünde kayıt açar · `role_can('owner','messages.center')` yanlış döner, `role_can('owner','fees.manage')`
   doğru döner. (İddialar ilgili mevcut dosyalara eklenir; yeni pgTAP dosyası açılmaz.)
4. Migration yazılır → `db reset` → `test db` → kırmızı dosyalar F10 kuralıyla uyarlanır.
5. Son-gövde taraması (aşağıda) koşulur.

**Yasak:** psql'e DDL gönderen betik / heredoc (şema değişikliği YALNIZ migration dosyası + `db reset` ile); katalog
okuması salt okunur sorgudur. Sunucu programlarına, `packages/**`, `apps/web/**` ve belgelere dokunulmaz.

**Kabul ölçütü (depo kökünde; her biri için rapora komut + çıktı özeti):**
- `npx -y supabase@2.122.0 db reset` → hatasız biter.
- `npx -y supabase@2.122.0 test db` → `Result: PASS`, başarısız 0 (rapor: dosya ve test sayısı taban → yeni; her dosyada
  `plan()` eski → yeni ve gerekçe; F10 "kalan kapsam" satırları).
- Katalog sayımları: public işlev **199** · tablo **74** · politika **141**
  (`select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'` ve eşleri).
- Beş tablo ve on iki işlev katalogda YOK:
  `select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('messages','message_threads','development_reports','announcement_reads','bulletin_reads')` → 0;
  aynı sayım `pg_proc`ta on iki ad için → 0.
- Son-gövde taraması (Review Focus 4) → 0 satır: public işlev gövdelerinde, `--` ile başlayan yorum satırları HARİÇ,
  beş tablo adından biri (`\mad\M`) ya da on iki işlev adından birine çağrı (`\mad\(`) geçen işlev yok.
- `select count(*) from pg_publication_tables where schemaname='public'` → 0.
- `select public.role_can('owner','messages.center')` → `f` · `select public.role_can('owner','member.invite')` → `t`.
- `ls supabase/tests/database/*.sql | wc -l` → 117 · `ls supabase/migrations | tail -1` →
  `20261129100000_y4_silinenler_veritabani.sql`.
- `grep -cE "message_threads|development_reports|announcement_reads|bulletin_reads|insert into messages" supabase/seed.sql`
  → 0.

### P2 — Sunucu programı + ortak paket + istemci kalıntıları + bekçiler + belgeler · efor `medium`

**Silinir:** `supabase/functions/manage-staff/index.ts`, `packages/shared/src/development.ts`,
`packages/shared/src/messages.ts`, `packages/shared/src/staff.ts`, `apps/web/tests/shared/development.test.ts`,
`apps/web/tests/shared/staff-classes.test.ts`

**Değişir (tam liste):** `packages/shared/src/auth.ts` (yalnız `inviteAcceptSchema` + `InviteAcceptInput`),
`packages/shared/src/permissions.ts` (yalnız `messages.center`), `packages/shared/src/staff-members.ts` (yalnız silinen
`staff.ts`i anan yorum), `packages/shared/src/index.ts` (varsa, yalnız silinen modüllerin dışa aktarımı),
`apps/web/src/features/notifications/api.ts` (yalnız `PendingCounts`in üç veli anahtarı),
`apps/web/src/features/bulletins/api.ts` (yalnız `parentList`), `apps/web/src/features/staff-members/api.ts` (yalnız
silinen `@shared/staff`i anan yorum) · testler: `apps/web/tests/shared/auth.test.ts`,
`apps/web/tests/shared/permissions.test.ts`, `apps/web/tests/shared/permissions-bekci.test.ts`,
`apps/web/tests/shared/staff.test.ts` (yalnız yorum), `apps/web/tests/ef-cors-guard.test.ts`, tam vitest'te kırmızı kalan
bekçi testleri (yalnız sayım / liste iddiası) · belgeler: depo kökünde `teknik-mimari.md` (§13 ve §19 HARİÇ)

**İş:** F8, F9. Silmeden önce her dosyanın dışa aktarımları ve kalan tüketicileri ölçülür (`grep -rn`; tüketici varsa
DUR ve sor). `teknik-mimari.md`: beş tablo, on iki işlev, `messages.center`, `manage-staff` ve silinen ortak modüller
"kaldırıldı (Y4-10)" olur; sayılar güncellenir (işlev 199, tablo 74, politika 141, sunucu programı 16, pgTAP dosyası
117); F4 / F5 devirleri yazılır. Belgede satır numaralı atıf yazılmaz; tablo hücresindeki kod aralığında dikey çizgi
`\|` yazılır; dosya çok büyük — `grep -n` + `graphify section` + hedefli okuma.

**Kabul ölçütü:**
- `apps/web` içinde `npx tsc --noEmit` → 0 hata.
- `apps/web` içinde tam `npx vitest run` (arka planda, çıktı ve çıkış kodu dosyaya) → 0 başarısız (rapor: dosya / test
  sayısı 399 / 7 379 → yeni; güncellenen her eşik eski → yeni ve gerekçe).
- Depo kökünde `ls supabase/functions | grep -vc _shared` → 16.
- `grep -rnE "@shared/(development|messages|staff)'|inviteAcceptSchema|InviteAcceptInput|staffInviteSchema|STAFF_ROLES|messages\.center|okunmamis_mesaj|okunmamis_bulten|bekleyen_onay|parentList|manage-staff" apps/web/src apps/web/tests apps/web/e2e packages/shared/src supabase/functions`
  → 0 satır (kendi dosyalarındaki yorumlar dahil). Paket dışı eşleşme görülürse dokunulmaz, raporlanır.
- `apps/web` içinde `npx eslint src/features/notifications src/features/bulletins src/features/staff-members tests/shared tests/ef-cors-guard.test.ts`
  ve `npx eslint ../../packages/shared` → 0 hata.
- Depo kökünde `node .claude/araclar/tablo-tara.js teknik-mimari.md` çıkış 0 ·
  `node .claude/araclar/satir-atif-tara.js --belgeler --ozet` → `isaretsiz` 0.

## Her işçi için ortak kurallar (brief'e birebir girer)

- "Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın." Yalnız kendi paketinin dosyalarına dokun;
  F11 dışında başka dosya gerekiyorsa ya da kart belirsizse DUR ve lidere sor.
- Depo dosyaları yalnız Edit aracıyla (önce Read) — `sed` / betik YOK; yeni dosya Write ile. Silme yalnız kartın silme
  listesindeki dosyalar için ve yalnız `git rm` ile; silmeden önce tüketiciyi ölç.
- Commit, dal, push, `git stash`, `git checkout --`, `git restore`, `npm install`, `npm run build`, e2e,
  `graphify update` YOK. Veritabanı komutu yalnız P1'de ve yalnız `db reset`, `test db` ve salt okunur katalog sorgusu.
- Kod sorusunda önce `graphify query "<soru>"` (depo kökünde; SQL dosyaları grafikte yok — onlar için `grep`).
- Yoruma ve test başlığına satır numarası yazılmaz (migration dosyasına TAM adla atıf istisnası CLAUDE.md'de);
  istenmemiş özellik / soyutlama / komşu kod "iyileştirmesi" yok. Kendi değişikliğinin kullanılmaz bıraktığı ithal /
  değişken silinir; kendi değiştirdiğin dosyadaki bayatlayan yorum düzeltilir. F5'te sayılanlara DOKUNULMAZ.
- Gizli değer (şifre, anahtar, jeton) hiçbir çıktıya yazılmaz — `supabase status` / `start` çıktısı ve seed'deki demo
  parolaları dahil (bu komutların çıktısını rapora ham yapıştırma); `.env` dosyaları okunmaz.
- Rapor: silinen + yeni + değişen dosyalar (tam liste) · her kabul ölçütü için komut + çıktı özeti · F11 ile dokunulan
  liste dışı test dosyaları · kararlar ve varsayımlar · "Kapsam dışı bulgular".

## Review Focus (lider kabulde ayrıca bakar)

1. **Çalışma anında patlayan işlev:** düşen tabloyu ya da işlevi anan yaşayan bir işlev kalmasın → P1 son-gövde
   taraması; lider aynı sorguyu kendi koşar + zil ve pano e2e (`tek-kabuk`, `temel-akis`).
2. **Yönetim sayaçları değişmesin:** `get_pending_counts` yönetim dalı yedi anahtarı aynı değerlerle döndürsün →
   `80_g30_bildirim_sayaclari` mevcut yönetim iddiaları DEĞİŞMEDEN geçer; lider tarayıcıda zil sayacı ve pano.
3. **Aidat belgesi bozulmasın:** `submit_payment_receipt` yönetim dalı aynı çalışsın → P1 pozitif iddiası + e2e
   `aidat-belge`, `aidat-kalemler`.
4. **Sahte yeşil pgTAP:** silinen iddialar yaşayan kuralların tek ölçümü olmasın → P1 raporundaki "kalan kapsam"
   satırlarını lider tek tek dosyada doğrular; `plan()` farklarının toplamı silinen iddia sayısıyla tutar.
5. **Beklenmeyen `cascade`:** tablo düşürme başka bir nesneyi sessizce götürmesin → işlev 199 / tablo 74 / politika 141
   sayımları tam tutar; fark varsa koşu durur.

## Lider kabulü (işçi raporuna dayanılmaz)

- [x] `git status --short` ↔ iki paket listesi (silinen 7, yeni 1; F11 dosyaları raporla birebir — koşu kaydı)
- [x] Docker açık mı (`docker info`) → `db reset` → `test db` (PASS) → katalog sayımları 199 / 74 / 141 + son-gövde
      taraması + yayın sayımı (lider kendi koşar)
- [x] `tsc --noEmit` · tam `npx vitest run` · `npm run lint` · `npm run build` + `check:bundle` + `check:headers`
- [x] Depo kökünde `npx -y deno@2.9.6 check` kalan 16 program → 0 hata · `docker restart supabase_edge_runtime_anaokulu`
- [x] `db reset` → TAM e2e (31 spec) → 0 failed
- [x] Tarayıcı turu: Review Focus 2 (zil, pano), Aidatlar › Hatırlatmalar (F4), Yoklama ve Günlük Akış birer açılış
- [x] `git diff --stat -- apps/web/package.json apps/web/package-lock.json .github` → boş
- [x] CLAUDE.md damga satırı (`20261129100000`) · depo kökünde `graphify update .`
- [x] 5 satırlık özet → kullanıcı onayı ("Evet, commit at", 2026-11-30) → tek commit:
      `feat(yerel): mesaj, gelişim ve okundu tabloları ile veliye özgü işlevler kalktı; ölü program ve şemalar silindi (Y4-10)`

## Koşu kaydı (2026-11-30)

**Kadro:** lider Fable 5.2 (`high`) · P1 Opus 5.5 (`high`) · P2 Opus 5.5 (`medium`); ikisi birlikte açıldı. Geri gönderim:
P1 0, P2 1 (belgedeki pgTAP dosya sayısı — kart kusuru). İşçilerin lidere sorusu: 3 (üçü de kart kusuru; üçünde de
kullanıcı onayı soru penceresiyle alındı — koşu içi düzeltme 1–3).

**Lider ölçümleri (işçi raporundan bağımsız):**

| Ölçüt | Sonuç |
|---|---|
| `db reset` → `test db` | çıkış 0; `Result: PASS`, **118 dosya / 5 300 iddia** (taban 120 / 5 515) |
| Katalog | public işlev **199** · tablo **74** · politika **141** (taban 211 / 79 / 151) |
| Beş tablo, on iki işlev, `pg_publication_tables` (public) | 0 · 0 · 0 |
| Son-gövde taraması (yorum satırları hariç; tablo adı + çağrı) | 0 satır; denetim deseni `current_location_ids(` 71 işlev buluyor; politika / görünüm 0 |
| `role_can('owner', …)`: `messages.center`, `member.invite`, `fees.manage` | f · t · t |
| `tsc --noEmit` | 0 hata |
| Tam `vitest run` | **398 dosya / 7 352 test**, 0 başarısız (taban 399 / 7 379) |
| `npm run lint` | temiz |
| `npm run build` + `check:bundle` + `check:headers` | 249,57 KB (bütçe 296 KB) · geçti |
| `deno check` (16 program) | 0 hata |
| Kalıntı taraması (P2 ölçütü) · `tablo-tara` · `satir-atif-tara --belgeler` | 0 satır · çıkış 0 · `isaretsiz` 0 |
| `db reset` → tam e2e | **31 spec, 60 / 60** (3,5 dk) |
| Tarayıcı turu (yerel önizleme, demo kurucu) | pano "Dikkat Gerektirenler" dört kalem, zil 2 bekleyen / iki satır, Aidatlar › Hatırlatmalar, Yoklama, Günlük Akış açıldı; tek konsol hatası `db reset` öncesinden kalan bayat oturum yenilemesi (400) |
| `git diff --stat -- apps/web/package.json apps/web/package-lock.json .github` | boş |

**Dosyalar:** silinen 7 (`27_messages.sql`, `33_development_reports.sql`, `manage-staff/index.ts`, `development.ts`,
`messages.ts`, `staff.ts`, `development.test.ts`) · yeni 1 (migration) · değişen 51 (P1 25, P2 26; ayrıca liderin
`CLAUDE.md` damga satırı, aşama planı ve bu kart).

**F11 / sayım istisnasıyla dokunulan liste dışı test dosyaları (lider farkı okudu):**
- P1: `83_g30_dekont.sql` (56 → 45; yeniden yazılan `submit_payment_receipt`i sınar).
- P2: `abonelik-kalinti-bekcisi` (39 → 38), `ef-supabase-js-surum-paritesi` (21 → 20), `sentry-import-bekcisi`
  (39 → 38), `shared/inter-font-bekcisi` (17 → 16), `satir-atif-bekcisi` (1063 → 1059) — yalnız sayım;
  `features/bulletins-api.test.ts` (`parentList` iddiası), `features/dikkat-href-senkron.test.tsx`,
  `features/notifications/satir-katalogu.test.ts`, `ui/kabuk-bildirim.test.tsx` (üç veli anahtarı; veli hesabına
  artık yönetim sayaçları verilip zilin boş kaldığı ölçülüyor — iddia güçlendi).

**pgTAP (Review Focus 4):** silinen 218, eklenen 3, net −215 = 5 515 − 5 300 (ölçülen). Lider "kalan kapsam"
satırlarından örnekledi (35 `sube_atanmadi`, 48 iddia 19–21, 60 iddia 123–128, 61 iddia 38 / 42 / 56, 142 iddia 1–7 ve
12, 83 Y-serisi) — hepsi dosyada duruyor. **F10 yorumu (lider onayladı):** 36, 83 ve 106'da yaşayan işlevleri
(`resolve_child_contact`, belge okuma, rıza okuma) sınayan iddialar silinmedi; verilerini düşen işlev yerine doğrudan
fikstür eklemesi üretiyor. Bu, iddiayı "başka tabloya taşımak" değil — aynı tabloda aynı kural ölçülüyor.
**Yaşayan karşılığı kalmayan kurallar (yalnız düşen dallara özgüydü):** veli dalındaki mükerrer bekleyen belge kapısı
ve pozitif beyan tutarı; veliye giden belge yanıtında `file_path` bulunmaması; taslak gelişim raporunun veliye
görünmemesi.

**Ölçülmeyenler:** migration'ın geri alma adımları denenmedi (dört işlevin eski metnindeki abonelik bloğu notu
okunarak yazıldı) · koyu tema ve 375 px görünüm (arayüz değişmedi) · Hatırlatmalar ekranında öğrenci seçip metin
hazırlama adımı (yalnız liste açılışı görüldü).

**Lider kusurları (kart yazımı — dördü de ölçümün dar tutulmasından):**
1. `staff-classes.test.ts` "tek konu" sayıldı; `describe` başlıkları okunmadı (yaşayan `classFormSchema` testi vardı).
2. pgTAP taraması yalnız `supabase/tests/database/` altına bakıldı; `test db`nin koştuğu `supabase/tests/veli_portali.sql`
   kaçtı (taban dosya sayısı 119 yazıldı, doğrusu 120).
3. Düşen tablo adları `apps/web/e2e` içinde aranmadı (`saglik-kayit.spec.ts`); `manage-staff` adı liste dışı
   programlarda ve canlı belgelerde aranmadı.
4. Silme listesi başlığı "10 dosya" yazıldı, sayılan dosya 8'di.
Ayrıca lider, kullanıcının yalnız uçtan uca test klasörü için verdiği F11 genişlemesini P1'e `supabase/tests/**` için
de yazmaya kalktı; ileti gönderilmedi, kart kullanıcının onayladığı kapsama düzeltildi.

**Dersler (kart yazımı):** (a) silinecek test dosyasının `describe` / ithal satırları okunmadan "tek konu" yazılmaz;
(b) düşen her ad TÜM depoda aranır (`apps/web/e2e`, `apps/web/scripts`, `supabase/tests` kökü, `supabase/functions`,
canlı belgeler) — yalnız beklenen klasörlerde değil; (c) pgTAP tabanı `ls` ile değil `test db`nin `Files=` satırıyla
ölçülür; (d) silme listesinin başlığındaki sayı, altındaki satırlardan sayılarak yazılır; (e) kullanıcı onayı işçiye
aktarılırken onaylanan seçeneğin metninden geniş yazılmaz.

**Kapsam dışı bulgular (dokunulmadı):** `28_media_items.sql` ve `29_events.sql` yorumları silinen `27_messages.sql`i
anıyor · 128 ve 83'te hiçbir iddianın okumadığı fikstür · Günlük Akış ekranındaki "yalnızca kendi velisinin göreceği
bir not" metni (veli ekranı yok — arayüz metni, Y4-11 süpürmesi) · `src`, sunucu programı ve ortak paket yorumlarında
düşen işlev adları (`bulletins/api.ts`, `contacts/api.ts`, `documents/api.ts`, `guardians/api.ts`,
`manage-child-documents`, `manage-media`, `audit-actions.ts`, `contacts.ts`, `e2e/helpers/kurulum.ts`).

## Sonraki kartlara devirler

- Y5: `accounting_children_list` ve `reminders/api.ts`teki çağrısı · `member.invite` izni, `invitations` + davet
  işlevleri, `create-organization` gövdesindeki `invitations` alanı ve `@shared/onboarding` `invitationsStepSchema` ·
  `get_pending_counts` öğretmen / muhasebe dalları · `search_komut_kutusu` rol kapısı · kişi talebi onay akışı ·
  `manage-payment-receipts` içindeki veli yorumları ve veli politikaları · içe aktarma sonucundaki `portal` alanı.
- Y4-11: yaşayan sekiz işlevin gövdesinde düşen işlev adlarını anan yorumlar (bir sonraki yeniden yazımda düzelir) ·
  `supabase/functions/_shared/hukuki-surum.ts` (ithal eden program yok) · Y4-9c ek devirleri.

## Onay

- [x] Paket kartı (iki paket, silme listesi 10 dosya, kabul ölçütleri, F1–F11 — F11 önceden onaylı istisna dahil) —
      kullanıcı onayı 2026-11-30: "Onaylıyorum"
