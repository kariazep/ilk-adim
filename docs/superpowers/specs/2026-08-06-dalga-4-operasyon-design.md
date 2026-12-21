# Dalga 4 — Operasyon (Aşama 16, İlkadım klonu) — Tasarım

Tarih: 2026-08-06 · Dal: feat/asama-16 · Üst spec: `2026-08-04-ilkadim-tasarim-donusu-design.md`
(KLON REVİZYONU bölümü bağlayıcı; **görsel kaynak = canlı yayının commit'i `4ff0a4c`**,
`a4ec366~1` yalnız çelişmediğinde). Kapsam: gelir-gider analizi + gider yönetimi ·
personel & vardiya · izin yönetimi · servis & taşıma · manuel hatırlatma (karma) ·
iletişim kayıtları (üretim-logu) · resmî yazı üretimi. Aşama 16'nın SON dalgası.

## Kullanıcı kararları (2026-08-06 — bağlayıcı)

1. **Hatırlatma KARMA** — Manuel Hatırlatma D4'e girer: gecikmiş-aidat listesi + AI
   taslak üretimi + kopyala/yazdır GERÇEK; SMS/WhatsApp butonları "Yakında"
   (disabled + rozet — tebligat emsali). Otomatik Hatırlatma Kuralları
   (`/reminders/rules`) TAMAMEN Yakında kalır — gönderim kanalı yokken kural
   tanımlamak işlevsiz/yanıltıcı. İlkadım'ın env-yoksa `simulated:true` sahte-başarı
   anti-kalıbı ASLA tekrarlanmaz (§19 sahte-gönderim yasağı).
2. **İletişim kayıtları = uyarlanmış ÜRETİM-LOGU** — İlkadım'ın `communication_logs`'u
   gönderim loguydu (SMS/Email/Push); gerçek kanalımız yokken tablo, tebligat /
   hatırlatma / resmî-yazı ÇIKTILARININ üretim/kopyalama/yazdırma olaylarını kaydeder
   (kim, ne zaman, tür, hedef sayısı). Kanal gelince aynı tabloya gerçek gönderimler
   eklenir. Ana spec'in "iletişim kayıtları" kalemine sadakat.
3. **recharts EKLENİR** — İlkadım birebir grafikler (AreaChart + BarChart) için yeni
   npm bağımlılığı; YALNIZ lazy `/finance/analytics` chunk'ına girer, initial bundle
   ETKİLENMEZ (kanıt görevde zorunlu — D2 sidebar dersi). teknik-mimari §2'ye
   gerekçeli bağımlılık kararı yazılır (Realtime emsali).
4. **Ayrı `staff_members` tablosu** — İlkadım StaffMember birebir: hesapsız personel
   (aşçı/temizlik/şoför/idari) dahil 6 rol + vardiya; OPSİYONEL `user_id` köprüsü.
   `organization_members`'a DOKUNULMAZ (hesap/yetki katmanı olarak kalır); şoföre
   hesap açma zorunluluğu doğmaz.
5. **Rol-duyarlı `/leave`** — öğretmen YALNIZ kendi (user_id-köprülü) taleplerini
   görür + yeni talep açar (pending); owner/admin tümünü görür + Onayla/Reddet +
   hesapsız personel adına talep açar. İlkadım rules-NİYETİNE sadakat (nav'ında
   öğretmene sekme yoktu — iç tutarsızlık bizde rules lehine çözüldü, belgeli).

## Keşif özeti (2026-08-06 — iki ajan raporu, olgusal)

