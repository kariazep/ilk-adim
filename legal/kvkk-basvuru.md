# KVKK Veri Sorumlusuna Başvuru Formu

## TASLAK v0 — avukat onayı bekliyor (§15.2 kapısı)

> **Bu belge hukuki tavsiye değildir.** "Veri Sorumlusuna Başvuru Usul ve
> Esasları Hakkında Tebliğ" iskeletine göre hazırlanmıştır; nihai metin
> avukat onayından önce kullanılamaz (§15.2 kapısı). Kaynak:
> `teknik-mimari.md` §16 "Veli talebiyle silme + okulun tüm verisini dışa
> aktarma" ve "İlgili Kişinin Hakları" (aydınlatma metni artık ayrı bir dosya
> değil, `legal_texts` tablosunda org başına sürümlü yaşıyor — güncel sürüm
> v2.0-2026-08, tip `kvkk_aydinlatma`, kaynağı
> `supabase/migrations/20260826100000_g31_hukuki_metin_v2.sql`; veli metni
> `/portal/parent/onaylar` ekranından görür).
>
> **Veri Sorumlusu her zaman okuldur** (bu hüküm aydınlatma metninin kendisinde
> de yer alır — aynı `legal_texts` kaydı, yukarıdaki kaynak) — bu
> form doğrudan okula, okulun ilan ettiği iletişim kanalından iletilir.
> Platform (İLK ADIM PORTAL) veri işleyen sıfatıyla okulun talimatıyla
> teknik desteği sağlar (dışa aktarma/silme işlemi — `audit_log('data.exported')`
> / `audit_log('data.deleted')` ile izlenir).

---

## 1. Başvuran Kimlik Bilgileri

| Alan | Bilgi |
|---|---|
| Ad Soyad | |
| T.C. Kimlik No / Yabancı Kimlik No | |
| Çocukla ilişki (veli/vasi/kendisi — personel ise "personel") | |
| Tebligata esas adres | |
| E-posta (varsa, iletişim için) | |
| Telefon (varsa, iletişim için) | |

*Kimlik doğrulaması yapılmadan başvuru işleme alınmaz — sahte talep riski
(başka birinin çocuk verisini talep etmesi) KVKK gereği engellenmelidir.*

## 2. Talep Konusu (birden fazla işaretlenebilir)

- [ ] Kişisel verimin/çocuğumun verisinin işlenip işlenmediğini öğrenmek istiyorum.
- [ ] İşlenen kişisel verilerim hakkında bilgi talep ediyorum.
- [ ] İşlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenmek istiyorum.
- [ ] Yurt içi/yurt dışı aktarıldığı üçüncü kişileri öğrenmek istiyorum.
- [ ] Eksik/yanlış işlenen verilerimin düzeltilmesini istiyorum. *(hangi alan: ______)*
- [ ] Kişisel verilerimin silinmesini/yok edilmesini istiyorum.
- [ ] Verilerimin **tamamının dışa aktarılmasını (taşınabilirlik)** istiyorum.
- [ ] Düzeltme/silme sonrası aktarıldığı üçüncü kişilere bildirilmesini istiyorum.
- [ ] Otomatik sistem analiziyle aleyhime ortaya çıkan bir sonuca itiraz ediyorum. *(açıklama: ______)*
- [ ] Kanuna aykırı işleme nedeniyle uğradığım zararın giderilmesini talep ediyorum. *(açıklama: ______)*
- [ ] Açık rızamı geri çekiyorum. *(hangi rıza kalemi — sağlık/fotoğraf:
  ______; rıza metinleri `legal_texts` tablosunda tip `health_data`/`photo`
  olarak org başına sürümlü — güncel sürüm v2.0-2026-08, kaynağı
  `supabase/migrations/20260826100000_g31_hukuki_metin_v2.sql`)*

## 3. Açıklama

*(Talebin ayrıntısı, varsa ilgili tarih/olay bilgisi — serbest metin)*

```




```

## 4. Talep Edilen Yanıt Yöntemi

- [ ] E-posta ile
- [ ] Kayıtlı adrese posta ile
- [ ] Elden teslim (okuldan randevu alınarak)

## 5. Süre ve İşleyiş (okulun taahhüdü — yasal azami süre)

- Başvuru, okula ulaştığı tarihten itibaren **en geç 30 gün** içinde
  ücretsiz sonuçlandırılır (KVKK m.13 azami süre — işlemin ayrıca bir maliyet
  gerektirmesi halinde Kurulca belirlenen tarifedeki ücret alınabilir).
- Talep reddedilirse **gerekçesi yazılı olarak** başvurana bildirilir; başvuru
  sahibinin **Kişisel Verileri Koruma Kurulu'na şikâyet hakkı** saklıdır.
- Silme/düzeltme talebi kabul edilirse ve veri **üçüncü kişilere
  aktarılmışsa**, durum o üçüncü kişilere de bildirilir (mümkün ve
  orantılı olduğu ölçüde).

## 6. İmza / Onay

| Alan | Bilgi |
|---|---|
| Tarih | |
| İmza (elden başvuruda) / e-posta gönderim onayı | |

---

**Okul içi işleyiş notu (avukat onayına kadar taslak):** başvuru alındığında
okul yöneticisi, platformdan (İLK ADIM PORTAL) teknik destek isteyebilir —
veri dışa aktarma/silme işlemleri `audit_log`'da izlenir, ilgili kaydın
`entity_id`'si bu forma referans olarak eklenir. Personel/veli kimliği
DOĞRULANMADAN hiçbir silme/aktarma işlemi YAPILMAZ.
