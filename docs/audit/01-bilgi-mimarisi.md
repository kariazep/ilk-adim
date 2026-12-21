# 01 · Bilgi Mimarisi Envanteri (G01)

**Tarih:** 2026-08-08 · **Dal:** `feat/g01-bilgi-mimarisi` · **Tip:** Keşif (salt-okunur)
**Yöntem:** Router/nav/guard/izin katmanı elle okundu; 48 rota sayfası 3 paralel ajanla tarandı
(H1 metni, sayfa-içi yetki kapıları, iç linkler); 6 örneklem satır kaynak koddan elle doğrulandı,
rapor sonrasında 3 ajanlık bağımsız çapraz-kontrol turu koşuldu.

**Kaynak dosyalar (gerçeğin tek kaynağı):**

| Katman | Dosya |
|---|---|
| Rota tanımları | `apps/web/src/routes/router.tsx` |
| Menü öğeleri (etiket/ikon/izin) | `apps/web/src/components/layout/nav-items.ts` |
| Menü render + rol dallanması | `apps/web/src/components/layout/sidebar.tsx` |
| Rota koruyucuları (guard) | `apps/web/src/routes/guards.tsx` |
| İzin → rol matrisi | `packages/shared/src/permissions.ts` |
| Rol listesi | `packages/shared/src/roles.ts` |
| Üst şerit (profil/çıkış menüsü) | `apps/web/src/components/layout/topbar.tsx` |

---

## §0 · Rol modeli — kart ile kodun uyuşmazlığı

Görev kartı ve CLAUDE.md dört rol sayar: **yönetici, öğretmen, muhasebe, veli**.
Kodda tanımlı roller (`packages/shared/src/roles.ts:2`) ise şunlardır:

| Kod rolü | Ekran etiketi (`apps/web/src/components/ui/role-badge.tsx:17-22`) | Bu rapordaki bölüm |
|---|---|---|
| `owner` | Kurucu | §1 Yönetici (owner+admin birlikte, farklar işaretli) |
| `admin` | Yönetici | §1 Yönetici |
| `teacher` | Öğretmen | §2 Öğretmen |
| `parent` | Veli | §4 Veli |
| — | — | §3 Muhasebe: **kodda böyle bir rol YOK** (ayrıntı §3) |

Ayrıca rol olmayan iki yüzey vardır: `profiles.is_platform_admin` bayrağı (platform yöneticisi,
§5.3) ve oturumsuz/herkese açık sayfalar (§5.4).

**Menü görünürlüğünün üç katmanı** (bir öğenin görünmesi ≠ sayfanın kullanılabilmesi):

1. **Rota guard'ları** (`apps/web/src/routes/guards.tsx`): `RequireAuth` → `RequireOrg` →
   `RequireActiveSubscription` → `AppShell` → `RequireStaff`. Veli (`parent`) `RequireStaff`
   kapsamındaki tüm rotalardan `/portal/parent`'a geri yönlendirilir (`guards.tsx:61-66`).
2. **Sidebar filtresi** (`apps/web/src/components/layout/sidebar.tsx:240-255`): veli yalnız
   "Veli Portalı & Durum" öğesini görür, kategoriler tamamen boş; diğer roller için her öğenin
   `izin` alanı `usePermission().can(...)` ile süzülür — **`izin` alanı olmayan öğe herkese görünür**.
3. **Sayfa-içi kapılar**: birçok sayfa kendi içinde `can('...')` ile ya tüm içeriği kilitler
   (kilit ikonlu "yetkisiz" boş-durumu) ya da yalnız eylem butonlarını gizler. Bulgu 6.2'de
   bu üç katmanın çeliştiği yerler listelenmiştir.

Yapısal olarak dördüncü, bugün **uykuda** bir katman daha vardır: kategori-düzeyi izin haritası
`KATEGORI_IZNI` (`nav-items.ts:117`, uygulaması `sidebar.tsx:252-253`) — bugün boş (`{}`) olduğu
için davranışsal etkisi sıfırdır, gelecekteki kategori-geneli kısıtlamalar için sözleşme olarak
korunur (dosya içi yorum).

---

## §1 · Yönetici (owner "Kurucu" + admin "Yönetici")

`owner` ve `admin` menüleri iki satır dışında birebir aynıdır; farklar **Görünürlük koşulu**
kolonunda işaretlidir. Sidebar iki bloktan oluşur: üst blok (kategorisiz portal öğeleri) +
açılır-kapanır kategoriler.

