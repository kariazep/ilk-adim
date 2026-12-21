## G02 · Menü ve başlık adlandırma önerisi

**TİP:** Keşif · **Senin maddin:** 4, 8 · **Bağımlılık:** G01 · **Oturum:** 1

```
GÖREV: docs/audit/01-bilgi-mimarisi.md dosyasını oku ve menü/başlık yapısı
için yeniden adlandırma + yeniden sıralama önerisi hazırla.
Hiçbir dosyayı DEĞİŞTİRME.

ADLANDIRMA İLKELERİ (öneri üretirken bunlara uy)
- İsmi kullanıcının kontrol ettiği şeyden türet, sistemin nasıl kurulduğundan
  değil. "Bildirim Ayarları" doğru, "Webhook Yapılandırması" yanlış.
- Okul personelinin günlük dilini kullan: "Yoklama", "Veli Görüşmesi",
  "Servis", "Aidat" gibi. Yazılım terimi kullanma.
- Menü adı, o sayfanın H1 başlığıyla birebir aynı olsun.
- Tek kelime yeterse iki kelime kullanma.
- Kısaltma ve İngilizce kelime kullanma.

ADIMLAR
1. Adlandırma önerisi tablosu:
   | Rol | Mevcut ad | Önerilen ad | Gerekçe | Öncelik (yüksek/orta/düşük) |
2. Hiyerarşi önerisi: her rol için önerilen yeni menü ağacını ASCII olarak çiz.
   Sıralamada şu mantığı kullan ve raporda gerekçelendir:
   - Günlük kullanım sıklığı yüksek olan üstte
   - Aynı iş akışına ait olanlar yan yana
   - Kurulum/yapılandırma niteliğindekiler en altta
3. Yeni menü adayları: mevcut bir sayfanın içine sıkışmış ama kendi menüsünü
   hak edecek büyüklükte içerik varsa listele. Her aday için:
   | Şu an nerede | Önerilen yeni menü adı | Hangi ana menü altında | Neden ayrılmalı |
4. Birleştirme/kaldırma adayları: çok az içerik barındıran veya işlevi başka
   menüyle çakışan menüleri listele.
   | Menü | Sorun | Öneri (birleştir/kaldır) | Nereyle birleşsin |
5. Rol bazlı fark tablosu: dört rolün menülerini yan yana koy, hangi rolde
   hangi menünün olduğunu/olmadığını göster. Eksik olması gerekenleri
   ve olması gerekip olmayanları işaretle.

ÇIKTI
docs/audit/02-adlandirma-onerisi.md

KABUL KRİTERLERİ
- [ ] Her öneri için gerekçe yazılı
- [ ] Dört rolün de yeni menü ağacı çizili
- [ ] Yeni menü adayları ve birleştirme adayları ayrı tablolarda
- [ ] Hiçbir kaynak dosya değişmedi

YAPMA
- Kodda hiçbir isim değiştirme
- Kararı benim yerime verme; her öneriyi "öneri" olarak sun
- Tasarım/renk/düzen önerisi yazma, bu görev sadece adlandırma ve hiyerarşi
```
