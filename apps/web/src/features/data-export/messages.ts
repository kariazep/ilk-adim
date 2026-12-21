import type { CocukSayfaKimligi, PaketKimligi } from './tipler';

// features/data-export/messages.ts — G69 Dalga B Görev 1 (Sonnet-A; spec
// docs/superpowers/specs/2026-09-18-g69-veri-disa-aktarma-design.md §2b/§3,
// PLAN Dalga B GÖREV 1(c)). `/settings/kayit/kvkk`teki "Okul Veri Paketi"
// bölümünün ve `/settings/hesabim` "Verilerim" kartı ile `/staff` "Veri
// paketini indir" eyleminin TÜM kullanıcıya görünen metinleri burada —
// Dalga C/D (ekran bileşenleri, bu görevin KAPSAMI DIŞI) yeni metin YAZMAZ,
// yalnız bu sözlüğü tüketir.
//
// `@shared` importu: bu dosyada HİÇ YOK (G69 Dalga F-1 sonrası — önceki tek
// `import type { FeeStatus }` da onu kullanan yerel durum→etiket kopyasıyla
// birlikte kaldırıldı, bkz. dosya sonu notu). G68 Dalga F1 yaprak kuralı (yalnız
// `*-sabitler` modülleri DEĞER olarak ithal edilebilir) bu yüzden bu dosya için hiç
// gündeme gelmiyor — enum/etiket haritaları (CHILDREN_METIN.durum vb.)
// Sonnet-B'nin `paketler.ts`sinde tüketilir, burada DEĞİL (görev kartı
// "arayüzler": "B'den BEKLEDİĞİN: HİÇBİR ŞEY").
//
// Excel SÜTUN BAŞLIKLARI kararı (adım (c) sonu, turkce-yerel-guard.test.ts
// okundu): bekçinin iki kuralı (çok-karakterli toUpperCase + İngilizce
// locale) kaynak dosyasının KONUMUNA bakmaz, TÜM `src/**/*.ts(x)`i tarar —
// bu yüzden "Excel başlıkları UI metni sayılmaz, ayrı dosyada YAZILABİLİR"
// diye bir istisna YOK, ama bekçinin ölçtüğü iki dar kural (toUpperCase/
// locale) zaten sütun başlıklarını ilgilendirmiyor. CLAUDE.md'nin genel
// "arayüzde görünen metin i18n anahtarı üzerinden gelmeli" kuralı BAĞLAYICI
// kaldığından sütun başlıkları (`sutunlar` aşağıda) BURADA toplanır —
// Sonnet-B'nin `paketler.ts`si yalnız `sutunBaslik(anahtar)` ÇAĞIRIR, kendi
// Türkçe literalini YAZMAZ.

const HATA_GENEL = 'Bir şeyler ters gitti. Lütfen tekrar deneyin.';

