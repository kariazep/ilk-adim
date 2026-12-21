# G26 · KVKK Düzeltmeleri — Bölüm 1: Erişim Kontrolü (Uygulama Planı)

**Tarih:** 2026-08-16 · **Kaynak:** `docs/gorev-kartlari/G26-kvkk-duzeltmeleri.md` (yalnız "1. ERİŞİM KONTROLÜ" başlığı) + `docs/audit/08-kvkk-envanteri.md`
**Dal:** `feat/g26-kvkk-duzeltmeleri` (g25 `feat/g25-iki-asamali-dogrulama` ucu 83b0e3c üstüne)
**Kapsam dışı:** Görev kartının 2-7 başlıkları (maskeleme, sızıntı, rıza, saklama, haklar, erişim logu) bu planda YOK.

---

## Faz 0 · Keşif özeti (3 salt-okunur ajan, 2026-08-16)

Denetim raporundaki erişim bulgularının bugünkü durumu doğrulandı; rapor 2026-08-09 tarihli
olduğundan sonrasında eklenen 16 yeni tablo (G20-G25) ayrıca tarandı.

### Doğrulanan gerçekler (dosya:satır kanıtlı)

1. **İzolasyon tabanı sağlam.** G08: 43 tablo + 5 bucket, 34 senaryo İZOLE (rapor §2.2).
   G20-G25'in 16 yeni tablosunun tamamında RLS açık, her birinin pgTAP dosyası var
   (45→67 arası). Eksik RLS politikası anlamında tek bulgu #13 (aşağıda).
