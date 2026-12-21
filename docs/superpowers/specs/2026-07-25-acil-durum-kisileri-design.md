# Acil Durum & Yetkili Teslim Kişileri (Dalga Ü) — Tasarım Dokümanı

**Tarih:** 2026-07-25 · **Durum:** Onaylı tasarım (uygulama planı bekliyor)
**Girdi:** docs/UCLU_DENETIM_2026-07-25.md §1 boşluk #1 (Etki: Yüksek — güvenlik; Student modelinde alan yok)

---

## 1. Amaç ve Onaylı Kapsam Kararları

Öğrenci başına **acil durumda ulaşılacak kişiler** ve **çocuğu okuldan teslim almaya yetkili kişiler** kaydı; teslim anında personele yetkili listesi gösterimi; veli tarafından onay akışlı kişi önerisi.

**Onaylı kararlar:**
- Derinlik: kayıt + gösterim + **veli önerisi (Yönetici onaylı)**. Teslim OLAY kaydı (checkout günlüğü) bu faz DIŞI.
- Veri minimizasyonu: kişi başına yalnız **ad + telefon + yakınlık** (+bayraklar+not). TC/foto tutulmaz.
- Giriş noktası: **kayıt sonrası** (public ön kayıt formuna DOKUNULMAZ); eksikler rozetle görünür.
- Mimari: **A — gömülü liste + öneri koleksiyonu** (tek veri yolu; kanıtlanmış kvkk_requests/absence_notices onay deseni).
- Veli yalnız **EKLEME** önerir; güncelleme/kaldırma personelde (StudentForm) — kapsam dışı maddesi §7'de.

## 2. Veri Modeli (`src/types.ts`)

```ts
export type ContactRelation = 'Anne' | 'Baba' | 'Büyükanne/Büyükbaba' | 'Akraba' | 'Bakıcı' | 'Diğer';

export interface EmergencyContact {
  id: string;
  name: string;              // ≤128
  phone: string;             // TR formatı, istemci doğrular
  relation: ContactRelation;
  isEmergency: boolean;      // acil durumda aranır
  canPickup: boolean;        // çocuğu teslim alabilir
  note?: string;             // ≤200
  addedBy: string;           // personel/veli görünen adı
  addedAt: string;           // ISO
}

// Student'a eklenir (opsiyonel → migrasyon YOK):
contacts?: EmergencyContact[];

export type ContactRequestStatus = 'Beklemede' | 'Onaylandı' | 'Reddedildi';

export interface ContactRequest {
  id: string; tenantId: string; studentId: string;
  name: string; phone: string; relation: ContactRelation;
  isEmergency: boolean; canPickup: boolean; note?: string;   // note ≤200
  status: ContactRequestStatus;
  requestedBy: string; requestedAt: string;
  decidedBy?: string; decidedAt?: string;
}
```

## 3. Firestore Kuralları

- `isValidStudent` `hasOnly` listesine `'contacts'` eklenir + temel doğrulama `(!('contacts' in data) || data.contacts is list)`. Derin eleman doğrulaması rules'ta YAPILMAZ (liste iterasyonu yok) — istemci doğrulaması + onay akışı sınırdır; mevcut `attendance` yaklaşımıyla tutarlı.
- Yeni `match /contact_requests/{requestId}` + `isValidContactRequest(data)` — **kvkk_requests deseninin kopyası** (tip/uzunluk kontrolleri: name ≤128, phone ≤32, note ≤200, relation in [...], status in [...], id ≤128; `hasOnly` ghost-field koruması; Görev 5/B1'de öğrenilen sertleştirmeler baştan uygulanır: id zorunlu-tipli, update'te id pin, decidedBy/decidedAt opsiyonel-tipli):
  - **create:** Yönetici VEYA (Veli + `isParentOfStudent` + `status=='Beklemede'`).
  - **read:** Yönetici (tenant) VEYA Veli (kendi çocuğunun talepleri). Öğretmen'e read yok (ihtiyaç yok — YAGNI).
  - **update (karar):** **YALNIZ Yönetici** — teslim yetkisi güvenlik-kritik; absence_notices'tan bilinçli olarak daha sıkı. Çekirdek alanlar sabit; statü geçişi yalnız `'Beklemede' → 'Onaylandı'|'Reddedildi'`.
  - **delete:** yalnız Yönetici.

## 4. Onay Uygulaması (güvenli çift-yazım sırası)

`applyContactApproval(student, request): Student` saf yardımcısı talebi `EmergencyContact`'a çevirip `contacts` dizisine ekler (id: `ctc_` öneki; addedBy = requestedBy). Akış: Yönetici "Onayla" → (1) `saveStudents` ile öğrenci güncellenir; (2) BAŞARILIYSA talep `'Onaylandı'`ya çekilir (`decideContactRequest`). students yazımı başarısızsa talep `'Beklemede'` kalır + hata toast'ı (dailyReports KARAR-B sıralama ilkesi). Red yalnız statü değiştirir.

## 5. UI Yüzeyleri