- **İlkadım (4ff0a4c):** "Gelir-Gider Analizi" ayrı modül değil — `AidatPanel`'in
  `analytics` iç sekmesi: 4 istatistik kartı + recharts AreaChart/BarChart + gider
  CRUD alanı; **gider verisi Firestore'da bile değildi — localStorage'da sahte/demo
  veri** (gerçek gelirle aynı grafikte harmanlanıyordu). 7 sabit gider kategorisi.
  `ServiceSection`: güzergâh = araç/şoför/kapasite (durak kavramı YOK); şoförler
  `staff` koleksiyonunun `Servis` rolünden; öğrenci eşleşmesi `Student.serviceRouteId`;
  silmede öğrenci bağlarını temizlemek ÇAĞIRANA bırakılmıştı. `ParentServiceCard`
  salt-okunur (ad/plaka/şoför/tel; pasif rotada amber). `StaffSection`: 6 rol +
  `defaultShift` + yalnız-istisna-günler `shifts` haritası + "Öğretmenleri personele
  aktar" (tek seferlik kopya) + "Bugün İzinli" rozeti. `LeaveSection`: 4 izin türü,
  Beklemede→Onaylandı|Reddedildi; çakışma ENGELLENMEZ (amber uyarı — bilinçli);
  Firestore rules öğretmenin kendi talebini açmasına izin veriyordu ama nav'da sekme
  yoktu. **"İletişim kayıtları" görüşme logu DEĞİL** — duyuru gönderim logu
  (append-only, veli okuyamaz). `OfficialDocumentPrintModal`: 3 A4 belge türü
  (öğrenci kayıt formu + 8-kalem Evrak Teslim Çizelgesi · sağlık bilgi formu ·
  aidat makbuzu + Türkçe-yazıyla-tutar), serif resmi mockup, evrak no, imza blokları,
  KVKK footer, Gemini gövde metni; 3 mount noktası (aidat/health/çocuk detayı).
  Hatırlatmalar 3 yüzey: manuel asistan (Gemini + Netgsm/WhatsApp env-gated —
  **env yoksa `simulated:true` SAHTE BAŞARI**), cron kuralları (Firestore'da
  TENANT-ORTAK tek global doc!), dashboard öneri motoru (AI'sız, deterministik).
- **Bizim durum:** D4'ün hiçbir tablosu/RPC'si/izni/audit anahtarı yok (§7.3'te yer
  tutucu bile değil — sıfırdan tasarım). Gelir tarafı hazır: `invoices/payments`
  (Aşama 11, EF-yazımlı) — agrega RPC'si yok. `classes.shift` şube vardiyası
  (topbar sayaçları) — personel vardiyası yok. 5 Yakında rotası: `/finance/analytics`
  · `/reminders/manual` · `/reminders/rules` · `/leave` · `/transport`; nav
  "Personel & Vardiya" bugün `/settings/members`'a bağlı (vardiya alanı yok —
  etiket karşılıksız). Veli portalında Servis mini-kartı ("canlı takip" vaadi
  kaynakta yok — düzeltilecek). Grafik kütüphanesi YOK. Emsaller hazır: durum-makinesi
  ailesi (kvkk/absence/contacts — FOR UPDATE + redde-not + gecersiz_durum), ÜÇ KAPI
  sırası, kapalı hata sözlüğü, veri-minimizasyonu audit, üç yazdırma kalıbı
  (data-print-area / yeni-pencere / signed-URL), ai-assistant EF (ortak sayaç),
  service_role GRANT dersi (§19 kalıcı).

## D4 kapsamı — yedi yapı taşı

### 1. Personel şeması (`staff_members`)

- Kolonlar: `organization_id` (İLK, not null) · `name` (≤120, zorunlu) · `role text
  CHECK ('ogretmen','yardimci','asci','temizlik','servis','idari')` · `phone` (ops.,
  telefon regex — contacts emsali) · `email` (ops.) · `default_shift CHECK
  ('sabah','ogle','tam-gun','kapali')` · `weekly_shifts jsonb` (anahtar "1".."5",
  değer shift slug — YALNIZ varsayılandan farklı günler; İlkadım optimizasyonu) ·
  `user_id uuid null` (profiles köprüsü — hesabı olan personel) · `active boolean` ·
  `created_at`.
- RLS SELECT: personel (owner/admin org-geneli + teacher org-geneli — İlkadım rules'ta
  öğretmen vardiya görünürlüğü için okuyabiliyordu); veli SELECT'i YOK (şoför
  adı/telefonu veliye YALNIZ rota RPC/RLS'i üzerinden gider — yapı taşı 3).
