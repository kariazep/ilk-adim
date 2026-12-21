# G68 — Bağımsız Veliler Ekranı `/guardians` (Faz 8 madde 8.4) — Tasarım

**Tarih:** 2026-09-18 · **Yol:** mimari (brainstorming Q1-Q4 + Bölüm 1-3 onaylı) · **Üst belge:** yol haritası Faz 8 madde 8.4
← teknik-mimari.md §11.1 #34 (`/guardians` ⬜ v1.1 — "bugün veli yönetimi çocuk formuna gömülü"), §15.1 v1.1 "bağımsız Veliler ekranı" ·
**Yöntem:** `fable-opus-sonnet` × 4 koşu (A SQL · B veri katmanı + metinler + hook · C ekran · D e2e) + Dalga E Fable. Fable kod yazmaz.
**Numara:** G68 · rapor `docs/audit/69-veliler-ekrani.md` · migration `20260918100000_g68_veliler_rpc.sql` · pgTAP `116`.

## 0. Keşif (Fable, koda karşı grep)

- `guardians(id, organization_id, user_id, full_name, phone, email, national_id, occupation, address, deleted_at, …)`; RLS `guardians_select`
  = org üyesi VE (`org.admin` YA DA kendi satırı YA DA öğretmenin çocuklarının velisi); yazma policy'leri `child.create` (owner/admin).
  Sütun izinleri (`authenticated` SELECT): `user_id, updated_at, phone, organization_id, id, full_name, email, deleted_at, created_at, address` —
  **`national_id` ve `occupation` istemciye HİÇ verilmez** (G46 kararı "TCKN yalnız sözleşmede"). Ekran bunları göstermez/düzenlemez.
- `child_guardians(id, organization_id, child_id, guardian_id, relation, is_primary, can_pickup, is_emergency_contact, is_legal_representative,
  receives_notifications, emergency_priority, notes)`; unique `(child_id, guardian_id)`; G22 değişmezi (`check_guardian_invariants` statement
  trigger, `20260814120000`): her çocukta **en az bir** `is_primary` VE **en az bir** `is_legal_representative` (birden çok olabilir) — ihlalde
  `gecersiz_durum`.
- Yazma yolları bugün: `upsert_child_with_guardians` (çocuk formu; telefon normalize `regexp_replace(phone,'\D','','g')` ile org içinde eşleme),
  `soft_delete_guardian(p_org, p_guardian_id)` (G57, `child.create`, KVKK), `create_parent_invitation(p_org, p_guardian_id)` (portal daveti;
  `invitations(guardian_id, accepted_at, expires_at, …)`), `get_guardian_documents` (salt-okunur evrak). Denetim kataloğunda `guardian.invited`,
  `guardian.deleted` var; `guardian.updated/linked/unlinked` YOK.
- `child_contacts(organization_id, id, child_id, name, relationship, phone, can_pickup, status, requested_by, resolved_by, resolved_at,
  resolution_note, …)`; RLS staff select `contacts.approve`; RPC'ler `add/request/resolve/update/delete_child_contact`; istemci
  `features/contacts/api.ts` (`ChildContact`, `resolveChildContact`, `updateChildContact`, `deleteChildContact`); çocuk detayında
  `kisiler-bolumu.tsx`. Denetim `contact.requested/resolved/updated/deleted` var.
- Liste kalıbı: `features/children/api.ts` `fetchChildrenPage` — PostgREST select, `PAGE_SIZE = 25`, imleç `(createdAt, id)`, süzgeç
  `search/classId/status`. Menü: `YONETICI_KATEGORILER[ogrenci-takibi].items` (`OGRENCILER` → `/children`). UI: `sheet.tsx`, `dialog.tsx`,
  `confirm-dialog.tsx`, `select.tsx`, `badge.tsx` (5 tone), `input.tsx`.

## 1. Kararlar

- **K1 (b)** `/guardians` altında iki sekme: **Veliler** (`guardians` + `child_guardians`) ve **Diğer kişiler** (`child_contacts`); tablolar ayrı
  kalır; arama iki sekmede kendi tablosunu tarar. Tam birleştirme (c) REDDEDİLDİ.
- **K2 (a)** Kurucu/yönetici tam yetki (`child.create`); öğretmen menüde görmez, adrese giderse `UnauthorizedState`; muhasebe erişmez.
- **K3 (a)** Tam düzenleme: yeni RPC'ler `update_guardian`, `link_guardian_child`, `unlink_guardian_child`; portal daveti ve KVKK silme mevcut
  RPC'lerle.