1. **StudentForm — "Acil Durum & Teslim Yetkisi" bölümü:** kişi listesi editörü (ekle/düzenle/sil; `isEmergency`/`canPickup` anahtarları; telefon format doğrulaması). `contactCompleteness` eksikse bölüm içi uyarı bandı — kaydetmeyi ENGELLEMEZ.
2. **Veli — `src/components/contacts/ParentContactsCard.tsx`:** onaylı kişiler salt-okunur liste + "Kişi öner" formu (çevrimiçi-zorunlu; alan doğrulamaları) + taleplerim (statü `Badge`: Beklemede=warning, Onaylandı=success, Reddedildi=danger). ParentAbsenceNoticeCard deseni birebir (abonelik/cleanup/öğrenci-değişimi sıfırlama). Repository: `src/lib/repositories/contactRequests.ts` (absenceNotices şablonu: subscribeStudent/subscribeTenant/add/decide).
3. **Yönetici — CompliancePanel'e "Bekleyen Kişi Talepleri" kartı:** tenant taleplerinden `'Beklemede'` olanlar; talep detayı + Onayla/Reddet (§4 akışı).
4. **Teslim anı:** CheckinKiosk öğrenci kartında ve AttendanceSection öğrenci detayında "Teslim almaya yetkili" listesi (ad + yakınlık + telefon). `canPickup` kişi YOKSA kırmızı "kayıtlı yetkili alıcı yok" uyarısı.

**Rozetler:** `contactCompleteness(student): { hasEmergency: boolean; hasPickup: boolean }` saf yardımcısı (`src/utils/contacts.ts`); StudentList satırında ve CompliancePanel'de "Kişi kaydı eksik" rozeti. Mevcut `acilDurumFormu` evrak checkbox'ına DOKUNULMAZ (fiziksel form takibi ayrı gerçeklik).

**Tasarım sistemi uyumu:** Tüm yeni UI V0 kurallarıyla doğar (text-caption/body, rol token'ları, `Badge`); yeni dosyalar `MIGRATED_FILES`'a eklenir (design-guard korumalı). StudentForm/CompliancePanel/CheckinKiosk henüz göçmemiş dosyalar — onlara eklenen YENİ bloklar kurallara uygun yazılır ama dosyalar listeye alınmaz (V2/V3 işi).

## 6. KVKK (üçüncü kişi PII — en sıkı disiplin)

- `contacts` **localStorage'a yazılmaz**: `sanitizeStudentForStorage`'da düşürülür (healthAllergies deseni).
- `anonymizeStudent`: `contacts` tamamen düşer; sözleşme yorumuna madde eklenir.
- `collectStudentDataBundle`: velinin kendi çocuğunun kişileri **alan-seçimli** girer — `addedBy`/`addedAt` personel-izi alanları DIŞLANIR (Görev 13 reviewedBy dersi); `contact_requests` velinin kendi talepleri olarak alan-seçimli girer (decidedBy DIŞLANIR).
- AI uçlarına (gelişim/gemini agregaları) kişi verisi ASLA girmez.
- Veli öneri formunda kısa aydınlatma metni: üçüncü kişinin bilgilerini paylaşma sorumluluğu (i18n `contacts.kvkkNotice`).

## 7. Kapsam Dışı (bilinçli)

- Teslim OLAY kaydı (checkout günlüğü) — sonraki faz adayı.
- Veli tarafından güncelleme/kaldırma talebi — personel StudentForm'dan yapar.
- TC (kısmi dahil) / fotoğraf saklama.
- Public ön kayıt formuna alan ekleme.
- SMS/e-posta bilgilendirmesi (talep onaylandığında bildirim) — env-gated altyapı hazır ama bu faz tetiklemez.

## 8. Hata Yönetimi

- Veli formu çevrimdışıysa açık hata, kuyruklanmaz (`navigator.onLine` — absence deseni; i18n `contacts.offlineError`).
- Telefon: istemci TR format doğrulaması — kod tabanında paylaşılan bir telefon doğrulayıcısı VARSA o kullanılır; yoksa `src/utils/contacts.ts` içinde tanımlanır (StudentForm'daki mevcut telefon alanı davranışıyla çelişmeyecek, esnek-maskeli tek kaynak). Rules yalnız uzunluk sınırlar.
- Onayda students yazımı başarısız → talep `'Beklemede'` kalır + `contacts.approveFailed` toast ({message} interpolasyonlu).
- Kiosk/öğretmen görünümünde `contacts` alanı yoksa güvenli boş-durum (uyarı bandı).
- Aynı kişinin mükerrer önerisi: istemci tarafında ad+telefon eşleşmesi uyarısı (engellemez — personel karar verir).

## 9. Test Stratejisi

- **Birim:** `contactCompleteness` (boş/yalnız-acil/yalnız-alıcı/tam), `applyContactApproval` (ekleme + KRT-7 referans koruması), talep girdi doğrulayıcısı, telefon doğrulayıcısı.
- **Rules emülatörü:** contact_requests tam matris — veli kendi çocuğu `'Beklemede'` create ✓ / başka çocuk ✗ / yanlış statü ✗ / ghost ✗ / veli update-delete ✗ / **Öğretmen decide ✗ (sıkılaştırmanın kanıtı)** / Yönetici decide ✓ (iki geçiş) / geri-çevirme ✗ / update id-pin ✗; `contacts` içeren students yazımı ✓ + hasOnly ✗.
- **UI/i18n:** `contacts.*` üç dil ({message} paritesi); ParentContactsCard mevcut a11y kapsamına eklenir; design-guard yeni dosyalarla PASS.
- **Kapı:** tsc · unit · rules · ui · build (+e2e mevcut süit yeşil kalır; yeni e2e kapsam dışı).
