# G80 — A6 / B2.13 Karar Kalemleri (Envanter Rev. 2) — Uygulama Planı

> **For agentic workers:** `fable-opus-sonnet` ile tek dalga (Opus böler → Sonnet-A ‖ Sonnet-B → Opus denetler). Fable kod yazmaz. Her Workflow
> çağrısından ÖNCE `cd "E:/Proje/Kayıt"`. Temiz çalışma ağacıyla başlanır (`git status` boş, `dev`, HEAD `149dccc8`; canlı `aa9b3fed`).
> Brainstorming sınıflandırması: **bounded** (var olan politika/fonksiyon/hook/bileşenlere dar dokunuş; kullanıcı 2026-09-22 "Önerileri kabul,
> G80'i planla").

**Hedef:** Envanter Rev. 2 A6 + B2.13 karar setinden "YAP" çıkan dört kalemi kapatmak: (T1) storage politikalarında yol korelasyonu
(öğretmen/veli dalı çocuk id'sini yolun okul id'siyle bağlamıyor) · (T2) `egitim_yili(date)` Eylül eşiğini G67'nin tek kuralı Ağustos'a
hizalamak (SQL + iki istemci kopyası) · (T3) yıl devri sihirbazında "son devir 30 günden yeni" uyarısı · (T4) `/guardians` ekranında veli
telefonu/e-postası ve diğer kişi telefonunun çocuk listesiyle aynı maskeli + izli (`pii.viewed`) gösterimi. Kalan 5 karar + 4 bayat kalem
§0'da kayıt altına alınır, kod işi yok.

**Mimari:** Üç küçük migration (`20260923140000` storage yol yardımcısı + 5 policy drop/create; `20260923150000` `egitim_yili` `>= 8`;
`20260923160000` `log_pii_view` katalog genişletmesi). İstemci: iki Eylül kopyası `@shared/onboarding` `defaultAcademicYear`'a bağlanır;
`useDevir` `sonDevir` alanı + `UyariKutusu`; `/guardians` üç bileşeni `MaskeliDeger` + `logPiiView`. EF değişmez.

**Stack:** PostgreSQL 15 / pgTAP; Supabase CLI `2.116.0` (pinli); React 19 + TanStack Query + vitest/RTL; `components/ui` (`MaskeliDeger`,
`UyariKutusu`).

**Spec:** bu planın §0'ı. Kaynak: envanter Rev. 2 §A6 / §B2.13; raporlar 57 §6, 58 §6 #3, 59 §6 #2, 66 §5 #3, 68 §5 #2-#3, 69 §5 #3/#4/#6.

---

## §0 Keşif ve karar kaydı (Fable, 2026-09-22; kullanıcı onayı "Önerileri kabul")

| # | Kalem | Bulgu / karar |
|---|---|---|
| K1 | U10 `manage-mfa admin-reset` aal2 | **BAYAT** — `supabase/functions/manage-mfa/index.ts:402` `decodeJwtAal(authHeader) !== 'aal2'` açık kapı (G38 Task 6 fix 1). Kod işi yok. |
| K2 | `guardians_select` `deleted_at` | **BAYAT** — G79 K5 (`20260923130000`). |
| K3 | Tek kampüslü okulda aktif çocuğu olmayan veli sayımı | **BAYAT** — G58 D4/D6 (`routes/ozet/veli.tsx:49-55`): bağsız veli hiçbir durumda sayılmaz. |
| K4 | B2.13 toplam sayaç | **BAYAT** — G68 F2 (`routes/guardians.tsx:78-79` sekme başlığı `veliSayisi`; `use-veliler.ts:188` `guardianKeys.count`). |
| K5 | **T1** storage yol korelasyonu | `child_photos_select` (`20260808120000:121-129`) öğretmen dalı ve `report_photos_*` (`20260808150000:2641-2680`, select `20260818100000:58-66` öğretmen + veli dalı) yalnız `[2]` çocuk id'sine bakar; `[1]` okul segmenti bağlanmaz → öğretmen kendi çocuğunun id'siyle BAŞKA okulun klasörüne yazabilir/okuyabilir (okuma sızıntısı yok — dosya ancak yerleştirilirse; kirletme riski). **YAP:** DEFINER yardımcı `public.yol_cocuk_org_uyumlu(p_name text)` + 5 policy drop/create; pgTAP 09 +2, 11 +2. |
| K6 | **T2** `egitim_yili(date)` Eylül ↔ Ağustos | `20260816100000:75-86` `>= 9`; G24 uyarı taraması (`20260816110000:118,201`) ve G45 `aktif_egitim_yili()` (`20260903120000:15`) bunu kullanır; G67 tek kuralı Ağustos (`cari_egitim_yili`, `@shared/onboarding.defaultAcademicYear` month ≥ 7 sıfır-indeksli, e2e `cariEgitimYili`). İstemcide iki bağımsız Eylül kopyası daha: `features/distribution/use-dagitim.ts:75-80` `varsayilanAkademikYil`, `features/parent-portal/components/aidat-karti.tsx:42-45` `akademikYilBaslangicYili`. **YAP:** SQL `>= 8` + pgTAP 62 iki assert değişir (+2 yeni) + 115 parite +2; istemci iki kopya `defaultAcademicYear`'a bağlanır. Veri taşıma YOK (geçmiş `donem` satırları olduğu gibi). |
| K7 | **T3** "son devirden 30 gün" uyarısı | `useDevir.rollovers.veri` `RolloverSummary[]` (`status`, `appliedAt`) zaten yüklü; `uygulanmisDevirVar` kilidi yalnız aynı `from_year` için. **YAP:** `UseDevir.sonDevir: { toYear; gunOnce } \| null`; sihirbazda `gunOnce < 30` ise `UyariKutusu tone="warning"` (engel DEĞİL). |
| K8 | **T4** `/guardians` telefon maskesi | `routes/children/index.tsx:461-470` ve `muhasebe-liste.tsx:118-131` `MaskeliDeger` + `logPiiView(orgId,'child',id,'guardian_phone'/'guardian_email')`; `/guardians`'ta `veli-listesi.tsx:248-249` (telefon + e-posta), `veli-detay-sheet.tsx:139`, `kisi-listesi.tsx:186` DÜZ `formatPhoneTR`. `log_pii_view` kataloğu (`20260912110000:101-107`) `guardian` için yalnız `national_id`, `child` için `guardian_phone/guardian_email`. `/guardians` `child.create` (owner/admin) ile kapılı → `guardian` dalının `org.admin` kapısı yeterli. **YAP:** katalog `('guardian', national_id\|phone\|email)` + `('child', … \|contact_phone)`; TS tipleri; üç bileşen maskeli; pgTAP 69 +3, 108 +1. |
| K9 | Telefon sunucu maskesi (RPC + kolon-grant) | **ERTELE v1.2** — istemci maskesi + reveal logu KVKK için yeterli; büyük iş. Envanter C'ye. |
| K10 | pgAudit / toplu okuma loglama | **pgAudit → A4 (🔒 isteğe bağlı panel adımı)**; toplu okuma loglama ERTELE (dışa aktarma G69 ile loglanıyor). |
| K11 | `audit_log.organization_id` FK cascade | **KARARLA KAPALI: `on delete set null` KALIR** (hesap verebilirlik; NULL-org saklama süresi A3 hukukçu). |
| K12 | Şoför belgeleri dört durum | **KARARLA KAPALI: HAYIR** (şoför belgesi az ve tarihli; dört-durum akışı veli teslimi içindir). |
| K13 | Portal daveti "yenile" | **Paket E'ye** (e-posta kanalı A1 canlanınca; personeldeki `manage-staff` `resend` dalı emsal). |
| K14 | Damgalar | `20260923140000` < `150000` < `160000`, hepsi `20260923130000`'den büyük; CLAUDE.md damga satırı Fable kapanışta. |

## Küresel kısıtlar

- Her migration: başta rollback yorumu (eski gövde/politika AYNEN); fonksiyon yaratan/değiştiren migration `revoke all on function … from public,
  anon, authenticated;` + gerekli `grant` (yardımcı ve `egitim_yili`/`log_pii_view`: `authenticated` [+ `service_role` mevcutsa aynen]);
  `not in (select` YASAK (bekçi `apps/web/tests/migration-not-in-guard.test.ts`); DB enum değişmez; `95_g40_grant_paritesi` yeşil.
- pgTAP: `plan(N)` yeni assert sayısıyla hizalı; mevcut assert'ler yalnız K6'da belirtilen ikisi dışında DEĞİŞMEZ; fikstür/JWT kalıbı aynı dosyadan.
- Sonnet'ler `supabase db reset`/`test db` KOŞMAZ (paylaşılan yerel DB) — yalnız `psql -f` ile tek dosya sözdizimi denemesi
  (`docker cp` + `docker exec supabase_db_anaokulu psql -U postgres -d postgres -v ON_ERROR_STOP=1 -f /tmp/<dosya>`, `begin … rollback` içinde).
  Migration'ı uygulamak ve "kırmızı önce" kanıtı Opus/Fable'ın işi.
- `apps/web`: ekranda görünen metin yalnız `messages.ts` anahtarından; ham `<button>`/`<input>` yok; ham hex/rastgele ölçü yok; `dark:` yok;
  Sonnet-B yalnız hedefli `vitest run <dosya>` + `npx tsc --noEmit` + `npx eslint <dosyalar>`; `npm run build` KOŞMAZ.
- EF (`supabase/functions`) DEĞİŞMEZ. `packages/shared` DEĞİŞMEZ (`defaultAcademicYear` zaten Ağustos).
- Grep ölçütleri yorum satırlarını SAYMAZ (G74 dersi); kapsam dosya adları `ls` çıktısından alınmıştır (G79 dersi).

## Arayüzler (Opus bölmeden ÖNCE sabit — iki Sonnet birbirini beklemez)

- **PII kataloğu (SQL ↔ TS):** `log_pii_view` kabul eder: `('guardian', 'national_id' | 'phone' | 'email')` [kapı `org.admin`, değişmez],
  `('child', 'guardian_phone' | 'guardian_email' | 'contact_phone')` [kapı `org.staff` veya `children.finance`, değişmez]. TS:
  `PiiEntityType = 'child' | 'staff_member' | 'guardian'`, `PiiField = 'guardian_phone' | 'guardian_email' | 'phone' | 'email' | 'contact_phone'`.
  Çağrılar: veli telefonu `logPiiView(orgId, 'guardian', guardianId, 'phone')`, veli e-postası `… 'email'`, diğer kişi telefonu
  `logPiiView(orgId, 'child', row.childId, 'contact_phone')`.
- **`egitim_yili(date)`:** ay ≥ 8 → `YYYY-(YYYY+1)`, değilse `(YYYY-1)-YYYY` (= `defaultAcademicYear`, = `cari_egitim_yili` türetim dalı).
- **`UseDevir.sonDevir`:** `{ toYear: string; gunOnce: number } | null` — `rollovers.veri` içinde `status === 'applied'` ve `appliedAt` en yeni
  kayıt; `gunOnce = Math.floor((Date.now() - Date.parse(appliedAt)) / 86_400_000)`; uygulanmış kayıt yoksa `null`.
- **Metin anahtarı:** `ACADEMIC_YEAR_METIN.devret.sonDevirYakin(gun: number, yil: string): string` (uyarı; "vazgeçebilirsiniz" tonu, engel değil).
- **Storage yardımcısı:** `public.yol_cocuk_org_uyumlu(p_name text) returns boolean` — `security definer`, `stable`, `set search_path = public`;
  `storage.foldername(p_name)` `[1]`/`[2]` ikisi de UUID biçimindeyse (`~* '^[0-9a-f]{8}-…$'`) ve `exists (select 1 from public.children c where
  c.id = [2]::uuid and c.organization_id = [1]::uuid)` ise true, aksi hâlde false (istisna ATMAZ). Üçlü revoke + `grant execute … to authenticated`.

---

## Dalga A — Tek koşu (`G80-A`) — Sonnet-A ‖ Sonnet-B

Opus dengeleyebilir: T2'nin istemci kısmı (2 kaynak + 2 test) Sonnet-A'ya verilebilir; dosya ayrıklığı korunur.

### Sonnet-A — SQL: storage korelasyonu · `egitim_yili` Ağustos · PII kataloğu (yalnız bu dosyalar)

**Dosyalar (yalnız bunlar):**
- Create: `supabase/migrations/20260923140000_g80_storage_yol_korelasyonu.sql`
- Create: `supabase/migrations/20260923150000_g80_egitim_yili_agustos.sql`
- Create: `supabase/migrations/20260923160000_g80_pii_katalog_veli_kisi.sql`
- Modify: `supabase/tests/database/09_children.sql` (`plan(42)` → `plan(44)`)
- Modify: `supabase/tests/database/11_daily_reports.sql` (`plan(49)` → `plan(51)`)
- Modify: `supabase/tests/database/62_uyari_sema.sql` (assert 64/65 beklentisi değişir; +2 → `plan` +2)
- Modify: `supabase/tests/database/115_g67_yil_devri.sql` (+2 parite)
- Modify: `supabase/tests/database/69_g26_maskeleme_log.sql` (`plan(18)` → `plan(21)`)
- Modify: `supabase/tests/database/108_g46_kayit_belgeleri.sql` (`plan(36)` → `plan(37)`)

**Adımlar:**

1. `20260923140000_g80_storage_yol_korelasyonu.sql`: rollback yorumu (yardımcı `drop function`, 5 politikanın ESKİ gövdeleri:
   `child_photos_select` `20260808120000:120-129`; `report_photos_insert/update/delete` `20260808150000:2650-2680`; `report_photos_select`
   `20260818100000:57-66`). Yardımcı `yol_cocuk_org_uyumlu` (Arayüzler). Politikalar: her öğretmen/veli dalına `and
   public.yol_cocuk_org_uyumlu(name)` eklenir; owner/admin dalı (`role_can(current_role([1]), …)`) AYNEN. `child_photos_insert/update/delete`
   (owner/admin-only) DOKUNULMAZ. Politika adları aynı kalır (drop + create).
2. pgTAP 09 (sonuna, `finish()` öncesi, mevcut fikstürle): `reset role` + superuser insert `('child-photos', '99999999-9999-9999-9999-999999999998/'
   || child1_res || '/foto-yabanci.png')` (yabancı okul segmenti, var olması gerekmez); teacher `ccccccc9…` SELECT count → **0** (+1);
   owner `aaaaaaa9…` aynı yol SELECT count → **0** (+1; `current_role(yabancı)` null → `role_can('' …)` false — korelasyonun owner dalını
   bozmadığı kanıtı). Yeni assert'ler migration'sız koşuda #1 KIRMIZI (1 döner).
3. pgTAP 11: teacher T1 (`cccccc11…`) `insert into storage.objects ('report-photos', '11101010-1010-1010-1010-101010101099/' || C1 ||
   '/x.png')` → `throws_ok` 42501 (+1); superuser aynı yola satır ekleyip T1 SELECT count → 0 (+1). Migration'sız koşuda ikisi KIRMIZI.
4. `20260923150000_g80_egitim_yili_agustos.sql`: rollback yorumu (`>= 9` gövde); `create or replace function public.egitim_yili(p_tarih date)`
   `immutable`, `>= 8`; üçlü revoke + `grant execute … to authenticated, service_role` (`20260816100000:87-90` ile aynı).
5. pgTAP 62: #64 `'2027-08-31'` → `'2027-2028'`, #65 `'2026-08-31'` → `'2026-2027'` (açıklama metinleri "Agustos siniri"); +2: `'2026-08-01'`
   → `'2026-2027'`, `'2026-07-31'` → `'2025-2026'`. pgTAP 115: +2 parite — `is(public.egitim_yili(date '2026-08-01'),
   public.cari_egitim_yili('11500000-0000-0000-0000-000000000003', date '2026-08-01'))` ve `'2026-07-31'` (fikstür 003 türetim dalı; satır
   406/770 emsal). Migration'sız koşuda 62 #64/#65/+2 ve 115 +2 KIRMIZI.
6. `20260923160000_g80_pii_katalog_veli_kisi.sql`: rollback yorumu (`20260912110000:91-…` gövde); `create or replace function public.log_pii_view`
   — gövde `20260912110000` ile BİREBİR, yalnız katalog `if not (…)` bloğunda `guardian` → `p_field in ('national_id','phone','email')`,
   `child` → `('guardian_phone','guardian_email','contact_phone')`; kapılar ve varlık kontrolleri değişmez; üçlü revoke + mevcut `grant`
   satırları aynen.
7. pgTAP 69: +3 — owner `('guardian', G1, 'phone')` `lives_ok`; owner `('child', C1, 'contact_phone')` `lives_ok`; `org.admin` olmayan rol
   (dosyadaki teacher/parent fikstürü) `('guardian', G1, 'phone')` `throws_ok 'yetkisiz'`. Mevcut #? (`'guardian' + 'guardian_phone'` →
   `gecersiz_girdi`, satır 136) AYNEN kalır. pgTAP 108: +1 — admin `('guardian', 10810401…, 'email')` `lives_ok`. Migration'sız koşuda
   `lives_ok`'lar KIRMIZI.
