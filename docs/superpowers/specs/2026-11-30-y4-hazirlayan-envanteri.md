# "Hazırlayan" envanteri (Y4-11b → Y5 girdisi)

Tarih: 2026-11-30 · Taban: `4be9e4ae` · Karar: K-Y4-9 (Y4 yalnız envanteri çıkarır; kolon ve seçim Y5 işidir)

## Amaç

Uygulamada tek hesap kalacak. Bir kaydı "kim yaptı, kim hazırladı, kim onayladı, kim verdi" diye hesabın adıyla
gösteren her yer o zaman hep aynı adı gösterecek. Bu belge o yerleri sayar ve her biri için Y5'e öneri verir. Kod ve
veritabanı bu koşuda değişmedi.

Öneri sütununda üç değer var:

- **hazırlayan alanı:** kayıtta ya da çıktıda işi yapan kişinin adı serbest metin olarak yazılabilsin.
- **gösterme:** hesap adı gösterilmesin; bugün gösterilmiyorsa yeni alan eklenmesin.
- **olduğu gibi kalsın:** bugünkü davranış tek hesapla da doğru.

## Yöntem

1. **Okuma yerleri:** `grep -rlE "fetchProfileNames|profileNames|full_name" apps/web/src` 21 dosya verdi; 17'si
   `api.ts`. Her eşleşmede okunan tablo ayrıldı, çünkü `full_name` çoğu dosyada **velinin** adıdır (`guardians`), hesabın
   adı değildir (`profiles`). Dosya dökümü bölüm 4'tedir.
2. **Oturumdaki kişinin adı:** `useProfile` kancasının bütün kullanımları izlendi. Çıktılardaki "Yazdıran" satırı, resmî
   yazının imza alanı ve okul veri paketinin kapağı bu yolla bulundu.
3. **Sunucu tarafı:** `supabase/functions` altında `full_name` ve `profiles` arandı (`document-pdf` ve `lottery-report`
   dahil). Adı veritabanında çözen işlevler için migration'larda `profiles` birleştirmeleri arandı. Ekrana ya da PDF'e
   hesap adı veren iki işlev bulundu: `get_receipt_data` ve `get_audit_entries`. İşlev gövdeleri migration metninden
   okundu; katalogdan alınmadı.
4. **Kolonlar:** adı `_by`, `actor_id` ya da `user_id` ile biten kolonlar yerel veritabanının kataloğundan
   (`information_schema.columns`) salt okunur sorguyla doğrulandı. Bu kalıba uymayan üç kolon
   (`child_documents.onaylayan`, `locations.manager_id`, `profiles.full_name`) migration'lardan ve onları okuyan koddan
   doğrulandı; tabloda † ile işaretlidir.

Dosya yolları `apps/web/src/` köküne göredir; sunucu programları `supabase/functions/` ile başlar.

## 1. Hesap adının göründüğü yerler