| Sıra | Ana menü | Alt menü | Rota (URL) | Bileşen dosyası | Sayfa içi H1 başlığı | Görünürlük koşulu |
|---|---|---|---|---|---|---|
| 1 | — (üst blok) | Genel Durum | `/` | `apps/web/src/routes/dashboard.tsx` | Panel | izin filtresi yok (parent hariç tüm roller) |
| 2 | — (üst blok) | Öğretmen Portalı | `/portal/teacher` | `apps/web/src/routes/portal/teacher.tsx` | Öğretmen Portalı | izin filtresi yok; sekmelerde yazma yalnız teacher, owner/admin salt-okunur |
| 3 | — (üst blok) | Veli Portalı & Durum | `/portal/parent` | `apps/web/src/routes/portal/parent.tsx` | Hoş Geldiniz, ‹ad soyad› (dinamik) | izin filtresi yok; veli-bağı olmayan personel boş-durum görür (Bulgu 6.2c) |
| 4 | Kayıt & Yerleştirme | Başvurular & Bekleme | `/lottery/applications` | `apps/web/src/routes/lottery/applications.tsx` | Başvurular | `izin: lottery.manage` (owner/admin) |
| 5 | Kayıt & Yerleştirme | Öğrenci Kayıt | `/children` | `apps/web/src/routes/children/index.tsx` | Öğrenciler | izin filtresi yok; sayfada parent'a yetkisiz ekranı |
| 6 | Kayıt & Yerleştirme | Kura & Sınıf Dağıtımı | `/lottery/draw` | `apps/web/src/routes/lottery/draw.tsx` | Kura Çekimi | `izin: lottery.manage` (owner/admin) |
| 7 | Kayıt & Yerleştirme | Şube & Öğretmenler | `/classes` | `apps/web/src/routes/classes/index.tsx` | Sınıflar | izin filtresi yok |
| 8 | Öğrenci İzleme | Evrak Takibi | `/documents` | `apps/web/src/routes/documents/index.tsx` | Evrak Takibi | izin filtresi yok; eylemler `documents.manage` |
| 9 | Öğrenci İzleme | Sağlık & Özel Durum | `/health` | `apps/web/src/routes/health/index.tsx` | Sağlık & Özel Durum | izin filtresi yok; eylemler `health.manage` |
| 10 | Öğrenci İzleme | Yoklama | `/attendance` | `apps/web/src/routes/attendance/index.tsx` | Yoklama | izin filtresi yok; sayfa `attendance.take` ister |
| 11 | Öğrenci İzleme | Günlük Rapor | `/reports/new` | `apps/web/src/routes/reports/new.tsx` | Günlük Rapor Yazma | izin filtresi yok; sayfa `report.write` ister |
| 12 | Finans & Muhasebe | Aidat Yönetimi | `/fees` | `apps/web/src/routes/fees/index.tsx` | Faturalar | izin filtresi yok; sayfanın TAMAMI `fees.manage` (owner/admin) kilitli — Bulgu 6.2b |
| 13 | Finans & Muhasebe | Gelir-Gider Analizi | `/finance/analytics` | `apps/web/src/routes/finance/analytics.tsx` | Gelir-Gider Analizi | izin filtresi yok; sayfanın TAMAMI `expense.manage` (owner/admin) kilitli — Bulgu 6.2b |
| 14 | Finans & Muhasebe | Manuel Hatırlatma Gönder | `/reminders/manual` | `apps/web/src/routes/reminders/manual.tsx` | Manuel Hatırlatma | izin filtresi yok; sayfanın TAMAMI `reminders.use` (owner/admin) kilitli — Bulgu 6.2b |
| 15 | Finans & Muhasebe | Otomatik Hatırlatma Kuralları | `/reminders/rules` | `apps/web/src/routes/yakinda.tsx` | Otomatik Hatırlatma Kuralları (yer tutucu) | izin filtresi yok — "Yakında" sayfası, Bulgu 6.1 |
| 16 | Personel & Servis | Personel & Vardiya | `/staff` | `apps/web/src/routes/staff/index.tsx` | Personel & Vardiya | izin filtresi yok; ekle/arşivle `staff.manage` |
| 17 | Personel & Servis | İzin Yönetimi | `/leave` | `apps/web/src/routes/leave/index.tsx` | İzin Yönetimi | izin filtresi yok; onay/red `leave.manage` |
| 18 | Personel & Servis | Servis & Taşıma | `/transport` | `apps/web/src/routes/transport/index.tsx` | Servis & Taşıma | izin filtresi yok; ekle/sil/ata `transport.manage` |
| 19 | İletişim & Takvim | Duyurular & İletişim | `/announcements` | `apps/web/src/routes/announcements/index.tsx` | Duyurular | izin filtresi yok; Oluştur sekmesi `announcement.publish` |
| 20 | İletişim & Takvim | Mesaj Merkezi | `/messages` | `apps/web/src/routes/messages/index.tsx` | Mesaj Merkezi | `izin: messages.center` (owner/admin, salt-okunur) |
| 21 | İletişim & Takvim | Eğitim Takvimi | `/calendar` | `apps/web/src/routes/calendar/index.tsx` | Eğitim Takvimi | izin filtresi yok; CRUD `calendar.manage` |
| 22 | Okul Yönetimi | Şube Karşılaştırma | `/branches` | `apps/web/src/routes/yakinda.tsx` | Şube Karşılaştırma (yer tutucu) | izin filtresi yok — "Yakında" sayfası, Bulgu 6.1 |
| 23 | Okul Yönetimi | Sistem Ayarları | `/settings/organization` | `apps/web/src/routes/settings/organization.tsx` | Okul Ayarları | izin filtresi yok; sayfanın TAMAMI `org.settings` (owner/admin) kilitli — Bulgu 6.2b |
| 24 | Okul Yönetimi | Hesaplar & Davetler | `/settings/members` | `apps/web/src/routes/settings/members.tsx` | Hesaplar & Davetler | `izin: member.invite` (owner/admin) |
| 25 | Okul Yönetimi | AI Asistan | `/assistant` | `apps/web/src/routes/assistant.tsx` | AI Asistan | `izin: assistant.use` (owner/admin) |
| 26 | Okul Yönetimi | Abonelik | `/settings/subscription` | `apps/web/src/routes/settings/subscription.tsx` | Abonelik | `izin: org.subscription` — **yalnız owner**; admin menüde GÖRMEZ |
| 27 | Okul Yönetimi | KVKK & Onaylar | `/settings/privacy` | `apps/web/src/routes/settings/privacy.tsx` | KVKK & Onaylar | `izin: org.privacy` — **yalnız owner**; admin menüde GÖRMEZ |
| 28 | Topbar kullanıcı menüsü | Profil | `/settings/profile` | `apps/web/src/routes/settings/profile.tsx` | Profilim | tüm roller (`topbar.tsx:189`, etiket `auth/messages.ts:106`) — sidebar'da YOK, Bulgu 6.3d; etiket ≠ H1, Bulgu 6.4/12 |
| 29 | Topbar kullanıcı menüsü | Çıkış Yap | → `/login` | `apps/web/src/components/layout/topbar.tsx` | — (eylem, sayfa değil) | tüm roller |

