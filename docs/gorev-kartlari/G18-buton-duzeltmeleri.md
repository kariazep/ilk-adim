## G18 · Buton düzeltmeleri

**TİP:** Uygulama · **Senin maddin:** 10 · **Bağımlılık:** G04 · **Oturum:** 2

```
GÖREV: docs/audit/04-buton-envanteri.md dosyasındaki sorunlu butonları düzelt.

İKİ AŞAMA
Aşama 1 — Kesin sorunlular (onay gerektirmez):
  - OLU / BOS / TODO: işlevi tamamla. İşlevin ne olması gerektiği belirsizse
    bana sor, tahmin etme.
  - KIRIK_ROTA / TANIMSIZ: doğru hedefe bağla
  - YAKALANMAYAN: hata yakalama ve kullanıcıya hata mesajı ekle
  - GERI_BILDIRIMSIZ: yükleniyor durumu ve devre dışı bırakma ekle
  - ERISILEMEZ: aria-label ekle

Aşama 2 — Kaldırma adayları (onay gerektirir):
  Raporda "ONAY: EVET" yazdıklarımı kaldır. Diğerlerine dokunma.

BUTON STANDARDI — düzeltirken hepsini bu standarda getir
- Etiket eylemi söylesin: "Değişiklikleri kaydet", "Gönder" değil
- Buton adı ile sonuç bildirimi aynı kökten: "Yayınla" → "Yayınlandı"
- İşlem sırasında: devre dışı + dönen gösterge + metin değişmez
- Başarı ve hata durumlarında kullanıcıya görünür geri bildirim
- Geri alınamaz işlemler onay ister; onay penceresinde ne olacağı açıkça yazılı
- Sadece ikon içeren butonlarda aria-label ve tooltip
- Bir ekranda tek birincil (primary) buton
- Dokunma hedefi en az 44x44px

KABUL KRİTERLERİ
- [ ] Raporda "kesin sorunlu" listesindeki her madde çözüldü veya bana soruldu
- [ ] Sadece onayladığım butonlar kaldırıldı
- [ ] Her async butonda hata yakalama var
- [ ] Her uzun işlemde yükleniyor durumu var
- [ ] Sadece ikon içeren her butonda aria-label var
- [ ] npm run build hatasız
- [ ] Elle test listesi güncellendi

YAPMA
- Onaylamadığım butonu kaldırma
- İşlevi belirsiz butona uydurma işlev yazma — sor
- Buton stillerini/tasarımını değiştirme (o G28'de)
- Raporda olmayan butonlara dokunma
```