| No | Kayıt türü | Tablo.kolon | Gösterildiği yer | Bugün ne görünüyor | Y5 önerisi |
|---|---|---|---|---|---|
| A1 | İlaç kaydı | `medication_logs.given_by` | Ekran: Sağlık › İlaç Kayıtları; `features/medication/components/ilac-kayitlari.tsx` `IlacKayitlari`, metin `MEDICATION_METIN.satir.verenEtiket`, ad `features/medication/api.ts` `fetchProfileNames` | "Veren: …" ve kaydı giren hesabın adı | **hazırlayan alanı** — ilacı çoğunlukla öğretmen verir; hesap adı ilacı başka birinin verdiğini söyler |
| A2 | Tahsilat makbuzu (PDF) | `payments.received_by` | PDF: `supabase/functions/document-pdf/makbuz.ts` `cizMakbuz`, etiket `supabase/functions/document-pdf/metin.ts` `EF_METIN.makbuz.alanKisi`; adı `get_receipt_data` işlevi çözer | "Tahsil eden" satırında tahsilatı kaydeden hesabın adı; altta boş "Yetkili İmzası" çizgisi | **hazırlayan alanı** — parayı teslim alan kişi başka biri olabilir ve makbuz veliye verilir |
| A3 | Resmî yazı (Öğrenci Kayıt Formu, Sağlık Bilgi Formu, KVKK Açık Rıza Formu) | Kayıt kolonu yok; oturumdaki `profiles.full_name`† | Önizleme ve çıktı: `features/official-letter/components/resmi-yazi-modal.tsx` `ResmiYaziModal` (`imzaYetkiliAdi`), `features/official-letter/components/belge-govde.tsx` (`imzaYetkiliAdi`) | "Okul Müdürü / Yetkilisi" başlığı altında, o an açık olan hesabın adı | **hazırlayan alanı** — imzayı atan kişi hesabın sahibi olmayabilir |
| A4 | Aidat belgesi: Aidat Makbuzu (resmî yazı penceresinden) | Kayıt kolonu yok; oturumdaki `profiles.full_name`† (`payments.received_by` kullanılmaz) | A3 ile aynı bileşenler; başlık `features/official-letter/messages.ts` `DOC_TYPE_YETKILI_ROLU.aidat_makbuzu` | "Muhasebe / Gelir Kabul Yetkilisi" başlığı altında, o an açık olan hesabın adı | **hazırlayan alanı** — aynı tahsilat için A2 ile A4 farklı ad basabilir; ikisi aynı alandan okumalı |
| A5 | Devamsızlık resmî yazısı (PDF) | `organization_members.user_id` (en eski etkin kurucu üyeliği) → `profiles.full_name`† | PDF: `supabase/functions/manage-attendance-alerts/index.ts` `resolveMudurAdi`, `buildOfficialLetterPdf` (`muduerAdi`); şablondaki `[Müdür Adı]` yer tutucusu. Ekrandaki önizlemede ad görünmez: `features/attendance-alerts/components/yazi-onizleme-dialog.tsx` yerine sabit bir metin koyar | "OKUL MÜDÜRÜ" imza kutusunda ve şablonda kullanılmışsa yazının gövdesinde kurucu hesabının adı | **hazırlayan alanı** — hesabın sahibi okul müdürü olmayabilir |
| A6 | İzin (ekran) | `staff_leaves.resolved_by` | Ekran: Personel › İzinler; `features/leave/components/izin-listesi.tsx` `IzinListesi`, metin `LEAVE_METIN` `kararVerenEtiket`, ad `features/leave/api.ts` (`resolvedByName`) | "Karar: …" ve sonuçlandıran hesabın adı | **gösterme** — kararı hep aynı hesap verir; satır bilgi taşımaz |
| A7 | İzin (dışa aktarma) | `staff_leaves.resolved_by` | Excel, CSV ve PDF: `features/leave/disa-aktarim.ts` `kolonlar.kararVeren` | "Karar Veren" kolonunda sonuçlandıran hesabın adı | **gösterme** — A6 ile birlikte kalkmalı |
| A8 | Üretilen belge | `generated_documents.created_by` | Ekran: çocuk detayı › evrak kartı; `features/documents/components/uretilen-belgeler.tsx` `UretilenBelgeler`, metin `ureten` (`features/documents/messages.ts`), ad `features/documents/api.ts` `fetchUretenAdlari` | "Üreten: …" ve PDF'i üreten hesabın adı; ad bulunamazsa "—" | **gösterme** — PDF'i uygulama üretir; tarih ve tür yeterli |
| A9 | İşlem ve erişim kayıtları | `audit_log.actor_id` | Ekran: KVKK ve Onaylar (yalnız kurucu); `features/privacy/components/erisim-kayitlari.tsx` (`row.aktorAd`), `features/privacy/api.ts` `fetchAuditEntries`; adı `get_audit_entries` işlevi çözer | "Kişi" kolonunda hesabın adı; hesap yoksa "Sistem", ad bulunamazsa "Bilinmiyor" | **olduğu gibi kalsın** — kayıt hesabın yaptığı işlemi anlatır, "Sistem" ayrımı da gereklidir; denetim izine elle yazılan ad girmemeli |
| A10 | Okul veri paketi (kapak sayfası) | Kayıt kolonu yok; oturumdaki `profiles.full_name`† | Excel: `routes/settings/kayit/kvkk.tsx` (`useOkulPaketi` çağrısı), `features/data-export/use-okul-paketi.ts` (`indirenAd`), `features/data-export/uret.ts` `okulPaketiUret` | "İndiren: …" ve paketi indiren hesabın adı | **olduğu gibi kalsın** — paketi gerçekten bu hesap indirir |
| A11 | Liste çıktıları (yoklama geçmişi, mazeret kaydı, görüşme notu, gider ve gelir, izin, aidat faturaları ve öbürleri) | Kayıt kolonu yok; oturumdaki `profiles.full_name`† | Yazdır / PDF altbilgisi, 14 ekran: `components/ui/disa-aktar-menusu.tsx` `DisaAktarMenusu` → `components/ui/yazdirma-tablosu.tsx` `YazdirmaTablosu` → `components/ui/yazdirma-anteti.tsx` `YazdirmaAltBilgi`. Ekranlar (`routes/`): `attendance/excuses`, `attendance/history`, `calendar/index`, `children/index`, `classes/detail`, `fees/index`, `finance/analytics`, `guardians`, `leave/index`, `meeting-notes/index`, `ozet/ogretmen`, `ozet/veli`, `staff/index`, `transport/index` (her biri `yazdiran` alanını doldurur) | "Yazdıran: …" ve o an açık olan hesabın adı; Excel ve CSV'de bu satır yoktur | **gösterme** — her çıktıda aynı ad yazar; okul adı ve tarih yeterli |
| A12 | Sınıf telefon listesi (çıktı) | Kayıt kolonu yok; oturumdaki `profiles.full_name`† | Yazdır / PDF altbilgisi: `routes/classes/detail.tsx` → `features/classes/components/telefon-listesi-modal.tsx` `TelefonListesiModal` (`yazdiran`) | "Yazdıran: …" ve o an açık olan hesabın adı | **gösterme** — A11 ile aynı gerekçe; ikisi ortak bileşeni kullanır |