### Yönetici menü ağacı (owner; admin farkları işaretli)

```
İLK ADIM PORTAL — sidebar (apps/web/src/components/layout/sidebar.tsx)
├─ Genel Durum ······················ /
├─ Öğretmen Portalı ·················· /portal/teacher
├─ Veli Portalı & Durum ·············· /portal/parent
├─ KAYIT & YERLEŞTİRME
│  ├─ Başvurular & Bekleme ··········· /lottery/applications
│  ├─ Öğrenci Kayıt ·················· /children
│  ├─ Kura & Sınıf Dağıtımı ·········· /lottery/draw
│  └─ Şube & Öğretmenler ············· /classes
├─ ÖĞRENCİ İZLEME
│  ├─ Evrak Takibi ··················· /documents
│  ├─ Sağlık & Özel Durum ············ /health
│  ├─ Yoklama ························ /attendance
│  └─ Günlük Rapor ··················· /reports/new
├─ FİNANS & MUHASEBE
│  ├─ Aidat Yönetimi ················· /fees
│  ├─ Gelir-Gider Analizi ············ /finance/analytics
│  ├─ Manuel Hatırlatma Gönder ······· /reminders/manual
│  └─ Otomatik Hatırlatma Kuralları ·· /reminders/rules      [YAKINDA yer tutucu]
├─ PERSONEL & SERVİS
│  ├─ Personel & Vardiya ············· /staff
│  ├─ İzin Yönetimi ·················· /leave
│  └─ Servis & Taşıma ················ /transport
├─ İLETİŞİM & TAKVİM
│  ├─ Duyurular & İletişim ··········· /announcements
│  ├─ Mesaj Merkezi ·················· /messages
│  └─ Eğitim Takvimi ················· /calendar
├─ OKUL YÖNETİMİ
│  ├─ Şube Karşılaştırma ············· /branches             [YAKINDA yer tutucu]
│  ├─ Sistem Ayarları ················ /settings/organization
│  ├─ Hesaplar & Davetler ············ /settings/members
│  ├─ AI Asistan ····················· /assistant
│  ├─ Abonelik ······················· /settings/subscription  [yalnız owner — admin görmez]
│  └─ KVKK & Onaylar ················· /settings/privacy       [yalnız owner — admin görmez]
├─ Showcase (dev) ···················· /dev/showcase          [yalnız DEV derlemesi]
└─ (footer: kullanıcı kartı + tema anahtarı + telif bloğu)

Topbar (apps/web/src/components/layout/topbar.tsx)
└─ ‹kullanıcı adı› ▾
   ├─ Profil ························· /settings/profile
   └─ Çıkış Yap ······················ → /login
```

---

## §2 · Öğretmen (teacher)

Sidebar filtresi öğretmenden şu öğeleri gizler: Başvurular & Bekleme, Kura & Sınıf Dağıtımı
(`lottery.manage`), Mesaj Merkezi (`messages.center`), Hesaplar & Davetler (`member.invite`),
AI Asistan (`assistant.use`), Abonelik (`org.subscription`), KVKK & Onaylar (`org.privacy`).
Kalan her öğe görünür — ancak 4'ünün sayfası öğretmene tamamen kilitlidir (⚠ işaretli, Bulgu 6.2b).

