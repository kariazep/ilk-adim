## G04 · Buton envanteri

**TİP:** Keşif · **Senin maddin:** 10 · **Oturum:** 1-2

```
GÖREV: Uygulamadaki tüm butonların envanterini çıkar ve çalışmayanları /
gereksiz olanları tespit et. Hiçbir dosyayı DEĞİŞTİRME.

ÖNEMLİ SINIR
Sen tarayıcıda tıklayamazsın. Bu yüzden iki ayrı çıktı üreteceksin:
(a) statik analizle kesin tespit ettiğin sorunlar,
(b) benim elle test etmem gereken kontrol listesi.
Test edemediğin bir butona "çalışıyor" deme.

KEŞİF ADIMI
<button>, Button bileşeni, IconButton, MenuItem, ve onClick alan tıklanabilir
tüm elemanları tara.

STATİK OLARAK TESPİT EDİLEBİLİR SORUNLAR
- OLU: onClick / handler hiç yok
- BOS: handler var ama gövdesi boş veya sadece console.log
- TODO: handler içinde TODO/FIXME var
- KIRIK_ROTA: yönlendirdiği rota router'da tanımlı değil
- TANIMSIZ: çağırdığı fonksiyon tanımlı değil veya import edilmemiş
- YAKALANMAYAN: async çağrı var ama try/catch veya hata durumu yok
- GERI_BILDIRIMSIZ: uzun süren işlem var ama loading/disabled durumu yok
- CIFT: aynı ekranda aynı işi yapan iki buton
- ERISILEMEZ: aria-label yok ve sadece ikon içeriyor

ADIMLAR
1. Envanter tablosu:
   | # | Ekran | Buton etiketi | Dosya:satır | Handler | Durum | Sorun tipi |
2. "Kesin sorunlu" bölümü: yukarıdaki tiplerden birine giren tüm butonlar,
   önem sırasına göre.
3. "Gereksiz olabilir — karar bekliyor" bölümü. Şu ölçütlere uyanları listele
   ama KALDIRMA ÖNERİSİ VERME, sadece soru sor:
   | Buton | Nerede | Ne yapıyor | Neden şüpheli | Sorum |
   Şüphe ölçütleri: aynı işi menüden de yapılabiliyor, sonucu görünmüyor,
   iki tıkla aynı yere gidiliyor, sadece geliştirme amaçlı görünüyor.
4. "Elle test kontrol listesi" bölümü: benim tarayıcıda tek tek deneyeceğim
   madde listesi. Her madde şu formatta:
   - [ ] [Ekran] → [Buton] tıkla → beklenen: [sonuç]

ÇIKTI
docs/audit/04-buton-envanteri.md

KABUL KRİTERLERİ
- [ ] Dört rolün ekranları tarandı
- [ ] "Gereksiz olabilir" bölümünde her madde SORU olarak yazıldı, karar değil
- [ ] Elle test listesi kopyalanıp kullanılabilir durumda
- [ ] Hiçbir kaynak dosya değişmedi

YAPMA
- Hiçbir butonu silme veya düzeltme
- "Bu buton gereksiz, kaldırdım" deme — karar bana ait
- Tarayıcıda test ettiğini iddia etme
```
