# G26 — KVKK Bölüm 4: Rıza altyapısı kapanış denetim raporu

Tarih: 2026-08-17 · Dal: `feat/g26-kvkk-duzeltmeleri` (Görev 1-6 zaten yerel commit'lenmiş
uçta, taban `3b59118`) · Kart: `.superpowers/sdd/26-kvkk-riza/task-7-kart.md` (KESİN; yerel SDD defteri — repoya dahil değildir) ·
Kaynak denetim: `docs/audit/08-kvkk-envanteri.md` §5 bulgu #2/#7/#10/numarasız("A")/#3.

Bu kart **üç iş** yapar: (1) Görev 1-6 incelemelerinde biriken 11 mikro-düzeltme (M1-M11),
(2) bu kapanış raporu, (3) `teknik-mimari.md` eki. Bölüm 4'ün kendisi (rıza altyapısının
uygulanması) Görev 1-6'da zaten TAMAMLANDI — bu rapor onu değil, kapanış paketini denetler.

⚠ **Uyumluluk beyanı YOK.** Bu rapor "KVKK'ya uyumluyuz" demez; yalnız NE YAPILDIĞI + KANIT +
NE KALDIĞI'nı kaydeder.

---

## 1. Kart 4. maddesinin dört şartı × kanıt

Kaynak: `docs/gorev-kartlari/G26-kvkk-duzeltmeleri.md:34-40`.