| Sıra | Ana menü | Alt menü | Rota (URL) | Bileşen dosyası | Sayfa içi H1 başlığı | Görünürlük koşulu |
|---|---|---|---|---|---|---|
| 1 | — (üst blok) | Genel Durum | `/` | `apps/web/src/routes/dashboard.tsx` | Panel | görünür; teacher'a özel "Sınıflarım Bugün" alt başlığı + hızlı eylemler |
| 2 | — (üst blok) | Öğretmen Portalı | `/portal/teacher` | `apps/web/src/routes/portal/teacher.tsx` | Öğretmen Portalı | görünür; okunmamış-mesaj rozeti yalnız teacher'da |
| 3 | — (üst blok) | Veli Portalı & Durum | `/portal/parent` | `apps/web/src/routes/portal/parent.tsx` | Hoş Geldiniz, ‹ad soyad› (dinamik) | görünür; veli-bağı yoksa boş-durum (Bulgu 6.2c) |
| 4 | Kayıt & Yerleştirme | Öğrenci Kayıt | `/children` | `apps/web/src/routes/children/index.tsx` | Öğrenciler | görünür; "Öğrenci Ekle" butonu gizli (`child.create`) |
| 5 | Kayıt & Yerleştirme | Şube & Öğretmenler | `/classes` | `apps/web/src/routes/classes/index.tsx` | Sınıflar | görünür; "Yeni Sınıf" gizli (`class.manage`) |
| 6 | Öğrenci İzleme | Evrak Takibi | `/documents` | `apps/web/src/routes/documents/index.tsx` | Evrak Takibi | görünür; `documents.manage` teacher'ı kapsar (kendi sınıfı RLS'te daraltılır) |
| 7 | Öğrenci İzleme | Sağlık & Özel Durum | `/health` | `apps/web/src/routes/health/index.tsx` | Sağlık & Özel Durum | görünür; `health.manage` teacher'ı kapsar |
| 8 | Öğrenci İzleme | Yoklama | `/attendance` | `apps/web/src/routes/attendance/index.tsx` | Yoklama | görünür; "Geçmiş" butonu gizli (`attendance.history` owner/admin) |
| 9 | Öğrenci İzleme | Günlük Rapor | `/reports/new` | `apps/web/src/routes/reports/new.tsx` | Günlük Rapor Yazma | görünür; `report.write` teacher'ı kapsar |
| 10 | Finans & Muhasebe | Aidat Yönetimi | `/fees` | `apps/web/src/routes/fees/index.tsx` | Faturalar | ⚠ menüde görünür ama sayfa `fees.manage` ile TAMAMEN kilitli → yetkisiz ekranı |
| 11 | Finans & Muhasebe | Gelir-Gider Analizi | `/finance/analytics` | `apps/web/src/routes/finance/analytics.tsx` | Gelir-Gider Analizi | ⚠ menüde görünür ama sayfa `expense.manage` ile TAMAMEN kilitli |
| 12 | Finans & Muhasebe | Manuel Hatırlatma Gönder | `/reminders/manual` | `apps/web/src/routes/reminders/manual.tsx` | Manuel Hatırlatma | ⚠ menüde görünür ama sayfa `reminders.use` ile TAMAMEN kilitli |
| 13 | Finans & Muhasebe | Otomatik Hatırlatma Kuralları | `/reminders/rules` | `apps/web/src/routes/yakinda.tsx` | Otomatik Hatırlatma Kuralları (yer tutucu) | görünür — "Yakında" sayfası |
| 14 | Personel & Servis | Personel & Vardiya | `/staff` | `apps/web/src/routes/staff/index.tsx` | Personel & Vardiya | görünür; salt-okunur (ekle/arşivle `staff.manage` ile gizli) |
| 15 | Personel & Servis | İzin Yönetimi | `/leave` | `apps/web/src/routes/leave/index.tsx` | İzin Yönetimi | görünür; yalnız kendi talebini açar, onay/red gizli (`leave.manage`) |
| 16 | Personel & Servis | Servis & Taşıma | `/transport` | `apps/web/src/routes/transport/index.tsx` | Servis & Taşıma | görünür; salt-okunur (yönetim eylemleri `transport.manage` ile gizli) |
| 17 | İletişim & Takvim | Duyurular & İletişim | `/announcements` | `apps/web/src/routes/announcements/index.tsx` | Duyurular | görünür; `announcement.publish` teacher'ı kapsar |
| 18 | İletişim & Takvim | Eğitim Takvimi | `/calendar` | `apps/web/src/routes/calendar/index.tsx` | Eğitim Takvimi | görünür; etkinlik CRUD gizli (`calendar.manage`) |
| 19 | Okul Yönetimi | Şube Karşılaştırma | `/branches` | `apps/web/src/routes/yakinda.tsx` | Şube Karşılaştırma (yer tutucu) | görünür — "Yakında" sayfası |
| 20 | Okul Yönetimi | Sistem Ayarları | `/settings/organization` | `apps/web/src/routes/settings/organization.tsx` | Okul Ayarları | ⚠ menüde görünür ama sayfa `org.settings` ile TAMAMEN kilitli |
| 21 | Topbar kullanıcı menüsü | Profil | `/settings/profile` | `apps/web/src/routes/settings/profile.tsx` | Profilim | tüm roller; etiket ≠ H1 (Bulgu 6.4/12) |
| 22 | Topbar kullanıcı menüsü | Çıkış Yap | → `/login` | `apps/web/src/components/layout/topbar.tsx` | — (eylem) | tüm roller |

### Öğretmen menü ağacı

```
İLK ADIM PORTAL — sidebar
├─ Genel Durum ······················ /
├─ Öğretmen Portalı ·················· /portal/teacher        [okunmamış-mesaj rozeti]
├─ Veli Portalı & Durum ·············· /portal/parent         [veli-bağı yoksa boş]
├─ KAYIT & YERLEŞTİRME
│  ├─ Öğrenci Kayıt ·················· /children
│  └─ Şube & Öğretmenler ············· /classes
├─ ÖĞRENCİ İZLEME
│  ├─ Evrak Takibi ··················· /documents
│  ├─ Sağlık & Özel Durum ············ /health
│  ├─ Yoklama ························ /attendance
│  └─ Günlük Rapor ··················· /reports/new
├─ FİNANS & MUHASEBE
│  ├─ Aidat Yönetimi ················· /fees                  [⚠ sayfa yetkisiz ekranı]
│  ├─ Gelir-Gider Analizi ············ /finance/analytics     [⚠ sayfa yetkisiz ekranı]
│  ├─ Manuel Hatırlatma Gönder ······· /reminders/manual      [⚠ sayfa yetkisiz ekranı]
│  └─ Otomatik Hatırlatma Kuralları ·· /reminders/rules       [YAKINDA yer tutucu]
├─ PERSONEL & SERVİS
│  ├─ Personel & Vardiya ············· /staff                 [salt-okunur]
│  ├─ İzin Yönetimi ·················· /leave                 [yalnız kendi talebi]
│  └─ Servis & Taşıma ················ /transport             [salt-okunur]
├─ İLETİŞİM & TAKVİM
│  ├─ Duyurular & İletişim ··········· /announcements
│  └─ Eğitim Takvimi ················· /calendar              [salt-okunur]
├─ OKUL YÖNETİMİ
│  ├─ Şube Karşılaştırma ············· /branches              [YAKINDA yer tutucu]
│  └─ Sistem Ayarları ················ /settings/organization [⚠ sayfa yetkisiz ekranı]
└─ Showcase (dev) ···················· /dev/showcase          [yalnız DEV derlemesi]

Topbar
└─ ‹kullanıcı adı› ▾ → Profil (/settings/profile) · Çıkış Yap
```

---

## §3 · Muhasebe — kodda karşılığı olmayan rol

**Bu rol uygulamada mevcut değildir.** Kanıt:

- `packages/shared/src/roles.ts:2` — `ROLES = ['owner', 'admin', 'teacher', 'parent']`;
  `muhasebe`/`accounting` benzeri bir değer yok.
