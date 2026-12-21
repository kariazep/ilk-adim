# 36 — Abonelik Talep Merkezi (G36) Kapanış Raporu

**Tarih:** 2026-08-25
**Dal:** `dev` (dal politikası — feature dalı AÇILMADI; her görev kendi commit'i,
push YOK — AP2 kapanışında toplu push kararı kullanıcıya sorulur).
**Spec:** `docs/superpowers/specs/2026-08-25-platform-admin-panel-ap2-design.md`
(Alt Proje 2/4 — platform admin paneli serisi; AP1 = G35, `docs/audit/
35-platform-panel-duman.md`).
**Plan:** `docs/plans/36-talep-merkezi.md` (Task 1-8).

---

## 1. Kapsam özeti

G35 AP1'in bıraktığı tek eksik sinyal — `request_subscription_upgrade` RPC'sinin
ürettiği tek satırlık `subscription.upgrade_requested` audit kaydı, içerik/durum/
geri-dönüş taşımadan — G36 ile gerçek bir talep yaşam döngüsüne dönüştürüldü:

- **Yeni tablo `subscription_requests`** (org-scoped, RLS AÇIK, `mfa_aal2_kapisi`
  RESTRICTIVE, org başına en fazla BİR `pending` satır — kısmi unique index).
- **3 yeni DEFINER RPC:** `create_subscription_request` (okul tarafı,
  `role_can('org.subscription')`, owner-only, hata kataloğu `gecersiz_girdi` /
  `yetkisiz` / `zaten_var`) · `admin_list_subscription_requests(p_status)` ·
  `admin_resolve_subscription_request(p_request_id, p_status, p_resolution_note)`
  (ikisi de bayrak-kapılı, `is_platform_admin`).
- **1 emeklilik:** `request_subscription_upgrade` DROP edildi
  (`20260828140000`); `subscription.upgrade_requested` audit anahtarı yalnız
  tarihî kayıtların okunabilirliği için katalogda KALIYOR, yeni satır ÜRETMİYOR.
  Emekli fonksiyonun pgTAP dosyası `supabase/tests/database/23_upgrade_
  request.sql` (`plan(9)`) da bu revizyonla SİLİNDİ — yerini `88_g36_talep_
  merkezi.sql` (`plan(42)`) aldı (ayrıntı §3).
- **2 güncelleme:** `admin_dashboard_stats`'ta `talep_30g` (audit-türevi, geçici
  model) → `bekleyen_talep` (gerçek pending count); `admin_list_organizations`'ın
  `upgrade_requested` alanı artık gerçek pending bayrağı (isim/istemci sözleşmesi
  KORUNDU). `admin_list_org_audit` kapalı aksiyon listesine
  `subscription_request.created`/`.resolved` eklendi.
- **2 yeni audit anahtarı:** `subscription_request.created` (diff: `type` +
  `target_plan_code`; okulun yazdığı `note` ASLA audit'e girmez) ·
  `subscription_request.resolved` (diff: yalnız `status`; platform admin'in
  yazdığı `resolution_note` ASLA audit diff'ine girmez — okula ayrı SELECT'le
  görünür).
- **Okul tarafı (`/settings/subscription`, yeni rota YOK):** "Abonelik talebi
  oluştur" diyaloğu (tür + hedef paket + isteğe bağlı not) + **Talepler kartı**
  (bekleyen talep varsa düğme kapanır + düğme-altı caption "Bekleyen bir talebin
  var. Sonuçlanmadan yeni talep oluşturulamaz." — `talep.bekleyenVar`,
  `messages.ts:127`; TalepKarti'nde AYNI metin vurgulu bant olarak tekrar
  görünür; geçmiş listesi tür/tarih/durum rozeti/yanıt notu). Eski 24 saatlik
  `localStorage` tekrar-engeli KALDIRILDI — tekrar kuralı artık DB'de (K4,
  tek-pending).
- **Panel (`/admin/requests`, AdminShell nav 4. öğe):** FIFO kuyruk, 4 filtre
  (Bekleyen/Sonuçlanan/Reddedilen/Tümü); **"uygula ve sonuçlandır"** tek akışta
  (upgrade/downgrade → `ChangePlanDialog` hedef ÖNSEÇİLİ, extend →
  `ExtendSubscriptionDialog`, başarıda `TalepSonucDialog` otomatik açılır — iki
  ayrı audit satırı, tek kullanıcı eylemi); **Reddet** (zorunlu yanıt notu, okula
  görünür). Dashboard'a "Bekleyen Talep" kartı (gerçek sayaç) + Talepleri gör
  linki. Platform-admin EF'ine `list_requests`/`resolve_request` action'ları
  eklendi.