// ════════════════════════════════════════════════════════════════════
// sayfaAdlari — 34 DONMUŞ sayfa id'si (görev kartı "arayüzler" listesi
// BİREBİR; G99 Koşu D ile 34 → 35: mali.finance_items eklendi; Y3-3: ön kayıt
// sayfası söküldü, 35 → 34; Y4-2: ogrenciler.guardian_meeting_notes eklendi,
// 34 → 35) → Excel sayfa
// adı / ekran başlığı. `<paket>.<tablo>` biçimi
// Sonnet-B'nin `paketler.ts`/`uret.ts`sindeki `SayfaTanimi.id` ile AYNI
// anahtar kümesidir — eksik bir id burada `sutunBaslik`teki gibi sessiz geri
// düşüş YAPMAZ (B doğrudan bu sözlükten indeksler), bu yüzden tam 35 kayıt.
// ════════════════════════════════════════════════════════════════════
const SAYFA_ADLARI: Record<string, string> = {
  'ogrenciler.children': 'Öğrenciler',
  'ogrenciler.child_guardians': 'Veli Bağları',
  'ogrenciler.child_contacts': 'Diğer Kişiler',
  'ogrenciler.consents': 'Rızalar',
  'ogrenciler.child_documents': 'Evrak Durumu',
  'ogrenciler.guardian_meeting_notes': 'Görüşme Notları',
  'veliler.guardians': 'Veliler',
  'siniflar.classes': 'Sınıflar',
  'siniflar.class_teachers': 'Sınıf Öğretmenleri',
  'siniflar.class_memberships': 'Sınıf Üyelikleri',
  'personel.staff_members': 'Personel',
  'personel.staff_leaves': 'İzinler',
  'yoklama.attendance': 'Yoklama',
  'yoklama.absence_notices': 'Mazeretler',
  'yoklama.attendance_alerts': 'Devamsızlık Uyarıları',
  'mali.fee_plans': 'Ücret Planları',
  'mali.invoices': 'Faturalar',
  'mali.payments': 'Tahsilatlar',
  'mali.payment_receipts': 'Dekontlar',
  'mali.incomes': 'Gelirler',
  'mali.expenses': 'Giderler',
  'mali.finance_items': 'Gelir-Gider Kalemleri',
  'servis.drivers': 'Şoförler',
  'servis.service_routes': 'Servis Rotaları',
  'servis.driver_route_assignments': 'Şoför-Rota Atamaları',
  'kayit_kura.applications': 'Başvurular',
  'kayit_kura.lotteries': 'Kuralar',
  'kayit_kura.lottery_results': 'Kura Sonuçları',
  'iletisim.announcements': 'Duyurular',
  'iletisim.daily_bulletins': 'Günlük Bültenler',
  'iletisim.events': 'Etkinlikler ve Takvim',
  'kvkk.kvkk_requests': 'KVKK Talepleri',
  'kvkk.retention_policies': 'Saklama Politikaları',
  'saglik.roster': 'Sağlık',
  'saglik.medication_logs': 'İlaç Kayıtları',
};

