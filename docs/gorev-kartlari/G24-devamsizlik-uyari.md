## G24 · Devamsızlık uyarı sistemi

**TİP:** Uygulama · **Senin maddin:** 17 · **Bağımlılık:** G20, G22 · **Oturum:** 3-4

```
GÖREV: Devamsızlık eşiklerinde veliye otomatik uyarı gönderen sistem kur.

İSTENEN
5 gün devamsızlıkta SMS, 10 gün devamsızlıkta okul müdürü imzalı resmî yazı.

BAŞLAMADAN ÖNCE BANA SOR — cevap almadan kod yazma:
1. "5 gün" ve "10 gün" ARDIŞIK mı, yoksa TOPLAM mı sayılacak?
2. Sayım hangi dönemde sıfırlanıyor: eğitim-öğretim yılı, dönem, ay?
3. Özürlü devamsızlık (raporlu) sayıma dahil mi?
4. SMS sağlayıcısı olarak ne kullanacağız? (Netgsm, İleti Merkezi, Twilio
   veya başka) Hesap açıldı mı?
5. Resmî yazı e-posta ile mi gönderilecek, yoksa sadece PDF üretilip yönetici
   elden mi verecek?
6. Uyarılar otomatik mi gidecek, yoksa yönetici onayından sonra mı?

ŞEMA
attendance_alert_rules (eşikler kodda sabit OLMAYACAK, ayarlanabilir olacak):
- id, location_id, esik_gun_sayisi, sayim_tipi (ardisik|toplam),
  bildirim_tipi (sms|eposta|resmi_yazi|uygulama_ici),
  sablon_id, aktif, olusturma
Varsayılan olarak iki kural oluştur: 5 gün → SMS, 10 gün → resmî yazı.
Yönetici bunları sistem ayarlarından değiştirebilsin.

attendance_alerts (gönderim kaydı):
- id, student_id, rule_id, tetiklenme_tarihi, devamsizlik_gun_sayisi
- alici_guardian_id, kanal, durum (bekliyor|gonderildi|hata|iptal)
- gonderim_tarihi, saglayici_yanit, hata_mesaji
- olusturulan_belge_url (resmî yazı için)

TEKRAR GÖNDERİM KORUMASI
Aynı öğrenci + aynı kural + aynı dönem için ikinci kez uyarı gönderilmesin.
Bunu veritabanı seviyesinde benzersizlik kısıtıyla (unique constraint) zorla,
sadece kod kontrolüyle yetinme.

ÇALIŞMA MANTIĞI
- Günlük çalışan bir zamanlanmış görev (Supabase pg_cron veya Netlify
  scheduled function)
- Her öğrencinin devamsızlık sayısını hesapla, eşikleri kontrol et
- Eşik aşıldıysa attendance_alerts'e "bekliyor" durumunda kayıt aç
- Yönetici onayı gerekiyorsa onay kuyruğuna düşsün
- Onaylandığında/otomatikse gönderim yapılsın

SMS GÖNDERİMİ — GÜVENLİK
SMS sağlayıcısının API anahtarı ASLA istemci tarafı kodda olmayacak.
Gönderim Supabase Edge Function veya Netlify Function üzerinden yapılsın.
Anahtar ortam değişkeni (environment variable) olarak sunucuda tutulsun.

SMS METNİ
Kısa, tek parça (Türkçe karakterli SMS 70 karakterde bir parçaya sığar,
aşarsa maliyeti artar). Örnek:
"Sayın veli, [Öğrenci Adı] adlı öğrencimiz [X] gün devamsızlık yapmıştır.
Bilginize. [Okul Adı]"
Şablon sistem ayarlarından düzenlenebilir olsun, değişkenler yer tutucu olarak.

RESMÎ YAZI ŞABLONU
- Sabit şablon + değişken yerleştirme kullan, çalışma anında yapay zekâ
  üretimi KULLANMA. Resmî yazı her seferinde aynı ve öngörülebilir olmalı;
  yönetici imzasını atacağı metnin ne olacağını önceden bilmelidir.
- Şablon içeriği: okul antetli üst bilgi, tarih ve sayı, veli/vasi adı ve
  adresi, öğrenci bilgileri, devamsızlık yapılan tarihlerin listesi,
  toplam gün sayısı, mevzuat dayanağı için yer tutucu, okul müdürü adı ve
  imza alanı
- Şablon sistem ayarlarından düzenlenebilir olsun
- PDF olarak üretilsin (G19'daki font ayarları geçerli)
- Üretilen her yazı arşivlensin, kime ne zaman gönderildiği kayıtlı olsun

ARAYÜZ
- Yönetici: "Devamsızlık Uyarıları" ekranı — bekleyen, gönderilen, hatalı
- Eşik ve şablon ayarları sistem ayarlarında
- Öğrenci detayında devamsızlık geçmişi ve gönderilen uyarılar
- Veli panelinde çocuğunun devamsızlık durumu görünsün (uyarıya gerek
  kalmadan veli kendi takip edebilsin)

KABUL KRİTERLERİ
- [ ] 6 soru cevaplandıktan sonra başlandı
- [ ] Eşikler kodda sabit değil, ayarlanabilir
- [ ] Aynı uyarı iki kez gönderilemiyor (veritabanı kısıtı ile)
- [ ] SMS API anahtarı istemci paketinde geçmiyor (build sonrası doğrulandı)
- [ ] Resmî yazı sabit şablondan üretiliyor
- [ ] Her gönderim kaydı arşivde
- [ ] Gönderim hatası durumunda yönetici görebiliyor
- [ ] Test ortamında gerçek numaraya SMS gitmiyor (test modu var)
- [ ] npm run build hatasız

YAPMA
- Eşik değerlerini koda gömme
- SMS anahtarını istemci tarafında tutma
- Resmî yazı metnini çalışma anında yapay zekâya ürettirme
- Onay mekanizması olmadan otomatik resmî yazı gönderme
- Devamsızlık kayıt (yoklama) modülünün mantığına dokunma
```

**Not:** Toplu SMS gönderiminde İYS (İleti Yönetim Sistemi) kaydı ve KVKK açık rıza boyutu var. Hizmetin ifasına yönelik bilgilendirme mesajlarıyla ticari ileti farklı rejimlere tabi. Bu ayrımı sağlayıcını seçmeden önce netleştirmen gerekir; istersen ayrı bir MEVZUAT oturumunda kaynaklarıyla çalışırız.
