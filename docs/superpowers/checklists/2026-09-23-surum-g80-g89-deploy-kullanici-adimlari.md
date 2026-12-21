# Sürüm G80–G89 — deploy kullanıcı adımları (🔒)

> **Durum:** **CANLIDA 2026-09-23 18:11 (Europe/Istanbul).** dev→main PR #130 merge edildi (`7d9e6f4c`, merge commit; 76 commit). Actions `saas-deploy` `35879359088` **ilk denemede YEŞİL** (≈ 3 dk): 17 migration uygulandı (`20260923140000` … `20260924160000`), 24 Edge Function yüklendi (yeni `document-pdf`, 3,6 MB), Netlify canlı (`index-DR7eVfcb.js`). Kimliksiz duman yeşil (§1). Oturumlu duman (§2) 🔒 kullanıcıda.

## §1 Kimliksiz duman (Fable) — YEŞİL (2026-09-23 15:12 UTC)

| Kontrol | Sonuç |
|---|---|
| `/`, `/login`, `/on-kayit`, `/kura/GECERSIZKOD`, `/admin/login` | hepsi 200 |
| `https://xynjhmbloskdjfkeefjc.supabase.co/functions/v1/health` | `{"ok":true,"sha":"7d9e6f4c…"}` [200] |
| `document-pdf` gövdesiz POST (kimlik yok) | 401 `UNAUTHORIZED_NO_AUTH_HEADER` (gateway `verify_jwt`) |
| `manage-fees` `{"action":"save-adjustment"}` kimlik yok | 401 `UNAUTHORIZED_NO_AUTH_HEADER` |
| `trial-emails` `{"action":"send"}` gövdesi, kimlik yok | 401 `{"error":"yetkisiz"}` |

## §2 Oturumlu duman — bu sürümün yenilikleri (🔒 kullanıcı)

Canlıda `https://ilkadimportal.netlify.app` ile, kurucu (owner) hesabıyla girerek. Her madde "görülen davranış"
beklentisidir; sapma varsa ekran görüntüsüyle Fable'a iletin.

1. **Aidat › çocuk detayı › Aidat sekmesi** — "İndirim / ek kalemler" kartında "Ekle" ile %10 kardeş indirimi ve 500 ₺ yemek
   ek kalemi tanımlayın; kart ikisini de listeler ("Her yıl" ya da cari yıl etiketiyle). Muhasebe rolüyle de aynı kart görünür.
2. **Aidat › Fatura üret (`/fees`)** — plan + çocuk + vade seçip "Önizle": tabloda taban / indirim / ek / toplam satırı
   (5.000 taban → 5.000 toplam örneğinde). İndirimi taban tutarından büyük yapıp önizleyince satır "Eksi tutar" ile işaretlenir ve
   "Üret" kilitlenir. Normal önizlemeden sonra "Üret": listede "Kalemli" etiketi; bekleyen ve ödemesiz faturada "Kalemleri düzenle"
   açılır, ek kalemi silince tutar 4.500'e iner; ödemesi olan faturada bu eylem yoktur.
3. **Veli portalı › Aidat kartı** — kalemli faturanın olduğu ayda kalem listesi (aidat · indirim · ek) görünür; kalemsiz eski
   aylarda liste yoktur.
4. **Kayıt formu › Sözleşme (EK-2)** — "Ödeme planı" tablosunda plan satırının altında "İndirim: … (%10)" / "Ek kalem: … (₺500)"
   satırları; yazdırma öncesi formda yalnız "Ek not" alanı kaldı (indirim/yemek/servis alanları yok).
5. **Kayıt formu › "PDF üret ve kaydet"** — tekil formda (EK-1, ÖBF ya da Sözleşme) düğmeye basın: başarı bildirimi + "İndir" ile
   PDF yeni sekmede açılır (Türkçe karakterler, logo, sözleşmede 19 madde + ödeme planı). Toplu baskıda bu düğme YOKTUR. Aynı
   formu ikinci kez üretince "Üretilen belgeler" listesinde tek satır kalır.
6. **Çocuk detayı › Evraklar** — kartın altında "Üretilen belgeler": tür etiketi, tarih, üreten, boyut, İndir. Denetim
   günlüğünde `document.generated` satırı.
7. **Veli portalı › Evraklar** — velinin kendi çocuğu için "Üretilen belgeler" bölümü ve İndir; üreten adı GÖRÜNMEZ. Başka
   çocuğun belgesi görünmez.
8. **Aidat sekmesi › Son tahsilatlar › "Makbuz PDF"** — tahsilat satırından makbuz üretin: makbuz no `MKB-…`, ödeme/kalan
   tutarları, "sistemden üretilmiştir" dipnotu; ikinci tıklama aynı makbuzu açar (yeni satır üretmez). Muhasebe rolü de üretir;
   öğretmen makbuz göremez.
9. **G86–G88 yenilikleri (önceki sürümde yerelde kaldı, bu sürümle canlıda):** komut kutusunda (Ctrl+K) tek sorguyla arama ·
   platform duyurusu yayınlanınca okul ekranında sayfa yenilenmeden şerit · `/reports/analytics` dört blok + Excel · duyuruda
   "Analitik" sekmesi (veli okundu oranı) · içe aktarma şablonunda "Servis" / "Aidat Planı" sütunları + sonuçta velilere toplu
   davet bağlantısı · şube dağıtımı taslağını öğretmenlerle paylaşma + iki taslağı karşılaştırma · `/classes` yıl seçici (geçmiş yıl
   salt-okunur) · yıl devri önizlemesinde açık borç uyarısı.

**Önceki sürümlerin oturumlu duman listeleri hâlâ açık:** `2026-09-22-surum-g75-g79-deploy-kullanici-adimlari.md` §2,
`2026-09-21-surum-g56-g74-deploy-kullanici-adimlari.md` §"Oturumlu duman".

## §3 Kalıcı 🔒 kalemler (bu sürümle değişmedi)

- Veliye e-posta ile PDF gönderimi (A1: Resend + domain + secret'lar): `2026-09-21-g72-u3-kullanici-adimlari.md`.
- Turnstile / PITR / uptime / Sentry token / eski site kapatma: envanter Rev. 2 §A4-A5.
- Hukukçu incelemesi (KVKK / platform metinleri / EK-2 sözleşme): envanter §A3.
