# G69 — Okul Veri Paketi + Personel Veri Paketi — Uygulama Planı

> **For agentic workers:** `fable-opus-sonnet` iş akışıyla dalga dalga koşulur (Opus böler → Sonnet-A ‖ Sonnet-B → Opus denetler). Fable kod yazmaz.

**Hedef:** kurucu için seçmeli, çok sayfalı okul veri paketi (`.xlsx`; MFA kurmuş kurucudan aal2, oran sınırı, denetim) ve personel veri paketi (`.xlsx` + `.json`;
kendi profilinden ya da yönetici kartından); üç DEFINER RPC.
**Spec:** `docs/superpowers/specs/2026-09-18-g69-veri-disa-aktarma-design.md` (K1-K5, §2 SQL, §3 istemci, §4 test, §5 kapsam dışı).

## Küresel kısıtlar

- Migration `20260918110000_g69_veri_disa_aktarma.sql` (dizin maksimumu `20260918100000`); üçlü `revoke` + `grant … to authenticated`; `service_role`
  YOK; `NOT IN (select …)` yasak; yeni tablo YOK; denetim eylemleri MEVCUT (`data.exported`, `pii.viewed`) — katalog/etiket üçlüsü değişmez.
- **aal2 kapısı FAIL-OPEN (K2 Rev. 1, kullanıcı: "MFA zorunlu olmasın"):** `coalesce(auth.jwt() ->> 'aal','aal1') <> 'aal2' and
  public.mfa_dogrulanmis_faktor_var()` → `mfa_gerekli`; faktörsüz kurucu geçer (G32 kalıbı). İstemci: `listFactors().data.totp` doğrulanmış
  faktör var VE `getAuthenticatorAssuranceLevel().currentLevel !== 'aal2'` → düğme kapalı + doğrulama yönlendirmesi; yoksa açık + bilgi satırı.
- Fail-closed sıra: `log_*_export` RPC → hata ise okuma/indirme YOK → okumalar → dosya.
- UI metni yalnız `features/data-export/messages.ts`; `dark:`/hex/ham `<button>`/`<input>` yok; Badge 5 tone; `localStorage` yok; yeni npm bağımlılığı
  yok (exceljs mevcut, dinamik import); `@shared` DEĞER importu messages.ts'te yalnız `*-sabitler` (e2e-import-zinciri bekçisi).
- Sonnet'ler `npm run build` koşmaz; commit atmaz. Opus hedefli kapısına depo bekçileri + ayar sayfası testleri girer.

---

## Dalga A — SQL (1 koşu · `G69-A`)

**Sonnet-A — `supabase/migrations/20260918110000_g69_veri_disa_aktarma.sql` (YENİ):** spec §2 üç RPC: `log_organization_export(p jsonb)` (kapı
sırası: `current_role(org) = 'owner'` → aal2-fail-open (`mfa_dogrulanmis_faktor_var()`) → paket adları kapalı küme `ogrenciler, veliler, siniflar, personel, yoklama, mali, servis, kayit_kura,
iletisim, kvkk` → `rate_limit_hit('export:'||org, date_trunc('hour', now())) > 20` → `hiz_siniri` → `audit_log('data.exported','organization', org,
{paketler, hassas})`), `export_organization_pii(p)` (aynı kapılar + `export-pii:{org}`; `{children[], guardians[], drivers[]}` `{id, national_id}`,
silinmemiş; tek `pii.viewed` diff `{kapsam:'toplu', children, guardians, drivers}`), `log_staff_export(p)` (`bulunamadi`; yol `kendi` = `user_id =
auth.uid()`, yol `yonetici` = `current_role in ('owner','admin')`; `export-staff:{org}`; `data.exported`/`staff`/`{yol}`). Rollback yorumu; üçlü revoke
+ grant ×3; `set search_path = public`.
**Sonnet-B — `supabase/tests/database/117_g69_veri_disa_aktarma.sql` (YENİ, ≥ 24):** `105_g57_veli_silme.sql:79` `set_config('request.jwt.claims',
'{…"aal":"aal2"}', true)` kalıbı; yönetici `yetkisiz`; MFA'lı kurucu aal1 `mfa_gerekli` (`auth.mfa_factors` verified fikstürü, `106_g57_riza_aal2.sql:78`), aal2 geçer; MFA'sız kurucu aal1 geçer; geçersiz paket `gecersiz_girdi`; 21. çağrı `hiz_siniri` (döngü ya da
`rate_limits` ön-doldurma); denetim satırı + diff anahtarları; başka org `yetkisiz`; PII üç dizi + tek `pii.viewed` + başka org sızmaz; personel A/B/
yetkisiz + diff `yol`; `bulunamadi`.
**Kabul:** `db reset` + `test db` TÜM dosyalar PASS (117 ≥ 24; 95 grant paritesi); `git diff --name-only` yalnız 2 dosya.