| Şart | Kanıt (dosya:satır + koşulan komut çıktısı) |
|---|---|
| "consents tablosu: … metin sürümü, onay tarihi, **IP**, geri çekme tarihi" | `consents.ip inet` kolonu (`supabase/migrations/20260819100000_g26_riza_sema.sql:47`) + `set_consent`in GUC yazımı (`20260819110000_g26_riza_rpc.sql:124-140`) + pgTAP IP assert'leri: `22_consents.sql` test 59-66 (zincir/boş/bozuk-IP/bozuk-JSON fail-open) ve test 87 (M3, bu görevde eklendi — `ip` artık şekil bekçisinde) — bu oturumda **bizzat koşuldu**: `ok 87 - upsert_child_with_guardians: dogan satirin sekli set_consent yoluyla doganla AYNI (granted/channel/granted_by/text_version/revoked_at/ip)`. |
| "Rıza metninin **sürümü** tutulsun; metin değişirse **yeni rıza gerekir**" | `legal_texts` tablosu (org-bazlı, tip başına sürümlü, immutable — `20260819100000_g26_riza_sema.sql:59-84`) + aktif-sürüm okuma (`yayinlandi_at desc, id desc limit 1`) + **yeniden-onay** (açık satır sürümü aktif sürümden farklıysa AYNI transaction'da önce revoke, sonra grant — `20260819110000_g26_riza_rpc.sql:209-223`) + `get_stale_consents` (D3 fail-open çalışma listesi, `20260819140000_g26_riza_ui_rpc.sql:69-130`). pgTAP kanıtı: `22_consents.sql` test 67-80 (sürüm geçişi + stale liste) — bu oturumda koşuldu, tümü `ok`. |
| "Rıza **geri çekilebilir**; geri çekilince ilgili işlem dursun" | `set_consent`/`set_own_consent` revoke yolları (`revoked_at` doldurulur, yeni satır yazılmaz — `20260819110000_g26_riza_rpc.sql:280-310`, `20260819130000_g26_veli_riza.sql:249-280`) + mevcut foto/sağlık kapıları (`PhotoSection`/`HealthCard` `rizaVar=false` iken alanlar disabled, `manage-bulletin-photos`/`manage-media`/`get_child_health_summary`'nin kendi rıza kapıları — Görev 1-6 kapsamı, bu görevde DOKUNULMADI). |
| "**Kayıt/başvuru akışına** rıza adımı ekle" | `applications.consent_*` beş kolonu (`20260819120000_g26_basvuru_riza.sql:90-99`) + başvuru dialogu KVKK fieldset'i (`application-form-dialog.tsx`) + `enroll_application`'ın rıza taşıma bloğu (aynı dosya, satır 601-670: kayda dönüştürme anında `applications`'daki BEYAN `consents`'e TAŞINIR). |

---

## 2. Kabul kriteri kanıtı — "Rıza kayıtları sürümlü tutuluyor"

Sürüm-değişimi senaryosu — **bu oturumda `docker exec … psql` ile bizzat koşuldu** (bkz. §5
komut günlüğü), `22_consents.sql` test 73-77:

```
ok 73 - set_consent: surum degisikligi consents_tek_acik_uq ihlali OLMADAN tamamlanir (sira sartinin kaniti)
ok 74 - set_consent: surum degisikligi sonrasi TOPLAM 2 satir (tarihce korundu)
ok 75 - set_consent: acik satirin surumu artik v1.1-test
ok 76 - set_consent: eski satir (surumGecis1) revoked_at DOLU ama granted hala true (semantik korundu)
ok 77 - set_consent: surum degisikligi revoke audit'inde sebep=surum_degisikligi
```

Yani: **eski satır `revoked_at` dolu + `granted` hâlâ `true`** (76) · **yeni satır aktif
sürümle açık** (75) · **toplam 2 satır** (74) · **unique ihlali yok** (73, `consents_tek_acik_uq`
kısmi index'i ihlal edilmedi).

Aynı invaryant, **dört ayrı yazma yolunda TEK BİR fikstürle** `71_g26_dortlu_bekci.sql`da (M1,
bu görevde eklendi) doğrulandı — dördünün ürettiği satırın (organization_id/subject_type/
consent_type/granted/revoked_at/text_version) BİREBİR aynı şekilde olduğu, yalnız üç alanın
(`ip`/`channel`/`granted_at`) belgeli ve **kanıtlı biçimde farklı** olduğu (yalnız
`enroll_application` yolunda) — ayrıntı §5 ve M1 dökümü (§ aşağıda "M1 dökümü").

---

## 3. Kapanan G08 bulguları

| Bulgu | Durum |
|---|---|
| #2 (Kritik) aydınlatma metni gösterilmiyor | **ALTYAPI YARISI KAPANDI** — yayımlama akışı (`/settings/privacy` → Hukuki Metinler) + gösterim mekanizması (`HukukiMetinModal`, 4 ekranda "Metni Oku" bağlantısı — bu görevde M2 ile 4. kopya eklendi, aşağıda) VAR; **metnin KENDİSİ 🔒 hukukçu girdisi gerektirir** (§5 madde 1). |
| #7 (Orta) veli rızayı kendisi veremiyor | **KAPANDI** (`set_own_consent` RPC'si + veli portalı KVKK kartındaki onay/geri-çekme butonları, Görev 4). |
| #10 (Orta) `text_version` değişince yeniden onay yok | **KAPANDI** (§2'deki sürüm-geçişi senaryosu). |
| numarasız (G08 raporunun "(A) EN KRİTİK"i) `photo_consent` çift kaynak | **KAPANDI** (`upsert_child_with_guardians` artık `consents`'e de yazar, Görev 2 — pgTAP `22_consents.sql` test 84-93 "Çift-kaynak kapandı" bölümü). |
| #3 (Yüksek) Gemini'ye filtresiz kişisel veri | **KAPANDI** (Görev 6 — ad→belirteç + redaksiyon, `packages/shared/src/redaksiyon.ts`) + **B3 kalan riski** belgelendi (§4 aşağıda). |

---

## 4. Karar kayıtları

**D3 — eski sürümlü rızalar geçerli kalır (fail-open çalışma listesi).** `get_stale_consents`
hiçbir rızayı otomatik kapatmaz/geçersiz saymaz; yalnız "yeniden onay bekleyenler" ÇALIŞMA
LİSTESİDİR (`20260819140000_g26_riza_ui_rpc.sql:57-59`, `docs/plans/26-kvkk-riza.md:283`).
Sert kapama operasyonu durdurur — bu, hukukçu talimatıyla ayrı bir karardır, bu görevin işi
DEĞİL.

**D4 — hukuki metin org-bazlı, platform-genel DEĞİL.** Her okul kendi veri sorumlusudur;
taslak metni owner kendi `/settings/privacy` ekranından yapıştırır. Platform-genel tek metin
çok-kiracılık doktrinine aykırı düşerdi (`docs/plans/26-kvkk-riza.md:284`).

**D5 — kâğıt kanalda IP, bu RPC hep 'panel', pratik karşılığı yok.** `set_consent`/
`upsert_child_with_guardians`/`set_own_consent` kanalı hep `'panel'` yazar (kâğıt kanıt YALNIZ
`enroll_application`'ın `applications.consent_channel`'dan taşıdığı değerdir) — kâğıt formu
dolduran personelin IP'si veli'nin IP'si DEĞİLDİR, bu üç RPC'de "kâğıt + IP" kombinasyonu hiç
oluşmaz (`docs/plans/26-kvkk-riza.md:285`).

**D6 — başvuru fieldset'i + enroll taşıması.** Başvuru dialoguna KVKK fieldset'i (üç onay
kutusu + kanal) eklendi; `enroll_application` kayda dönüştürme anında bu BEYANI `consents`'e
taşır (Görev 3, `20260819120000_g26_basvuru_riza.sql`).

**D7 — #9 (sınıf-geneli medya "beyan" yolu, Orta) KAPSAM DIŞI.** `manage-media`'nın beyan
alternatifi G23'te bilinçli fark olarak belgeli, bu görevin/Bölüm 4'ün kapsamı dışında
bırakıldı — dokunulmadı.

**R6 — XFF sınır beyanı (aynen bu içerikle):** `consents.ip`, PostgREST `request.headers`
GUC'undaki `x-forwarded-for` zincirinin **ilk** değeridir. XFF standart davranışı
**append**'tir; istemci kendi `X-Forwarded-For` başlığını gönderebiliyorsa ilk değer
**sahtelenebilir**. `ip` bir **kanıt zenginleştirmesidir, erişim kontrolü değildir** — yetkiyi
`role_can` + RLS verir, işlemin otoritatif faili `granted_by = auth.uid()`'dir.
🔒 Kullanıcı adımı: Supabase edge'inin XFF'i **üzerine mi yazdığı yoksa eklediği mi** teyit
edilmeli; ekliyorsa `ip`'nin kanıt değeri sınırlıdır.

**R7 — silinmiş öznenin rızası çalışma listesinden düşer, satırdan DEĞİL.**
`get_stale_consents` artık silinmiş özneyi (children.deleted_at/guardians.deleted_at dolu)
çalışma listesinde göstermez (Görev 5 — `20260819140000_g26_riza_ui_rpc.sql:11-22`); rıza
satırının KENDİSİ silinmez/değiştirilmez, yalnızca bu listeden düşer. pgTAP: `22_consents.sql`
test 94-103 (K4 çift — silinen/silinmeyen özne çifti + "satır hâlâ duruyor" sigortası).

**R8 — aydınlatma öznesi `child`, guardian öznesine geçiş ayrı normalizasyon kartına
devredildi.** Görev 4 kararı (K2 sapması, Opus onaylı): veli `kvkk_aydinlatma` onayını da
`subject_type='child'` öznesine yazar — guardian öznesine geçiş üç yazarın (veli portalı
okuması + personel ekranı + Görev 3 taşıması) birden değişmesini gerektirirdi, dar kapsamın
dışında (`20260819130000_g26_veli_riza.sql:38-52`).

**R9 — dörtlü normatif bekçi (bu görevde eklendi, M1).** Bkz. §2 ve aşağıdaki "M1 dökümü".

**R10 — `save_application` UPDATE dalında `consent_at` artık ilgisiz her kaydetmede
yenilenmiyor.** Yalnız ÜÇ BAYRAK KÜMESİ (consent_kvkk_aydinlatma/photo/health_data)
değiştiyse `consent_at` yenilenir, aksi hâlde önceki değer KORUNUR (Fable R10 onayı — Görev 3
incelemesi Önemli-2 düzeltmesi, `18_kura_islem.sql` test 112-113 — bu oturumda koşuldu,
`ok 112`/`ok 113`).

**Görev 4 K1 — rıza rozeti terminolojisi (KULLANICI KARARI):** aynı kavram iki farklı
etiketle gösteriliyor — `components/ui/consent-badge.tsx:19-23` ("Rıza var / Geri çekildi /
Rıza yok", personel ekranları) ↔ `PARENT_PORTAL_METIN…rizalar.durum` ("Verildi / Geri
çekildi / Kayıt yok", veli ekranı). Farklı hedef kitle için farklı dil **kasıtlı da
olabilir**. Seçenekler: (a) olduğu gibi bırak, (b) veli dilini personel diline yaklaştır,
(c) ikisini `ConsentBadge`'de birleştir. **Karar kullanıcıda.**

**B3 — Türkçe ek kalan riski (Görev 6), somut örnekle:** `belirtecCoz`'ün ek-yutan regex'i
(`/\{\{COCUK\}\}('[\wçğıöşüÇĞİÖŞÜ]+)?/g`) **apostroflu** eki tamamen yutar →
`"{{COCUK}}'a bugün sordum"` → `"Ayşe bugün sordum"` ✅. **Ancak model apostrofsuz bir ek
yazarsa** (Türkçe yazım kuralına göre zaten yanlış ama modelin yapması mümkün — B3-1 yönergesi
bunu YASAKLAR, GARANTİ ETMEZ) regex ek grubunu yakalamaz ve ek ada yapışık kalır:

> `"{{COCUK}}nin defteri"` → **`"Ayşenin defteri"`** (doğrusu `"Ayşe'nin defteri"`)

⚠ Bu **SIZINTI DEĞİLDİR** — kişisel veri Gemini'ye yine gitmemiştir; bir **çıktı kalitesi**
kusurudur. Risk **kabul edilir ve belgelenir**.
🔒 Canlı duman maddesi: üç aksiyonun (gelişim raporu / aidat hatırlatma / resmî yazı)
çıktısında **ek uyumu gözle kontrol**.

---

## 5. 🔒 KULLANICI ADIMLARI

1. **Hukukçu metinleri** — aydınlatma + 2 açık rıza (foto/sağlık). ⚠ **Gemini alt-yüklenici
   cümlesi** aydınlatma metnine girmelidir (Google'a ad gitmiyor ama serbest metin gidiyor).
   Yayımlama akışı: `/settings/privacy` → "Hukuki Metinler" → ilgili türün "Metin İçeriği"ne
   yapıştır → "Sürüm Etiketi" (≤40, org+tür içinde tekil) → "Yeni Sürüm Yayınla". *(Tam
   adımlar Görev 5 raporu §9.2'de — oradan aynen taşınır.)*
2. **Google veri işleme yeri teyidi** (Gemini alt-yüklenici).
3. **Supabase edge XFF davranışı teyidi** (R6, §4).
4. **Canlı duman listesi** — en az:
   - sürüm yayımla → yeni rıza aktif sürümü alıyor mu
   - sürüm değiştir → eski satır kapanıyor + yeni açılıyor mu
   - veli portalından onay ver/geri çek (ConfirmDialog)
   - başvuru formunda 3 kutu + kanal → kayda dönüştür → `consents` satırları
   - "Metni Oku" modalı **4 ekranda** (child-form.tsx photoConsent + **health-card.tsx
     health_data [YENİ, M2]** + kvkk-karti.tsx + application-form-dialog.tsx)
   - **Görev 6:** chat'e TCKN/telefon/IBAN/e-posta yaz → Gemini yanıtında maskeli mi;
     gelişim raporu/aidat/resmî yazı çıktısında çocuk adı doğru geri yazılıyor mu + ek uyumu
5. **Push/PR kararı** (toplu push politikası — ajan push YAPMAZ).

---

## 6. Devir / açık maddeler

- **M10/M11:** M10 (hukuki-metin-modal.tsx yükleme-anı Skeleton) **YAPILDI** (aşağıda M10
  dökümü). M11 (seed.sql `legal_texts` satırları `btrim`'siz) **YAPILMADI** — kart açıkça
  "zorunlu değil" diyor, görsel etkisi yok (`whitespace-pre-wrap`), seed verisine dokunmanın
  faydası riskini karşılamadı.
- `anon`'un `legal_texts`'i okuyamaması — gelecek public başvuru portalı için (v1.1) dar bir
  RLS dalı gerekecek (G1 K4 karar kaydı).
- `deno check` yerelde koşulamadı (G21 dersi AYNEN, Deno kurulu değil) — EF (`gizle.ts`)
  doğrulaması `?raw` bekçileri (redaksiyon.test.ts) + `@shared` ikizinin GERÇEK vitest birim
  testleriyle yapıldı.
- `get_stale_consents` ad/soyad döndürmüyor (veri minimizasyonu, Görev 2 kararı) — ekran
  yalnız id gösterir.
- D7 (#9, sınıf-geneli medya "beyan" yolu) kapsam dışı (§4).
- MFA asimetrisi (K5, `20260819130000_g26_veli_riza.sql:54-64`) — gönüllü MFA kuran ve aal1
  oturumundaki bir veli `set_own_consent` ile rıza YAZABİLİR ama `consents`'i doğrudan
  PostgREST'ten OKUYAMAZ (G25'ten beri var, bu görevde DÜZELTİLMEDİ — kapsam dışı).
- **Bölüm 5'e (saklama/imha) BAŞLANMADI** — rapor onaylanana kadar DUR (kart §6 madde 3).

---

## 7. Kapsam dışı bulgular

Bu görev sırasında fark edilen ama **DÜZELTİLMEYEN** (kart kapsamı dışı) noktalar:

1. `packages/shared/src` ESLint kapsamı dışında (kökte `package.json`/eslint config yok,
   yalnız `apps/web`'in `tsc --noEmit`'i o dizini tip-denetler) — `redaksiyon.ts`/`mask.ts`
   dahil TÜM `packages/shared/src` dosyaları bu davranışa tabi; Görev 6'dan devreden,
   yeni bir açık DEĞİL.
2. §7.2c'nin `audit_log.action` kataloğu G21-G25 arasında eklenen `driver.*`/`child_
   guardian.court_document_updated`/`bulletin.*`/`attendance_alert.*`/`member.2fa_*`
   anahtarlarıyla senkron değil (Bölüm 3 raporunda da not düşülmüştü) — ayrı bir
   dokümantasyon-senkron görevi gerektirir, bu görev bunu KAPATMADI.
3. `children-form.test.tsx`'teki bilinen flaky (§0 kuralı) bu oturumun **tam koşusunda HİÇ
   tetiklenmedi** (188/188 dosya, 3257/3257 test yeşil, tek seferde) — flaky'nin kendisi
   düzeltilmedi (G22'ye ait, bu görevin kapsamı dışı), yalnız bu koşuda gözlemlenmedi.

---

## M1 dökümü — `71_g26_dortlu_bekci.sql` (R9)

**Fikstür özeti:** org A71 (owner `aaaaaa71…`, veli/parent `bbbbbb71…`) + org B71
(çapraz-kiracı, owner `cccccc71…`, hiçbir RPC B71'e karşı ÇAĞRILMADI — yalnız izolasyon
sigortası hedefi). `subscriptions` (trial/trialing, aktif) — `upsert_child_with_guardians`
CREATE dalının ve `enroll_application`'ın Kapı 2/3'ünün (abonelik_yok/ozellik_yok) önkoşulu.
TEK `legal_texts` satırı (`photo`, `v71-aktif`). Çocuklar: c1 (`set_consent` hedefi,
ÖNCEDEN açık) + c2 (`set_own_consent` hedefi, veliye `child_guardians` ile BAĞLI, ÖNCEDEN
açık) + upsert/enroll'un KENDİ RPC İÇİNDE yarattığı iki çocuk (isimden yakalandı). Kura
zinciri: `applications` (`status='placed'`, `consent_photo=true`, `consent_channel='paper'`,
`consent_at='2025-03-10 08:45:00+03'` SABİT damga) + `lotteries` (`status='approved'`) +
`lottery_results` (`outcome='placed'`).

**Bölüm-başına assert sayısı (`select plan(43)`):**

| Bölüm | Assert # | Adet |
|---|---|---|
| Sanity (4 RPC var mı) | 1-4 | 4 |
| Sigorta #0 (fikstür sonrası, çağrı öncesi) | 5-7 | 3 |
| Koşu (4 `lives_ok` + ara sigortalar) | 8-15 | 8 |
| K4 pozitif eş (5. yazma, health_data fallback) | 16-17 | 2 |
| ORTAK DEĞİŞMEZLER (organization_id/subject_type/consent_type/granted/revoked_at/text_version) | 18-23 | 6 |
| `consents_tek_acik_uq` ihlal yok (4 çocuk, TAM 1 açık satır) | 24-27 | 4 |
| `granted_by` (çağıranın auth.uid()'i) | 28-30 | 3 |
| `children.photo_consent` senkron kopya | 31-34 | 4 |
| BELGELİ İSTİSNALAR (ip/channel/granted_at) | 35-41 | 7 |
| K4 pozitif eşin değeri (`text_version='v0-taslak'`) | 42 | 1 |
| Çapraz-kiracı sigortası (final, superuser) | 43 | 1 |
| **Toplam** | | **43** |

**Üç belgeli istisnanın assert metinleri (yalnız `enroll_application` yolunda, POZİTİF
yazıldı):**

```
ok 36 - ISTISNA ip: enroll_application yolunda ip NULL OLMALI (personelin IP'si veri sahibinin degil)
ok 38 - ISTISNA channel: enroll_application yolunda channel = paper OLMALI (applications.consent_channel, kagit kanit ayrimi)
ok 40 - ISTISNA granted_at: enroll_application yolunda granted_at = applications.consent_at (SABIT damga) OLMALI, now() DEGIL
```

**K4 pozitif eşlerin nasıl kurulduğu:**
- `text_version` için: c1'e `health_data` tipiyle BEŞİNCİ bir `set_consent` çağrısı yapıldı
  (org A71'de `health_data` için `legal_texts` HİÇ yayımlanmadı) → `text_version='v0-taslak'`
  fallback'i döndü (test 42) — bu, dört ortak assert'in (`text_version='v71-aktif'`, test 23)
  **hardcode/tesadüf DEĞİL, GERÇEKTEN sürüme duyarlı** bir sorgudan geldiğini kanıtlar.
- `enroll_application`'ın `granted_at`i için: `ISTISNA granted_at` testi (41) enroll'un
  `granted_at`'inin transaction'ın `now()`'undan **gerçekten farklı** olduğunu ayrıca
  doğruladı (`isnt()`), tesadüfi eşitlik ihtimalini kapattı.

**⚠ Kendi geliştirme sürecimde yakalanıp düzeltilen iki hata (rapora önemli bulgu
olarak düşülür):**
1. **Temp-table yetki hatası:** `create temporary table t_dortlu/t_dortlu_child` ilk taslakta
   `set local role authenticated`'DAN ÖNCE (superuser/default rol altında) yaratılmıştı —
   `lives_ok`'un dinamik `EXECUTE`'u SECURITY INVOKER çalıştığından, çağıran rol
   (`authenticated`) KENDİ yaratmadığı bir geçici tabloya yazamadı ("permission denied for
   table t_dortlu"). Düzeltme: iki geçici tablo `set local role authenticated`'DAN SONRA
   yaratılacak şekilde taşındı.
2. **RLS-kapsamlı sayım hatası:** "4/4 sonrası sigorta" (test 15) ilk taslakta VELİ kimliğiyle
   (henüz owner'a dönülmeden) koşuyordu — `consents_guardian_select` RLS policy'si
   (`20260804220414_veli_portali_sema.sql:48`) veliye YALNIZ KENDİ çocuğunun satırını
   gösterdiğinden sayım "4" yerine "1" döndü. Düzeltme: sayım öncesi kimlik owner'a geri
   döndürüldü.
3. **`count(*)::int filter (...)` sözdizimi hatası:** Postgres'te cast operatörü `filter`
   yan tümcesinden ÖNCE bağlanır — doğru biçim `(count(*) filter (where …))::int`. On yerde
   düzeltildi.

---

## M2 dökümü — `health-card.tsx`'e "Metni Oku" bağlantısı

**Değişiklik:** `HealthConsentCheckbox` bileşenine (`apps/web/src/features/children/
components/health-card.tsx:58-130`) `child-form.tsx`'in Görev 5'te yazdığı kalıbın **birebir
4. kopyası** eklendi — `lazy(() => import('.../hukuki-metin-modal'))` + `Suspense` + `Button
variant="ghost" size="sm"` + `metinModalAcik` state, `consentType='health_data'`. Yalnız
checkbox GÖRÜNEN dalda (`childId !== null`) eklendi — `childId===null` (create modu, henüz
checkbox yok, yalnız bilgilendirici metin) dalına DOKUNULMADI (kapsam dar tutuldu).

**Hangi chunk'a düştüğü (build çıktısı doğrulandı):** `HealthConsentCheckbox` kodu
`form-Cvy8kKnc.js` (routes/children/form.tsx'in lazy chunk'ı) içinde kalıyor — `grep -o
health_data dist/assets/form-Cvy8kKnc.js` eşleşme buldu. `hukuki-metin-modal-jfDT1PMf.js`
AYRI, lazy bir chunk (dinamik `import()`) — `dist/assets/index-CG23CmiV.js` (giriş chunk'ı)
içinde NE `hukuki-metin-modal` NE `health_data` string'i geçiyor (doğrulandı, `grep`
eşleşmesi yok).

**Giriş ölçümü değişmedi:** `check:bundle` ÖNCESİ (Görev 6 ucu, task-6-report.md) **259.35 KB
/ boşluk 0.65 KB**; SONRASI (bu görev, tüm M1-M9 değişiklikleriyle birlikte) **259.34 KB /
boşluk 0.66 KB** — ölçüm gürültüsü düzeyinde (−0.01 KB), pratikte DEĞİŞİM YOK.

**Test:** `apps/web/tests/features/child-form.test.tsx`'in "ChildForm — Sağlık kartı" describe
bloğuna yeni bir `it` eklendi (childId="child-1" fikstürünü zaten kuran describe — mevcut
`fetchChildConsents`/`grantConsent`/`revokeConsent` mock'larına `fetchLegalTexts` eklendi).
Test, checkbox'ın YANINDAKİ "Metni Oku" butonunu `within()` ile SATIRA scope ederek buluyor
(ChildForm AYNI ANDA photoConsent'in KENDİ "Metni Oku" butonunu da render ettiğinden iki AYNI
etiketli buton var — `getByRole` scope'suz kullanılsaydı "found multiple elements" ile
patlardı, bu ayrım kendi geliştirme sürecimde bulunup `within(rizaSatiri)` ile çözüldü),
tıklayınca `health_data` türü için modalın açılıp doğru içeriği gösterdiğini doğruluyor.
Vitest tam koşusunda **yeşil** (188 dosya / 3257 test, aşağıdaki §Doğrulama).

---

## M3-M9 tek tek

**M3 — `22_consents.sql:731-736` (test 87) shape assert'ine `ip` eklendi.** `plan(103)`
**DEĞİŞMEDİ** (mevcut assert genişletildi, yeni assert eklenmedi). Beklenen değer `ip is null`
— o noktaya kadar en son `request.headers` GUC'u BOŞ STRING'e çekilmişti (satır 540), boş
string geçerli JSON değildir, `::jsonb` cast'i 22P02 fırlatır, `when others` yakalar →
`v_ip=null` (fail-open, `set_consent`in AYNI ikiz bloğuyla BİREBİR). Doğrulandı:
`ok 87 - upsert_child_with_guardians: dogan satirin sekli set_consent yoluyla doganla AYNI
(granted/channel/granted_by/text_version/revoked_at/ip)`.

**M4 — `18_kura_islem.sql`: `save_application`'ın KENDİ `consent_channel` kapısı için
negatif eklendi.** `plan(113)` → `plan(114)`. Yeni test dosyanın SONUNA eklendi (mevcut
40+ satırlık numaralı yorum zincirini kaydırmamak için) — `save_application`'a
`consent_channel:'faks'` ile çağrı, `throws_ok(…, 'P0001','gecersiz_girdi', …)`. Doğrulandı:
`ok 114 - save_application: gecersiz consent_channel (faks) RPC'nin KENDI kapisinda
reddedilir (DB CHECK'e ULASMADAN)`.

**M5 — `apps/web/src/features/privacy/reveal-api.ts:3-12` ölü sembol atfı düzeltildi.**
Yorum artık `ACTIVE_TEXT_VERSION`'ı (Görev 2'de kalkan sabit) İSİMLE anmıyor — "artık
kaldırılmış bir istemci-taraflı 'aktif metin sürümü' sabiti" diye paraphrase edildi.
**Kendi geliştirme sürecimde yakalanan bulgu:** ilk taslakta yorumun İÇİNDE hâlâ literal
`ACTIVE_TEXT_VERSION` string'i geçiyordu ("bu yorum ÖNCEDEN X'i anıyordu" açıklamasında) —
kapanış kontrol listesindeki `rg ACTIVE_TEXT_VERSION apps/web` → 0 eşleşme şartını İHLAL
ediyordu; düzeltildi, doğrulandı (§Doğrulama). Yalnız yorum, kod DEĞİŞMEDİ.

**M6 — `70_g26_riza_sema.sql:367-381` (assert 74) açıklaması iddiayı aşıyordu.** Seçenek
(b) uygulandı: assert'e `icerik`/`surum` EŞİTLİĞİ eklendi (satır 260-267'deki
`save_legal_text` çağrısının yazdığı orijinal içerikle birebir karşılaştırma).
`yayinlandi_at` BİLEREK bu eşitliğin DIŞINDA bırakıldı (o alan fikstürün KENDİSİ tarafından,
belirlenirlik için, BİLEREK değiştiriliyor — açıklamaya bu ayrım yazıldı). `plan(75)`
DEĞİŞMEDİ. Doğrulandı: `ok 74`.

**M7 — `70_g26_riza_sema.sql:113,140,148` (`throws_ok(…, '23514', null, …)`) mesaj
argümanı eklendi.** Birincisi (beklenen mesajı yazma) tercih edildi — üçü de artık gerçek
Postgres CHECK ihlali mesajını (`new row for relation "legal_texts" violates check
constraint "legal_texts_consent_type_check"` / `..._surum_check` / `..._icerik_check`)
taşıyor. `plan(75)` DEĞİŞMEDİ. Doğrulandı: `ok 21`, `ok 27`, `ok 29`.

**M8 — `20260819130000_g26_veli_riza.sql`: Kapı 3'ün yanına bilinçli sözleşme farkı
yorumu eklendi.** `set_consent`in `bulunamadi` ile `set_own_consent`in Kapı 3'te `yetkisiz`
fırlatması arasındaki farkın BİLİNÇLİ ve DAHA GÜVENLİ olduğu (veliye "çocuk yok" ile
"çocuk senin değil" ayrımını sızdırmaz, `create_kvkk_request` duruşuyla AYNI) yorum olarak
eklendi. **SQL mantığı DEĞİŞMEDİ** — yalnız yorum; `db reset` bu değişiklikle de TEMİZ koştu
(§Doğrulama).

**M9 — `formatIstanbul` çoğaltma DOĞRULANDI, çoğaltma YOK.** `git log --oneline
-S"formatIstanbul" -- apps/web/src/features/privacy/messages.ts` → commit `cb38a04`
("Aşama 13: Hafta-17 paketi") — bu G26 Bölüm 4'ten ÇOK ÖNCE, Görev 5'te YENİ eklenmedi.
`messages/messages.ts` ve `parent-portal/api.ts`'teki kendi kopyaları da AYNI şekilde
öncekiden var (`git log -S` ile ayrıca doğrulandı — sırasıyla `ba701ac`/`52a5fe8`).
**Hiçbir şey yapılmadı** — kartın kendi talimatı buydu.

**M9b — `redaksiyon.ts`/`gizle.ts` lookbehind uyarısı eklendi.** Her iki dosyanın başlık
yorumuna AYNI tek satırlık uyarı eklendi (Safari<16.4 parse-time SyntaxError riski).
Regex'e DOKUNULMADI. İkiz-senkron bekçisi (`redaksiyon.test.ts`, marker
`'export const AD_BELIRTEC = {'` SONRASI gövde karşılaştırır) başlık yorumunun DIŞINDA
kaldığından etkilenmedi — vitest tam koşusunda doğrulandı (188/188 dosya yeşil, bu bekçinin
kendi testi dahil).

---

## M10/M11 yapıldı mı

- **M10 (opsiyonel, kozmetik) — YAPILDI.** `hukuki-metin-modal.tsx`'e `query.isPending`
  iken `DialogTitle` altında bir `Skeleton` satırı eklendi (yükleme anındaki layout
  sıçramasını azaltır). `Skeleton` zaten import'luydu, yeni bağımlılık YOK.
- **M11 (opsiyonel, kozmetik) — YAPILMADI.** Kart açıkça "zorunlu değil" diyor; görsel etkisi
  yok (`whitespace-pre-wrap`), seed verisine dokunmanın kazancı riskini karşılamıyor.

---

## `teknik-mimari.md` ekleri

- **§4.2 "Değişmez kurallar"** — madde **8** olarak eklendi (`teknik-mimari.md:200-213`,
  önceki madde 7'nin hemen ardında): "Yeni RLS'li tablo açan HER migration" house-rule'u
  (revoke-üçlüsü + `mfa_aal2_kapisi`). Yerleşim §4.2'de (§7.2j'ye DEĞİL) çünkü bu kural HER
  yeni RLS'li tabloyu bağlar — §7.2j'ye gömülseydi gelecekteki tablo yazarı oraya bakmazdı.
- **Yeni `### 7.2j G26 Bölüm 4 — Rıza altyapısı (YENİ, 2026-08-17)`** — `teknik-mimari.md`de
  §7.2i'nin (G26 Bölüm 1) hemen ardından, §7.3'ten ÖNCE eklendi. İçerik: şema eki
  (`consents.ip` + `legal_texts`), `applications.consent_*` beşlisi, dört RPC (imza/kapı
  farkları dahil), ELLE SENKRON DÖRTLÜ + R9 normatif bekçisi (üç belgeli istisna tabloyla),
  ÜÇ KAPI'sızlık korunuşu, §4.2'ye çapraz atıf.
- **§7.2c güncellendi** — `consents` bloğunun (`create table` gösterimi ARTIK baseline,
  tam güncel şema §7.2j'de) hemen ALTINA bir REVİZYON paragrafı eklendi: `ip inet` kolonu +
  `set_consent`in 5-parametreli yeni imzası + yeniden-onay akışı özeti, "§7.2c senkronsuz"
  notunun (Bölüm 2 devri) kapatılması olarak.

---

## §Doğrulama — komutlar + GERÇEK çıktılar

Scratchpad kopyası yöntemi AYNEN (Görev 1-6 ile aynı): `project_id=anaokulu_g26b4_scratch`,
portlar 55xxx, depodaki `config.toml`'a DOKUNULMADI. Her migration/test dosyası
değişikliğinden SONRA scratchpad yeniden senkronlandı (Görev 2 dersi AYNEN).

### `supabase test db` — son satırlar

```
Files=71, Tests=2966,  5 wallclock secs ( 0.22 usr  0.12 sys +  0.42 cusr  0.36 csys =  1.12 CPU)
Result: PASS
```

**Files=71** (⚠ 70 DEĞİL — M1, kartın öngördüğü gibi) · **Tests=2966** (taban `2922` + `44`:
M1'in kendi `plan(43)`'ü + M4'ün `plan(113)→114`'ü = 43+1=44, birebir örtüşüyor).
`71_g26_dortlu_bekci.sql` dosyasının kendi satırı: `... ok` (43/43 yeşil, dosya adı
`docker exec` ile ayrıca doğrulandı — bkz. yukarıdaki M1 dökümü tam çıktısı).

### `db reset` (M8'in yorum-değişikliğiyle birlikte)

```
Applying migration 20260819130000_g26_veli_riza.sql...
...
Finished supabase db reset on branch main.
{"target":"local","version":"","message":"Reset local database."}
```

Temiz koştu — M8'in SQL mantığını değiştirmediği, yalnız yorum eklediği doğrulandı.

### `npm run build` (tsc --noEmit && vite build)

```
✓ built in 599ms
```

Sıfır TypeScript hatası. (Bilinen büyük-chunk uyarısı — `exceljs.min`/`index`/`analytics` —
bu görevin ürettiği bir hata DEĞİL, önceki görevlerden devreden borç.)

### `npm run lint`

```
> @anaokulu/web@0.0.1 lint
> eslint .
(sıfır çıktı, exit 0 — temiz)
```

### `npm test` (vitest)

```
 Test Files  188 passed (188)
      Tests  3257 passed (3257)
   Duration  59.48s
```

Taban **188 dosya / 3256 test** + **1** (M2'nin `child-form.test.tsx`'e eklediği yeni `it` —
dosya YENİ değil, mevcut dosyaya eklendi) = **3257**, birebir örtüşüyor. ⚠
`children-form.test.tsx` flaky'si (§0 kuralı, G22'ye ait, bu görevin kapsamı DIŞI): bu tam
koşuda **HİÇ tetiklenmedi** — 188/188 dosya tek seferde yeşil, izole koşuya gerek kalmadı
(kart §0: "kırmızı çıkarsa izole koş" — kırmızı çıkmadı).

### `npm run check:bundle`

```
  Toplam (ilk yükleme) : 259.34 KB
  Bütçe                : 260.00 KB
[check-bundle-budget] BAŞARILI: ilk yükleme JS toplam gzip boyutu (259.34 KB) bütçe içinde (<= 260.00 KB).
```

Taban (Görev 6 ucu) **259.35 KB / boşluk 0.65 KB** → bu görev sonrası **259.34 KB / boşluk
0.66 KB** — **büyümedi** (ölçüm gürültüsü düzeyinde −0.01 KB), M2'nin health-card.tsx
eklemesi tamamen lazy `form` chunk'ında kaldığı için giriş paketine hiç girmedi.

### `rg` kapıları (kart §5 kapanış kontrol listesi)

```
$ rg ACTIVE_TEXT_VERSION apps/web
(sıfır eşleşme)

$ rg "alter table consents" supabase/migrations
supabase/migrations/20260804110000_consents.sql:76:alter table consents enable row level security;
supabase/migrations/20260819100000_g26_riza_sema.sql:47:alter table consents add column ip inet;
```

İki eşleşme VAR ama kart beklentisiyle BİREBİR örtüşüyor: `20260804110000:76` "enable row
level security" AYRI sayılır (kolon eklemez), tek "alter table consents ADD COLUMN"
migration'ı `20260819100000`dir.

---

## Self-review

- **R9 fikstür tasarımı iki kez kendi turumda yakalanıp düzeltildi** (temp-table yetkisi +
  RLS-kapsamlı sayım hatası) — ikisi de M1 dökümünde belgelendi, "sahte-yeşil" riski
  taşımadıkları GERÇEK koşularla (önce kırmızı, sonra düzeltme, sonra yeşil) kanıtlandı.
- **M5'in kendi ürettiği regresyon** (yorumun içinde `ACTIVE_TEXT_VERSION` literalinin YENİDEN
  belirmesi) kapanış kontrol listesinin `rg` kapısını GERÇEKTEN koşturarak yakalandı — kartın
  "kart rakamı ölçülmeden yazılmaz" dersiyle AYNI disiplin: kontrol listesi maddeleri
  GERÇEKTEN çalıştırıldı, varsayılmadı.
- **`throws_ok` kullanılmadı M1'de** — kartın genel hatırlatması ("4 argümanlı") bu dosyada
  doğal olarak GEREKMEDİ; dosyanın TEK amacı dört BAŞARILI yazmanın şeklini karşılaştırmaktır,
  negatif/hata yolları zaten `22_consents.sql`/`18_kura_islem.sql`/veli RPC testlerinde
  ayrıca kapsanıyor — burada yapay bir negatif test eklemek dosyanın odağını dağıtırdı.
- **Ölçülmeden hiçbir sayı yazılmadı** — bu rapordaki HER pgTAP/vitest/bundle rakamı bu
  oturumda bizzat koşuldu (bkz. §Doğrulama); Görev 6 raporundan/karttan KOPYALANMADI.
- **Rapor commit'i dal ucunun SON commit'i** — bu dosya + `teknik-mimari.md` değişiklikleri
  TEK commit'te, M1/M2-M9 commit'lerinden SONRA yazılacak (aşağıdaki commit listesi).

---

## Değişen dosyalar (özet)

| Dosya | Görev maddesi |
|---|---|
| `supabase/tests/database/71_g26_dortlu_bekci.sql` | YENİ (M1/R9) |
| `apps/web/src/features/children/components/health-card.tsx` | M2 |
| `apps/web/tests/features/child-form.test.tsx` | M2 (test) |
| `supabase/tests/database/22_consents.sql` | M3 |
| `supabase/tests/database/18_kura_islem.sql` | M4 |
| `apps/web/src/features/privacy/reveal-api.ts` | M5 |
| `supabase/tests/database/70_g26_riza_sema.sql` | M6, M7 |
| `supabase/migrations/20260819130000_g26_veli_riza.sql` | M8 (yalnız yorum) |
| `packages/shared/src/redaksiyon.ts` | M9b |
| `supabase/functions/ai-assistant/gizle.ts` | M9b |
| `apps/web/src/features/privacy/components/hukuki-metin-modal.tsx` | M10 |
| `docs/audit/26-riza.md` | YENİ (bu rapor) |
| `teknik-mimari.md` | §4.2 madde 8 + §7.2j + §7.2c güncellemesi |

*Rapor: G26 Bölüm 4 (Rıza altyapısı) kapanış kartı Görev 7 · Uygulayan: Sonnet (üç katmanlı
protokol) · Kanıt biçimi: dosya:satır + gerçek komut çıktısı — her sayı bu oturumda bizzat
ölçüldü, hiçbiri kart/plandan kopyalanmadı. **Rapor kullanıcıya sunuldu → ONAY BEKLE, Bölüm
5'e (saklama) GEÇME.***
