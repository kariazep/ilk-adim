## G09 · Güvenlik denetimi

**TİP:** Keşif · **Senin maddin:** 16 · **Oturum:** 2

```
GÖREV: Uygulamayı yayına almadan önce güvenlik denetimi yap.
Hiçbir dosyayı DEĞİŞTİRME. Bulguları önem sırasına göre raporla.

KONTROL ALANLARI

1. SIR YÖNETİMİ
- .env dosyaları git geçmişinde var mı (git log --all --full-history)
- .gitignore doğru mu
- service_role anahtarı istemci (client) tarafı kodda geçiyor mu — GEÇMEMELİ,
  bu anahtar tüm RLS kurallarını atlar
- İstemci paketine (bundle) sızan sır var mı: npm run build sonrası dist/
  içinde anahtar araması yap
- API anahtarları Edge Function/sunucu tarafında mı tutuluyor

2. VERİTABANI ERİŞİM KONTROLÜ
- Her tabloda RLS açık mı (kapalı tablo = herkese açık tablo)
- Politikalar varsayılan-reddet mantığında mı
- `USING (true)` gibi her şeye izin veren politika var mı
- Kiracı (tenant) izolasyonu her politikada var mı
- SECURITY DEFINER fonksiyonlarda search_path sabitlenmiş mi
- View'lerde RLS atlanıyor mu
- Storage bucket politikaları: dosyalar herkese açık mı

3. KİMLİK DOĞRULAMA VE OTURUM
- Parola politikası (minimum uzunluk, sızmış parola kontrolü)
- Giriş denemesi hız sınırı (rate limit) var mı
- Oturum süresi ve yenileme (refresh) davranışı
- Çıkış yapınca oturum gerçekten sonlanıyor mu
- Parola sıfırlama akışında token süresi ve tek kullanımlık olması
- E-posta doğrulama zorunlu mu
- Rol bilgisi nereden geliyor: istemciden mi (GÜVENSİZ) yoksa JWT claim /
  veritabanından mı (GÜVENLİ)

4. YETKİLENDİRME
- Rota koruması sadece arayüzde mi (menüyü gizlemek koruma değildir)
- URL'deki id değiştirilerek başkasının kaydına erişilebiliyor mu (IDOR)
- Yönetici işlemleri sunucu tarafında da doğrulanıyor mu
- Rol yükseltme yolu var mı (kullanıcı kendi rolünü güncelleyebiliyor mu)

5. GİRDİ VE ÇIKTI
- dangerouslySetInnerHTML kullanımı ve temizleme (sanitization)
- Dosya yükleme: tip, boyut, uzantı doğrulaması; içerik tipi kontrolü
- Yüklenen dosyaların çalıştırılabilir olarak sunulma riski
- SQL enjeksiyonu: RPC fonksiyonlarında dinamik SQL
- Excel/CSV formül enjeksiyonu

6. TAŞIMA VE BAŞLIKLAR
- HTTPS zorunlu mu, HSTS var mı
- Netlify başlık yapılandırması: Content-Security-Policy,
  X-Frame-Options, X-Content-Type-Options, Referrer-Policy,
  Permissions-Policy
- CORS ayarları aşırı geniş mi

7. BAĞIMLILIKLAR
- npm audit çıktısı
- Terk edilmiş/güncellenmeyen paketler

8. SIZINTI
- console.log ile kişisel veri yazdırma
- Hata mesajlarında tablo/kolon adı, stack trace
- Kaynak haritası (source map) üretimde yayınlanıyor mu

ADIMLAR
1. Her alanı tara, bulguları tek tabloda topla:
   | # | Önem | Alan | Bulgu | Dosya/konum | Sömürü senaryosu | Önerilen çözüm | Tahmini iş |
2. Önem sıralaması: KRİTİK (veri sızıntısı/yetki atlama mümkün) >
   YÜKSEK > ORTA > DÜŞÜK
3. Ayrı bölüm: "Yayın öncesi zorunlu" — yayına almadan kapatılması şart olanlar.
4. Ayrı bölüm: "Doğrulanamayan" — statik analizle emin olamadıkların ve
   nasıl test edilmeleri gerektiği.

ÇIKTI
docs/audit/09-guvenlik-denetimi.md

KABUL KRİTERLERİ
- [ ] Sekiz alanın hepsi tarandı
- [ ] Her kritik bulguda somut sömürü senaryosu yazılı
- [ ] "Yayın öncesi zorunlu" listesi ayrı
- [ ] Hiçbir kaynak dosya değişmedi

YAPMA
- Hiçbir açığı kapatma, sadece raporla (düzeltme G27'de)
- Bulunan açığı test etmek için gerçek veri üzerinde saldırı denemesi yapma
- Raporda gerçek anahtar/parola değeri yazma, "X dosyasının Y satırında
  anahtar var" demekle yetin
```