> **A KAPANDI 2026-09-18 — koşu `wf_0fc86535-455` (4 ajan, ≈ 0,67 M token, 27,1 dk, kabul tur 0). Commit `5a628e59`.** Fable kapısı: `db reset` +
> pgTAP **122 / 5859** (117 `plan(50)`). Opus ORTA ×3: paket kataloğu `null` elemanda kapı açılıyor (Aşama 7 NULL tuzağının ters yönü); `hassas`
> boolean cast'i 22P02 sızdırıyor; **ürün boşluğu:** `children` tablosunda `national_id` YOK (TCKN yalnız `guardians`/`drivers`, ön kayıtta
> `child_national_id`) → spec Rev. 2 (`e3e8c5c7`) + §2b paket kataloğu tablosu (`390c90a7`). DÜŞÜK: `bulunamadi` kapısı yetkiden önce (uuid
> tahmin edilemez, bilinçli), test boşlukları. **A-1 KAPANDI — koşu `wf_3875a56d-c53` (4 ajan, ≈ 0,52 M, 21,5 dk, kabul tur 0). Commit (bu).** pgTAP
> **122 / 5872** (117 `plan(63)`): girdi sertliği + PII `{guardians, drivers}`. Opus DÜŞÜK ×3 (bayat dosya başı notu, kapı 0 yorumu, iki `lives_ok`
> boşluğu) → rapor 70 §5.

## Dalga B — İstemci veri katmanı + katalog + üretici (1 koşu · `G69-B`)

**Arayüz (Opus önceden yazar, `features/data-export/tipler.ts` — Sonnet-A yazar, B `import type`):** `PaketKimligi` (10 kapalı), `HassasSecim {tckn,
saglik}`, `OkulPaketiSecimi {paketler: PaketKimligi[], hassas}`, `PaketVerisi` (paket → sayfa → satır dizileri, tipli), `PiiVerisi`, `PersonelVerisi`
(kimlik, vardiya, izinler, sınıf atamaları), `IlerlemeOlayi {paket, yuzde}`, `KapakBilgisi {okulAdi, indiren, tarih, secim, satirSayilari}`.
**Sonnet-A — `features/data-export/{tipler,api,messages}.ts` + `lib/excel.ts` (`sayfaEkle` çıkarımı, davranış nötr) + testler `tests/features/data-export-api.test.ts`
(≥ 12: 3 RPC param şekli, `range` dilimleme 1000, sağlık `get_org_health_roster` + `medication_logs`, `AbortSignal` iptali), `tests/lib/excel-sayfa.test.ts`
(≥ 3: çok sayfa, başlık satırları, mevcut `xlsxIndir` çıktısı değişmedi).** `mapDataExportError`: ortak katman önce; `yetkisiz · mfa_gerekli ·
gecersiz_girdi · hiz_siniri · bulunamadi`.
**Sonnet-B — `features/data-export/{paketler,uret}.ts` + testler `tests/features/data-export-paketler.test.ts` (≥ 8: 10 paket, her sayfa kolon tanımı,
enum kapsama bekçisi — `CHILD_STATUSES`, `staff_members.role`, `child_contacts.status`, `invoices.status` vb. her değer Türkçe etiketli; mevcut
`*_METIN` haritaları yeniden kullanılır), `tests/features/data-export-uret.test.ts` (≥ 8: Kapak sayfası içeriği, seçilen paket sayfaları, hassas kapalı →
`national_id` sütunu YOK, açık → var, sağlık sayfası yalnız `saglik` ile, personel `.xlsx` + `.json` şeması, satır sayıları).**
**Kabul:** testler yeşil; `tsc`/lint; UI literal'i yalnız messages; Opus `build` + `check:bundle` (exceljs dinamik import — ilk yükleme bütçesi değişmez);
`git diff --name-only` yalnız listelenenler.

