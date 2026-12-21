# Plan 15 · Bilgi Mimarisi Uygulaması (G15)

> **KAPANIŞ ŞERHİ 2026-08-21:** TARİHSEL BELGE — buradaki `git checkout -b feat/…` adımları
> 2026-08-20 tarihli dal politikasıyla YÜRÜRLÜKTEN KALKTI: repoda yalnız `dev` ve `main` yaşar,
> feature dalı AÇILMAZ, tüm iş doğrudan `dev`'de yapılır ve her iş kendi commit'iyle kapanır
> (bkz. `CLAUDE.md` → "Süreç: push/deploy"). Komut satırları kayıt olarak DEĞİŞTİRİLMEDİ.

**Tarih:** 2026-08-10 · **Dal:** `feat/g15-bilgi-mimarisi` (yeni açılacak)
**Görev kartı:** `docs/gorev-kartlari/G15-bilgi-mimarisi-uygulama.md`
**Kaynak raporlar:** `docs/audit/02-adlandirma-onerisi.md` (tümü) + `docs/audit/03-metin-envanteri.md` (tümü)
**Onay kapsamı:** Kullanıcı talimatı — iki rapordaki TÜM öneriler uygulanır; bu raporların
dışındaki hiçbir öneriye dokunulmaz. Karttaki "ONAY: EVET" işaretleme mekanizmasının yerine
bu genel onay geçer.

Her faz kendi başına yeni bir oturumda yürütülebilecek şekilde yazıldı: gereken dosya yolu,
satır referansı ve doğrulama komutu fazın içindedir. Fazlar sıralıdır — Faz 1 diğerlerinin
temelini (menü yapısı) kurar.

---

## Faz 0 · Keşif özeti (TAMAMLANDI — 3 Sonnet ajan, 2026-08-10)

Uygulayıcının bilmesi gereken güncel kod gerçekleri. **Raporlar 2026-08-08 tarihli; sonrasında
G11, G13, G14 koda dokundu** — aşağıdaki durum düzeltmeleri bağlayıcıdır.

### 0.1 Mevcut mimari (izin verilen API'ler / kalıplar)

| Konu | Gerçek | Kaynak |
|---|---|---|
| Menü tanımı | `PORTAL_ITEMS` (3 öğe) + `KATEGORILER` (6 kategori, 24 öğe); öğe tipi `{label, to, icon, izin?, end?}` — rol dizisi YOK, öğe bazlı `izin?: PermissionKey` var | `apps/web/src/components/layout/nav-items.ts:10-112` |
| Rol filtresi | `sidebar.tsx` içinde üçlü dallanma: `parent` → yalnız `/portal/parent`, kategoriler boş; `accounting` → yalnız `/` + `MUHASEBE_YOLLARI` beyaz listesi (`/fees, /finance/analytics, /reminders/manual, /reminders/rules, /children`); diğerleri → `can(izin)` | `apps/web/src/components/layout/sidebar.tsx:62-64, 247-272` |
| H1 kalıbı | ~30 sayfa `<PageContainer title={XXX_METIN.baslik}>` → `PageHeader` → `<h1>` | `components/layout/page-container.tsx:25`, `components/ui/page-header.tsx:24` |
| H1 istisnası | `/portal/parent` PageHeader KULLANMIYOR; H1 = "Hoş Geldiniz, {ad}" (`PortalBanner`) | `features/parent-portal/components/portal-banner.tsx:32`, `routes/portal/parent.tsx:86-119` |
| Öğretmen Portalı sekmeleri | Yalnız `useState('mesajlar')`, URL'e YANSIMIYOR; sekme kimlikleri: `yoklama, mesajlar, galeri, giris, ilac, gelisim` | `routes/portal/teacher.tsx:73`, `features/teacher-portal/components/sekme-cubugu.tsx` |
| Rota tabanlı sekme örneği | `/settings/*` sekmeleri gerçek `NavLink` — kopyalanabilir karşıt kalıp | `features/settings/components/settings-tabs.tsx:24-58` |
| Veli Portalı kartları | 13+ kart, tek sayfada sabit JSX (config listesi yok); karta derin bağlantı mekanizması YOK | `routes/portal/parent.tsx:142-233`, `features/parent-portal/components/*.tsx` |
| Redirect kalıbı | `<Navigate to="..." replace />` — 6 mevcut örnek; react-router **v8.3** (tek paket) | `apps/web/src/routes/guards.tsx:35,43,57,72,139,178`; `apps/web/package.json:47` |
| Yer tutucu rotalar | `/reminders/rules` ve `/branches` hâlâ `YakindaPage` | `routes/router.tsx:246-249, 266` |
| document.title | Sayfa bazlı ayar HİÇ YOK; tek statik `<title>` zaten doğru: "İLK ADIM PORTAL — Okul Yönetim Sistemi" | `apps/web/index.html:11` |
| Breadcrumb / global arama | İKİSİ DE YOK (repo geneli grep: 0 sonuç) | — |
| i18n | Tek dil (Türkçe); 34 `messages.ts` kataloğu + `packages/shared` sabitleri; ayrı dil dosyası yok | glob doğrulaması |
| Muhasebe rolü | Kodda VAR (`accounting`), 29 dosyada işlenmiş | `packages/shared/src/roles.ts:3` |

