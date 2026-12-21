# İLK ADIM PORTAL — Claude Code Görev Kartları

> **KAPANIŞ ŞERHİ 2026-08-21:** Bu indeks TARİHSEL kalır; kart serisi KAPANDI — G00–G28'in
> tamamı uygulandı ve 2026-08-18'de canlıya çıktı (`main` = `e23707b`), ardından G29–G33 devam
> kartları geldi. §2'de sorulan 9 kararın tamamı kullanıcı tarafından verildi. §3'ün "Test
> altyapısı yok görünüyor" tespiti ARTIK GEÇERSİZDİR: repoda `supabase/tests/` altında pgTAP
> takımı ve `apps/web` altında vitest süiti CI kapısı olarak çalışır. §0'daki "tek kart / tek
> oturum" protokolünün yerini `CLAUDE.md`'deki üç katmanlı orkestrasyon (Fable/Opus/Sonnet)
> aldı. Gövde DEĞİŞMEDİ.
>
> **Not (2026-09-05):** G34 ve sonrası artık bu indekste ayrı satır AÇMIYOR — o işler
> `docs/superpowers/specs`/`plans` + `docs/audit/` üzerinden yürüyor (bkz. MEMORY.md konu
> dosyaları). İstisna: `G46-belge-uretimi.md` ve `G47-lottery-applications-flake.md`,
> henüz spec/plan aşamasına girmemiş bağımsız backlog kartları olarak bu dizinde
> (`docs/gorev-kartlari/`) yaşıyor — ikisi de bu tablonun DIŞINDA.

Bu belge, 21 öneri maddeni Claude Code'a doğrudan yapıştırılabilir 28 göreve dönüştürür.

---

## 0. NASIL KULLANILIR

### Oturum protokolü

| Adım | Ne yapacaksın | Neden |
|---|---|---|
| 1 | VS Code'da Claude Code'u aç, `/clear` yaz | Önceki görevin bağlamı yeni göreve sızmasın |
| 2 | **Tek bir görev kartını** yapıştır | Aynı anda iki kart verirsen ikisini de yarım yapar |
| 3 | Büyük kartlarda `Shift+Tab` ile **Plan Mode**'a geç | Kod yazmadan önce planı görürsün, yanlış yolu baştan kesersin |
| 4 | Planı onayla, çalıştırmasını bekle | — |
| 5 | `npm run build` çıktısını kontrol et | Derleme kırılmışsa hemen görürsün |
| 6 | Tarayıcıda manuel test et | Claude Code butona tıklayamaz, göremediğini varsay |
| 7 | Commit at, sonra `/clear` | Geri dönebileceğin bir nokta oluşur |

**Asla iki kartı aynı oturumda verme.** Bu belgenin en önemli kuralı budur.

### Kart alanlarının anlamı

| Alan | İşlevi |
|---|---|
| **TİP** | `Keşif` = hiç kod değiştirmez, rapor üretir. `Uygulama` = kod değiştirir. |
| **BAĞLAM** | Claude Code'un işe başlamadan bilmesi gereken durum |
| **KEŞİF ADIMI** | Dosya yollarını ben bilmediğim için, ilgili dosyaları önce kendisi bulur |
| **ADIMLAR** | Sıralı iş listesi |
| **KABUL KRİTERLERİ** | Bittiğinde doğrulanabilir maddeler — "tamam mı?" sorusunun cevabı |
| **YAPMA** | Kapsam kaçağını (scope creep) engelleyen açık yasaklar. Claude Code'un en sık ürettiği sorun, istenmeyen dosyaları da "iyileştirmesi"dir. Bu bölüm onu durdurur. |

---

## 1. GÖREV HARİTASI

