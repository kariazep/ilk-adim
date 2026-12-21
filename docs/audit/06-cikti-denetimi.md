# G06 · Yazdırma / PDF / Excel Denetimi

**Tarih:** 2026-08-09 · **Dal:** `feat/g06-cikti-denetimi` · **Tip:** Keşif (salt okuma — hiçbir kaynak dosya değiştirilmedi)

**Yöntem:** 3 denetim ajanı (yazdırma altyapısı + duyuru/hatırlatma · evrak/sağlık/resmî yazı · sunucu PDF/KVKK JSON/depo indirme) + her grubun bulgularını satır satır çürütmeye çalışan 3 bağımsız doğrulama ajanı. 19 ajan bulgusunun **19'u da DOĞRULANDI**; ayrıca orkestratörün birinci elden teyit ettiği 1 ek bulgu (D1) eklendi. Toplam **20 bulgu**: 5 Yüksek · 6 Orta · 9 Düşük.

---

## 1. Kullanılan kütüphaneler (kabul kriteri)

| Katman | Kütüphane / Mekanizma | Sürüm | Not |
|---|---|---|---|
| İstemci (tüm yazdırmalar) | **Hiçbir PDF/Excel kütüphanesi yok** — yalnız tarayıcı `window.print()` + `@media print` (`apps/web/src/styles/print.css`) | — | jsPDF, pdfmake, react-to-print, html2canvas, SheetJS/xlsx, ExcelJS, papaparse **hiçbiri** `apps/web/package.json`'da veya kodda yok (grep ile doğrulandı) |
| İstemci (veli gelişim raporu) | Ayrı pencere: `window.open` + `document.write` iskeleti + `pencere.print()` | — | Diğerlerinden farklı, tek istisna mekanizma ([gelisim-karti.tsx:36-79](apps/web/src/features/parent-portal/components/gelisim-karti.tsx#L36-L79)) |
| İstemci (KVKK veri paketi) | Native `Blob` + `URL.createObjectURL` → JSON dosyası | — | [parent-portal/api.ts:724-767](apps/web/src/features/parent-portal/api.ts#L724-L767) |
| Sunucu (kura tutanağı PDF'i) | **pdf-lib** + **@pdf-lib/fontkit**, Deno Edge Function | `npm:pdf-lib@^1.17.1`, `npm:@pdf-lib/fontkit@^1.1.1` | [lottery-report/index.ts:50-52](supabase/functions/lottery-report/index.ts#L50-L52); gömülü statik Inter-Regular.ttf (base64, `inter-base64.ts`), `subset: false` |
| Depodan indirme | Supabase Storage signed URL (Edge Function üzerinden) | supabase-js ^2.110.9 | Evrak/mazeret belgeleri — üretme değil, yüklenmiş dosyayı görüntüleme |

**Excel/CSV dışa aktarma uygulamada HİÇ YOK.** Kartın Excel kontrol listesi (sayı/tarih hücre tipi, freeze pane, BOM, formül enjeksiyonu) bu nedenle "mevcut değil — uygulanamaz" durumundadır. İleride eklenirse bu kontrol listesi geçerli olur.

## 2. Türkçe karakter durumu (kabul kriteri — öncelikli kontrol)

**Sonuç: SORUN BEKLENMİYOR — iki kod yolu da doğru kurulmuş.**

- **Tarayıcı yazdırmaları (12 nokta):** jsPDF gibi WinAnsi kısıtlı bir kütüphane kullanılmadığından kartta tarif edilen "boş kutu" riski **yok**. `window.print()` sayfanın kendi fontlarını (Nunito/Inter, Latin Extended-A içerir) kullanır; `index.html` UTF-8. Kesin kanıt yine de elle test gerektirir (§6).
- **Sunucu PDF'i (kura tutanağı):** pdf-lib'in StandardFonts tuzağı kodda açıkça bilinip çözülmüş — [lottery-report/index.ts:22-41](supabase/functions/lottery-report/index.ts#L22-L41) yorumu WinAnsi'nin ğ/ş/ı/İ eksikliğini belgeliyor; çözüm gömülü statik Inter TTF + `embedFont(fontBytes, { subset: false })` ([satır 304](supabase/functions/lottery-report/index.ts#L304)). `subset: false` bilinçli: fontkit'in TTF alt-kümelemesi canlı Deno edge-runtime'da çöküyordu (Hopding/pdf-lib#1492); fontun tamamı gömülünce Türkçe glifler etkilenmiyor (~200 KB/PDF ödünleşimi kabul edilmiş). Geliştirme sırasında `pdftotext` round-trip ile "ğ ş ı İ ö ü ç Ğ Ş İ Ö Ü Ç" birebir doğrulanmış (task-12-report.md referansı kodda).
- **KVKK JSON:** `charset=utf-8` ile Blob üretiliyor; JSON'da encoding sorunu beklenmez.

## 3. Dışa aktarma envanteri

| Ekran | Buton | Format | Kütüphane | Kod yolu |
|---|---|---|---|---|
| /announcements → İncele sekmesi | Yazdır | Tarayıcı yazdırma (`data-print-area`) | Yok — `window.print()` | [yazdir-onizleme.tsx:51-97](apps/web/src/features/announcements/components/yazdir-onizleme.tsx#L51-L97) |
| /reminders/manual | Yazdır | Tarayıcı yazdırma (`data-print-area`) | Yok | [hatirlatma-taslak.tsx:85-88, 200-226](apps/web/src/features/reminders/components/hatirlatma-taslak.tsx#L85-L88) |
| /documents → Tebligat modalı | Yazdır / PDF | Tarayıcı yazdırma (`data-print-area`) | Yok | [tebligat-modal.tsx:82-85, 161-163](apps/web/src/features/documents/components/tebligat-modal.tsx#L82-L85) |
| /documents → Tebligat modalı | Taslağı Kopyala | Pano (metin) | Yok — `navigator.clipboard` | [tebligat-modal.tsx:76-80](apps/web/src/features/documents/components/tebligat-modal.tsx#L76-L80) |
| /documents → Evrak Özeti kartı | Raporu Yazdır | Tarayıcı yazdırma (`data-print-area`) | Yok | [evrak-ozet.tsx:77-79, 88-90](apps/web/src/features/documents/components/evrak-ozet.tsx#L77-L90) |
| /documents → Evrak Özeti kartı | Metin Kopyala | Pano (metin) | Yok | [evrak-ozet.tsx:32-35](apps/web/src/features/documents/components/evrak-ozet.tsx#L32-L35) |
| /health → tablo satırı | Yazdır (Sağlık Kartı) | Tarayıcı yazdırma (`data-print-area`) | Yok | [saglik-tablosu.tsx:73-75, 215-219](apps/web/src/features/health/components/saglik-tablosu.tsx#L73-L75) |
| /health → istatistik kartları | Listeyi Yazdır (Yemekhane & Revir) | Tarayıcı yazdırma (`data-print-area`) | Yok | [saglik-istatistik.tsx:74-76, 148-150](apps/web/src/features/health/components/saglik-istatistik.tsx#L74-L76) |
| Resmî Yazı modalı (health/children/fees'ten açılır) | Yazdır / PDF | Tarayıcı yazdırma (`data-print-area`) | Yok | [resmi-yazi-modal.tsx:164-167, 395](apps/web/src/features/official-letter/components/resmi-yazi-modal.tsx#L164-L167) |
| Resmî Yazı modalı | Kopyala | Pano (metin) | Yok | [resmi-yazi-modal.tsx:158-162](apps/web/src/features/official-letter/components/resmi-yazi-modal.tsx#L158-L162) |
| /lottery/results | Onayla → Tutanağı İndir | **PDF (sunucu, A4, çok sayfa)** | pdf-lib\@^1.17.1 + \@pdf-lib/fontkit\@^1.1.1 | EF: [lottery-report/index.ts](supabase/functions/lottery-report/index.ts); istemci: [lottery/api.ts:497-513](apps/web/src/features/lottery/api.ts#L497-L513); UI: [results.tsx:111-148](apps/web/src/routes/lottery/results.tsx#L111-L148) |
| Veli portalı → Verilerim (KVKK) kartı | Verilerimi İndir | JSON dosyası (`veri-paketi-{tarih}.json`) | Yok — Blob + createObjectURL | [parent-portal/api.ts:724-767](apps/web/src/features/parent-portal/api.ts#L724-L767) |
| Veli portalı → Gelişim kartı | Yazdır | Ayrı pencere + `pencere.print()` | Yok | [gelisim-karti.tsx:36-79](apps/web/src/features/parent-portal/components/gelisim-karti.tsx#L36-L79) |
| /documents → belge satırı | Görüntüle | Yüklenmiş PDF/JPEG/PNG/WEBP (signed URL) | Supabase Storage | [documents/api.ts:275-281](apps/web/src/features/documents/api.ts#L275-L281) |
| Yoklama → Bekleyen Mazeretler | Görüntüle | Yüklenmiş belge (signed URL) | Supabase Storage | [absence/api.ts:230-236](apps/web/src/features/absence/api.ts#L230-L236) |

## 4. Bulgu tablosu

Tüm bulgular bağımsız doğrulayıcı ajan tarafından kod satırı düzeyinde DOĞRULANDI (D1: orkestratör birinci elden). Önem sırasıyla:

### Yüksek

| # | Ekran/Format | Sorun | Etki | Önem | Önerilen düzeltme |
|---|---|---|---|---|---|
| B1 | /health + /documents — yazdırma | `hidden print:block` + `data-print-area` blokları **koşulsuz** DOM'da: Yemekhane raporu ([saglik-istatistik.tsx:148](apps/web/src/features/health/components/saglik-istatistik.tsx#L148)) ve Toplu Evrak Raporu ([evrak-ozet.tsx:88](apps/web/src/features/documents/components/evrak-ozet.tsx#L88)) sayfa açılır açılmaz gömülü; `printChildId` ([saglik-tablosu.tsx:67](apps/web/src/features/health/components/saglik-tablosu.tsx#L67)) bir kez set edilince asla null'a dönmüyor. Aynı sayfadaki HERHANGİ bir `window.print()` **birden fazla print alanını birlikte basıyor** | Tek öğrencinin sağlık kartını/tebligatını yazdıran personel, farkında olmadan TÜM öğrencilerin alerji/hastalık/veli-telefon verilerini de aynı çıktıya basıyor — **KVKK veri minimizasyonu ihlali** + profesyonel olmayan çıktı | Yüksek | Print alanları yalnız ilgili eylem tetiklenince koşullu render edilmeli; `printChildId` vb. state'ler `window.onafterprint` ile sıfırlanmalı |
| B3 | /documents — tebligat metni | `buildTebligatMetni()` "Sayı : M.E.B.EY.{yıl} / EVRAK-TEBLİĞ" ile başlayıp "T.C. Millî Eğitim Bakanlığı" imzasıyla bitiyor ([documents/messages.ts:215-232](apps/web/src/features/documents/messages.ts#L215-L232)). Oysa [official-letter/messages.ts:18-39](apps/web/src/features/official-letter/messages.ts#L18-L39)'da AYNI sorun "sahte kurum ilişkilendirmesi/hukuki risk" gerekçesiyle bilinçli KALDIRILMIŞTI — tebligat modülü bu düzeltmeyi almamış | Hiçbir kiracı okul gerçek MEB kurumu değilken veliye verilen basılı belge Bakanlık adına imzalanmış görünüyor — **hukuki risk**, iki modül arasında tutarsızlık | Yüksek | Tebligat metni official-letter kararına paralel hale getirilmeli (org adı + "Okul Müdürlüğü" imzası; MEB'e yalnız mevzuat atfı) |
| A1 | Genel — koyu tema × yazdırma | [print.css:24-26](apps/web/src/styles/print.css#L24-L26) yalnız `body{background:white}` yazıyor, `color` yazmıyor; `.dark` sınıfı yazdırmada kalkmıyor. `[data-print-area]` dışında kalan görünür her metin koyu temada açık renklerini (#C6D2CA/#E9F1EB) koruyarak beyaz kağıda basılıyor | Koyu temadaki kullanıcının çıktısında print-area dışı tüm metin **neredeyse görünmez** (~1:1 kontrast) | Yüksek | print.css'e genel güvenlik ağı: `body{color:black}` veya print-area dışı için `color:black !important` kuralı |
| A2 | /reminders/manual — Yazdır | PageContainer `title`/`description` `print:hidden` ile sarılmamış ([manual.tsx:115](apps/web/src/routes/reminders/manual.tsx#L115)) — announcements'taki kalıbın ([announcements/index.tsx:461](apps/web/src/routes/announcements/index.tsx#L461)) aksine | Hatırlatma çıktısının üstünde sayfa başlığı+açıklama kalıyor; koyu temada (A1) neredeyse görünmez "hayalet" blok | Yüksek | Başlığı `print:hidden` ile sar; tercihen PageHeader'a genel çözüm (bkz. B2) |
| B2 | /documents + /health — Yazdır | Kök neden ortak bileşende: [page-header.tsx:24-25](apps/web/src/components/ui/page-header.tsx#L24-L25) `<h1>`/`<p>` ne gizleniyor ne `data-print-area` içinde — PageContainer+title kullanan HER rota etkileniyor (A2 bunun /reminders örneği) | Koyu temada bu ekranlardan alınan her çıktının üst kısmı okunmaz başlık içeriyor | Yüksek | PageHeader'a `print:hidden` eklemek tüm rotaları tek seferde düzeltir (başlık zaten rapor gövdesinde tekrar ediyor) |

### Orta

| # | Ekran/Format | Sorun | Etki | Önem | Önerilen düzeltme |
|---|---|---|---|---|---|
| B5 | /documents "Raporu Yazdır" + /health "Listeyi Yazdır" | Butonlar tablodaki arama/grup/durum filtrelerini YOK SAYIP daima tam listeyi basıyor ([evrak-ozet.tsx:77-79](apps/web/src/features/documents/components/evrak-ozet.tsx#L77-L79), [saglik-istatistik.tsx:74-76](apps/web/src/features/health/components/saglik-istatistik.tsx#L74-L76)) — kasıtlı tasarım ama arayüzde hiçbir uyarı yok | Filtreleyip yazdıran personel tüm öğrencilerin verisini bastığını fark etmeyebilir (sağlık verisinde KVKK hassasiyeti) | Orta | Buton yanına "(tüm öğrenciler, filtrelerden bağımsız)" notu VEYA filtrelerin çıktıya yansıtılması |
| A4/B7 | Tüm tarayıcı yazdırmaları — "PDF olarak kaydet" | `document.title` hiçbir yerde set edilmiyor; [index.html:9](apps/web/index.html#L9) sabit | Kaydedilen her PDF "Anaokulu Yönetim Platformu.pdf" adıyla iniyor — öğrenci adı/belge türü/tarih yok, dosyalar ayırt edilemiyor | Orta | `window.print()` öncesi `document.title`'ı geçici anlamlı+tarihli değere çekip `afterprint`'te geri al |
| C1 | /lottery/results — Tutanağı İndir | `createSignedUrl(path, 3600)` `download` seçeneği olmadan çağrılıyor ([lottery/api.ts:509-513](apps/web/src/features/lottery/api.ts#L509-L513)); storage yolu `{orgId}/kura-tutanaklari/{lotteryId}.pdf` | İndirilen tutanağın önerilen adı anlamsız UUID; hangi döneme ait olduğu dosya adından anlaşılmıyor | Orta | `createSignedUrl(path, 3600, { download: 'kura-tutanagi-<donem>.pdf' })` |
| A3 | Ortak bileşen — dialog.tsx | `DialogContent`'te `print:hidden` yok ([dialog.tsx:16-51](apps/web/src/components/ui/dialog.tsx#L16-L51)); her modal-içi-yazdırma tüketicisi elle eklemek zorunda (tebligat-modal:90 ve resmi-yazi-modal:275 eklemiş); guard testi yok | Yeni bir modal `print:hidden`'ı unutursa modal paneli çıktıya karışır — sözleşme garanti edilmiyor | Orta | DialogContent'e varsayılan `print:hidden` veya design-guard testine kural |
| B4 | /documents + /health + resmî yazı — çok sayfalı tablolar | print.css'te `break-inside: avoid` / açık `thead{display:table-header-group}` kuralı yok; tablolar tarayıcı varsayılanına emanet | Çok sayfalı raporlarda öğrenci satırı sayfa sınırında ortadan bölünebilir; tarayıcılar arası tutarsız | Orta | `[data-print-area] tr { break-inside: avoid }` + açık thead kuralı |
| D1 | Veli portalı — Gelişim raporu Yazdır | Popup engellenirse `if (!pencere) return` ile SESSİZCE düşüyor; catch bloğu da sessiz ([gelisim-karti.tsx:39, 75-78](apps/web/src/features/parent-portal/components/gelisim-karti.tsx#L39)) | Veli (teknik olmayan kullanıcı) Yazdır'a basar, hiçbir şey olmaz, neden anlamaz — kartın "hata durumunda bilgilendirme" maddesi karşılanmıyor | Orta | Popup engellendiğinde Türkçe toast ("Tarayıcınız açılır pencereyi engelledi...") |

### Düşük

| # | Ekran/Format | Sorun | Etki | Önem | Önerilen düzeltme |
|---|---|---|---|---|---|
| A5 | /reminders/manual çıktısı | Yazdırılan mektupta tarih alanı yok (announcements'taki `belgeTarihi` muadili eksik, [hatirlatma-taslak.tsx:216-226](apps/web/src/features/reminders/components/hatirlatma-taslak.tsx#L216-L226)) | Arşiv/uyuşmazlıkta referans zayıf | Düşük | tr-TR gg.aa.yyyy tarih satırı ekle |
| A6 | print.css `[data-print-area]` | Kural `border-color` zorlamıyor; koyu tema kenarlık rengi (#1E2A24) çıktıda kalıyor | Kozmetik — ince koyu çerçeve | Düşük | Kurala nötr `border-color` ekle |
| A7 | /announcements "Pano" formatı | Pano vurgusu `ring-*` (box-shadow) ile; print.css `box-shadow:none` bunu siliyor ([yazdir-onizleme.tsx:56-62](apps/web/src/features/announcements/components/yazdir-onizleme.tsx#L56-L62)) | Pano/Resmi formatlar çıktıda ayırt edilemiyor | Düşük | Ring yerine `border` tabanlı vurgu |
| B6 | Tarayıcı yazdırmaları — sayfa numarası | Hiçbir çok sayfalı çıktıda "Sayfa X/Y" yok (sunucu PDF'inde VAR) | Eksik sayfa fark edilemez | Düşük | "Toplam kayıt: N" + mümkünse sayfalama bilgisi |
| C2 | Kura tutanağı PDF'i | `wrap()` yalnız boşluktan bölüyor ([lottery-report/index.ts:188-203](supabase/functions/lottery-report/index.ts#L188-L203)); boşluksuz çok uzun isim taşabilir (hash'ler `chunkHex` ile korunmuş, isimler korunmamış) | Uç durumda satır sağ kenarı taşar | Düşük | Tek kelime maxWidth aşarsa karakter bazlı bölme fallback'i |
| C3 | Kura tutanağı PDF'i | `TIER_KEY_PHRASES` sözlüğünde olmayan öncelik anahtarı ham slug olarak basılıyor (`?? key`, [index.ts:100-109](supabase/functions/lottery-report/index.ts#L100-L109)) | Yeni öncelik türü eklenirse tutanakta İngilizce anahtar görünür | Düşük | TS union tipi ile derleme zamanı garantisi |
| C4 | Kura tutanağı PDF'i | Okul adı var, logo yok ([index.ts:307-310](supabase/functions/lottery-report/index.ts#L307-L310)) | Kurumsal kimlik beklentisi (ürün kararı) | Düşük | org-logos'tan `embedPng/embedJpg` — ürün kararı gerekir |
| C5 | KVKK JSON | Blob MIME tipi `'application/json;charset=utf-8;'` — sondaki `;` standart dışı ([parent-portal/api.ts:757](apps/web/src/features/parent-portal/api.ts#L757)) | Modern tarayıcılarda sorun yok; sıkı ayrıştırıcılar reddedebilir | Düşük | Sondaki `;` kaldır |

## 5. Uygulanamayan kontrol maddeleri

- **Excel kontrol listesinin tamamı** — Excel/CSV dışa aktarma yok (§1).
- **Sayfalama tuzağı / filtre yansıması (duyuru, hatırlatma, tebligat, resmî yazı):** bu akışlar tekil kayıt basıyor, liste değil — uygulanamaz. Liste basan iki noktada (evrak/sağlık raporu) filtre konusu B5'te raporlandı; sorgular LIMIT'siz tam roster çektiğinden sayfalama tuzağı YOK. KVKK JSON'da da `.range()/.limit()` yok — tam veri iniyor (doğru davranış).
- **Büyük veri setinde donma:** statik kod incelemesiyle ölçülemez — elle test listesinde (§6).
- **@media print / thead maddeleri (kura tutanağı):** sunucu PDF'i tarayıcı yazdırması kullanmıyor; `ReportWriter.ensureSpace/newPage` mantığı sayfa taşmasını kendisi yönetiyor (doğru çalışıyor).

## 6. Elle test listesi

Her maddede Türkçe karakter örneği: **"Şğı İıĞüÖçŞ"**, sayı örneği: **12.345,67 ₺**.

**Koyu tema × yazdırma (A1/A2/B2 doğrulaması):**
1. Koyu temaya geç → /reminders/manual → kayıt seç, taslağa "Şğı İıĞüÖçŞ 12.345,67 ₺" yaz → Yazdır. Önizlemede "Manuel Hatırlatma" başlığının beyaz zeminde okunup okunmadığına bak (beklenen sorun: neredeyse görünmez).
2. Aynı testi /announcements → İncele'de tekrarla — burada başlık `print:hidden` sayesinde HİÇ görünmemeli (doğru davranış örneği).
3. /documents ve /health'te koyu temada yazdır; üstteki sayfa başlıklarının görünürlüğünü kontrol et.
4. Tüm testleri açık temada tekrarla — açık temada sorun görülmemeli.

**Çoklu print-area karışması (B1 — KVKK öncelikli):**
5. /health'te bir öğrencinin sağlık kartını yazdır, HEMEN ardından "Listeyi Yazdır"a bas — ikinci çıktıda önceki öğrencinin kartı da basılıyor mu?
6. /health'te tek öğrenci kartı bastır — çıktıya TÜM alerjili/hastalıklı öğrenci listesi (Yemekhane raporu) de ekleniyor mu?
7. /documents'ta tebligat yazdır — çıktıya tüm öğrencilerin veli ad/telefon tablosu (Toplu Rapor) karışıyor mu?

**Dosya adları (A4/B7, C1):**
8. Herhangi bir yazdırmada "PDF olarak kaydet" seç — önerilen ad "Anaokulu Yönetim Platformu.pdf" mi?
9. /lottery/results → Tutanağı İndir → Farklı Kaydet — önerilen ad UUID mi?

**Türkçe karakter + biçim:**
10. "Şükriye Öğüzhan Çelikkıran" gibi tam Türkçe karakterli bir isimle tebligat, sağlık kartı ve resmî yazı yazdır — bozulma (mojibake) var mı?
11. Kura tutanağı PDF'inde aynı karakterli çocuk isimlerinin kırık kutu/soru işareti olmadan çıktığını doğrula.
12. Resmî Yazı → Aidat Makbuzu'nda 12.345,67 ₺ tutarın hem rakamla (binlik nokta, ondalık virgül) hem "Yazıyla" satırında doğru çıktığını kontrol et.
13. KVKK "Verilerimi İndir" → JSON'u metin düzenleyicide aç — Türkçe karakterler bozulmadan mı?

**Sayfa düzeni / çok sayfa:**
14. 20+ kayıtlı bir okulda evrak/sağlık raporunu çok sayfalı bastır — satır ortadan bölünüyor mu, tablo başlığı ikinci sayfada tekrar ediyor mu?
15. 50+ katılımcılı kura tutanağı üret — "Sayfa N/M" etiketi ve 5 imza satırının son sayfada kesilmeden çıktığını doğrula.
16. Boşluksuz 25+ karakterlik soyadlı bir çocukla tutanak üret — satır sağ kenarı taşıyor mu (C2)?
17. 500+ karakterli uzun duyuru metni yazdır — metin kırpılmadan sonraki sayfaya akıyor mu?

**Filtre ve hata durumları:**
18. /documents'ta filtre uygula (ör. tek grup) → "Raporu Yazdır" — çıktı filtreli mi, tam liste mi? Arayüzde uyarı var mı (B5)?
19. Veli portalında popup engelleyiciyi açık bırakıp Gelişim raporu Yazdır'a bas — hiçbir geri bildirim gelmemesi sorununu gözle (D1).
20. DevTools → Network → Offline iken KVKK indirmesini dene — Türkçe hata toast'ı geliyor mu, sayfa kilitleniyor mu?
21. /lottery/results'ta "Onayla"ya art arda hızlı tıkla — tek onay gerçekleşiyor mu, tutanak bozulmuyor mu?
22. Büyük veri setli bir organizasyonda (200+ öğrenci simülasyonu) rapor yazdırmayı dene — tarayıcı donması var mı?

**Depo indirmeleri:**
23. /documents'ta bir PDF + bir görsel belge yükleyip "Görüntüle" ile aç — doğru dosya, doğru render?
24. Mazeret belgesini signed URL süresi dolduktan sonra tekrar aç — yeni geçerli bağlantı üretiliyor mu?
25. /documents tebligat çıktısının imza bloğunu oku — "T.C. Millî Eğitim Bakanlığı" ifadesinin uygunluğunu değerlendir (B3 ürün/hukuk kararı).

## 7. Olumlu gözlemler (bulgu değil)

- Yedi `window.print()` noktasının **tamamı** `data-print-area` kullanıyor — koyu tema koruması print alanının İÇİNDE tutarlı.
- Kura tutanağı EF'i: tr-TR tarih (gg.aa.yyyy HH:mm, İstanbul saat dilimi sabitli), A4 + sayfa numarası + otomatik sayfa taşması, hash taşması `chunkHex` ile bilinçli çözülmüş, `documents` bucket'ı PRIVATE + owner/admin-only RLS.
- KVKK JSON: sayfalama tuzağı yok (tam veri), `URL.revokeObjectURL` çağrılıyor (bellek sızıntısı yok), hata toast'ları Türkçe.
- Gelişim raporu penceresi: XSS'e karşı `textContent` disiplini, `color:black` sabit (tema bağımsız), A4 + 15mm.
- Belge yüklemelerinde content-type whitelist (PDF/JPEG/PNG/WEBP) hem istemci hem EF tarafında.
- tr-TR tarih/para formatları (`Intl.NumberFormat('tr-TR')`, `formatTutar`) tüm incelenen çıktılarda doğru.

## Kapsam dışı bulgular

- **B2'nin kök nedeni uygulama geneli:** `page-header.tsx`'in `print:hidden` eksikliği PageContainer+title kullanan TÜM rotaları etkiliyor — bu denetim yalnız yazdırma butonu olan ekranlar üzerinden raporladı.
- G05 tema denetimindeki `.dark` token bulgularıyla kesişim: A1/B2 koyu tema × yazdırma sorunu, G05'in semantic-* override eksikliği bulgularından bağımsız ama aynı token ailesini ilgilendiriyor — düzeltme planlanırken birlikte ele alınabilir.
