## G19 · Çıktı ve dışa aktarım düzeltmeleri

**TİP:** Uygulama · **Senin maddin:** 11 · **Bağımlılık:** G06 · **Oturum:** 2-3

```
GÖREV: docs/audit/06-cikti-denetimi.md dosyasındaki sorunları düzelt.

ÖNCELİK 1 — TÜRKÇE KARAKTER
Bu sorun varsa her şeyden önce çözülmeli. Çıktıda ı, İ, ş, Ş, ğ, Ğ, ç, ö, ü
karakterleri bozuksa belge kullanılamaz.
Çözüm: Latin Extended-A destekleyen bir TTF fontu (Roboto, Noto Sans veya
DejaVu Sans) PDF üreticisine göm. Fontu projeye dahil et, CDN'den çekme —
internet olmadığında çıktı bozulur.
Test metni olarak şunu kullan:
  "Şişli İlkokulu — Çağrı Öğüt, Ğ ğ İ ı Ş ş Ç ç Ö ö Ü ü"

ÖNCELİK 2 — VERİ DOĞRULUĞU
- Dışa aktarma, ekranda görünen sayfayı değil, filtrelenmiş TÜM veriyi
  kapsasın. Ekranda 20 satır görünüp 500 satır varsa 500'ü aktar.
- Uygulanan filtreler çıktının üst bilgisinde yazsın
  ("Tarih aralığı: 01.09.2025 – 30.09.2025, Şube: Merkez")
- Büyük veri setinde ilerleme göstergesi; 5000 satır üstünde parça parça işle

ÖNCELİK 3 — PDF BİÇİMİ
- A4, uygun kenar boşlukları, geniş tablolar için yatay yönlendirme
- Tablo başlığı her sayfada tekrar etsin
- Satırlar sayfa arasında ikiye bölünmesin
- Üst bilgi: okul adı + logo + belge adı
- Alt bilgi: sayfa no / toplam sayfa + oluşturma tarihi
- Tarih tr-TR (gg.aa.yyyy), sayı tr-TR (1.234,56)
- Koyu tema aktifken bile PDF beyaz zeminli üretilsin

ÖNCELİK 4 — YAZDIRMA
- @media print içinde menü, sidebar, buton, arama kutusu gizlensin
- Önizleme ekranı ile gerçek çıktı birebir aynı olsun
- Sayfa kırılma noktaları: break-inside: avoid tablo satırlarında

ÖNCELİK 5 — EXCEL
- Sayılar sayı tipinde, tarihler tarih tipinde yazılsın
- Sütun genişlikleri içeriğe göre ayarlansın
- Başlık satırı dondurulsun
- Formül enjeksiyonu koruması: hücre içeriği =, +, -, @ ile başlıyorsa
  başına tek tırnak ekle
- CSV üretiliyorsa UTF-8 BOM ekle (yoksa Excel Türkçe karakterleri bozar)
- Dosya adı: belge-adi_YYYY-AA-GG.xlsx

KABUL KRİTERLERİ
- [ ] Test metni PDF'te eksiksiz ve doğru çıkıyor
- [ ] Font projeye gömülü, CDN bağımlılığı yok
- [ ] Tüm filtrelenmiş veri aktarılıyor (sayfa değil)
- [ ] Tablo başlığı her PDF sayfasında var
- [ ] Excel'de sayılar toplanabiliyor
- [ ] CSV Excel'de Türkçe karakterlerle doğru açılıyor
- [ ] Yazdırma önizlemesi ile çıktı aynı
- [ ] Her çıktı türü en az bir kez elle indirilip açılarak doğrulandı

YAPMA
- Kütüphane değiştirme (jsPDF'ten pdfmake'e geçiş gibi) — önce bana sor
- Çıktı içeriğine yeni sütun/veri ekleme
- Rapor sayfalarının ekran tasarımına dokunma
```