2. **#13 — `report-photos` veli dalı yok.** Yürürlükteki 4 policy:
   `supabase/migrations/20260808150000_merkez_rpc_operasyon.sql:2640-2678`; sonrasında
   değiştiren migration yok. Veli, yayınlanmış raporu görüyor ama fotoğraf signed URL'i
   403 alıyor (istemci 403'ü yutuyor: `apps/web/src/features/reports/api.ts:320-328`).
   Ek keşif: `/reports/:childId/:date` rotası `RequireStaff` İÇİNDE
   (`apps/web/src/routes/router.tsx:273`) ve veli karne sorgusu `photo_urls`'u bilinçli
   dışlıyor (`features/parent-portal/api.ts:277-283`) — yani veli-tarafı fotoğraf
   TÜKETİCİSİ de yok. Bu planda yalnız ERİŞİM katmanı düzeltilir; UI tüketicisi ayrı
   ürün kararı (bundle payı 0.63 KB kaldığı için bilinçli erteleme).
3. **#14 — TRUNCATE açık.** `grant all ... to anon, authenticated` yüzeyi: 18 tablo
   şema-geneli (5 erken migration) + 11 tablo tablo-özel = 29 tablo. `REVOKE TRUNCATE`
   depoda hiç yok (`rg -i truncate supabase/` = 0). `ALTER DEFAULT PRIVILEGES` de yok —
   yeni tablolar otomatik grant almıyor; 20260811 sonrası tüm tablolar dar grant'lı.
   Tek hijyen eksiği: `locations`/`user_locations`'ta `revoke ... from public, anon`
   öncül satırı yok (`20260811100000_g20_lokasyon_temel.sql:135-136`).
4. **#15 kısmen bayat.** `guardians.address` ARTIK ÖLÜ DEĞİL — G22 yazma+okuma yolunu
   açtı (`20260814130000_g22_vasi_rpc.sql:340-372`; `features/children/api.ts:326,417`).
   Hâlâ ölü: `guardians.national_id`, `guardians.occupation`, `profiles.avatar_url`,
   `invitations.child_id`, `audit_log.ip`. `invoices.note` ve `applications.deleted_at`
   de ölü değil (fees/lottery api kullanıyor).
5. **#18 — kolon sigortası.** `payments` için birebir uygulanabilir: istemci yalnız
   `id, amount, paid_at, method` okuyor (`features/fees/api.ts:425`), `note`/`received_by`
   hiçbir SELECT'te yok. `invoices` için UYGULANAMAZ: personel aynı `authenticated`
   rolüyle `note`, `fee_plan_id`, `location_id` okuyor (`fees/api.ts:171-173`) — kolon
   grant'ı rol bazlıdır, veliyi personelden ayıramaz.
6. **#19 — personel rehberi.** `staff_members_teacher_select` G20'de lokasyona daraltıldı
   (`20260812110000_g20_lokasyon_rls.sql:344-349`) ama kolon daraltması yok — öğretmen
   aynı kampüsün tüm personelinin telefon/e-postasını görür. Kolon-revoke burada da
   uygulanamaz (admin aynı rolde, listesi kırılır) → karar kaydı işi.
7. **Test boşluğu (yeni bulgu).** G23 bülten tablolarının lokasyon daraltması RLS
   düzeyinde hiç negatif test edilmemiş: `60_bulletins_sema.sql` fikstürü tek lokasyonlu
   (`:56-60` yorumu), lokasyon negatifleri yalnız RPC seviyesinde (`61_bulletins_rpc.sql`).
   "adminL1, L2'nin bültenini SELECT edemez" hiçbir yerde assert edilmiyor.
8. **aal2 etkileşimi yok.** G25 restrictive katmanı yalnız `public` şeması
   (`20260817110000_g25_mfa_aal_politika.sql:97-124`); `storage.objects` kapsam dışı.
   Bu plan yeni tablo yaratmadığı için `mfa_aal2_kapisi` ekleme yükümlülüğü doğmaz;
   bekçi test `66_mfa_aal_politika.sql:133-141` etkilenmez.

### İzinli API / kalıp listesi (kopyalanacak kaynaklar)

| İhtiyaç | Kaynak |
|---|---|
| Storage policy gövdesi (role_can + coalesce biçimi) | `20260808150000_merkez_rpc_operasyon.sql:2640-2648` |
| `current_guardian_child_ids()` (stable, definer) | `20260805110000_veli_portali_rpc.sql:261-266` |
| Kolon-revoke (tek rol, service_role korunur) | `20260804150000_borc_turu.sql:560-564` (+ gerekçe 530-558) |
| Revoke-all + kolon-grant üçlüsü | `20260813100000_g21_sofor_sema.sql:233-249` |
| Kolon-grant pgTAP doğrulaması (42501) | `supabase/tests/database/54_drivers.sql:314-322` |
| Storage pozitif/negatif pgTAP dizisi (aynı bucket) | `supabase/tests/database/11_daily_reports.sql:551-597` |
| Superuser fikstür objesi (`reset role`) | `supabase/tests/database/09_children.sql:396-399` |
| Standart negatif izolasyon bloğu | `supabase/tests/database/59_class_memberships.sql:270-319` |
| İki-lokasyonlu fikstür | `supabase/tests/database/61_bulletins_rpc.sql:18,43-45` |
| pgTAP dosya iskeleti + K4 beyanı | `59_class_memberships.sql:1-24` |
| Rollback yorumu kalıbı | `20260816100000_g24_uyari_sema.sql:53-62` |

**Var OLMAYAN şeyler (anti-pattern listesi):** storage policy'sinde domain tablosuna
`exists`/JOIN emsali YOK (doktrin: `20260805120000_medya_sema.sql:79-83`); storage'da
guardian dalı emsali YOK (ilk kez bu planla açılacak); `ALTER DEFAULT PRIVILEGES` YOK;
kök `package.json` YOK (pgTAP: `npx supabase test db`, depo kökünden).

---

## Görevler (SDD döngüsü — her görev ayrı commit)

### Görev 1 · `report-photos` veli SELECT dalı (#13, eksik RLS politikası)

**Ne:** Yeni migration `supabase/migrations/20260818100000_g26_report_photos_veli.sql`:
- Başta rollback yorumu (önceki tanımın adresi: `20260808150000:2640-2648`).
- `drop policy "report_photos_select"` + aynı adla yeniden yaz — mevcut gövdeye
  ÜÇÜNCÜ `or` dalı: `(storage.foldername(name))[2]::uuid in (select public.current_guardian_child_ids())`.
- INSERT/UPDATE/DELETE policy'lerine DOKUNMA (veli yazamaz, mevcut negatifler korunur).
- Migration yorumuna taslak-riski kararını yaz: yayın koşulu path'ten türetilemez
  (yol `{org}/{child}/{uuid}`); taslak fotoğraf yolu yalnız `daily_reports.photo_urls`
  kolonundan öğrenilebilir ve o kolon veliye yalnız `published_at is not null` iken
  görünür (`20260812110000_g20_lokasyon_rls.sql:419-430`) — UUID dosya adı tahmin
  edilemez. `exists (select ... from daily_reports)` dalı BİLEREK açılmıyor
  (storage→tablo referans doktrini, `medya_sema.sql:79-83`).

**Test (aynı görevde):** `supabase/tests/database/11_daily_reports.sql` güncelle:
- `:593-597` "parent SELECT edemez" (`array[0]`) → POZİTİFE çevir (`array[1]`).
- `:563-568` "parent INSERT edemez" AYNEN KALIR.
- `:67-69` policy sayısı `array[4]` AYNEN KALIR (mevcut policy genişletildi, yenisi eklenmedi).
- Yeni negatif: parent, kendi çocuğu OLMAYAN bir path'i SELECT edemez (`array[0]`) +
  çapraz-org parent negatifi. K4: her negatifin pozitif eşi.

**Doğrulama:** `npx supabase db reset && npx supabase test db` yeşil; değişen tek test
dosyası 11. `rg current_guardian_child_ids supabase/migrations` yeni policy'yi gösterir.

**Yapma:** `report_photos_parent_select` adında AYRI policy ekleme (sayı assert'i kırar);
`published_at` için storage'dan tabloya `exists` açma; bucket'ı public yapma;
frontend'e dokunma (UI tüketicisi bu kartta yok).

### Görev 2 · TRUNCATE revoke + grant hijyeni (#14, aşırı geniş yetki daraltma)

**Ne:** Yeni migration `supabase/migrations/20260818110000_g26_truncate_revoke.sql`:
- Rollback yorumu (geri alma = eski grant'ları yeniden verme satırları).
- `revoke truncate on all tables in schema public from anon, authenticated;`
- Hijyen eki: `revoke all on table public.locations, public.user_locations from public, anon;`
  (G20'de unutulan öncül; `authenticated` grant'ları AYNEN kalır: `20260811100000:135-136`).
- Yorum: `service_role`'a dokunulmuyor; 29 tablodaki geniş `anon` grant'larının
  (SELECT/INSERT/... katmanı) tamamen geri alınması BİLİNÇLİ kapsam dışı — `plans`
  kataloğu anon SELECT'e bilinçli açık (`20260727214711_platform.sql:206`), toptan
  revoke ürün kararı gerektirir (bkz. "Kararlar" D4).

**Test:** Yeni dosya `supabase/tests/database/68_g26_erisim_grant.sql` (sıradaki numara: 68):
- Bekçi assert (66'nın kalıbı, `66_mfa_aal_politika.sql:133-141` iskeleti):
  `public` şemasındaki HER tablo için `has_table_privilege('anon', t, 'TRUNCATE') = false`
  ve `has_table_privilege('authenticated', t, 'TRUNCATE') = false` — tablo-listesiz,
  `pg_tables` döngülü (gelecek tabloları da yakalar).
- Pozitif eş (K4): mevcut işleyişin kırılmadığına dair 1-2 `lives_ok`/`results_eq`
  (örn. authenticated SELECT çalışıyor).

**Doğrulama:** tüm pgTAP yeşil (67 dosya + yeni 68); özellikle 01-11 eski dosyalar
kırılmamalı (TRUNCATE hiçbir testte kullanılmıyor — keşifte doğrulandı, 0 eşleşme).

**Yapma:** `anon`'dan SELECT/INSERT revoke etme (plans kırılır, D4 kararına bırak);
`service_role`'dan hiçbir şey alma; `ALTER DEFAULT PRIVILEGES` ekleme (depo kalıbı değil,
dar-grant sözleşmesi migration başına açık yazım).

### Görev 3 · Kolon sigortaları: `guardians` + `payments` (#15 dar kısmı + #18)

**Ne:** Yeni migration `supabase/migrations/20260818120000_g26_kolon_sigortalari.sql`,
`borc_turu.sql:560-564` kalıbıyla:
- `guardians`: `revoke select on guardians from authenticated;` +
  `grant select (id, organization_id, user_id, full_name, phone, email, address, deleted_at, created_at, updated_at) on guardians to authenticated;`
  → `national_id` ve `occupation` istemciden tamamen kapanır (ikisi de ölü — hiçbir
  form/RPC/ekran yazmıyor-okumuyor; keşif kanıtı Faz 0 madde 4). Kolonlar DROP EDİLMEZ (D3).
- `payments`: `revoke select on payments from authenticated;` +
  `grant select (id, organization_id, invoice_id, amount, paid_at, method, location_id, created_at) on payments to authenticated;`
  → `note`, `received_by` kapanır. DEFINER RPC'ler owner olarak çalıştığından etkilenmez.

**Ön-kontrol (görevin ilk adımı, kod yazmadan):**
`rg "guardians\(\*|guardians \(\*|from\('guardians'\)" apps/web/src supabase/functions` +
`rg "payments\(\*|from\('payments'\)" apps/web/src supabase/functions` — yıldızlı SELECT
veya listede olmayan kolon okuması çıkarsa görev DURUR, plana geri dönülür. (Keşif
`select('*')` kullanımı görmedi ama bu tarama zorunlu sigorta.)

**Test:** `68_g26_erisim_grant.sql` içine ek bölüm (54_drivers kalıbı, `:314-322`):
- `guardians.national_id` / `occupation` SELECT'i `42501` fırlatır (owner rolüyle bile —
  borc_turu emsalindeki "owner DAHİL" davranışı).
- İzinli kolonlarla SELECT yaşar (`lives_ok`, K4 pozitif eşi).
- `payments.note` / `received_by` için aynı çift.
- Veli portalı sorgusunun birebir kolon listesi (`id,due_date,amount,status` invoices;
  payments'ta veli hiç sorgu yapmıyor) yaşamaya devam eder.

**Doğrulama:** pgTAP yeşil; `cd apps/web && npm run build && npm run lint` hatasız
(frontend değişmedi ama fees/children ekranları bu tablolara dokunuyor — build kanıtı şart).

**Yapma:** `invoices`'a kolon-revoke uygulama (personel aynı rolde `note` okuyor —
Faz 0 madde 5; karar kaydına düşülür, D5); kolon DROP etme; `anon` grant'larına bu
migration'da dokunma (Görev 2'nin işi); `staff_members`'a dokunma (D6 kararı).

### Görev 4 · Bülten lokasyon izolasyonu RLS negatif testleri (doğrulama boşluğu)

**Ne:** Yalnız test — migration yok. `supabase/tests/database/60_bulletins_sema.sql`'e
iki-lokasyonlu fikstür bölümü (kalıp: `61_bulletins_rpc.sql:18,43-45`) + RLS-düzeyi
lokasyon negatifleri:
- L1'e atanmış admin, L2 bülteni `daily_bulletins`'ten SELECT EDEMEZ (`is_empty`/`array[0]`).
- Aynı senaryo teacher için; `bulletin_child_notes`/`bulletin_reads`/`bulletin_photos`
  türev (`exists`) daraltmaları için birer negatif.
- Veli dalı lokasyondan MUAF — bu kasıtlı (`20260815120000:165-169`), muafiyeti
  belgeleyen 1 pozitif assert eklenir ("veli, çocuğu nakledilse de yayınlanmış bülteni görür" değil;
  yalnız mevcut davranışı sabitleyen basit eş).
- `plan(N)` sayısı güncellenir; K4 beyanı dosya başlığına işlenir.

**Doğrulama:** `npx supabase test db` yeşil; 60'ın assert sayısı arttı, 61'e dokunulmadı.

**Yapma:** RPC-seviyesi testleri çoğaltma (61'de zaten var); fikstürü diğer dosyalara
sızdırma (her pgTAP dosyası kendi `begin/rollback` adasında).

### Görev 5 · Doğrulama raporu + kapanış

**Ne:** `docs/audit/26-erisim-kontrolu.md`:
- Görev kartının üç sorusuna tablo halinde yanıt: veli-veli, öğretmen-sınıf, lokasyon
  izolasyonu — 43 eski tablo (G08 §2.2'ye atıf) + 16 yeni tablo (test dosyası + assert
  konumu kanıtıyla), her satırda "nasıl test edildi" sütunu (kart bunu açıkça istiyor).
- Kapanan bulgular: #13, #14, #15(dar), #18(payments); karar bekleyenler: D1-D6.
- Koşulan komutlar + çıktı özetleri: `npx supabase db reset`, `npx supabase test db`
  (dosya/assert sayıları), `npm run build`, `npm run lint` (apps/web içinde).
- teknik-mimari.md'ye kısa ek (§7.2 serisine "G26-1 erişim sertleştirmesi" alt maddesi) —
  doküman tek doğru kaynak kuralı gereği.

**Doğrulama (kapanış kontrol listesi):**
- [ ] Tüm pgTAP yeşil (beklenen: 68 dosya)
- [ ] `rg -i truncate supabase/migrations` yalnız yeni revoke migration'ını gösterir
- [ ] `rg national_id apps/web/src` = 0 (drivers hariç değişmedi)
- [ ] `npm run build` + `npm run lint` hatasız, bundle payı DEĞİŞMEDİ (frontend'e dokunulmadı)
- [ ] Rapor yazıldı, kullanıcıya sunuldu → ONAY BEKLE, Bölüm 2'ye GEÇME

---

## Kararlar (kullanıcı onayına sunulan noktalar)

| # | Konu | Öneri |
|---|---|---|
| D1 | `report-photos` veli dalında yayın koşulu | Basit dal + path gizliliği (Görev 1 gerekçesi); `exists` doktrin ihlali, EF'e taşıma ise ayrı refactor |
| D2 | Veli fotoğraf UI tüketicisi (karne kartı) | ERTELE — bundle 0.63 KB; ayrı görev/karar |
| D3 | `guardians.national_id`/`occupation` kolon DROP | ERTELE — şimdi kolon-revoke; DROP, G07 şema temizliğiyle birlikte ayrı onayla |
| D4 | 29 tablodaki geniş `anon` grant'larının toptan geri alınması | ERTELE — `plans` anon-SELECT bilinçli; ayrı görev konusu |
| D5 | `invoices.note` veli-ham-REST erişimi | Karar kaydı: kolon-grant'la çözülemez (rol ortak); istenirse ileride veli erişimini RPC'ye taşıma |
| D6 | #19 personel telefon/e-posta (öğretmene rehber) | Karar kaydı: "dahili rehber" olarak belgele (audit seçenek A); daraltma kolon-grant'la mümkün değil |

## Yürütme düzeni

Onay sonrası: `feat/g26-kvkk-duzeltmeleri` dalı g25 ucundan açılır → Opus görev kartları
(G1-G5, sıralı; G1-G3 migration'ları bağımsız ama commit sırası korunur) → her görev
Sonnet'te kodlanır, Opus inceler → kapanışta rapor + kullanıcı onayı. Push/PR YOK
(toplu push politikası). Prod'a migration UYGULANMAZ (yalnız yerel `db reset` + pgTAP).