## 2. Ad yerine hesabın kimlik numarasının göründüğü yerler

Bu iki dosyada hesabın **adı yoktur**. Kolonlarda hesabın veritabanındaki kimlik numarası (uzun bir harf ve rakam
dizisi) olduğu gibi yazar. Başlıkları ("Oluşturan", "Kaydeden", "Onaylayan", "Uygulayan" gibi) bir kişi adı beklettiği
için envantere alındılar.

| No | Kayıt türü | Tablo.kolon | Gösterildiği yer | Bugün ne görünüyor | Y5 önerisi |
|---|---|---|---|---|---|
| B1 | Veri paketi: okulun tamamı | 18 tabloda 24 kolon: `consents.granted_by`, `child_contacts.requested_by` / `resolved_by`, `child_documents.onaylayan`† / `updated_by`, `guardian_meeting_notes.created_by`, `class_memberships.created_by`, `staff_leaves.requested_by` / `resolved_by`, `attendance.recorded_by`, `absence_notices.requested_by` / `resolved_by`, `payment_receipts.submitted_by` / `resolved_by`, `drivers.created_by` / `updated_by`, `driver_route_assignments.assigned_by`, `lotteries.created_by`, `announcements.created_by`, `daily_bulletins.created_by`, `events.created_by`, `kvkk_requests.resolved_by`, `retention_policies.updated_by`, `medication_logs.given_by` | Excel: `features/data-export/paketler.ts` sayfa tanımları (`K(…, ham(…))`), başlıklar `features/data-export/messages.ts` `sutunBaslik` | Hesabın kimlik numarası | **olduğu gibi kalsın** — paket verinin ham dökümüdür; Y5'te yeni bir alan açılırsa pakete eklenmeli |
| B2 | Veri paketi: çocuk (KVKK) | `consents.granted_by`, `kvkk_requests.resolved_by`, `guardian_meeting_notes.created_by`, `medication_logs.given_by` (yalnız sağlık rızası varsa), `absence_notices.requested_by` / `resolved_by`, `child_documents.onaylayan`† / `updated_by` | Excel: `features/data-export/paketler.ts` `COCUK_SAYFA` (`cocukSayfaKopya` ile okul paketinden kopyalanan sayfalar) | Hesabın kimlik numarası; yoklama ve günlük rapor sayfalarında bu kolonlar yok, kapakta yalnız öğrencinin adı var | **gösterme** — dosya veliye verilir; numara veliye bir şey anlatmaz. Y5'te ilaç kaydına ad alanı açılırsa numara yerine o alan basılmalı |

