# Y5-1 — Duman testi; davet, üyelik yönetimi ve MFA kalıntısı (paket kartı)

> **DURUM: ONAYLI 2026-12-06 — kullanıcı "Onaylıyorum" (kart + aşama planı düzeltmesi). Evre A açıldı: P1 ‖ P3 ‖ P4.**
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — lider Fable 5.2 (efor `high`) kod yazmaz; her paket ayrı bir Opus 5.5 alt
> oturumudur (`start_session`, `user_asked`, `fresh`, `wake_when_done`; `use_worktree` yok — aynı klasör, `dev` dalı).
> Aşama planı: `docs/superpowers/plans/2026-12-06-y5-tek-yonetici-veritabani-plani.md` (Y5-1 satırı, Global Constraints,
> Review Focus 2 ve 3, K-Y5-8, K-Y5-9).

**Hedef:** Söküm başlamadan önce "yönetici görür ve yazar, başka okul görmez" duman testi yazılır. Ardından davet
tablosu ve sekiz davet işlevi, iki üyelik yönetimi işlevi, MFA yardımcısı ve altı gövdedeki satır içi MFA kapısı kalkar.

**Yaklaşım:** Dört paket, iki evre. **Evre A:** P1 (duman dosyası; veritabanı sahibi) ‖ P3 (sunucu programı, ortak
paket, arayüz, vitest) ‖ P4 (belge notları). **Evre B:** lider P1'i kabul ettikten sonra P2 açılır (migration + pgTAP
uyarlaması; veritabanı sahipliği P1'den P2'ye geçer). Duman dosyası migration'dan ÖNCE ve SONRA yeşil görülür.

