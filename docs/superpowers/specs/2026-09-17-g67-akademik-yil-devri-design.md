# G67 — Akademik Yıl Devri (Faz 8 madde 8.1) — Tasarım

**Tarih:** 2026-09-17 · **Yol:** mimari (brainstorming Q1-Q4 + Bölüm 1-3 onaylı) · **Üst belge:** yol haritası Faz 8 madde 8.1
← teknik-mimari.md §11.1 #37 (`/settings/academic-year` sihirbazı, v1.1), §7.3 ("`organization_settings` — akademik yıl devri;
`current_academic_year` org-düzeyi otorite olur, `classes.academic_year` satır etiketi kalır") ·
**Yöntem:** `fable-opus-sonnet` × 4 koşu (A SQL · B ortak modül + istemci veri katmanı · C ekran · D e2e) + Dalga E Fable. Fable kod yazmaz.
**Numara:** G67 · rapor `docs/audit/68-akademik-yil-devri.md` · migration'lar `20260917140000` + `20260917150000` · pgTAP `114`, `115`.

## 0. Keşif (Fable, koda karşı grep)

- Org-düzeyi cari eğitim yılı YOK. `classes.academic_year text not null` ("2026-2027") satır etiketi; `classes` benzersizlik
  kısıtı yalnız `(organization_id, id)`. Yıl varsayılanı üç yerde bugünden türetiliyor: `@shared/onboarding` `defaultAcademicYear(today)`
  (sınıf formu + onboarding), `features/distribution/use-dagitim.ts` `varsayilanAkademikYil()`, `routes/lottery/draw.tsx`
  `defaultApplicationPeriod()` (kura dönemi = bir sonraki yıl; `lottery-form-dialog` sınıf seçeneklerini `academicYear === period` ile süzer).
- `children.status` `active | on_leave | graduated | left` (check kısıtı; `upsert_child_with_guardians` doğrular). Durum değişikliği için
  ayrı denetim eylemi YOK (`child.updated` genel). `children.class_id` null olabilir; `special_education`, `gender`, `birth_date`, `location_id`.