## 3. Hesap adının gösterilmediği kayıtlar

Buradaki kayıtların bir bölümünde kaydı giren hesap veritabanında tutulur, ama kaydın ekranında ve kendi çıktısında ad
görünmez. "Yazdıran" altbilgisi A11'de, veri paketlerindeki kimlik numaraları B1 ve B2'de ayrıca sayıldı.

| No | Kayıt türü | Tablo.kolon | Gösterildiği yer | Bugün ne görünüyor | Y5 önerisi |
|---|---|---|---|---|---|
| C1 | Yoklama | `attendance.recorded_by` | gösterilmiyor; `features/attendance/api.ts` ve `features/attendance/disa-aktarim.ts` kolonu okumaz | "Teslim Alan" adı veliye ya da diğer kişiye aittir (`attendance.picked_up_by`, `fetchGuardianNames`); hesabın adı değildir | **gösterme** — yoklamada alan kişi gösterilmiyor; yeni alan gerekmiyor |
| C2 | Günlük rapor | `daily_reports.created_by` | gösterilmiyor; `features/reports/api.ts` `DAILY_REPORT_SELECT`, çıktı `features/reports/components/rapor-cikti.tsx` | Çıktıda okul adı, belge adı ve tarih; hazırlayan yok | **gösterme** — istenirse açık soru 3 |
| C3 | Günlük akış bülteni | `daily_bulletins.created_by`, `bulletin_photos.uploaded_by` | gösterilmiyor; `features/bulletins/api.ts` ikisini okur (`createdBy`, `uploadedBy`) ama bileşenler kullanmaz; çıktı `features/bulletins/components/bulten-cikti.tsx` | Çıktıda hazırlayan yok | **gösterme** — istenirse açık soru 3 |
| C4 | Duyuru | `announcements.created_by`, `announcement_templates.created_by` | gösterilmiyor; `routes/announcements/index.tsx` ve `features/announcements/components/sablon-kutuphanesi.tsx` `createdBy`yi yalnız silme düğmesinin görünürlüğü için kullanır; çıktı `features/announcements/components/yazdir-onizleme.tsx` | Yayımlayan ya da hazırlayan adı yok | **gösterme** — duyuru okul adına çıkar |
| C5 | Sağlık notu | `child_health_profiles.updated_by` | gösterilmiyor; `features/health/api.ts` `HEALTH_PROFILE_SELECT` ve `fetchHealthProfiles` | Güncelleyen kişi görünmez | **gösterme** — kişi bilgisi gösterilmiyor; değişiklik izi işlem kayıtlarındadır |
| C6 | Mazeret kaydı | `absence_notices.requested_by`, `absence_notices.resolved_by` | gösterilmiyor; `features/absence/api.ts` `ABSENCE_NOTICE_SELECT`, `features/absence/disa-aktarim.ts` | Kaydeden ve sonuçlandıran görünmez | **gösterme** — mazeretin kaynağı velidir; kaydeden hep aynı hesaptır |
| C7 | Görüşme notu | `guardian_meeting_notes.created_by` | gösterilmiyor; `features/meeting-notes/api.ts` `GORUSME_NOTU_SELECT`, `features/meeting-notes/disa-aktarim.ts` | Görüşmeyi yapan kişi görünmez | **gösterme** — istenirse açık soru 3; görüşmeyi öğretmen yapmış olabilir |
| C8 | Evrak (teslim takibi ve belge kataloğu) | `child_documents.updated_by`, `child_documents.onaylayan`†, `document_catalog.updated_by` | gösterilmiyor; `features/documents/api.ts` çocuk evrakında iki kolonu okumaz; katalogdaki `updatedBy` (`mapKatalogRow`) okunur ama bileşenler kullanmaz | Onaylayan ya da güncelleyen görünmez | **gösterme** — durum ve tarih yeterli |
| C9 | Üretilen belge: kayıt belgesi içerikleri (EK-1, Öğrenci Bilgi Formu, sözleşme; PDF ve yazdırma) | Hesap kolonu yok | hesap adı gösterilmiyor; `supabase/functions/document-pdf/belgeler.ts` `imzaSahibiSec`, `features/registration-forms/components/veli-sozlesmesi.tsx` | İmza alanına velinin adı basılır; sözleşmede müdürün adı ve imzası elle doldurulmak üzere boştur | **olduğu gibi kalsın** — müdür alanı elle dolduruluyor; belge metinleri bu işin kapsamında değil |
| C10 | Aidat belgesi ("Belge ekle" ile eklenen ödeme belgesi) | `payment_receipts.submitted_by`, `payment_receipts.resolved_by` | gösterilmiyor; `features/fees/components/odeme-belgeleri-dialog.tsx` `submittedBy`yi yalnız silme yetkisi için kullanır | Ekleyen kişi görünmez | **gösterme** — dosya ve tarih yeterli |
| C11 | Gider (ve gelir) | Hesap kolonu yok; yalnız kalem kataloğunda `finance_items.updated_by` var | gösterilmiyor; `features/finance/api.ts` `EXPENSE_SELECT`, `INCOME_SELECT`, `FINANCE_ITEM_SELECT`; `features/finance/finans-excel.ts` | "Karşı taraf" serbest metindir; hesabın adı değildir | **gösterme** — kayıtta hesap bilgisi yok; yeni alan için gerekçe yok |
| C12 | Hatırlatma günlüğü | `communication_logs.created_by` | gösterilmiyor; `features/communication/api.ts` okur (`createdBy`) ama `features/reminders/components/gecmis-tablosu.tsx` kullanmaz | Tür, işlem, başlık, hedef, kişi sayısı ve tarih | **gösterme** — yazdıran ya da kopyalayan hep aynı hesaptır |
| C13 | Kura tutanağı (PDF) | `lotteries.created_by`, `lottery_placement_events.created_by` | hesap adı gösterilmiyor; `supabase/functions/lottery-report/index.ts` (`commission_members`, `ceremony_notes` içindeki `onaylayan_unvan`) | Komisyon üyeleri ve "Onaylayan (unvan)" elle yazılan serbest metindir; imza satırları komisyon adlarıyla dolar | **olduğu gibi kalsın** — serbest metin alanları zaten var |
| C14 | Rıza | `consents.granted_by` | gösterilmiyor; `features/privacy/api.ts` rıza sorgusu bu kolonu seçmez; rıza formu `features/privacy/components/riza-formu-modal.tsx` veli adı ve imza için boş alan basar | Tür, durum, kanal, sürüm ve tarih | **gösterme** — rızanın sahibi velidir; kaydeden hesabın adı yanlış anlaşılır |
| C15 | KVKK talebi | `kvkk_requests.resolved_by` | gösterilmiyor; `features/privacy/api.ts` `KVKK_REQUEST_SELECT` | Talep sahibi velinin adı (`guardians.full_name`) ve sonuç notu | **gösterme** — sonuçlandıran hep aynı hesaptır |
| C16 | Veri paketi: personel | `staff_leaves.requested_by`, `staff_leaves.resolved_by` | gösterilmiyor; `features/data-export/paketler.ts` `PERSONEL_SAYFALARI`, kapak `features/data-export/uret.ts` | Kapakta verinin sahibi olan personelin adı; izin sayfasında karar veren yok | **gösterme** — paket yalnız personelin kendi verisidir |
| C17 | Galeri | `media_items.uploaded_by` | gösterilmiyor; `features/media/components/galeri-sekmesi.tsx` `uploadedBy`yi yalnız silme yetkisi için kullanır | Yükleyen kişi görünmez | **gösterme** — yükleyen bilgisi kullanılmıyor |
| C18 | Takvim etkinliği | `events.created_by` | gösterilmiyor; `features/calendar/api.ts` okur (`createdBy`), ekran ve `features/calendar/disa-aktarim.ts` kullanmaz | Ekleyen kişi görünmez | **gösterme** — ekleyen bilgisi kullanılmıyor |