**Taban:** HEAD `da844411` (`dev`, origin'in 1 commit önünde). Yerel katalog (2026-12-06): public işlev **199** · tablo
**74** · politika **141** · pgTAP 118 dosya (`database/` 117 + `supabase/tests/veli_portali.sql`) / 5 300 iddia · sunucu
programı 16 · vitest 400 dosya / 7 374 · e2e 31 spec. Son migration damgası `20261129100000`. Yeni npm paketi YOK.

## Kanıt (lider ölçtü, 2026-12-06; `docker exec supabase_db_anaokulu psql`, `git grep`)

| Olgu | Ölçüm |
|---|---|
| `invitations` tablosu | 0 satır; 1 politika (`invitations_select`, `member.invite` izniyle); dizin `invitations_organization_id_idx`; kendi `invitations_role_check`'i; dışarıdan bu tabloya yabancı anahtar YOK |
| Davet işlevleri (8) | `accept_invitation(text)`, `cancel_staff_invitation(uuid)`, `create_parent_invitation(uuid, uuid)`, `create_parent_invitations_bulk(uuid, uuid[])`, `create_staff_invitation(uuid, text, text)`, `get_invitation_preview(text)` (anon EXECUTE var), `resend_parent_invitation(uuid, uuid)`, `resend_staff_invitation(uuid)` |
| Üyelik yönetimi (2) | `set_member_status(uuid, text)`, `change_member_role(uuid, text)`; `apps/web/src` ve `supabase/functions` içinde çağıran 0 |
| Tabloyu anan yaşayan işlevler | `create_organization_with_setup` (`p->'invitations'` döngüsü + çıktıdaki `invitations` anahtarı), `import_children` (yazma sonucundaki `veliler` dizisinin `portal` alanı); `import_staff` yalnız yorumda |
| `import_children` → `veliler` | `apps/web/src` içinde tüketen 0; tip `packages/shared/src/children-import.ts` `ImportVeliSatiri`; pgTAP `129_g88_ice_aktarma_servis_aidat.sql` içinde 11 satır |
| `organization_members.invited_by` | katalogda okuyan / yazan yaşayan işlev 0 (yalnız davet işlevleri); `src` içinde 0 |
| MFA kalıntısı | `mfa_dogrulanmis_faktor_var()` gövdesi `select false`; satır içi kapı taşıyan ve yardımcıyı çağıran 6 işlev: `ef_rol_baglami`, `export_organization_pii`, `get_entry_card`, `hukuki_onay_ver`, `log_organization_export`, `soft_delete_guardian` (yol haritasındaki "6 işlev + `ef_rol_baglami`" sayımı bayat: `ef_rol_baglami` altının içinde); `auth.jwt() ->> 'aal'` anan başka işlev yok; politikalarda `mfa_` 0 |
| Davet işlevlerinin yazdığı işlem kaydı anahtarları (8) | `member.invited`, `member.role_changed`, `member.suspended`, `member.reactivated`, `invitation.cancelled`, `invitation.resent`, `guardian.invited`, `parent.invited_bulk`; varlık türü etiketi `invitation`. Aynı anahtarları yazan yaşayan işlev 0 |
| `member.invite` izni | çağıran yaşayan işlev 0 (yalnız düşecek işlevler + `invitations_select`); `role_can` ve `permissions.ts`te DURUR (Y5-3) |
| Bu nesneleri anan dosyalar (migration ve belgeler hariç) | pgTAP 13: `02_domain_core`, `06_invite_accept`, `07_onboarding`, `08_staff_classes`, `15_saglamlastirma`, `44_muhasebe_rol`, `74_g26_erisim_logu`, `86_g34_roller`, `95_g40_grant_paritesi`, `116_g68_veliler`, `123_g79_yardimci_null`, `129_g88_ice_aktarma_servis_aidat`, `veli_portali.sql` · sunucu programı 1 · ortak paket 3 · `src` 6 (3'ü yalnız yorum) · vitest 10 · e2e 1 |
| Y5'te politikası değişecek tablolar (duman kapsamı, 32) | `absence_notices`, `announcements`, `attendance`, `bulletin_child_notes`, `bulletin_photos`, `child_contacts`, `child_documents`, `child_guardians`, `child_health_profiles`, `children`, `class_memberships`, `class_teachers`, `classes`, `communication_logs`, `consents`, `daily_bulletins`, `daily_reports`, `events`, `generated_documents`, `guardians`, `invoice_items`, `invoices`, `kvkk_requests`, `media_items`, `medication_logs`, `organization_members`, `payment_receipts`, `payments`, `profiles`, `service_routes`, `staff_leaves`, `staff_members` |
| Bu tablolarda `authenticated` doğrudan yazma hakkı | `announcements` INSERT / UPDATE · `attendance` INSERT / UPDATE · `class_teachers` INSERT / DELETE · `classes` INSERT / UPDATE · `daily_reports` INSERT / UPDATE · `events` INSERT / UPDATE / DELETE (13 komut) |
| `teknik-mimari.md` | davet / üyelik yönetimi / MFA yardımcısı anan 43 satır (canlı anlatım + tarihçe notları + §19 satırları karışık) |

## Aşama planında düzeltme (bu kartla onaya gelir)

Aşama planı Y5-1 satırı ve Review Focus 2 "rol dışı üç üyelik 0 satır görür" iddiasını Y5-1'e yazmıştı. Bugün öğretmen ve
veli kendi politikalarıyla satır GÖRÜYOR; bu iddia Y5-1'de yeşil yazılamaz. Düzeltme: duman dosyası Y5-1'de yalnız
yönetici (pozitif) ve başka okul (negatif) iddialarını taşır. "Veli 0 satır görür" iddiaları Y5-2'de, "öğretmen ve
muhasebe 0 satır görür" iddiaları Y5-3'te önce KIRMIZI yazılır, migration'la yeşile döner (İlke 4).

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **F1 — Duman dosyası:** `supabase/tests/database/147_y5_yonetici_duman.sql`. Kendi fikstürünü kurar (seed'e
  dayanmaz), sonunda `rollback`. İki okul (A ve B), her birinde tek etkin `owner`; A'da 2 etkin kampüs ve 32 tablonun her
  birinde en az 1 satır. Fikstür Y5'te düşecek hiçbir nesneyi KULLANMAZ: `class_teachers.user_id`, `guardians.user_id`,
  `staff_members.user_id`, `organization_members.invited_by`, `locations.manager_id`, `user_locations`, `invitations`.
  İddialar: (a) A'nın yöneticisi 32 tablonun her birinde fikstür satır sayısını TAM görür (`is`, `>=` değil) — 32;
  (b) 13 doğrudan yazma komutu `lives_ok` — 13; (c) B'nin yöneticisi aynı 32 tabloda A'nın satırlarından 0 görür — 32;
  (d) `storage.objects`te `child-photos` ve `report-photos` kovalarında A'nın yöneticisi kendi nesnesini görür, B'ninki
  görmez — 4. Beklenen `plan(81)`; sayı farklı çıkarsa P1 gerekçesiyle raporlar.
- **F2 — Düşen nesneler:** tablo `invitations` (politikası ve dizinleriyle); 8 davet işlevi; `set_member_status`,
  `change_member_role`; `mfa_dogrulanmis_faktor_var`; kolon `organization_members.invited_by` (yabancı anahtarıyla).
  İşlev düşürmede `cascade` YOK; imzalar katalogdan.
- **F3 — Yeniden yazılan işlevler (8; gövde KATALOGDAN, `create or replace`):**
  - `create_organization_with_setup`: `invitations` döngüsü, yalnız onun kullandığı değişkenler ve çıktıdaki
    `invitations` anahtarı çıkar. Girdide `invitations` anahtarı gelirse yok sayılır. Çıktı `{organization_id, slug}`.
  - `import_children`: yazma sonucundaki `veliler` hesabı ve anahtarı tümüyle çıkar (tüketicisi yok; `guardians.user_id`
    okuması da böylece kalkar). Öbür çıktı anahtarları ve denetim kaydı BİREBİR.
  - MFA (6 gövdede kapı bloğu): `ef_rol_baglami`, `export_organization_pii`, `get_entry_card`, `hukuki_onay_ver`,
    `log_organization_export`, `soft_delete_guardian` — `auth.jwt() ->> 'aal'` koşulu ve onu anlatan yorumlar çıkar;
    başka hiçbir kapı (üyelik, rol, okul, rıza) değişmez. (K-Y5-8: davranış aynı, yardımcı zaten sabit `false`.)
- **F4 — Migration:** tek dosya `supabase/migrations/20261207100000_y5_davet_uyelik_mfa.sql`; başında geri alma yorumu
  (düşen her nesnenin son tanımını taşıyan migration adı). Sıra: 8 `create or replace` → 11 `drop function` →
  `drop table invitations` → `alter table organization_members drop column invited_by`. Yeni işlev yok (G40 üçlü
  revoke gerekmez). `not in (alt sorgu)` yazılmaz.
- **F5 — İşlem kaydı anahtarları:** 8 anahtar `AUDIT_ACTIONS`ten ve `features/audit/etiketler.ts`ten, `invitation`
  varlık türü etiketi `etiketler.ts`ten çıkar. `tests/shared/audit-actions.test.ts`te Y2-4 / Y3 kalıbıyla "düşürülen
  üretici anahtarları" istisnasına eklenir (eski migration'lar bu anahtarları hâlâ taşıyor).
- **F6 — Bu koşuda DOKUNULMAZ:** `role_can` ve `permissions.ts`teki `member.invite` (Y5-3) · `guardians.user_id`
  kolonu (Y5-2) · `44_muhasebe_rol.sql`in davet dışı iddiaları (Y5-3) · istemcideki `mfa_gerekli` hata eşlemesi ve
  metinleri, yalnız yorumda davet anan dosyalar (`children/messages.ts`, `classes/api.ts`, `summaries/api.ts`,
  `children-api.test.ts`), `README.en.md` (hepsi Y5-7) · "`invitations` sorgulanmaz" diyen üç vitest iddiası KALIR.
- **F7 — Sahte yeşil yasağı:** pgTAP'te bir iddia yalnız düşen nesneyi sınıyorsa silinir. Davet işlevini yalnız FİKSTÜR
  kurmak için çağıran dosyada (`veli_portali.sql`, `86_g34_roller`, `116_g68_veliler` gibi) çağrı, aynı sonucu veren
  doğrudan `insert` ile değiştirilir; o fikstüre dayanan yaşayan iddialar KORUNUR. Her dosya için `plan()` farkı ve
  `insert into … organization_members` satır sayısı (bugün toplam 141) öncesi / sonrası raporlanır.
- **F8 — Liste dışı test dosyası (önceden onaylı istisna, Y4-10 F11 kalıbı):** bir paket kendi sildiği nesneyi sınayan,
  listede olmayan bir test dosyasıyla (`apps/web/tests/**`, `apps/web/e2e/**`, `supabase/tests/**`) karşılaşırsa
  durmaz; yalnız o iddiaları uyarlar ya da siler ve raporda dosyayı, iddiaları, gerekçeyi yazar. Liste dışı kaynak,
  migration, sunucu programı ya da belge için kural değişmez: DUR ve sor.

## Silme listesi (birebir — 1 dosya)

- `supabase/tests/database/06_invite_accept.sql` (13 iddia; tamamı davet kabul akışı)

Yeni dosyalar (2): `supabase/tests/database/147_y5_yonetici_duman.sql`,
`supabase/migrations/20261207100000_y5_davet_uyelik_mfa.sql`.

## Paketler arası arayüz (önceden sabit)

- **Veritabanı sahipliği:** Evre A'da `db reset` / `test db` YALNIZ P1; Evre B'de YALNIZ P2. P3 ve P4 veritabanı komutu
  koşmaz. e2e'yi hiçbir paket koşmaz — lider koşar.
- **`create_organization_with_setup` sözleşmesi:** çıktı `{organization_id, slug}`. P3 sunucu programının yanıtını
  `{organizationId, slug}` yapar ve istemci artık `invitations` yollamaz; P2 pgTAP iddialarını buna göre uyarlar.
- **`import_children` yazma sonucu:** `veliler` anahtarı yok. P3 `ImportVeliSatiri` tipini ve `veliler?` alanını siler.
- **İşlem kaydı anahtarları:** P2 işlevleri düşürür; P3 katalogdan ve etiketlerden 8 anahtarı çıkarır (F5).
- Dosya sınırı: `supabase/migrations/**` ve `supabase/tests/**` P1 (yalnız 147) ve P2'nin; `supabase/functions/**`,
  `packages/**`, `apps/web/**` P3'ün; `teknik-mimari.md` P4'ün.

## Paketler

### P1 — Duman dosyası · efor `high` · Evre A · veritabanı sahibi

**Yeni:** `supabase/tests/database/147_y5_yonetici_duman.sql` (F1).

**Kabul:**
1. `npx -y supabase@2.122.0 db reset` → hatasız biter.
2. `npx -y supabase@2.122.0 test db` → `Result: PASS`; `Files=119`; 147 numaralı dosya `plan(81)` (ya da gerekçeli sayı)
   ile `ok`.
3. `grep -cE "user_locations|invited_by|manager_id|invitations|\.user_id" supabase/tests/database/147_y5_yonetici_duman.sql`
   çıktısındaki her eşleşme raporda gerekçelenir; `class_teachers`, `guardians`, `staff_members` eklemelerinde `user_id`
   kolonu YOK.
4. Raporda 32 tablonun her biri için: fikstür satır sayısı, yöneticinin gördüğü sayı, B yöneticisinin gördüğü sayı.

### P2 — Migration + pgTAP uyarlaması · efor `high` · Evre B (lider P1'i kabul ettikten sonra) · veritabanı sahibi

**Yeni:** `supabase/migrations/20261207100000_y5_davet_uyelik_mfa.sql` (F2, F3, F4).

**Silinir:** `supabase/tests/database/06_invite_accept.sql`.

**Değişir (tam liste):** `supabase/tests/veli_portali.sql` · `supabase/tests/database/` altında `02_domain_core.sql`,
`07_onboarding.sql`, `08_staff_classes.sql`, `15_saglamlastirma.sql`, `44_muhasebe_rol.sql` (yalnız davet ve üyelik
yönetimi iddiaları), `74_g26_erisim_logu.sql`, `86_g34_roller.sql`, `95_g40_grant_paritesi.sql`, `116_g68_veliler.sql`,
`123_g79_yardimci_null.sql`, `129_g88_ice_aktarma_servis_aidat.sql`. `147_y5_yonetici_duman.sql` DEĞİŞMEZ.

**Kabul:**
1. `npx -y supabase@2.122.0 db reset` → hatasız; `npx -y supabase@2.122.0 test db` → `Result: PASS`, `Files=118`;
   147 numaralı dosya değişmeden `ok`.
2. Katalog sayımı: public tablo **73**, politika **140**, işlev **188** (komutlar raporda çıktısıyla).
3. Son-gövde taraması = 0: `pg_get_functiondef` içinde, yorum satırları (`^\s*--`) hariç,
   `invitations|invited_by|mfa_dogrulanmis_faktor_var|set_member_status|change_member_role|accept_invitation|create_staff_invitation|create_parent_invitation`
   eşleşen public işlev sayısı; aynı kalıpla `pg_policies` (public + storage) eşleşmesi.
4. `auth.jwt() ->> 'aal'` anan public işlev sayısı = 0.
5. `information_schema.columns`ta `organization_members.invited_by` = 0 satır; `to_regclass('public.invitations')` boş.
6. Migration'ın ilk yorum bloğu geri alma adımlarını taşır; dosyada `cascade` yalnız `drop table invitations` satırında.
7. Rapor tablosu: değişen her pgTAP dosyası için `plan()` önce → sonra, silinen iddia sayısı ve gerekçesi, fikstürü
   doğrudan `insert`e çevrilen çağrılar; `grep -cE "insert into (public\.)?organization_members"` toplamı önce (141) →
   sonra, fark gerekçeli.

### P3 — Sunucu programı, ortak paket, arayüz, vitest · efor `medium` · Evre A

**Değişir (tam liste):**
- `supabase/functions/create-organization/index.ts` (yanıttan `invitations` çıkar)
- `packages/shared/src/onboarding.ts` (`invitationsStepSchema`, `InvitationsStepInput` silinir)
- `packages/shared/src/children-import.ts` (`ImportVeliSatiri` ve `veliler?` alanı silinir)
- `packages/shared/src/audit-actions.ts` (F5: 8 anahtar ve onları anlatan yorum)
- `apps/web/src/features/onboarding/api.ts`, `apps/web/src/routes/onboarding.tsx` (`invitations` alanı)
- `apps/web/src/features/audit/etiketler.ts` (8 eylem etiketi + `invitation` varlık türü)
- `apps/web/e2e/helpers/kurulum.ts` (`invitations: []` satırı)
- vitest: `tests/features/onboarding-api.test.ts`, `tests/routes/onboarding.test.tsx`, `tests/shared/onboarding.test.ts`,
  `tests/shared/children-import.test.ts`, `tests/shared/audit-actions.test.ts`, `tests/rol-kalinti-bekcisi.test.ts`
  (yalnız bayatlayan izinli-liste girdileri)

**Kabul (`apps/web` içinde):**
1. `npx tsc --noEmit` → çıkış 0.
2. `npx vitest run tests/features/onboarding-api.test.ts tests/routes/onboarding.test.tsx tests/shared/onboarding.test.ts tests/shared/children-import.test.ts tests/shared/audit-actions.test.ts tests/rol-kalinti-bekcisi.test.ts tests/shared/permissions-bekci.test.ts`
   → hepsi geçer; `audit-actions.test.ts`te "Y5-1 — düşürülen 8 anahtar katalogda değil, istisna bayat değil" bloğu var.
3. `npx vitest run` (tam) → 400 dosya geçer (dosya sayısı değişmez).
4. `npm run lint` → hata 0.
5. Depo kökünde `npx -y deno@2.9.6 check supabase/functions/create-organization/index.ts` → çıkış 0.
6. `git grep -nE "invitationsStepSchema|InvitationsStepInput|ImportVeliSatiri" -- apps packages supabase/functions`
   → 0 satır; `git grep -nE "invitations" -- apps/web/src/features/onboarding apps/web/src/routes/onboarding.tsx supabase/functions`
   → 0 satır.

### P4 — `teknik-mimari.md` notları · efor `medium` · Evre A

**Değişir:** `teknik-mimari.md` (yalnız bu dosya).

**İş:** `grep -nE "invitations|accept_invitation|create_staff_invitation|create_parent_invitation|set_member_status|change_member_role|mfa_dogrulanmis_faktor_var|invitationsStepSchema" teknik-mimari.md`
çıktısındaki her eşleşme için karar: (a) canlı anlatım → bölüm ya da paragraf başına, dosyadaki mevcut not kalıbıyla
(`> **Y5-1 (2026-12-07):** … kaldırıldı`) tarihli not; anlatım yeniden YAZILMAZ (tam yeniden yazım Y10, K-YW-49);
(b) zaten "kaldırıldı / tarihçe" notu altında → dokunma; (c) §19 Karar Kaydı satırı → dokunma. "Y5'e kalır" diyen
devir notları "Y5-1'de kalktı" olarak güncellenir; `member.invite`, veli / öğretmen politikaları ve `user_locations`
için devir notları DEĞİŞMEZ (sonraki koşular).

**Kabul:**
1. Rapor tablosu: 43 eşleşmenin her biri için satırın başlığı, karar (a / b / c) ve yapılan değişiklik.
2. `node .claude/araclar/tablo-tara.js teknik-mimari.md` → üç sayaç 0.
3. `apps/web` içinde `npx vitest run tests/satir-atif-bekcisi.test.ts` → geçer.
4. `git diff --stat teknik-mimari.md` yalnız ekleme / not düzeltmesi gösterir; silinen anlatım paragrafı yok.

> **Koşu notu (lider, 2026-12-06):** kartta atlanan bekçi — `tests/shared/audit-katalog-dokuman-paritesi.test.ts`
> §7.2c "Katalog:" listesinin `AUDIT_ACTIONS` ile küme-eşit olmasını ister; P3 8 anahtarı koddan çıkarınca kırmızıya
> döndü (P3 durup sordu, tam vitest 399 / 400). Karar: dosya sahibi P4, 8 anahtarı §7.2c listesinden çıkarır (bekçinin
> kuralı: uyuşmazlıkta doküman düzeltilir); "anlatım silinmez" ölçütünün tek istisnası bu listedir. Dosya listesi ve
> paket sayısı değişmedi. P4'e ek kabul: `npx vitest run tests/shared/audit-katalog-dokuman-paritesi.test.ts` geçer.
> Kullanıcıya adım özetinde bildirildi.

## Koşu kaydı (lider)

- **P1 — KABUL (2026-12-06):** `147_y5_yonetici_duman.sql` okundu; `plan(81)` = 32 (a) + 4 (d) + 32 (c) + 13 (b). Yazma
  iddiaları "tam 1 satır etkilendi" yardımcısıyla kurulmuş (0 satırlık sessiz başarı yeşil sayılmaz). Lider koşusu:
  `npx -y supabase@2.122.0 test db` → `Result: PASS`, `Files=119`, `Tests=5381` (5 300 + 81). Yasaklı kolon taraması tek
  eşleşme: `organization_members.user_id` (meşru). Fikstür: A'da iki etkin kampüs, 31 tabloda 1, `staff_members`te 2 satır.
- **P3 — dosya denetimi tamam (2026-12-06):** 14 dosya; liste dışı tek dosya `tests/routes/children-import.test.tsx`
  (F8: yalnız `veliler` fikstürü ve ona bağlı iki olumsuz iddia çıktı). `tests/rol-kalinti-bekcisi.test.ts` değişmedi
  (bayatlayan girdi yok). Lider koşusu: `tsc --noEmit` 0 · `npm run lint` 0 · `deno check create-organization` 0 · iki
  `git grep` 0 satır.
- **P4 — dosya denetimi tamam (2026-12-06):** yalnız `teknik-mimari.md`; anlatım silinmedi, tek liste düzeltmesi §7.2c
  (koşu notu yukarıda). `tablo-tara` §19 dışı üç sayaç 0; §19'daki 1 eksik hücre HEAD'de de var (bu koşudan değil).
- **P3 + P4 — KABUL (2026-12-06):** lider tam vitest koşusu `npx vitest run` → 400 / 400 dosya, 7 371 / 7 371 test
  (7 374 − 5 silinen davet / veli satırı testi + 2 yeni "Y5-1" iddiası), çıkış 0. `build`, e2e ve pgTAP son sayımı P2'den
  sonra koşulur.

- **P2 — lider ölçümü (2026-12-07):** `db reset --version 20261129100000` ile söküm öncesi kuruldu, 8 gövde döküldü; tam
  `db reset` sonrası yeniden döküldü: fark 92 satır silme + 2 `return` satırı, ekleme yok; ACL ve sahip 8 işlevde aynı.
  Katalog 74 / 141 / 199 → **73 / 140 / 188**; son-gövde taraması (yorum dışı) 19 → 0; `aal` anan işlev 6 → 0;
  `invited_by` kolonu ve `invitations` yok; düşen 11 işlevden kalan 0. `test db` → `Result: PASS`, `Files=118`,
  `Tests=5282` (5 381 − 99); 147 değişmeden `ok`. pgTAP diff'leri okundu: silinen iddiaların hepsi yalnız düşen nesneyi
  sınıyordu; 07 ve 129'da birer iddia yeni dönüş anahtar kümesini kilitleyen iddiaya çevrildi; 08'de askıya alma
  fikstürü doğrudan `update`. `74_g26_erisim_logu.sql` değişmedi (gerekmedi). `build` 0 · `check:bundle` 249,60 KB ≤ 296
  · `check:headers` başarılı · `deno check` 16 / 16.
- **P2 — geri gönderim 1 (2026-12-07):** tam vitest 399 / 400 — `tests/migration-not-in-guard.test.ts` kırmızı:
  `get_entry_card` gövdesi katalogdan birebir alınınca iki `not in (select public.current_location_ids(…))` satırı yeni
  migration'a girdi (F3 "birebir" ↔ F4 "`not in (alt sorgu)` yazılmaz" çelişkisi; kartta lider öngörmedi). Karar: F4 ve
  bekçi kazanır; iki satır `not exists (select 1 from public.current_location_ids(…) as l(id) where l.id = …)` biçimine
  çevrilir. `applications.location_id` ve `lotteries.location_id` NOT NULL — davranış aynı, NULL kenarında kapalı kalır.
  Katalogdaki öbür ~39 işlevde aynı eski kalıp duruyor (G57 eşiğinden önce yazılmış gövdeler; bu koşunun işi değil —
  kapsam dışı bulgu, Y5-4 kampüs çözücüleri koşusunda ele alınabilir).
- **P2 — KABUL (2026-12-07, geri gönderim 1 sonrası):** iki satır `not exists` biçiminde (migration okundu; başlık
  yorumu güncel; dosyada yorum dışı `not in (select` 0). Lider koşusu: `db reset` 0 → `test db` `Result: PASS`,
  `Files=118`, `Tests=5282` → katalog 73 / 140 / 188 → tam vitest **400 / 400 dosya, 7 371 / 7 371 test**. Kampüs
  kapısının kura dalı ret yolu `98_g41_akis_a.sql` B15-i ile, iki dalın geçen yolu aynı dosyada sınanıyor; başvuru
  dalının ret yolunu sınayan iddia önceden de yoktu (kapsam dışı bulgu).
- **KOŞU KAPANDI — lider kabulü (2026-12-07):** `git diff --name-only` ↔ paket listeleri uyumlu (27 değişen + 1
  silinen + 2 yeni dosya; liste dışı tek dosya `tests/routes/children-import.test.tsx`, F8) · `tsc --noEmit` 0 · tam
  vitest 400 / 400 dosya, 7 371 test · `npm run lint` 0 · `npm run build` 0 · `check:bundle` 249,60 KB ≤ 296 ·
  `check:headers` başarılı · `db reset` + `test db` PASS 118 dosya / 5 282 iddia · `deno check` 16 / 16 · yerel yığın
  durdurulup başlatıldı (edge runtime kapalıydı) + edge runtime yeniden başlatıldı · tam e2e **60 / 60** (31 spec,
  3,3 dk) · `graphify update .` · CLAUDE.md damga satırı `20261207100000`. Yeni sayılar: public işlev **188**, tablo
  **73**, politika **140**, sunucu programı 16, pgTAP 118 / 5 282, vitest 400 / 7 371. Commit: `d7521368` (2026-12-07, kullanıcı onayıyla; yerel, push Y5 aşama
  kapanışında).
- **Sonraki koşulara devir:** (1) ~39 işlevdeki `not in (select current_location_ids(…))` kalıbı (Y5-4) · (2)
  `get_entry_card` başvuru dalı ret yolu için pgTAP iddiası yok · (3) `08_staff_classes.sql`ten giden "rol boşsa kapalı
  kal" denetiminin yaşayan işlevlerdeki eşdeğeri ölçülmedi · (4) `veli_portali.sql`, `129`, `44` başlık yorumları ve
  `import_staff` gövde yorumu hâlâ davetten söz ediyor (Y5-7 süpürmesi) · (5) `veli_portali.sql`te user4 / user5 ve
  "Veli Yeni" fikstürü artık kullanılmıyor (Y5-2'de dosya zaten yeniden ele alınır) · (6) kart yazım dersi: gövdesi
  katalogdan alınan işlevlerde `migration-not-in-guard` ve `audit-katalog-dokuman-paritesi` bekçileri karta ÖNCEDEN
  yazılır.

## Lider kabulü (koşu sonunda)

`git diff --name-only` ↔ paket listeleri · `tsc --noEmit` · tam vitest · `npm run lint` · `npm run build` +
`check:bundle` + `check:headers` · `db reset` + `test db` (118 dosya) · `deno check` 16 program · edge runtime yeniden
başlatılır · tam e2e (31 spec; kurulum sihirbazı `create-organization` üzerinden geçer) · `graphify update .` · CLAUDE.md
damga satırı (`20261207100000`) · 5 satırlık özet · commit yalnız kullanıcı onayıyla.

## Onay

- [x] Kart (paketler, dosya listeleri, kabul ölçütleri, silme listesi) — 2026-12-06
- [x] Aşama planı düzeltmesi (rol dışı "0 satır" iddiaları Y5-2 / Y5-3'e) — 2026-12-06
