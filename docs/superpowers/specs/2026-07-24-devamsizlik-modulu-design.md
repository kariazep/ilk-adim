# Devamsızlık Modülü — Tasarım Dokümanı

**Tarih:** 2026-07-24 · **Durum:** Onaylı tasarım (uygulama planı bekliyor)
**Kapsam kaynağı:** ROADMAP Faz 2 "Devamsızlık günlük akışı + raporları" · Beyin fırtınası oturumu (Yaklaşım A onaylı)

---

## 1. Amaç ve Kapsam

Mevcut yoklama iskeletini (öğretmen yoklama UI'ı, QR kiosk, yönetici analitiği) first-class bir
devamsızlık modülüne tamamlamak. Bu faz **sıfırdan modül değil**, mevcut çalışan kodun üzerine
dört ekleme + bilinen tutarsızlıkların düzeltilmesidir.

**Onaylı kapsam kararları:**
- Ana akış: **öğretmen günlük yoklaması** (QR kiosk ikincil, mevcut haliyle kalır).
- Veli tarafı: **devam geçmişi görünümü + mazeret bildirimi** (uygulama içi; SMS/e-posta tetiklenmez).
- Raporlar: sınıf/gün özeti · öğrenci bazında geçmiş · kronik devamsızlık uyarısı · yazdırılabilir aylık çizelge (dördü de).
- Durum modeli: **basit + mazeret** — `Geç` durumu eklenir, mazeret notu meta alanına yazılır.

**Kapsam dışı (bilinçli):** Gerçek SMS/e-posta devamsızlık bildirimi (env-gated altyapı hazır ama bu
faz tetiklemez) · kiosk'a "Geç" yazma yeteneği · saat bazlı giriş-çıkış · yeni kapsamlı e2e senaryoları
(roadmap'te ayrı kalem).

---

## 2. Mimari Karar (Yaklaşım A — onaylı)

Gömülü model korunur ve genişletilir; veli mazereti için tek yeni küçük koleksiyon açılır.
Ayrı bir `attendance` koleksiyonu/ayna yazımı YOK (roadmap'in "tek veri yolu" ilkesi).
BFF'e dokunulmaz; tüm yetki Firestore rules'ta.

Reddedilen alternatifler: (B) ayrı koleksiyon + ayna — çift yazım karmaşası ve migrasyon;
(C) sınıf-gün defter dokümanları — mevcut modelden tam kopuş, öğrenci geçmişi için çapraz sorgu gerektirir.

---

## 3. Veri Modeli

### 3.1 Durum kümesi (`src/types.ts:82`)

`attendance?: { [date: string]: 'Burada' | 'Yok' | 'İzinli' | 'Geç' }` — yalnız `'Geç'` eklenir.

| Durum | Anlamı | Raporlarda |
|---|---|---|
| `'Burada'` | Geldi | Devam |
| `'Geç'` *(yeni)* | Geç geldi | **Devam sayılır** (oranlarda pay + payda) |
| `'İzinli'` | Mazeretli gelmedi | Mazeretli devamsızlık |
| `'Yok'` | Mazeretsiz gelmedi | Mazeretsiz devamsızlık; kronik uyarıyı besler |

**Karar:** Ayrıca `excused` boolean'ı YOK — mevcut `'İzinli'` durumu mazeretli devamsızlığı zaten
kodluyor. Mazeretli/mazeretsiz ayrımı = `'İzinli'` vs `'Yok'`.

### 3.2 Yeni Student alanı

```ts
attendanceMeta?: { [date: string]: { note?: string; noticeId?: string } }
```

- `note`: mazeret/geç kalma açıklaması (≤500 karakter, serbest metin → KVKK bölümüne bak).
- `noticeId`: uygulanmış veli mazeret bildiriminin `absence_notices` doküman kimliği.
- Opsiyonel alan → **mevcut veri için migrasyon gerekmez**.
- `firestore.rules` `isValidStudent` `hasOnly([...])` listesine (`firestore.rules:127-137`)
  `'attendanceMeta'` eklenir; eklenmezse yazım reddedilir (Invariant #6 shadow-field koruması).

### 3.3 Yeni koleksiyon: `absence_notices`

`kvkk_requests` deseninin (firestore.rules:741-786, FAZ28) kopyası.

**Alanlar:** `id`, `tenantId`, `studentId`, `startDate`, `endDate` (YYYY-MM-DD; start ≤ end),
`category` (`'Hastalık' | 'Seyahat' | 'Diğer'`), `note` (≤500), `status` (`'Beklemede' | 'Görüldü'`),
`createdBy` (veli e-postası), `createdAt`, `reviewedBy?`, `reviewedAt?`.

**Kurallar (yeni `match /absence_notices/{noticeId}` bloğu + `isValidAbsenceNotice`):**
- **create:** Veli, yalnız kendi çocuğu için (`isParentOfStudent`, firestore.rules:264-267),
  yalnız `status == 'Beklemede'`, tenant eşleşmeli, ghost-field korumalı. Yönetici de oluşturabilir.
- **read:** Veli kendi bildirimlerini (`isParentOfStudent(existing().studentId)`);
  Yönetici + Öğretmen tenant'ındakileri.
- **update:** Yalnız Yönetici + Öğretmen; yalnız `status/reviewedBy/reviewedAt` alanları;
  statü geçişi yalnız `'Beklemede' → 'Görüldü'`. Veli create sonrası değiştiremez.
- **delete:** Yalnız Yönetici.

**Sorgu desenleri (kural-uyumlu):** Veli `where(tenantId==T, studentId==X)` (seçili çocuk);
personel `where(tenantId==T)` + tarih filtresi.

### 3.4 Çevrimdışı kuyruk (`src/utils/indexedDB.ts:12-19`)

`OfflineUpdate.type` union'ına `'attendance_meta'` eklenir (mevcut `daily_report`/`student_document`
deseniyle tutarlı ayrı tip); `TeacherPortalPanel` flush'ına (satır 130-142) yeni dal.
`data` şekli: `{ note?: string; noticeId?: string }`. Mevcut `'attendance'` tipi değişmez
(düz status string'i kalır).

---

## 4. İş Kuralları ve Düzeltilecek Sessiz Hatalar

`'Geç'` mevcut sayaçların hiçbirine girmediği için 7 noktada sessiz hata oluşurdu; hepsi bu fazda
açıkça ele alınır:

1. `src/components/dashboard/AttendanceTab.tsx:55-58` — `applyStatus` zinciri `'Geç'`i sayaca
   eklemiyor → `recorded`/`rate` eksik hesaplanır. **Düzeltme:** `gec` sayacı; oran hesabında
   `'Geç'` devam sayılır.
2. `src/components/teacher/AttendanceSection.tsx:56-58` — aynı desenin yerel kopyası. Aynı düzeltme.
3. `src/components/TeacherPortalPanel.tsx:410-413` — `notTakenCount = total - (present+absent+excused)`;
   `'Geç'` "yoklama alınmamış"a sızar. **Düzeltme:** `'Geç'` sayımı formüle eklenir.
4. `src/components/DailyReportCard.tsx:141-146` — ternary'nin else dalı tanınmayan her değeri
   "İzinli" rozetiyle etiketler. **Düzeltme:** açık `'İzinli'` ve `'Geç'` dalları + bilinmeyen için nötr rozet.
5. `src/utils/development.ts:76-85` — `'Geç'` paydaya girip paya girmediği için devam oranı
   olduğundan düşük çıkar (AI'ya giden agrega hatalı). **Düzeltme:** `'Geç'` `presentDays`'e sayılır
   ve ayrı bir `lateDays` agregası eklenir (ham not asla gönderilmez).
6. `src/utils/checkinQueue.ts:85` + `src/utils/checkin.ts:54-56` — kiosk `'Geç'`i sessizce
   `'Burada'`ya ezer. **Kural:** kiosk `'Burada'` VEYA `'Geç'` olan günü ezmez;
   `isCheckedInToday` ikisini de "gelmiş" sayar.
7. `src/utils/reminders.ts:183-184` — `=== 'Yok'` sayımı. **Açık iş kuralı:** `'Geç'` devamsızlık
   DEĞİLDİR; mevcut davranış doğru, artık belgelenmiş kural.

**Eşik birleştirme:** İki bağımsız eşik yaşıyor — `AttendanceTab.absenceThreshold`
(component-local, varsayılan 10/dönem, kalıcı değil) ve `reminders.ts` `ABSENCE_THRESHOLD=3`/
`ABSENCE_WINDOW_DAYS=7`. Yeni paylaşılan modül **`src/utils/attendanceThresholds.ts`** ikisini de
tek kaynaktan verir: "kronik devamsızlık" rozeti = **son 7 günde ≥3 mazeretsiz `'Yok'`**
(reminders ile aynı kural); dönem eşiği ayrı, açık etiketle kalır ("Dönem eşiği aşıldı" vs
"Son 7 günde kronik"). `reminders.ts` sabitlerini bu modülden import eder.

---

## 5. Bileşenler ve Veri Akışı

### 5.1 Öğretmen (mevcut dosyalar genişler; yeni dosya yok)

- `AttendanceSection.tsx`: 4. buton **"Geç"**; `'Yok'`/`'İzinli'` seçiminde açılan not alanı
  → `attendanceMeta[date].note`.
- **Mazeret rozeti:** O gün aralığına düşen `'Beklemede'` bildirim varsa öğrenci satırında rozet;
  tek dokunuş **"Mazereti uygula"** → durum `'İzinli'`, `meta.noticeId` bağlanır, bildirim `'Görüldü'`.
  Ayrı onay/red akışı YOK — öğretmen rozeti yok sayıp başka bir durum da işaretleyebilir.
  **Mekanizma:** Öğretmen, bildirimin tarih aralığındaki bir gün için herhangi bir durumu elle
  işaretlediğinde bildirim otomatik `'Görüldü'`ye çekilir (uygulanmadan); "Mazereti uygula" ise
  hem durumu hem bildirimi tek adımda günceller.
- Veri akışı mevcut desen: state/mutasyon `TeacherPortalPanel.tsx`'de (`handleToggleAttendance`
  genişler + yeni `handleSetAttendanceNote`), kalıcılaştırma `saveStudents`, çevrimdışıysa kuyruk.

### 5.2 Veli (yeni: `src/components/attendance/`)

- **`ParentAbsenceNoticeCard.tsx`** — `ParentDataRightsCard` deseninin kopyası: tarih aralığı +
  kategori + not formu; altında kendi bildirimlerinin listesi (durum rozetiyle).
  `ParentPortalPanel.tsx`'deki kart grid'ine eklenir.
- **`ParentAttendanceHistoryCard.tsx`** — salt-okunur son 30 gün listesi + dönem toplamları
  (devam/geç/izinli/yok). Veli `students` dokümanını zaten okuyabildiğinden ekstra kural gerekmez.

### 5.3 Yönetici raporları

Saf hesaplar `AttendanceTab`'ın `useMemo`'sundan **`src/utils/attendance.ts`**'e çıkarılır
(`computeFinancialSummary` emsali — test edilebilirlik + monolit ayrıştırma). Dört ekleme:

1. **"Bugün" kartı:** Şube bazında bugünkü geldi/geç/izinli/yok + **yoklaması alınmamış şubeler**
   uyarısı (tüm `teachers` şubeleri taranır; bugüne ait tek kaydı olmayan şube işaretlenir).
2. **Öğrenci detayı:** Tablo satırına tıklayınca gün-gün döküm paneli (tarih, durum, mazeret notu;
   mazeretli/mazeretsiz ayrımı).
3. **Kronik rozet:** `attendanceThresholds`'tan 7-gün kuralı; dönem-eşiği rozeti ayrı etiketle kalır.
4. **`AttendanceMonthlyPrintModal.tsx`** *(yeni)* — `OfficialDocumentPrintModal` deseni:
   `printContent()` (`src/utils/printHelper.ts`) + `.printable-document-mockup` A4 mockup +
   `getLogoSrc`/`getConfiguredProvinceHeading` anteti. Şube + ay seçici; öğrenci × gün matrisi
   (B/G/İ/Y kısaltmaları + lejant); ay sonu özet kolonları (toplam devam/geç/izinli/yok).

### 5.4 Veri erişimi ve i18n

- Yeni **`src/lib/repositories/absenceNotices.ts`** — mevcut repository deseni (subscribe + CRUD).
  BFF'e dokunulmaz.
- i18n: yeni **`translations/absence.ts`** modülü + `dashattend.ts`/`teacher.ts` ekleri.
  **Üç dil birden zorunlu:** TR (modül dosyası) + `locale-en.ts` + `locale-ar.ts` —
  eksik kalan dil `tsc` veya `test:ui` bütünlük testini kırar.

---

## 6. KVKK

- `attendanceMeta.note` serbest metin → localStorage'a yazılırken temizlenir
  (`sanitizeStudentForStorage`'daki `healthAllergies` deseni, `src/lib/repositories/students.ts:96-104`).
- `anonymizeStudent` (`src/utils/kvkk.ts:167-199`): `attendanceMeta` anonimleştirmede **tamamen
  düşürülür** (dailyReports gibi); `attendance` agrega olarak korunmaya devam eder. Sözleşme yorumu güncellenir.
- `collectStudentDataBundle` (`src/utils/kvkk.ts:218-246`): veli veri taşınabilirliği paketine
  `attendanceMeta` ve velinin kendi `absence_notices` kayıtları eklenir.
- AI uçlarına (gelişim raporu vb.) yalnız agrega gider; `note` ham metni **asla** gönderilmez.

---

## 7. Hata Yönetimi

- **Çevrimdışı:** Öğretmen yoklaması mevcut kuyruk davranışını korur; meta da kuyruklanır.
  Çakışmada son-yazan-kazanır (mevcut davranış). Veli mazeret formu çevrimdışı kuyruklanmaz —
  bağlantı yoksa açık hata mesajı.
- **Form doğrulama (istemci tarafı):** start ≤ end; başlangıç en fazla 7 gün geçmişte; not ≤500;
  kategori zorunlu. Kural düzeyinde tarih penceresi zorlanmaz (alan tipleri ve `hasOnly` zorlanır).
  Firestore reddi → mevcut toast deseni.
- **Kural savunması:** ghost-field koruması; statü geçişi yalnız `'Beklemede'→'Görüldü'`;
  veli create sonrası değiştiremez. İstemci hatasında sunucu sınırı sağlam.
- **Yazdırma:** Seçili ay/şubede kayıt yoksa "bu dönemde kayıt yok" uyarısı, boş matris basılmaz.
- **"Mazereti uygula" çakışması:** Gün zaten işaretliyse rozet görünmeye devam eder; uygulamak
  değeri açıkça `'İzinli'` ile ezer (onay penceresi yok — bilinçli öğretmen eylemi).

---

## 8. Test Stratejisi

- **Birim (vitest/node):** Yeni `test/attendance.unit.test.ts` — `src/utils/attendance.ts` saf
  hesapları: "bugün" kartı + alınmamış şube tespiti, `'Geç'`li sayımlar, kronik eşik, yazdırma
  matrisi verisi. `checkin`/`checkinQueue` testlerine `'Geç'` ezmeme senaryoları.
  `attendanceThresholds` testi. **Kritik:** test fixture'ları union'ı yerel kopyalar
  (`test/checkin.unit.test.ts:37` vb.) — `'Geç'` elle eklenmezse testler eski 3 durumla sessizce geçer.
- **Rules emülatörü (`test/firestore.rules.test.ts`):** `absence_notices` tam matrisi —
  veli kendi çocuğu `'Beklemede'` create ✓ / başka çocuk ✗ / yanlış statü ✗ / ghost field ✗ /
  veli update-delete ✗ / öğretmen statü update ✓ / öğretmen çekirdek alan ✗ / yönetici delete ✓.
  `attendanceMeta` içeren `students` yazımı ✓.
- **UI/i18n (jsdom):** Yeni anahtarlar bütünlük testine otomatik girer (TR/EN/AR parite,
  `{param}` eşleşmesi, çakışan anahtar); yeni kartlar axe-core taramasına dahil
  (etiketli butonlar, `aria-label`'lı rozetler).
- **e2e:** Mevcut `checkin.spec`/`offlineQueue.spec` `'Geç'` kuralıyla uyumlu güncellenir;
  yeni kapsamlı e2e kapsam dışı.
- **Kapı:** `tsc · unit · rules · ui · build` yeşil olmadan merge yok (mevcut CI).

---

## 9. Değişecek/Eklenecek Dosyalar (özet)

| Tür | Dosya |
|---|---|
| Değişir | `src/types.ts` (union + `attendanceMeta`) |
| Değişir | `firestore.rules` (`isValidStudent` hasOnly + yeni `absence_notices` bloğu + `isValidAbsenceNotice`) |
| Değişir | `src/components/dashboard/AttendanceTab.tsx` (4 rapor eklemesi; hesaplar util'e çıkar) |
| Değişir | `src/components/teacher/AttendanceSection.tsx` (Geç butonu, not, rozet) |
| Değişir | `src/components/TeacherPortalPanel.tsx` (handler'lar, kuyruk flush, sayaçlar) |
| Değişir | `src/components/DailyReportCard.tsx` (rozet ternary düzeltmesi) |
| Değişir | `src/components/ParentPortalPanel.tsx` (2 yeni kart mount) |
| Değişir | `src/utils/checkin.ts`, `src/utils/checkinQueue.ts` (Geç ezmeme) |
| Değişir | `src/utils/reminders.ts` (eşikleri paylaşılan modülden alır) |
| Değişir | `src/utils/development.ts` (Geç = devam; lateDays agregası) |
| Değişir | `src/utils/kvkk.ts` (anonimleştirme + veri paketi) |
| Değişir | `src/utils/indexedDB.ts` (`'attendance_meta'` tipi) |
| Değişir | `src/lib/repositories/students.ts` (localStorage sanitize) |
| Değişir | i18n: `translations/dashattend.ts`, `translations/teacher.ts`, `locale-en.ts`, `locale-ar.ts` |
| Yeni | `src/utils/attendance.ts` (saf hesaplar) · `src/utils/attendanceThresholds.ts` |
| Yeni | `src/lib/repositories/absenceNotices.ts` |
| Yeni | `src/components/attendance/ParentAbsenceNoticeCard.tsx` · `ParentAttendanceHistoryCard.tsx` |
| Yeni | `src/components/dashboard/AttendanceMonthlyPrintModal.tsx` |
| Yeni | `translations/absence.ts` |
| Test | `test/attendance.unit.test.ts` (yeni) · `firestore.rules.test.ts`, `checkin*`, `reminders`, e2e fixture güncellemeleri |