## 4. Ad okuyan dosyaların karşılığı

Aramada çıkan 21 dosyanın tamamı:

| Dosya | Okunan ad | Envanterdeki karşılığı |
|---|---|---|
| `features/attendance/api.ts` | veli (`guardians`) | hesap adı gösterilmiyor — C1 |
| `features/attendance-alerts/api.ts` | veli: yazının alıcısı | hesap adını bu dosya okumaz; PDF'teki ad sunucuda çözülür — A5 |
| `features/auth/hooks/use-profile.ts` | **hesap** (oturumdaki kişi) | A3, A4, A10, A11, A12; kimlik gösterimleri bölüm 5'te |
| `features/children/api.ts` | veli | gösterilmiyor — sınıf öğretmeninin adı da hesaptan değil, personel kaydından gelir (`staff_members.name`) |
| `features/classes/api.ts` | veli: telefon listesi | liste içeriği velidir; altbilgi A12. Öğretmen adı personel kaydından gelir |
| `features/data-export/api.ts` | veli ve diğer kişi | hesap adı gösterilmiyor; kimlik numaraları B1 ve B2 |
| `features/data-export/messages.ts` | yalnız kolon başlığı metinleri | B1, B2 |
| `features/data-export/paketler.ts` | veli | hesap adı gösterilmiyor; kimlik numaraları B1 ve B2 |
| `features/documents/api.ts` | **hesap** (`fetchUretenAdlari`) ve veli (tebligatın alıcısı) | A8; tebligatta hesap adı gösterilmiyor |
| `features/guardians/api.ts` | veli | gösterilmiyor — diğer kişi kaydında `child_contacts.requested_by` yalnız "veli mi, personel mi" ayrımı için okunur |
| `features/health/api.ts` | yok (eşleşme yalnız yorumda) | gösterilmiyor — C5 |
| `features/leave/api.ts` | **hesap** (`resolved_by`) | A6, A7 |
| `features/lottery/api.ts` | yok (eşleşme yalnız yorumda) | gösterilmiyor — C13 |
| `features/medication/api.ts` | **hesap** (`given_by`) | A1 |
| `features/privacy/api.ts` | **hesap** (`fetchSistemdekiVerilerim`) ve veli (KVKK talebi); işlem kayıtlarındaki **hesap** adı `aktor_ad` alanıyla gelir | A9, C14, C15; "Sistemdeki verilerim" bölüm 5'te |
| `features/reminders/api.ts` | veli | hesap adı gösterilmiyor — C12 |
| `features/reports/api.ts` | yok (eşleşme yalnız yorumda) | gösterilmiyor — C2 |
| `features/settings/api.ts` | okumaz; **hesabın** adını günceller | gösterilmiyor — kullanıcının kendi adı, bölüm 5 |
| `features/staff/api.ts` | **hesap** (`fetchMembers`) | "kim yaptı" olarak gösterilmiyor — kampüs sorumlusu ve personel ataması, bölüm 5 |
| `features/summaries/api.ts` | veli | hesap adı gösterilmiyor; çıktının altbilgisi A11 |
| `components/layout/komut-kutusu-mantik.ts` | veli: arama sonucu | gösterilmiyor |