// ════════════════════════════════════════════════════════════════════
// sutunlar — sütun anahtarı → Excel/ekran başlığı. `sutunBaslik()` üç
// kaynaktan besler (dosya başı yorumu, kural KESİN — B buna güvenir):
//   (1) §2b'deki 32 tablonun (children…retention_policies + medication_logs
//       — plan'ın "Şema" satırı bu 33'ü AYNEN sayar, "32 tablo" ifadesi
//       roster/medication_logs ayrımını değil gerçek tablo sayısını
//       kapsayacak biçimde CÖMERT okunur) `create table`/`alter table …
//       add column` bloklarındaki TÜM sütun adları — `occupation`
//       BİLİNÇLİ OLARAK HARİÇ (kolon-grant'ı zaten
//       kapalı, spec §0/§2b). `national_id` İSTİSNADIR (G69 Dalga D-1 kararı,
//       F-5): hiçbir `select` dizesi bu kolonu YİNE seçmez (veri minimizasyonu
//       SÜRÜYOR, aşağıdaki grep-bekçisi aynen geçerli) — yalnız `tcknKolonu()`
//       BAŞLIĞI artık bu sözlükten okunur (önceden `hassas.tckn` metniyle,
//       "TCKN (veli, şoför)", karışık bir Excel sütun başlığı taşıyordu;
//       şimdi sade "TCKN").
//   (2) 10 DONMUŞ GÖMME ANAHTARI (children.first_name, children.last_name,
//       classes.name, classes.academic_year, guardians.full_name,
//       staff_members.name, drivers.name, service_routes.name,
//       fee_plans.name, lotteries.title) — DÜZELTME TURU 1: bunlar AŞAĞIDA
//       KENDİ (nokta'lı) anahtarlarıyla AYRICA yazılır, "son parça" geri
//       düşüşüne BIRAKILMAZ. Gerekçe (Opus denetimi, rapor Dalga B/1 DT1):
//       geri düşüş bu gömme anahtarını AYNI köke ('name'→'Ad', 'title'→
//       'Başlık') indirdiğinden, o kökü ZATEN kullanan sayfanın KENDİ
//       sütunuyla (ör. `child_contacts.name`, `drivers.name`,
//       `service_routes.name`) AYNI Excel başlığı iki kez basılıyordu
//       (paketler.ts'te doğrulandı: ogrenciler.children, ogrenciler.
//       child_contacts, siniflar.class_memberships, yoklama.attendance,
//       mali.invoices, servis.drivers, servis.service_routes, servis.
//       driver_route_assignments — sekizi de İKİ farklı FK-embed ya da bir
//       embed + kendi düz kolonu AYNI kökte çakışıyordu). Aşağıdaki 10 kayıt
//       o kökten FARKLI, bağlı varlığı adlandıran bir Türkçe başlık taşır.
//   (3) 13 DONMUŞ SENTETİK ANAHTAR: sağlık roster'ının 10'u (cocuk_id, ad,
//       soyad, sinif, kan_grubu, alerjiler, alerji_notu, hastaliklar,
//       diyet_notu, ilac_notu — okuSaglikRoster'ın SABİT çıktı şekli) +
//       personel sayfalarının 3'ü (gun, vardiya, egitim_yili —
//       okuPersonelVerisi'nin vardiya/sınıfAtamaları satır şekli). `sinif`
//       anahtarı health roster'ında ZATEN tanımlı — personel sinifAtamalari
//       AYNI anahtarı (aynı Türkçe başlık "Sınıf") yeniden kullanır, ikinci
//       bir kayıt AÇILMAZ.
//
// G99 (Gelir-Gider, Koşu D): mali.finance_items sayfası (kalem kataloğu) ve
// incomes/expenses tablolarının G99 kolonları (kalem, payment_method,
// counterparty, file_name) için on dört yeni anahtar aşağıdaki "incomes /
// expenses" bloğunun ardındaki G99 bloğundadır (kalem kataloğu anahtarları
// Türkçe sütun adlarıdır: slug, tur, grup, etiket, aciklama, thp_kodu …).
//
// Aynı anahtar birden çok tabloda AYNI anlamda tekrarlarsa (id, created_at,
// status, note…) TEK kayıt yeterlidir — `sutunlar` sütun ADINA göre
// indekslenir, tabloya göre DEĞİL (her sayfa kendi ayrı Excel sekmesi
// olduğundan çakışma yaratmaz).
// ════════════════════════════════════════════════════════════════════
const SUTUNLAR: Record<string, string> = {
  // Teknik/ortak sütunlar (hemen hemen her tabloda).
  id: 'Kayıt No',
  national_id: 'TCKN', // yalnız Excel BAŞLIĞI — select dizelerinde SEÇİLMEZ (dosya başı yorumu)
  organization_id: 'Okul No',
  created_at: 'Oluşturulma Tarihi',
  updated_at: 'Güncellenme Tarihi',
  deleted_at: 'Silinme Tarihi',
  created_by: 'Oluşturan',
  updated_by: 'Güncelleyen',
  location_id: 'Kampüs',
  note: 'Not',
  notes: 'Notlar',
  status: 'Durum',
  phone: 'Telefon',
  email: 'E-posta',
  address: 'Adres',
  name: 'Ad',

  // İlişki köprüsü (FK) kolonları.
  child_id: 'Öğrenci No',
  class_id: 'Sınıf No',
  guardian_id: 'Veli No',
  staff_id: 'Personel No',
  invoice_id: 'Fatura No',
  route_id: 'Rota No',
  driver_id: 'Şoför No',
  application_id: 'Başvuru No',
  lottery_id: 'Kura No',
  payment_id: 'Tahsilat No',
  fee_plan_id: 'Ücret Planı No',
  family_group_id: 'Aile Grubu No',
  rule_id: 'Kural No',
  alici_guardian_id: 'Alıcı Veli No',
  driver_staff_id: 'Şoför Personel No',

  // children
  first_name: 'Ad',
  last_name: 'Soyad',
  birth_date: 'Doğum Tarihi',
  gender: 'Cinsiyet',
  photo_url: 'Fotoğraf',
  photo_consent: 'Fotoğraf Rızası',
  enrollment_date: 'Kayıt Tarihi',
  service_route_id: 'Servis Rotası No',
  special_education: 'Özel Eğitim',

  // child_guardians
  relation: 'Yakınlık',
  is_primary: 'Birincil Veli',
  can_pickup: 'Teslim Alabilir',
  is_emergency_contact: 'Acil Durum Kişisi',
  is_legal_representative: 'Yasal Temsilci',
  receives_notifications: 'Bildirim Alır',
  emergency_priority: 'Acil Durum Sırası',

  // child_contacts
  relationship: 'Yakınlık',
  requested_by: 'Talep Eden',
  resolved_by: 'Sonuçlandıran',
  resolved_at: 'Sonuçlanma Tarihi',
  resolution_note: 'Sonuç Notu',

  // consents
  subject_type: 'Konu Türü',
  subject_id: 'Konu No',
  consent_type: 'Rıza Türü',
  text_version: 'Metin Sürümü',
  granted: 'Rıza Verildi',
  granted_by: 'Rızayı Veren',
  channel: 'Kanal',
  granted_at: 'Rıza Tarihi',
  revoked_at: 'Geri Çekilme Tarihi',
  ip: 'IP Adresi',

  // child_documents
  doc_type: 'Belge Türü',
  is_submitted: 'Teslim Edildi',
  file_path: 'Dosya',
  durum: 'Durum',
  teslim_tarihi: 'Teslim Tarihi',
  son_tarih: 'Son Tarih',
  not_metni: 'Not',
  donem: 'Dönem',
  onaylayan: 'Onaylayan',
  onay_tarihi: 'Onay Tarihi',

  // guardians
  full_name: 'Ad Soyad',

  // classes
  age_group: 'Yaş Grubu',
  capacity: 'Kapasite',
  academic_year: 'Eğitim Yılı',
  color: 'Renk',
  shift: 'Vardiya',

  // class_teachers
  is_lead: 'Baş Öğretmen',
  ogretmen: 'Öğretmen',

  // class_memberships
  started_on: 'Başlangıç Tarihi',
  ended_on: 'Bitiş Tarihi',

  // staff_members
  role: 'Rol',
  default_shift: 'Varsayılan Vardiya',
  weekly_shifts: 'Haftalık Vardiya',
  active: 'Aktif',

  // staff_leaves
  type: 'Tür',
  start_date: 'Başlangıç Tarihi',
  end_date: 'Bitiş Tarihi',

  // attendance
  date: 'Tarih',
  check_in_at: 'Giriş Saati',
  check_out_at: 'Çıkış Saati',
  picked_up_by: 'Teslim Alan Veli',
  picked_up_by_contact: 'Teslim Alan Kişi',
  recorded_by: 'Kaydeden',

  // absence_notices
  date_from: 'Başlangıç Tarihi',
  date_to: 'Bitiş Tarihi',
  reason_type: 'Sebep Türü',
  description: 'Açıklama',
  document_path: 'Belge',

  // attendance_alerts
  tetiklenme_tarihi: 'Tetiklenme Tarihi',
  devamsizlik_gun_sayisi: 'Devamsızlık Gün Sayısı',
  kanal: 'Kanal',
  test_modu: 'Test Modu',
  gonderim_tarihi: 'Gönderim Tarihi',
  saglayici_yanit: 'Sağlayıcı Yanıtı',
  hata_mesaji: 'Hata Mesajı',
  belge_path: 'Belge',
  iptal_notu: 'İptal Notu',

  // fee_plans / invoices / payments
  amount: 'Tutar',
  currency: 'Para Birimi',
  period: 'Dönem',
  is_active: 'Aktif',
  due_date: 'Vade Tarihi',
  restricted_at: 'Kısıtlanma Tarihi',
  paid_at: 'Ödeme Tarihi',
  method: 'Yöntem',
  received_by_name: 'Tahsil Eden',

  // payment_receipts
  submitted_by: 'Yükleyen',
  file_mime: 'Dosya Türü',
  declared_amount: 'Beyan Edilen Tutar',

  // incomes / expenses
  category: 'Kategori',
  income_date: 'Gelir Tarihi',
  document_type: 'Belge Türü',
  document_no: 'Belge No',
  expense_date: 'Gider Tarihi',

  // G99 — gelir/gider kaydının yeni kolonları ve finance_items (kalem kataloğu).
  kalem: 'Kalem',
  payment_method: 'Ödeme Yöntemi',
  counterparty: 'Karşı Taraf',
  file_name: 'Belge Dosyası',
  slug: 'Kalem Kodu',
  tur: 'Tür',
  grup: 'Grup',
  etiket: 'Kalem Adı',
  aciklama: 'Açıklama',
  varsayilan_belge_turu: 'Varsayılan Belge Türü',
  thp_kodu: 'Tekdüzen Hesap Kodu',
  sistem_turu: 'Sistem Kalemi',
  aktif: 'Aktif',
  sira: 'Sıra',

  // drivers
  license_class: 'Ehliyet Sınıfı',
  license_no: 'Ehliyet No',
  license_expires_at: 'Ehliyet Geçerlilik Tarihi',
  src_no: 'SRC No',
  src_expires_at: 'SRC Geçerlilik Tarihi',
  psycho_expires_at: 'Psikoteknik Geçerlilik Tarihi',
  health_report_date: 'Sağlık Raporu Tarihi',
  criminal_record_date: 'Adli Sicil Tarihi',
  company: 'Firma',
  contract_start: 'Sözleşme Başlangıcı',
  contract_end: 'Sözleşme Bitişi',
  photo_path: 'Fotoğraf',

  // service_routes
  plate: 'Plaka',

  // driver_route_assignments
  assigned_at: 'Atanma Tarihi',
  unassigned_at: 'Atamanın Bitiş Tarihi',
  assigned_by: 'Atayan',

  // applications
  child_first_name: 'Öğrenci Adı',
  child_last_name: 'Öğrenci Soyadı',
  guardian_name: 'Veli Adı Soyadı',
  guardian_phone: 'Veli Telefonu',
  guardian_email: 'Veli E-postası',
  priority_flags: 'Öncelik Bayrakları',
  consent_kvkk_aydinlatma: 'KVKK Aydınlatma Rızası',
  consent_photo: 'Fotoğraf Rızası',
  consent_health_data: 'Sağlık Verisi Rızası',
  consent_channel: 'Rıza Kanalı',
  consent_at: 'Rıza Tarihi',
  lottery_position: 'Kura Konumu',
  position_reason_code: 'Konum Gerekçesi',
  position_note: 'Konum Notu',
  age_group_key_override: 'Yaş Grubu (Elle)',
  preferred_class_ids: 'Tercih Edilen Sınıflar',
  withdrawn_after_lock: 'Kilit Sonrası Çekilme',

  // lotteries
  title: 'Başlık',
  quota: 'Kontenjan',
  reserve_count: 'Yedek Sayısı',
  criteria: 'Kriterler',
  seed_hash: 'Tohum Özeti (Kilit)',
  seed: 'Tohum (Açık)',
  result_hash: 'Sonuç Özeti',
  verify_code: 'Doğrulama Kodu',
  locked_at: 'Kilitlenme Tarihi',
  drawn_at: 'Çekiliş Tarihi',
  approved_at: 'Onay Tarihi',
  minutes_url: 'Tutanak',
  planned_date: 'Planlanan Tarih',
  max_candidate_no: 'En Büyük Aday No',
  ceremony_at: 'Tören Tarihi',
  ceremony_stage: 'Tören Aşaması',

  // lottery_results
  outcome: 'Sonuç',
  rank: 'Sıra',
  age_group_key: 'Yaş Grubu',
  candidate_no: 'Aday No',
  placement_kind: 'Yerleşme Türü',

  // announcements
  body: 'İçerik',
  audience: 'Hedef Kitle',
  class_ids: 'Hedef Sınıflar',
  attachment_urls: 'Ekler',
  published_at: 'Yayın Tarihi',

  // daily_bulletins
  bulletin_date: 'Bülten Tarihi',
  content: 'İçerik',

  // events
  event_date: 'Etkinlik Tarihi',
  source: 'Kaynak',
  meb_key: 'MEB Anahtarı',
  location: 'Yer',

  // kvkk_requests
  request_type: 'Talep Türü',
  topic: 'Konu',

  // retention_policies
  data_category: 'Veri Kategorisi',
  retention_months: 'Saklama Süresi (Ay)',

  // medication_logs
  medication: 'İlaç',
  given_by: 'Uygulayan',
  given_by_name: 'İlacı Veren',
  given_at: 'Uygulama Tarihi',

  // guardian_meeting_notes (Y4-2) — `channel` yukarıdaki consents bloğunda ('Kanal').
  meeting_date: 'Görüşme Tarihi',
  summary: 'Özet',
  follow_up_date: 'Takip Günü',
  follow_up_done_at: 'Takip Tamamlanma Zamanı',

  // 10 DONMUŞ GÖMME ANAHTARI (dosya başı yorum (2), DÜZELTME TURU 1) —
  // bilinçli olarak "son parça" geri düşüşüyle AYNI kökü PAYLAŞMAZ; her biri
  // hangi bağlı varlığa ait olduğunu adlandırır (aynı sayfada kendi düz
  // kolonuyla ya da başka bir embed'le çakışmasın diye).
  'children.first_name': 'Öğrenci Adı',
  'children.last_name': 'Öğrenci Soyadı',
  'classes.name': 'Sınıf Adı',
  'classes.academic_year': 'Sınıf Eğitim Yılı',
  'guardians.full_name': 'Veli Adı Soyadı',
  'staff_members.name': 'Personel Adı',
  'drivers.name': 'Şoför Adı',
  'service_routes.name': 'Servis Rotası Adı',
  'fee_plans.name': 'Ücret Planı Adı',
  'lotteries.title': 'Kura Başlığı',

  // Sağlık roster'ı (10 sentetik anahtar, okuSaglikRoster SABİT çıktısı).
  cocuk_id: 'Öğrenci No',
  ad: 'Ad',
  soyad: 'Soyad',
  sinif: 'Sınıf',
  kan_grubu: 'Kan Grubu',
  alerjiler: 'Alerjiler',
  alerji_notu: 'Alerji Notu',
  hastaliklar: 'Kronik Rahatsızlıklar',
  diyet_notu: 'Beslenme Notu',
  ilac_notu: 'İlaç Notu',

  // Personel sayfaları (3 sentetik anahtar, okuPersonelVerisi SABİT çıktısı).
  gun: 'Gün',
  vardiya: 'Vardiya',
  egitim_yili: 'Eğitim Yılı',

  // Y4-1 — çocuk veri paketi: daily_reports (meals / toilet jsonb nesneleri
  // `duzlestir` ile `meals.<öğün>` / `toilet.<alan>` anahtarlarına açılır),
  // media_items ve iki sentetik sayfa (Veliler ve Acil Kişiler; Sağlık).
  mood: 'Ruh Hali',
  'meals.breakfast': 'Kahvaltı',
  'meals.lunch': 'Öğle Yemeği',
  'meals.snack': 'İkindi Kahvaltısı',
  nap_start: 'Uyku Başlangıcı',
  nap_end: 'Uyku Bitişi',
  'toilet.count': 'Tuvalet Sayısı',
  'toilet.notes': 'Tuvalet Notu',
  activities: 'Etkinlik',
  teacher_note: 'Öğretmen Notu',
  content_type: 'İçerik Türü',
  kisi_turu: 'Kişi Türü',
  yakinlik: 'Yakınlık',
  acil_notu: 'Acil Durum Notu',
  ozel_durum: 'Özel Durum',
};