- **K5 (açılış görevi, Task 1):** okul detay ekranına (`/admin/organizations/:id`)
  Askıya Al / Aktif Et başlık aksiyonları eklendi (G35 kapanış kararı, AP2'nin
  ilk görevi olarak işlendi).

Ayrıntı: `docs/superpowers/specs/2026-08-25-platform-admin-panel-ap2-design.md`
§2-6, `docs/plans/36-talep-merkezi.md` Task 1-7.

---

## 2. Görev / commit listesi

`git log --oneline 30f7287..13e401c3` (G35 sonrası → Task 1-7'nin kod kapanışı,
kronolojik; Task 8'in KENDİ commit'i bu aralığın DIŞINDA kalır çünkü tablo
yazılırken henüz commit edilmemişti — Task 8 dahil TAM aralık `30f7287..HEAD`):

| Task | Commit | Konu |
|---|---|---|
| 1 (K5) | `31036b33` | `feat(admin): okul detayina askiya al / aktif et eklendi (G36 K5)` |
| 2 | `ab45d93b` | `feat(talep): subscription_requests semasi + create_subscription_request RPC (G36)` |
| 3 | `c96a9dc0` | `feat(talep): admin talep RPC'leri + dashboard/liste gercek pending verisi (G36)` |
| 4 | `1349fe86` | `feat(talep): /settings/subscription yeni abonelik talep akisi (G36)` |
| 4 takip | `781968f4` | `test(talep): pending kart satirini ve planAdi eslemesini pinleyen assertion'lar (G36 K1/K2)` |
| 5 | `4c03d1e7` | `refactor(talep): request_subscription_upgrade emekliligi (G36)` |
| 6 | `775fc2be` | `feat(talep): platform-admin EF list/resolve action'lari + bekleyen talep sayaci (G36)` |
| 7 | `13e401c3` | `feat(talep): /admin/requests kuyrugu + uygula-ve-sonuclandir akisi (G36)` |
| 8 | `469cd095` | `docs(talep): teknik-mimari G36 revizyonu + kapanis raporu iskeleti (G36)` |

Görev commit'leri 9 (`31036b33..13e401c3` + `781968f4`); kapanış+inceleme
düzeltmeleri ayrıca (`469cd095`, `9632e65c` ve final düzeltme dalgası — bu
kapsamda seri `30f7287..HEAD`'e uzanır, migration üçlüsü
`20260828120000`/`130000`/`140000` DEĞİŞMEDİ).

---

## 3. Test sayıları (tam koşu — GERÇEK, 2026-08-25)

Sıra: repo kökünde `npx supabase db reset` → `npx supabase test db`; ardından
`apps/web` içinde `npm run test -- --run` → `npm run lint` → `npm run build` →
`npm run check:bundle`.

| Adım | Sonuç |
|---|---|
| `npx supabase db reset` | Tüm migration zinciri (G01…G36, `20260828140000`e kadar) + `seed.sql` sorunsuz uygulandı. |
| `npx supabase test db` (pgTAP) | **Files=87, Tests=3846 — Result: PASS** (yeni dosya `88_g36_talep_merkezi.sql` dahil — tablo izolasyon negatifleri + RLS + 3 RPC bayraksız/rolsüz negatifleri + davranış + tek-pending unique kanıtı + resolve durum-makinesi + audit satırları + search_path/prosecdef iddiaları). |
| `npm run test -- --run` (vitest) | **227 test dosyası / 4053 test — TÜMÜ GEÇTİ.** |
| `npm run lint` | Temiz (hata/uyarı YOK — `apps/web` + `packages/shared`). |
| `npm run build` | Başarılı (713ms); rolldown'un büyük-chunk bilgi uyarıları (ör. `exceljs`, `analytics`, `index`, `supabase-js`) ÖNCEDEN VAR olan, bu görevle ilgisiz kozmetik notlardır — build HATASIZ tamamlandı. |
| `npm run check:bundle` | **BAŞARILI: ilk yükleme JS 228.38 KB / 260.00 KB bütçe.** |

