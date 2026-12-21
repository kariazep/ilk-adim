# Y5-6 — "Hazırlayan" alanı (paket kartı)

> **DURUM: KAPANDI 2026-12-08 — dört paket kabul edildi (geri gönderim 0); tek yerel commit (kullanıcı onayı
> "Onay, commit et").** İki kart düzeltmesi (tohumdaki ilaç kaydı sayısı; P1 kabul 7'nin ifadesi) aynı onayla kabul
> edildi — ayrıntı Koşu kaydı'nda. Push Y5 aşama kapanışında.
>
> **Onay kaydı (2026-12-08):** Kullanıcı onayı ("Onay, paketleri aç") bu kartı, "Aşama planında düzeltme"
> başlığındaki yedi maddeyi ve K-Y5-18 (a) seçeneğini birlikte kapsar. Onaydan sonra dosya listesi, kabul ölçütü ya
> da paket sayısı değişecekse onay yeniden alınır (F13 ve 2026-11-18 sayım istisnası dışında).
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — lider Fable 5.2 (efor `high`) kod yazmaz; her paket ayrı bir Opus 5.5 alt
> oturumudur (`start_session`, `user_asked`, `fresh`, `wake_when_done`; `use_worktree` yok — aynı klasör, `dev` dalı).
> Aşama planı: `docs/superpowers/plans/2026-12-06-y5-tek-yonetici-veritabani-plani.md` (Y5-6 satırı, Global
> Constraints, Review Focus 5, K-Y5-1 (a) … K-Y5-5 (a)). Envanter:
> `docs/superpowers/specs/2026-11-30-y4-hazirlayan-envanteri.md` (A1 … A12, B1, B2).

**Hedef:** Uygulamada tek hesap kaldığı için "kim yaptı" bilgisi hesabın adından okunmaz. Üç yere elle yazılan,
isteğe bağlı ad alanı gelir: ilaç kaydına "ilacı veren", tahsilata "tahsil eden", okul bilgilerine "okul müdürü".
Makbuz, resmî yazılar ve devamsızlık yazısı adı bu alanlardan okur; alan boşsa ad satırı hiç çizilmez (hesap adı
yerine geçmez — K-Y5-3 (a)). Hesap adını gösteren beş yer kalkar: İzinler'de "Karar veren", evrak kartında "Üreten",
liste çıktılarında ve sınıf telefon listesinde "Yazdıran", çocuğun veri paketinde hesap numarası kolonları.

**Yönetici ekranında görünür fark:**
1. Sağlık › İlaç Kayıtları: kayıt formunda yeni "İlacı veren" alanı; listede "Veren: …" yalnız bu alan doluysa görünür.
2. Aidat › tahsilat penceresi: yeni "Tahsil eden" alanı; tahsilat makbuzu (PDF) ve resmî yazı penceresindeki Aidat
   Makbuzu bu adı basar, boşsa ad satırı yoktur.
3. Ayarlar › Okul Bilgileri: yeni "Okul müdürü" alanı; Öğrenci Kayıt Formu, Sağlık Bilgi Formu, KVKK Açık Rıza Formu
   ve devamsızlık yazısı imza alanında bu adı basar, boşsa ad satırı yoktur.
4. İzinler ekranı ve dışa aktarması: "Karar: …" satırı ve "Karar Veren" kolonu kalkar.
5. Çocuk detayı › evrak kartı: "Üreten: …" satırı kalkar.
6. Yazdır / PDF çıktıları (14 ekran) ve sınıf telefon listesi: altbilgideki "Yazdıran: …" kalkar; tarih durur.
7. Çocuğun veri paketi (Excel): altı sayfadaki sekiz hesap numarası kolonu kalkar; ilaç sayfasına "İlacı Veren"
   gelir. Okul veri paketine iki yeni kolon eklenir ("İlacı Veren", "Tahsil Eden"); ham hesap numaraları durur.

Eski kayıtlar: alan eklenmeden önce girilmiş ilaç kaydı ve tahsilatta ad boştur; satır çizilmez. Önceden üretilip
saklanan PDF'ler değişmez. Veri göçü yok (K-YW-2).

**Yaklaşım:** Dört paket, TEK evre, dördü paralel. P1 veritabanı (yeni pgTAP dosyası ÖNCE kırmızı; sonra migration,
tohum) ‖ P2 sunucu programları ve belge notları ‖ P3 formlar ve ekranlar ‖ P4 "gösterme" kalemleri ve veri paketi.
Paketler birbirinin dosyasına dokunmaz; ortak adlar "Paketler arası arayüz" başlığında önceden sabittir. e2e'yi ve
`npm run build`'i hiçbir paket koşmaz — lider koşar.

**Taban:** HEAD `9893663b` (`dev`, çalışma ağacı temiz). Yerel katalog (2026-12-08): public tablo **72** · politika
**103** (+ storage 13) · işlev **178** · görünüm 2 · pgTAP 115 dosya / 4 918 iddia · vitest 397 dosya / 7 146 test ·
e2e 30 spec 57 / 57 · sunucu programı 16. Son migration damgası `20261211100000`. Yeni npm paketi YOK.

## Kanıt (lider ölçtü, 2026-12-08; `docker exec supabase_db_anaokulu psql`, `git grep`)

| Olgu | Ölçüm |
|---|---|
| Lider oturumu | model `claude-fable-5-2`, efor `high` (`get_session`) |
| `medication_logs` | 9 kolon; `given_by uuid not null` (→ `auth.users`); `authenticated` tablo düzeyinde `SELECT`; tek politika `medication_logs_staff_select`; yazan tek yol `log_medication`; 3 satır (tohum) |
| `log_medication` | imza `(p_org uuid, p_child uuid, p_medication text, p_note text default null) → uuid`; `security definer`; ACL `postgres`, `authenticated`, `service_role`; gövdede `given_by` yazan tek `insert`; yorumlarında öğretmen / veli / muhasebe dönemi anlatımı var |
| `payments` | 11 kolon; `received_by uuid not null`; `authenticated` için tablo düzeyinde `SELECT` YOK — kolon düzeyinde 8 kolon (`id`, `organization_id`, `invoice_id`, `amount`, `paid_at`, `method`, `location_id`, `created_at`); `received_by` ve `note` maskeli; 1 satır (tohum) |
| `record_payment(p jsonb)` | tabloya yazan tek işlev; çağıran `manage-fees` sunucu programı yükü OLDUĞU GİBİ geçirir (`userClient.rpc('record_payment', { p: payload })`); gövdede bir alt sorgulu `not in` var (kampüs kapısı) |
| `get_receipt_data(p jsonb)` | `alan_kisi` değerini `profiles.full_name` üzerinden `payments.received_by` ile çözer; çağıran `document-pdf/index.ts`; çizen `document-pdf/makbuz.ts` `cizMakbuz` (`yazici.keyValue(M.alanKisi, veri.odeme.alan_kisi, { gapAfter: 8 })` — boşken de çizer) |
| `organizations` | 11 kolon; `authenticated` tablo düzeyinde `SELECT`, kolon düzeyinde `UPDATE` 5 kolon (`name`, `phone`, `address`, `city`, `logo_url`); politika `organizations_update` (`org.settings`); istemci DOĞRUDAN günceller (`features/settings/api.ts` `updateOrganization`) |
| Hak bekçisi | `95_g40_grant_paritesi.sql` 9 numaralı iddia kolon düzeyi yazma haklarını tam liste olarak kilitler (`organizations` 5 + `profiles.full_name`) — yeni `UPDATE` hakkı bu listeyi değiştirir |
| Alt sorgulu `not in` bekçisi | `tests/migration-not-in-guard.test.ts`: eşikten sonraki migration'larda yorum dışı `not in (select` 0; emsal Y5-3 migration'ı (`not exists` çevirisi) |
| Resmî yazı penceresi | `resmi-yazi-modal.tsx`: `imzaYetkiliAdi = profilAdi ?? '—'` (`useProfile`); Aidat Makbuzu `fetchChildFees` → `recentPayments[0]` okur (seçim `id,amount,paid_at,method,invoices!inner(due_date)`); `belge-govde.tsx` adı koşulsuz çizer |
| Devamsızlık yazısı | `manage-attendance-alerts/index.ts` `resolveMudurAdi`: en eski etkin `owner` üyeliği → `profiles.full_name`; `signatureBoxes` boş adda `—` çizer; şablonda `[Müdür Adı]` yer tutucusu. Ekrandaki önizleme adı göstermez (sabit metin) |
| İlaç ekranı | `features/medication/api.ts` `fetchProfileNames` (dışa aktarılır; başka dosya ithal etmiyor) → `givenByName`; `ilac-kayitlari.tsx` satırı ad doluysa çizer |
| `from('profiles')` okuyan yerler | `apps/web/src` 6: `use-profile.ts`, `privacy/api.ts`, `settings/api.ts` (kalır) · `medication/api.ts`, `leave/api.ts`, `documents/api.ts` (kalkar) · `supabase/functions` 1: `manage-attendance-alerts/index.ts` (kalkar) |
| "Yazdıran" | `yazdiran` / `Yazdıran` taşıyan 34 kaynak + 31 test dosyası; e2e 0. Zincir: `lib/disa-aktarim.ts` tipi → 13 `features/*/disa-aktarim.ts` → `DisaAktarMenusu` → `YazdirmaTablosu` → `YazdirmaAltBilgi`; 14 rota `fullName` geçirir; telefon listesi ayrı prop |
| "Karar veren" | `leave/api.ts` (`resolvedByName`), `izin-listesi.tsx`, `leave/disa-aktarim.ts` (`kararVeren`), `leave/messages.ts`; test fikstürü `leave.test.tsx`, `staff.test.tsx`, `leave-disa-aktarim.test.ts` |
| "Üreten" | `documents/api.ts` (`fetchUretenAdlari`, `uretenAd`), `uretilen-belgeler.tsx`, `documents/messages.ts` (`ureten`), vitrin `kayit-formu-section.tsx` |
| Veri paketi | `data-export/paketler.ts`: okul paketinde `SAGLIK_MEDICATION_LOGS` (`given_by` ham), `MALI_PAYMENTS` (maskeli kolonlar seçilmez); çocuk paketi altı sayfayı `cocukSayfaKopya` ile okul paketinden kopyalar. Okul paketinde okul künyesi (`organizations`) sayfası YOK |
| Tahsilat testi | `tests/routes/fees-index.test.tsx` "submit recordPayment TAM-OBJE payload çağırır" — yük tam eşleşmeyle ölçülüyor; aynı dosya "Yazdıran" kümesinde de var |
| e2e | `apps/web/e2e` altında "Veren", "Tahsil eden", "Yazdıran", "Karar", "Üreten", "Müdür" metin iddiası 0 — spec dosyası değişmez |
| `teknik-mimari.md` | P2 arama kalıbıyla 18 satır |
| Ölçüm deneyi (taslak yerel yığına uygulandı: üç kolon + CHECK, iki hak, `log_medication` beş parametreyle yeniden yaratıldı, `get_receipt_data` `profiles` okumadan; sonra `db reset` ile geri alındı — 72 / 103 / 178, yeni kolon 0, dört parametreli imza, hesap 1 doğrulandı) | katalog 72 / 103 / 178 (değişmedi) · `log_medication` ACL'i üçlü revoke + tek `grant` sonrası `postgres`, `service_role`, `authenticated` (`service_role` için açık `grant` GEREKMEDİ) · `medication_logs.given_by_name` ve `organizations.principal_name` `authenticated` için okunur, `payments.received_by` maskeli kaldı · tam `test db`: `Files=115, Tests=4918`, **tek kırık `95_g40_grant_paritesi` 9 numaralı iddia**; öbür 114 dosya yeşil (dört argümanlı `log_medication` çağrıları dahil) |

## Kullanıcı kararı (onayda seçilir)

- **K-Y5-18 — Yeni alanların ekrandaki metni.** Üç alan da isteğe bağlıdır; boş bırakılabilir.
  **(a) Önerilen — SEÇİLDİ (kullanıcı onayı 2026-12-08):**
  - İlaç formu — etiket **"İlacı veren"**; yardım metni yok.
  - Tahsilat penceresi — etiket **"Tahsil eden"**; yardım metni **"Makbuzda görünür. Boş bırakırsanız makbuza ad
    yazılmaz."**
  - Okul Bilgileri — etiket **"Okul müdürü"**; yardım metni **"Resmî yazıların ve devamsızlık yazısının imza
    alanında görünür. Boş bırakırsanız ad yazılmaz."**
  - Üçünde de sınır 120 karakter; aşılırsa **"Ad en fazla 120 karakter olabilir"**.
  - Veri paketi kolon başlıkları: **"İlacı Veren"**, **"Tahsil Eden"**.

  (b) Metinleri kullanıcı yazar (kart düzeltilip yeniden onaya gelir).

## Aşama planında düzeltme (bu kartla onaya gelir)

1. **`log_medication` imzası değişir** (beşinci parametre `p_given_by_name`): eski imza düşer, yenisi yaratılır.
   İşlev sayısı 178 kalır. Plan "migration + `log_medication`" diyordu; imza değişimini anmıyordu.
2. **`manage-fees` sunucu programı DEĞİŞMEZ** (yükü olduğu gibi geçiriyor). P2'nin sunucu programı işi iki dosyadır:
   `document-pdf/makbuz.ts` ve `manage-attendance-alerts/index.ts`.
3. **"Okul müdürü" için yeni işlev yok:** `organizations.principal_name` kolonu + kolon düzeyi `UPDATE` hakkı;
   istemci bugünkü yoldan (doğrudan güncelleme, `organizations_update` politikası) yazar.
4. **`payments` kolon maskelidir:** yeni kolon için `grant select (received_by_name)` yazılır; `received_by` ve
   `note` maskeli kalır.
5. **Okul veri paketine müdür adı EKLENMEZ** (pakette okul künyesi sayfası yok; ad Ayarlar'da görünür). Pakete
   giren yeni alan ikidir: `given_by_name`, `received_by_name`.
6. **e2e spec dosyası değişmez** (metin iddiası yok). `aidat-belge`, `aidat-kalemler`, `saglik-kayit`, `uyarilar`,
   `disa-aktarim` regresyon olarak koşulur; yeni davranışın kanıtı pgTAP + vitest + gerçek tarayıcı turudur.
7. **Sayım hedefleri:** tablo 72 / politika 103 / işlev 178 (değişmez) · pgTAP 115 → **116** dosya, 4 918 →
   **4 952** iddia · vitest 397 → **399** dosya (iki yeni test dosyası; test sayısı kabulde ölçülür).

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **F1 — Kolonlar.** Üçü de `text`, boş olabilir, varsayılansız; her birine adlı CHECK:

  ```sql
  alter table public.medication_logs add column given_by_name text
    constraint medication_logs_given_by_name_check
    check (given_by_name is null or length(trim(given_by_name)) between 1 and 120);
  alter table public.payments add column received_by_name text
    constraint payments_received_by_name_check
    check (received_by_name is null or length(trim(received_by_name)) between 1 and 120);
  alter table public.organizations add column principal_name text
    constraint organizations_principal_name_check
    check (principal_name is null or length(trim(principal_name)) between 1 and 120);
  ```

  `given_by` ve `received_by` kolonları, `not null` kısıtları ve yabancı anahtarları DEĞİŞMEZ (hesap izi durur;
  aşama planı "Kalır" listesi). Dizin eklenmez.
- **F2 — Haklar.** `grant select (received_by_name) on public.payments to authenticated;` ·
  `grant update (principal_name) on public.organizations to authenticated;`. `medication_logs.given_by_name` ve
  `organizations.principal_name` okuması tablo düzeyi `SELECT` ile zaten açıktır (kabulde ölçülür). `anon` için hak
  yazılmaz. Politika değişmez (103).
- **F3 — `log_medication`.** `drop function public.log_medication(uuid, uuid, text, text);` → `create function
  public.log_medication(p_org uuid, p_child uuid, p_medication text, p_note text default null, p_given_by_name text
  default null) returns uuid` — başlık öznitelikleri (`language plpgsql`, `security definer`, `set search_path`)
  ve gövde KATALOGDAN; değişen yalnız: (i) `v_given_by_name text := nullif(trim(p_given_by_name), '');` (ii) girdi
  kapısında `v_given_by_name is not null and length(v_given_by_name) > 120` → `gecersiz_girdi` (iii) `insert`
  kolon listesine `given_by_name`. `given_by` yine `auth.uid()`; denetim kaydının `diff` alanına ad YAZILMAZ.
  Ardından G40 üçlüsü ve hak: `revoke all on function public.log_medication(uuid, uuid, text, text, text) from
  public, anon, authenticated;` `grant execute on function … to authenticated;` — sonuç ACL kümesi öncekiyle aynı
  olmalı (`postgres`, `authenticated`, `service_role`); `service_role` eksik kalırsa açık `grant execute` yazılır.
  `cascade` YOK.
- **F4 — `record_payment` (`create or replace`, imza / öznitelik / ACL aynı).** (i) `v_received_by_name text;`
  (ii) not ayrıştırmasından sonra `v_received_by_name := nullif(trim(coalesce(p->>'received_by_name', '')), '');`
  ve 120'den uzunsa `gecersiz_girdi` (iii) `insert` kolon listesine `received_by_name` (iv) kampüs kapısındaki
  alt sorgulu `not in` Y5-3 migration'ındaki emsal biçime çevrilir — davranış aynı:

  ```sql
  if not exists (
    select 1 from public.current_location_ids(v_org) as kampus(id)
    where kampus.id = v_invoice.location_id
  ) then
    raise exception 'yetkisiz';
  end if;
  ```

  Dönüş, denetim kaydı ve öbür kapılar değişmez.
- **F5 — `get_receipt_data` (`create or replace`).** `profiles` sorgusu silinir; `v_alan_kisi :=
  coalesce(v_payment.received_by_name, '');`. Dönen JSON'un biçimi ve `alan_kisi` anahtarı AYNI kalır (boşken `''`).
  Hesabın adı makbuz verisinde hiçbir yolla dönmez.
- **F6 — Yeniden yazılan üç gövdede yorumlar.** Kod satırları F3 … F5 dışında katalogla aynıdır. Öğretmen / veli /
  muhasebe dönemini anlatan yorum satırları yeni migration'a TAŞINMAZ ya da bugünkü duruma göre kısaltılır (Y5-7'nin
  işini büyütmemek için); değişen her yorum raporda gösterilir. Başka yorum "iyileştirilmez".
- **F7 — Yeni pgTAP dosyası (ÖNCE kırmızı).** `supabase/tests/database/148_y5_hazirlayan_alani.sql`, `plan(34)`.
  Fikstür: iki okul (A, B), her birinde tek `owner` üyeliği (rol dışı üyelik YOK — K-Y5-11), A'da sağlık rızası
  olan bir çocuk ve iki açık fatura; A kurucusunun profil adı ayırt edici bir değer (`'Kurucu Hesap Adı'`).
  Fikstür yeni kolonlara doğrudan YAZMAZ.
  - (a) yapı ve hak — 14: üç kolon var (3) · üç CHECK adıyla var (3) · `authenticated` için
    `medication_logs.given_by_name` `SELECT` true, `payments.received_by_name` `SELECT` true, `payments.received_by`
    `SELECT` false, `organizations.principal_name` `UPDATE` true (4) · `anon` için `payments.received_by_name`
    `SELECT` false ve `organizations.principal_name` `UPDATE` false (2) · `to_regprocedure` ile beş parametreli
    `log_medication` var, dört parametreli YOK (2).
  - (b) ilaç — 7: beş argümanla kayıt `given_by_name = 'Ayşe Öğretmen'` yazar · dört argümanlı çağrı çalışır ve
    `given_by_name` `null` · yalnız boşluk → `null` · baştaki / sondaki boşluk kırpılır · 120 karakter geçer · 121
    karakter `gecersiz_girdi` · `given_by` kurucunun kimliğidir.
  - (c) tahsilat — 5: `received_by_name` anahtarıyla kayıt kolonu doldurur · anahtar yokken `null` · yalnız boşluk
    → `null` · 121 karakter `gecersiz_girdi` · B kurucusu A'nın faturasına tahsilat yazamaz (`fatura_bulunamadi`
    ya da `yetkisiz`; beklenen kod katalogdaki kapı sırasından türetilir ve raporda gerekçelenir).
  - (d) makbuz — 3: adlı ödemede `odeme ->> 'alan_kisi'` = yazılan ad · adsız ödemede `''` · adsız ödemenin makbuz
    verisi metin olarak `'Kurucu Hesap Adı'` İÇERMEZ.
  - (e) okul müdürü — 5: A kurucusu `principal_name` yazar (1 satır, değer okunur) · `null`'a çevirir · yalnız
    boşluk → `23514` · 121 karakter → `23514` · B kurucusu A'nın satırını güncelleyemez (0 satır, değer değişmez).
