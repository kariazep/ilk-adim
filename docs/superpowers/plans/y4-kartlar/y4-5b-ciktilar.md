# Koşu Y4-5b — Çıktılar: paket kartı

> **Aşama planı:** `docs/superpowers/plans/2026-11-17-y4-tek-yonetici-ekranlar-plani.md` (ONAYLI 2026-11-17; Y4-5 2026-11-22'de
> Y4-5a / Y4-5b olarak bölündü).
> **Düzen:** CLAUDE.md "Çalışma düzeni" — dört Opus 5.5 işçi oturumu (`start_session`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`), lider Fable 5.2 (`high`). **DURUM: ONAYLI 2026-11-22 — kullanıcı "Onaylıyorum" (dört paket, kabul
> ölçütleri, F1–F10 itirazsız).**
> Taban: HEAD `e9e3b610` · vitest 421 / 7 921 · pgTAP 119 / 5 521 · public işlev 214 · tablo 79 · e2e 31 spec dosyası ·
> son migration damgası `20261122100000`. **Bu koşuda veritabanı ve sunucu programı değişikliği YOK; yeni npm paketi YOK.**

**İş:** veliye giden içerik artık yöneticinin elinden çıktı olarak çıkar (tasarım §5 "duyuru / günlük akış / karne /
galeri → çıktı: A4 yazdır / PDF, kopyala, sınıf telefon listesi, foto arşivi klasöre kaydet"; K-Y4-3 boş başvuru formu).
"PDF" ayrı bir üretici değildir: tarayıcının yazdırma penceresindeki "PDF olarak kaydet" yoludur (mevcut
`belgeAdiylaYazdir` belge adını buna göre kurar). "Karne" = çocuğun günlük raporudur (gelişim raporu değil).

## Kanıt (lider ölçtü, 2026-11-22)

| Bulgu | Kanıt |
|---|---|
| Yazdırma / kopyalama altyapısı hazır | `src/lib/print.ts` `belgeAdiylaYazdir`, `src/lib/clipboard.ts` `panoyaKopyala`, `components/ui/yazdirma-anteti.tsx` (`YazdirmaAnteti`, `YazdirmaAltBilgi`), `components/ui/yazdirma-tablosu.tsx`; emsal `features/reminders/components/hatirlatma-taslak.tsx` (Kopyala + Yazdır) |
| Duyuruda yazdırma var, kopyalama yok | `features/announcements/components/yazdir-onizleme.tsx` (`data-print-area`, düğme `incele.yazdirBtn` "Yazdır"); `panoyaKopyala` çağrısı yok |
| Günlük Akış'ta çıktı yok | `features/bulletins/components/gunluk-akis-sekmesi.tsx` yalnız form ve fotoğraf bölümü; `bulletins/icerik.ts` `gorunurBolumler` bölüm görünürlüğünü ayardan türetiyor |
| Günlük raporda çıktı yok | `routes/reports/view.tsx` (`/reports/:childId/:date`) yalnız ekran görünümü |
| Sınıf listesinde telefon bilinçli olarak yok | `features/classes/disa-aktarim.ts` başlık yorumu: "veli telefonu ve e-postası BU DOSYADAKİ HİÇBİR sütunda yoktur" |
| Telefonlu çıktının mevcut kuralı | `features/guardians/disa-aktarim.ts`: menü yalnız kurucuya (`can('org.audit')`), her çıktıdan önce `logOrganizationExport` (paket `veliler`); kayıt reddedilirse dosya üretilmez. `log_organization_export(jsonb)` iki aşamalı doğrulama ister (`mfa_gerekli`) |
| Galeri yalnız gösteriyor | `features/teacher-portal/components/galeri-sekmesi.tsx` `<img src={item.url}>` / `<video>`; indirme / kaydetme yok; `features/media/api.ts` `signView` imzalı adres veriyor |
| Başvurular ekranı ve form kalıbı | `routes/lottery/applications.tsx` (başlık eylemleri); A4 form parçaları `features/registration-forms/components/form-sayfasi.tsx` (`FormSayfasi`, `Alan`, `BolumBasligi`, `ImzaKutusu`), önizleme + yazdır kalıbı `kayit-formu-modal.tsx` ve `features/privacy/components/riza-formu-modal.tsx` |
| Başvuru alan adları | `features/lottery/messages.ts`: Aday Adı / Soyadı, Doğum Tarihi, Cinsiyet, Veli Adı, Veli Telefonu, Veli E-postası, öncelik durumları, Sınıf Tercihi, Not, üç rıza satırı |
| Yazdırma alanı sızıntı kuralı (G19) | `tests/print-alanlari.test.tsx`: yazdırma alanı yalnız "Yazdır"a basılınca DOM'a girer; aynı sayfadaki başka çıktıya karışmaz |
| Yüzeyleri adıyla anan testler | duyuru: `duyuru-yazdir-onizleme`, `reminders-manual` · günlük akış: `teacher-portal-gunluk-akis`, `bulletins-icerik` · rapor: `reports-view`, `reports-view-kart`, `h1-parite-guard` · sınıf: `classes-detail`, `classes-api` · başvuru: `lottery-applications`, `lottery-applications-kart` · galeri: `teacher-portal`, `teacher-portal-dar`, `media-api` (galeri sekmesinin kendi testi yok) |

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **F1 — Ortak düğme adları:** "Yazdır / PDF" ve "Metni kopyala"; kopyalama iletisi "Metin panoya kopyalandı." Duyurudaki
  mevcut "Yazdır" düğmesi de "Yazdır / PDF" olur.
- **F2 — Duyuru:** İncele sekmesindeki önizlemeye "Metni kopyala" eklenir (başlık + metin, düz yazı).
- **F3 — Günlük Akış:** kayıtlı bülten (taslak ya da hazır) varken "Yazdır / PDF" ve "Metni kopyala". Çıktıda okul
  anteti, sınıf, tarih ve ayarlarda açık olan bölümler bulunur. **Öğrenciye özel notlar ve fotoğraflar çıktıya GİRMEZ**
  (özel not tek bir veliye aittir; sınıf çıktısında başkasının eline geçmemeli).
- **F4 — Günlük rapor ("karne"):** çocuğun günlük rapor sayfasında "Yazdır / PDF" ve "Metni kopyala". Çıktıda okul
  anteti, çocuk adı, sınıf, tarih, ruh hâli, öğünler, uyku, etkinlik ve öğretmen notu; fotoğraflar girmez.
- **F5 — Sınıf telefon listesi:** sınıf detayında "Telefon listesi" düğmesi → önizleme penceresi → "Yazdır / PDF".
  Satırlar: öğrenci, veli adı, telefon (bir çocuğun birden çok velisi ayrı satır). **Telefon içerdiği için Veliler dışa
  aktarmasının kuralı aynen uygulanır:** düğme yalnız kurucuya görünür ve her yazdırmadan önce dışa aktarma kaydı
  yazılır (paket `veliler`); kayıt yazılamazsa çıktı alınmaz. *Sonucu:* iki aşamalı doğrulaması olmayan hesapta düğme
  "kayıt yazılamadı" iletisi verir (Veliler dışa aktarmasıyla aynı; iki aşamalı doğrulama Y7'de kalkınca açılır).
  *Öbür seçenek:* kaydı ve kurucu kapısını şimdi gevşetmek — KVKK açısından önermiyorum.
- **F6 — Boş başvuru formu (K-Y4-3):** Kayıt ve Kura › Başvurular'da "Boş başvuru formu yazdır" → A4 önizleme →
  "Yazdır / PDF". Form: okul anteti, aday bilgileri, veli bilgileri, öncelik durumları (işaret kutuları), sınıf tercihi,
  not, üç rıza satırı (işaret kutuları), veli adı / tarih / imza. Alan adları ekrandaki başvuru formuyla aynı.
- **F7 — Galeri "Klasöre kaydet":** seçili sınıfın listelenen fotoğraf ve videoları, kullanıcının seçtiği klasöre
  yazılır (tarayıcının klasör seçme penceresi; yeni paket yok). Dosya adı `<başlık>-<gg.aa.yyyy>.<uzantı>`, aynı ad
  ikinci kez gelirse `-2`, `-3`. İlerleme ve sonuç iletisi ("12 dosyadan 12'si kaydedildi."). Klasör seçme penceresini
  desteklemeyen tarayıcıda düğme görünmez (hedef ortam Electron / Chromium).
- **F8 — Yazdırma alanı kuralı:** her yeni çıktı G19 kalıbını izler (alan yalnız kendi "Yazdır"ına basılınca çıktıya
  girer; aynı sayfadaki öbür çıktılara karışmaz).
- **F9 — Yardım Merkezi konuları bu koşuda yazılmaz:** beş çıktı dört pakete dağıldığı ve yardım bekçisi düğme adlarını
  ilgili metin dosyalarında aradığı için konular Y4-8'de (yardım kataloğu tekleşirken) toplu yazılır.
- **F10 — e2e yazılmaz:** yazdırma ve klasör seçme pencereleri yerel pencerelerdir, e2e'de açılamaz. Doğrulama: vitest
  (yazdırma ve pano çağrıları sahte nesneyle) + liderin görsel turu (yazdırma görünümü `print` ortamında ekran görüntüsü,
  iki tema) + mevcut e2e'lerin gerileme koşusu. Tek tur; işçiler e2e koşmaz.

## Paketler arası arayüz (önceden sabit)

- Ortak metinler her paketin KENDİ `messages.ts` dosyasına yazılır (F1 dizeleri birebir); paketler arası içe aktarım yok.
- Yeniden kullanılan, DEĞİŞTİRİLMEYEN ortak parçalar: `lib/print.ts`, `lib/clipboard.ts`, `components/ui/yazdirma-anteti.tsx`,
  `components/ui/yazdirma-tablosu.tsx`, `components/ui/dialog.tsx`, `features/registration-forms/components/form-sayfasi.tsx`,
  `features/data-export/api.ts` (`logOrganizationExport`). Bunlarda değişiklik gerekiyorsa DUR ve sor.
- Yeni dosya adları: P1 `features/bulletins/components/bulten-cikti.tsx` · P2 `features/reports/components/rapor-cikti.tsx` ·
  P3 `features/classes/components/telefon-listesi-modal.tsx`, `features/lottery/components/bos-basvuru-formu-modal.tsx` ·
  P4 `features/media/klasore-kaydet.ts`.

## Paketler (dosyalar çakışmaz; yollar `apps/web/` altında)

### P1 — Duyuru kopyalama + Günlük Akış çıktısı · efor `medium` · `frontend-design` devrede

**Dosyalar (tam liste):**
- Yeni: `src/features/bulletins/components/bulten-cikti.tsx`, `tests/features/bulletins/bulten-cikti.test.tsx`
- Değişir: `src/features/announcements/components/yazdir-onizleme.tsx`, `src/features/announcements/messages.ts`,
  `src/features/bulletins/components/gunluk-akis-sekmesi.tsx`, `src/features/bulletins/icerik.ts`,
  `src/features/bulletins/messages.ts`, `tests/features/duyuru-yazdir-onizleme.test.tsx`,
  `tests/routes/teacher-portal-gunluk-akis.test.tsx`, `tests/features/bulletins-icerik.test.ts`

**İş:** F1–F3, F8. `icerik.ts`e saf işlev `bultenDuzMetni(args): string` (başlık, sınıf, tarih ve görünür bölümler;
özel not yok). `BultenCikti`: iki düğme + yazdırma alanı (`YazdirmaAnteti`, `belgeAdiylaYazdir('Günlük Akış')`).
Duyuru: `YazdirOnizleme`ye "Metni kopyala", düğme adı "Yazdır / PDF".

**Kabul ölçütü:**
- `cd apps/web && npx tsc --noEmit` → 0 hata.
- `npx vitest run tests/features/bulletins tests/features/bulletins-icerik.test.ts tests/features/duyuru-yazdir-onizleme.test.tsx tests/routes/teacher-portal-gunluk-akis.test.tsx tests/routes/reminders-manual.test.tsx tests/routes/announcements-index.test.tsx tests/print-alanlari.test.tsx tests/features/kart-basligi-paritesi.test.ts tests/design-guard.test.ts tests/satir-atif-bekcisi.test.ts`
  → 0 fail. Yeni testler (önce KIRMIZI): `bultenDuzMetni` görünür bölümleri yazar, kapalı bölümü ve özel notu yazmaz ·
  "Metni kopyala" panoya bu metni yazar ve iletiyi gösterir · "Yazdır / PDF" `window.print`i çağırır ve yazdırma alanı
  yalnız o an DOM'dadır · çıktıda özel not ve fotoğraf yok · kayıtlı bülten yokken düğmeler yok · duyuruda "Metni kopyala"
  başlık + metni kopyalar.
- `npx eslint src/features/bulletins src/features/announcements` → 0 hata.

### P2 — Günlük rapor ("karne") çıktısı · efor `medium` · `frontend-design` devrede

**Dosyalar (tam liste):**
- Yeni: `src/features/reports/components/rapor-cikti.tsx`, `src/features/reports/rapor-metni.ts`,
  `tests/features/reports/rapor-cikti.test.tsx`, `tests/features/reports/rapor-metni.test.ts`
- Değişir: `src/routes/reports/view.tsx`, `src/features/reports/messages.ts`, `tests/routes/reports-view.test.tsx`,
  `tests/routes/reports-view-kart.test.tsx` (yalnız yeni düğmeler bir sayım / liste iddiasını bozarsa)

> **Düzeltme (2026-11-22, koşu sırasında) — lider kusuru:** F4 çıktıda "sınıf" istiyordu ama rapor verisinde
> (`ChildReportDetail`) sınıf adı yok; ölçülmeden yazılmıştı. P2 durup sordu. Karar: `view.tsx` mevcut `fetchChildDetail`i
> (değiştirmeden) ikinci sorguyla çağırır; sınıf adı gelmezse çıktı sınıf satırı olmadan üretilir. Dosya listesi ve F4
> değişmedi; `reports-view-kart.test.tsx` üzerindeki "yalnız sayım / liste" kısıtı kalktı (yeni sorgunun mock'u gerekiyor).

**İş:** F1, F4, F8. `raporDuzMetni(args): string` saf işlev; `RaporCikti`: iki düğme + yazdırma alanı
(`belgeAdiylaYazdir('Günlük Rapor')`). Veritabanı değerleri (ruh hâli, öğün) mevcut etiket eşlemeleriyle yazılır.

**Kabul ölçütü:**
- `cd apps/web && npx tsc --noEmit` → 0 hata.
- `npx vitest run tests/features/reports tests/routes/reports-view.test.tsx tests/routes/reports-view-kart.test.tsx tests/routes/reports-new.test.tsx tests/h1-parite-guard.test.ts tests/print-alanlari.test.tsx tests/features/kart-basligi-paritesi.test.ts tests/design-guard.test.ts tests/satir-atif-bekcisi.test.ts`
  → 0 fail. Yeni testler (önce KIRMIZI): düz metin bütün dolu alanları etiketleriyle yazar, boş alanı atlar · "Metni
  kopyala" panoya yazar · "Yazdır / PDF" `window.print`i çağırır, alan yalnız o an DOM'da · çıktıda fotoğraf yok · rapor
  yokken düğmeler yok.
- `npx eslint src/features/reports src/routes/reports/view.tsx` → 0 hata.

### P3 — Sınıf telefon listesi + boş başvuru formu · efor `medium` · `frontend-design` devrede

**Dosyalar (tam liste):**
- Yeni: `src/features/classes/components/telefon-listesi-modal.tsx`,
  `src/features/lottery/components/bos-basvuru-formu-modal.tsx`, `tests/features/classes/telefon-listesi-modal.test.tsx`,
  `tests/features/lottery/bos-basvuru-formu-modal.test.tsx`
- Değişir: `src/routes/classes/detail.tsx`, `src/features/classes/api.ts`, `src/features/classes/messages.ts`,
  `src/routes/lottery/applications.tsx`, `src/features/lottery/messages.ts`, `tests/routes/classes-detail.test.tsx`,
  `tests/features/classes-api.test.ts`, `tests/routes/lottery-applications.test.tsx`,
  `tests/routes/lottery-applications-kart.test.tsx` (yalnız sayım / liste iddiası bozulursa)

**İş:** F1, F5, F6, F8. `classes/api.ts`e `fetchSinifTelefonListesi(orgId, classId)` (sınıfın etkin öğrencileri →
velileri → telefon; satırlar öğrenci adına göre sıralı). `TelefonListesiModal`: önizleme (`YazdirmaTablosu`) +
"Yazdır / PDF"; yazdırmadan ÖNCE `logOrganizationExport` (paket `veliler`; mevcut çağrı biçimi
`features/guardians/disa-aktarim.ts`ten okunur), kayıt hata verirse `window.print` çağrılmaz ve mevcut hata iletisi
gösterilir. Düğme yalnız `can('org.audit')` iken görünür. `BosBasvuruFormuModal`: `FormSayfasi` parçalarıyla A4 form;
`classes/disa-aktarim.ts`e DOKUNULMAZ (oradaki "telefon yok" kuralı sınıf listesi dışa aktarması için sürer).

**Kabul ölçütü:**
- `cd apps/web && npx tsc --noEmit` → 0 hata.
- `npx vitest run tests/features/classes tests/features/lottery/bos-basvuru-formu-modal.test.tsx tests/features/classes-api.test.ts tests/features/classes-disa-aktarim.test.ts tests/routes/classes-detail.test.tsx tests/routes/lottery-applications.test.tsx tests/routes/lottery-applications-kart.test.tsx tests/print-alanlari.test.tsx tests/features/kart-basligi-paritesi.test.ts tests/design-guard.test.ts tests/satir-atif-bekcisi.test.ts`
  → 0 fail. Yeni testler (önce KIRMIZI): `org.audit` yokken "Telefon listesi" düğmesi yok · yazdırma `logOrganizationExport`i
  paket `veliler` ile çağırır, SONRA `window.print` · kayıt reddedilirse `window.print` çağrılmaz, hata iletisi çıkar ·
  iki velili çocuk iki satır · boş başvuru formu F6'daki bölümleri ve üç rıza satırını içerir, "Yazdır / PDF"
  `window.print`i çağırır · form yalnız pencere açıkken ve yazdırma anında çıktı alanındadır.
- `npx eslint src/features/classes src/routes/classes src/features/lottery src/routes/lottery/applications.tsx` → 0 hata.

### P4 — Galeri "Klasöre kaydet" · efor `medium` · `frontend-design` devrede

**Dosyalar (tam liste):**
- Yeni: `src/features/media/klasore-kaydet.ts`, `tests/features/media/klasore-kaydet.test.ts`,
  `tests/features/teacher-portal/galeri-klasore-kaydet.test.tsx`
- Değişir: `src/features/teacher-portal/components/galeri-sekmesi.tsx`, `src/features/media/messages.ts`,
  `tests/routes/teacher-portal.test.tsx`, `tests/routes/teacher-portal-dar.test.tsx` (ikisi yalnız yeni düğme bir sayım /
  liste iddiasını bozarsa)

**İş:** F7. `klasore-kaydet.ts`: saf `dosyaAdiUret(baslik, tarih, uzanti, kullanilanlar)` + `klasoreKaydet(ogeler, klasor,
ilerleme)` (her öğe: imzalı adresten `fetch` → klasör tanıtıcısına yaz; başarısız öğe sayılır, döngü sürer). Klasör
`window.showDirectoryPicker()` ile seçilir; kullanıcı vazgeçerse (`AbortError`) sessizce çıkılır. TypeScript tipi eksikse
dar bir yerel bildirim yazılır (yeni paket YOK). `features/media/api.ts`e DOKUNULMAZ.

**Kabul ölçütü:**
- `cd apps/web && npx tsc --noEmit` → 0 hata.
- `npx vitest run tests/features/media tests/features/media-api.test.ts tests/features/teacher-portal tests/routes/teacher-portal.test.tsx tests/routes/teacher-portal-dar.test.tsx tests/features/kart-basligi-paritesi.test.ts tests/design-guard.test.ts tests/satir-atif-bekcisi.test.ts`
  → 0 fail. Yeni testler (önce KIRMIZI): dosya adı kuralı (ad çakışmasında `-2`, `-3`; dosya adına girmeyen karakterler
  temizlenir) · üç öğeden biri indirilemeyince sonuç "3 dosyadan 2'si kaydedildi" · `showDirectoryPicker` yokken düğme yok ·
  kullanıcı vazgeçince ileti yok · liste boşken düğme kapalı.
- `npx eslint src/features/media src/features/teacher-portal` → 0 hata.

## Her işçi için ortak kurallar (brief'e birebir girer)

- "Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın." Yalnız kendi paketinin dosyalarına dokun;
  başka dosya gerekiyorsa ya da kart belirsizse DUR ve lidere sor.
- Depo dosyaları yalnız Edit aracıyla (önce Read); yeni dosya Write ile. Silme YOK. Kabul komutunda adı geçen (ya da
  komuttaki dizinde koşan) bir test dosyasında yalnız sayım / liste iddiası güncellenecekse lidere bildirip
  güncelleyebilirsin; başka her dosya için DUR ve sor.
- Commit, dal, push, `npm install`, `npm run build`, e2e, veritabanı komutu YOK. `tsc --noEmit` başka paketin yarım
  işinden hata verirse o dosyaya dokunma, raporla.
- Arayüz metni i18n anahtarıyla; veritabanı değeri etiket eşlemesiyle; tasarım token'ları; ham `<button>` / `<input>` yok;
  `dark:` yok; ham hex renk ve rastgele ölçü yok; yoruma ve test başlığına satır numarası yazılmaz; istenmemiş özellik /
  soyutlama / komşu kod "iyileştirmesi" yok. Brief ile bu kartın "Lider kararları" çelişirse KART geçerlidir.
- Gizli değer (şifre, anahtar, jeton) hiçbir çıktıya yazılmaz; `.env` dosyaları okunmaz. Rapor: değişen dosyaların tam
  listesi + her kabul ölçütü için komut ve çıktı özeti + "Kapsam dışı bulgular".

## Review Focus (lider kabulde ayrıca bakar)

1. **Özel not sızıntısı:** günlük akış çıktısında ve kopya metninde öğrenciye özel not yok → vitest + görsel tur.
2. **Kayıtsız telefon çıktısı:** dışa aktarma kaydı yazılamadan yazdırma olmaz; düğme kurucu dışında görünmez → vitest.
3. **Çıktıların birbirine karışması (G19):** bir sayfada iki yazdırma alanı aynı anda çıktıya girmez → `print-alanlari`
   bekçisi + görsel tur `print` ortamında.
4. **Koyu temada çıktı:** yazdırma görünümü koyu temada da beyaz zemin / koyu yazı → görsel tur.
5. **Dosya adı:** başlıkta `/ \ : * ? " < > |` olan medya öğesi klasöre yazılabiliyor → vitest.

## Lider kabulü (işçi raporuna dayanılmaz)

- [x] `git status --short` ↔ dört paket listesi (fazla / eksik dosya 0; silinen dosya 0)
- [x] `tsc --noEmit` · tam `npx vitest run` · `npm run lint` · `npm run build` + `check:bundle` + `check:headers`
- [x] `git diff --stat -- supabase packages` → boş (veritabanı, sunucu programı, ortak paket değişmedi) · `package.json` /
      `package-lock.json` değişmedi
- [x] e2e gerileme (lider, `db reset` sonrası): `temel-akis` + `operasyon` + `komut-kutusu` + `disa-aktarim` + `kura-kabul`
- [~] Görsel tur (açık + koyu; ekran): duyuru önizleme düğmeleri; Günlük Akış çıktısı; günlük rapor çıktısı; telefon
      listesi penceresi; boş başvuru formu; galeri düğmesi — görüldü / ölçüldü. `print` ortamında KÂĞIT görünümü görülmedi
      (aşağıda)
- [x] `ui:tara` yönetici (375 / 1280) temiz

> **Koşu kaydı Y4-5b (2026-11-22) — dört paket, tek tur; geri gönderim 0; işçi sorusu 1 (P2, kart kusuru: rapor verisinde
> sınıf adı yoktu); commit kullanıcı onayıyla atıldı (2026-11-23), push yok.**
> **Kapsam:** işçiler 22 değişen, 13 yeni yol (6 kaynak + 7 test), silinen 0 (+ lider: bu kart); fazla / eksik 0. `supabase/`,
> `packages/`, `package.json`, `package-lock.json` farkı boş.
> **Lider ölçümleri (işçi raporuna dayanılmadı):** `tsc --noEmit` 0 hata · `npm run lint` çıkış 0 · tam vitest 428 dosya /
> 7 985 test (taban 421 / 7 921; yedi yeni test dosyası) · build + `check:bundle` 254,33 KB (bütçe 296) + `check:headers` ·
> e2e gerileme (`db reset` sonrası güncel build'e karşı) `temel-akis` + `operasyon` + `komut-kutusu` + `disa-aktarim` +
> `kura-kabul` 10 / 10 · `ui:tara` yönetici × 375 / 1280, 57 rota: yatay taşma 0, h1≠1 0, kırpılan eylem 0; başlık
> atlaması 5 — beşincisi `/announcements` H1 → H3, turun eklediği duyuru kartından (veri eseri; bu koşunun kodu o kartı
> değiştirmedi, eski yapı — Y9 kalemi).
> **Görsel tur (geçici betikler, iki tema, konsol / sayfa hatası 0; yazdırma ve pano çağrıları yakalanarak ölçüldü):**
> duyuru — İncele'de "Metni kopyala" + "Yazdır / PDF"; panoya "başlık + metin" yazıldı, yazdırma anında tek çıktı alanı
> (antet, belge no, başlık, metin) · Günlük Akış — taslak bültende iki düğme; pano ve çıktı: başlık, sınıf, tarih,
> etkinlikler; forma yazılan öğrenciye özel not ikisinde de YOK · günlük rapor — iki düğme; pano ve çıktı: öğrenci, sınıf
> (Papatya, ikinci sorgudan), tarih, ruh hâli, öğünler, uyku, etkinlik · telefon listesi — pencerede 3 satır (iki velili
> çocuk iki satır), "Yazdır / PDF" → dışa aktarma kaydı yazıldı (son dakikada 1 kayıt) ve yazdırma 1 kez çağrıldı; demo
> kurucuda kayıt engellenmedi · boş başvuru formu — antet, aday / veli bilgileri, öncelik kutuları, sınıf tercihi, not,
> üç rıza satırı, veli imzası; yazdırma 1 kez, tek çıktı alanı · galeri — sınıf seçilince "Klasöre kaydet" görünür, liste
> boşken kapalı.
> **Galeri kaydı — yerel sınır ve ölçüm:** yerel yığında sunucu programının imzaladığı adres Docker'ın iç kökünü
> (`http://kong:8000`) taşıyor; tarayıcı çözemediği için galeri görseli de açılmıyor ve "Klasöre kaydet" "1 dosyadan 0'ı
> kaydedildi." diyor (Y4-4 "Görüntüle" ile aynı yerel sınır; bu koşunun kusuru değil). Mantık, tur betiğinde yalnız o
> adres `127.0.0.1:54321`e yönlendirilerek uçtan uca ölçüldü: yüklenen PNG klasöre `Tur Fotoğraf  1-22.11.2026.png`
> (70 bayt, `image/png`) olarak yazıldı; depolama `Access-Control-Allow-Origin: *` döndürüyor. **Gerçek depolamayla
> (Electron, Y6) yeniden ölçülmeli.**
> **Turun kapsamadığı:** çıktıların KÂĞIT görünümü (`print` ortamı) ve koyu temada beyaz zemin — çıktı alanı yalnız
> yazdırma anında DOM'da olduğu için ekran görüntüsü alınamadı; içerik metin olarak yakalandı, biçim mevcut `print.css`
> kurallarına ve vitest'e dayanıyor · klasör seçme penceresinin kendisi (tur sahte klasör tanıtıcısı kullandı) · iki
> aşamalı doğrulaması olmayan hesapta telefon listesi hata iletisi (yalnız vitest).
> **İşçilerin karttaki boşlukta verdiği kararlar (raporlarında bildirdiler; itiraz edilebilir):** velisi olmayan çocuk
> telefon listesine girmez · klasörde aynı adlı eski dosya varsa üzerine yazılır (`-2` yalnız aynı kayıt turu içinde) ·
> Başvurular başlığındaki yeni düğme dönem kilitliyken ve liste boşken de görünür · boş formda cinsiyet işaret kutusudur.
> **Lider kusuru:** F4 "sınıf"ı rapor verisinde olduğunu ölçmeden yazdı (düzeltme notu P2 bölümünde).
> **Kapsam dışı bulgular (düzeltilmedi):** (1) dosya adında yasak karakter silinince çift boşluk kalabiliyor
> (`Tur Fotoğraf  1`) — görsel kusur; (2) boş başvuru formu antetinde okul adresi / telefonu yok (`useOrganization` yalnız
> ad ve logo veriyor); (3) Duyurular › Pano'da duyuru kartı başlığı H3 (H1 → H3 atlaması, eski) → Y9; (4) galeri yükleme
> formu ve Günlük Akış formunda veliye dönük metinler ("Kimlerle paylaşılsın?", "velisinin göreceği not") → Y4-6 / Y4-9.
> **Dersler:** (1) çıktıya yazılacak her alanın VERİDE var olduğu kart yazılırken ölçülür (tip tanımına bak:
> `ChildReportDetail`); (2) yerel yığında sunucu programının imzaladığı depolama adresi tarayıcıdan açılmaz — imzalı
> adres kullanan her özelliğin turu `kong:8000` → `127.0.0.1:54321` yönlendirmesiyle yapılır ve "gerçek depolamayla
> ölçülmedi" diye yazılır; (3) yazdırma alanı yalnız yazdırma anında DOM'da olan çıktılarda görsel tur `window.print`i
> yakalayıp alan metnini okur, kâğıt görünümü ayrıca (yazdırma önizlemesiyle, elle) bakılmalıdır; (4) tur betiğinde
> sayfaya veri ekleyen adım `ui:tara`dan ÖNCE koşarsa tarama sonucu değişir — tarama önce ya da `db reset` sonrası koşulur.
- [x] 5 satırlık özet → kullanıcı onayı (2026-11-23: "commit at") → tek commit:
      `feat(yerel): duyuru, günlük akış ve günlük rapor çıktıları, sınıf telefon listesi, boş başvuru formu, galeri klasöre kaydet (Y4-5b)`

## Sonraki kartlara devirler

- Yardım Merkezi konuları (beş çıktı) → Y4-8 (F9).
- Günlük Akış ve Galeri bileşenlerinin `/daily-flow`, `/gallery` rotalarına taşınması → Y4-6 (çıktı düğmeleri bileşenle
  birlikte taşınır).
- Telefon listesinde iki aşamalı doğrulama koşulu → Y7 (hesap sistemi sadeleşince kendiliğinden kalkar).