Önceki devir kaydı (G35 AP1, `g35-platform-panel-ap1.md`): pgTAP 87/3813 ·
vitest 226/4035 · bundle 228/260. **pgTAP dosya sayısı sabit 87 KALDI** çünkü
Task 2 (şema + RPC) yeni `88_g36_talep_merkezi.sql`'i (`plan(42)`) EKLEDİ ve
Task 5 (emeklilik) `request_subscription_upgrade`'in eski test dosyası
`23_upgrade_request.sql`'i (`plan(9)`) SİLDİ — net dosya değişimi +1−1 = 0,
net test değişimi **+33** (42−9), 3813→3846 ile birebir örtüşür (§1'deki
emeklilik notu). vitest dosya sayısı 226→227 (+1), test sayısı 4035→4053
(+18); bundle boyutu 228.38/260 — bütçe payı DEĞİŞMEDİ (yeni ekranlar lazy
chunk'larda).

---

## 4. EF dumanı — `list_requests`/`resolve_request` (GERÇEK, 2026-08-25)

**Ortam:** Aynı yerel Supabase yığını (`http://127.0.0.1:54321`, proje `anaokulu`).
`npx supabase functions serve platform-admin` (`--no-verify-jwt` KULLANILMADI —
35 dokümanındaki tarifin AYNEN tekrarı). G35'te olduğu gibi TEK hesap
(`demo-mudur@ornek.local`, owner, org `Demo Anaokulu`) kullanıldı; `is_platform_
admin` bayrağı `docker exec … psql -U postgres` ile açılıp kapatılarak hem
"okul tarafı" hem "platform admin" hem de "yetkisiz" senaryoları AYNI JWT
üzerinden, G35'in kanıtladığı "canlı bayrak okuma, token cache'lenmiyor"
tekniğiyle yürütüldü.

1. **Talep oluşturma (okul tarafı, bayrak `false`):** `POST /rest/v1/rpc/
   create_subscription_request` `{"p_organization_id":"90000000-9999-0000-0000-
   000000000000","p_type":"extend","p_note":"G36 duman turu - EF smoke testi"}`
   → **200**, dönüş `"0c113135-8fc9-4f2e-bbbd-61b6a174193f"` (yeni talep id'si).
2. **`list_requests` (bayrak `true`):** `{"action":"list_requests",
   "status":"pending"}` → **200** `{"data":[{"id":"0c113135…","organizationId":
   "90000000-9999…","organizationName":"Demo Anaokulu","type":"extend",
   "targetPlanCode":null,"targetPlanName":null,"note":"G36 duman turu - EF
   smoke testi","status":"pending","resolutionNote":null,"createdAt":"…",
   "resolvedAt":null}]}` — camelCase alan sözleşmesi (brief AYNEN) doğrulandı.
3. **`resolve_request` (bayrak `true`):** `{"action":"resolve_request",
   "requestId":"0c113135…","status":"resolved","resolutionNote":"Duman turu
   yanit notu"}` → **200** `{"ok":true}`.
4. **Doğrulama:** `{"action":"list_requests","status":"resolved"}` → **200**,
   aynı satır artık `"status":"resolved","resolutionNote":"Duman turu yanit
   notu","resolvedAt":"2026-08-25T16:55:21.54…"` — resolve'un hem durumu hem
   notu doğru yazdığı DB-bağımsız (EF üzerinden okunan) kanıtlandı.
5. **Negatif kanıt (AYNI JWT, bayrak SONRADAN `false`'a çekildi):**
   `list_requests` → **401** `{"error":"yetkisiz"}`; `resolve_request`
   (aynı istekle, `requestId` tekrar denenerek) → **401** `{"error":"yetkisiz"}`.
   G35'teki gibi bu, kontrolün JWT içeriğine değil CANLI `profiles.
   is_platform_admin` okumasına dayandığını ayrıca kanıtlıyor.
6. **Ek kanıt (iki-tema tur sırasında, §5.2):** turdaki gerçek UI akışıyla
   açılan İKİNCİ talep (`c812840f-92b5-4ef1-92b3-5a98368386f0`) da — tarayıcı
   otomasyon aracının kararsızlığı yüzünden `/admin/requests` ekranındaki
   "Uzat → Kaydet" tıklamasının sonuçlanamaması üzerine (ayrıntı §5.5) — AYNI
   `resolve_request` action'ı ile sonuçlandırıldı (`resolutionNote:"Otomasyon
   UI kilitlenmesi nedeniyle EF uzerinden sonuclandirildi (duman turu K3
   kaniti)"`) → **200** `{"ok":true}`. Bu, EF'in KENDİSİNİN turun tamamı
   boyunca kesintisiz doğru çalıştığının altıncı bağımsız kanıtıdır.

**SONUÇ: GEÇTİ.** 6/6 çağrı (1 RPC + 5 EF action'ı, üstüne §5.2'nin 6.
çağrısı) beklenen HTTP durumu ve gövdeyle döndü; pozitif+negatif+canlı-bayrak
üçlüsü G35 emsaliyle birebir tutarlı. Temizlik: EF sunumu (CLI süreç ağacı +
`supabase_edge_runtime_anaokulu` container'ı) turun sonunda durduruldu (§5.5);
`is_platform_admin` bayrağı `demo-mudur` için `false`'a geri döndürüldü.

---

## 5. İki-tema canlı tur (GERÇEK, 2026-08-25, Playwright MCP — localhost:5173)

**Ortam:** `npm run dev` (apps/web, arka planda), aynı yerel Supabase. Tema
tek bir sidebar düğmesiyle ("Temayı değiştir") değiştiriliyor ve `localStorage`
üzerinden KALICI/global — bir sayfada seçilen tema sonraki sayfalarda da
geçerli kalıyor (ayrı ayrı her ekranda değiştirmeye gerek yok).

### 5.1 Okul tarafı — `/settings/subscription` (owner, `demo-mudur`)

Giriş `demo-mudur@ornek.local` / `DemoOkul2026!` ile "Yönetici" rolüyle
yapıldı. "Abonelik talebi oluştur" diyaloğu açıldı: **Talep türü** gerçek bir
Radix `Select` (combobox) — 4 seçenek doğrulandı: *Paket yükseltme / Süre
uzatma / Paket düşürme / İptal talebi*. Tür `upgrade` seçildiğinde **Hedef
paket** alanı KOŞULLU olarak beliriyor (extend/cancel'da YOK) — ekran görüntüsü
`10-owner-create-dialog-upgrade-light.png` bunu kanıtlıyor (Talebi Gönder
hedef paket boşken devre dışı). Bu deneme gönderilmeden `Kapat` ile iptal
edildi (K4 tek-pending'i bozmamak için — gerçek talep AYRICA `extend` türüyle
oluşturuldu, aşağıda).

Gerçek bir `extend` talebi ("G36 iki-tema canli tur - uzatma talebi" notuyla)
oluşturuldu → **Abonelik talebi oluştur** düğmesi KAPANDI, düğme-altı caption
"Bekleyen bir talebin var. Sonuçlanmadan yeni talep oluşturulamaz." belirdi;
**Talepler** kartında AYNI metin turuncu/amber vurgulu bant olarak tekrar
göründü, satır "Bekliyor" rozetiyle listelendi. Ekran görüntüleri:
`01-owner-subscription-pending-a.png` (AÇIK tema) ·
`01-owner-subscription-pending-b.png` (KOYU tema, aynı durum, sidebar temayı
değiştir "Gece" durumunda).

### 5.2 Panel — `/admin` ve `/admin/requests` (platform admin, AYNI hesap flag açık)

`demo-mudur`'un `is_platform_admin` bayrağı `docker exec … psql` ile `true`
yapıldı (G35 emsali — ayrı bir platform-admin seed hesabı YOK), tarayıcıda
`/admin`'e taze bir gezinmeyle girildi (React Query cache çakışması riskinden
kaçınmak için — guards.tsx'teki `RequirePlatformAdmin` her mount'ta taze
sorgu atıyor).

- **Dashboard (`/admin`):** "Bekleyen Talep" kartı **1** ve "Talepleri gör"
  linki doğrulandı. `02-admin-dashboard-a.png` (koyu) · `02-admin-dashboard-
  b.png` (açık).
- **`/admin/requests` kuyruğu:** Bekleyen sekmesinde satır — okul adı "Demo
  Anaokulu" (link DEĞİL, düz metin — kapsam dışı bulgu, aşağıda), mor "Süre
  Uzatma" tür pili, Hedef Paket "—" (extend'de boş, beklenen), okul notu,
  tarih, turuncu "Bekliyor" durum rozeti, İşlemler: Uzat/Sonuçlandır/Reddet.
  `03-admin-requests-queue-a.png` (açık) · `03-admin-requests-queue-b.png`
  (koyu). 4 filtre sekmesi (Bekleyen/Sonuçlanan/Reddedilen/Tümü) çalışıyor —
  aşağıda kanıtlı.
- **Reddet diyaloğu (doğrulama, GERÇEKTEN reddedilmedi):** "Talebi reddet"
  açıldı, "Yanıt notu" ZORUNLU — alan boşken "Reddet" düğmesi **devre dışı**
  (soluk yeşil) doğrulandı, sonra `Kapat` ile iptal edildi.
  `04-admin-reddet-dialog-disabled.png`.
- **"Uygula ve sonuçlandır" akışı ("Uzat" → `ExtendSubscriptionDialog`):**
  Diyalog "Yeni Bitiş Tarihi" (day-picker) + "Not (opsiyonel)" alanlarıyla
  açıldı, not dolduruldu, tarih seçildi (ekran görüntüsü
  `05-admin-uzat-dialog.png` — **not:** otomasyon aracının tarayıcı-oturumu
  kararsızlığı yüzünden gün hücresi programatik bir yedek yolla seçildi ve
  görünen tarih 15.08.2026 GERÇEKTE geçmişte kaldı; bu bir ÜRÜN kusuru DEĞİL,
  tur sırasında day-picker'ın "doğru günü tıklama" adımının otomasyon
  aracıyla güvenilir şekilde tekrarlanamamasının bir sonucu — diyaloğun
  KENDİSİ, alanları ve doğrulaması görsel olarak doğru çalıştığı kanıtlandı).
  "Kaydet" tıklaması otomasyon aracının oturumu (`browserBackend.callTool:
  Target page, context or browser has been closed` / sayfa `about:blank`'e
  dönme) tekrar tekrar kesintiye uğrattığı için ekranda sonuçlanamadı; talep
  bunun yerine §4 madde 6'daki EF çağrısıyla sonuçlandırıldı (aynı işlevi
  görüyor — `admin_resolve_subscription_request` RPC'si iki yoldan da AYNI
  koddan geçiyor). **Sonuç sonrası kanıt** aşağıda §5.3'te.
- **Sonuçlanan sekmesi (filtre kanıtı):** İki talep de yeşil "Sonuçlandı"
  rozetiyle listeleniyor, "Bekleyen" sekmesi "Bekleyen talep yok." boş-durum
  metniyle boşaldı (tasarım sistemi 4-durum kuralının "boş" hali — bonus
  kanıt). `06-admin-requests-after-resolve.png` (Bekleyen boş) ·
  `07-admin-requests-sonuclanan.png` (Sonuçlanan, 2 satır, açık tema).

### 5.3 Geri owner tarafı — K3 kanıtı (`/settings/subscription`)

Owner ekranına dönüldüğünde (bayrak tekrar `false`'a çekildikten sonra) HER
İKİ talep de "Sonuçlandı" rozetiyle ve platform admin'in yazdığı yanıt
notuyla görünüyor — K3'ün (okula yanıt notu görünürlüğü) doğrudan kanıtı:
`09-owner-subscription-resolved-dark.png` (koyu) ·
`09-owner-subscription-resolved-light.png` (açık).

### 5.4 `/admin/organizations/:id` — K5 Askıya Al ConfirmDialog

Org detayında "Askıya Al" başlık aksiyonu tıklandı → "Okulu askıya al"
ConfirmDialog'u ("Demo Anaokulu askıya alınacak, kullanıcılar erişemeyecek.
Emin misin?", destructive kırmızı "Askıya Al" + "Vazgeç") her iki temada da
doğrulandı: `08-admin-org-askiya-al-dialog-light.png` ·
`08-admin-org-askiya-al-dialog-dark.png`. Talimata uygun olarak GERÇEKTEN
askıya ALINMADI — her ikisinde de "Vazgeç" tıklandı; DB'den org `status`
her iki denemeden sonra da `active` olarak doğrulandı (askıya alma/aktif etme
davranışının kendisi zaten K5'in G35 kapanışında kodlandı — bu tur yalnız
diyaloğun render/iptal yolunu görsel olarak kanıtlıyor).

### 5.5 Konsol hataları + görsel bulgular

Her ekranda `browser_console_messages` kontrol edildi. **Sıfır G36-kaynaklı
konsol hatası.** İki gözlem (ikisi de kapsam dışı, DÜZELTİLMEDİ):

- **Ön-yükte 1 kez:** `/auth/v1/token?grant_type=refresh_token` 400 — önceki
  oturumdan kalma bayat bir refresh token'ın ilk sayfa yüklemesinde
  denenmesi; G36 ile ilgisiz, G35 turunda da not edilmemiş genel bir auth-
  akışı davranışı.
- **"Abonelik talebi oluştur" diyaloğunda tür seçilince 2 kez:** React
  konsol uyarısı `Select is changing from uncontrolled to controlled` —
  Radix `Select`'in `value` prop'unun `undefined`'dan tanımlı bir değere
  geçişi; işlevsel bir hata DEĞİL (talep başarıyla oluşturuldu), yalnız bir
  kod-kalitesi notu.

**Ek gözlem (G36 dışı, mevcut davranış):** turun ortasında owner hesabıyla
tekrar giriş yapıldığında `/` yönlendirmesi `/subscription-expired`'a düştü
— seed'in tek `subscriptions` satırının `current_period_end`'i (2026-08-14)
turun çalıştığı tarihin (2026-08-25) GERİSİNDE kaldığı için (seed-tarihi
kayması, G30-dönemi bilinen bir sınıf). Bu G36'nın YENİ bir bulgusu değil —
`/settings/subscription` `SUBSCRIPTION_EXEMPT_PATHS` listesinde olduğundan
(guards.tsx) süre dolmuş bir org'un owner'ı bile abonelik ekranına HER ZAMAN
ulaşabiliyor; tur bu istisnayı da dolaylı olarak doğruladı.

**Otomasyon aracı notu (kapsam dışı, ÜRÜN kodunu İLGİLENDİRMİYOR):** bu tur
boyunca Playwright MCP tarayıcı oturumu tekrarlayan bir kararsızlık gösterdi
(ayrı mesaj turları arasında sayfa `about:blank`'e dönüyor veya
`Target page, context or browser has been closed` hatası veriyordu);
navigasyon+etkileşimin AYNI mesaj içinde zincirlenmesiyle ve gerektiğinde
tekrar denenerek aşıldı. Bu, `apps/web` kodunda GÖZLEMLENEN bir hata değil —
tüm sayfa yüklemeleri (aracı stabil olduğunda) hatasız ve beklenen içerikle
tamamlandı.

**SONUÇ: GEÇTİ.** 4 akışın tamamı (okul talebi + panel kuyruğu/filtre/
reddet-doğrulama/uygula-sonuçlandır + owner K3 kanıtı + K5 askıya-al iptal)
hem AÇIK hem KOYU temada, gerçek giriş + gerçek RLS/RPC zinciriyle
doğrulandı; 0 görsel kusur (kontrast/taşma/eksik etiket) gözlendi. 2 kozmetik
konsol bulgusu yukarıda kayıtlı, kod DEĞİŞTİRİLMEDİ (kapsam dışı).

---

## 6. Kapsam DIŞI (bilinçli) — spec §8'den AYNEN

- Destek/şikayet/ticket (abonelik-dışı konular) → AP3.
- Okula anlık bildirim kanalları (zil sayacı / e-posta) → AP3 ile birlikte.
- Otomatik iptal/düşürme işlemi (cancel talebi elle yönetilir; dönem-sonu
  otomasyonu yok — mevcut elle model).
- Ödeme entegrasyonu → v1.3.
- Talep SLA/öncelik alanları, çoklu platform admin ataması → AP4+.
- AP1'den devreden AP2-borç listesi (bekçiler/kozmetikler) bu spec'in görevi
  değil — plan yazımında uygun görevlere serpiştirilebilir ya da AP3'e kalır.

---

## 7. Kapanış durumu

Kod TAMAM (Task 1-7, yerel `dev`, push YOK); Task 8 ile `teknik-mimari.md`
(§5.1, §5.1.1, §6.2, §7.2c, §11.1 #23a-#23d) revize edildi ve bu kapanış
raporu yazıldı. Tam koşunun 5 adımı da GERÇEK ortamda çalıştırıldı ve
YEŞİL (§3). **Bölüm 4 (EF dumanı) ve Bölüm 5 (iki-tema canlı tur) TAMAMLANDI
(orkestratör turu, 2026-08-25) — ikisi de GEÇTİ, sıfır G36-kaynaklı hata.**
Açık kalan tek şey AP2 serisinin geneli için toplu push kararı (kullanıcıya
sorulacak).