- Kod genelinde (apps/web/src + packages/shared/src) "muhasebe" sözcüğü yalnız üç yerde geçer,
  üçü de rol değildir:
  1. `apps/web/src/components/layout/nav-items.ts:57` — "Finans & Muhasebe" **kategori başlığı**
     (yalnız görsel gruplama etiketi).
  2. `apps/web/src/features/official-letter/messages.ts:83` — aidat makbuzu resmî yazısındaki
     "Muhasebe / Gelir Kabul Yetkilisi" **imza unvanı** (serbest metin).
  3. `packages/shared/src/announcement-templates.ts:78` — duyuru şablonu imzası
     "Okul Yönetimi / Muhasebe Birimi" (serbest metin).
- Finansal ekranların tamamı (`/fees`, `/fees/plans`, `/finance/analytics`, `/reminders/manual`)
  `fees.manage` / `expense.manage` / `reminders.use` izinleriyle **owner/admin**'e bağlanmıştır
  (`packages/shared/src/permissions.ts:23,127,135`); ayrı bir muhasebe rolü tanımlanmamıştır.

Dolayısıyla bu bölümün menü tablosu ve ağacı **boştur**. Kart/CLAUDE.md'deki rol listesi ile
kodun rol modeli arasındaki bu fark Bulgu 6.7a olarak kayıtlıdır. (Öneri yazmak bu görevin
kapsamı dışındadır — sonraki görev.)

---

## §4 · Veli (parent)

Veli, sidebar'da tek öğe görür (`sidebar.tsx:240-243`); kategori blokları hiç render edilmez
(`sidebar.tsx:245-247`). Rota düzeyinde de `RequireStaff` (`guards.tsx:61-66`) veliyi personel
rotalarından `/portal/parent`'a geri yönlendirir — menü ile guard aynı kuralı iki katmanda uygular.

| Sıra | Ana menü | Alt menü | Rota (URL) | Bileşen dosyası | Sayfa içi H1 başlığı | Görünürlük koşulu |
|---|---|---|---|---|---|---|
| 1 | — (üst blok) | Veli Portalı & Durum | `/portal/parent` | `apps/web/src/routes/portal/parent.tsx` | Hoş Geldiniz, ‹ad soyad› (dinamik) | `rol === 'parent'` dallanması — velinin gördüğü TEK menü öğesi; okunmamış-mesaj rozeti taşır |
| 2 | Topbar kullanıcı menüsü | Profil | `/settings/profile` | `apps/web/src/routes/settings/profile.tsx` | Profilim | tüm roller — `RequireStaff` DIŞINDA tutulan iki personel-dışı rotadan biri (`router.tsx:187-191`); etiket ≠ H1 (Bulgu 6.4/12) |
| 3 | Topbar kullanıcı menüsü | Çıkış Yap | → `/login` | `apps/web/src/components/layout/topbar.tsx` | — (eylem) | tüm roller |

Velinin tek sayfası içerik olarak zengindir (tek sayfaya sıkıştırma — Bulgu 6.6b): karşılama
banner'ı + çoklu-çocuk seçici, Künye, QR (yakında), Bildirim (yakında), Okul İletişim, Karne,
Mesajlar, Galeri, Aidat, İlaç, Gelişim, Mazeret Bildir, Kişiler, Servis Bilgisi, KVKK, Duyurular
ve Etkinlikler kartları — tamamı `/portal/parent` altında, alt rota yok.

### Veli menü ağacı

```
İLK ADIM PORTAL — sidebar
└─ Veli Portalı & Durum ·············· /portal/parent   [tek öğe; kategoriler boş]
   (sayfa içi kartlar: Künye · QR* · Bildirim* · Okul İletişim · Karne · Mesajlar
    · Galeri · Aidat · İlaç · Gelişim · Mazeret Bildir · Kişiler · Servis · KVKK
    · Duyurular · Etkinlikler        [* = yakında]  — alt rota YOK, hepsi tek URL)

Topbar
└─ ‹kullanıcı adı› ▾ → Profil (/settings/profile) · Çıkış Yap

(DEV derlemesinde sidebar velide de "Showcase (dev)" linkini gösterir — Bulgu 6.5c)
```

---

## §5 · Menü dışı yüzeyler (envanterin tamamlanması için)

### 5.1 Sayfa-içi linklerle erişilen alt sayfalar (menüde yok, akış içinde erişilir)

| Rota (URL) | Bileşen dosyası | Sayfa içi H1 başlığı | Erişim yolu |
|---|---|---|---|
| `/children/new` | `apps/web/src/routes/children/form.tsx` | Öğrenci Ekle | `/children` "Öğrenci Ekle" butonu; `/classes/:classId` "Ekle" |
| `/children/:childId` | `apps/web/src/routes/children/detail.tsx` | ‹çocuğun adı soyadı› (dinamik) | `/children` tablosu; `/classes/:classId` öğrenci listesi |
| `/children/:childId/edit` | `apps/web/src/routes/children/form.tsx` | Öğrenciyi Düzenle | `/children/:childId` "Düzenle" |
| `/classes/:classId` | `apps/web/src/routes/classes/detail.tsx` | ‹sınıf adı› (dinamik, ClassBadge) | `/classes` kartları |
| `/attendance/history` | `apps/web/src/routes/attendance/history.tsx` | Yoklama Geçmişi | `/attendance` "Geçmiş" butonu (`attendance.history` — owner/admin) |
| `/reports/:childId/:date` | `apps/web/src/routes/reports/view.tsx` | ‹çocuğun adı soyadı› (dinamik) | `/children/:childId` Günlük Raporlar sekmesi |
| `/fees/plans` | `apps/web/src/routes/fees/plans.tsx` | Aidat Planları | `/fees` sayfası içinden |
| `/lottery/results` | `apps/web/src/routes/lottery/results.tsx` | Kura Sonuçları | `/lottery/draw` "Sonuçlara Git" |