8. `psql -f` sözdizimi denemesi (üç migration, `begin…rollback`); raporda komut + çıktı özeti. `apps/web` ve `supabase/functions` diff'te YOK.

**Kabul (Sonnet-A):** (1) üç migration rollback yorumu + üçlü revoke/grant; `grep -c "not in (select"` her birinde 0; damgalar K14; (2) yardımcı
`yol_cocuk_org_uyumlu` DEFINER + `set search_path = public` + istisna atmayan UUID guard; 5 politika drop/create, `child_photos_insert/update/
delete` diff'te YOK; (3) 09 `plan(44)`, 11 `plan(51)`, 62 `plan` +2 ve #64/#65 yeni beklenti, 115 +2, 69 `plan(21)`, 108 `plan(37)`; mevcut
diğer assert'ler diff'te DEĞİŞMEDİ; (4) `psql -f` çıktısı raporda; (5) `git diff --name-only` yalnız 9 dosya.

### Sonnet-B — İstemci: Ağustos kopyaları · 30 gün uyarısı · `/guardians` maskesi (yalnız bu dosyalar)

**Dosyalar (yalnız bunlar):**
- Modify: `apps/web/src/features/distribution/use-dagitim.ts`
- Modify: `apps/web/src/features/parent-portal/components/aidat-karti.tsx`
- Modify: `apps/web/src/features/academic-year/use-devir.ts`
- Modify: `apps/web/src/features/academic-year/components/devir-sihirbazi.tsx`
- Modify: `apps/web/src/features/academic-year/messages.ts`
- Modify: `apps/web/src/features/privacy/reveal-api.ts`
- Modify: `apps/web/src/features/guardians/components/veli-listesi.tsx`
- Modify: `apps/web/src/features/guardians/components/veli-detay-sheet.tsx`
- Modify: `apps/web/src/features/guardians/components/kisi-listesi.tsx`
- Modify: `apps/web/src/routes/guardians.tsx` (yalnız `orgId` prop geçişi gerekiyorsa)
- Modify (test): `apps/web/tests/features/distribution/use-dagitim.test.tsx`, `apps/web/tests/routes/parent-portal.test.tsx`,
  `apps/web/tests/features/academic-year/use-devir.test.tsx`, `apps/web/tests/routes/settings-egitim-yili.test.tsx`,
  `apps/web/tests/features/guardians/veli-listesi.test.tsx`, `apps/web/tests/features/guardians/veli-detay-sheet.test.tsx`,
  `apps/web/tests/features/guardians/kisi-listesi.test.tsx`, `apps/web/tests/routes/guardians.test.tsx` (yalnız prop değişirse)

