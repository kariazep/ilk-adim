# G69 — Okul Veri Paketi (Excel) + Personel Veri Paketi — Tasarım

**Tarih:** 2026-09-18 · **Yol haritası:** Faz 8 madde 8.6 ("Personel veri paketi + okulun tüm verisi Excel export", §16 KVKK m.11 tam kapsam) ·
**Üst belge:** `teknik-mimari.md` §7.2l (G26 veri sahibi hakları — `log_data_export`, JSON veli paketi), §16, §15.1 v1.1 ("Excel dışa aktarma"), §4.6 grant modeli ·
**Kullanıcı kararları (brainstorm, 2026-09-18):** K1 (a) iki parça tek G'de · K2 (a) KVKK & Onaylar sayfası, yalnız kurucu + MFA aal2 (**REVİZYON 2026-09-18, kullanıcı: "MFA zorunlu olmasın"** — depodaki fail-open kalıp: yalnız MFA kurmuş kullanıcıdan aal2 istenir, `mfa_dogrulanmis_faktor_var()`) ·
K3 (c) seçmeli paketler, hassas kutular (TCKN, Sağlık) varsayılan kapalı · K4 (a) istemcide üretim (exceljs), sunucuda yalnız denetim + oran sınırı ·
K5 (c) personel paketi hem personelin kendi profilinden hem yönetici personel kartından.
**Rev. 3 (2026-09-19, rapor 70 §5 kapanışı — kullanıcı kararları):** ön kayıt TCKN'si pakete GİRER (`export_organization_pii` dönüşüne `prereg`
anahtarı, Ön Kayıtlar sayfasına TCKN sütunu — Rev. 2'nin "ayrı hassas kaynak" devri KAPANDI) · `log_staff_export`'a üyelik ön kapısı (org üyesi
olmayan ÖNCE `yetkisiz`; varlık oracle'ı dışarıya kapandı) · veli JSON paketine Excel eşi (`veriPaketiExcelIndir`; §5'ten çıkarıldı) ·
`okuSaglikRoster` iptal sinyali · etiket kopyaları tek kaynağa (`FEE_STATUS_LABEL` → `@shared/fees`) · e2e iptal senaryosu · pgTAP iki boşluk.
Karar kaydıyla kapananlar: arşivli personel "Verilerim" kartını görür (KVKK m.11 erişim hakkı) · sunucu tarafı üretim/Storage yok (K4 korunur).
Plan: Dalga F. Migration `20260919100000_g69_f_kapanis.sql`.

## 0. Keşif (Fable, koda karşı grep)

- Veli tarafı: `veriPaketiIndir` (`features/parent-portal/api.ts`) istemcide JSON üretir; `log_data_export(p_organization_id, p_child_id)` DEFINER RPC'si
  (`20260821120000_g26_haklar_export.sql`) yalnız `data.exported` denetimini yazar, veri döndürmez, fail-closed (audit yazılamazsa dosya inmez).
  Personel için indirme düğmesi YOK (§7.2k/l: "personel veri paketi indirme v1.1").
- Excel: `apps/web/src/lib/excel.ts` — `ExcelKolon<T>`, `xlsxWorkbookOlustur` (TEK sayfa), `workbookIndir`, `xlsxIndir`; exceljs dinamik import
  (papaparse yok). Kullanıcılar: evrak/sağlık/şoför/kura özetleri, `/children/import` şablonu, platform paneli `use-excel-aktar.ts` (K3: kayıt
  yazılamazsa dosya inmez kalıbı).