- **F8 — Mevcut pgTAP.** Yalnız `95_g40_grant_paritesi.sql` 9 numaralı iddia: beklenen listeye
  `organizations:principal_name:authenticated:UPDATE` (sıra: `phone`'dan sonra) eklenir; açıklamadaki
  `organizations(5)` → `organizations(6)`. `plan()` değişmez. Başka pgTAP dosyası kırmızıya dönerse F13 uygulanır.
- **F9 — Tohum (`supabase/seed.sql`).** Dosyanın sonuna üç `update`: demo okulun `principal_name` değeri
  `'Demo Müdür'` · tohumdaki üç ilaç kaydından BİRİNİN `given_by_name` değeri `'Demo Öğretmen'` (öbür ikisi boş
  kalır) · tohumdaki tek tahsilat BOŞ kalır (dokunulmaz). Amaç: dolu ve boş durumun ikisi de demo veride görünsün.
  Satır eklenmez, silinmez.
- **F10 — Sunucu programları (P2).**
  - `document-pdf/makbuz.ts` `cizMakbuz`: `alan_kisi` kırpılmış hâliyle boşsa "Tahsil eden" satırı ÇİZİLMEZ; o
    satırın taşıdığı alt boşluk (`gapAfter: 8`) bir önceki satıra ("Yöntem") geçer. Doluyken çıktı bugünküyle aynı.
    `metin.ts` ve `index.ts` değişmez; `MakbuzVerisi` tipi değişmez.
  - `manage-attendance-alerts/index.ts`: `resolveMudurAdi` SİLİNİR; okul sorgusunun seçimine `principal_name`
    eklenir ve ad oradan okunur (`null` → `''`, kırpılmış). İmza kutusunda müdür adı boşsa ad satırı ÇİZİLMEZ (veli
    kutusundaki `—` davranışı değişmez). Şablondaki `[Müdür Adı]` boş ada `''` ile dolar. Dosyada bu iş dışında
    `organization_members` ya da `profiles` okuyan satır kalıyorsa raporlanır, dokunulmaz.
- **F11 — Uygulama: yeni alanlar (P3).** `frontend-design` becerisi devrede; yeni bileşen yok, formun mevcut alan
  kalıbı (`components/ui/` `Label` + `Input`, hata metni, yardım metni) kullanılır; metinler K-Y5-18 (a).
  - İlaç: `ilacKaydiSchema.givenByName` (kırpılır, en çok 120, boş olabilir); form alanı notun altında;
    `logMedication(orgId, childId, medication, note, givenByName)` → RPC `p_given_by_name`; boş değer `null`
    gider. `MEDICATION_LOG_SELECT`'e `given_by_name`; `MedicationLogRow.givenByName: string | null` kolondan gelir;
    `fetchProfileNames` ve `given_by` okuması silinir (`givenBy` alanının başka tüketicisi yoksa o da). Listede
    "Veren: …" yalnız ad doluyken çizilir (bugünkü koşul korunur).
  - Tahsilat: `paymentSchema.receivedByName` (kırpılır, en çok 120, `nullable`, varsayılan `null`);
    `payment-sheet.tsx` alanı notun üstünde; `recordPayment` yüküne `received_by_name`. `fetchChildFees` ödeme
    seçimine `received_by_name`; `recentPayments[].receivedByName: string | null`.
  - Okul müdürü: `organizationSettingsSchema`, onboarding şemasını DEĞİŞTİRMEDEN `principalName` ile genişler
    (kırpılır, en çok 120, boş olabilir); `fetchOrganization` seçimi ve `OrganizationDetails.principalName: string
    | null`; `updateOrganization` `principal_name: input.principalName || null` yazar; `bilgiler.tsx` alanı.
  - Resmî yazı: `resmi-yazi-modal.tsx` `useProfile` kullanmayı bırakır; okul bilgisini `organizationKeys.detail` +
    `fetchOrganization` sorgusuyla okur (pencere açıkken; hata / yükleniyor durumları pencerenin mevcut
    durumlarına katılır). İmza adı: Aidat Makbuzu'nda `recentPayments[0].receivedByName`, öbür üç türde
    `principalName`. `belge-govde.tsx` `imzaYetkiliAdi: string | null` alır; boşsa ad SATIRI çizilmez (başlık,
    imza boşluğu ve "Yetkili İmza" durur; `—` yazılmaz). Veli imza bloğu değişmez.
  - `useOrganization` kancası ve üyelik sorgusu DEĞİŞMEZ (yüzlerce test sahtesini etkiler).
- **F12 — Uygulama: "gösterme" ve veri paketi (P4).**
  - "Yazdıran": `yazdiran` alanı / prop'u uçtan uca kalkar — `lib/disa-aktarim.ts` tipi, 13 `disa-aktarim.ts`
    argümanı, `DisaAktarMenusu`, `YazdirmaTablosu`, `YazdirmaAltBilgi` (tarih ve sayfa notu durur),
    `UI_METIN.yazdirma.yazdiran`, 14 rotadaki argüman, telefon listesi prop'u, vitrin örneği. Rotada `useProfile`
    / `fullName` başka iş görmüyorsa ithaliyle birlikte çıkar; görüyorsa kalır (rapor: rota rota).
  - "Karar veren": `LeaveRow.resolvedByName`, `leave/api.ts` içindeki profil sorgusu, listede "Karar: …" satırı,
    dışa aktarmadaki `kararVeren` kolonu, iki mesaj anahtarı. Karar tarihi ve notu durur.
  - "Üreten": `fetchUretenAdlari`, `uretenAd`, listede "Üreten: …" satırı, `ureten` mesaj anahtarı, vitrin
    fikstürü. Tarih ve tür durur.
  - Veri paketi: okul paketinde `SAGLIK_MEDICATION_LOGS`'a `given_by_name` (seçim + kolon, `given_by`'dan sonra),
    `MALI_PAYMENTS`'a `received_by_name` (seçim + kolon, `method`'dan sonra); başlıklar K-Y5-18 (a). Çocuk
    paketinde altı kopya sayfadan sekiz hesap numarası kolonu çıkar: `rizalar.granted_by` ·
    `kvkkTalepleri.resolved_by` · `gorusmeNotlari.created_by` · `ilacKayitlari.given_by` ·
    `mazeretler.requested_by`, `resolved_by` · `evraklar.onaylayan`, `updated_by` — kolon tanımından VE o sayfanın
    seçim metninden; okul paketinin aynı sayfaları DEĞİŞMEZ. Çocuk paketinin ilaç sayfası `given_by_name` taşır.
    Kapaktaki "İndiren" ve personel paketi değişmez.
  - Arayüze yeni metin: yalnız iki kolon başlığı.