- **K4 (a)** Diğer kişiler sekmesi okul geneli kuyruk: liste + durum süzgeci + arama + onay/ret/düzenle/sil (mevcut RPC'ler); yeni kişi ekleme
  çocuk detayında kalır.
- **F1** TCKN/meslek ekranda YOK (sütun izni yok; G46). Veli düzenleme alanları: ad soyad, telefon, e-posta, adres.
- **F2** Telefon org içinde tekil (normalize edilmiş hâliyle; `upsert_child_with_guardians` ile aynı normalizasyon) → `telefon_kullanimda`.
- **F3** Bağ kaldırma değişmezi bozacaksa (`is_primary` ya da `is_legal_representative` sayısı 0'a düşecekse) `son_temsilci`; trigger yedek kapı.
- **F4** Portal durumu türetimi: `user_id` dolu → `portalda`; açık davet (`accepted_at is null and expires_at > now()`) → `davet_gonderildi`;
  aksi → `davet_yok`.
- **F5** Denetim: `guardian.updated` (diff `{alanlar: [...]}` — değer/ad YOK), `guardian.linked` / `guardian.unlinked` (diff `{child_id, relation}`).
- **F6** Sayfalama ve arama öğrenci listesi kalıbı: 25 satır, imleç `(created_at, id)`, `or(full_name.ilike, phone.ilike, email.ilike)`.

## 2. Sunucu — `20260918100000_g68_veliler_rpc.sql`

Üç DEFINER RPC (`set search_path = public`; üçlü revoke + `grant … to authenticated`; `service_role` YOK; rollback yorumu):

- `update_guardian(p jsonb)` — `{organization_id, guardian_id, full_name, phone, email, address}`. Kapı `role_can(current_role(org),'child.create')`
  → `yetkisiz`. Satır org'a ait ve `deleted_at is null` değilse `bulunamadi`. Doğrulama: `full_name` 2-120 (trim), `phone` boş değil ve
  normalize edilmiş hâli 10-15 hane, `email` null ya da `^[^@\s]+@[^@\s]+\.[^@\s]+$`, `address` null ya da ≤ 500 → aksi `gecersiz_girdi`.
  Telefon tekilliği: aynı org'da başka silinmemiş veli aynı normalize telefonu taşıyorsa `telefon_kullanimda`. `update guardians set … updated_at
  = now()`; audit `guardian.updated` (`entity_type 'guardian'`, diff `{alanlar: ['phone', …]}` yalnız değişenler). Dönüş `{guardian_id}`.
- `link_guardian_child(p jsonb)` — `{organization_id, guardian_id, child_id, relation, is_primary, can_pickup, is_emergency_contact,
  is_legal_representative, receives_notifications}`. Kapı `child.create`; veli ve çocuk aynı org + silinmemiş (`bulunamadi`); `relation` 1-40;
  bayraklar boolean (eksikse `is_primary=false, can_pickup=true, is_emergency_contact=false, is_legal_representative=false,
  receives_notifications=true`); zaten bağlıysa `zaten_bagli`; `insert child_guardians` (trigger değişmezi korur — çocuğun ilk velisi bağlanıyorsa
  `is_primary` ve `is_legal_representative` true zorunlu, aksi trigger `gecersiz_durum` → RPC bunu `son_temsilci`ye çevirmez, `gecersiz_durum`
  kalır); audit `guardian.linked` diff `{child_id, relation}`. Dönüş `{child_guardian_id}`.
- `unlink_guardian_child(p jsonb)` — `{organization_id, guardian_id, child_id}`. Kapı; bağ yoksa `bulunamadi`; ön denetim: bağ kaldırılınca
  çocuğun `is_primary` sayısı ya da `is_legal_representative` sayısı 0 olacaksa `son_temsilci`; `delete`; audit `guardian.unlinked`. Dönüş `{ok: true}`.
- Katalog +3 (`packages/shared/src/audit-actions.ts`) + teknik-mimari §7.2c satırı (katalog parite testi).
- **pgTAP `116_g68_veliler.sql` (≥ 24):** iki org, owner/teacher; org1'de 2 çocuk, 2 veli, bağlar; izolasyon (org2 owner org1 velisini
  güncelleyemez/bağlayamaz → `bulunamadi`); teacher → `yetkisiz` ×3; `update_guardian` biçim hataları ×3, silinmiş veli `bulunamadi`, telefon
  tekilliği (`telefon_kullanimda`; aynı velinin kendi telefonu kabul), başarı + audit diff `alanlar`; `link` `zaten_bagli`, çocuk yabancı org
  `bulunamadi`, ilk veli bayraksız → `gecersiz_durum`, başarı + audit; `unlink` son birincil → `son_temsilci`, son yasal temsilci → `son_temsilci`,
  başarı (ikinci veli varken) + audit; 95 grant paritesi.

## 3. İstemci

- **`features/guardians/`:** `api.ts` (`guardianKeys{all, list(filters), detail(id), contacts(filters)}`, `GuardianRow{id, fullName, phone, email,
  address, portalDurumu, cocuklar[{childId, ad, sinifAd, status, relation, isPrimary, isLegal, canPickup, isEmergency, receivesNotifications}],
  createdAt}`, `fetchGuardiansPage(orgId, filters{search, portalDurumu, classId, cokCocuk}, cursor)` → `{rows, nextCursor}` (PostgREST
  `guardians` select + `child_guardians(...)` ve `children(...)`/`classes(name)` gömme + `invitations(accepted_at, expires_at)` gömme;
  `classId` süzgeci `child_guardians!inner(children!inner(class_id))`), `fetchGuardianDetail(orgId, id)`, `updateGuardian`, `linkGuardianChild`,
  `unlinkGuardianChild`, `fetchChildContactsPage(orgId, filters{status, search}, cursor)` (`child_contacts` + `children(first_name, last_name,
  classes(name))` gömme), `mapGuardianError` (6 kod + ortak katman ÖNCE)) · `messages.ts` (`GUARDIANS_METIN`: baslik, sekmeler, arama, suzgecler,
  portal {portalda, davetGonderildi, davetYok}, tablo sütunları, detay bölümleri, duzenle formu (etiketler/placeholder/doğrulama), cocukBagla
  (ilişki seçenekleri, bayrak etiketleri), bagiKaldirOnay, kvkkSilOnay, kisiler (sütunlar, durumlar, onay/ret diyaloğu, ret notu zorunlu, sil onayı),
  hatalar 6 kod, yetkisiz, bosDurum ×2, hataDurumu, toastlar) · `use-veliler.ts` (sekme URL parametresi `?sekme=`, süzgeç durumu, arama 300 ms,
  imleçli sayfalama G64/G62 `useImlecliListe` kalıbı, seçili veli, mutasyonlar + invalidasyon `guardianKeys.all`, `childrenKeys.all`, `contactKeys`) ·
  `components/`: `veli-listesi.tsx`, `veli-detay-sheet.tsx`, `veli-duzenle-dialog.tsx`, `cocuk-bagla-dialog.tsx`, `kisi-listesi.tsx`,
  `kisi-ret-dialog.tsx` (ret notu; `contacts` mevcut diyaloğu yeniden kullanılabiliyorsa o).
- **Rota:** `routes/guardians.tsx` (lazy; `can('child.create')` → `UnauthorizedState`), `router.tsx` `/guardians`, `nav-items.ts` `VELILER`
  (`OGRENCILER`den sonra; `child.create`), `layout/messages.ts` `NAV_METIN.oge.veliler`, showcase `routes/dev/showcase/veliler-section.tsx`.
- **Sheet/Dialog davranışı:** detay `Sheet` sağdan (375'te tam genişlik); düzenle/bağla `Dialog`; kaldır/sil `ConfirmDialog`; başarıda toast.
- **Dört durum**, `dark:`/hex/ham `<button>`/`<input>` yok, Badge 5 tone, metin yalnız `messages.ts`.

## 4. Testler

Birim/rota/e2e listesi Bölüm 3 (brainstorm) ile aynı: `guardians-api` ≥ 14 · `use-veliler` ≥ 8 · `veli-listesi` ≥ 6 · `veli-detay-sheet` ≥ 8 ·
`cocuk-bagla-dialog` ≥ 5 · `kisi-listesi` ≥ 6 · rota `guardians.test.tsx` ≥ 8 · bekçiler · pgTAP 116 ≥ 24 · e2e `veliler.spec.ts` (okul → 2 çocuk
farklı velilerle → bir çocuğa bekleyen kişi talebi → `/guardians` 2 veli → telefonla arama 1 sonuç → detay → telefon düzenle → ikinci çocuğu bağla
("baba", teslim alabilir) → 2 bağ → Kişiler sekmesi bekleyen 1 → onayla → DB kanıtı).

## 5. Kapsam dışı

Veli birleştirme/tekilleştirme · TCKN/meslek görüntüleme-düzenleme · toplu işlem · dışa aktarma (8.6) · bu ekranda yeni kişi ekleme · veli portalı
değişikliği · bildirim tercihleri · `upsert_child_with_guardians` ve çocuk formu değişikliği.