### 5.2 Guard/akış sayfaları (menüye bağlı değil, yönlendirmeyle girilir)

| Rota (URL) | Bileşen dosyası | Sayfa içi H1 başlığı | Ne zaman görünür |
|---|---|---|---|
| `/login` | `apps/web/src/routes/auth/login.tsx` | Giriş Yap | oturumsuz |
| `/register` | `apps/web/src/routes/auth/register.tsx` | Okul Hesabı Aç | oturumsuz |
| `/forgot-password` | `apps/web/src/routes/auth/forgot-password.tsx` | Şifremi Unuttum | oturumsuz |
| `/reset-password` | `apps/web/src/routes/auth/reset-password.tsx` | Yeni Şifre Belirle | kurtarma linkinden |
| `/verify-email` | `apps/web/src/routes/auth/verify-email.tsx` | — (H1 yok; görünen başlık "E-postanı doğrula" `<p>` ile) | kayıt sonrası |
| `/invite/:token` | `apps/web/src/routes/auth/invite.tsx` | Okul Daveti (yalnız geçerli-davet dalında) | davet linkinden |
| `/onboarding` | `apps/web/src/routes/onboarding.tsx` | Okulunu Kur | `/no-organization` "Okul Kur" |
| `/no-organization` | `apps/web/src/routes/no-organization.tsx` | — (H1 yok; görünen başlık "Henüz bir okula üyeliğin yok" `<p>` ile) | üyeliksiz kullanıcı |
| `/subscription-expired` | `apps/web/src/routes/subscription-expired.tsx` | — (H1 yok; görünen başlık "Aboneliğin sona erdi" `<p>` ile) | abonelik süresi bitince |
| `*` (404) | `apps/web/src/routes/not-found.tsx` | Sayfa bulunamadı (sr-only — görsel değil) | bilinmeyen URL |

### 5.3 Platform yöneticisi (rol değil, `profiles.is_platform_admin` bayrağı)

| Rota (URL) | Bileşen dosyası | Sayfa içi H1 başlığı | Erişim |
|---|---|---|---|
| `/admin/organizations` | `apps/web/src/routes/admin/organizations.tsx` | Okullar | `RequirePlatformAdmin` (`guards.tsx:160-172`); **hiçbir menüde linki yok** — URL elle yazılır (Bulgu 6.3b). Kendi minimal topbar'ı var, AppShell/sidebar YOK |

### 5.4 Herkese açık sayfa

| Rota (URL) | Bileşen dosyası | Sayfa içi H1 başlığı | Erişim |
|---|---|---|---|
| `/dogrula/:kod?` | `apps/web/src/routes/dogrula.tsx` | Kura Doğrulama | oturumdan tamamen bağımsız (`router.tsx:303-310`); uygulama içinden yalnız `/lottery/draw`'daki "Doğrulama Linki" üretir; kendi kabuğu var, AppShell YOK |

### 5.5 Geliştirici sayfası

| Rota (URL) | Bileşen dosyası | Sayfa içi H1 başlığı | Erişim |
|---|---|---|---|
| `/dev/showcase` | `apps/web/src/routes/dev/showcase.tsx` | Tasarım Sistemi Showcase | yalnız `import.meta.env.DEV` (`router.tsx:322-330`); sidebar'ın en altında "Showcase (dev)" linki (tüm rollerde, yalnız DEV) |

---

## §6 · Bulgular

### 6.1 Menüde görünen ama gerçek sayfası olmayan ("Yakında" yer tutucuları)

Klasik anlamda **ölü link yoktur** — `nav-items.ts`'teki 27 hedefin tamamının `router.tsx`'te
rotası vardır. Ancak iki menü öğesi gerçek bir ekrana değil, ortak "Yakında" yer tutucusuna çıkar:

| Menü öğesi | Rota | Gerçek içerik |
|---|---|---|
| Otomatik Hatırlatma Kuralları (Finans & Muhasebe) | `/reminders/rules` | `apps/web/src/routes/yakinda.tsx` — "hazırlanıyor" kartı (`router.tsx:246-249`) |
| Şube Karşılaştırma (Okul Yönetimi) | `/branches` | `apps/web/src/routes/yakinda.tsx` — aynı kart (`router.tsx:266`) |

Ek olarak sayfa İÇLERİNDE "Yakında" işaretli bölümler: öğretmen portalı "Giriş Kontrol (QR)"
sekmesi; veli portalı QR + Bildirim mini-kartları; duyurular "Toplu İletişim" + "Analitik"
sekmeleri; manuel hatırlatmada SMS/WhatsApp butonları; evrak tebligatında SMS.

### 6.2 Menü görünürlüğü ile sayfa yetkisinin çeliştiği öğeler (işlevsel ölü linkler)

`nav-items.ts`'te `izin` alanı taşımayan öğeler herkese (parent hariç) görünür; ama bazılarının
sayfası owner/admin dışında tam kilitlidir. **Öğretmen** bu 4 öğeyi menüde görür, tıklayınca
kilit ikonlu "yetkisiz" ekranına düşer:

| # | Menü öğesi | Rota | Sayfayı kilitleyen izin (owner/admin) |
|---|---|---|---|
| a1 | Aidat Yönetimi | `/fees` | `fees.manage` (`apps/web/src/routes/fees/index.tsx:69,126-127`) |
| a2 | Gelir-Gider Analizi | `/finance/analytics` | `expense.manage` (sayfanın tamamı) |
| a3 | Manuel Hatırlatma Gönder | `/reminders/manual` | `reminders.use` (sayfanın tamamı) |
| a4 | Sistem Ayarları | `/settings/organization` | `org.settings` (`apps/web/src/routes/settings/organization.tsx:64,131-132`) |