- `class_teachers (id, organization_id, class_id, user_id, is_lead)`.
- Org-düzeyi ayar tablosu emsali: `prereg_settings` (`organization_id` PK, `set_updated_at` trigger, `*_staff_select` RLS,
  `mfa_aal2_kapisi` kısıtlayıcı policy, `revoke all … ; grant select … to authenticated; grant all … to service_role`; yazma yalnız
  `save_prereg_settings(uuid, jsonb)` RPC'siyle). `organizations` tablosunda yıl kolonu yok.
- Yetki: `role_can(role, 'org.settings')` = owner/admin (SQL `20260808100000` + G58 yeniden tanım). `class.manage` = owner/admin.
- Ayarlar: `features/settings/ayar-rotalari.ts` `AYAR_ROTALARI` (grup/sayfa/rota/eskiRota/izin), `ayar-dizini.ts` arama girdileri,
  `routes/settings/eski-rota-yonlendirmesi.tsx` (12 kalıcı yönlendirme; e2e `ayarlar-yonlendirme.spec.ts` "12 eski adres" testi),
  sayfa iskeleti `SettingsShell` + `KaydedilmemisUyari` (`routes/settings/okul/kampusler.tsx` emsali).
- G66 yeniden kullanılacaklar: `@shared/class-distribution` (`dagitimOner`, `tasimaUygunMu`, `sonucHash`, `seedUret`),
  `@shared/yas-grubu` (desen + `yasHesapla`), `@shared/canonical-json`, `AdimPatikasi`, `ConfirmDialog`, sentinel `Select` kalıbı,
  `distributions` tablo/RPC şekli.
- Denetim kataloğu `packages/shared/src/audit-actions.ts` (katalog testi migration literal'lerini denetler); `org.*` eylemleri yalnız
  `org.suspended/org.reactivated`. `features/audit/etiketler.ts` kayıt türü etiketleri.

## 1. Kararlar

- **K1 (a)** Tek sihirbaz, dört adım: sınıf planı → çocuk kararları → önizleme + onay → sonuç.
- **K2 (b)** `organization_settings` tablosu; `current_academic_year` org-düzeyi otorite, `classes.academic_year` satır etiketi kalır.
  Satır yoksa istemci bugünden türetir (geri uyumlu); ilk devir ya da elle kayıt satırı yaratır.
- **K3 (a)** Çocuk kararları yaş kuralıyla otomatik önerilir + elle düzeltme: yeni yılın 1 Eylül'ündeki yaşı hiçbir plan sınıfının yaş
  grubuna uymayan VE tüm yaş gruplarının üst sınırının üstünde olan → **mezun**; uyan sınıf varsa G66 motoruyla **terfi + sınıf**;
  kapasite yüzünden yerleşemeyen → **sınıfsız** terfi; **ayrıldı** yalnız elle. `on_leave` çocuklar taşınır, durumu korunur.
- **K4 (a)** Tek atomik RPC, geri alma YOK; devir satırı (`academic_year_rollovers`) + denetim; onay diyaloğu "geri alınamaz" der.
- **F1** Öneri istemcide (`@shared/yil-devri.ts`, saf, tohumlu), yazma sunucuda; sunucu sert kuralları (kapasite, yaş grubu, ad
  çakışması, kampüs) yeniden doğrular. `sonucHash` (canonical JSON sha256) — aynı roster + plan + tohum → aynı sonuç.
- **F2** Yaş grupları kaydırılmaz: sınıflar yaş bandı olarak kalır, çocuklar yaşlarına göre üst banda geçer. Yaş grubu yazılmamış
  sınıf kısıt taşımaz (G66 F2 deseni AYNI literal; parite testi).
- **F3** Varsayılan plan = cari yılın (silinmemiş) sınıflarının kopyası (`name, capacity, age_group, location_id, shift, color`) `to_year`
  etiketiyle; kullanıcı satır ekler/siler/düzenler; boş plan geçerli (yalnız mezun/ayrıldı/sınıfsız devri).
- **F4** Kaynak sınıfı olan plan satırlarında `class_teachers` atamaları yeni sınıfa kopyalanır (sabit kural, seçenek değil).
- **F5** `to_year = from_year + 1`; `from_year` = cari yıl (settings satırı ya da türetilmiş). Okul başına aynı `from_year` için en
  fazla BİR uygulanmış devir (`zaten_devredildi`).
- **F6** Mezun/ayrılan çocuğun `class_id`'si KORUNUR (eski yılın sınıfı tarih izi); yalnız `status` değişir. Terfi → `class_id` yeni
  sınıf; sınıfsız → `class_id = null`.
- **F7** Eski yıl sınıfları silinmez/arşivlenmez; aidat/borç etkileri, kura başlatma, veli bildirimi kapsam dışı. Kura dönemi
  varsayılanı istemcide `cari + 1`.

## 2. Algoritma (`packages/shared/src/yil-devri.ts`, saf)

```ts
export type DevirKarari = 'terfi' | 'sinifsiz' | 'mezun' | 'ayrildi';
export interface PlanSinifi { key: string; name: string; capacity: number | null; ageGroup: string | null; locationId: string | null;
  shift: 'sabah' | 'ogle' | null; color: string | null; sourceClassId: string | null }
export interface DevirCocugu { childId: string; birthDate: string; gender: 'female' | 'male' | null; specialEducation: boolean;
  familyKey: string | null; status: 'active' | 'on_leave'; classId: string | null }
export interface DevirGirdisi { cocuklar: DevirCocugu[]; plan: PlanSinifi[]; referansTarihi: string; kurallar: DagitimKurallar; seedHex: string }
export interface DevirKarariSatiri { childId: string; karar: DevirKarari; classKey: string | null }
export interface DevirSonucu { kararlar: DevirKarariSatiri[]; ozet: { terfi: number; sinifsiz: number; mezun: number; ayrildi: number } }
export function devirOner(g: DevirGirdisi): DevirSonucu;
export function devirKarariUygunMu(cocuk, karar, plan, planDoluluk, referansTarihi): YerlesemeSebebi | null; // elle değişiklik kilidi
export function devirHash(g: DevirGirdisi, s: DevirSonucu): string; // canonicalJson + sha256 (G66 sonucHash ile aynı yol)
```

- Yaş = `yasHesapla(birthDate, referansTarihi)` (G66). `ustSinir = max(plan.ageGroup üst)`; plan BOŞSA ya da planda yaş grubu
  YAZILMAMIŞ en az bir sınıf varsa `ustSinir = null` (Rev. 1, 2026-09-17 — Opus B bulgusu: tek bağlayıcı formül).
- Mezun: `ustSinir !== null && yas > ustSinir`. Aksi hâlde aday.
- Adaylar `dagitimOner`e (G66) verilir: sınıflar = plan (geçici `key` id gibi), tüm adaylar sınıfsız, mod `sinifsizlar`, aynı kurallar
  ve tohum. `yerlesen` → `terfi` + `classKey`; `yerlesemeyen` → `sinifsiz` (sebep kapasite) — yaş uyuşmazlığı sebepli yerleşemeyen
  olamaz (aday tanımı gereği), yine de gelirse `sinifsiz`.
- `ayrildi` motor çıktısı değildir; yalnız elle. Kural anahtarları G66 `DagitimKurallar` ile aynı.
- Sabit vektörler: mezun eşiği (5 yaş, plan "3-4 yaş" + "4-5 yaş" → mezun); uyan sınıf var → terfi; kapasite dolu → sinifsiz;
  kardeşler birlikte; `on_leave` dâhil; yaş grubu yazılmamış sınıf varsa kimse mezun olmaz; boş plan → yaşı aşan mezun DEĞİL
  (üst sınır yok) herkes sinifsiz; aynı tohum aynı hash, farklı tohum aynı kararlar ama hash'e tohum girmez (hash = girdi + sonuç).

## 3. Sunucu

### 3.1 `20260917140000_g67_organization_settings.sql`

```sql
create table public.organization_settings (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  current_academic_year text not null,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  constraint organization_settings_year_check check (
    current_academic_year ~ '^\d{4}-\d{4}$'
    and (split_part(current_academic_year, '-', 2)::int = split_part(current_academic_year, '-', 1)::int + 1)
  )
);
-- set_updated_at trigger · RLS: select okul üyesi (current_role(organization_id) is not null) · mfa_aal2_kapisi (prereg kalıbı)
-- revoke all …; grant select … to authenticated; grant all … to service_role. insert/update/delete policy YOK (yalnız RPC).
```

- `save_organization_settings(p_org uuid, p jsonb)` DEFINER: `role_can(current_role(p_org), 'org.settings')` değilse `yetkisiz`;
  `p->>'current_academic_year'` desen + ardışıklık → `gecersiz_girdi`; upsert; audit `org.settings_updated` (diff
  `{current_academic_year_eski, current_academic_year_yeni}`); dönüş `{current_academic_year}`. Üçlü revoke + `authenticated`.
- pgTAP `114_g67_organization_settings.sql` (≥ 14): tablo/RLS/grant bekçileri (95 paritesi otomatik), izolasyon (yabancı org satırı
  görünmez), teacher select OK / owner yazamaz (RLS insert reddi), RPC yetkisiz (teacher), geçersiz biçim ×3 (`2026`, `2026-2028`,
  `abcd-efgh`), ilk kayıt insert + ikinci kayıt update, audit satırı diff.

### 3.2 `20260917150000_g67_yil_devri.sql`

```sql
create table public.academic_year_rollovers (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  from_year text not null, to_year text not null,
  status text not null default 'draft' check (status in ('draft','applied')),
  criteria jsonb not null, result jsonb not null, result_hash text not null, seed text not null,
  created_by uuid references auth.users(id), applied_at timestamptz, created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint academic_year_rollovers_years_check check (from_year ~ '^\d{4}-\d{4}$' and to_year ~ '^\d{4}-\d{4}$'
    and split_part(to_year,'-',1)::int = split_part(from_year,'-',1)::int + 1)
);
create unique index academic_year_rollovers_applied_once on public.academic_year_rollovers (organization_id, from_year) where status = 'applied';
-- RLS select: role_can(current_role(organization_id), 'org.settings') · mfa_aal2_kapisi · grant select to authenticated, all to service_role.
```

- `criteria` = `{plan: [{key, name, capacity, age_group, location_id, shift, color, source_class_id}], kurallar: {cinsiyet, yas, kardes,
  ozel_egitim_tavan}, seed, referans_tarihi}`; `result` = `{kararlar: [{child_id, karar, class_key}], ozet: {terfi, sinifsiz, mezun, ayrildi}}`.
- `get_rollover_roster({organization_id})` → `{cari_yil, to_year, cocuklar[{child_id, first_name, last_name, birth_date, gender,
  special_education, status, class_id, family_key}], siniflar[{class_id, name, capacity, age_group, academic_year, location_id, shift, color,
  ogretmen_sayisi, cocuk_sayisi}], uygulanmis_devir_var}` — çocuklar `status in ('active','on_leave')`, `deleted_at is null`,
  `location_id in current_location_ids`; sınıflar `academic_year = cari_yil`, `deleted_at is null`; `cari_yil` = settings satırı ya da
  (satır yoksa) bugünün tarihinden türetilen yıl (SQL'de aynı kural: ay ≥ 9 → `YYYY-(YYYY+1)`, İstanbul saati). Yetki `org.settings`.
- `save_academic_year_rollover({organization_id, id?, criteria, result, result_hash})` → `{id}`: şekil denetimi (plan dizisi, her
  satırda `key` benzersiz, `name` 1-60, `capacity` null ya da 0-200 int, `age_group` null ya da desen, `location_id` null/uuid,
  `shift` null/'sabah'/'ogle'; `kararlar` dizisi, `karar` dört değerden biri, `terfi` ise `class_key` planda var, mükerrer `child_id`
  → `gecersiz_girdi`); `from_year` = o anki cari yıl, `to_year` türetilir; `applied` satır → `gecersiz_durum`.
- `apply_academic_year_rollover({organization_id, id})` → `{yeni_sinif, terfi, sinifsiz, mezun, ayrildi}`: `pg_advisory_xact_lock`
  (org hash); satır `draft` değilse `gecersiz_durum`; `from_year` ≠ cari yıl → `yil_uyumsuz`; `from_year` için uygulanmış devir varsa
  → `zaten_devredildi`; plan adları `to_year` içinde (mevcut + plan) benzersiz değilse → `sinif_adi_cakisiyor`; `location_id`
  `current_location_ids` dışında → `gecersiz_girdi`; kararlardaki çocuklar org'a ait + `active/on_leave` değilse → `gecersiz_girdi`;
  `terfi` için kapasite (plan sınıfına düşen terfi sayısı ≤ capacity, null sınırsız) → `kapasite_asimi`, yaş grubu (referans =
  `to_year` 1 Eylül; SQL deseni G66 literal'i) → `yas_grubu_uyumsuz` — HİÇBİR yazma. Geçerse: `insert classes` (plan satırları,
  `academic_year = to_year`, `returning id` ↔ `key`); `source_class_id` olanlar için `insert class_teachers (organization_id, class_id,
  user_id, is_lead) select …`; `update children set class_id = <yeni>` (terfi), `class_id = null` (sinifsiz), `status='graduated'`
  (mezun), `status='left'` (ayrildi); `insert … organization_settings … on conflict do update current_academic_year = to_year`;
  rollover `status='applied', applied_at=now()`; audit `academic_year.rolled_over` (entity `academic_year_rollover`, diff
  `{from_year, to_year, yeni_sinif, terfi, sinifsiz, mezun, ayrildi}`) + terfi/sinifsiz her çocuk için `child.class_assigned`
  (diff `{rollover_id, class_id_eski, class_id_yeni}`) + mezun/ayrildi her çocuk için `child.status_changed` (diff `{rollover_id,
  status_eski, status_yeni}`); ad/soyad YAZILMAZ.
- Hata kodları (tam liste): `yetkisiz · gecersiz_girdi · gecersiz_durum · yil_uyumsuz · zaten_devredildi · sinif_adi_cakisiyor ·
  kapasite_asimi · yas_grubu_uyumsuz`. Üçlü revoke + `grant … to authenticated` (üç RPC).
- Katalog: `packages/shared/src/audit-actions.ts` +3 (`org.settings_updated`, `academic_year.rolled_over`, `child.status_changed`);
  `features/audit/etiketler.ts` kayıt türü `academic_year_rollover` → "Yıl devri".
- pgTAP `115_g67_yil_devri.sql` (≥ 30): izolasyon (yabancı org taslağı görünmez/uygulanamaz), grant/RLS bekçileri, teacher `yetkisiz`
  (3 RPC), roster şekli (on_leave dâhil, left hariç, `cari_yil` türetimi), save şekil hataları (mükerrer child, bilinmeyen class_key,
  kötü age_group, applied satır), apply: `yil_uyumsuz`, `sinif_adi_cakisiyor` (mevcut `to_year` sınıfıyla), `kapasite_asimi`,
  `yas_grubu_uyumsuz`, başarı → sınıflar yazıldı + öğretmen kopyası + çocuk class_id/status + settings `to_year` + rollover applied +
  audit satırları (3 eylem, sayılar) + dönüş sayıları; ikinci uygulama `zaten_devredildi`; mezun çocuğun `class_id` korunur.

## 4. İstemci

- **`features/academic-year/`**: `api.ts` (`academicYearKeys`, `fetchOrganizationSettings`, `saveOrganizationSettings`,
  `fetchRolloverRoster`, `saveRollover`, `applyRollover`, `fetchRollovers` (son 10), `mapRolloverError` — G66 kalıbı) ·
  `messages.ts` (`ACADEMIC_YEAR_METIN`) · `use-cari-yil.ts` (`useCariYil(orgId)` → `{yil, kaynak: 'ayar' | 'turetilmis', isPending}`;
  satır yoksa `defaultAcademicYear(new Date())`) · `use-devir.ts` (durum: adım 1-4, plan, kurallar, tohum, kararlar, taslak, kirli,
  sonuç; `planiVarsayilanaDoldur`, `planSatiriEkle/Sil/Guncelle`, `oneriUret`, `yenidenUret`, `karariDegistir` (kilit `devirKarariUygunMu`),
  `taslagiKaydet` (toast), `uygula` (onay sonrası; başarıda `classes`, `children`, `distribution`, `academicYear` anahtarları invalidate),
  `sifirla`) · `components/`: `plan-adimi.tsx` (düzenlenebilir tablo, `Input`/`Select`, satır doğrulama metinleri), `karar-adimi.tsx`
  (kural anahtarları + plan sınıf kartları + satır `Select` [plan sınıfları kilitli + sebep / Sınıfsız / Mezun / Ayrıldı] + Mezun/Ayrıldı/
  Sınıfsız bölümleri + Yeniden üret / Taslağı kaydet / Kapsama dön), `onizleme-adimi.tsx` (sayılar, uyarılar, "geri alınamaz",
  `ConfirmDialog`), `devir-sonuc-adimi.tsx`, `devir-sihirbazi.tsx` (`AdimPatikasi`), `cari-yil-karti.tsx` (değer + "Elle değiştir" onaylı
  form), `devir-gecmisi.tsx` (son 10, durum rozeti `Badge` success/neutral).
- **Sayfa** `routes/settings/okul/egitim-yili.tsx` (`SettingsShell`, `org.settings` → `UnauthorizedState`; cari yıl kartı, "Yeni yıla
  devret" [uygulanmış devir varsa kapalı + açıklama — Rev. 2 notu: uygulama cari yılı ilerlettiği için kilit pratikte yalnız aynı `from_year` için ikinci bir deneme sırasında görünür; "Devam et" yalnız etiket, taslak içeriği geri yüklenmez (rapor 68 §5)], geçmiş; sihirbaz aynı sayfada açılır).
  `AYAR_ROTALARI` +1 (`okul/egitim-yili`, eskiRota `/settings/academic-year`, izin `org.settings`), `ayar-dizini` +3 girdi, router
  lazy rota, `eski-rota-yonlendirmesi` 12 → 13 (bekçi testleri + e2e "12 eski adres" → 13).
- **Cari yıl tüketicileri:** `class-form-dialog` varsayılanı, `use-dagitim` varsayılanı, `routes/lottery/draw.tsx` + `routes/dashboard.tsx`
  dönem varsayılanı (`defaultApplicationPeriod(date, cariYil)` = `cari + 1`) — hepsi `useCariYil`. Onboarding değişmez. **Bilinçli davranış
  değişikliği (Rev. 1):** ayar satırı olmayan okulda türetilmiş yol eskiden takvim yılına göre `(Y+1)-(Y+2)` veriyordu; şimdi Ocak-Ağustos'ta
  `Y-(Y+1)` (bahar kayıt dönemi = gelecek Eylül) — doğru olan budur, Eylül-Aralık'ta iki yol aynı sonucu verir.
- Dört durum; `beforeunload`; 375'te kartlar alt alta, `Select` satır altına; showcase bölümü; metinler yalnız `messages.ts`.

## 5. Testler

- Shared: `yil-devri.test.ts` (§2 vektörleri, ≥ 12) · `yas-grubu` paritesi migration `20260917150000` literal'ini de kapsar.
- api/hook: `academic-year-api.test.ts` (≥ 14), `use-cari-yil.test.tsx` (≥ 4), `use-devir.test.tsx` (≥ 10).
- Bileşen/rota: `plan-adimi` (≥ 6), `karar-adimi` (≥ 8), `egitim-yili.test.tsx` (≥ 8: 4 durum, kilit, adımlar, onay, sonuç, yetkisiz),
  `devir-gecmisi`/`cari-yil-karti` (≥ 4); bekçiler (design-guard, turkce-yerel, h1-parite, appshell-lazy, token-showcase, ayar-rotalari-bekci,
  ayar-gruplari, ayar-hub, use-locations-mock-bekcisi).
- pgTAP 114 + 115 (§3). e2e `yil-devri.spec.ts`: okul kur (Kelebekler '3-4 yaş') + 3 çocuk (biri 5 yaş → mezun önerisi, ikisi 3-4 →
  terfi) → `/settings/okul/egitim-yili` → devret → plan kopya (Kelebekler `to_year`) → öneri (2 terfi, 1 mezun) → uygula → cari yıl
  kartı `to_year`, DB: yeni sınıf + 2 çocuk yeni sınıfta + 1 `graduated`; `ayarlar-yonlendirme.spec.ts` 13 adres.

## 6. Kapsam dışı

Eski yıl sınıflarının arşivi/silinmesi · devir geri alma (K4) · aidat/borç etkileri · kura başlatma (yalnız dönem varsayılanı) · veli
bildirimi · `organization_settings`e başka ayar taşımak (bildirim tercihleri ileride) · onboarding'de settings satırı yaratmak.
