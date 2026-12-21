## G05 · Açık/koyu tema görünürlük denetimi

**TİP:** Keşif · **Senin maddin:** 7 · **Oturum:** 1-2

```
GÖREV: Gündüz (light) ve gece (dark) temada okunmayan/görünmeyen tüm
unsurları tespit et. Hiçbir dosyayı DEĞİŞTİRME.

ARKA PLAN
Tema sorunlarının kaynağı neredeyse her zaman aynıdır: bir yerde renk,
tema değişkeni (CSS variable / Tailwind token) yerine sabit değer olarak
yazılmıştır. Sabit renk tema değişince değişmez, o yüzden bir temada kaybolur.

TARANACAK KALIPLAR
1. Sabit renk sınıfları: text-white, text-black, bg-white, bg-gray-900,
   border-gray-200 gibi dark: karşılığı olmayan kullanımlar
2. Satır içi stiller: style={{ color: '#fff' }}, style={{ background: '...' }}
3. CSS dosyalarındaki hex/rgb sabitleri
4. SVG içinde fill="#..." veya stroke="#..." (currentColor kullanılmalı)
5. <img> ile eklenmiş logo/ikon/illüstrasyon: koyu temada karşılığı var mı
6. Grafik/chart kütüphanesi renk paleti: tema ile değişiyor mu
7. placeholder metin rengi
8. disabled durum rengi
9. focus halkası (focus ring) görünürlüğü
10. gölge (shadow) — koyu zeminde görünmez olur
11. overlay/backdrop opaklığı
12. yazdırma stilleri (@media print): koyu tema yazdırılırsa sayfa simsiyah çıkar
13. Durum renkleri (başarı yeşili, hata kırmızısı, uyarı sarısı) — koyu zeminde
    kontrastı yeterli mi
14. Tablo zebra satırları, sticky header arka planı
15. Toast/bildirim, tooltip, dropdown, modal arka planları

ADIMLAR
1. Bulgu tablosu:
   | # | Bileşen | Dosya:satır | Sorunlu unsur | Hangi temada | Kontrast oranı | Önerilen düzeltme |
2. Kontrast oranını hesapla ve WCAG AA eşiğiyle karşılaştır:
   normal metin 4.5:1, büyük metin (18pt+ veya 14pt kalın) 3:1,
   arayüz bileşeni ve grafik sınırları 3:1.
3. Önem sırası: OKUNAMAZ (kontrast < 3:1) > ZAYIF (3:1–4.5:1) > KOZMETİK
4. Ayrı bölüm: "Tema altyapısı bulguları" — tema değişkenlerinin nerede
   tanımlandığı, eksik token varsa hangileri.
5. Ayrı bölüm: "Ekran görüntüsü gereken yerler" — statik analizle emin
   olamadığın, benim iki temada da bakmam gereken ekranların listesi.

ÇIKTI
docs/audit/05-tema-denetimi.md

KABUL KRİTERLERİ
- [ ] Her bulguda hangi temada sorun olduğu yazılı
- [ ] Kontrast oranları sayısal olarak verilmiş
- [ ] Yazdırma stilleri de kontrol edilmiş
- [ ] Hiçbir kaynak dosya değişmedi

YAPMA
- Renk düzeltme, sadece tespit et
- Tema paletini yeniden tasarlama, bu görev sadece görünürlük denetimi
```