**Adımlar:**

1. **T2 istemci.** `use-dagitim.ts`: `varsayilanAkademikYil()` gövdesi → `defaultAcademicYear(new Date())` (`@shared/onboarding`); yerel
   `ay >= 9` hesabı SİLİNİR (yorum başlığı "Ağustos kuralı tek kaynak" olarak güncellenir). `aidat-karti.tsx`: `akademikYilBaslangicYili(bugun)` →
   `Number(defaultAcademicYear(bugun).slice(0, 4))`; `eylulYili` değişkeni `baslangicYili`. Testler: `use-dagitim.test.tsx` +1 (`vi.setSystemTime
   (2026-08-15)`, `useCariYil` mock'u `kaynak: 'turetilmis'` iken ilk `secim.academicYear` `'2026-2027'` — Ağustos; eski kuralda `'2025-2026'`);
   `parent-portal.test.tsx` +1 (sistem saati 2026-08-15 → aidat kartı ay etiketleri 2026 başlangıç yılı; dosyadaki `setSystemTime` temizleme
   notu :740 uygulanır). Kırmızı önce: her iki test eski kodla KIRMIZI.
2. **T3.** `use-devir.ts`: `UseDevir.sonDevir` (Arayüzler), `useMemo` ile `rollovers.veri`'den. `messages.ts`: `devret.sonDevirYakin(gun, yil)`.
   `devir-sihirbazi.tsx`: adım patikasının ALTINDA, adım içeriğinin ÜSTÜNDE `devir.sonDevir && devir.sonDevir.gunOnce < 30` ise
   `<UyariKutusu tone="warning">{ACADEMIC_YEAR_METIN.devret.sonDevirYakin(gunOnce, toYear)}</UyariKutusu>` (her adımda görünür; düğmeler
   kilitlenmez). Testler: `use-devir.test.tsx` +2 (applied 10 gün önce → `sonDevir.gunOnce === 10`, `toYear` doğru; uygulanmış kayıt yok →
   `null`); `settings-egitim-yili.test.tsx` +2 (`appliedAt` = şimdi − 5 gün → sihirbaz açılınca uyarı metni VAR; şimdi − 40 gün → YOK).
3. **T4.** `reveal-api.ts` tipleri (Arayüzler). `veli-listesi.tsx` telefon + e-posta hücreleri, `veli-detay-sheet.tsx` telefon (+ e-posta
   satırı varsa o da) ve `kisi-listesi.tsx` telefon hücresi → `MaskeliDeger` (`maskeleTelefon`/`maskeleEposta` `@shared/mask`; `MASKELEME_METIN`
   `features/privacy/reveal-messages`; aria etiketleri `GUARDIANS_METIN.duzenle.alanlar.telefon.etiket` / e-posta etiketi + ad); `onGoster` →
   `logPiiView(...)` (Arayüzler); `onHata` → `toast.error(MASKELEME_METIN.hata)`. `routes/children/index.tsx:461-470` deseni AYNEN.
   `orgId` prop'u `VeliListesi`/`VeliDetaySheet`'te yoksa eklenir ve `routes/guardians.tsx` geçirir (`KisiListesi` zaten `orgId` alır :56).
   `formatPhoneTR` bu üç dosyada artık yalnız `tam` değerin biçimi için kullanılır ya da kaldırılır (kullanılmayan import kalmaz).
   Testler: üç bileşen testinde +2'şer — (a) ilk render'da tam telefon DOM'da YOK, maskeli metin VAR; "Göster" → `supabase.rpc('log_pii_view',
   {p_entity_type:'guardian'|'child', p_field:'phone'|'contact_phone', …})` çağrıldı ve tam değer göründü; (b) rpc hata → değer maskeli KALDI +
   toast (`children-list.test.tsx` kalıbı). Kırmızı önce: eski kodda (a) KIRMIZI.
4. `npx tsc --noEmit` 0; `npx eslint` değişen dosyalar 0; hedefli `vitest run` sekiz test dosyası yeşil; `grep -rn ">= 9" apps/web/src --include=
   *.ts --include=*.tsx` yorum dışı 0 (kanıt raporda).

**Kabul (Sonnet-B):** (1) `apps/web/src` içinde yorum dışı `>= 9` akademik yıl hesabı 0; iki dosya `defaultAcademicYear` import eder;
(2) `UseDevir.sonDevir` tipi Arayüzler ile birebir; sihirbazda `UyariKutusu tone="warning"` yalnız `gunOnce < 30` iken; hiçbir düğme
`sonDevir`e bağlı `disabled` DEĞİL; (3) `/guardians` üç bileşeninde `formatPhoneTR(...)` DÜZ render 0, `MaskeliDeger` 4 kullanım (liste telefon +
e-posta, sheet telefon, kişi telefonu) — hepsinde `onGoster` VAR; (4) `PiiEntityType`/`PiiField` Arayüzler ile birebir; (5) sekiz test dosyası
yeşil + yeni assert sayıları (T2 +2, T3 +4, T4 +6) diff'te; tsc/eslint 0; (6) `git diff --name-only` yalnız kapsam dosyaları; `packages/shared`,
`supabase/` diff'te YOK.

### Opus kapısı (Dalga A)

- Sahiplik: `git diff --name-only` — A yalnız `supabase/` 9 dosya, B yalnız `apps/web/` kapsam dosyaları; ortak dosya YOK.
- Fable'ın yerel DB'sinde Opus koşar: `npx -y supabase@2.116.0 db reset` (dizindeki tüm migration'lar: 233 + 3 = 236 dosya) + `npx -y supabase@2.116.0 test db` → 128 dosya, beklenen
  6110 + 2 + 2 + 2 + 2 + 3 + 1 = **6122** PASS; `95_g40` yeşil; `apps/web` `npx vitest run tests/migration-not-in-guard.test.ts` yeşil.
- Mutasyonlar (psql ile, `db reset` ile geri): (a) `yol_cocuk_org_uyumlu` çağrısı `report_photos_insert`'ten çıkınca 11 +1 KIRMIZI; (b)
  `egitim_yili` `>= 8` → `>= 9` iken 62 #64/#65/+2 ve 115 +2 KIRMIZI; (c) katalogdan `'phone'` çıkınca 69 `lives_ok` KIRMIZI.
- İstemci: `npx tsc --noEmit` 0, `npx eslint apps/web/src apps/web/tests` 0 (Opus kendisi), sekiz test dosyası yeşil; mutasyon (d) sihirbazda
  `gunOnce < 30` koşulu kaldırılınca `settings-egitim-yili` negatif test KIRMIZI; (e) `veli-listesi.tsx` telefon `MaskeliDeger`'ından `onGoster`
  çıkınca testin rpc assert'i KIRMIZI.
- Kırmızı-önce kanıtı Sonnet raporlarında migration'sız/eski-kod ölçümüyle; yoksa Opus (a)-(e) ile ölçer.
- Karar: kabul / ret (bulgu → sahibi, en fazla 2 tur) / yükseltildi.

> **A KAPANDI 2026-09-22** — `wf_be43e049` (7 ajan ≈ 1,21 M, 43 dk, **kabul tur 1**). Opus dengeleme: T2 istemci kısmı Sonnet-A'ya. Tur 0 ret:
> [yüksek, B] `VeliListesi`/`VeliDetaySheet`'e zorunlu `orgId` eklenince `routes/dev/showcase/veliler-section.tsx` 3 × TS2741 (kapsam dışı dosya,
> Opus B'ye atadı — ders: prop imzası değişen bileşenin showcase çağrıları kapsama girer) · [düşük, A] `20260923160000` rollback yorumu kesikti ·
> [düşük, A] 108 `-- 28b` numaralandırma · [orta, A → Fable] aidat ızgarası Eylül'den başlıyor (ürün kararı, aşağıda D-1) · [düşük, A] 09 #44
> mutasyon kapsaması yok (bilgi). Opus kapısı: db reset + test db 128 / 6122 PASS, tsc 0, eslint 18 dosya 0, hedefli vitest 10 dosya / 296,
> mutasyon a-e + c′ KIRMIZI. Fable DB kapısı 6122 PASS.

## Dalga D-1 — Aidat kartı Eylül istisnası (1 koşu · `G80-D1`) — tek Sonnet

**Kaynak:** Opus tur 1 orta bulgusu + **kullanıcı kararı 2026-09-22: "Eylül–Ağustos kalsın, yıl sınırı da Eylül"** — veli portalı aidat takvimi
(`aidat-karti.tsx`) K6 tek kuralından BİLİNÇLİ istisnadır: ızgara Eylül..Ağustos, yıl sınırı 1 Eylül (ay ≥ 9). Diğer tüm ekranlar Ağustos.

**Dosyalar (yalnız bunlar):**
- Modify: `apps/web/src/features/parent-portal/components/aidat-karti.tsx`
- Modify: `apps/web/tests/routes/parent-portal.test.tsx`

**Adımlar:**

1. `aidat-karti.tsx`: `akademikYilBaslangicYili(bugun)` gövdesi HEAD'deki (`149dccc8`) biçime döner — `const ay = bugun.getMonth() + 1; return ay >= 9 ?
   bugun.getFullYear() : bugun.getFullYear() - 1;`; `defaultAcademicYear` import'u kaldırılır; `baslangicYili` adı kalabilir. Başlık yorumu yeniden
   yazılır: "BİLİNÇLİ İSTİSNA (G80 D-1, kullanıcı kararı 2026-09-22): aidat takvimi Eylül–Ağustos 12 ay ve yıl sınırı 1 Eylül — okulun cari yılı
   (Ağustos, `@shared/onboarding.defaultAcademicYear`) ile AYNI DEĞİLDİR; ızgara `AY_SIRASI` Eylül'den başladığı için sınır da Eylül'de kalır, aksi
   hâlde Ağustos ayı ızgarada görünmezdi."
2. `parent-portal.test.tsx`: G80 K6 ile eklenen/değiştirilen iki test ("31 Ağustos … YENİ akademik yılı", "1 Ağustos … YENİ akademik yılı") Eylül
   kuralına göre yeniden yazılır: 2026-08-31 → ızgara `Eyl 2025`..`Ağu 2026` ("Eyl 2026" YOK); 2026-09-01 → `Eyl 2026`..`Ağu 2027`; test adları
   "(G80 D-1 Eylül istisnası)" ile. Kırmızı önce: bu iki test Ağustos kuralıyla KIRMIZI.
3. `npx tsc --noEmit` 0; `npx eslint` iki dosya 0; `npx vitest run tests/routes/parent-portal.test.tsx` yeşil; `grep -n ">= 9"
   apps/web/src/features/parent-portal/components/aidat-karti.tsx` tam 1 (yorum dışı) — depoda kalan TEK Eylül kuralı bu dosyadır (kanıt raporda).

**Kabul (D-1):** (1) `aidat-karti.tsx` `defaultAcademicYear` import etmez; `ay >= 9` kuralı + istisna yorumu var; `AY_SIRASI` DEĞİŞMEZ; (2) iki test
Eylül beklentisiyle yeşil, dosyadaki diğer testler diff'te DEĞİŞMEDİ; (3) tsc/eslint 0; (4) `git diff --name-only` yalnız 2 dosya.

**Opus kapısı (D-1):** tsc + eslint + `parent-portal.test.tsx` yeşil; mutasyon: `>= 9` → `>= 8` iken iki test KIRMIZI; `use-dagitim.ts`
Ağustos kuralında KALDI (`grep defaultAcademicYear use-dagitim.ts` = 1).

> **D-1 KAPANDI 2026-09-22** — `wf_4b040a52` (3 ajan ≈ 0,25 M, 9,5 dk, kabul tur 0). Commit `a7353568`. Aidat kartı Eylül istisnası + 2 test; Opus mutasyon `>= 8` KIRMIZI. **G80 KAPANDI** — rapor `docs/audit/80-karar-kalemleri.md`.

## Kapanış (Fable)

`npm run build` + `npm run lint` + bundle bütçesi + TAM vitest + `db reset` + `test db` (6122) + deno check (EF değişmedi, yine de 0) → iki commit
(`feat(g80)` Sonnet-A SQL · `feat(g80)` Sonnet-B istemci) → rapor `docs/audit/80-karar-kalemleri.md` (K1-K14 karar tablosu) → teknik-mimari:
§7.2 G24 D1 satırı "1 Eylül" → "1 Ağustos (G80)", §4 storage politika notu, §7.2k/§7.2x PII kataloğu, §7.2w 30 gün uyarısı, §19 satırı →
CLAUDE.md damga `20260923160000` → envanter Rev. 2: A6 satırı K1-K13 sonuçlarıyla, B2.13 KAPANDI, C'ye K9/K13 → hafıza. Push YOK (toplu push
politikası; kullanıcı kararı).

**Tahmin:** 1 koşu · 4 ajan (Opus bölme + Sonnet-A ‖ Sonnet-B + Opus denetim) ≈ 0,9–1,2 M token · ≈ 40 dk.