- **F13 — Liste dışı test dosyası (önceden onaylı istisna, Y5-1 F8 kalıbı):** bir paket kendi değiştirdiği tipi
  fikstüründe taşıyan ya da kaldırdığı nesneyi sınayan, listede olmayan bir test dosyasıyla (`apps/web/tests/**`,
  `supabase/tests/**`) karşılaşırsa durmaz; yalnız o fikstür alanını / iddiayı uyarlar ya da siler ve raporda
  dosyayı, değişikliği, gerekçeyi yazar. Dosya başka paketin listesindeyse DOKUNMAZ, raporlar. Liste dışı kaynak,
  migration, sunucu programı, e2e ya da belge için kural değişmez: DUR ve sor. Sayım bekçilerinde (dosya sayısı
  tabanı) 2026-11-18 istisnası geçerlidir: yalnız sayı + bir tarihçe cümlesi, lider izniyle.
- **F14 — Bu koşuda DOKUNULMAZ:** `given_by`, `received_by` ve öbür `_by` kolonları · `audit_log` ve işlem
  kayıtlarındaki "Kişi" kolonu (A9) · okul paketi kapağındaki "İndiren" (A10) · günlük rapor, bülten, görüşme notu
  (ad alanı EKLENMEZ — K-Y5-3) · `supabase/functions/manage-fees/**`, `document-pdf/index.ts`, `metin.ts` ·
  devamsızlık yazısının ekrandaki önizlemesi ve şablon metinleri · `hooks/use-organization.tsx` · onboarding şeması
  · `apps/web/e2e/**` · hukuki metinler · tasarım token'ları · yaşayan gövdelerdeki öbür bayat yorumlar ve ölü
  `createdBy` okumaları (Y5-7).