### 0.2 Rapor 03'ün 101 bulgusunun güncellik durumu

- **93 bulgu**: rapor satırı = güncel satır, metin birebir aynı → rapordaki satırla uygula.
- **Zaten çözülmüş (ATLA):** #1 (`index.html` başlığı), #2 (`brand.ts` `URUN_ADI`), #3
  ("Kayıt & Kura Sistemi" anahtarıyla silindi) — üçü G13'te kapandı.
- **Satır kaydı (metin aynı, YENİ satırla uygula):** #4 → `layout/messages.ts:21` ·
  #5 → `layout/messages.ts:17` · #12 → `auth/messages.ts:70` · #13 → `auth/messages.ts:105`.
- **Metin değişti:** #7 — `nav-items.ts:97` artık "Şube Yönetimi" (G11); Faz 1'de öğe menüden
  tamamen kalktığı için bu bulgu kendiliğinden kapanır.
- Ayrıca `nav-items.ts:38` artık "Başvurular & Ön Kayıt" (rapor 02 "Başvurular & Bekleme"
  yazar) — hedef ad değişmez: **Başvurular**.

### 0.3 Çakışma çözümleri (02 ↔ 03) ve kapsam kararları

Bu kararlar planın geri kalanında veri kabul edilir:

1. **Menü/H1 adlarında 02 raporu esastır** (adlandırma raporu odur); 03'ün aynı metne dokunan
   önerisi 02'ninkiyle çelişirse 02 kazanır:
   - "AI Asistan" → **Asistan** (02 §1; 03 #8'in "Yapay Zekâ Asistanı" önerisi menü adında
     uygulanmaz — 02 gerekçesi: açılım sayfa içi metinlerde).
   - "Şube & Öğretmenler" → **Sınıflar** (02 §1; 03 #6'nın "Sınıf & Öğretmenler" önerisi
     kapsanmış olur — amacı H1 eşleşmesiydi, o sağlanıyor).
   - "/branches" → **menüden kaldır** (02 §4/3; 03 #7'nin yeniden adlandırma önerisi düşer).
2. **◇ adayları (02 §3) yeni sayfa AÇMADAN uygulanır** (kart YAPMA kuralı: "yeni sayfa
   oluşturma"): öğretmen sekmeleri URL parametresiyle (`?sekme=`), veli kartları sayfa içi
   kaydırmayla (`#kart-kimliği`) adreslenir. Ayrıntı Faz 3'te.
3. **İlke 3 (menü = H1) bilinçli istisnaları** — kapanış raporuna not düşülecek:
   - Veli "Anasayfa" öğesi → H1 "Hoş Geldiniz, {ad}" korunur (02 §1'in kendi önerdiği istisna).
   - Sekme/kart hedefli ◇ öğeleri (Mesajlar, Galeri, İlaç Takibi, Gelişim, Aidat, …) → varış
     H1'i konteyner sayfanındır ("Öğretmen Odası" / karşılama); bunlar sayfa değil sekme/kart.
4. **Muhasebe menü ağacı UYGULANIR** — 02 §2'deki koşul ("rol tanımlanırsa") sağlanmış durumda
   (rol kodda var, 0.1).
5. **Ertelenenler (raporların kendisi karar/tasarım istiyor — bu görevde YAPILMAZ, kapanış
   raporunda listelenir):** 03 §3.2 (kullanıcıya ulaşmayan metinler), §3.3 (Zod ~120 mesaj —
   "mimariyle birlikte karar"), §3.4 (statik içerik şablonları), §3.1 "Ortak UI kitaplığı"
   alt bölümü (35 prop-varsayılanı — "tasarım kararı gerektirir"), 03 §4 kapsam dışı bulgular.
6. **Silme onayı gereken tek şey:** iki redirect sonrası `YakindaPage` bileşeni kullanımsız
   kalır. Kart kuralı gereği SİLİNMEZ — yerinde bırakılır, yalnız #15 metni düzeltilir;
   silme kararı kapanışta kullanıcıya sorulur.

---

## Faz 1 · Dal + menü yapısı + rol ağaçları + yönlendirmeler

**Amaç:** 02 §1-§2-§4-§5'i tek seferde kuran yeni menü omurgası.

### 1.1 Hazırlık

```
git checkout main   # dikkat: mevcut dal feat/g14-... — yeni dal main'den değil,
                    # en son yerel durumdan açılır; önce `git status` temiz olmalı
git checkout -b feat/g15-bilgi-mimarisi
```
Not: G14 dalı henüz push edilmedi (toplu push politikası). G15, G14'ün üstüne kurulur:
`git checkout feat/g14-rol-bazli-giris && git checkout -b feat/g15-bilgi-mimarisi`.

### 1.2 Menü etiketlerini kataloğa taşı (03 §3.1)

`apps/web/src/components/layout/messages.ts` içine `NAV_METIN` (veya `LAYOUT_METIN.nav`)
bölümü ekle; TÜM menü etiketleri ve kategori başlıkları buradan gelsin. `nav-items.ts`
yalnız yapı (rota, ikon, izin) taşısın. Kopyalanacak kalıp: dosyadaki mevcut `LAYOUT_METIN`
düzeni (`as const`).

### 1.3 Rol bazlı menü ağaçları — hedef yapı (02 §2 + §5)

`nav-items.ts` rol başına ağaç üretecek şekilde yeniden düzenlenir. Öğe tanımları TEK yerde
(etiket+rota+ikon+izin), rol ağaçları bu öğelerden kurulur — mükerrer tanım yasak.
`sidebar.tsx`'teki `parent`/`accounting` özel dallanması (satır 247-272) bu yapıya taşınır
ya da bu yapıdan beslenir; `MUHASEBE_YOLLARI` beyaz listesi güncellenir
(`/reminders/rules` çıkar, `/fees/plans` girer).

**Yönetici (owner + admin):**
```
Genel Durum /            Asistan /assistant [izin: assistant.use]
ÖĞRENCİ TAKİBİ: Yoklama /attendance · Günlük Rapor /reports/new · Öğrenciler /children
  · Sınıflar /classes · Sağlık /health · Evrak /documents · Yoklama Geçmişi /attendance/history
İLETİŞİM: Mesajlar /messages [izin: messages.center] · Duyurular /announcements · Takvim /calendar
MUHASEBE: Aidatlar /fees · Hatırlatmalar /reminders/manual · Gelir-Gider /finance/analytics
  · Aidat Planları /fees/plans
PERSONEL & SERVİS: Personel /staff · Öğretmen Odası /portal/teacher · İzinler /leave · Servis /transport
KAYIT: Başvurular /lottery/applications [izin: lottery.manage] · Kura /lottery/draw [izin: lottery.manage]
AYARLAR: Okul Ayarları /settings/organization · Hesaplar & Davetler /settings/members [izin: member.invite]
  · Abonelik /settings/subscription [izin: org.subscription] · KVKK & Onaylar /settings/privacy [izin: org.privacy]
```
Yerleşim notları: Asistan üst bloğa (02 §2 gerekçesi); "Yoklama Geçmişi" kümenin sonunda
(denetim işlevi, 02 §3/13 — yalnız yönetici: mevcut izin anahtarlarından uygunu
`packages/shared/src/permissions.ts`'ten SEÇİLİR; uygun anahtar yoksa sidebar rol dallanması
kullanılır — YENİ izin anahtarı İCAT EDİLMEZ); "Aidat Planları" kümenin sonunda (dönem başı
kurulum, 02 §3/12).

**Öğretmen:**
```
Genel Durum / · Öğretmen Odası /portal/teacher
ÖĞRENCİ TAKİBİ: Yoklama · Günlük Rapor · Öğrenciler · Sınıflar · Sağlık
  · İlaç Takibi /portal/teacher?sekme=ilac · Gelişim /portal/teacher?sekme=gelisim · Evrak
İLETİŞİM: Mesajlar /portal/teacher?sekme=mesajlar · Galeri /portal/teacher?sekme=galeri
  · Duyurular · Takvim
PERSONEL & SERVİS: İzinler /leave · Personel /staff · Servis /transport
```
Öğretmen menüsünde OLMAYACAKLAR (02 §4/5, §5 ⛔): Aidatlar, Gelir-Gider, Hatırlatmalar,
Aidat Planları, Okul Ayarları, Anasayfa (veli öğesi), KAYIT ve AYARLAR kümeleri.
(`?sekme=` bağlantılarının çalışır hale gelmesi Faz 3'te; Faz 1'de öğeler eklenir,
Faz 3'e kadar sekme parametresi henüz okunmuyor olabilir — commit sırası: Faz 3
tamamlanmadan öğretmen ◇ öğeleri işaretlenmez, bkz. 1.6.)

**Muhasebe (02 §2 koşullu ağaç — koşul sağlandı):**
```
Genel Durum /
MUHASEBE: Aidatlar /fees · Hatırlatmalar /reminders/manual · Gelir-Gider /finance/analytics
  · Aidat Planları /fees/plans
ÖĞRENCİ TAKİBİ: Öğrenciler /children
```

**Veli (02 §2 + §3/5-11,14):**
```
Anasayfa /portal/parent
Mesajlar #mesajlar · Galeri #galeri · Mazeret Bildir #mazeret · Aidat #aidat
Gelişim & Karne #gelisim · İlaç Takibi #ilac · Servis #servis · Onaylar #onaylar
```
(kategori yok, düz liste; `#` hedefleri Faz 3'te bağlanır)

**Topbar (tüm roller):** "Profil" → **Profilim** (`features/auth/messages.ts:134`).

### 1.4 Rota yönlendirmeleri

`routes/router.tsx`:
- `/reminders/rules` → `<Navigate to="/reminders/manual" replace />` (02 §4/1-2 birleştirme).
  Satır 246-249'daki `YakindaPage` kullanımı kalkar.
- `/branches` → `<Navigate to="/" replace />` (02 §4/3 kaldırma). Satır 266 kalkar.
- Kalıp: `guards.tsx:35` örneği. Rename'lerde rota DEĞİŞMİYOR — başka redirect gerekmez.

`docs/route-redirects.md` (yeni dosya) — kart Adım 5 gereği harita:
| Eski rota | Yeni hedef | Gerekçe |
|---|---|---|
| /reminders/rules | /reminders/manual | Hatırlatmalar birleştirildi (02 §4/1-2) |
| /branches | / | Yer tutucu menüden kaldırıldı; özellik gelince "Şubeler" adıyla dönecek (02 §4/3) |

### 1.5 Doğrulama

- `npm run build` (apps/web içinde) hatasız.
- Grep sıfır-sonuç kontrolü (eski menü adları kodda kalmamalı — test dosyaları hariç
  değil, ONLAR DA güncellenir): `"Öğrenci Kayıt"`, `"Şube & Öğretmenler"`, `"Kura & Sınıf"`,
  `"Evrak Takibi"` (nav bağlamında), `"Aidat Yönetimi"`, `"Manuel Hatırlatma Gönder"`,
  `"Otomatik Hatırlatma Kuralları"`, `"Mesaj Merkezi"`, `"Eğitim Takvimi"`, `"AI Asistan"`,
  `"Sistem Ayarları"`, `"Şube Yönetimi"`, `"Veli Portalı & Durum"`, `"Personel & Vardiya"`,
  `"İzin Yönetimi"`, `"Servis & Taşıma"`, `"Duyurular & İletişim"`, `"Başvurular & Ön Kayıt"`.
- Mevcut testler: `npm run test` — menü etiketi bekleyen testler yeni adlarla güncellenir
  (davranış değişikliği değil, fikstür güncellemesi).

**Anti-kalıp korumaları:** `NavItem`'a `roles` alanı UYDURMA (yok — rol ayrımı sidebar
dallanması/ağaç seçimiyle); yeni `PermissionKey` İCAT ETME; `react-router-dom` import ETME
(paket `react-router` v8); kategori kimliklerini (localStorage `anaokulu_kapali_kategoriler`
anahtarıyla uyum) değiştirirken açık/kapalı durumunun sıfırlanacağını kabul et — kimlikler
yeni kategori adlarına göre yenilenir, eski localStorage değeri zararsız kalır.

---

## Faz 2 · H1 eşitleme (menü adı = sayfa H1)

**Amaç:** Kart Adım 1 + kabul kriteri "her menü adı sayfa H1'i ile aynı". Tümü tek satırlık
katalog değişikliği (`PageContainer title` zincirinden akar — 0.1).

| Sayfa | H1 şimdi | H1 olacak | Dosya:satır |
|---|---|---|---|
| / | Panel | Genel Durum | `features/dashboard/messages.ts:8` (+ satır 62 "Panel yüklenemedi" → "Genel Durum yüklenemedi") |
| /assistant | AI Asistan | Asistan | `features/assistant/messages.ts:7` |
| /portal/teacher | Öğretmen Portalı | Öğretmen Odası | `features/teacher-portal/messages.ts:19` |
| /classes | Sınıflar | (aynı) | — |
| /children | Öğrenciler | (aynı) | — |
| /health | Sağlık & Özel Durum | Sağlık | `features/health/messages.ts:67` |
| /documents | Evrak Takibi | Evrak | `features/documents/messages.ts:51` |
| /reports/new | Günlük Rapor Yazma | Günlük Rapor | `features/reports/messages.ts:20` |
| /fees | Faturalar | Aidatlar | `features/fees/messages.ts:80` |
| /finance/analytics | Gelir-Gider Analizi | Gelir-Gider | `features/finance/messages.ts:33` |
| /reminders/manual | Manuel Hatırlatma | Hatırlatmalar | `features/reminders/messages.ts:58` |
| /staff | Personel & Vardiya | Personel | `features/staff-members/messages.ts:39` |
| /leave | İzin Yönetimi | İzinler | `features/leave/messages.ts:33` |
| /transport | Servis & Taşıma | Servis | `features/transport/messages.ts:20` |
| /messages | Mesaj Merkezi | Mesajlar | `features/messages/messages.ts:24` |
| /announcements | Duyurular | (aynı) | — |
| /calendar | Eğitim Takvimi | Takvim | `features/calendar/messages.ts:11` |
| /lottery/applications | Başvurular | (aynı) | — |
| /lottery/draw | Kura Çekimi | Kura | `features/lottery/messages.ts:140` |
| /settings/organization | Okul Ayarları | (aynı) | — |
| /settings/members | Hesaplar & Davetler | (aynı) | — |
| /settings/profile | Profilim | (aynı) | — |
| /attendance | Yoklama | (aynı) | — |
| /attendance/history | Yoklama Geçmişi | (aynı) | — |
| /fees/plans | Aidat Planları | (aynı) | — |

Dikkat: H1 anahtarının yakın çevresindeki açıklama/`description` metinleri ("Faturalar"
gibi eski adı tekrar eden alt metinler) aynı dosyada taranıp uyumlanır — ör.
`fees/messages.ts` içinde "fatura" sözcüğü YALNIZ belge anlamında kalır (03 §2 sözlüğü:
ekran adı **aidat**, belge **fatura**, tahsilat **para alma işlemi**).

**Doğrulama:** build + her rota için H1 kontrolü Faz 5 gezisinde. Grep: `"Kura Çekimi"`,
`"Günlük Rapor Yazma"`, `"Manuel Hatırlatma"` (H1 bağlamı) → 0 sonuç.
**Anti-kalıp:** H1'i JSX'te elle yazma — daima katalog anahtarı; `PageHeader` bileşenine
dokunma (görsel değişiklik yasak).

---

## Faz 3 · Sekme/kart adresleme (◇ adayları — yeni sayfa AÇMADAN)

**Amaç:** 02 §3'ün 14 adayı. Sayfa içeriği/işlevi DEĞİŞMEZ; yalnız adres kazandırılır.

### 3.1 Öğretmen Odası sekmeleri → `?sekme=` parametresi

`routes/portal/teacher.tsx:73`'teki `useState('mesajlar')` şu davranışla genişletilir:
- İlk değer `useSearchParams`'tan okunur (`?sekme=ilac` → `ilac`; geçersiz/boş → `mesajlar`).
- Sekme değişince parametre güncellenir (`setSearchParams`, `replace: true`).
- Kopyalanacak kalıp: react-router v8 `useSearchParams` (guards.tsx'teki `useLocation`
  importuyla aynı paketten). Sekme kimlikleri MEVCUT kimliklerdir (`sekme-cubugu.tsx`):
  `mesajlar, galeri, ilac, gelisim` menüden bağlanan dörttür.
- Sidebar'da bu dört öğenin "aktif" vurgusu: yalnız rota eşleşmesi yeterli DEĞİL (dördü aynı
  rotada) — `NavLink` yerine parametre karşılaştıran küçük bir aktiflik kontrolü gerekir
  (sidebar öğe bileşeninde `useLocation().search` ile). "Öğretmen Odası" ana öğesi yalnız
  parametresiz durumda aktif olur (`end` mantığı).

### 3.2 Veli kartları → sayfa içi kaydırma çıpaları

- Kart sarmalayıcılarına `id` verilir: `mesajlar, galeri, mazeret, aidat, gelisim, ilac,
  servis, onaylar` (`routes/portal/parent.tsx:142-233` içindeki ilgili kart bileşenlerinin
  dış sarmalayıcısında). "Gelişim & Karne" tek menü öğesi → `karne-karti` + `gelisim-karti`
  ardışık; çıpa ilkinin üstüne. "Onaylar" → `kvkk-karti`.
- Sidebar veli öğeleri `/portal/parent#mesajlar` biçiminde bağlanır; sayfada hash'i izleyen
  küçük bir `useEffect` (`location.hash` → `scrollIntoView({behavior:'smooth'})`).
- Veli menüsünde "Anasayfa" parametresiz `/portal/parent` — hash'li öğelerden ayrışır.

### 3.3 Doğrulama

- `/portal/teacher?sekme=galeri` doğrudan açıldığında Galeri sekmesi gelir; yenile → kalır.
- Veli menüsünden "Aidat" tıklanınca kart görünür alana kayar.
- Sekme değişimi tarayıcı geçmişini ŞİŞİRMEZ (`replace: true`).
- build + test.

**Anti-kalıp korumaları:** Yeni rota/sayfa oluşturma (kart YAPMA); kartları ayrı bileşen
ağacına taşıma; `scrollIntoView` dışında kaydırma kütüphanesi ekleme; sekme kimliklerini
Türkçeleştirmek için MEVCUT kimlikleri değiştirme (localStorage/messages eşleşmeleri bozulur).

---

## Faz 4 · Metin düzeltmeleri (03 §1 + §2)

**Amaç:** Kart Adım 4-6. 03 §1'in geçerli 97 bulgusu (95 yerinde + #12/#13 kaymış satırda;
#4 → `layout/messages.ts:21`, #5 → `:17`) + §2 sözlüğünün temsilci konumları.

Dosya bazında gruplar (uygulayıcı her grubu tek commit'te işleyebilir):

1. **Kabuk:** #4 telif metni satır 21 ("Anasayfa Kayıt Portalı" sorunu — satır 21'deki
   `telif.portal: 'Anaokulu Kayıt Portalı'` → sidebar başlık altyazısıyla aynı ada:
   `'Okul Yönetim Sistemi'`); #5 MEB şeridi `:17` → "T.C. Millî Eğitim Bakanlığı";
   #10 `topbar.tsx:33` 'KY' → 'K'. Ayrıca 03 §3.1: `sidebar.tsx:276` ve `topbar.tsx:114,120`
   sabit metinleri `LAYOUT_METIN.menu.*` anahtarlarına bağlanır (ölü anahtar canlanır);
   `sidebar-badge.tsx:16` «99+» kataloğa.
2. **Giriş/kapı:** #11 (`auth/messages.ts:23`), #12 (`:70`), #13 (`:105` → "Hesap Oluştur";
   sözlük gereği `:32` "Hesap Aç" da → "Hesap Oluştur"), #14 (`route-messages.ts:22`;
   sözlük: `:23` "Panele Dön" → "Genel Durum'a dön"), #15 (`yakinda.tsx:17`). 03 §3.1 auth
   form etiketleri (`login.tsx:36,48`, `register.tsx:71,83,98-99`, `forgot-password.tsx:54`,
   `reset-password.tsx:68,80`, `invite.tsx:203,214`) `AUTH_METIN`'e taşınır.
   `guards.tsx:17` «Yükleniyor» kataloğa.