// G69 Dalga F-1 (rapor 70 §5 #5) — önceki İKİ yerel kopya BURADAN SİLİNDİ:
// personel gün/vardiya etiket sözlükleri (personel modülünün TEK kaynağı
// `features/staff-members/messages.ts:GUN_ETIKETLERI`/`vardiyaEtiket()` —
// `api.ts:vardiyaSatirlariOlustur` artık ORADAN ithal eder) ve aidat durum
// etiket sözlüğü ("aidat DURUMDUR" ilkesinin TEK kaynağı artık
// `@shared/fees` — `paketler.ts` ORADAN ithal eder). Bu dosyada
// (`messages.ts`) İKİSİ de ARTIK TANIMLANMAZ.

export const DATA_EXPORT_METIN = {
  okulPaketi: {
    baslik: 'Okul Veri Paketi',
    aciklama:
      'Okulunuzun kayıtlı tüm verisini seçtiğiniz paketler hâlinde tek bir Excel dosyası olarak indirin.',
    paketler: {
      ogrenciler: 'Öğrenciler',
      veliler: 'Veliler',
      siniflar: 'Sınıflar',
      personel: 'Personel',
      yoklama: 'Yoklama & Devamsızlık',
      mali: 'Mali',
      servis: 'Servis',
      kayit_kura: 'Kayıt & Kura',
      iletisim: 'İletişim',
      kvkk: 'KVKK',
    } as Record<PaketKimligi, string>,
    hassas: {
      baslik: 'Hassas veriler',
      tckn: 'TCKN (veli, şoför)',
      saglik: 'Sağlık bilgileri',
      uyari: 'Bu veriler özel nitelikli kişisel veridir. Yalnız gerçekten ihtiyacınız varsa işaretleyin.',
      onay: 'Bu hassas verileri indirmek istediğimi onaylıyorum.',
    },
    indir: 'Paketi indir',
    iptal: 'İptal',
    ilerleme: (adim: string, yuzde: number) => `${adim} — %${yuzde}`,
    basari: 'Okul veri paketi indirildi.',
    hicPaketSecilmedi: 'İndirmek için en az bir paket seçin.',
    dosyaAdi: (okulAdi: string) => `okul-veri-paketi_${okulAdi}`,
    kapak: {
      baslik: 'Kapak',
      okul: 'Okul',
      tarih: 'Tarih',
      indiren: 'İndiren',
      paketler: 'Seçilen Paketler',
      hassas: 'Hassas Veriler',
      satirSayilari: 'Sayfa Başına Satır Sayısı',
      evet: 'Evet',
      hayir: 'Hayır',
      // G69 Dalga B Görev 2 düşük yaması — uret.ts'teki ham 'Sayfa'/'—'
      // dizelerinin taşındığı hedef (CLAUDE.md "arayüzde görünen hiçbir metin
      // koda gömülmez" — sayfa adı temizliği geri düşüşü ve boş paket listesi
      // özeti de bu kurala tabi).
      varsayilanSayfaAdi: 'Sayfa',
      bos: '—',
    },
  },
  personelPaketi: {
    eylem: 'Veri paketini indir',
    onay: {
      baslik: 'Veri paketi indirilsin mi?',
      aciklama: 'Bu personelin kişisel verilerini içeren bir dosya indirilecek.',
      onayla: 'İndir',
    },
    basari: 'Personel veri paketi indirildi.',
    dosyaAdi: (ad: string) => `personel-veri-paketi_${ad}`,
    // G69 Dalga D-1 (F-1) — personel paketinin Kapak sayfasında veri sahibini
    // adlandıran satır etiketi. `okulPaketi.kapak.indiren` ('İndiren') yanlış
    // olurdu (paketi yönetici de indirebilir, Kapak'ta yazan veri SAHİBİDİR).
    kapakPersonel: 'Personel',
    sayfalar: {
      kimlik: 'Kimlik & İletişim',
      vardiya: 'Vardiya',
      izinler: 'İzinler',
      sinifAtamalari: 'Sınıf Atamaları',
    },
  },
  // Y4-1 — çocuk veri paketi (çocuk detayı başlık eylemi; yalnız Excel).
  cocukPaketi: {
    eylem: 'Veri paketi (KVKK)',
    onay: {
      baslik: 'Çocuğun veri paketi indirilsin mi?',
      aciklama:
        'Bu çocuğa ait kayıtlı tüm bilgileri içeren bir Excel dosyası indirilecek. İndirme işlem kaydına yazılır.',
      onayla: 'İndir',
    },
    basari: 'Çocuğun veri paketi indirildi.',
    dosyaAdi: (ad: string) => `cocuk-veri-paketi_${ad}`,
    kapakOgrenci: 'Öğrenci',
    kapakSaglikRizasi: 'Sağlık verisi rızası',
    saglikRizasiYok: 'Sağlık verisi işleme rızası olmadığı için bu sayfa boş bırakıldı.',
    kisiTurleri: {
      veli: 'Veli',
      diger_kisi: 'Acil / teslim kişisi',
    } as Record<string, string>,
    sayfalar: {
      ogrenci: 'Öğrenci',
      veliler: 'Veliler ve Acil Kişiler',
      yoklama: 'Yoklama',
      gunlukRaporlar: 'Günlük Raporlar',
      faturalar: 'Faturalar',
      rizalar: 'Rızalar',
      kvkkTalepleri: 'KVKK Talepleri',
      gorusmeNotlari: 'Görüşme Notları',
      saglik: 'Sağlık',
      ilacKayitlari: 'İlaç Kayıtları',
      mazeretler: 'Mazeret Kayıtları',
      evraklar: 'Evraklar',
      servis: 'Servis',
      medya: 'Medya',
    } as Record<CocukSayfaKimligi, string>,
  },
  // Y4-2 — `guardian_meeting_notes.channel` veritabanı değeri → etiket (lider kararı F2).
  gorusmeKanallari: {
    telefon: 'Telefon',
    yuz_yuze: 'Yüz yüze',
    whatsapp: 'WhatsApp',
    diger: 'Diğer',
  } as Record<string, string>,
  sayfaAdlari: SAYFA_ADLARI,
  sutunlar: SUTUNLAR,
  hatalar: {
    yetkisiz: 'Bu işlem için yetkiniz yok.',
    gecersiz_girdi: 'Girilen bilgileri kontrol edin.',
    bulunamadi: 'Kayıt bulunamadı.',
    bilinmeyen: HATA_GENEL,
  },
} as const;

