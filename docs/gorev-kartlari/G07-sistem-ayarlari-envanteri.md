## G07 · Sistem ayarları envanteri

**TİP:** Keşif · **Senin maddin:** 5 · **Bağımlılık:** G01 · **Oturum:** 1

```
GÖREV: Sistem Ayarları modülünün tam envanterini çıkar ve yeniden
yapılandırma önerisi hazırla. Hiçbir dosyayı DEĞİŞTİRME.

TESPİT EDİLEN SORUN (benim gözlemim)
Sayfa aşırı kalabalık, menüler birbirine giriyor, kullanışsız.

ADIMLAR
1. Envanter tablosu — her ayar için bir satır:
   | # | Mevcut sekme/grup | Ayar adı | Ne yapıyor | Veri tipi | Nerede saklanıyor | Kodda kaç yerde okunuyor | Durum |
   "Durum" sütunu: AKTIF (kodda okunuyor) / OLU (hiç okunmuyor) /
   TEKRAR (başka bir ayarla aynı şeyi yapıyor) / KOD_ISI (kullanıcının
   değiştirmemesi gereken teknik ayar)
2. "Kaldırma adayları" bölümü — OLU, TEKRAR ve KOD_ISI olanlar.
   Her biri için: neden kaldırılmalı + kaldırılırsa ne bozulur.
   Bunları soru olarak sun, kararı bana bırak.
3. "Yeni gruplama önerisi" — ayarları az sayıda anlamlı başlık altında topla.
   Şu ilkelere göre grupla:
   - Kullanıcının zihnindeki kategoriye göre, teknik katmana göre değil
   - En sık değiştirilen en üstte
   - Kurulumda bir kez yapılıp bir daha dokunulmayanlar altta veya
     "Gelişmiş" başlığı altında katlanmış (collapsed)
   Format: | Yeni grup adı | İçindeki ayarlar | Grup açıklaması (tek cümle) |
4. "Etkileşim önerileri" bölümü:
   - Ayar içinde arama kutusu gerekli mi
   - Hangi ayarlar anında kaydedilmeli, hangileri "Kaydet" butonu istemeli
   - Hangi ayarlar tehlikeli ve onay ekranı gerektirir
   - Her ayarın altına yazılacak tek cümlelik sade açıklama önerisi
5. ASCII wireframe: önerilen yeni sayfa düzeni.

ÇIKTI
docs/audit/07-sistem-ayarlari.md

KABUL KRİTERLERİ
- [ ] Her ayarın kodda kaç yerde okunduğu sayısal olarak yazılı
- [ ] Kaldırma adayları soru olarak sunuldu
- [ ] Yeni gruplama en fazla 6-7 başlık içeriyor
- [ ] Hiçbir kaynak dosya değişmedi

YAPMA
- Ayar silme, taşıma, yeniden adlandırma
- Yeni ayar ekleme önerisi (bu görev sadeleştirme görevi)
```