> **B KAPANDI 2026-09-18 — koşu `wf_fbb77216-99c` (10 ajan, ≈ 2,23 M token, 97,5 dk, kabul **tur 2**). Commit `92010de9`.** Fable kapısı: hedefli vitest
> **340 / 340** (15 dosya) · `tsc` · lint · build · bundle 247,85 KB. Opus tur 0 RET — KRİTİK ×4: `service_routes` select'te var olmayan sütun/FK,
> `child_documents.is_submitted` (G45'te kaldırılmış), `payments.received_by/note` kolon-grant'ı geri alınmış, dört gömmede PGRST201 FK belirsizliği
> (`!kisit_adi` zorunlu); YÜKSEK: `SUTUNLAR` sözlüğünde donmuş gömme anahtarları yok; ORTA: `okuTablo` ikincil sıralama anahtarı yok, testler
> select dizelerini şemaya karşı ölçmüyor → **gerçek şema bekçisi** (migrations ayrıştırma) eklendi. Tur 1 RET — KRİTİK: ikincil `order('id')`
> yaması `id` sütunu olmayan tabloda (`retention_policies`) regresyon → tur 2 düzeltildi (+ regresyon testi). Tur 2 KABUL; DÜŞÜK ×4 → C kartı:
> `uret.ts`'te ham 'Sayfa'/'—' dizeleri; `paketler.ts` UI bileşen modülünden (`fee-status-badge`) değer ithal ediyor; gün/vardiya etiket kopyası;
> api testinde elle senkron select kopyası. **Ders:** select dizeleri gerçek şemaya karşı bekçiyle ölçülmeli; gömme belirsizliğinde `!kisit_adi`.

## Dalga C — Hook'lar + bileşenler + rotalar (1 koşu · `G69-C`)

**Sonnet-A — `use-okul-paketi.ts` + `components/okul-veri-paketi-bolumu.tsx` + `routes/settings/kayit/kvkk.tsx` (yalnız `can('org.audit')` ile bölüm
ekleme) + testler `tests/features/data-export/use-okul-paketi.test.tsx` (≥ 8: faktör var + aal1 indirmez, faktör yok + aal1 indirir, `log` hatası → okuma yok, ilerleme sırası, iptal, hassas onayı
olmadan indirmez, başarı toast, `hiz_siniri` toast), `okul-veri-paketi-bolumu.test.tsx` (≥ 6), `tests/routes/settings-privacy.test.tsx` (+2: kurucu görür,
yönetici görmez).** Bölüm: paket `Checkbox` ızgarası + hassas `UyariKutusu` (işaretlenince kırmızı + onay metni), faktör var + aal1 → düğme kapalı + MFA yönlendirme
(`/settings/hesabim#ayar-guvenlik`), faktör yok → düğme açık + bilgi satırı; `IlerlemeCubugu`, `beforeunload`.
**Sonnet-B — `use-personel-paketi.ts` + `components/{personel-verilerim-karti,personel-veri-paketi-eylemi}.tsx` + `routes/settings/hesabim/profil.tsx`
(kart; yalnız `staff_members.user_id = auth.uid()` satırı varsa) + `features/staff-members/components/personel-listesi.tsx` (satır eylemi "Veri paketini
indir", `staff.manage`, `ConfirmDialog`) + showcase `routes/dev/showcase/veri-paketi-section.tsx` + `showcase.tsx` + testler (`use-personel-paketi` ≥ 5,
kart ≥ 4, eylem ≥ 3, `settings-profile` +1, `personel-listesi` +1).**
**Kabul:** rota/bileşen testleri; bekçiler (design-guard, turkce-yerel, h1-parite, appshell-lazy, token-showcase, ui/showcase, ortak-hata-eşlemesi,
e2e-import-zinciri, settings-shell) yeşil; Opus `build` + `check:bundle`.

> **C KAPANDI 2026-09-18 — koşu `wf_67725387-0dc` (4 ajan, ≈ 0,95 M token, 31,2 dk, kabul tur 0). Commit `dca80605`.** Fable kapısı: TAM vitest
> **364 / 6629** · `tsc` · lint · build (kvkk chunk 40,9 kB / gzip 9,7) · bundle 248,05 / 260 KB. Opus ORTA: showcase'te `OkulVeriPaketiBolumu` yok
> (paralel dalgada B, A'nın bileşenini import edemedi) → D-1; DÜŞÜK ×6 (hassasOnay sıfırlama + beforeunload testsiz; `abortHatasiMi` üçüncü dal
> geniş; `aktif=false` → kalıcı 'yukleniyor'; `okuSaglikRoster` signal almıyor; arşivli personel kartı görür (bilinçli); `FEE_DURUM_ETIKETLERI`
> kopyası — bekçili) → D-1/rapor 70 §5.

## Dalga D — e2e (1 Sonnet · `G69-D`) + Fable görsel tur

`apps/web/e2e/veri-disa-aktarma.spec.ts` + `kurulum.ts` (YALNIZ EKLEME: `personelHesabiKur(okul)` — öğretmen daveti kabul + `staff_members.user_id`
bağı; `denetimSatirlariniGetir(okul, action)` DB kanıtı). Senaryo spec §4 (MFA kurulumu YOK; aal2/oran sınırı dalları pgTAP'te). Fable: 1280/375 ×
açık/koyu (bölüm, hassas onayı, ilerleme, personel kartı, personel eylemi) → D-1 (kullanıcı kararı).

> **D KAPANDI 2026-09-18 — koşu `wf_deed0341-301` (3 ajan, ≈ 0,54 M token, 18,6 dk, kabul tur 0). Commit `5f025e13`.** Fable kapısı: `vite build` + e2e
> `veri-disa-aktarma` (4,6 s) + `veliler` (4,4 s) YEŞİL · `tsc` · lint. Opus DÜŞÜK ×2 (ilerleme çubuğu e2e'de assert edilmiyor; veli adı konuma bağlı).
> Not: Opus personel paketi beklentisini 4 sayfaya (Kapak YOK) uyarladı — spec §2b Kapak ister → D-1.
> **Görsel tur (Fable, 9 görüntü `.playwright-mcp/g69/`):** kurucu bölümü, hassas onay kilidi, gerçek indirme (33 sayfa, ilerleme 0,95 s, toast
> MutationObserver ile kanıtlı), personel paketi (onay → 4 sayfa), profil kartı yok (doğru), koyu tema, 375 taşma yok. Bulgular: ORTA F-1 personel
> paketinde Kapak sayfası yok (spec §2b) · F-2 Kapak 'Tarih' ham ISO (`2026-09-18T18:20:51.684Z`) · F-3 soft-silinmiş satırlar (`deleted_at` dolu
> veli/çocuk) pakete giriyor (KVKK: silinmiş veri geri çıkmamalı); DÜŞÜK F-4 dosya adı ham okul/personel adı (boşluk, Türkçe karakter) · F-5 TCKN
> sütun başlığı hassas kutu etiketi ('TCKN (veli, şoför)') · F-6 bölüm katlanır değil (komşu bölümler `KatlanirBolum`) · F-7 showcase'te
> `OkulVeriPaketiBolumu` yok (C Opus ORTA) · C düşükleri (hassasOnay/beforeunload testsiz, `abortHatasiMi` geniş dal, `aktif=false` kalıcı yükleniyor).

## Dalga E — Fable

Tam kapı (vitest, pgTAP, build, e2e üçlü+1) → commit → push → CI + otomatik e2e → rapor 70 → teknik-mimari §7.2y (YENİ), §7.2l (v1.1 sözü kapandı),
§11.1 satırı, §15.1, §16, §19; CLAUDE.md damga `20260918110000`; yol haritası 8.6 KAPANDI; hafıza `g69-veri-disa-aktarma`.

> **E KAPANDI 2026-09-18.** Tam kapı: vitest 364 dosya / 6677 test · pgTAP 122 / 5872 PASS · build/bundle 248,07 / 260 KB · e2e `veri-disa-aktarma` (4,5 s) · `veliler` · `ogrenci-ice-aktar` · `sube-dagitimi` · `yil-devri` — 5 / 5 yeşil (23,1 s). Rapor `docs/audit/70-veri-disa-aktarma.md`;
> teknik-mimari §7.2y + §7.2l + §11.1 #36 + §15.1 + §16 + §19; CLAUDE.md damga; yol haritası 8.6 KAPANDI; hafıza. Bulut kanıtı push sonrası ayrı commit.

---

## Dalga F — Rapor 70 §5 kapanışı (2 koşu · `G69-F1`, `G69-F2`) + Fable belge kapanışı

**Kullanıcı kararları (2026-09-19):** §5 #1 ön kayıt TCKN'si pakete GİRER (kod tamamlanır) · #3 `log_staff_export`'a üyelik ön kapısı ·
#8 veli JSON paketine Excel eşi EKLENİR; #4 (arşivli personel "Verilerim" kartı — KVKK m.11 erişim hakkı) ve sunucu tarafı üretim (K4) karar
kaydıyla kapanır; #2 / #5 / #6 / #7 düzeltme. Spec **Rev. 3**. Silme izni (kullanıcı): `FEE_DURUM_ETIKETLERI`, `PERSONEL_GUN_ETIKETLERI`,
`PERSONEL_VARDIYA_ETIKETLERI` (`data-export/messages.ts`) ve `data-export-api.test.ts`teki elle senkron select kopyası SİLİNİR.

### Dalga F küresel kısıtları (dosya başındakilere EK)

- Yeni migration **`supabase/migrations/20260919100000_g69_f_kapanis.sql`** (dizin maksimumu `20260918110000`; damga ondan BÜYÜK). İki
  `create or replace function` (`export_organization_pii`, `log_staff_export`); her ikisi için üçlü `revoke all … from public, anon,
  authenticated` + `grant execute … to authenticated` AYNEN TEKRAR (create or replace ACL'i korur ama §4.6 kuralı gereği yazılır); dosya başı
  rollback yorumu: "önceki gövdeler `20260918110000_g69_veri_disa_aktarma.sql` §2/§3'ten geri yüklenir".
- e2e ithal zinciri: `features/data-export/messages.ts` ve `features/parent-portal/messages.ts` e2e spec'lerinin ithal zincirindedir — bu iki
  dosyaya `@shared` DEĞER importu yalnız `*-sabitler`; React/exceljs importu YOK (`tests/e2e-import-zinciri-bekcisi.test.ts` kapıdır).
- `paketler.ts`/`api.ts` (data-export) e2e zincirinde DEĞİLDİR; `@shared/fees` ve `features/staff-members/messages.ts` importu serbesttir.
- UI metni yalnız ilgili `messages.ts`; Sonnet'ler `npm run build` koşmaz; commit atmaz; raporda her iddia komut + çıktı özetiyle.

### F-1 — SQL + istemci veri katmanı (`G69-F1`)

**Arayüz (A → B, ÖNCEDEN sabit):** `export_organization_pii` dönüşü `{guardians: [{id, national_id}], drivers: [{id, national_id}],
prereg: [{id, child_national_id}]}`; `pii.viewed` diff `{kapsam: 'toplu', guardians: n, drivers: n, prereg: n}`. `log_staff_export` kapı
sırası: `gecersiz_girdi` → **`current_role(org) is null` → `yetkisiz`** → `bulunamadi` → yol `kendi`/`yonetici` → `yetkisiz` → `hiz_siniri`.

**Sonnet-A — SQL.** Dosyalar: `supabase/migrations/20260919100000_g69_f_kapanis.sql` (YENİ), `supabase/tests/database/117_g69_veri_disa_aktarma.sql`.

1. `export_organization_pii` (§5 #1): `v_prereg := coalesce((select jsonb_agg(jsonb_build_object('id', id, 'child_national_id',
   child_national_id) order by id) from prereg_submissions where organization_id = v_org and deleted_at is null), '[]'::jsonb)`; dönüşe
   `'prereg', v_prereg`; audit diff'e `'prereg', jsonb_array_length(v_prereg)`. Kapılar (1)(2)(3), kova adı, denetim eylemi DEĞİŞMEZ;
   `children` anahtarı YİNE YOK.
2. `log_staff_export` (§5 #3): `gecersiz_girdi` kapılarından SONRA, `staff_members` select'inden ÖNCE
   `if public.current_role(v_org) is null then raise exception 'yetkisiz'; end if;`. Gövdedeki "bulunamadi kapısı … DEĞİŞMEZ" yorumu yeni
   karara göre yeniden yazılır: org dışı çağıran için varlık oracle'ı KAPANDI; org üyesi (zaten personel listesini görebilen) `bulunamadi`
   almaya devam eder. Diğer kapılar/kova/diff AYNEN.
3. pgTAP 117 — fikstüre `prereg_submissions` 3 satır (84_g30_on_kayit.sql:92-100 kalıbı: `consent_kvkk true` + `consent_kvkk_version` +
   `consent_kvkk_at now()`, `status 'yeni'`, `tracking_code` org içinde benzersiz): org A **P1** TCKN `77700077700` canlı; org A **P2** TCKN
   `88800088800` + `update … set deleted_at = now()`; org B **P3** TCKN `12300012300`. Yeni assert'ler (numaralar Sonnet-A'nın; `plan(N)`
   gerçek sayı, en az 71): (a) `jsonb_array_length(v->'prereg') = 1`; (b) `v->'prereg'->0->>'child_national_id' = '77700077700'`;
   (c) `v::text` `%12300012300%` ve `%88800088800%` İÇERMEZ (org B sızmaz + silinmiş satır girmez); (d) `pii.viewed` diff `->>'prereg' = '1'`;
   test 48'in anahtar kümesi `{kapsam, guardians, drivers, prereg}` olur; test 43 (`children` YOK) KALIR. (e) U3 (org A üyesi DEĞİL) +
   OLMAYAN staff_id (`…0999`) → `yetkisiz` (`bulunamadi` DEĞİL — üyelik kapısı önce); test 58 (U1 owner + olmayan id → `bulunamadi`) KALIR.
   (f) test 25'in bağlamında (U3, aal1, org B) `hassas` anahtarı OLMADAN (`{"organization_id": "…0002", "paketler": ["ogrenciler"]}`)
   → `lives_ok` + org B'nin EN SON `data.exported` satırının `diff->'hassas' = {"tckn": false, "saglik": false}`; test 63'ün beklentisi 2.
   (g) U3 + org A + `"paketler": [null]` → `yetkisiz` (kapı 1, kapı 3'ten ÖNCE; test 33'ün üye-içi `gecersiz_girdi` kanıtıyla birlikte
   kapı sırasını kilitler). Sigorta#0 bölümüne `prereg_submissions` org A ham sayısı 2 (P2 dahil) assert'i.

Kabul (A): `npx -y supabase@2.116.0 db reset` sonrası `npx -y supabase@2.116.0 test db` → 117 ve 95 yeşil, toplam PASS sayısı raporda;
`grep -c "revoke all on function" migration` = 2 ve `grep -c "grant  *execute" migration` = 2; `grep -c "current_role(v_org) is null"
migration` = 1; `grep -n "'prereg'" migration` ≥ 2 (dönüş + diff).

**Sonnet-B — istemci.** Dosyalar: `apps/web/src/features/data-export/{api,tipler,uret,paketler,messages,use-okul-paketi}.ts`,
`apps/web/src/features/health/api.ts`, `packages/shared/src/fees.ts`, `apps/web/src/components/ui/fee-status-badge.tsx`,
`apps/web/src/features/fees/messages.ts`, `apps/web/src/routes/fees/index.tsx`, `apps/web/src/features/parent-portal/components/aidat-karti.tsx`,
`apps/web/src/features/registration-forms/components/veli-sozlesmesi.tsx`, `apps/web/src/features/lottery/messages.ts` (yalnız emsal yorumu);
testler `apps/web/tests/features/data-export-api.test.ts`, `data-export-uret.test.ts`, `data-export-paketler.test.ts`,
`apps/web/tests/features/data-export/use-okul-paketi.test.tsx`, `apps/web/tests/features/health-api.test.ts` (+ fee etiketi okuyan mevcut
testler yalnız import yolu değişirse).

1. §5 #1: `PiiVerisi.prereg: { id: string; child_national_id: string | null }[]`; `fetchOrganizationPii` üç anahtarı döndürür (fazlası
   taşınmaz — mevcut `children` sızıntı testi kalıbı `prereg` için de). `uret.ts` `tcknHedefi` üçüncü dal:
   `'kayit_kura.prereg_submissions' → pii.prereg`; satır kopyasına `national_id: child_national_id` yazılır, `tcknKolonu()` eklenir (başlık
   `sutunlar.national_id` = 'TCKN'). Select dizeleri DEĞİŞMEZ (`data-export-paketler.test.ts` `child_national_id` yasağı AYNEN kalır ve
   geçer). `tipler.ts`/`messages.ts`/`api.ts`teki "ön kayıt `child_national_id` bu RPC'nin kapsamı DIŞINDA" yorumları Rev. 3'e göre düzeltilir.
   Testler: api (`prereg` taşınır, fazladan anahtar süzülür), uret (`hassas.tckn` açık + pii → Ön Kayıtlar sayfasında TCKN sütunu ve id
   eşlemesi doğru; kapalı → sütun yok; `pii.prereg` boş → sütun eklenir, hücreler null).
2. §5 #2: `fetchHealthProfiles(orgId: string, locationId?: string, signal?: AbortSignal)` — `signal` verilirse rpc zincirine
   `.abortSignal(signal)`; `okuSaglikRoster(orgId, signal?)` geçirir; hook `okuSaglikRoster(organizationId, controller.signal)`.
   Testler: health-api (signal verilince `abortSignal` o signal ile çağrılır; verilmezse çağrılmaz; mock rpc zinciri `abortSignal`
   döndürür), data-export-api (signal `fetchHealthProfiles`e üçüncü argüman olarak ulaşır), use-okul-paketi (roster askıdayken iptal →
   AbortError sessiz, `okulPaketiUret`/indirme çağrılmaz, `indiriliyor=false`).
3. §5 #5: `FEE_STATUS_LABEL: Record<FeeStatus, string>` tek tanım `packages/shared/src/fees.ts` (`FEE_STATUSES`in hemen altı, yorum:
   "aidat DURUMDUR ilkesinin tek kaynağı"); `fee-status-badge.tsx` bunu `@shared/fees`ten okur, kendi tanımını SİLER, re-export YAPMAZ;
   `fees/messages.ts`, `routes/fees/index.tsx`, `aidat-karti.tsx`, `veli-sozlesmesi.tsx` import yolunu `@shared/fees`e çevirir
   (`lottery/messages.ts`teki emsal yorumu güncellenir). `FEE_DURUM_ETIKETLERI` silinir; `paketler.ts` `@shared/fees`ten okur.
   `PERSONEL_GUN_ETIKETLERI`/`PERSONEL_VARDIYA_ETIKETLERI` silinir; `api.ts` `vardiyaSatirlariOlustur` `GUN_ETIKETLERI` +
   `vardiyaEtiket()` (`features/staff-members/messages.ts`) kullanır — bilinmeyen slug için `?? slug` geri düşüşü korunur (`vardiyaEtiket`
   tip gereği `ShiftValue` ister; `SHIFT_VALUE_SLUGS.includes` ile daraltılır). `data-export-api.test.ts` "DÜZELTME TURU 2" bloğu:
   select dizesi `paketler.ts`ten (`PAKETLER` içinden `sayfa.id === 'kvkk.retention_policies'` ile) okunur, elle kopya + "paketler.ts
   İTHAL EDİLMEZ" gerekçesi silinir (o yasak Dalga B'nin görev-kartı sınırıydı, tasarım ilkesi değil).

Kabul (B): `npx tsc --noEmit` temiz; `npx vitest run tests/features/data-export tests/features/data-export-api.test.ts
tests/features/data-export-paketler.test.ts tests/features/data-export-uret.test.ts tests/features/health-api.test.ts tests/features/fees
tests/routes/fees tests/e2e-import-zinciri-bekcisi.test.ts tests/design-guard.test.ts` yeşil (mevcut olmayan yol atlanır, raporda söylenir);
`grep -rn "FEE_STATUS_LABEL\s*[:=]" apps/web/src packages/shared/src` → yalnız `packages/shared/src/fees.ts`; `grep -rn
"FEE_DURUM_ETIKETLERI\|PERSONEL_GUN_ETIKETLERI\|PERSONEL_VARDIYA_ETIKETLERI" apps/web` → 0; `grep -n "abortSignal"
apps/web/src/features/health/api.ts` ≥ 1; `grep -n "prereg" apps/web/src/features/data-export/uret.ts` ≥ 1; `grep -n "import.*paketler"
apps/web/tests/features/data-export-api.test.ts` ≥ 1.

**Opus denetim kapısı (F-1):** `tsc`, yukarıdaki vitest kümesi, `db reset` + `test db` (117 + 95), `git diff --name-only` sahiplik;
`staff_members.user_id` bağı olan her hesabın `organization_members` satırı taşıdığını (`accept-invite` EF + `save_staff_member` yolu) grep'le
DOĞRULAR — aksi hâlde üyelik ön kapısı `kendi` yolunu kırar (yüksek bulgu).

### F-2 — e2e + veli paketi Excel (`G69-F2`; F-1 commit'inden SONRA)

**Sonnet-A — e2e.** Dosyalar: `apps/web/e2e/veri-disa-aktarma.spec.ts`, `apps/web/e2e/helpers/kurulum.ts` (YALNIZ EKLEME).

1. `kurulum.ts`: `onKayitEkle(okul, g: {childFirstName, childLastName, birthDate, childNationalId, guardianName, guardianPhone}):
   Promise<string>` — service-role REST `POST /rest/v1/prereg_submissions` (`Prefer: return=representation`), gövde: `organization_id`,
   `period: okul.period`, ad/soyad/doğum, `child_national_id`, veli adı/telefonu, `consent_kvkk: true`, `consent_kvkk_version: 'e2e-1.0'`,
   `consent_kvkk_at: new Date().toISOString()`, `status: 'yeni'`, `tracking_code: 'ON-E2E-' + Date.now().toString(36).toUpperCase()`; id döner.
   Dosya başı yorumunda `denetimSatirlariniGetir` ile aynı service-role gerekçesi.
2. Fikstür adımına 1 ön kayıt: `E2E Can` / `Yılmaz`, doğum `2022-03-04`, TCKN `12345678901`, veli `Zeynep Yılmaz` / `0532 111 22 33`.
3. ExcelJS adımı: Ön Kayıtlar sayfası (`DATA_EXPORT_METIN.sayfaAdlari['kayit_kura.prereg_submissions']`) 5. satır başlıklarında
   `sutunlar.national_id` VAR; 6. satırda o sütunun değeri `12345678901` (sütun indeksi BAŞLIKTAN bulunur). Veliler sayfasında veli adı
   hücresi de başlık indeksiyle (`baslikDegerleri.indexOf(sutunlar.full_name)`), sabit `getCell(1)` KALKAR. Denetim adımı: `pii.viewed` diff
   `prereg` = 1; `data.exported/organization` satır sayısı `toHaveLength(1)`.
4. YENİ adım (denetim adımından SONRA, personel adımından ÖNCE): `page.route('**/rest/v1/children?*', …)` 3 s gecikme + `continue` →
   "Paketi indir" → `bolum.getByRole('progressbar')` görünür → `bolum.getByRole('button', { name: okulPaketi.iptal })` → progressbar
   `toHaveCount(0)`, indir düğmesi `toBeEnabled()`, `page.waitForEvent('download', { timeout: 2500 })` REDDEDİLİR (indirme yok), yeni başarı
   toast'ı ÇIKMAZ (tıklamadan önceki `getByText(okulPaketi.basari)` sayısı ile 1 s sonraki sayı eşit) → `page.unroute(...)` →
   `data.exported/organization` sayısı `toHaveLength(2)` (log-önce fail-closed sırasının uçtan uca kanıtı; audit satırı iptalde de yazılır).

Kabul (A): `npx playwright test e2e/veri-disa-aktarma.spec.ts` ART ARDA 3 koşu yeşil (raporda üç süre); tek koşu < 30 s; `grep -c
"getCell(1)" spec` → yalnız personel Kimlik sayfası satırı (1) ya da 0.

**Sonnet-B — veli paketi Excel.** Dosyalar: `apps/web/src/features/parent-portal/api.ts`, `apps/web/src/features/parent-portal/messages.ts`,
`apps/web/src/features/parent-portal/components/kvkk-karti.tsx`, `apps/web/tests/features/parent-portal-api.test.ts`,
`apps/web/tests/routes/parent-portal.test.tsx`.

1. `veriPaketiIndir` gövdesi ikiye ayrılır: `veriPaketiOlustur(input: VeriPaketiInput): Promise<VeliVeriPaketi>` (log_data_export ÖNCE →
   Promise.all → `paket` nesnesi; `VeliVeriPaketi` = o nesnenin çıkarılmış tipi, `export type`) + `veriPaketiIndir` (JSON; dosya adı, MIME,
   fail-closed davranışı AYNI) + YENİ `veriPaketiExcelIndir(input)`: `veriPaketiOlustur` → `bosWorkbook()` → sayfalar → `workbookIndir(wb,
   'veri-paketi')` (`lib/excel.ts`, dosya adı `veri-paketi_<YYYY-MM-DD>.xlsx`). Her indirme kendi `log_data_export` çağrısını yapar.
2. Sayfalar (`sayfaEkle`, sıra sabit): **Kapak** (başlık satırları: öğrenci ad soyad, sınıf, oluşturma tarihi `dd.MM.yyyy HH:mm`
   `Intl.DateTimeFormat('tr-TR', {timeZone: 'Europe/Istanbul', …})`; tablo: sayfa adı → satır sayısı) · liste bölümleri tablo sayfası
   (Günlük Karneler, Yoklama Kayıtları, Faturalar, Rızalar, Taleplerim, Mesajlar, Medya Listesi, Acil Kişiler, Gelişim Raporları, Mazeret
   Bildirimleri — sütunlar ilgili TS tipinin alanları, Türkçe başlık) · nesne bölümleri "Alan / Değer" iki sütunlu sayfa (Sağlık Özeti
   [`unknown` → nesneyse düz anahtarları, değilse tek satır; iç içe değer `JSON.stringify`], Servis, Devamsızlık Toplamı, Veli Bilgilerim).
   Sayfa adları + sütun başlıkları + "Alan"/"Değer" YALNIZ `parent-portal/messages.ts` `kvkk.excel.{sayfalar, sutunlar, alanDeger}`;
   enum değerleri parent-portal/messages.ts'te etiketi varsa etiketli, yoksa HAM. Sayfa adı 31 karakter + yasak karakter temizliği: kısa
   yerel yardımcı (`data-export/uret.ts:sayfaAdiTemizle` kalıbı; o dosyaya DOKUNULMAZ).
3. `kvkk-karti.tsx`: JSON düğmesinin ALTINA ikinci `Button variant="secondary"` (`kvkk.indirmeExcelButonu` = 'Excel olarak indir'), ayrı
   `loading`, aynı `indirmeHata` toast'ı; biri sürerken diğeri `disabled`. `kapsam.kategoriler` değişmez.
4. Testler: parent-portal-api (`veriPaketiExcelIndir`: log ÖNCE ve TEK; log hata → hiç sorgu, `bosWorkbook` çağrılmaz; sayfa adları
   `messages.ts` listesiyle birebir; liste sayfalarında veri satırı sayısı = mock veri; Alan/Değer sayfasında anahtar sayısı; `veriPaketiIndir`
   mevcut testleri DEĞİŞMEDEN geçer) + route (`Excel olarak indir` tıklanınca `veriPaketiExcelIndir` seçili çocuk+org+userId ile çağrılır,
   loading; reject → toast; sürerken JSON düğmesi disabled).

Kabul (B): `npx tsc --noEmit` temiz; `npx vitest run tests/features/parent-portal-api.test.ts tests/routes/parent-portal.test.tsx
tests/e2e-import-zinciri-bekcisi.test.ts tests/design-guard.test.ts` yeşil; `grep -c "logDataExport(" api.ts` → tanım dışında TEK çağrı
(`veriPaketiOlustur` içinde); `grep -n "Excel" kvkk-karti.tsx` → yalnız messages anahtarı üzerinden (ham metin 0).

**Opus denetim kapısı (F-2):** tsc, yukarıdaki vitest kümeleri, e2e `veri-disa-aktarma` (kendisi koşar) + `veli-portal` regresyon,
`git diff --name-only` sahiplik; `kurulum.ts`te mevcut fonksiyon gövdesi değişmedi (`git diff` yalnız ekleme).

### Fable — Dalga F kapanışı

`tsc` · lint · tam vitest · pgTAP (`db reset` + `test db`) · build + `check:bundle` · e2e `veri-disa-aktarma` + `veli-portal` + `veliler` →
görsel tur (1280/375 × açık/koyu: KVKK kartı iki düğme + gerçek Excel indirme; okul paketi Ön Kayıtlar sayfasında TCKN) → commit'ler (F-1 `feat`,
F-2 `test` + `feat`, belgeler `docs`) → rapor 70 §5 her kaleme "KAPANDI (yol, commit)" + §8 Dalga F · teknik-mimari §7.2y (RPC dönüşü `prereg`,
kapı sırası, devirler satırı) + §7.2l (veli paketi Excel eşi) · spec Rev. 3 · CLAUDE.md damga `20260919100000` · hafıza `g69-veri-disa-aktarma`.

> **F KAPANDI 2026-09-19.** F-1 `wf_4375761b-59e` (4 ajan, ≈ 0,85 M, 31,6 dk, kabul tur 0) → `6deaf8fd` · F-2 `wf_21d10028-f33` (4 ajan, ≈ 0,81 M,
> 28,1 dk, kabul tur 0; Opus ORTA: Kapak satır sayısı) → `4ab03e94` + `ef4790fa` · F-3 `wf_922d7c9d-c72` (3 ajan, ≈ 0,36 M, 12,2 dk, kabul tur 0;
> Kapak `satirlar.length`, Alan/Değer tarih/boş hücre, "JSON olarak indir") → `7db00d54`. Fable kapısı: tsc/lint · vitest 364 / 6695 · pgTAP 122 / 5881
> (117 `plan(72)`) · bundle 248,06 / 260 KB · e2e 3 / 3 (19,5 s) · görsel tur `.playwright-mcp/g69-f/` (geçici betik, commit edilmedi). Rapor 70 §5
> tamamı KAPANDI + §8; teknik-mimari §7.2y/§7.2l; CLAUDE.md damga `20260919100000`. Push YOK.