- **F15 — Belgeler (P2):** Y5-3b P4 kalıbı — canlı anlatıma tarihli not, anlatım yeniden yazılmaz.

## Silme listesi (birebir; onayla birlikte silinir)

- **Dosya:** yok.
- **Veritabanı:** `log_medication(uuid, uuid, text, text)` imzası (beş parametreli hâliyle yeniden yaratılır).
- **Kod blokları:** `resolveMudurAdi` (sunucu programı) · `fetchProfileNames` (ilaç) · `leave/api.ts` içindeki
  profil adı sorgusu ve `resolvedByName` · `fetchUretenAdlari` ve `uretenAd` · `yazdiran` alanı / prop'u ve
  `YazdirmaAltBilgi`'deki satırı · mesaj anahtarları `UI_METIN.yazdirma.yazdiran`, `LEAVE_METIN` `kararVerenEtiket`
  ve `kolonlar.kararVeren`, belge mesajlarındaki `ureten` · çocuk paketindeki sekiz kolon tanımı · bunları sınayan
  test iddiaları (rapor edilerek).
- **Yeni dosya (4):** `supabase/migrations/20261212100000_y5_hazirlayan_alani.sql` ·
  `supabase/tests/database/148_y5_hazirlayan_alani.sql` · `apps/web/tests/functions/document-pdf-makbuz.test.ts` ·
  `apps/web/tests/features/fees/payment-sheet.test.tsx`.

## Paketler arası arayüz (önceden sabit)

- **Veritabanı adları:** `medication_logs.given_by_name` · `payments.received_by_name` ·
  `organizations.principal_name` (üçü `text`, boş olabilir).
- **RPC:** `log_medication` adlı parametreleri `p_org`, `p_child`, `p_medication`, `p_note`, `p_given_by_name` ·
  `record-payment` yükünde anahtar `received_by_name` (`string | null`) · `get_receipt_data` dönüşünde
  `odeme.alan_kisi` (`string`, boşken `''`) — anahtar adı ve tipi DEĞİŞMEZ.
- **TypeScript:** `IlacKaydiInput.givenByName` · `PaymentInput.receivedByName: string | null` ·
  `OrganizationSettingsInput.principalName` · `OrganizationDetails.principalName: string | null` ·
  `MedicationLogRow.givenByName: string | null` · `recentPayments[].receivedByName: string | null`.
