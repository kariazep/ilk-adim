## G01 · Bilgi mimarisi envanteri

**TİP:** Keşif · **Senin maddin:** 4, 8 · **Oturum:** 1

```
GÖREV: Uygulamanın mevcut menü ve sayfa yapısının tam envanterini çıkar.
Hiçbir dosyayı DEĞİŞTİRME. Sadece oku ve rapor yaz.

KEŞİF ADIMI
1. Router yapılandırmasını bul (react-router, TanStack Router veya benzeri).
2. Sidebar / navigasyon bileşenlerini bul.
3. Rol bazlı görünürlük mantığını bul (hangi rol hangi menüyü görüyor).

ADIMLAR
1. Her rol için (yönetici, öğretmen, muhasebe, veli) ayrı bir bölüm aç.
2. Her rolde şu tabloyu doldur:
   | Sıra | Ana menü | Alt menü | Rota (URL) | Bileşen dosyası | Sayfa içi H1 başlığı | Görünürlük koşulu |
3. Şu anormallikleri ayrı bir "Bulgular" bölümünde listele:
   - Menüde görünen ama rotası olmayan (ölü link)
   - Rotası olan ama hiçbir menüden erişilemeyen (yetim sayfa)
   - Birden fazla rolde tekrar eden ama farklı isimlendirilmiş sayfalar
   - Menü adı ile sayfa içi başlığın uyuşmadığı yerler
   - Tek bir sayfaya sıkıştırılmış, birbiriyle ilgisiz içerikler
   - Sadece geliştirici için olduğu belli olan sayfalar
4. Her rol için mevcut menü ağacını ASCII ağaç olarak çiz.

ÇIKTI
docs/audit/01-bilgi-mimarisi.md

KABUL KRİTERLERİ
- [ ] Dört rolün tamamı raporda var
- [ ] Her satırda dosya yolu yazılı
- [ ] Ölü link ve yetim sayfa listesi ayrı bölümde
- [ ] Rapor dışında hiçbir dosya değişmedi (git status ile doğrula)

YAPMA
- Hiçbir menü adını değiştirme, bu görevde sadece mevcut durumu belgeliyorsun
- Öneri yazma, o bir sonraki görev
- Kod düzeltme, refactor, dosya taşıma yok
```