## 5. Sayıma girmeyen ad gösterimleri

Aşağıdaki yerler hesabın adını gösterir ama bir işi kimin yaptığını söylemez. "Hazırlayan" önerisi almazlar:

- Yan menü ve üst çubuktaki kullanıcı bilgisi (`components/layout/sidebar.tsx`, `components/layout/topbar.tsx`) ve
  Genel Durum'daki selamlama (`routes/dashboard.tsx`).
- Hesabım sayfasındaki ad soyad alanı (`routes/settings/hesabim/profil.tsx`) ve "Sistemdeki verilerim"
  (`features/privacy/components/sistemdeki-verilerim.tsx`).
- Kampüs formundaki "Sorumlu" seçimi (`locations.manager_id`†, `features/locations/components/kampus-form-dialog.tsx`)
  ve kampüs personel ataması (`user_locations.user_id`, `features/locations/components/kampus-personel-atama.tsx`).
  İkisi de seçenekleri hesap listesinden alır; tek hesapla seçilecek tek kişi kalır (açık soru 5).

## 6. Özet

| Bölüm | Satır | hazırlayan alanı | gösterme | olduğu gibi kalsın |
|---|---|---|---|---|
| 1. Hesap adı görünüyor (A1–A12) | 12 | 5 | 5 | 2 |
| 2. Hesabın kimlik numarası görünüyor (B1–B2) | 2 | 0 | 1 | 1 |
| 3. Gösterilmiyor (C1–C18) | 18 | 0 | 16 | 2 |
| **Toplam** | **32** | **5** | **22** | **5** |