- **P3 → P4 çapraz düzeltme (P4 yazar, dosya P4'ün):** `tests/routes/fees-index.test.tsx` içindeki "submit
  recordPayment TAM-OBJE payload çağırır" beklentisine `receivedByName: null` eklenir. Aynı dosyada ya da
  `tests/routes/fees-kart.test.tsx` içinde `PaymentInput` tipinde fikstür varsa aynı alan eklenir. P3 bu iki dosyaya
  dokunmaz; tahsilat alanının testlerini yeni `tests/features/fees/payment-sheet.test.tsx` dosyasına yazar.
- **Veritabanı sahipliği:** `db reset`, `test db` ve `pgtap-dosya-kos.js` YALNIZ P1. P2, P3, P4 veritabanı komutu
  koşmaz. Arada kalan durumda (P1 bitmeden) yeni kolonları seçen istemci sorguları yerel yığında hata verir — e2e ve
  tarayıcı turu dört paket bitince liderindir.
- **Dosya sınırı:** `supabase/migrations/**`, `supabase/seed.sql`, `supabase/tests/**` P1'in · `supabase/functions/**`,
  `apps/web/tests/functions/document-pdf-makbuz.test.ts` ve `teknik-mimari.md` P2'nin · `packages/**` P3'ün ·
  `apps/web/src/**` ve `apps/web/tests/**` içinde her dosya aşağıdaki listelere göre P3'ün ya da P4'ün.
- **Ara durumda beklenen kırmızı:** P4 `fees-index.test.tsx` beklentisini P3'ten önce güncellerse o test P3 bitene
  dek kırmızıdır; P3'ün tam `tsc` koşusu P4'ün yarım işinden hata verebilir. İki paket de raporlar, dokunmaz.
- **Her brief'e yazılır:** "bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın" · depo dosyası
  yalnız Edit aracıyla değişir (yeni dosya Write ile) — betikle toplu düzenleme, `git checkout` / `git restore` /
  `git stash` YOK · arka planda koşan test bitmeden tur kapatılmaz, rapor sonuçla aynı turda yazılır · commit, dal,
  push yok · `npm run build`, `npm install`, tam e2e yok · gizli değer hiçbir çıktıya yazılmaz · `graphify update`
  koşulmaz (lider koşar); kod sorusunda önce `graphify query` · yoruma satır numarası yazılmaz (G107) · arayüz
  metni yalnız i18n anahtarıyla.

## Paketler

### P1 — pgTAP, migration, tohum · efor `high` · veritabanı sahibi

**Yeni:** `supabase/migrations/20261212100000_y5_hazirlayan_alani.sql` (F1 … F6; başında geri alma yorumu: üç
kolonun düşürülmesi, iki hakkın geri alınması, üç işlevin önceki tanımını taşıyan migration adları, "kolon geri
eklenir ama içeriği geri gelmez" notu) · `supabase/tests/database/148_y5_hazirlayan_alani.sql` (F7).

**Değişir:** `supabase/tests/database/95_g40_grant_paritesi.sql` (F8) · `supabase/seed.sql` (F9).

**Sıra (bağlayıcı):** üç işlevin gövdesi (`pg_get_functiondef`), `proacl` / `proowner` / `prosecdef` / `provolatile`
/ `proconfig` değerleri ve üç tablonun kolon hakları scratchpad'e dökülür → 148 yazılır → migration YOKKEN koşulur
ve kırmızı görülür → migration ve tohum yazılır → `db reset` → 148 yeşil → dökümler yeniden alınır, karşılaştırılır.

**Kabul:**
1. Kırmızı kanıtı: migration dosyası yokken (ya da `npx -y supabase@2.122.0 db reset --version 20261211100000`
   sonrası) `node .claude/araclar/pgtap-dosya-kos.js supabase/tests/database/148_y5_hazirlayan_alani.sql` →
   başarısız (iddia kırığı ya da ilk yeni kolonda kesilme); çıktının son satırları raporda.
2. `npx -y supabase@2.122.0 db reset` → hatasız (tohum dahil). `npx -y supabase@2.122.0 test db` → `Result: PASS`,
   `Files=116`, `Tests=4952`; 148 `plan(34)` ile `ok`.
3. Katalog sayımı: public tablo **72**, politika **103**, storage politika **13**, işlev **178**, görünüm **2**
   (komut + çıktı raporda).
4. Yapı: `information_schema.columns` içinde üç kolon `text`, `is_nullable = YES`, `column_default` boş ·
   `pg_constraint` içinde üç CHECK adıyla var · `given_by` ve `received_by` hâlâ `not null`.
5. Haklar: `information_schema.column_privileges` — `authenticated` için `payments` `SELECT` kolonları tam 9 (önceki
   8 + `received_by_name`); `organizations` `UPDATE` kolonları tam 6; `anon` için üç tabloda 0 satır.
   `pg_policies` üç tabloda öncekiyle aynı (ad ve ifade).
6. İşlev karşılaştırması: üç işlev için önce / sonra `pg_get_functiondef` `diff` çıktısı raporda; fark yalnız F3 …
   F6'daki satırlardır. `record_payment` ve `get_receipt_data` için `proacl`, `proowner`, `prosecdef`,
   `provolatile`, `proconfig` öncekiyle aynı; `log_medication` için aynı beş değer önceki imzanınkiyle aynı (ACL
   küme olarak). `select count(*) from pg_proc where proname = 'log_medication'` → **1**.
7. Son-gövde taraması: public işlevlerin `pg_get_functiondef` çıktısında `log_medication(` çağıran başka işlev
   **0**; `get_receipt_data` gövdesinde `profiles` **0**; `record_payment` gövdesinde yorum dışı `not in (` **0**.
8. Migration: ilk yorum bloğu geri alma adımlarını taşır; dosyada `cascade` **0**; yorum dışı `not in (select`
   **0**; `grant` satırı tam 3 (F2'nin ikisi + F3), `revoke` satırı tam 1 (F3) — ölçüm deneyinde `service_role`
   için açık `grant` gerekmedi; gerekirse 4 ve raporda gerekçesi.
9. Tohum: `db reset` sonrası `organizations` içinde `principal_name = 'Demo Müdür'` **1** satır ·
   `medication_logs` içinde `given_by_name` dolu **1**, boş **2** · `payments` içinde `received_by_name` dolu **0**
   · üç tablonun satır sayıları öncekiyle aynı (3 / 1 / 1).
10. `git diff supabase/tests/database/95_g40_grant_paritesi.sql` → yalnız 9 numaralı iddianın beklenen listesi ve
    açıklama metni. `git diff --stat -- supabase/tests` → 95 + yeni 148 (F13 ile uyarlanan olursa raporda).
    `git diff -- supabase/tests | grep -cE "^\+.*\b(skip|todo)\("` → **0**.
11. `apps/web` içinde `npx vitest run tests/migration-not-in-guard.test.ts tests/shared/audit-actions.test.ts
    tests/shared/audit-katalog-dokuman-paritesi.test.ts tests/legal-sql-paritesi.test.ts
    tests/yas-grubu-sql-paritesi.test.ts tests/shared/fees.test.ts tests/shared/receipts.test.ts
    tests/abonelik-kalinti-bekcisi.test.ts tests/platform-kimlik-kalinti-bekcisi.test.ts
    tests/rol-kalinti-bekcisi.test.ts tests/satir-atif-bekcisi.test.ts` → hepsi geçer (migration ve tohum okuyan
    testler; `tests/shared/fees.test.ts` P3'ün dosyasıdır — P3'ün yarım işinden kırmızıysa raporlanır, dokunulmaz).

### P2 — Sunucu programları ve belge notları · efor `medium`

**Yeni:** `apps/web/tests/functions/document-pdf-makbuz.test.ts`.

**Değişir:** `supabase/functions/document-pdf/makbuz.ts` · `supabase/functions/manage-attendance-alerts/index.ts`
(F10) · `teknik-mimari.md` (F15).

**Yeni test (ÖNCE kırmızı):** `cizMakbuz`, çağrıları kaydeden sahte bir yazıcıyla çağrılır (ithal emsali:
`tests/functions/document-pdf-sekil.test.ts`, `document-pdf-metin-paritesi.test.ts`). Üç test: (i) `alan_kisi =
'Ayşe Yılmaz'` → `keyValue` "Tahsil eden" etiketiyle ve bu değerle bir kez çağrılır · (ii) `alan_kisi = ''` →
"Tahsil eden" etiketli çağrı YOK, "Kalan" satırı var · (iii) `alan_kisi = '   '` → (ii) ile aynı. Etiket
`EF_METIN.makbuz.alanKisi` üzerinden okunur. `cizMakbuz` vitest'te ithal edilemiyorsa DUR ve lidere sor.

**Belge işi:** `grep -nE "given_by|received_by|Yazdıran|yazdiran|resolveMudurAdi|Müdür Adı|Karar veren|Üreten|fetchProfileNames|Tahsil eden|imzaYetkiliAdi|log_medication|get_receipt_data|record_payment" teknik-mimari.md`
çıktısındaki her eşleşme (bugün 18) için karar: (a) canlı anlatım → bölüm ya da paragraf başına, dosyadaki mevcut
not kalıbıyla (`> **Y5-6 (2026-12-08):** …`) tarihli not; anlatım yeniden YAZILMAZ (tam yeniden yazım Y10) · (b)
zaten "kaldırıldı / tarihçe" notu altında → dokunma · (c) §19 Karar Kaydı satırı → dokunma. Notlar şunları söyler:
üç ad alanı ve kolon adları · makbuz, resmî yazı ve devamsızlık yazısı adı bu alanlardan okur, boşsa ad çizilmez ·
`log_medication` beş parametreli · `get_receipt_data` hesabın adını döndürmez · "Karar veren", "Üreten", "Yazdıran"
ve çocuk paketindeki hesap numarası kolonları kalktı.

**Kabul:**
1. Kırmızı kanıtı: yeni test dosyası `makbuz.ts` değişmeden koşulur → (ii) ve (iii) BAŞARISIZ; çıktı raporda.
2. `apps/web` içinde `npx vitest run tests/functions/document-pdf-makbuz.test.ts
   tests/functions/document-pdf-metin-paritesi.test.ts tests/functions/document-pdf-sekil.test.ts
   tests/features/attendance-alerts-messages.test.ts tests/shared/attendance-alerts.test.ts
   tests/ef-cors-guard.test.ts tests/satir-atif-bekcisi.test.ts tests/shared/audit-katalog-dokuman-paritesi.test.ts`
   → hepsi geçer.
3. Depo kökünde `npx -y deno@2.9.6 check supabase/functions/document-pdf/index.ts
   supabase/functions/manage-attendance-alerts/index.ts` → çıkış 0 (`PIPESTATUS[0]` ile ölçülür).
4. `git grep -nE "resolveMudurAdi" -- supabase/functions apps/web` → **0** satır ·
   `git grep -nE "from\('profiles'\)" -- supabase/functions` → **0** satır ·
   `git grep -n "principal_name" -- supabase/functions/manage-attendance-alerts/index.ts` → en az 1 satır.
5. `git diff --stat -- supabase/functions` → yalnız iki dosya. `git diff supabase/functions/document-pdf/makbuz.ts`
   yalnız ödeme bölümündeki satırları gösterir; `git diff supabase/functions/manage-attendance-alerts/index.ts`
   yalnız `resolveMudurAdi`, okul seçimi, ad ataması ve `signatureBoxes` satırlarını (raporda fark özeti).
6. Belge rapor tablosu: her eşleşme için satırın başlığı, karar (a / b / c) ve yapılan değişiklik.
   `node .claude/araclar/tablo-tara.js teknik-mimari.md` → §19 dışı üç sayaç 0. `git diff --stat teknik-mimari.md`
   yalnız ekleme / not düzeltmesi gösterir; silinen anlatım paragrafı yok.
7. `apps/web` içinde `npx tsc --noEmit` → çıkış 0 (başka paketin yarım işinden gelen hata raporlanır, dokunulmaz).

### P3 — Formlar ve ekranlar ("hazırlayan" alanları) · efor `high` · `frontend-design` becerisi devrede

**Yeni:** `apps/web/tests/features/fees/payment-sheet.test.tsx`.

**Değişir (kaynak; 14 dosya):**
- `packages/shared/src/medication.ts` · `packages/shared/src/fees.ts` · `packages/shared/src/settings.ts`
- `apps/web/src/features/medication/api.ts` · `…/medication/components/ilac-kayitlari.tsx` ·
  `…/medication/messages.ts`
- `apps/web/src/features/fees/api.ts` · `…/fees/components/payment-sheet.tsx` · `…/fees/messages.ts`
- `apps/web/src/features/settings/api.ts` · `…/settings/messages.ts` · `apps/web/src/routes/settings/okul/bilgiler.tsx`
- `apps/web/src/features/official-letter/components/resmi-yazi-modal.tsx` · `…/official-letter/components/belge-govde.tsx`

**Değişir (vitest; `apps/web/tests/` altında, 11 dosya):** `shared/medication.test.ts` · `shared/fees.test.ts` ·
`shared/settings.test.ts` · `features/medication-api.test.ts` · `features/fees-api.test.ts` ·
`features/settings-api.test.ts` · `features/resmi-yazi.test.tsx` · `routes/health.test.tsx` ·
`routes/settings-organization.test.tsx` · `routes/children-detail.test.tsx` · `routes/children-detail-kart.test.tsx`
(son ikisi yalnız `recentPayments` fikstür alanı).

**Testler (ÖNCE kırmızı; Review Focus 5).** En az şunlar yazılır ve uygulama değişmeden kırmızı görülür:
- Şemalar: üç alan için — 120 karakter geçer, 121 reddedilir ve ileti K-Y5-18 (a) metnidir; boş / yalnız boşluk
  kabul edilir.
- İlaç: form "İlacı veren" dolu gönderilince `logMedication` beşinci argümanla adı alır; boşken `null` alır ·
  `logMedication` RPC'yi `p_given_by_name` ile çağırır · listede `givenByName` doluyken "Veren: Ayşe Öğretmen"
  görünür, `null` iken "Veren" metni HİÇ yoktur.
- Tahsilat (`payment-sheet.test.tsx`): alan doluyken `recordPayment` `receivedByName: 'Ayşe Yılmaz'` ile, boşken
  `receivedByName: null` ile çağrılır · `recordPayment` yükünde `received_by_name` anahtarı vardır · `fetchChildFees`
  seçim metni `received_by_name` içerir.
- Okul müdürü: alan mevcut değerle dolar; kaydedince `updateOrganization` `principalName` ile çağrılır; boş değer
  veritabanına `null` gider (`settings-api.test.ts`).
- Resmî yazı (`resmi-yazi.test.tsx`): müdür adı doluyken Öğrenci Kayıt Formu imza bloğunda ad görünür · boşken ad
  satırı yoktur, `—` de `undefined` de yazılmaz, "Yetkili İmza" durur · Aidat Makbuzu'nda son ödemenin
  `receivedByName` değeri görünür; boşken ad satırı yoktur ve müdür adı onun yerine YAZILMAZ · oturumdaki hesabın
  adı (test sahtesinde ayırt edici bir değer) dört türün hiçbirinde görünmez.

**Kabul (`apps/web` içinde):**
1. Kırmızı kanıtı: yukarıdaki yeni testler uygulama değişmeden koşulur ve başarısız görülür (dosya başına özet
   raporda).
2. `npx tsc --noEmit` → çıkış 0 (P4'ün yarım işinden gelen hata raporlanır, dokunulmaz).
3. `npx vitest run tests/shared/medication.test.ts tests/shared/fees.test.ts tests/shared/settings.test.ts
   tests/features/medication-api.test.ts tests/features/fees-api.test.ts tests/features/settings-api.test.ts
   tests/features/resmi-yazi.test.tsx tests/features/fees/payment-sheet.test.tsx tests/routes/health.test.tsx
   tests/routes/settings-organization.test.tsx tests/routes/children-detail.test.tsx
   tests/routes/children-detail-kart.test.tsx tests/design-guard.test.ts tests/turkce-yerel-guard.test.ts
   tests/satir-atif-bekcisi.test.ts tests/rol-kalinti-bekcisi.test.ts` → hepsi geçer.
4. `npx vitest run` (tam, arka planda; çıkış kodu dosyaya) → P3 dosyalarından gelen kırmızı **0**; başka paketin
   yarım işinden gelen kırmızı dosya dosya raporlanır.
5. `npm run lint` → hata 0.
6. `git grep -nE "fetchProfileNames|given_by\b" -- apps/web/src/features/medication` → **0** satır ·
   `git grep -n "useProfile" -- apps/web/src/features/official-letter` → **0** satır ·
   `git grep -nE "imzaYetkiliAdi = .*'—'" -- apps/web/src` → **0** satır.
7. `git diff --stat -- apps/web/src/hooks packages/shared/src/onboarding.ts` → boş (F11; hiçbir paketin dosyası
   değil). P4'ün dosyalarına (`routes/fees/index.tsx`, `tests/routes/fees-index.test.tsx`,
   `tests/routes/fees-kart.test.tsx` dahil) dokunulmadığı raporda beyan edilir; sahipliği lider ölçer.
8. Raporda: üç formda alanın yeri ve kullanılan `components/ui/` parçaları · eklenen mesaj anahtarlarının tam
   listesi (K-Y5-18 (a) metinleriyle birebir) · üç ekran durumunun (yükleniyor / boş / hata) korunduğu · resmî yazı
   penceresinde yeni sorgunun yükleniyor ve hata durumlarında pencerenin ne gösterdiği · silinen ya da çevrilen her
   test, gerekçesiyle · F13 ile dokunulan liste dışı test dosyası varsa dosya dosya.

### P4 — "Gösterme" kalemleri ve veri paketi · efor `medium`

**Değişir (kaynak; 43 dosya):**
- "Yazdıran" (34): `apps/web/src/lib/disa-aktarim.ts` · `apps/web/src/components/ui/` altında
  `disa-aktar-menusu.tsx`, `yazdirma-tablosu.tsx`, `yazdirma-anteti.tsx`, `messages.ts` · `apps/web/src/features/`
  altında `absence`, `attendance`, `calendar`, `children`, `classes`, `fees`, `finance`, `guardians`, `leave`,
  `meeting-notes`, `staff-members`, `summaries`, `transport` klasörlerinin `disa-aktarim.ts` dosyaları (13) ·
  `features/classes/components/telefon-listesi-modal.tsx` · `apps/web/src/routes/` altında
  `attendance/excuses.tsx`, `attendance/history.tsx`, `calendar/index.tsx`, `children/index.tsx`,
  `classes/detail.tsx`, `fees/index.tsx`, `finance/analytics.tsx`, `guardians.tsx`, `leave/index.tsx`,
  `meeting-notes/index.tsx`, `ozet/ogretmen.tsx`, `ozet/veli.tsx`, `staff/index.tsx`, `transport/index.tsx` (14) ·
  `routes/dev/showcase/disa-aktar-section.tsx`
- "Karar veren" (3; `leave/disa-aktarim.ts` yukarıda sayıldı): `features/leave/api.ts` ·
  `features/leave/components/izin-listesi.tsx` · `features/leave/messages.ts`
- "Üreten" (4): `features/documents/api.ts` · `features/documents/components/uretilen-belgeler.tsx` ·
  `features/documents/messages.ts` · `routes/dev/showcase/kayit-formu-section.tsx`
- Veri paketi (2): `features/data-export/paketler.ts` · `features/data-export/messages.ts`

**Değişir (vitest; `apps/web/tests/` altında, 35 dosya):**
- "Yazdıran" taşıyan 31 dosya: `features/attendance-disa-aktarim.test.ts` · `features/calendar-disa-aktarim.test.ts`
  · `features/children/disa-aktarim.test.ts` · `features/classes-disa-aktarim.test.ts` ·
  `features/classes/telefon-listesi-modal.test.tsx` · `features/fees-disa-aktarim.test.ts` ·
  `features/finance-disa-aktarim.test.ts` · `features/guardians/disa-aktarim.test.ts` ·
  `features/leave-disa-aktarim.test.ts` · `features/staff-disa-aktarim.test.ts` ·
  `features/summaries-disa-aktarim.test.ts` · `features/summaries/ogretmen-ozet-tablosu-kart.test.tsx` ·
  `features/transport-disa-aktarim.test.ts` · `routes/attendance-history.test.tsx` · `routes/calendar.test.tsx` ·
  `routes/children-kart.test.tsx` · `routes/children-list.test.tsx` · `routes/classes-detail.test.tsx` ·
  `routes/fees-index.test.tsx` · `routes/fees-kart.test.tsx` · `routes/finance-analytics-kart.test.tsx` ·
  `routes/finance-analytics.test.tsx` · `routes/guardians.test.tsx` · `routes/leave.test.tsx` ·
  `routes/ozet-ogretmen.test.tsx` · `routes/ozet-veli.test.tsx` · `routes/staff-vurgu-tekrar.test.tsx` ·
  `routes/staff.test.tsx` · `routes/transport.test.tsx` · `ui/yazdirma-anteti.test.tsx` ·
  `ui/yazdirma-tablosu.test.tsx`
- Ek 4: `features/documents-api.test.ts` · `features/uretilen-belgeler.test.tsx` ·
  `features/data-export-paketler.test.ts` · `features/data-export-api.test.ts`

**Testler.** Kalkan gösterimi "görünür" diye sınayan iddia aynı yerde "görünmez" iddiasına çevrilir (silinip
geçilmez): altbilgide "Yazdıran" metni yok ve tarih duruyor · izin satırında "Karar:" yok · izin dışa aktarmasında
"Karar Veren" başlığı yok · evrak satırında "Üreten" yok. Veri paketi için yeni iddialar (ÖNCE kırmızı): çocuk
paketinin altı sayfasında sekiz kolon anahtarının HİÇBİRİ yok ve seçim metinlerinde de yok · çocuk paketinin ilaç
sayfasında `given_by_name` var · okul paketinin aynı altı sayfasında sekiz kolon DURUYOR · okul paketinde
`given_by_name` ve `received_by_name` kolonları ve başlıkları var.

**Kabul (`apps/web` içinde):**
1. `npx tsc --noEmit` → çıkış 0 (P3'ün yarım işinden gelen hata raporlanır, dokunulmaz).
2. `npx vitest run tests/ui/yazdirma-anteti.test.tsx tests/ui/yazdirma-tablosu.test.tsx
   tests/features/leave-disa-aktarim.test.ts tests/routes/leave.test.tsx tests/routes/staff.test.tsx
   tests/features/documents-api.test.ts tests/features/uretilen-belgeler.test.tsx
   tests/features/data-export-paketler.test.ts tests/features/data-export-api.test.ts
   tests/features/classes/telefon-listesi-modal.test.tsx tests/routes/classes-detail.test.tsx
   tests/design-guard.test.ts tests/satir-atif-bekcisi.test.ts tests/rol-kalinti-bekcisi.test.ts` → hepsi geçer.
3. `npx vitest run` (tam, arka planda; çıkış kodu dosyaya) → P4 dosyalarından gelen kırmızı yalnız
   `routes/fees-index.test.tsx` içindeki tahsilat yükü testi olabilir (P3 bitmemişse); başka kırmızı dosya dosya
   raporlanır.
4. `npm run lint` → hata 0.
5. `git grep -nE "yazdiran|Yazdıran" -- apps/web/src apps/web/tests packages` → **0** satır.
6. `git grep -nE "resolvedByName|kararVeren|fetchUretenAdlari|uretenAd" -- apps/web/src apps/web/tests packages` →
   **0** satır · `git grep -nE "from\('profiles'\)" -- apps/web/src/features/leave apps/web/src/features/documents`
   → **0** satır.
7. `git grep -n "receivedByName: null" -- apps/web/tests/routes/fees-index.test.tsx` → en az 1 satır (çapraz
   düzeltme).
8. P3'ün dosyalarına (`features/medication/**`, `features/official-letter/**`, `features/settings/**`,
   `features/fees/api.ts`, `features/fees/components/payment-sheet.tsx`, `packages/**`) dokunulmadığı raporda beyan
   edilir (klasör paylaşıldığı için `git diff` öbür paketin işini de gösterir; sahipliği lider ölçer).
9. Raporda: 14 rota için `useProfile` / `fullName` kararı (çıktı / kaldı, gerekçesi) · çevrilen ve silinen her
   test, gerekçesiyle · çocuk paketinde kolonların nasıl çıkarıldığı (kolon tanımı + seçim metni) ve okul
   paketinin değişmediğinin kanıtı · eklenen mesaj anahtarı tam 2 (kolon başlıkları), silinen mesaj anahtarları
   listesi · kullanıcısı kalmayıp silinmeyen, önceden var olan ölü kod (örnek: veri paketi başlıklarındaki
   kullanılmayan `received_by`) "Kapsam dışı bulgular"da.

## Review Focus (bu koşuya özgü)

1. **Boş alan çıktıyı bozar** (makbuzda boş "Tahsil eden:" etiketi, imza bloğunda `—` ya da `undefined`, yazı
   gövdesinde ham `[Müdür Adı]`) → P2 makbuz testleri (ii, iii) · P3 resmî yazı testleri · 148 (d) · tarayıcı turu:
   boş ve dolu durumda dört resmî yazı türü, makbuz PDF'i, devamsızlık yazısı PDF'i.
2. **Hesap adı arka kapıdan geri gelir** (alan boşken profil adına düşen bir `??` zinciri; makbuz işlevinde kalan
   `profiles` birleşimi) → 148 (d) üçüncü iddia · P3 "oturumdaki hesabın adı hiçbir türde görünmez" testi · lider
   ölçümü: `from('profiles')` okuyan yer `apps/web/src` 3, `supabase/functions` 0.
3. **Yeni kolon istemciden okunamaz ya da yazılamaz** (`payments` maskeli: hak unutulursa tahsilat listesi ve çocuk
   detayı `42501` verir; `organizations` kolon hakkı unutulursa Okul Bilgileri kaydı sessizce reddedilir) → 148 (a)
   hak iddiaları + (e) · P1 kabul 5 · `aidat-kalemler`, `aidat-belge` e2e ve Okul Bilgileri tarayıcı turu.
4. **`log_medication` çift imza ya da hak kaybı** (eski imza düşmezse PostgREST belirsiz çağrı hatası verir; G40
   üçlüsü unutulursa `anon` çağırabilir) → 148 (a) iki imza iddiası · P1 kabul 6 (`count = 1`, ACL aynı) ·
   `95_g40_grant_paritesi` · `saglik-kayit` e2e.
5. **Çocuk paketinden kolon çıkarırken okul paketi de daralır** (kopya sayfalar aynı nesneyi paylaşır) → P4 "okul
   paketinde sekiz kolon DURUYOR" iddiası · `disa-aktarim` e2e.
6. **Tahsilat yükü sözleşmesi iki pakette farklı yazılır** (`receivedByName` / `received_by_name`) → "Paketler arası
   arayüz" · P4 kabul 7 · lider tam vitest.

## Lider kabulü (koşu sonunda)

`git diff --name-only` paket dosya listelerine karşı ölçülür · her paketin kabul ölçütü tek tek yeniden koşulur ·
`npx -y supabase@2.122.0 db reset` → `test db` (`Result: PASS`, `Files=116`, `Tests=4952`) · katalog sayımı (72 /
103 / 13 / 178) · `apps/web` içinde `npx tsc --noEmit`, tam `npx vitest run` (399 dosya; test sayısı önce 7 146 →
sonra, fark gerekçeli), `npm run build`, `npm run check:bundle`, `npm run check:headers`, `npm run lint`,
`npm run ui:tara` · depo kökünde 16 sunucu programı için `npx -y deno@2.9.6 check` · `git grep -nE
"from\('profiles'\)" -- apps/web/src` tam 3 satır (`use-profile.ts`, `privacy/api.ts`, `settings/api.ts`) ·
`docker restart supabase_edge_runtime_anaokulu` sonra `db reset` ve tam e2e (30 spec, 57 test; özellikle
`aidat-belge`, `aidat-kalemler`, `saglik-kayit`, `uyarilar`, `disa-aktarim`) · gerçek tarayıcı turu, iki tema: ilaç
formu ve listesi (dolu / boş), tahsilat penceresi ve makbuz PDF'i (dolu / boş), Okul Bilgileri (kaydet, boşalt),
dört resmî yazı türü (müdür adı dolu / boş), devamsızlık yazısı PDF'i (dolu / boş), İzinler, evrak kartı, bir liste
çıktısı ve telefon listesi altbilgisi, çocuk ve okul veri paketi (Excel açılıp kolonlar okunur) · CLAUDE.md damga
satırı (`20261212100000`) · `graphify update .` · Y5-5b kartına commit kimliği `9893663b` (yazılı; doğrulanır) ·
aşama planına yedi düzeltme ve K-Y5-18 · `teknik-mimari.md` §19 satırı · 5 satırlık özet · commit yalnız kullanıcı
onayıyla (push Y5 aşama kapanışında).

## Koşu kaydı (lider)

- **2026-12-08 — kart yazıldı.** Lider kimliği `claude-fable-5-2`, efor `high` (`get_session`). Taban HEAD
  `9893663b`, çalışma ağacı temiz; katalog 72 / 103 / 13 / 178; son damga `20261211100000`. Ölçüm deneyi koşuldu ve
  `db reset` ile geri alındı (Kanıt tablosunun son satırı). Onay bekleniyor; onaydan önce alt oturum açılmaz.
- **2026-12-08 — onay ve dağıtım.** Kullanıcı onayı: "Onay, paketleri aç" (kart + K-Y5-18 (a) + yedi plan
  düzeltmesi). Açılış öncesi ölçüm: dal `dev`, HEAD `9893663b`, çalışma ağacında yalnız bu kart (izlenmeyen).
  Dört paket tek evrede, aynı anda açıldı (`start_session`, `user_asked`, `fresh`, `wake_when_done`; ortak klasör):
  - P1 `y56-p1-db` — `local_b80d55da-57d0-4773-aff6-6e2435725e15` — `claude-opus-5-5`, efor `high`
  - P2 `y56-p2-ef-belge` — `local_f31155d8-1957-4709-a513-b576237ca1cf` — `claude-opus-5-5`, efor `medium`
  - P3 `y56-p3-formlar` — `local_fe24d170-b0a9-4ab9-8052-fb7ea6d2dc9f` — `claude-opus-5-5`, efor `high`
  - P4 `y56-p4-gosterme` — `local_1e9c87c2-2b87-4463-91b2-a76833ced231` — `claude-opus-5-5`, efor `medium`

  Model ve efor dördünde `get_session` ile doğrulandı. Brief notu (P4): kabul 5 ve 6 test klasöründe de sıfır
  eşleşme istediği için "görünmez" iddiaları kalkan dizeyi test dosyasında bırakmayacak biçimde yazılır; işçi
  seçtiği yolu raporlar. Geri gönderim sayacı: P1 0 · P2 0 · P3 0 · P4 0.
- **2026-12-08 — raporlar ve lider denetimi.** P1, P2, P3 raporla kapandı. P4 ilk turunu rapor yazmadan kapattı
  ("Tam vitest sonucunu bekliyorum" — brief kuralı ihlali, kod hatası değil); aynı oturuma yönlendirme mesajı
  gitti, ikinci turda tam rapor geldi (kabul ölçütü geri gönderimi sayılmadı; sayaç 0 kaldı).
  - **Sahiplik:** `git status` 112 yol = paket listeleri 111 + bu kart; liste dışı dosya **0**. Listede olup
    değişmeyen tek dosya `tests/features/data-export-api.test.ts` (P4; değişiklik gerekmedi).
  - **Okunan farklar:** migration, 148, 95, tohum (P1) · iki sunucu programı, yeni makbuz testi, `teknik-mimari.md`
    10 not / +55 satır / silinen 0 (P2) · 14 kaynak dosyanın tamamı (P3) · veri paketi, izin, evrak, altbilgi ve
    `lib/disa-aktarim.ts` (P4). Bulgu: yok. Çocuk paketi kolonları başlığa göre süzülüyor; çıkarılan yedi başlığın
    sözlükte başka anahtarla çakışmadığı ölçüldü (her biri tek).
  - **Veritabanı (lider koştu):** `db reset` çıkış 0 · `test db` `Files=116, Tests=4952, Result: PASS` (148 ve 95
    `ok`) · katalog 72 / 103 / 13 / 178 / 2 · üç kolon `text`, boş olabilir, varsayılansız; üç CHECK adıyla var ·
    `payments` `SELECT` 9 kolon, `organizations` `UPDATE` 6 kolon, `anon` 0 · üç işlevin ACL'i `postgres`,
    `service_role`, `authenticated`; `log_medication` tek imza · `log_medication(` çağıran başka işlev 0 ·
    `get_receipt_data` gövdesinde `profiles` yok · migration: `cascade` 0, alt sorgulu `not in` 0, `grant` 3,
    `revoke` 1 · `invoices.location_id` `not null` (kampüs kapısının `not exists` çevirisi davranışı değiştirmez).
  - **Uygulama (lider koştu):** `tsc --noEmit` 0 · `npm run lint` 0 · tam vitest **399 dosya / 7 199 test**, çıkış
    0 (7 146'dan +53) · `npm run build` 0 · `check:bundle` 249,39 KB ≤ 296 KB · `check:headers` başarılı · `deno
    check` 16 program çıkış 0 · `from('profiles')` `apps/web/src` tam 3 (`use-profile.ts`, `privacy/api.ts`,
    `settings/api.ts`), `supabase/functions` 0 · `yazdiran|Yazdıran` 0 · `resolvedByName|kararVeren|
    fetchUretenAdlari|uretenAd` 0 · `tablo-tara` §19 dışı üç sayaç 0.
  - **Kart düzeltmesi (olgu hatası; kullanıcı 2026-12-08 "Onay, commit et" ile onayladı):** (i) tohumda ilaç kaydı 3 değil **2** satırdır
    (Kanıt tablosundaki "3 satır" taze olmayan yerel veritabanından ölçülmüştü) — P1 kabul 9 "dolu 1, boş 1; satır
    sayıları 1 / 2 / 1" olarak ölçüldü; F9'un amacı (dolu ve boş durum birlikte) karşılanıyor; tohuma iki `update`
    yazıldı (F9'daki "üç" sayısı tahsilatın dokunulmayan satırını da sayıyordu). (ii) P1 kabul 7'deki "`record_payment`
    gövdesinde yorum dışı `not in (` 0" ölçütü fazla geniş yazılmış: gövdede sabit listeli `v_method not in ('cash',
    'transfer','card')` yaşıyor ve F4 kapsamında değil; ölçülen ve geçen ölçüt alt sorgulu `not in (select` 0'dır.
  - **Lider kararı (P2):** yeni makbuz testi `makbuz.ts`'i yolu değişkenle veren dinamik ithalle alır (düz ithal
    `tsc`'yi `_shared/pdf-yazici.ts` üzerinden Deno'ya özgü `npm:` belirteçlerine götürüyordu). Kabul edildi; test
    dosyasında "yol kayarsa geçmesin" sigortası var.
- **2026-12-08 — e2e, arayüz taraması, tarayıcı turu (lider koştu).**
  - **e2e:** edge runtime yeniden başlatıldı → `db reset` → `npm run test:e2e` **57 passed** (30 spec, 3,3 dk), çıkış 0.
  - **`npm run ui:tara -- --base=http://localhost:4173`** (önizleme sunucusu `web-onizleme`): çıkış 0, 156 ölçüm (52
    rota × 375 / 768 / 1280), yatay taşma 0, h1≠1 0, kırpılan eylem 0, başlık atlaması 4 (Y5-5 ve Y5-5b kaydıyla
    aynı dört sayfa; bu koşu yeni atlama eklemedi).
  - **Tarayıcı turu** (önizleme sunucusu, kurucu hesabı, açık ve koyu tema; Playwright betiği scratchpad'de, giriş
    bilgisi e2e spec dosyasından çalışma anında okundu; tur verisi sonunda `db reset` ile silindi):
    - İlaç formu: "İlacı veren" alanı iki temada görünür; adlı kayıt listede "Veren: …" satırıyla, adsız kayıt o
      satır olmadan çıkıyor (tohum: bir dolu, bir boş; turda bir dolu, bir boş daha yazıldı — veritabanında doğrulandı).
    - Tahsilat penceresi: "Tahsil eden" alanı ve yardım metni iki temada görünür; adlı ve adsız tahsilat yazıldı
      (`payments.received_by_name` dolu / boş doğrulandı). Makbuz PDF'i indirilip okundu: adlıda "Tahsil eden:
      Mehmet Tur Tahsildar" satırı var, adsızda satır yok, yerleşim bozulmuyor.
    - Okul Bilgileri: "Okul müdürü" alanı tohum değerini gösteriyor; boşaltıp kaydedince kolon `null`; baş ve
      sondaki boşlukla yazılan ad kırpılmış kaydediliyor.
    - Resmî yazı penceresi, dört tür: müdür adı doluyken üç türde imza alanında ad var, boşken yalnız "Okul Müdürü /
      Yetkilisi" + "Yetkili İmza" kalıyor. Aidat Makbuzu türü adı son ödemenin "Tahsil eden" değerinden alıyor
      (dolu: ad görünür; taze tohumda tek ödeme adsız: ad satırı yok).
    - Devamsızlık yazısı PDF'i (iki uyarı tur için elle eklendi): müdür adı doluyken ad hem kapanışta hem imza
      kutusunda; boşken yalnız "Okul Müdürü" unvanı ve boş imza çizgisi.
    - İzinler: onaylanan izinde "Karar veren" satırı yok. Evrak kartı ("Üretilen Belgeler", dört belge): "Üreten"
      yok. Telefon listesi penceresi altbilgisi yalnız tarih; Öğrenciler ve sınıf sayfasının yazdırma görünümünde
      "Yazdıran" metni yok.
    - Veri paketleri indirilip `exceljs` ile okundu: çocuk paketinde (15 sayfa) yedi hesap kimliği başlığı 0 kez,
      "İlaç Kayıtları" sayfasında "İlacı Veren" kolonu dolu / boş değerleriyle var; okul paketinde (36 sayfa)
      "Tahsilatlar" sayfasında "Tahsil Eden", "İlaç Kayıtları" sayfasında "İlacı Veren" var, hesap kimliği
      kolonları duruyor (karar gereği yalnız çocuk paketinden çıkar).
  - **Turda görülemeyen:** yazdırma penceresinin kendisi (tarayıcının "Yazdır" iletişim kutusu) açılmadı; liste
    çıktısı altbilgisi yazdırma ortamı benzetimiyle ve birim testleriyle ölçüldü.
  - **Gözlem (hata değil, karar gerektirmez):** resmî yazı önizlemesinde müdür adı boşken sağ imza sütununda
    "Yetkili İmza" etiketi bir satır yukarıda duruyor (sol sütunda veli adı satırı var). Kart kararı "ad satırı
    koşullu"dur; hizalama istenirse ayrı küçük iş.
  - **Son durum:** yerel veritabanı taze tohumda (`db reset` çıkış 0; ödeme 1, ilaç 2, uyarı 0, üretilen belge 0) ·
    `graphify update .` koşuldu · sahiplik yeniden ölçüldü: liste dışı yalnız lider belgeleri (`CLAUDE.md`, aşama
    planı, bu kart) · aşama planına "Y5-6 sonrası taban" cümlesi, `teknik-mimari.md` §19'a Y5-6 satırı yazıldı.
  - **Commit:** kullanıcı 2026-12-08 "Onay, commit et" — tek yerel commit (iki kart düzeltmesi dahil). Commit
    kimliği `f1c16929` (Y5-7 commit'inde yazıldı). Push Y5 aşama kapanışında.