Not: `staff/leave/transport/documents/health` öğelerindeki izinsizlik ise **bilinçli** bir
tasarımdır (permissions.ts yorumları: sayfa herkese açık, yalnız eylemler kilitli) — yukarıdaki
4'ünden farklı olarak bu sayfalarda öğretmen anlamlı salt-okunur içerik görür.

- **b)** "Veli Portalı & Durum" öğesi owner/admin/teacher menüsünde de görünür (`PORTAL_ITEMS`
  izinsiz); veli-bağı (guardian kaydı) olmayan personel bu sayfada yalnız boş-durum görür.
  Menüdeki adı "… & Durum" olsa da personel için işlevsel değeri yoktur.

### 6.3 Rotası olan ama hiçbir menüden erişilemeyen sayfalar (yetim sayfalar)

| # | Rota | Bileşen dosyası | Durum |
|---|---|---|---|
| a | `/announcements/new` | `apps/web/src/routes/announcements/new.tsx` | **Gerçek yetim**: hiçbir menü öğesi ya da sayfa-içi `Link`/`navigate` bu URL'i hedeflemiyor (kod genelinde arandı). Aynı işlev `/announcements`'ın "Oluştur" sekmesi olarak zaten erişilebilir — rota yalnız doğrudan-URL girişine hizmet ediyor |
| b | `/admin/organizations` | `apps/web/src/routes/admin/organizations.tsx` | **Bilinçli yetim**: platform yöneticisi URL'i elle yazar; uygulama içinde hiçbir link yok (§5.3) |
| c | `/dogrula` (kodsuz hâli) | `apps/web/src/routes/dogrula.tsx` | Yarı-yetim: uygulama menüsünde yok; kura çekiminden üretilen link ve elle giriş için herkese açık (bilinçli) |
| d | `/settings/profile` | `apps/web/src/routes/settings/profile.tsx` | Sidebar'da yok — yalnız topbar açılır menüsü ve Ayarlar sekme şeridi (`SettingsTabs`) üzerinden; menü ağacına bakan biri sayfayı bulamaz |

Alt-akış sayfaları (`/children/new`, `/children/:childId`, `/classes/:classId`,
`/attendance/history`, `/reports/:childId/:date`, `/fees/plans`, `/lottery/results` …) menüde
değildir ama üst sayfalarından ulaşılır (§5.1) — yetim sayılmadılar.

### 6.4 Menü adı ile sayfa içi H1 başlığının uyuşmadığı yerler

27 sidebar öğesinin 11'inde ve 1 topbar öğesinde menü etiketi ile H1 farklıdır:

| # | Menü etiketi (`nav-items.ts`) | Sayfa H1'i | Fark derecesi |
|---|---|---|---|
| 1 | Genel Durum | Panel | tamamen farklı sözcük |
| 2 | Öğrenci Kayıt | Öğrenciler | kavram farkı: "kayıt işlemi" değil "öğrenci listesi" |
| 3 | Şube & Öğretmenler | Sınıflar | tamamen farklı; sayfada "şube"/"öğretmen" değil "sınıf" dili |
| 4 | Başvurular & Bekleme | Başvurular | "& Bekleme" H1'de yok |
| 5 | Kura & Sınıf Dağıtımı | Kura Çekimi | "Sınıf Dağıtımı" H1'de yok |
| 6 | Aidat Yönetimi | Faturalar | tamamen farklı sözcük (aidat ↔ fatura) |
| 7 | Manuel Hatırlatma Gönder | Manuel Hatırlatma | "Gönder" eylemi H1'de yok (minör) |
| 8 | Duyurular & İletişim | Duyurular | "& İletişim" H1'de yok (minör) |
| 9 | Günlük Rapor | Günlük Rapor Yazma | H1 eylem ekliyor (minör) |
| 10 | Sistem Ayarları | Okul Ayarları | "sistem" ↔ "okul" |
| 11 | Veli Portalı & Durum | Hoş Geldiniz, ‹ad soyad› | sayfada başlık yerine karşılama; sayfa adı H1 olarak hiç geçmiyor |
| 12 | Profil (topbar menüsü, `auth/messages.ts:106`) | Profilim (`settings/messages.ts:42`) | iyelik eki farkı (minör); ayrıca Ayarlar sekme şeridindeki etiket de "Profil" (`settings/messages.ts:16`) |

Birebir eşleşenler (16): Öğretmen Portalı, Evrak Takibi, Sağlık & Özel Durum, Yoklama,
Gelir-Gider Analizi, Otomatik Hatırlatma Kuralları*, Personel & Vardiya, İzin Yönetimi,
Servis & Taşıma, Mesaj Merkezi, Eğitim Takvimi, Şube Karşılaştırma*, Hesaplar & Davetler,
AI Asistan, Abonelik, KVKK & Onaylar. (* yer tutucu sayfada prop'tan basılan başlık)

### 6.5 H1 hijyeni (yan gözlem)

- **a) Neredeyse her ekranda ÇİFT `<h1>`:** Sidebar, okul adını `<h1>` olarak basar
  (`sidebar.tsx:274`) ve AppShell'in kalıcı parçası olduğundan AppShell altındaki ~40 ekranın
  tamamında sayfanın kendi H1'i (PageHeader/`page-header.tsx:24`, yakında kartı, veli banner'ı)
  ile AYNI ANDA iki `<h1>` landmark'ı bulunur (erişilebilirlik/SEO hijyeni notu).
- **b)** Üç akış sayfasında hiç `<h1>` yok; görünür başlık `EmptyState`'in `<p>` etiketiyle
  basılıyor: `/verify-email`, `/no-organization`, `/subscription-expired`. `not-found.tsx`'in
  H1'i ise `sr-only` (yalnız ekran okuyucu). Veli portalının H1'i karşılama cümlesi (6.4/11).