"Hazırlayan alanı" önerilen beş satır üç konuda toplanır: ilacı veren kişi (A1), parayı teslim alan kişi (A2 ve A4)
ve yazıyı imzalayan kişi (A3 ve A5).

**Y5 için açık sorular:**

1. **Serbest metin mi, seçim mi?** Geçiş tasarımı "isteğe bağlı 'hazırlayan' seçimi" diyor; Y4-11b kartı serbest metin
   diyor. Ad elle mi yazılsın, personel listesinden mi seçilsin, yoksa ikisi birden mi olsun?
2. **İmza yetkilisi nerede dursun?** A3 ve A5 için her yazıda ayrı ad mı sorulsun, yoksa Ayarlar › Okul Bilgileri'ne tek
   bir "okul müdürü" alanı mı eklensin?
3. **Adı bugün gösterilmeyen kayıtlar:** Günlük rapor (C2), bülten (C3) ve görüşme notunu (C7) çoğu zaman öğretmen
   hazırlar. Bu üç kayda da ad alanı eklensin mi? Bu belge eklememeyi öneriyor.
4. **Eski kayıtlar:** Yeni alan boşsa hesabın adı mı görünsün, satır hiç mi çizilmesin? Veri göçü yapılmayacağı için
   (K-YW-2) soru yalnız alan eklenmeden önce girilmiş kayıtları etkiler. Önceden üretilip saklanan PDF'ler değişmez.
5. **Kampüs sorumlusu:** "Sorumlu" seçimi ve kampüs personel ataması hesap listesine bağlı. Personel kaydına mı
   bağlansın, kalksın mı?
6. **Aynı tahsilat, iki makbuz:** A2 parayı kaydeden hesabın adını, A4 o an açık olan hesabın adını basar. İkisi de
   kalacak mı?
