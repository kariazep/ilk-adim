## G17 · Tema düzeltmeleri

**TİP:** Uygulama · **Senin maddin:** 7 · **Bağımlılık:** G05 · **Oturum:** 2

```
GÖREV: docs/audit/05-tema-denetimi.md dosyasındaki bulguları düzelt.

SIRA
Önem sırasına göre ilerle: önce OKUNAMAZ, sonra ZAYIF, sonra KOZMETİK.
Her önem seviyesi bitince bana rapor ver ve devam onayı al.

DÜZELTME YÖNTEMİ — buna aynen uy
1. Sabit rengi doğrudan başka bir sabit renkle değiştirme. Tema değişkeni
   (design token) kullan. Sabit değeri sabit değerle değiştirirsen sorun
   sadece yer değiştirir.
2. Gerekli tema değişkeni yoksa önce onu tanımla, sonra kullan.
3. SVG'lerde fill/stroke yerine currentColor kullan.
4. <img> ile eklenmiş görseller için ya SVG'ye çevir ya da her tema için
   ayrı varyant tanımla.
5. Grafik renklerini tema değişkenlerinden oku.
6. Yazdırma stillerinde temayı yoksay, her zaman beyaz zemin siyah metin.

KABUL KRİTERLERİ
- [ ] Raporda OKUNAMAZ işaretli hiçbir bulgu kalmadı
- [ ] Tüm metinler WCAG AA eşiğini karşılıyor (normal 4.5:1, büyük 3:1)
- [ ] Yeni sabit renk eklenmedi (grep ile doğrula)
- [ ] Koyu temada yazdırma çıktısı beyaz zeminli
- [ ] İki temada da tam gezinti yapıldı, ekran görüntüsü alınabiliyorsa alındı
- [ ] npm run build hatasız

YAPMA
- Tema paletini yeniden tasarlama, mevcut paleti kullan
- Raporda olmayan bileşenlere dokunma
- Düzen (layout) değiştirme
- Yeni tema (örn. üçüncü bir renk teması) ekleme
```