- **c)** DEV derlemesinde sidebar "Showcase (dev)" linkini rol ayrımsız herkese (veli dahil)
  gösterir (`sidebar.tsx:307-322`) — prod'da tamamen kaybolur, risk değil, tutarlılık notu.

### 6.6 Tek sayfaya sıkıştırılmış, birbiriyle az ilişkili içerikler

| # | Sayfa | Sıkışan içerik |
|---|---|---|
| a | `/portal/teacher` (`apps/web/src/routes/portal/teacher.tsx`) | 6 sekme tek rotada: Mesajlar, Foto & Video Galerisi, Günlük Yoklama (ayrı sayfaya yönlendirme), İlaç Takibi, Gelişim Raporu (AI), Giriş Kontrol (QR — yakında). Mesajlaşma/medya/sağlık-ilaç/AI-rapor birbirinden bağımsız iş akışları; sekme durumu URL'e yansımıyor (İlkadım klonu — spec'te belgeli bilinçli tasarım) |
| b | `/portal/parent` (`apps/web/src/routes/portal/parent.tsx`) | 16+ kart tek rotada (Künye'den KVKK'ya, §4) — velinin TÜM işlevleri tek URL'de, alt rota/derin link yok |
| c | `/announcements` (`apps/web/src/routes/announcements/index.tsx`) | 5 sekme tek rotada: Pano, Oluştur, İncele + Toplu İletişim/Analitik (yakında); `/announcements/new` rotası da aynı bileşeni farklı başlangıç sekmesiyle render ediyor (6.3a ile bağlantılı) |
| d | `/staff` (`apps/web/src/routes/staff/index.tsx`) | Personel listesi/formu yanında `/leave` verisinden türetilen "Bugün İzinli Personel" kartı — hafif bir alan karışımı (izin bilgisinin asıl sayfası `/leave`) |

### 6.7 Diğer yapısal gözlemler

- **a) "Muhasebe" rolü yok** (§3): kart/CLAUDE.md dört rol sayar, kod modelinde finans yetkileri
  owner/admin'e gömülü. Menüde "Finans & Muhasebe" kategorisi adı bir rol izlenimi veriyor ama
  arkasında rol yok.
- **b) Aynı işlev ailesi rollere göre farklı adlarla sunuluyor (tekrar eden sayfalar):**
  - *Mesajlaşma*: owner/admin → "Mesaj Merkezi" (`/messages`, salt-okunur akış); teacher →
    öğretmen portalı "Mesajlar" sekmesi (yazabilir); parent → veli portalı "Mesajlar Kartı".
    Üç rol, üç farklı ad/konum — tek kavram.
  - *Yoklama*: personel → "Yoklama" (`/attendance`); öğretmen portalında ikinci giriş
    "Günlük Yoklama" sekmesi (yönlendirme); veli portalında "Mazeret Bildir Kartı" aynı
    yoklama alanının veli yüzü.
  - *Personel kavramı ikiye bölünmüş*: "Personel & Vardiya" (`/staff`, operasyonel personel
    kayıtları) ile "Hesaplar & Davetler" (`/settings/members`, giriş hesapları/davetler) —
    tarihsel olarak aynı menü öğesiydi (nav yorumu `nav-items.ts:69-75`), ayrışma bilinçli
    ama iki ekran arasında çapraz link yok.
- **c) Aynı bileşen birden fazla rotaya hizmet ediyor**: `yakinda.tsx` (`/reminders/rules` +
  `/branches`) ve `children/form.tsx` (`/children/new` + `/children/:childId/edit`) aynı dosyayla
  iki rotayı karşılar — envanter tablolarında dosya yolu tekrarının nedeni. Benzer ama ayrı bir
  durum: `/announcements/new` AYRI bir dosyadır (`announcements/new.tsx`, 13 satırlık ince
  sarmalayıcı) ama içeride `announcements/index.tsx`'in aynı React ağacını farklı başlangıç
  sekmesiyle render eder.
- **d) Dinamik H1 sayfaları**: `/children/:childId`, `/classes/:classId`, `/reports/:childId/:date`
  ve `/portal/parent` H1'i veriden üretir (kayıt adı/karşılama) — sabit başlık beklenen denetim
  araçları için not.
- **e) Ayarlar sekme şeridi ile sidebar kategorisi örtüşmüyor**: `SettingsTabs`
  (`apps/web/src/features/settings/components/settings-tabs.tsx:27-33`) yalnız
  `/settings/organization` + `/settings/members` + `/settings/profile`'da render edilir;
  `/settings/subscription` ve `/settings/privacy` bu şeridi HİÇ taşımaz. Oysa sidebar'ın
  "Okul Yönetimi" kategorisinde subscription/privacy, organization/members ile kardeştir;
  tersine profile şeritte var ama sidebar'da yok (6.3d). İki gezinme ailesi birbirinden
  farklı kümeler tanımlıyor — owner beş ayar sayfası arasında tek bir yüzeyden geçemiyor.

---

## Kabul kriterleri durumu

- [x] Dört rolün tamamı raporda var (§1 yönetici, §2 öğretmen, §3 muhasebe [kodda yok — belgelendi], §4 veli)
- [x] Her satırda dosya yolu yazılı (tüm tablolarda "Bileşen dosyası" kolonu)
- [x] Ölü link (6.1-6.2) ve yetim sayfa (6.3) listeleri ayrı bölümlerde
- [x] Rapor dışında hiçbir dosya değişmedi (kapanışta `git status` çıktısıyla kanıtlandı; görev
      öncesinden gelen `CLAUDE.md` değişikliği ve `docs/gorev-kartlari/` bu görevin dışındadır)