| Kart | Senin maddin | Konu | Tip | Bağımlılık |
|---|---|---|---|---|
| **G00** | — | CLAUDE.md kalıcı kuralları | Kurulum | — |
| **FAZ 1 — KEŞİF (kod değişmez)** ||||
| G01 | 4, 8 | Bilgi mimarisi envanteri | Keşif | G00 |
| G02 | 4, 8 | Menü/başlık adlandırma önerisi | Keşif | G01 |
| G03 | 4 | Açıklama metinleri envanteri | Keşif | G01 |
| G04 | 10 | Buton envanteri | Keşif | G00 |
| G05 | 7 | Açık/koyu tema görünürlük denetimi | Keşif | G00 |
| G06 | 11 | Yazdırma / PDF / Excel denetimi | Keşif | G00 |
| G07 | 5 | Sistem ayarları envanteri | Keşif | G01 |
| G08 | 15 | KVKK/GDPR veri envanteri | Keşif | G00 |
| G09 | 16 | Güvenlik denetimi | Keşif | G00 |
| G10 | 21 | Frontend tasarım denetimi | Keşif | G01 |
| **FAZ 2 — MEKANİK DÜZELTMELER (düşük risk)** ||||
| G11 | 3, 6, 12 | Etiket ve terminoloji düzeltmeleri | Uygulama | G03 |
| G12 | 13 | Dil seçici düzenlemesi | Uygulama | — |
| G13 | 9 | Uygulama adı, alt başlık, logo | Uygulama | — |
| **FAZ 3 — ARAYÜZ UYGULAMASI** ||||
| G14 | 1 | Rol bazlı giriş ekranı | Uygulama | G09 |
| G15 | 4, 8 | Bilgi mimarisi uygulaması | Uygulama | G02, G03 onayı |
| G16 | 5 | Sistem ayarları yeniden yapılandırma | Uygulama | G07 onayı |
| G17 | 7 | Tema düzeltmeleri | Uygulama | G05 onayı |
| G18 | 10 | Buton düzeltmeleri | Uygulama | G04 onayı |
| G19 | 11 | Çıktı/dışa aktarım düzeltmeleri | Uygulama | G06 onayı |
| **FAZ 4 — VERİ MODELİ VE YENİ ÖZELLİKLER** ||||
| G20 | 19 | Çok lokasyonlu yapı (kampüs) | Uygulama | — (önce yapılmalı) |
| G21 | 2 | Servis şoför yönetimi | Uygulama | G20 |
| G22 | 18 | Vasi / veli ilişki modeli | Uygulama | G20 |
| G23 | 14 | Günlük eğitim akışı bülteni | Uygulama | G20, G22 |
| G24 | 17 | Devamsızlık uyarı sistemi | Uygulama | G20, G22 |
| **FAZ 5 — GÜVENLİK VE UYUM** ||||
| G25 | 20 | İki aşamalı doğrulama (2FA) | Uygulama | G14 |
| G26 | 15 | KVKK/GDPR düzeltmeleri | Uygulama | G08 onayı |
| G27 | 16 | Güvenlik açıklarının kapatılması | Uygulama | G09 onayı |
| **FAZ 6 — TASARIM** ||||
| G28 | 21 | Frontend tasarım uygulaması | Uygulama | G10 onayı, G15 |

### Neden bu sıra?

- **Keşif önce:** G02, G04, G07 gibi kartların çıktısı, uygulama kartlarının girdisidir. Sırayı bozarsan Claude Code kendi uydurduğu isimlerle çalışır.
- **G20 (lokasyon) tüm özelliklerden önce:** Kampüs kavramını sonradan eklemek, o ana kadar yazdığın her tabloya kolon, her sorguya filtre, her RLS politikasına koşul eklemek demektir. Şimdi yaparsan yeni modüller doğrudan doğru şemayla doğar.
- **G22 (vasi) → G23, G24'ten önce:** Bülten ve devamsızlık bildirimi "kime gidecek?" sorusunu sorar. Cevabı veli/vasi ilişki tablosudur. Önce o kurulmalı.
- **Güvenlik en sonda değil, sondan bir önce:** Özellikler eklendikçe yeni yüzey açılır. Ama G09 denetimini erken çalıştır ki kritik bulgu varsa hemen kapatasın.

---

## FAZ 1 — KEŞİF

> Bu fazın tamamı salt okumadır. Hiçbir kart kod değiştirmez. Her kart `docs/audit/` altına bir rapor yazar; sen okur, karar verir, sonra uygulama kartına geçersin.

---

## FAZ 4 — VERİ MODELİ VE YENİ ÖZELLİKLER

