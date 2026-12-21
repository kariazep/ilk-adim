# G85 — C6: İçe Aktarma Genişletmeleri (Envanter Rev. 2 C6 alt küme) — Uygulama Planı

> **For agentic workers:** `fable-opus-sonnet` ile İKİ dalga (A: öğrenci içe aktarma genişletmeleri · B: personel içe aktarma). Fable kod yazmaz. Her
> Workflow çağrısından ÖNCE `cd "E:/Proje/Kayıt"`. Temiz çalışma ağacıyla başlanır (`git status` boş, `dev`; canlı `aa9b3fed`). Brainstorming
> sınıflandırması: **bounded** (G64 sihirbazına dört ekleme) + **B dalgası G64 kalıbının personele kopyası**; kullanıcı 2026-09-22 "C6 — önerilen alt küme".

**Hedef:** G64 spec §8'in alt kümesi: (T1) **mevcut kaydı güncelleme (K2)** — "zaten kayıtlı" satırlar isteğe bağlı güncellenir (sınıf, cinsiyet, eksik veli
bağlantısı); (T2) **CSV kabul** (UTF-8, `;`/`,`/sekme otomatik; kütüphane yok); (T3) **500 üstü dosya** — 2 000 satıra kadar 500'lük partiler
(önce tüm partiler önizlenir, sonra sırayla yazılır; hepsi-ya-hiç PARTİ başına); (T4) **çok kampüslü okulda sınıfsız satır** — sihirbazda "sınıfsız
satırlar için kampüs" seçimi (`p.location_id`); (T5) **personel içe aktarma** (`/staff/import`, `import_staff` RPC, G64 kalıbı). Dışarıda: vasi
satırları, fotoğraf rızası/sağlık (belge + rıza akışı), servis/aidat atamaları, veli portal daveti.