- RPC'ler (owner/admin, ÜÇ KAPI): `save_staff_member` (create/update; user_id köprüsü
  yalnız AYNI org'un aktif üyesine bağlanabilir — korelasyon guard'ı; `active`
  toggle'ı da bu RPC'den — İlkadım aktif/pasif deseni) · `archive_staff_member`
  (`active=false` — HARD-DELETE YOLU HİÇ YOK: izin/rota geçmişi FK'ları korunur,
  audit bütünlüğü; İlkadım'ın sil butonu bilinçli karşılıksız — belgeli sapma) ·
  `import_teachers_to_staff` (organization_members role=teacher + profiles adlarıyla
  staff_members'a kopyalar; user_id bağlar; öğretmenin sınıfının `classes.shift`
  değerinden `default_shift` türetir [sabah/ogle→aynı, yoksa tam-gun]; İDEMPOTENT —
  zaten user_id-köprülü kayıt varsa atlar). Audit: `staff.saved`, `staff.deleted`
  (arşivleme de bu anahtarla, diff'te active).
- `classes.shift` DOKUNULMAZ.

### 2. İzin durum-makinesi (`staff_leaves`)

- Kolonlar: org İLK · `staff_id` FK staff_members · `type CHECK
  ('yillik','hastalik','mazeret','ucretsiz')` · `start_date/end_date`
  (`end_date >= start_date`) · `note` ≤500 (ops.) · `status CHECK
  ('pending','approved','rejected')` · `requested_by` (auth.uid) · `resolved_by` ·
  `resolved_at` · `resolution_note` (redde ZORUNLU).
- `create_staff_leave`: owner/admin HERKES adına; **teacher YALNIZ kendi
  user_id-köprülü staff kaydı için** (köprü yoksa `yetkisiz`) → pending. Çakışma
  ENGELLENMEZ (İlkadım kararı — UI amber uyarır). **"Hastalık" notu = personel
  BEYANI, health_data rıza kapısına GİRMEZ** (D3 absence-description emsali; belge
  yükleme YOK). Audit `staff_leave.created`.
- `resolve_staff_leave`: owner/admin; FOR UPDATE; pending-değil `gecersiz_durum`;
  redde not zorunlu; çekirdek alanlar (staff/tarih/tür) DEĞİŞMEZ. Audit
  `staff_leave.resolved`. Silme yolu YOK (İlkadım'da vardı — biz audit bütünlüğü
  için vermiyoruz; belgeli sapma).
- SELECT RLS: owner/admin tümü; teacher YALNIZ kendi user_id-köprülü staff kaydının
  talepleri.

### 3. Servis şeması (`service_routes` + `children.service_route_id`)

- `service_routes`: org İLK · `name` ≤120 · `plate` ≤20 (ops.) · `driver_staff_id`
  FK staff_members null (UI yalnız aktif `servis` rolünü listeler; RPC rolü doğrular) ·
  `phone` (ops. — şoför seçilince UI otomatik doldurur, bağımsız düzenlenebilir) ·
  `capacity int > 0` (ops.) · `active boolean` · `created_at`.
- `children.service_route_id uuid null` FK (`on delete set null`) — migration
  children'a kolon ekler.
- RPC'ler (owner/admin, ÜÇ KAPI): `save_service_route` · `delete_service_route`
  (**öğrenci bağlarını AYNI transaction'da temizler** — İlkadım çağırana bırakırdı,
  bizde atomik; belgeli iyileştirme) · `assign_child_route(p_org, p_child,
  p_route|null)` (null=çıkar; kapasite DOLUYSA ENGELLEMEZ — İlkadım birebir, UI
  amber banner). Audit: `service_route.saved`, `service_route.deleted`,
  `service_route.child_assigned` (diff: child_id + route_id — ad/plaka girmez).
- SELECT RLS: personel org-geneli; **veli YALNIZ kendi çocuğunun bağlı olduğu rota**
  (`id in (select service_route_id from children where id in
  (current_guardian_child_ids()))` — classes_guardian_select kalıbı). İlkadım
  tenant-geneli okutuyordu — DARALTMA belgeli sapma.

### 4. Gider + finans agregası (`expenses` + `get_finance_summary`)

- **İlkadım'da gider localStorage'da SAHTE veriydi — bizde gerçek tablo** (belgeli
  düzeltme; D1 kvkk-tam emsali "İlkadım'da bozuktu, düzgün yapıldı").
- `expenses`: org İLK · `description` ≤200 zorunlu · `amount numeric(12,2) > 0` ·
  `category CHECK ('mutfak-gida','kirtasiye-egitim','fatura-kira','personel-maas',
  'temizlik-hijyen','bakim-onarim','diger')` (kaynaktaki 7 sabit) · `expense_date
  date` · `created_by` · `created_at` · `deleted_at` (soft-delete — invoices emsali).
- RPC'ler (owner/admin, ÜÇ KAPI): `save_expense` (create/update) · `delete_expense`
  (soft). Audit `expense.saved`/`expense.deleted` — **diff'e tutar+kategori GİRER**
  (finansal denetim izi, PII değil; veri-minimizasyonu ilkesinin bilinçli istisnası).
- `get_finance_summary(p_org, p_start, p_end) returns jsonb` (owner/admin):
  `{aylik: [{ay, gelir, gider}], kategori_dagilimi: [{category, toplam}],
  toplam_gelir, toplam_gider, net, tahsilat_orani}` — gelir `payments.paid_at`
  bazlı; tahsilat oranı invoices durumlarından; gider expenses'tan
  (`deleted_at is null`).
- SELECT RLS (expenses): owner/admin (fees emsali).

### 5. İletişim kayıtları (`communication_logs` — üretim-logu)

- Kolonlar: org İLK · `log_type CHECK ('tebligat','hatirlatma','resmi_yazi')` ·
  `action CHECK ('uretildi','kopyalandi','yazdirildi')` · `title` ≤200 ·
  `target_summary` ≤200 (örn. "3 veli — gecikmiş aidat"; kişi ADI girmez —
  veri-minimizasyonu) · `recipient_count int >= 0` · `created_by` · `created_at`.
- **APPEND-ONLY**: UPDATE/DELETE policy'si ve RPC'si HİÇ açılmaz (İlkadım kuralı);
  pgTAP 42501 kanıtı.
- `log_communication` RPC (owner/admin/teacher — tebligat üretebilen roller; ÜÇ KAPI).
  Audit `communication.logged` (kendisi log tablosu olduğundan audit diff'i minimal:
  log_type+action).
- Yazan yüzeyler: D3 tebligat modalı (küçük dokunuş — üretim/kopya/yazdırmada RPC
  çağrısı eklenir; davranış değişikliği belgeli) + yeni resmî-yazı modalı + manuel
  hatırlatma ekranı. Okuyan yüzey: `/reminders/manual` "Geçmiş" tablosu (İlkadım
  Gönderim Geçmişi karşılığı; tür filtresi). Duyurular ekranına DOKUNULMAZ (D2
  kapanmış — YAGNI).

### 6. Ekranlar (görsel kaynak `4ff0a4c`; ham sınıf çevirileri D1-D3 sözlüğüyle)

- **`/finance/analytics`** (AidatPanel `analytics` sekmesi klonu): 4 istatistik
  kartı (Tahsil `semantic-success` / Gider `semantic-danger` / Net koşullu /
  Tahsilat Oranı `semantic-warning`) → **recharts** AreaChart (aylık Gelir-Gider &
  Nakit Akışı; sabit hex'ler token'a) + BarChart (Gider Kategori Dağılımı) → Gider
  Yönetim Alanı (sol form: açıklama/tutar/kategori/tarih; sağ geçmiş listesi —
  kategori accent-pill'leri, kaynaktaki 7 renk eşlemesi accent ailesine).
  recharts YALNIZ bu lazy chunk'ta.
- **`/staff`** (StaffSection klonu — YENİ rota): Personel Ekle kartı + "Öğretmenleri
  personele aktar" → Personel Listesi (arama; rol rozeti accent-pill + aktif/pasif +
  "Bugün İzinli" `semantic-warning`; satır genişlet → 5-günlük vardiya grid'i) →
  "Bugün İzinli Personel" kartı. **Nav değişikliği (belgeli):** "Personel & Vardiya"
  → `/staff`; `/settings/members` nav'da hesap/davet yönetimi olarak kalır.
- **`/leave`** (LeaveSection klonu, rol-duyarlı — karar 5): talep formu (personel
  Select [owner/admin] / kendi kaydı sabit [teacher] · tür · tarih aralığı · not ·
  çakışma amber uyarısı) + liste (durum filtre pill'leri · süre · karar veren ·
  pending'de Onayla/Reddet [owner/admin] · red notu zorunlu dialog).
- **`/transport`** (ServiceSection klonu): Güzergâh Ekle kartı (ad/plaka/şoför
  Select→telefon otomatik/kapasite) → Güzergâh Listesi (aktif-pasif rozet+toggle ·
  sil · genişlet → atanmış öğrenciler + çıkar + kapasite-dolu amber banner +
  min-2-karakter arama ile ata).
- **`/reminders/manual`** (AidatReminderAssistant uyarlaması): gecikmiş-aidat
  listesi (invoices overdue + veli adı) → ton seç (nazik/kurumsal/acil) → AI taslak
  (`finance-reminder` aksiyonu) → düzenlenebilir metin → **Kopyala + Yazdır GERÇEK;
  SMS/WhatsApp "Yakında"** (disabled+rozet, state'siz) → üretim log'a → "Geçmiş"
  tablosu. `/reminders/rules` YakindaPage KALIR.
- **Veli "Servis" kartı** (ParentServiceCard klonu): rota adı + plaka + şoför adı +
  telefon (`tel:` linki); rota pasif → amber banner; atama yok → boş durum
  (kaynak-sadık metin). Mini-kart 3→2 (QR + Bildirimler); "canlı takip" vaadi
  metinden çıkar (kaynakta yoktu — dürüst metin).
- **Resmî Yazı modalı** (OfficialDocumentPrintModal klonu): 3 belge türü —
  `ogrenci_kayit` (kimlik+veli tabloları + **Evrak Teslim Çizelgesi
  `child_documents`'tan GERÇEK**) · `saglik_bilgi` (`child_health_profiles`'tan
  rozet/notlar) · `aidat_makbuzu` (**gerçek `payments` kaydından** + Türkçe-yazıyla-
  tutar çevirici — kaynak algoritması port edilir). A4 serif mockup (çift-çizgili
  başlık · evrak no · imza blokları · KVKK footer) + `data-print-area` yazdırma.
  Mount: çocuk detayı (tür seçilebilir, varsayılan kayıt-formu) + `/health`
  (sağlık formu) + aidat ekranı (makbuz). Üretim/kopya/yazdırma log'a düşer.
- Her ekran: 4 durum × 2 tema · `components/ui` · kategori/kimlik etiketleri
  accent-pill · yeni rotalar lazy · bundle ≤260 KB (initial recharts'sız — kanıt).

### 7. AI aksiyonları (ai-assistant EF genişletmesi)

- `finance-reminder`: girdi `{organization_id, child_id, tone}`; EF gecikme
  verisini KENDİ çeker (invoices — güven sınırı); prompt'a YALNIZ veli-hitap adı +
  çocuk adı + tutar + gecikme süresi + ton gider. Çıktı `{text, remaining}`.
- `official-letter`: girdi `{organization_id, child_id, doc_type, amac}` (amac ≤200
  serbest metin); prompt'a YALNIZ belge türü + çocuk adı + amaç gider — **form
  verileri (sağlık/evrak/ödeme) İSTEMCİDE şablona basılır, AI'a GİTMEZ**.
- İkisi de: rol owner/admin (+teacher? — hatırlatma finansal: owner/admin;
  resmî-yazı: owner/admin/teacher [sağlık formunu öğretmen de üretebilir — health
  ekranı teacher erişimli]); ortak günlük sayaç + abonelik kapısı; sayaç-önce
  kanıtı; kota/hata → dürüst hata bandı, elle yazma HEP açık.

## Katalog genişlemeleri (kod ÖNCESİ — §7.2c kuralı)

- **audit_log 10 anahtar**: `staff.saved` · `staff.deleted` · `staff_leave.created` ·
  `staff_leave.resolved` · `service_route.saved` · `service_route.deleted` ·
  `service_route.child_assigned` · `expense.saved` · `expense.deleted` ·
  `communication.logged`.
- **permissions 5 anahtar**: `staff.manage` · `leave.manage` · `transport.manage` ·
  `expense.manage` · `reminders.use` — hepsi owner/admin (teacher'ın izin-talebi
  RPC-içi dar yol; `/leave` ekran erişimi teacher'a rota-seviyesinde açık,
  RequireStaff yeter).
- **`@shared` sabitleri**: STAFF_ROLES (6) · SHIFT_VALUES (4) · LEAVE_TYPES (4) ·
  EXPENSE_CATEGORIES (7) · COMMUNICATION_LOG_TYPES/ACTIONS · zod şemaları
  (personelSchema, izinTalepSchema, guzergahSchema, giderSchema) + Türkçe-yazıyla-
  tutar yardımcısı (`@shared/para-yazi.ts` — kaynak `amountToTurkishWords` portu).
  Sabit değerler KAYNAKTAN doğrulanır (`git show 4ff0a4c:src/types.ts` +
  `AidatPanel.tsx` kategori listesi) — kaynak sayımı spec'i yener.
- **Bağımlılık**: `recharts` (apps/web) — gerekçe §2'ye yazılır; lazy-only kanıtı
  kabul ölçütü 7.

## Kapsam dışı (D4'e girmez)

- Otomatik Hatırlatma Kuralları (`/reminders/rules` Yakında — karar 1).
- Gerçek SMS/WhatsApp/e-posta gönderimi (sahte-başarı anti-kalıbı ASLA — §19).
- Servis durakları / canlı konum takibi (kaynakta da yoktu).
- Öğretmen "Vardiyam" kartı (kaynakta AttendanceSection içindeydi; v1.1 belgeli).
- Muhasebe CSV dışa aktarımı · mutabakat kartı · otomatik ödeme talimatları ·
  Dashboard "Akıllı Hatırlatmalar" öneri motoru (v1.1).
- Bordro/maaş yönetimi; izin belgesi/rapor dosyası yükleme (kaynakta da yoktu);
  `/branches` şube karşılaştırma (v1.1).
- Hesapsız personele portal erişimi.

## Kabul ölçütleri (9)

1. pgTAP: 5 yeni tablonun TAMAMINDA org-izolasyon NEGATİF testleri +
   `communication_logs` append-only (direkt UPDATE/DELETE 42501) + teacher yalnız
   KENDİ izin talebini açar (başkasınınki `yetkisiz`) + expenses/service_routes
   yazma yolları RPC-only.
2. E2E gider→analitik: owner gider ekler → istatistik + kategori grafiği güncellenir
   (recharts render dahil).
3. E2E izin uçtan uca: teacher kendi talebini açar → owner onaylar → `/staff`
   "Bugün İzinli" rozeti (tarih kapsıyorsa) → teacher listesinde approved rozeti.
4. E2E servis: rota + şoför + öğrenci ataması → veli kartında rota/plaka/şoför;
   org-B hiçbir yüzeyden göremez (UI + REST kanıtı).
5. Manuel hatırlatma: AI taslak → kopyala → `communication_logs` satırı; SMS butonu
   disabled-Yakında.
6. Resmî yazı: 3 belge türü gerçek veriyle (child_documents çizelgesi + health
   profili + gerçek payment) A4 önizleme + yazdırma çağrısı + log satırı.
7. **Bundle kanıtı**: recharts YALNIZ lazy analytics chunk'ında (initial-load
   listesinde yok — grep + chunk listesi); `check:bundle` ≤260 KB.
8. Tüm kapılar: vitest + pgTAP + Playwright (mevcut 6 spec + yeni D4 spec) +
   tsc/eslint/design-guard + iki tema × 4 durum.
9. Doküman senkronu: teknik-mimari (§2 recharts kararı gerekçeli · §7.2c 10 anahtar ·
   §7.3 beş tablo + `children.service_route_id` · §11.1 beş rota satırı + nav
   taşıması · §14.3 D4 TAMAMLANDI · §19 kararlar: localStorage-gider düzeltmesi ·
   veli-rota-RLS daraltması · hatırlatma-karma · izin-beyan · nav taşıması ·
   staff_members/organization_members ayrımı) + aydınlatma (personel izin +
   iletişim-logu kategorileri; avukat 🔒 korunur) + showcase.