// `sutunBaslik` çözüm sırası (görev kartı "arayüzler" AYNEN — B buna
// güvenir): (1) tam anahtar `SUTUNLAR`da varsa o; (2) anahtar nokta (`.`)
// içeriyorsa son parça `SUTUNLAR`da varsa o (ör. 'children.first_name' →
// 'first_name' → 'Ad'); (3) hiçbiri yoksa anahtarın kendisi (ham geri düşüş,
// hata FIRLATILMAZ — eksik bir sözlük kaydı sayfayı KIRMAZ, yalnız o kolon
// başlığı Türkçeleşmez).
export function sutunBaslik(anahtar: string): string {
  if (anahtar in SUTUNLAR) return SUTUNLAR[anahtar];
  const noktaKonumu = anahtar.lastIndexOf('.');
  if (noktaKonumu >= 0) {
    const sonParca = anahtar.slice(noktaKonumu + 1);
    if (sonParca in SUTUNLAR) return SUTUNLAR[sonParca];
  }
  return anahtar;
}

// RPC/istemci hata kodu → metin eşlemesi (guardians/messages.ts:
// GUARDIAN_HATA_MESAJLARI İLE AYNI kalıp — `error.message in KAYIT` +
// `Record<string,string>`, `.includes()` ZİNCİRİ DEĞİL). `bilinmeyen`
// BURADA YOK — mapDataExportError'un SON dalı doğrudan
// `DATA_EXPORT_METIN.hatalar.bilinmeyen`e düşer.
const DATA_EXPORT_HATA_MESAJLARI: Record<string, string> = {
  yetkisiz: DATA_EXPORT_METIN.hatalar.yetkisiz,
  gecersiz_girdi: DATA_EXPORT_METIN.hatalar.gecersiz_girdi,
  bulunamadi: DATA_EXPORT_METIN.hatalar.bulunamadi,
};

// guardians/messages.ts:mapGuardianError İLE AYNI kalıp (tam kod eşlemesi).
export function mapDataExportError(error: unknown): string {
  if (error instanceof Error && error.message in DATA_EXPORT_HATA_MESAJLARI) {
    return DATA_EXPORT_HATA_MESAJLARI[error.message];
  }
  return DATA_EXPORT_METIN.hatalar.bilinmeyen;
}