**Mimari (A):** `import_children(p jsonb)` `create or replace` (`p.guncelle boolean default false`, `p.location_id uuid default null`; migration
`20260923210000`); EF `manage-child` `import` eylemi iki alanı geçirir (şekil kontrolü); `@shared/csv` saf ayrıştırıcı; `children-import-sabitler`
(`IMPORT_SATIR_TAVAN` 500 = parti, yeni `IMPORT_DOSYA_SATIR_TAVAN` 2000, `IMPORT_DOSYA_TAVAN_BYTE` 5 MB); istemci `ayristir.ts` genel tablo okuyucu
(xlsx/csv → `string[][]`) + çocuk eşlemesi, `use-ice-aktar.ts` partili akış, sihirbaz checkbox + kampüs `Select`, önizleme rozeti "Güncellenecek",
sonuç adımı parti özetleri. **Mimari (B):** `import_staff(p jsonb)` (dry_run, ≤ 500, hepsi-ya-hiç, `save_staff_member` döngüsü, denetim
`staff_member.imported` → DÖRT bekçi), `features/staff-members/import/*` (A'nın genel okuyucusunu kullanır), rota `/staff/import` + Personel
sayfasında "İçe aktar" düğmesi (`staff.manage`).

**Stack:** PostgreSQL/pgTAP; Deno EF (`manage-child`); exceljs (mevcut), CSV saf; React 19 + TanStack Query; vitest/RTL; Playwright.

**Spec:** bu planın §0'ı. Kaynak: G64 spec (`docs/superpowers/specs/2026-09-16-g64-ogrenci-toplu-ice-aktarma-design.md`) §0 K2/F1/F2, §3, §8; rapor 65.

---

## §0 Keşif ve karar kaydı (Fable, 2026-09-22)

| # | Kalem | Bulgu / karar |
|---|---|---|
| K1 | **T1 güncelle** | `import_children` (`20260917100000:18-226`): satır `zaten_kayitli` (ad+soyad+doğum, ci) → atlanır; yazma `upsert_child_with_guardians` (`20260909110000:37+`, id verilirse günceller — Sonnet-A gövdeyi okuyup doğrular). **Karar:** `p.guncelle=true` iken `zaten_kayitli` satır durumu `guncellenecek`; yazmada mevcut çocuk id'siyle `upsert_child_with_guardians` (child: `id`, `class_id` [çözüldüyse, aksi mevcut], `gender` [verildiyse]; `first_name/last_name/birth_date` AYNEN mevcut; guardians: satırdakiler — RPC telefonla tekilleştirir, mevcut bağlar korunur); `photo_consent`/`status` DOKUNULMAZ. Sayaçlar: dry_run `{yeni, guncellenecek, atlanan, hatali}`, yazma `{eklenen, guncellenen, atlanan}`; denetim `child.imported` diff'ine `guncellenen`. `guncelle=false` (varsayılan) davranış AYNEN. |
| K2 | **T2 CSV** | G64 F2 "CSV kabul edilmez"; exceljs CSV tarayıcıda akış ister. **Karar:** `packages/shared/src/csv.ts` `csvAyristir(metin: string): string[][]` — BOM atılır, ayraç ilk satırdan (`;` > `,` > sekme, en çok geçen), RFC 4180 tırnak (`""` kaçış, tırnak içi satır sonu), CRLF/LF, boş satır atlanır, 5 MB metin sınırı çağıranda. `ayristir.ts`: dosya `.csv` (uzantı ya da `text/csv`) ise `file.text()` → `csvAyristir` → aynı başlık eşleme (`etiketAnahtari`) → aynı `HamSatir` boru hattı; kodlama hatası (`\uFFFD` oranı > 0) → `okunamadi`. Şablon indirme xlsx kalır; yardım metni "CSV (UTF-8) de kabul edilir". |
| K3 | **T3 500 üstü** | RPC ve EF tavanı 500 (tek transaction; `statement_timeout` riski). **Karar:** tavanlar: parti 500 (RPC/EF AYNEN), dosya 2 000 satır / 5 MB; `use-ice-aktar.ts`: satırlar 500'lük partilere bölünür; önizleme = her parti için `dry_run` (sırayla), tablo tek liste (satır numarası + parti no); kota: toplam `yeni` ≤ kalan (istemci) + sunucu parti başına; yazma: partiler sırayla, biri hata verirse DURUR — sonuç adımı parti tablosu (parti, satır aralığı, eklenen/güncellenen/atlanan ya da hata kodu) + "kalan partiler yüklenmedi; dosyayı bu satırdan itibaren yeniden yükleyin"; hepsi-ya-hiç PARTİ başına (metinle açıklanır). Dosya-içi mükerrer denetimi tüm dosya üzerinde (mevcut `dosyaIciMukerrerIndeksleri`). |
| K4 | **T4 kampüs** | RPC (c): çok kampüslü okulda sınıfsız satır → `kampus_gerekli`. **Karar:** `p.location_id` (uuid) verilirse ve `current_location_ids(v_org)` içindeyse sınıfsız satırlar o kampüse yazılır (`upsert` child payload `location_id`); verilmiş ama erişilemez → `gecersiz_girdi`; tek kampüslü okulda yok sayılır. Sihirbaz adım 2: `useLocations().locations.length > 1` iken `Select` "Sınıfsız satırlar için kampüs" (varsayılan aktif kampüs; `'all'` ise boş → seçilmeden `kampus_gerekli` rozetleri kalır). |
| K5 | **T5 personel** | `staff_members` (`name, role [ogretmen|yardimci|asci|temizlik|servis|idari], phone, email, default_shift [sabah|ogle|tam-gun|kapali], weekly_shifts, user_id, active`); yazma `save_staff_member(p_org, p_staff, p_profile)`; kampüs bağı yok. **Karar:** `import_staff(p jsonb) returns jsonb` DEFINER (`staff.manage`; dry_run; ≤ 500; şekil: `ad, rol, telefon?, eposta?, vardiya?`; rol/vardiya Türkçe etiket ya da slug → katalog (`STAFF_MEMBER_ROLE_SLUGS`, `VARDIYA` etiketleri — SQL'de sabit `case`), geçersiz → `hata`; mükerrer: aynı normalize ad (ci) VE (aynı telefon ya da aynı e-posta) → `zaten_kayitli` atla; dosya-içi mükerrer → `gecersiz_girdi`; hepsi-ya-hiç; yazma `save_staff_member(v_org, null, jsonb {name, role, phone, email, defaultShift, weeklyShifts '{}', userId null, active true})`; abonelik `personel_limiti` (mevcut `max_staff` sayımı — `save_staff_member` zaten uyguluyorsa yeniden sayılmaz); denetim `staff_member.imported` (org, diff {eklenen, atlanan, satir}) → **dört bekçi** (shared katalog, pgTAP 91/94 → 31, `DENETIM_MIGRATION_EKI`, teknik-mimari §7.2c). Sihirbaz `/staff/import` (3 adım, şablon xlsx: Ad Soyad, Rol, Telefon, E-posta, Vardiya; xlsx/csv; parti yok — 500 tavan), Personel sayfasında "İçe aktar" düğmesi (`staff.manage`), nav yok. |
| K6 | Damgalar | A: `20260923210000_g85_import_children_guncelle_kampus.sql` · B: `20260923220000_g85_import_staff.sql`; CLAUDE.md damga Fable kapanışta. |
| K7 | Kapsam dışı | vasi/rıza/sağlık · servis/aidat atamaları · veli daveti · personel için parti (500 yeter) · personel kampüs/haftalık vardiya sütunları · e2e CSV fikstür dosyası (spec içinde üretilir). |

## Küresel kısıtlar

- Migration: rollback yorumu; `create or replace` + üçlü revoke + mevcut grant kümesi; `not in (select` YASAK; DB enum/check DEĞİŞMEZ; `95_g40` yeşil.
- pgTAP: `plan(N)` hizalı; mevcut assert'ler DEĞİŞMEZ; Sonnet'ler `db reset`/`test db` KOŞMAZ (psql -f sözdizimi denemesi); uygulama + kırmızı-önce Opus/Fable.
- EF: `deno check`; şekil kontrolü fail-closed (`guncelle` boolean değilse 400; `location_id` string değilse 400).
- `apps/web`: metin yalnız sözlükten (`CHILDREN_METIN.iceAktar.*`, `STAFF_MEMBERS_METIN.iceAktar.*`); ham elemanlar yok; token dışı sınıf yok; 4 durum;
  `npm run build` KOŞMAZ; e2e Opus koşar (build sonrası). Yeni npm bağımlılığı YOK (CSV saf).
- `packages/shared`: `csv.ts` (Create), `children-import-sabitler.ts`/`children-import.ts` (Modify), B'de `staff-import.ts` (Create) — başka dosya yok.
- Grep ölçütleri yorum saymaz; kapsam adları `ls`'ten; taslak dokümanlar scratchpad'de; zorunlu prop eklenen bileşenin TÜM tüketicileri kapsama (G81/G83 dersi);
  yeni denetim aksiyonu = dört bekçi (G82/G83 dersi); test projesi node/jsdom `vite.config.ts` DOM listesinden doğrulanır (G84 dersi).

## Arayüzler (Opus bölmeden ÖNCE sabit)

- **SQL (A):** `import_children(p jsonb)` girdisi `{ organization_id, dry_run, rows, guncelle?: boolean, location_id?: uuid }`; dry_run çıktısı satır `durum:
  'yeni' | 'zaten_kayitli' | 'guncellenecek' | 'hata'` + özet `{ yeni, guncellenecek, atlanan, hatali, kalan }`; yazma `{ eklenen, guncellenen, atlanan }`.
- **Shared (A):** `csvAyristir(metin: string): string[][]` (`@shared/csv`); `IMPORT_SATIR_TAVAN = 500` (parti), `IMPORT_DOSYA_SATIR_TAVAN = 2000`,
  `IMPORT_DOSYA_TAVAN_BYTE = 5 * 1024 * 1024`; `ImportDenemeSonucu.guncellenecek: number`, `ImportYazmaSonucu.guncellenen: number`; `ImportDenemeSatiri.durum`
  union genişler.
- **İstemci (A):** `ayristir.ts` `export async function dosyayiTabloyaCevir(file: File): Promise<{ ok: true; satirlar: string[][] } | { ok: false; kod:
  DosyaHataKodu }>` (xlsx/csv genel; B yeniden kullanır) + mevcut `dosyayiAyristir(file)` onu çağırır; `importChildren(orgId, { dryRun, rows, guncelle,
  locationId })` (`features/children/api.ts`); `useIceAktar` `guncelle`/`setGuncelle`, `kampus`/`setKampus`, `partiler: PartiSonucu[]`.
- **SQL (B):** `import_staff(p jsonb) returns jsonb` girdisi `{ organization_id, dry_run, rows: [{ ad, rol, telefon?, eposta?, vardiya? }] }`; dry_run `{ dry_run:
  true, yeni, atlanan, hatali, satirlar: [{ satir, durum, kod?, uyari? }] }`; yazma `{ dry_run: false, eklenen, atlanan }`; hatalar `yetkisiz | gecersiz_girdi |
  abonelik_yok | personel_limiti`.
- **Shared (B):** `packages/shared/src/staff-import.ts`: `STAFF_IMPORT_ALANLAR = ['adSoyad','rol','telefon','eposta','vardiya']`, `staffImportRowSchema` (zod),
  `staffImportRowToRpc`, `STAFF_IMPORT_SATIR_TAVAN = 500`; `apps/web/src/features/staff-members/api.ts` `importStaff(orgId, { dryRun, rows })` (rpc doğrudan —
  EF gerekmez; `save_staff_member` zaten RPC).
- **Sözlük:** `CHILDREN_METIN.iceAktar.{guncelle{etiket, aciklama}, rozetGuncellenecek, kampusSecimi{etiket, aciklama, secilmedi}, parti{baslik, aralik(a,b),
  hata(kod), kalanYuklenmedi}, csvIpucu, sonuc.ozetGuncelle(eklenen, guncellenen, atlanan)}`; `STAFF_MEMBERS_METIN.iceAktar.*` (G64 sözlüğünün personel ikizi).

---

## Dalga A — Öğrenci içe aktarma genişletmeleri (1 koşu · `G85-A`) — Sonnet-A ‖ Sonnet-B

### Sonnet-A — SQL + EF + shared (yalnız bu dosyalar)

**Dosyalar (yalnız bunlar):**
- Create: `supabase/migrations/20260923210000_g85_import_children_guncelle_kampus.sql`
- Modify: `supabase/tests/database/112_g64_import_children.sql` (`plan(33)` → +8)
- Modify: `supabase/functions/manage-child/index.ts` (yalnız `import` dalı)
- Create: `packages/shared/src/csv.ts`, `apps/web/tests/shared/csv.test.ts`
- Modify: `packages/shared/src/children-import-sabitler.ts`, `packages/shared/src/children-import.ts`, `apps/web/tests/features/children-import.test.ts`

**Adımlar:**
1. Migration: rollback yorumu (`20260917100000` gövdesi AYNEN); `import_children` `create or replace` — K1 (`v_guncelle`, `guncellenecek` durumu, yazma dalında
   mevcut id ile upsert, sayaçlar, denetim diff) + K4 (`v_loc`, erişim kontrolü, sınıfsız satırda `location_id`); tavan 500 AYNEN; üçlü revoke + grant AYNEN.
2. pgTAP 112 +8: (güncelle) dry_run `guncelle=true` → zaten kayıtlı satır `guncellenecek` + özet sayaçları; yazma → `guncellenen` 1, çocuğun `class_id` yeni sınıf,
   `first_name` değişmedi, eksik veli bağlandı (child_guardians +1), denetim diff `guncellenen`; `guncelle` verilmezse eski davranış (`atlanan`); (kampüs) iki aktif
   kampüs + sınıfsız satır + `location_id` → yazılır ve `children.location_id` o kampüs; erişilemeyen `location_id` → `gecersiz_girdi`.
3. EF `manage-child` `import`: `payload.guncelle` (boolean ya da yok), `payload.location_id` (string ya da yok) — aksi 400; RPC çağrısına geçirilir. `deno check` 0.
4. `csv.ts` (K2) + `csv.test.ts` +8 (`;`/`,`/sekme; tırnaklı alan; `""` kaçış; tırnak içi satır sonu; BOM; CRLF; boş satır; tek kolon). Sabitler + tipler
   (Arayüzler); `children-import.test.ts` +2 (yeni durum/sayaç şekilleri; `IMPORT_DOSYA_SATIR_TAVAN` > `IMPORT_SATIR_TAVAN`).
5. `psql -f` sözdizimi denemesi; `tsc --noEmit` 0; `eslint` shared + testler 0; `git diff --name-only` yalnız kapsam.

**Kabul (Sonnet-A):** (1) migration rollback + revoke/grant, `not in (select` 0, damga K6; `guncelle`/`location_id` sözleşmesi Arayüzler ile birebir; (2) 112
`plan(41)` +8, mevcut assert'ler değişmedi; (3) EF şekil kontrolü fail-closed, `deno check` 0; (4) `csvAyristir` saf, +8 test; sabit/tip değişiklikleri; (5) diff yalnız kapsam.

### Sonnet-B — İstemci sihirbazı (yalnız bu dosyalar)

**Dosyalar (yalnız bunlar):**
- Modify: `apps/web/src/features/children/import/ayristir.ts`, `dogrula.ts`, `tipler.ts`, `use-ice-aktar.ts`,
  `components/ice-aktar-sihirbazi.tsx`, `components/onizleme-tablosu.tsx`, `components/sonuc-adimi.tsx` (hepsi `apps/web/src/features/children/import/`)
- Modify: `apps/web/src/features/children/api.ts` (yalnız `importChildren`), `apps/web/src/features/children/messages.ts` (yalnız `iceAktar`)
- Modify (test): `apps/web/tests/routes/children-import.test.tsx`, `apps/web/e2e/ogrenci-ice-aktar.spec.ts`

**Adımlar:**
1. `ayristir.ts`: `dosyayiTabloyaCevir` (xlsx: mevcut exceljs yolu; csv: `file.text()` → `csvAyristir`; kodlama/tavan hataları) + `dosyayiAyristir` onun üstünde;
   dosya tavanı 2 000 satır / 5 MB (`tavanSatir`/`tavanBoyut` mesajları sözlükten güncel).
2. `dogrula.ts`/`tipler.ts`: `OnizlemeDurumu` += `'guncellenecek'`; `partileriOlustur(satirlar): OnizlemeSatiri[][]` (500'lük); `sunucuSonucunuBirlestir` parti bazlı;
   `ozetHesapla` `guncellenecek`; `iceAktarKilidi` kota toplam üzerinden.
3. `use-ice-aktar.ts`: `guncelle`, `kampus` state; önizleme = partiler sırayla `importChildren(dryRun:true, guncelle, locationId)`; yazma = sırayla, ilk hatada dur;
   `partiler: PartiSonucu[]` (`{ no, baslangic, bitis, durum: 'bekliyor' | 'yazildi' | 'hata', eklenen?, guncellenen?, atlanan?, kod? }`).
4. Bileşenler: adım 2'de checkbox "Zaten kayıtlı satırları güncelle" (`Checkbox` ui) → önizleme yeniden; çok kampüste `Select` kampüs; önizleme rozeti
   "Güncellenecek" (Badge `warning`? — kimlik değil, durum: `warning` MEŞRU; "Hazır" mevcut tonuyla uyumlu); parti sütunu yalnız > 1 parti iken; adım 3 sonuç:
   tek parti ise mevcut özet (+ güncellenen), çok parti ise parti tablosu + uyarı metni. `csvIpucu` şablon indirme yanında.
5. Testler: `children-import.test.tsx` +5 (checkbox → ikinci dry_run `guncelle:true` + rozet "Güncellenecek"; kampüs Select yalnız çok kampüste ve `locationId`
   geçer; `.csv` dosyası → `dosyayiTabloyaCevir` csv dalı + önizleme; 1 200 satırlık mock → 3 parti, 3 dry_run çağrısı; yazmada 2. parti hata → sonuç tablosu
   "kalan yüklenmedi"); e2e +1 assert bloğu (CSV metni `Buffer`'dan `setInputFiles` ile → önizleme "Hazır"; `guncelle` işaretli ikinci yükleme → "Güncellenecek").
6. `tsc --noEmit` 0; `eslint` değişen dosyalar 0; vitest hedefli + design-guard yeşil. Kırmızı önce: yeni testler eski kodda KIRMIZI.

**Kabul (Sonnet-B):** (1) `dosyayiTabloyaCevir` genel (B yeniden kullanacak), csv dalı; (2) partili önizleme/yazma sözleşmesi K3; (3) checkbox + kampüs Select +
rozet + sonuç tablosu; metin sözlükten; (4) `importChildren` `guncelle`/`locationId` geçirir; (5) testler +5, e2e +1; tsc/eslint 0; diff yalnız kapsam.

### Opus kapısı (Dalga A)

- Sahiplik (A `supabase/**` + `packages/shared/**` + shared testleri; B `apps/web/src/features/children/**` + testleri); ortak yok.
- `db reset` + `test db` → 128 dosya, **6150 + 8 = 6158** PASS; `95_g40` yeşil; `deno check */index.ts` 0; `tsc` 0; `eslint apps/web/src apps/web/tests packages/shared/src` 0;
  hedefli vitest + design-guard yeşil; `npm run build` + `npx playwright test --config=e2e/playwright.config.ts ogrenci-ice-aktar` yerelde yeşil.
- Mutasyonlar: (a) RPC'de `guncelle` dalı `upsert`e id geçirmezse 112 "first_name değişmedi / class_id yeni" assert'i KIRMIZI; (b) `location_id` erişim kontrolü kalkınca
  `gecersiz_girdi` assert'i KIRMIZI; (c) `csvAyristir` `""` kaçışı bozulunca csv testi KIRMIZI; (d) `use-ice-aktar` ilk hatada durmayınca "kalan yüklenmedi" testi KIRMIZI;
  (e) EF `guncelle` tip kontrolü kalkınca — bilgi (deno test yok).

> **A YÜKSELTİLDİ 2026-09-22** — `wf_0aec07f5` (9 ajan ≈ 1,70 M, 82 dk; tur 0/1/2 ret). A tarafı (migration + pgTAP 112 `plan(41)` + EF + `@shared/csv`) ve istemci
> işi temiz (tsc 0, eslint 0, e2e 2/2, design-guard); ret gerekçesi yalnız İKİ KAPSAM DIŞI bekçi testi: `tests/shared/children-import.test.ts:121` (2 MB sabiti) ve
> `tests/features/children/import/use-ice-aktar.test.tsx:152` (`dosyayiAyristir` tek argüman). **Kök neden Fable plan hatası:** kapsamda `tests/features/children-import.test.ts`
> yazıldı (yoktu — Sonnet-A YENİ yarattı), gerçek dosyalar `tests/shared/children-import.test.ts` ve `tests/features/children/import/*.test.ts(x)` (G79 dersi: adlar `ls`'ten).
> Orta: parti mantığı `dogrula.ts` + `use-ice-aktar.ts`'te iki kopya (factory mock yüzünden). Kullanıcı kararı: "Kapsamı düzelt, D-1 başlat".

## Dalga A-D1 — Kapsam düzeltmesi (1 koşu · `G85-A-D1`) — tek Sonnet (B)

**Başlangıç durumu:** çalışma ağacı Dalga A'nın 19 dosyasını (15 M + 4 ??) taşır — bunlar önceki koşunun ürünüdür, sahibi Sonnet-A/B; D-1 yalnız aşağıdaki dosyalara dokunur.

**Dosyalar (yalnız bunlar):**
- Delete: `apps/web/tests/features/children-import.test.ts` (yanlış yaratılan; 4 testi taşınır)
- Modify: `apps/web/tests/shared/children-import.test.ts` (satır 121 `IMPORT_DOSYA_TAVAN_BYTE` → `5 * 1024 * 1024`; silinen dosyanın 4 testi buraya)
- Modify: `apps/web/tests/features/children/import/use-ice-aktar.test.tsx` (satır 152 `toHaveBeenCalledWith(file, IMPORT_DOSYA_SATIR_TAVAN)`; `dogrula` factory mock'una
  `partileriOlustur` + `guncellenecekSayisi` gerçek uygulamayla [`importOriginal`] ya da eşdeğer `vi.fn` uygulamasıyla)
- Modify: `apps/web/src/features/children/import/use-ice-aktar.ts` (`yerelPartileriOlustur`/`yerelGuncellenecekSayisi` SİLİNİR; `partileriOlustur`/`guncellenecekSayisi`
  `./dogrula`'dan import — tek kaynak)

**Kabul (D-1):** (1) yanlış dosya yok, 4 test `tests/shared/children-import.test.ts`'te; 2 MB assert'i 5 MB; (2) `use-ice-aktar.test.tsx` iki argüman bekler ve mock genişledi;
(3) `grep -n "yerelPartileriOlustur\|yerelGuncellenecekSayisi" use-ice-aktar.ts` = 0; `partileriOlustur` tek tanım (`dogrula.ts`); (4) `npx vitest run tests/shared/children-import.test.ts
tests/shared/csv.test.ts tests/features/children/import tests/routes/children-import.test.tsx tests/design-guard.test.ts` TAMAMI yeşil (kırmızı 0); tsc 0; eslint 0;
(5) `git diff --name-only` = Dalga A'nın 19 dosyası + bu 3 dosya (silinen dahil); başka dosya yok.

**Opus kapısı (D-1):** yukarıdaki vitest kümesi 0 kırmızı; tsc + eslint 0; mutasyon: `use-ice-aktar.ts` `partileriOlustur` yerine boş dizi dönerse rota testi (3 parti) KIRMIZI;
`dosyayiAyristir(file)` tek argümana dönerse use-ice-aktar testi KIRMIZI. Dalga A'nın diğer kapıları (db reset/test db 6158, e2e, build) Fable kapanışında.

## Dalga B — Personel içe aktarma (1 koşu · `G85-B`, Dalga A commit'lendikten sonra) — Sonnet-A ‖ Sonnet-B

### Sonnet-A — SQL + dört bekçi + shared

- Create: `supabase/migrations/20260923220000_g85_import_staff.sql` (`import_staff` K5; denetim `staff_member.imported`; `admin_audit_actions()` 31; üçlü revoke + grant authenticated)
- Create: `supabase/tests/database/124_g85_import_staff.sql` (`plan(16)`: has_function; yetkisiz [teacher]; dry_run yeni/atlanan/hatali sayımı + satır durumları [geçersiz rol → hata, Türkçe etiket "Öğretmen" → ogretmen]; mükerrer ad+telefon → `zaten_kayitli`; dosya-içi mükerrer → `gecersiz_girdi`; 501 satır → `gecersiz_girdi`; yazma → `staff_members` +N, `default_shift` eşlemesi, denetim satırı; hepsi-ya-hiç [geçersiz satır varken yazma → istisna, sayım değişmez])
- Modify: `supabase/tests/database/91_g39_denetim_kullanim.sql`, `supabase/tests/database/94_g43_oturum_kasasi.sql` (kardinalite 30 → 31), `packages/shared/src/audit-actions.ts`,
  `apps/web/tests/shared/platform-audit-actions.test.ts` (`DENETIM_MIGRATION_EKI` → `20260923220000_g85_import_staff.sql`), `teknik-mimari.md` (YALNIZ §7.2c katalog dizesine `· staff_member.imported` — Opus ataması)
- Create: `packages/shared/src/staff-import.ts`, `apps/web/tests/shared/staff-import.test.ts` (+6)

### Sonnet-B — Sihirbaz + rota + testler

- Create: `apps/web/src/features/staff-members/import/ayristir.ts` (A'nın `dosyayiTabloyaCevir`'ini `features/children/import/ayristir.ts`'ten import eder), `dogrula.ts`,
  `sablon.ts`, `tipler.ts`, `use-ice-aktar.ts`, `components/ice-aktar-sihirbazi.tsx`, `components/onizleme-tablosu.tsx`, `components/sonuc-adimi.tsx`
- Create: `apps/web/src/routes/staff/import.tsx` · Modify: `apps/web/src/routes/router.tsx` (`/staff/import`), `apps/web/src/routes/staff/index.tsx` ("İçe aktar" düğmesi,
  `staff.manage`), `apps/web/src/features/staff-members/api.ts` (`importStaff`), `apps/web/src/features/staff-members/messages.ts` (`iceAktar`), `apps/web/src/features/audit/etiketler.ts`
- Create (test): `apps/web/tests/routes/staff-import.test.tsx` (G64 testinin ikizi: yetkisiz, patika, şablon, dosya → önizleme, hatalı → kilit, yazma → özet) ·
  Modify: `apps/web/tests/routes/staff-page.test.tsx` (varsa; yoksa `personel-listesi` testi) · Create (e2e): `apps/web/e2e/personel-ice-aktar.spec.ts`
- Opus kapısı: test db 6158 + 16 = **6174**; dört bekçi yeşil; e2e `personel-ice-aktar` yerelde yeşil; mutasyonlar: mükerrer koşulu, tavan, hepsi-ya-hiç, sihirbaz yetki.

> **A KAPANDI 2026-09-22** — `wf_0aec07f5` (9 ajan ≈ 1,70 M / 82 dk, 3 ret, yükseltildi) + D-1 `wf_f95af1ec` (5 ajan ≈ 0,54 M / 21 dk, kabul tur 1); commit'ler `c528a825` · `a5e31f92`.
> **B KAPANDI 2026-09-22** — `wf_49cbbcb2` (4 ajan ≈ 1,10 M / 41 dk, kabul tur 0); commit'ler `31bc35bd` · `205ceb03`. **G85 KAPANDI** — rapor `docs/audit/85-ice-aktarma-genisletme.md`.

## Kapanış (Fable)

Her dalga: `build` + `lint` + `check:bundle` + TAM vitest + `db reset`/`test db` + `deno check` + e2e → `feat(g85)` commit'leri. Sonunda rapor
`docs/audit/85-ice-aktarma-genisletme.md` → teknik-mimari §7.2 G64 notu (güncelle/CSV/parti/kampüs), personel içe aktarma bölümü, §7.2c/§7.2q katalog,
§19 → CLAUDE.md damga `20260923220000` → envanter C6 (alt küme KAPANDI; kalan: vasi/rıza/sağlık, servis/aidat atamaları, veli daveti) → hafıza. Push YOK.

**Tahmin:** 2 koşu · 8-10 ajan ≈ 2,4–3,0 M · ≈ 110 dk.
