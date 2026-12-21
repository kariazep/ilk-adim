## G06 · Yazdırma / PDF / Excel denetimi

**TİP:** Keşif · **Senin maddin:** 11 · **Oturum:** 1-2

```
GÖREV: Tüm yazdırma, PDF kaydetme ve Excel'e aktarma işlevlerini denetle.
Hiçbir dosyayı DEĞİŞTİRME.

KEŞİF ADIMI
Önce hangi kütüphaneler kullanılıyor tespit et: jsPDF, pdfmake, react-to-print,
html2canvas, SheetJS/xlsx, ExcelJS, papaparse veya başka bir şey.
Her dışa aktarma butonunun hangi kod yoluna gittiğini çıkar.

TÜRKÇE KARAKTER SORUNU — ÖNCELİKLİ KONTROL
jsPDF'in yerleşik fontları (Helvetica, Times, Courier) WinAnsi kodlamasını
kullanır ve Türkçe'ye özgü karakterleri (ı, İ, ş, Ş, ğ, Ğ) desteklemez;
bunlar boş kutu veya yanlış karakter olarak çıkar. Çözüm, Latin Extended-A
içeren bir TTF fontun (Roboto, Noto Sans, DejaVu Sans) gömülmesidir.
Bunu özellikle kontrol et ve mevcut durumu raporla.

KONTROL LİSTESİ
Genel
- Her dışa aktarma butonu hangi ekranda, hangi veriyi kapsıyor
- Görünen sayfa mı yoksa tüm veri seti mi aktarılıyor (sayfalama tuzağı)
- Uygulanan filtreler çıktıya yansıyor mu
- Büyük veri setinde ne oluyor (donma, tarayıcı kilitlenmesi)
- Hata durumunda kullanıcı bilgilendiriliyor mu

PDF
- Font gömülü mü, Türkçe karakterler doğru çıkıyor mu
- Sayfa kırılması: tablo satırı ikiye bölünüyor mu
- Tablo başlığı her sayfada tekrar ediyor mu
- Sayfa numarası, tarih, okul adı, logo var mı
- Kenar boşlukları, A4 boyutu, dikey/yatay yönlendirme
- Uzun metin taşması, sütun genişliği
- Tarih formatı tr-TR (gg.aa.yyyy)
- Sayı formatı tr-TR (binlik ayracı nokta, ondalık virgül)
- Koyu tema aktifken PDF de koyu mu çıkıyor (çıkmamalı)

Yazdırma
- @media print kuralları var mı
- Menü, sidebar, buton gibi ekran öğeleri gizleniyor mu
- Bağlantılar okunabilir mi
- Önizleme ekranı ile gerçek çıktı aynı mı

Excel
- Sayısal hücreler metin olarak mı yazılıyor (Excel'de toplama alınamaz)
- Tarih hücreleri gerçek tarih tipi mi
- Sütun genişlikleri ayarlı mı
- Başlık satırı dondurulmuş (freeze pane) mu
- Türkçe karakterler doğru mu (CSV ise BOM'lu UTF-8 gerekir)
- Dosya adı anlamlı mı ve tarih içeriyor mu
- Formül enjeksiyonu koruması var mı (hücre =, +, -, @ ile başlıyorsa)

ADIMLAR
1. Envanter: | Ekran | Buton | Format | Kütüphane | Kod yolu |
2. Bulgu tablosu: | # | Ekran/Format | Sorun | Etki | Önem | Önerilen düzeltme |
3. Ayrı bölüm: "Elle test listesi" — her formatı benim indirip açmam gereken
   maddeler, hangi karakterlere/sayfalara bakacağım dahil.

ÇIKTI
docs/audit/06-cikti-denetimi.md

KABUL KRİTERLERİ
- [ ] Kullanılan kütüphaneler ve sürümleri raporda
- [ ] Türkçe karakter durumu net olarak belirtilmiş
- [ ] Her dışa aktarma noktası envanterde
- [ ] Hiçbir kaynak dosya değişmedi

YAPMA
- Düzeltme yapma
- Kütüphane değiştirme önerisini uygulamaya kalkma, sadece raporda öner
```