- Oran sınırı: `rate_limit_hit(p_key text, p_window_start timestamptz) returns int` (DEFINER, `service_role`'a grant — DEFINER RPC içinden çağrılır);
  §7.2l tablosunda `export:{org_id}` 20/saat v1.1 için rezerve.
- MFA: `auth.jwt() ->> 'aal'` kapısı 5 migration'da emsal (`20260817110000_g25_mfa_aal_politika.sql:114`); istemci `supabase.auth.mfa.
  getAuthenticatorAssuranceLevel()` (`routes/guards.tsx:354`, `routes/auth/dogrulama.tsx`), `MfaChallengeGate` (`routes/mfa-gate.tsx`) ve
  `features/mfa/components/guvenlik-bolumu.tsx`.
- İzinler (`@shared/permissions`): `org.audit` yalnız owner (KVKK sayfasındaki denetim bölümüyle aynı dar kapı), `org.privacy` owner+admin,
  `staff.manage` owner+admin.
- Rotalar: `/settings/kayit/kvkk` (`routes/settings/kayit/kvkk.tsx`, `PrivacySettingsPage`), `/settings/hesabim` (`routes/settings/hesabim/profil.tsx`),
  `/staff` (`routes/staff/index.tsx`).
- TCKN (**Rev. 2 — Dalga A Opus bulgusu:** `children` tablosunda `national_id` YOKTUR; TCKN yalnız `guardians` ve `drivers`'ta, ön kayıtta
  `prereg_submissions.child_national_id`): `guardians`/`drivers.national_id` sütun grant'ı kapalı; açığa çıkarma `reveal_*_national_id` RPC'leri (`pii.viewed` denetimi,
  `features/privacy/reveal-api.ts`). Sağlık: `get_org_health_roster(p_org, p_location?)` rıza kapılı (§7.2j), `health.viewed` denetimi.
- Migration dizin maksimumu `20260918100000` → yeni damga `20260918110000`.

## 1. Kararlar

- **K1 (a):** İki teslimat tek G: (1) kurucu için okul veri paketi (çok sayfalı tek `.xlsx`), (2) personel veri paketi (`.xlsx` + `.json`).
- **K2 (a, Rev. 1):** Okul paketi `Ayarlar › Kayıt › KVKK & Onaylar` sayfasında yeni bölüm; **yalnız kurucu** (`org.audit` ile aynı rol kümesi).
  MFA kapısı depodaki kalıpla AYNI (fail-open, G32 "MFA isteğe bağlı"): `aal2` YA DA `not mfa_dogrulanmis_faktor_var()` — MFA kurmuş kurucu aal1
  oturumla dener → `mfa_gerekli`; MFA kurmamış kurucu geçer. İstemci: `listFactors().data.totp` doğrulanmış faktör varsa VE `currentLevel !== 'aal2'`
  → düğme kapalı + doğrulama yönlendirmesi; faktör yoksa düğme açık (bilgi satırı: "MFA kurarsanız bu işlem doğrulama ister").
- **K3 (c):** Paket kutucukları (varsayılan hepsi açık) + iki hassas kutu **TCKN** ve **Sağlık** (varsayılan KAPALI); işaretlenince uyarı kutusu +
  onay metni; denetim diff'inde `hassas: {tckn, saglik}`.
- **K4 (a):** Üretim istemcide (PostgREST okumaları RLS altında kurucu yetkisiyle, exceljs); sunucu yalnız `log_organization_export` (denetim + oran
  sınırı) ve `export_organization_pii` (TCKN toplu açığa çıkarma). Yeni Edge Function / Storage YOK.
- **K5 (c):** Personel paketi iki giriş: personelin kendisi (`/settings/hesabim` "Verilerim" kartı; `staff_members.user_id = auth.uid()`) ve
  kurucu/yönetici (`/staff` personel kartı "Veri paketini indir"; `staff.manage`).
- **Fail-closed sıra (G26 D3/D4 kalıbı):** önce `log_*_export` RPC (denetim + oran sınırı), hata → hiçbir okuma/indirme yok; sonra okumalar; sonra dosya.

## 2. Sunucu — `20260918110000_g69_veri_disa_aktarma.sql`

Yeni tablo YOK. Üç DEFINER RPC (jsonb `p`; üçlü `revoke` + `grant execute … to authenticated`; `set search_path = public`; rollback yorumu):

- **`log_organization_export(p jsonb) returns void`** — `p = {organization_id, paketler text[], hassas: {tckn boolean, saglik boolean}}`.
  Kapı sırası: (1) `current_role(org) = 'owner'` değilse `yetkisiz`; (2) `coalesce(auth.jwt() ->> 'aal', 'aal1') <> 'aal2' and public.mfa_dogrulanmis_faktor_var()` → `mfa_gerekli` (fail-open: faktörsüz kullanıcı geçer);
  (3) `paketler` boş ya da katalog dışı ad → `gecersiz_girdi` (kapalı küme: `ogrenciler, veliler, siniflar, personel, yoklama, mali, servis,
  kayit_kura, iletisim, kvkk`); (4) `rate_limit_hit('export:' || org, date_trunc('hour', now())) > 20` → `hiz_siniri`; (5) `audit_log`
  (`data.exported`, entity `organization`, entity_id = org, diff `{paketler, hassas}` — kapalı kümeler, serbest metin yok). Veri döndürmez.
- **`export_organization_pii(p jsonb) returns jsonb`** — `p = {organization_id}`; kapı (1)(2) aynı + oran sınırı `export-pii:{org}` 20/saat; döner
  `{guardians: [{id, national_id}], drivers: [{id, national_id}], prereg: [{id, child_national_id}]}` (Rev. 2: `children` anahtarı YOK — şemada
  çocuk TCKN'si yok; guardians yalnız `deleted_at is null`, drivers tümü; **Rev. 3:** `prereg` = `prereg_submissions` `deleted_at is null`);
  tek `audit_log('pii.viewed', entity 'organization', diff {kapsam: 'toplu', guardians: n, drivers: n, prereg: n})`.
  Girdi sertliği (Rev. 2, Dalga A bulguları): `paketler` içinde `null`/dizi-dışı eleman → `gecersiz_girdi`; `hassas.tckn`/`saglik` boolean değilse
  → `gecersiz_girdi` (22P02 sızmaz); eksik/geçersiz `organization_id`/`staff_id` → `gecersiz_girdi`.
- **`log_staff_export(p jsonb) returns void`** — `p = {organization_id, staff_id}`; kapı: (**Rev. 3**) `current_role(org) is null` → `yetkisiz`
  (üyelik ön kapısı — org dışı çağıran personel varlığını ÖĞRENEMEZ); personel satırı org'a ait ve silinmemiş (`bulunamadi`);
  yol A `staff_members.user_id = auth.uid()` → `yol = 'kendi'`; yol B `current_role(org) in ('owner','admin')` (`staff.manage`) → `yol = 'yonetici'`;
  ikisi de değilse `yetkisiz`; oran sınırı `export-staff:{org}` 20/saat; `audit_log('data.exported', entity 'staff', entity_id = staff_id,
  diff {yol})`.
- Hata kodları: `yetkisiz · mfa_gerekli · gecersiz_girdi · hiz_siniri · bulunamadi`.
- Denetim kataloğu: `data.exported` ve `pii.viewed` MEVCUT (yeni eylem yok; etiket üçlüsü değişmez).
- **pgTAP `117_g69_veri_disa_aktarma.sql` (≥ 24):** yönetici → `yetkisiz`; MFA'lı kurucu (`auth.mfa_factors` verified satırı, `106_g57_riza_aal2.sql:78` fikstürü) aal1 → `mfa_gerekli`, aal2 (`set_config('request.jwt.claims')`) → geçer; MFA'sız kurucu aal1 → geçer; geçersiz paket adı; 21. çağrı `hiz_siniri`; denetim satırı + diff anahtarları; başka org → `yetkisiz`; PII RPC üç
  dizi + tek `pii.viewed` + başka org sızmaz; personel yol A/B/yetkisiz + diff `yol`; grant paritesi (95) yeşil.

## 2b. Paket kataloğu (K3 — brainstorm Bölüm 2, kullanıcı onaylı)

Tek `.xlsx` (`okul-veri-paketi_<okul>_<tarih>.xlsx`): "Kapak" sayfası (okul, tarih, indiren, seçilen paketler, hassas bayrakları, sayfa başına satır
sayısı) + seçilen paketlerin sayfaları. Sütunlar Türkçe başlıklı; enum değerleri mevcut etiket haritalarıyla; `id`/`organization_id` teknik sütunları
sonda; tablolar 1000'lik dilimlerle okunur.

| Paket (`PaketKimligi`) | Sayfalar (kaynak tablolar) |
|---|---|
| `ogrenciler` Öğrenciler | Öğrenciler (`children`), Veli bağları (`child_guardians`), Diğer kişiler (`child_contacts`), Rızalar (`consents`), Evrak durumu (`child_documents` üst verisi — dosya yok) |
| `veliler` Veliler | `guardians` (TCKN `hassas.tckn` ile) |
| `siniflar` Sınıflar | `classes`, `class_teachers`, `class_memberships` |
| `personel` Personel | `staff_members`, `staff_leaves` |
| `yoklama` Yoklama & Devamsızlık | `attendance`, `absence_notices`, `attendance_alerts` |
| `mali` Mali | `fee_plans`, `invoices`, `payments`, `payment_receipts`, `incomes`, `expenses` |
| `servis` Servis | `drivers` (TCKN `hassas.tckn` ile), `service_routes`, `driver_route_assignments` |
| `kayit_kura` Kayıt & Kura | `applications`, `prereg_submissions` (`child_national_id` YALNIZ `hassas.tckn` ile), `lotteries`, `lottery_results` |
| `iletisim` İletişim | `announcements`, `daily_bulletins`, `events` (mesaj içerikleri DAHİL DEĞİL) |
| `kvkk` KVKK | `kvkk_requests`, `retention_policies` (denetim kaydı DAHİL DEĞİL — kendi ekranı) |
| **Hassas: TCKN** (`hassas.tckn`) | Veliler + Şoförler sayfalarına `national_id`, Ön Kayıtlar sayfasına `child_national_id` (üçü de `export_organization_pii` ile — select dizeleri TCKN seçmez; Rev. 3) (Rev. 2: Öğrenciler sayfasında TCKN YOK) |
| **Hassas: Sağlık** (`hassas.saglik`) | Sağlık (`get_org_health_roster` — yalnız geçerli rızası olan çocuklar) + İlaç kayıtları (`medication_logs`) |

**Personel veri paketi** — tek `.xlsx` (Kapak + Kimlik/iletişim + Vardiya + İzinler + Sınıf atamaları) ve aynı içerik `.json` (KVKK m.11
taşınabilirlik); denetim kayıtları dahil değil.

## 3. İstemci

- **`features/data-export/`** (YENİ): `api.ts` (`logOrganizationExport(p)`, `fetchOrganizationPii(orgId)`, `logStaffExport(p)` + paket okuyucuları
  `okuPaket(orgId, paket, ilerleme)` — PostgREST `range` ile 1000'lik dilimler; sağlık `get_org_health_roster` + `medication_logs`; TCKN
  `fetchOrganizationPii` ile birleştirme — yalnız Veliler ve Şoför sayfalarına `national_id` sütunu; Öğrenciler sayfasında TCKN YOK), `paketler.ts` (paket kataloğu — tek kaynak: `{kimlik, etiket, sayfalar: [{ad, kolonlar: ExcelKolon<T>[]}]}`,
  enum → Türkçe etiket haritaları mevcut `messages.ts`'lerden yeniden kullanılır), `uret.ts` (`okulPaketiUret(secim, veri, kapak) → Workbook`
  [Kapak sayfası: okul, tarih, indiren, paketler, hassas, satır sayıları] · `personelPaketiUret(veri) → { workbook, json }`), `messages.ts`
  (`DATA_EXPORT_METIN` + `mapDataExportError`: ortak katman önce; 5 kod), `use-okul-paketi.ts` (seçim, `aal` sorgusu, adım adım ilerleme
  `{paket, yuzde}`, `AbortController` ile iptal, `beforeunload`), `use-personel-paketi.ts`; `lib/excel.ts`'e küçük genişletme: `sayfaEkle(workbook,
  {sayfaAdi, baslikSatirlari, kolonlar, satirlar})` (mevcut `xlsxWorkbookOlustur` gövdesinin sayfa parçası dışarı alınır — davranış nötr).
- **`OkulVeriPaketiBolumu`** (`features/data-export/components/`): `routes/settings/kayit/kvkk.tsx`'e yalnız `can('org.audit')` ile eklenir;
  paket `Checkbox` ızgarası, hassas kutular ayrı `UyariKutusu` içinde (işaretlenince kırmızı uyarı + onay metni), "Paketi indir" `Button`;
  doğrulanmış faktör var VE `aal1` → düğme kapalı + "MFA doğrulaması gerekiyor" + doğrulama yönlendirmesi; faktör yok → düğme açık + bilgi satırı; `IlerlemeCubugu` + iptal; hata
  toast (`hiz_siniri` "saatte 20", `mfa_gerekli`, `yetkisiz`); başarı toast.
- **`PersonelVerilerimKarti`**: `routes/settings/hesabim/profil.tsx`'e — yalnız kullanıcının `staff_members` satırı varsa (sorgu `user_id = auth.uid()`);
  "Excel indir" + "JSON indir".
- **`/staff` personel kartı:** mevcut eylemler menüsüne "Veri paketini indir" (`staff.manage`; `ConfirmDialog` + aynı üretici + toast).
- Dört durum, metin yalnız `messages.ts`, Badge 5 tone, `dark:`/hex yok, `localStorage` yok, yeni bağımlılık yok (exceljs dinamik import).
- **Veli paketi Excel eşi (Rev. 3):** `features/parent-portal/api.ts` — `veriPaketiOlustur(input)` (mevcut `log_data_export` → sorgular → paket
  nesnesi) + `veriPaketiIndir` (JSON, aynen) + `veriPaketiExcelIndir` (Kapak + liste bölümleri tablo sayfası + nesne bölümleri "Alan / Değer";
  `lib/excel.ts` `bosWorkbook`/`sayfaEkle`/`workbookIndir`, dosya adı `veri-paketi_<tarih>.xlsx`); `kvkk-karti.tsx`'e ikinci düğme "Excel olarak
  indir"; her indirme kendi denetim satırını yazar (fail-closed korunur).

## 4. Testler

pgTAP 117 ≥ 24 · vitest: `paketler` (enum kapsama bekçisi — `CHILD_STATUSES`, `staff_members.role`, `child_contacts.status` vb. her değer etiketli),
`uret` (Kapak + sayfa adları + satır sayıları; hassas kapalı → TCKN sütunu YOK; JSON şeması), `data-export-api` (RPC param şekilleri, dilimleme),
`use-okul-paketi` (aal1 indirmez; `log` hatası → okuma yok; ilerleme sırası; iptal), `use-personel-paketi`, bölüm ≥ 6 / kart ≥ 4 / personel eylemi ≥ 3,
rota testleri (`settings-privacy` kurucu görür yönetici görmez; `settings-profile` kart görünürlüğü; `staff` eylem), bekçiler (design-guard,
turkce-yerel, h1-parite, ortak-hata-eşlemesi, e2e-import-zinciri) · e2e `veri-disa-aktarma.spec.ts`: okul kur → 2 çocuk + 1 personel (hesaplı) →
kurucu (MFA'sız) giriş → KVKK sayfasında bölüm + bilgi satırı → hassas kutuları işaretle → onay → paket indir (`download` olayı, dosya adı) →
`data.exported` + `pii.viewed` DB kanıtı → oran sınırı/aal2 dalları pgTAP'te (e2e'de MFA kurulumu YOK) →
personel hesabıyla giriş → profil kartından JSON indir → DB kanıtı `entity = 'staff'`.

## 5. Kapsam dışı

Sunucu tarafı üretim/Storage/imzalı link (K4 — Rev. 3'te karar kaydıyla KALICI); mesaj içerikleri ve medya dosyaları; denetim kaydı export'u
(mevcut ekran); dönemsel otomatik yedek; PDF; `export:{org_id}` dışında kullanıcı-başına sınır; platform paneli. (Rev. 3: "veli JSON paketinin
Excel'e çevrilmesi" bu listeden ÇIKTI — §3 son madde.)
