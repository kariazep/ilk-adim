# G19 · Çıktı ve Dışa Aktarım Düzeltmeleri — Kapanış Raporu

**Tarih:** 2026-08-11 · **Dal:** `feat/g19-cikti-duzeltmeleri` (feat/g18-buton-duzeltmeleri
üzerine, 4b9d6b9 → ffb30a7, 21 yerel commit) · **Kaynak denetim:** docs/audit/06-cikti-denetimi.md
· **Plan:** docs/plans/19-cikti-duzeltmeleri.md · **Görev kartı:** docs/gorev-kartlari/G19-cikti-duzeltmeleri.md

**Yöntem:** Üç katmanlı protokol — Fable plan/orkestrasyon, Opus görev-başına inceleme
(9 inceleme + 4 kapsamlı yeniden-inceleme + 1 tam-dal kapanış incelemesi), tüm kod Sonnet.
Her görev TDD döngüsüyle; her inceleme bulgusu ya kapatıldı ya gerekçeli ertelendi.

**Sonuç:** 06 raporunun 20 bulgusunun tamamı + kullanıcı kararlı 3 genişletme kapandı.
Son doğrulama: **build ✅ · lint ✅ · 2392/2392 test ✅ · bundle bütçesi 257.4/260 KB ✅**.
Tam-dal Opus incelemesi: "merge'e hazır" (4 küçük bulgusu da ffb30a7'de kapatıldı).

## 1. Öncelik 1 — Türkçe karakter: SORUN YOK (kod değişikliği gerekmedi)

Kartın koşullu 1. önceliği dört çıktı yolunda da doğrulandı, sorun çıkmadı:
- Tarayıcı yazdırmaları: fontlar CDN'den değil `@fontsource-variable/*` npm paketiyle gömülü;
  `latin-ext` alt kümesi (Ğ ğ İ Ş ş + ₺) build çıktısında paketli; CSP `font-src 'self'`
  dış fontu zaten engelliyor.
- Sunucu PDF'i: statik Inter TTF repoda, `subset:false`, pdftotext round-trip kanıtı kodda.
- KVKK JSON: `charset=utf-8`. Gelişim raporu penceresi: sistem fontu.
Piksel düzeyinde nihai kanıt elle test listesinde (🔒).

## 2. Bulgu-bazlı kapanış tablosu

| Bulgu | Önem | Durum | Commit |
|---|---|---|---|
| A1 koyu tema × print rengi | Yüksek | ✅ G17 T21'de ZATEN kapanmıştı (print.css:38-42) — bu dalda doğrulandı | — |
| B1 printChildId sıfırlama | Yüksek | ✅ G18 S14'te ZATEN kapanmıştı; bu dalda boş-sayfa kapısıyla güçlendi | a97b6ea |
| B1 koşulsuz print alanları (KVKK) | Yüksek | ✅ Eyleme koşullu render — tek çocuk kartı basılırken tüm okul listesi artık ÇIKMIYOR | d10b84c + e80af41 |
| B3 tebligat sahte MEB kimliği | Yüksek | ✅ `M.E.B.EY` sayı öneki → `EVR-{çocukId son6}-{yıl}`; imza → `{Okul Adı} / Okul Müdürlüğü`; yönetmelik atfı kaldı | cb9e4c1 |
| B2/A2 sayfa başlığı çıktıda | Yüksek | ✅ PageHeader kökünde `print:hidden` (tüm rotalar tek seferde) | a110362 |
| A3 DialogContent print:hidden | Orta | ✅ Bileşende varsayılan + design-guard kuralı | 34c74f4 |
| B4 satır bölünme / thead | Orta | ✅ print.css: `tr{break-inside:avoid}` + `thead{table-header-group}` | 2c3b3d3 |
| A6 koyu kenarlık rengi | Düşük | ✅ print'te nötr `gray` | 2c3b3d3 |
| A4/B7 PDF dosya adı | Orta | ✅ `lib/print.ts` `belgeAdiylaYazdir` — 7 nokta + veli popup'ı; "Sağlık Kartı — Ayşe Yılmaz — 11.08.2026" biçimi | 97d84d9 + a97b6ea |
| C1 tutanak indirme adı | Orta | ✅ `kura-tutanagi-{dönem}.pdf` (signed URL `download` seçeneği) | e97010b |
| B5 filtre-izleyen çıktı (kullanıcı kararı) | Orta | ✅ /health + /documents: yazdırma, kopya ve Excel aktif filtreleri izler; filtreler üst bilgide ("Filtre yok — tam liste" dahil); ekran istatistik kartları TAM listeden kalır | aac1d9d + 67f12f7 |
| D1 popup sessiz düşme | Orta | ✅ Veli diliyle Türkçe toast | a3f543e |
| A5 hatırlatma tarih satırı | Düşük | ✅ gg.aa.yyyy | 8fcf9be |
| A7 pano vurgusu print'te | Düşük | ✅ ring → print'te border | 8fcf9be |
| B6 "Toplam kayıt: N" | Düşük | ✅ Eşdeğer FİLTRELİ sayaçlar zaten vardı (plan metninden bilinçli sapma: yineleme yerine regresyon-kilidi testleri eklendi) | 8fcf9be |
| C5 JSON MIME `;` | Düşük | ✅ | 8fcf9be |
| C2 uzun kelime taşması (EF) | Düşük | ✅ Karakter-bazlı bölme fallback'i — NOT: mevcut içerik genişliğinde pratikte tetiklenmez, SAVUNMACI düzeltmedir | 926e804 |
| C3 tier tip güvencesi (EF) | Düşük | ✅ `TierKey` union + çalışma-zamanı fallback korundu | 926e804 |
| C4 tutanak logosu (kullanıcı kararı: bu kartta) | Düşük | ✅ org-logos'tan PNG/JPG gömme, fail-open (logo yok/bozuk/webp → tutanak logosuz üretilir, asla düşmez); plan "yanına" demişti, uygulama okul adının ÜSTÜNE koydu (görsel karar 🔒 dumanda) | 060f80a + ffb30a7 |
| Excel dışa aktarma (kullanıcı kararı: yeni özellik) | — | ✅ exceljs (yalnız bu paket; lock ağacı Opus'ça tarandı — temiz) + `lib/excel.ts` + iki ekranda "Excel İndir" | ed2852e + 769dfe9 + 279724c + 702b496 |

Kartın Excel kabul maddeleri: sayılar gerçek sayı hücresi (toplanabilir — testte kanıtlı),
tarihler Date + `dd.mm.yyyy`, başlık satırı donuk, kolon genişliği içerikten, dosya adı
`evrak-raporu_2026-08-11.xlsx` biçiminde, formül enjeksiyonu YAPISAL olarak imkânsız
(`"=1+1"` metin kalır — round-trip testiyle kanıtlı; tek-tırnak öneki bilinçli kullanılmadı,
veri bozulmaz). CSV üretilmiyor → BOM maddesi uygulanamaz.

## 3. Bilinçli kapsam kararları ve sapmalar

- **5000+ satır / ilerleme göstergesi:** anaokulu ölçeğinde eşik oluşmaz — elle test listesinde.
- **Yatay yönlendirme:** yatay gerektiren tablo bulunmadı.
- **Excel kolonları basılı raporu aynalar:** /documents Excel'i veli adı/telefonu İÇERMEZ
  (basılı rapor alt kümesi — KVKK açısından doğru yön); "Grup" tek kolon (basılı rapor şube
  basmıyor). /health'te tam ayna + tek-kaynak yardımcılar (rapor değişirse Excel sapamalaz).
- **B6:** yukarıda — yineleme yerine mevcut eşdeğerin regresyon kilidi.

## 4. Kullanıcıya görünür davranış değişiklikleri (bilgilendirme)

1. **Ctrl+P artık /health ve /documents'ta pratikte boş sayfa basar** — ekran içeriği
   yazdırmadan bilinçli gizlenir (KVKK); çıktı almak için ekrandaki Yazdır butonları kullanılır.
   Genel olarak print-alanı olmayan sayfalarda Ctrl+P çıktısında sayfa başlığı da artık yoktur.
2. **Tebligat imzası değişti:** "T.C. Millî Eğitim Bakanlığı" yerine okul adı + "Okul
   Müdürlüğü"; Sayı satırı okul-bağımsız sahte MEB kodu yerine çocuğa özel `EVR-XXXXXX-2026`.
3. **PDF kaydetme önerilen adları** artık belge türü + kişi + tarih içerir; sekme başlığı
   yazdırma bitince eski haline döner.

## 5. Ürün kararları (2026-08-11 kullanıcı kararlarıyla KAPANDI — üç ayrı commit)

1. **Sidebar/topbar "T.C. MİLLÎ EĞİTİM BAKANLIĞI" rozeti KALDIRILDI** (`f2fcf06`) — B3'ün
   kaldırdığı sahte kurum kimliğinin ekrandaki ikiziydi. `meb` anahtarı ve tek tüketicisi
   (topbar rozet bloğu) silindi; negatif regresyon assert'i eklendi (rozet bir daha render
   edilemez). Okul adı/menü/sayaç düzeni değişmedi.
2. **Org logosu yüklemede webp KALDIRILDI** (`9164148`) — LOGO_TYPES + uzantılar + kullanıcı
   metinleri PNG/JPG'ye daraltıldı (accept türetilmiş olduğundan kendiliğinden uyumlu);
   webp-red testi eklendi. Belge/fotoğraf yükleme whitelist'lerine BİLİNÇLİ dokunulmadı
   (webp orada geçerli — kısıt yalnız pdf-lib'in gömemediği tutanak logosu için).
   Mevcut yüklenmiş webp logolar ekranda çalışmaya devam eder; tutanakta fail-open atlanır.
3. **Basılı Yemekhane raporunda "Şube Sorumlusu" → "Şube"** (`f2ef367`) — hücre verisi sınıf
   adıydı, etiket hatalıydı; Excel'in `kolonSube` ikizi silinip tek kaynak `thSube`'ye
   bağlandı (ayna kuralı artık 7/7 kolonda istisnasız).

4. **Tebligat gövdesindeki "e-Okul bilgi sistemi" atfı NÖTRLEŞTİRİLDİ** (`dc8bc0d`) —
   "resmî kayıt sistemlerine" ifadesine çevrildi: e-Okul yalnız MEB'e bağlı kurumların
   sistemi; Aile Bakanlığı'na bağlı kreş/gündüz bakımevi kiracıları için yanıltıcıydı
   (B3'ün "sahte kurum bağı" gerekçesinin son artığı). Yönetmelik atfı cümlesi mevzuat
   referansı olarak KALDI.

Dördü de Opus kapsamlı incelemesinden geçti: **Onaylandı, yeni Critical/Important yok**.
Bu kararlarla birlikte ürün kararı bekleyen madde KALMADI — dal incelemeci onayıyla merge'e hazır.

## 6. Ertelenen küçük bulgular (36 madde — hiçbiri davranış bozmaz)

Tam liste `.superpowers/sdd/19-cikti-duzeltmeleri/progress.md` defterinde (oturum artefaktı,
repoya girmez) — özet aileler: test-keskinliği önerileri (mock-içi assert'ler, tautolojik
kıyaslar), stil/tekilleştirme (yorum sarmaları, seçici yinelemesi, ölü `print:hidden` span'i,
`ReturnType` kalıbı), `window.print()` throw ederse state/başlık temizliği (3 nokta),
EF logo indirmesine zaman aşımı, `excel.ts` sayfa-adı sanitizasyonu (mevcut iki çağıran sabit
ve güvenli; 31-karakter kilidi testte), `kolon.deger` çift çağrısı, açık `genislik`in de
10-60'a kısıtlandığının dokümantasyonu, dosya adında `toISOString` UTC (gece 00-03 arası ad
ile içerik tarihi bir gün sapabilir — KVKK JSON kalıbıyla tutarlı),
`lottery-report/index.ts:371` yorumunda bayat "webp" numaralandırması (kod doğru — webp-atlama
dalı mevcut kayıtlar için gerekli; yalnız yorum eskidi). NOT: tam-dal incelemesinin
"topbar.tsx:158 ters bölü" bulgusu byte-düzeyi doğrulamada GERİ ÇEKİLDİ — Grep çıktısı
kaçışlama artefaktıymış, satır her zaman geçerli `/50` idi (rozetle birlikte silindi).

## 7. Elle test listesi (🔒 kullanıcı — canlı duman)

**Ürün kararları sonrası (yeni):**
0. Sidebar/topbar'da MEB rozeti artık GÖRÜNMEMELİ (okul adı/menü/sayaçlar yerinde). Ayarlar →
   logo yüklemede dosya seçici webp'yi filtrelemeli; webp logolu MEVCUT bir okul varsa logosu
   ekranda hâlâ görünmeli, kura tutanağı logosuz ama sorunsuz üretilmeli. Basılı Yemekhane
   raporunda sınıf kolonu başlığı "Şube".

**Excel (yeni özellik — İLK öncelik, exceljs'in tarayıcı yolu otomasyonda hiç koşmadı):**
1. /documents → Evrak Özeti → "Excel İndir" → dosya iner mi, Excel'de açılıyor mu?
   "Şişli İlkokulu — Çağrı Öğüt, Ğ ğ İ ı Ş ş Ç ç Ö ö Ü ü" benzeri adlar bozulmadan mı?
2. Eksik belge sayısı kolonunu seç → durum çubuğunda TOPLAM görünüyor mu (sayı tipi kanıtı)?
   Başlık satırı kaydırınca sabit mi (freeze)?
3. Filtre uygula → tekrar indir → yalnız filtreli satırlar + üstte filtre özeti mi?
4. Aynı testleri /health "Excel İndir"de tekrarla; bir hücreye `=1+1` benzeri değer taşıyan
   veri varsa formül DEĞİL metin olarak mı görünüyor?
5. Safari VEYA Firefox'ta bir kez indir (revokeObjectURL zamanlaması farkı).
6. Çift tıkla → tek dosya mı iniyor (buton kilidi)? Uçak modunda dene → Türkçe hata toast'ı?

**Yazdırma:**
7. /health'te TEK öğrencinin sağlık kartını yazdır → çıktıda Yemekhane listesi YOK (B1 kanıtı).
8. /documents'ta tebligat yazdır → Toplu Rapor karışmıyor (B1); imza bloğu okul adı +
   "Okul Müdürlüğü", `M.E.B.EY` yok (B3).
9. Koyu temada yazdır → beyaz zemin/siyah metin; sayfa başlığı çıktıda yok (B2/A2).
10. 20+ kayıtla çok sayfalı rapor → satır ortadan bölünmüyor, tablo başlığı her sayfada (B4).
11. "PDF olarak kaydet" → önerilen ad "Sağlık Kartı — {isim} — {tarih}" biçiminde; yazdırma
    sonrası sekme başlığı eski haline dönüyor (A4/B7). Üst üste iki farklı belge yazdır —
    ikinci ad doğru mu?
12. Filtre uygula → Yazdır → çıktı filtreli + "Filtreler: ..." satırı; filtre yokken
    "Filtre yok — tam liste" (B5). Kopyala metni de aynı kümeyi veriyor mu?
13. /announcements Pano formatı çıktısında çerçeve görünüyor mu (A7); hatırlatma çıktısında
    tarih satırı (A5).
14. NOT: /health ve /documents'ta tarayıcının KENDİ Ctrl+P'si bilinçli olarak boş sayfa
    üretir — hata değil (bkz. §4.1).

**Kura tutanağı (EF — canlıda):**
15. Logolu bir okulda kura onayla → tutanakta logo okul adının üstünde, oran bozulmamış;
    logosuz/webp-logolu okulda tutanak SORUNSUZ ama logosuz üretiliyor (fail-open, C4).
16. İndirilen tutanağın adı `kura-tutanagi-{dönem}.pdf` (C1); Türkçe karakterli çocuk adları
    kırık kutusuz (mevcut güvence).
17. Veli portalı → popup engelleyici açıkken Gelişim raporu Yazdır → Türkçe uyarı toast'ı (D1);
    izin verince pencere başlığı "Gelişim Raporu — {dönem} — {tarih}".

**06 raporundan devam eden genel maddeler:** §6'daki 22 maddelik listeden 10-13 (Türkçe
karakter) ve 20-24 (hata durumları/depo) hâlâ geçerli — üstteki maddelerle çakışmayanları koru.

## 8. Commit listesi (27 yerel commit, push YOK — toplu push aşama kapanışında)

17b2b9e plan · d10b84c+e80af41 B1 · cb9e4c1 B3 · a110362 B2/A2 · 34c74f4 A3 · 2c3b3d3 B4/A6 ·
97d84d9+a97b6ea A4/B7 · e97010b C1 · a3f543e D1 · 926e804 C2/C3 · 060f80a C4 · aac1d9d B5-health ·
67f12f7 B5-documents · 8fcf9be A5/A7/B6/C5+minörler · ed2852e exceljs · 769dfe9+279724c+702b496
Excel butonları · ffb30a7 kapanış temizliği · 5cc7ed9 rapor · f2fcf06 MEB rozeti ·
9164148 webp · f2ef367 Şube etiketi · 13c0b76 rapor-kararlar · dc8bc0d e-Okul nötrleştirme ·
(son rapor güncellemesi: docs commit'i)