3. **Durum etiketleri (tek kaynak):** #16-17 "Geç" → "Geç geldi" (`attendance-toggle.tsx:25`,
   `attendance/messages.ts:70`, sözlük gereği `dashboard/messages.ts:17`); #18 veli aidat
   durum kopyası SİLİNMEZ → `FEE_STATUS_LABEL`'dan (`fee-status-badge.tsx:24-30`, export
   mevcut) OKUR; #19 `subscription/messages.ts:30` → "Tekrar dene".
4. **Öğrenci/sınıf:** #20-26 (rapor satırları geçerli). #25 "Yeni Sınıf" → "Sınıf Ekle".
5. **Yoklama/rapor + yapay zekâ ailesi:** #27-34; tüm "AI" geçişleri → "yapay zekâ"
   çekimleri (#30-45 kalıbı; büyük "ORTAK" düzeltmeleri dahil).
6. **Finans:** #35-53 (19 bulgu; satırlar birebir geçerli). "Kayıt Şubesi" → "Kayıt Sınıfı"
   ailesi dahil.
7. **Kura/evrak/sağlık:** #54-64 (kriptografi jargonu sadeleştirme #54 uzun metniyle;
   #62 "Listede Bekleyen" → "Sırada Kalan"; #63-64 Şube → Sınıf).
8. **Personel/servis:** #65-72 (#69 İptal → Vazgeç; sözlük gereği `bekleyen-mazeretler.tsx:225`,
   `privacy.tsx:480`, `confirm-dialog.tsx:53` varsayılanı ve `documents/messages.ts:153`
   «Kapat» da → "Vazgeç").
