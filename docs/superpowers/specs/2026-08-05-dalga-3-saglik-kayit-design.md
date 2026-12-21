# Dalga 3 — Sağlık & Kayıt (Aşama 16, İlkadım klonu) — Tasarım

Tarih: 2026-08-05 · Dal: feat/asama-16 · Üst spec: `2026-08-04-ilkadim-tasarim-donusu-design.md`
(KLON REVİZYONU bölümü bağlayıcı; **görsel kaynak = canlı yayının commit'i `4ff0a4c`**,
`a4ec366~1` yalnız çelişmediğinde). Kapsam: sağlık profili + Sağlık & Özel Durum ekranı ·
Evrak Takibi ekranı · ilaç takibi (öğretmen + veli) · gelişim raporları (AI'lı) ·
mazeret bildirimleri (YENİ) · acil-kişi/teslim-yetkisi talepleri (YENİ).

## Kullanıcı kararları (2026-08-05 — bağlayıcı)

1. **Tam kapsam** — dört modül de D3'te: sağlık + ilaç + gelişim İlkadım klonu;
   mazeret bildirimi ve yapılandırılmış acil-kişi/teslim-yetkisi İlkadım kaynağında
   HİÇ YOK — YENİ tasarım olarak eklenir (D1'in `kvkk_requests` emsali: "İlkadım'da
   yoktu, eklendi" diye §19'a belgelenir). Ana spec'in D3 satırına sadakat.
2. **İki yönetici ekranı D3'te** — `/health` (Sağlık & Özel Durum) ve `/documents`
   (Evrak Takibi) YakindaPage stub'ları gerçek ekrana döner. Evrak "Kayıt" temasının
   kendisidir; D4 operasyon temalı (gider/servis/personel), evrak oraya uymaz.
3. **Gelişim raporu AI'LI, mevcut altyapıyla** — Aşama 14 AI asistan EF emsali
   genişletilir (`gemini-3.6-flash`, günlük sayaç + abonelik kapısı AYNI havuz).
   İlkadım KVKK deseni birebir: prompt'a YALNIZ çocuğun adı + agrega istatistik gider;
   ham sağlık verisi, not tam metinleri, mesajlar GİTMEZ. AI ucu yoksa/kota dolmuşsa
   dürüst hata durumu (İlkadım'ın "Simülasyon" rozeti ÜRETİME GİRMEZ); elle yazma her
   zaman açık — sekme AI'sız da tam çalışır.
4. **KVKK m.6: DB kapısı + maskeleme** — `health_data` rızası (consents altyapısı
   hazır) ekranlara bağlanır: sağlık YAZMA RPC'leri (`save_health_profile`,
   `log_medication`) rıza yoksa fail-closed reddeder; veli-yüzü özel-durum maskeli;
   çocuk kayıt formuna health_data rıza toplama entegre edilir (foto rızasının yanına,
   `legal/acik-riza.md` iki-kalem yapısı birebir). Personel tarafı rol-bazlı görür.
5. **Mazeret: onay akışı + otomatik işleme** — veli tarih aralığı + tür + açıklama
   (+ opsiyonel belge) girer; öğretmen/yönetici Onayla/Reddet; ONAYDA aralıktaki
   günlerin yoklaması otomatik `excused` yazılır. `kvkk_requests` durum-makinesi
   emsali: `pending→approved|rejected` + redde zorunlu sonuç notu.
6. **Acil-kişi: veli talep → yönetici onay** — veli portalından veli-dışı kişi önerir
   (ad/yakınlık/telefon/teslim-yetkisi), owner/admin onaylar → aktif kayıt; personel
   doğrudan da ekleyebilir (doğrudan onaylı). Veli yalnız YENİ kişi önerir; mevcut
   kayıtta düzenleme/silme personelde.
7. **Veri mimarisi: ayrı sağlık tablosu** — `child_health_profiles` (1:1); m.6 hassas
   veri tek tabloda izole, RLS yalnız personel-SELECT (veli HİÇ görmez — İlkadım
   birebir; veli-yüzünde yalnız maskeli özel-durum DEFINER RPC ile). children'daki
   dört eski alan (`blood_type`, `allergies`, `medical_notes`, `special_notes`)
   sağlık tablosuna GÖÇER, eski kolonlar kaldırılır (tek doğru kaynak);
   `upsert_child_with_guardians` + formlar yeni tabloya bağlanır.

## Keşif özeti (2026-08-05 — iki ajan raporu, olgusal)

- **İlkadım (4ff0a4c):** `HealthPanel` (Sağlık & Özel Durum) — 4 istatistik kartı +
  sınıf yoğunluk özetleri + filtreli tablo + modal editör (alerji 8-sabit çoklu-seçim,
  kronik hastalık 6-sabit, diyet/ilaç/özel-durum/acil-protokol serbest metin); veri
  `Student` alanlarında (ayrı koleksiyon yok); onay akışı yok — yönetici her zaman,
  öğretmen kendi sınıfı doğrudan düzenler; `hasUnmaskPermission` KVKK maskelemesi.
  `CompliancePanel` (Evrak Takibi) — öğrenci × 8 sabit belge matrisi tek-tık toggle +
  satır-genişlet dosya yükleme (checkbox ile dosya bilinçli BAĞIMSIZ sinyal) + uyum
  oranı kartları + Tebliğ/Bildirim modalı (SMS simülasyon + MEB-usulü tebligat yazısı).
  `MedicationTracker` (öğretmen sekmesi 5) — DEĞİŞMEZ "verildi" olay logu
  (`medication_logs`: medication/note/givenBy/givenAt); plan `Student.healthMedications`
  serbest metninde; update/silme UI'sı YOK. `DevelopmentReportComposer` (sekme 6) —
  öğrenci+dönem → `computeDevelopmentStats` agregası → Gemini taslak (yalnız ad+agrega
  gider) → düzenlenebilir metin → Taslak|Yayınlandı; veli yalnız yayınlanmışı görür.
  Veli kartları: İlaç Kayıtları (salt-okunur ≤20, "Bugün" emerald rozeti) + Gelişim
  Raporları (Görüntüle/Yazdır). **Mazeret bildirimi ve yapılandırılmış acil-kişi
  kaynakta YOK** — yalnız yoklamada Burada/Yok/İzinli toggle'ı ve boolean belge
  işaretleri (`acilDurumFormu`, `alimKisiBelgesi`) + `healthEmergencyNotes` serbest
  metni var. (Personel izin türü "Mazeret" AYRI kavramdır — karıştırılmaz.)
- **Bizim durum:** `/health` + `/documents` YakindaPage stub; öğretmen portalında
  `ilac`/`gelisim` sekmeleri Yakında; veli portalında İlaç/Gelişim mini-kartları
  Yakında. children'da 4 seyrek sağlık alanı var (veli SELECT RLS'i açık — ayrı-tablo
  kararının gerekçesi). `consents` tablosunda `health_data` tipi + `set_consent` RPC +
  `/settings/privacy` yönetimi HAZIR ama çocuk formunda toplanmıyor. Acil kişi yalnız
  `child_guardians.is_emergency_contact/can_pickup` bayrağı (veli-dışı kişi kaydı yok).
  Mazeret yalnız `attendance.status='excused'` + serbest not (veli akışı yok).
  `daily_reports` GÜNLÜK operasyonel rapordur — D3'ün dönemsel gelişim raporuyla
  karıştırılmaz. Emsaller hazır: `send_message` ÜÇ KAPI kalıbı, `manage-media` HMAC
  imzalı-yükleme EF'i, `documents` private bucket, kvkk_requests durum-makinesi,
  Aşama 14 AI EF + sayaç. Eski `2026-07-24-devamsizlik` ve `2026-07-25-acil-durum-kisileri`
  spec'leri §20 dondurma politikasıyla GEÇERSİZ — yalnız kavramsal emsal.

## D3 kapsamı — yedi yapı taşı

### 1. Sağlık profili şeması + göç

- **`child_health_profiles`**: `organization_id` (ilk kolon, not null) · `child_id`
  (FK children, unique — 1:1) · `blood_type` · `allergies text[]` (8-sabit `@shared`
  HEALTH_ALLERGIES slug'ları) · `allergy_notes` (serbest — göç hedefi) ·
  `illnesses text[]` (6-sabit HEALTH_ILLNESSES) · `diet_notes` · `medication_notes`
  (düzenli ilaç planı — İlkadım `healthMedications`) · `emergency_notes` (acil
  protokol) · `special_condition` · `updated_by` · `updated_at`.
- RLS: SELECT yalnız personel (owner/admin tümü; teacher kendi sınıfı —
  `current_teacher_child_ids()`); **veliye SELECT HİÇ açılmaz.** Yazma yalnız
  `save_health_profile` RPC: ÜÇ KAPI + **health_data rıza kapısı fail-closed**
  (revoked_at'ten türetilir — D1 Görev 9 kuralı). Audit: `health_profile.updated`.
- Veli künye özeti: `get_child_health_summary(p_org, p_child)` DEFINER RPC — veliye
  yalnız `special_condition` döner; rıza yoksa maskeli/boş ("rıza yok" durumu).
  Künye kartındaki mevcut sağlık rozetleri bu RPC'ye bağlanır.
- **Göç migration'ı**: children'daki 4 alanın verisi kayıpsız taşınır
  (`allergies`→`allergy_notes`, `medical_notes`→`emergency_notes`,
  `special_notes`→`special_condition`, `blood_type`→`blood_type`; sayım kanıtı
  görev raporuna), sonra eski kolonlar DROP edilir; `upsert_child_with_guardians`,
  child-form, çocuk detayı yeni tabloya bağlanır.

### 2. İlaç takibi

- **`medication_logs`**: `organization_id` · `child_id` · `medication` (≤200) ·
  `note` (≤500, ops.) · `given_by` (profiles) · `given_at timestamptz` · `created_at`.
  DEĞİŞMEZ: UPDATE/DELETE policy'si ve RPC'si HİÇ açılmaz (İlkadım UI'sıyla birebir;
  silme ihtiyacı doğarsa v1.1 kararı).
- `log_medication(p_org, p_child, p_medication, p_note)` RPC: rol yalnız `teacher`
  (kendi sınıfı; owner/admin YAZAMAZ — `send_message` emsali) + abonelik + girdi +
  **rıza kapısı**. Audit: `medication.given`.
- SELECT RLS: personel (teacher kendi sınıfı) + veli kendi çocuğu (salt-okunur kart).

### 3. Gelişim raporları (AI'lı)

- **`development_reports`**: `organization_id` · `child_id` · `period_start date` ·
  `period_end date` · `body text` (≤10000) · `status CHECK ('draft','published')` ·
  `created_by` · `published_at` · `updated_at`.
- RPC'ler: `save_development_report` (taslak oluştur/güncelle; teacher kendi sınıfı) ·
  `publish_development_report` (yayınla; yayın SONRASI gövde düzenlenemez — İlkadım'da
  yayın son adımdı). Veli SELECT RLS: yalnız `published` + kendi çocuğu. Audit:
  `development_report.published`.
- `get_development_stats(p_org, p_child, p_start, p_end)` RPC (İlkadım
  `computeDevelopmentStats` karşılığı, teacher-scope): yoklama sayaçları
  (present/absent/excused + oran) · karne sayımları (mood/uyku/öğün) · etkinlik
  özetleri (≤5) · öğretmen notu (≤3).
- AI: mevcut AI asistan EF'ine `development-report` aksiyonu — ÜÇ KAPI EF'te, günlük
  sayaç + abonelik AYNI havuz; prompt = ad + agrega İSTATİSTİK (karar 3).

### 4. Mazeret bildirimleri (YENİ — İlkadım'da yok)

- **`absence_notices`**: `organization_id` · `child_id` · `date_from date` ·
  `date_to date` (≥date_from) · `reason_type CHECK ('hastalik','aile','seyahat','diger')` ·
  `description` (≤1000) · `document_path` (ops. — `documents` bucket) ·
  `status CHECK ('pending','approved','rejected')` · `requested_by` · `resolved_by` ·
  `resolved_at` · `resolution_note` (redde ZORUNLU).
- `create_absence_notice` RPC: rol `parent` (kendi çocuğu) + abonelik + girdi
  (aralık ≤30 gün, geçmişe ≤30 gün). Audit: `absence_notice.created`.
- `resolve_absence_notice` RPC: teacher-of-class + owner/admin; FOR UPDATE; **onayda
  aralıktaki günler için attendance `excused` upsert edilir** (DEFINER içinde
  doğrudan; mevcut kayıt `present` ise ÜZERİNE YAZILMAZ — yalnız kayıtsız/`absent`
  günler işlenir, çelişki `resolution_note`'a). Audit: `absence_notice.resolved`.
- SELECT RLS: personel (teacher kendi sınıfı) + veli kendi talepleri.
- Belge yüklemesi varsa `manage-child-documents` EF kapısından (yapı taşı 6 ile ortak).

### 5. Acil kişiler / teslim yetkisi (YENİ — İlkadım'da yok)

- **`child_contacts`**: `organization_id` · `child_id` · `name` · `relationship` ·
  `phone` · `can_pickup boolean` · `status CHECK ('pending','approved','rejected')` ·
  `requested_by` (NULL = personel ekledi → doğrudan `approved`) · `resolved_by` ·
  `resolved_at` · `resolution_note` (redde zorunlu).
- RPC'ler: `add_child_contact` (owner/admin — doğrudan onaylı) ·
  `request_child_contact` (parent, kendi çocuğu → pending; audit `contact.requested`) ·
  `resolve_child_contact` (owner/admin; audit `contact.resolved`) ·
  `update_child_contact`/silme yalnız owner/admin (veli değişiklik talebi kapsam dışı).
- SELECT RLS: personel (teacher kendi sınıfı — teslim listesi görme ihtiyacı) + veli
  kendi çocuğunun `approved` kayıtları VE kendi `pending/rejected` talepleri.
- `child_guardians.is_emergency_contact/can_pickup` bayrakları KORUNUR (veliler için);
  `child_contacts` yalnız veli-DIŞI kişiler içindir — iki liste ekranda birlikte sunulur.

### 6. Evrak takibi

- **`child_documents`**: `organization_id` · `child_id` · `doc_type CHECK`
  (8-sabit `@shared` DOCUMENT_TYPES: anne-foto · baba-foto · ucuncu-kisi-teslim ·
  asi-karti · veli-sozlesmesi · acil-durum-formu · ogrenci-bilgi-formu · kvkk-onayi) ·
  `is_submitted boolean` · `file_path` (ops.) · `updated_by` · `updated_at` ·
  `unique(organization_id, child_id, doc_type)`. Checkbox ile dosya BAĞIMSIZ
  sinyaller (İlkadım kuralı — dosya yüklemek is_submitted'ı otomatik işaretlemez).
- `set_child_document` RPC (toggle): teacher-of-class + owner/admin. Audit:
  `child_document.updated`.
- Dosyalar: mevcut `documents` PRIVATE bucket'ında
  `{organization_id}/children/{child_id}/{doc_type}/{uuid}.{ext}` yolu; erişim yalnız
  **`manage-child-documents` EF** (manage-media HMAC `upload_sig` kalıbının kopyası:
  request-upload/finalize/sign-view/delete; istemci storage policy SIFIR). EF İKİ
  tüketiciye hizmet eder — yetki yol-önekine göre ayrılır: (a) `children/…` evrak
  yolları: yükleme/silme/sign-view teacher-of-class + owner/admin; (b)
  `absence-notices/…` mazeret-belgesi yolları: yükleme PARENT (kendi çocuğu, kendi
  talebi), sign-view personel + talebin sahibi veli, silme yalnız owner/admin.

### 7. Ekranlar (görsel kaynak `4ff0a4c`; ham sınıf çevirileri D1/D2 sözlüğüyle)

- **`/health`** (HealthPanel klonu): 4 istatistik kartı (Toplam Bildirimli / Gıda
  Alerjisi / Kronik Rahatsızlık / Yemekhane & Revir Yazdır) → sınıf yoğunluk özet
  kartları → arama + 3 filtre (Şube / Grup / Alerji|Hastalık|Özel Durum|Yok) → tablo
  (Ad·Sınıf·Alerjiler·Hastalıklar·Diyet·İlaç/Acil·Sağlık Kartı yazdır) → modal editör.
  Renk çevirisi: rose→`semantic-danger`, amber→`semantic-warning`, sky→`accent-sky`;
  `health-highlight-*` vurguları token-tabanlı. Rıza yoksa satırda "Rıza yok" uyarı
  rozeti + modal kaydet devre-dışı. Yazdırmalar `window.print` (kura tutanak emsali).
- **`/documents`** (CompliancePanel klonu): 4 özet kartı (Genel Uyum % + ilerleme /
  Tam Uyumlu / Eksik Evraklı / İdari Araçlar) → filtreler → öğrenci × 8 belge matrisi
  (tek-tık toggle; satır-genişlet dosya yükleme) → Tebliğ/Bildirim modalı: tebligat
  YAZISI üretimi (kopyala/yazdır) GERÇEK, **SMS bölümü "Yakında"** (D2 sahte-gönderim
  yasağının uzantısı).
- **Öğretmen portalı**: "İlaç Takibi" sekmesi = MedicationTracker klonu (öğrenci arama
  + accordion form → Bugünkü Kayıtlar → Geçmiş 30; "İlaç planı var" rozeti
  `accent-orange` — medication_notes doluysa); "Gelişim Raporu (AI)" sekmesi =
  Composer klonu (öğrenci + dönem → istatistik önizleme → AI taslak → düzenlenebilir
  metin → Taslak Kaydet / Yayınla onay diyaloğu; amber Taslak / yeşil Yayınlandı
  rozetleri). Yakında sekmesi 3→1 (Giriş Kontrol QR kalır).
- **Veli portalı**: İlaç Kayıtları + Gelişim Raporları mini-kartları GERÇEK karta
  döner (İlkadım kart sırasına oturur). İki YENİ kart (belgeli ekleme): **"Mazeret
  Bildir"** (form + taleplerim listesi durum rozetli) ve **"Acil Kişiler"** (onaylı
  liste + yeni kişi öner formu + taleplerim) — Duyurular'dan önce. Yakında mini-kart
  5→3 (Servis · QR Kart · Bildirimler).
- **Personel işleme yüzleri**: `/attendance` ekranına "Bekleyen Mazeretler" paneli
  (onay → otomatik excused); çocuk detayına "Kişiler" bölümü (guardian bayrakları +
  child_contacts onaylı liste + bekleyen talep Onayla/Reddet). Çocuk formuna
  health_data rıza checkbox'ı (foto rızasının yanına).
- Her ekran: 4 durum × 2 tema · `components/ui` · kategori etiketleri accent-pill ·
  yeni rotalar lazy · bundle ≤ 260 KB.

## Katalog genişlemeleri (kod ÖNCESİ — §7.2c kuralı)

- **audit_log 8 anahtar**: `health_profile.updated` · `medication.given` ·
  `development_report.published` · `absence_notice.created` · `absence_notice.resolved` ·
  `contact.requested` · `contact.resolved` · `child_document.updated`.
- **permissions**: `health.manage` (owner/admin/teacher) · `documents.manage`
  (owner/admin/teacher) · `absence.resolve` (owner/admin/teacher) · `contacts.approve`
  (owner/admin). Nav `/health` + `/documents` personele görünür; RLS/RPC teacher'ı
  kendi sınıfına daraltır (İlkadım davranışı).
- **`@shared` sabitleri**: HEALTH_ALLERGIES (8) · HEALTH_ILLNESSES (6) ·
  DOCUMENT_TYPES (8) · ABSENCE_REASON_TYPES (4) + zod şemaları. Alerji/hastalık/belge
  sabit değerleri KAYNAKTAN alınır (`git show 4ff0a4c:src/lib/i18n/translations/health.ts`
  ve `compliance.ts` + `types.ts DocumentChecklist`) — kaynak sayımı spec'i yener
  (D2 MEB 13→14 dersi).

## Kapsam dışı (D3'e girmez)

- SMS/e-posta fiilî gönderimi (tebligat yalnız yazdır/kopyala; kanal altyapısı gelince).
- Giriş Kontrol QR sekmesi (v1.1 kiosk) · Servis/Bildirimler/QR mini-kartları (D4/v1.1).
- İlaç kaydı silme/düzeltme UI'sı (İlkadım'da da yoktu; değişmezlik korunur).
- Veli-yüzü TAM sağlık profili görünümü (İlkadım birebir: yalnız maskeli özel-durum).
- Mevcut acil-kişi kaydında veli DEĞİŞİKLİK talebi (yalnız yeni kişi önerir).
- Aşı takvimi / boy-kilo persentili gibi İlkadım'da olmayan sağlık genişletmeleri.
- Dashboard'a D3 rozetleri/sayaçları.

## Kabul ölçütleri (9)

1. pgTAP: 6 yeni tablonun TAMAMINDA org-izolasyon NEGATİF testleri + rıza-kapısı
   fail-closed kanıtı (rıza yokken `save_health_profile`/`log_medication` reddi).
2. E2E mazeret uçtan uca: veli bildirir → öğretmen `/attendance` panelinde onaylar →
   aralık günleri `excused` → veli durum rozetini görür.
3. E2E ilaç: öğretmen kaydeder → veli kartında görünür; org-B hiçbir yüzeyden
   göremez (UI + REST kanıtı).
4. E2E gelişim: taslak yayınlanmadan veli GÖRMEZ; yayınla → veli görüntüler.
5. Evrak matrisi toggle + dosya yükleme → imzalı görüntüleme çalışır; istemci storage
   policy sayısı SIFIR kalır.
6. Acil-kişi: veli talebi → onay → onaylı listede; red, notuyla velide görünür.
7. children sağlık kolonları göçü veri KAYIPSIZ (göç öncesi/sonrası sayım kanıtı) +
   eski form alanları yeni tabloya bağlı.
8. Tüm kapılar: vitest + pgTAP + Playwright + bundle ≤260 KB + tsc/eslint/design-guard
   + iki tema × 4 durum.
9. Doküman senkronu: teknik-mimari (§7.3 altı tablo · §11.1 `/health`+`/documents` ·
   §14.3 D3 · §19 karar satırları — mazeret/acil-kişi "İlkadım'da yoktu" hükümleri
   dahil) + aydınlatma/açık-rıza uyumu + showcase.