> Bu fazdaki her kart veritabanı şemasını değiştirir. Her birinde migration dosyası, RLS politikası ve geri alma planı zorunludur.

---

## 2. SENDEN CEVAP BEKLEYEN KARARLAR

> **Tarihsel not (2026-09-21):** aşağıdaki 9 kararın tamamı verildi ve ilgili kartlar kapandı (G13 marka, G20 lokasyon,
> G22 vasi/veli, G24 devamsızlık, G25 TOTP — `teknik-mimari.md` §14 tablosu, `docs/audit/`). Liste kayıt amaçlı durur;
> güncel açık kalemler `docs/superpowers/plans/2026-09-21-kalan-isler-envanteri-rev2.md` §A/§C.

Bu sorular cevaplanmadan ilgili kartlar başlatılamaz. Claude Code'a vermeden önce netleştir.

| Kart | Karar | Neden şimdi gerekli |
|---|---|---|
| G20 | Kurum → Lokasyon → Şube hiyerarşisi ne olacak? | Şemanın tamamı buna bağlı |
| G20 | Personel birden fazla lokasyonda çalışabilecek mi? | İlişki tablosu gerekip gerekmediğini belirler |
| G22 | Mevcut "veli" kavramı hangi ilişki tipine karşılık gelecek? | Veri taşıma adımı buna göre yazılır |
| G24 | Devamsızlık ardışık mı toplam mı sayılacak? | Hesaplama mantığının tamamı değişir |
| G24 | SMS sağlayıcısı hangisi? | Entegrasyon kodu sağlayıcıya özgüdür |
| G24 | Resmî yazı otomatik mi gidecek, onaylı mı? | Onay kuyruğu gerekip gerekmediğini belirler |
| G25 | 2FA yöntemi TOTP mi SMS mi? | TOTP ücretsiz ve güvenli, SMS maliyetli |
| G25 | Hangi roller için zorunlu? | Veli için zorunlu kılmak destek yükü yaratır |
| G13 | Marka rengi emerald #059669 mi? | Logo ve tema tokenları buna göre kurulur |

---

## 3. GÖRSEL ÖNERİLERİM — kartlara eklemedim, karar senin

Öneri listende olmayan ama bu maddeleri uygularken karşına çıkacak üç konu:

**1. Test altyapısı yok görünüyor.** G26 ve G27'de RLS politikalarını değiştireceksin. Otomatik test olmadan, bir politikayı düzeltirken diğerini bozduğunu ancak kullanıcı şikâyet edince öğrenirsin. En azından erişim izolasyonu için birkaç test yazmak (bir veli başka çocuğun verisini çekmeye çalışsın, hata almalı) bu riski büyük ölçüde kapatır.

**2. Yedekleme ve geri dönüş planı.** Faz 4'teki dört kart da veritabanı şemasını değiştiriyor. Her migration öncesi yedek almadan ilerlemek, tek bir hatalı migration'da veri kaybı demek. Supabase'in otomatik yedeklerinin hangi plana dahil olduğunu ve geri dönüşün nasıl yapıldığını uygulamadan önce öğren.

**3. Test/üretim ayrımı.** G24'te SMS gönderiyorsun. Geliştirme ortamı ile üretim ortamı ayrılmamışsa, test sırasında gerçek velilere SMS gitme riski var. Kartın kabul kriterlerine test modu maddesini koydum ama bunu proje seviyesinde çözmek daha sağlam.

---

## 4. ÖZET KONTROL LİSTESİ

- [ ] G00'ı çalıştır, CLAUDE.md güncellensin
- [ ] Faz 1'in on kartını sırayla çalıştır (kod değişmez)
- [ ] `docs/audit/` altındaki on raporu oku
- [ ] Her raporda uygulanacak maddeleri "ONAY: EVET" olarak işaretle
- [ ] Yukarıdaki 9 kararı ver
- [ ] Faz 2'yi çalıştır (mekanik, düşük risk — ilk somut sonucu burada görürsün)
- [ ] Faz 3'ü çalıştır
- [ ] G20'yi çalıştır (diğer özelliklerden önce)
- [ ] Faz 4'ün kalanını çalıştır
- [ ] Faz 5'i çalıştır
- [ ] Faz 6'yı çalıştır