9. **İletişim/takvim/medya:** #73 (UUID sızıntısı → yedek metin "Bilinmeyen konuşma",
   `routes/messages/index.tsx:158`), #74-80.
10. **Öğretmen Portalı:** #81-88 (#81 "GÜNLÜK YOKLAMA" → "Günlük Yoklama" — rapor
    önerisi uygulanır; dosya başındaki "literal içerik kasıtlı" yorumu güncellenir).
11. **Veli Portalı:** #89-96 (veli yüzeyi "siz" hitabına çekilir). Not: 03 §4/6 uyarınca
    KVKK tür/kanal etiketleri `privacy/messages.ts` kopyasıyla EŞ tutulur — iki dosyada da
    aynı düzeltme.
12. **Ayarlar/platform + shared:** #97 (`privacy/messages.ts:85-88`), #98, #99
    ("Platform Admin" → "Platform Yönetimi"), #100 (`shared/lottery.ts:190`),
    #101 (`announcement-templates.ts:121` kıvrık kesme).
13. **Sözlük artıkları (03 §2, temsilci konumlar):** "Panele Git" (`onboarding/messages.ts:57`)
    → "Genel Durum'a git"; öğrenci "Sil" butonu fiilen arşivliyorsa etiketi "Arşivle"
    (`children/messages.ts:167` çevresi — YALNIZ etiket, davranışa dokunulmaz); hitap
    tablosundaki kalan karışık satırlar ilgili yüzey kuralına çekilir (personel "sen",
    veli "siz").
14. **Tekil kaçaklar (03 §3.1):** `bekleyen-mazeretler.tsx:225`, `belge-govde.tsx:150,190`,
    `report-photos.tsx:85` / `view.tsx:184` «?», parent-portal ayırıcıları — kataloğa.
    (`members.tsx` ROL_ETIKET mükerrerliği 03 §4 kapsam dışı bulgusudur — DOKUNULMAZ.)

**Doğrulama:** build + test; grep örneklemi: `"AI "` (kullanıcı metni bağlamında) → 0;
`"Org'da"` → 0; `"Şube"` yalnız bilinçli kalan yerlerde (grep sonucu elle gözden geçirilir);
`"GDPR"` → 0; `"Yeniden Dene"` → 0.
**Anti-kalıp:** Veritabanı enum DEĞERLERİNE dokunma (yalnız etiket eşlemeleri — CLAUDE.md);
rapor kapsamı dışındaki metinleri "hazır elim değmişken" düzeltme (kapsam dışı bulgu olarak
listele); test metin fikstürlerini köre güncelleme yerine yeni metinle bilinçli eşle.

---

## Faz 5 · Uçtan uca doğrulama + kapanış

1. `npm run build` ve `npm run lint` (apps/web) — çıktı kullanıcıya gösterilir (kart kuralı).
2. `npm run test` — tamamı yeşil.
3. **Rota gezisi (ölü link kontrolü, kabul kriteri):** dört rolle (owner, teacher,
   accounting, parent) menüdeki HER öğe tıklanır — Playwright araçlarıyla veya elle;
   her varışta H1 == menü adı doğrulanır (0.3/3'teki bilinçli istisnalar hariç).
   `/reminders/rules` ve `/branches` eski adresleri yönlendirme yapar.
4. **i18n eksik anahtar raporu:** tek dil Türkçe (0.1) — "bir dilde olup diğerinde eksik"
   durumu yapısal olarak imkânsız; kapanış raporuna bu tespit yazılır (kart Adım 7 yanıtı).
5. **Dört rolün yeni menü ağacı** kapanış raporunda çizilir (kart Adım 8).
6. Kapanış raporu: `docs/audit/15-bilgi-mimarisi-uygulama.md` — uygulanan/ertelenen/istisna
   listeleri (0.3), kapsam dışı bulgular, YakindaPage silme sorusu.
7. Commit'ler Türkçe Conventional Commits (`feat|fix|docs|test|refactor|chore`) + Fable
   trailer; faz başına en az bir commit. Push YOK (toplu push politikası).

---

## Uygulama sırası ve oturum önerisi

| Oturum | Fazlar | Tahmini dokunulan dosya |
|---|---|---|
| 1 | Faz 1 + Faz 2 | ~35 (nav, sidebar, router, 15 messages.ts, testler) |
| 2 | Faz 3 + Faz 4 (grup 1-7) | ~25 |
| 3 | Faz 4 (grup 8-14) + Faz 5 | ~20 + rapor |

Her oturum sonunda build+test yeşil olmalı (yarım bırakılan faz commit'lenmez).
