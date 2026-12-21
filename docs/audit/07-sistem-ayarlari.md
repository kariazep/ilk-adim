# 07 · Sistem Ayarları Envanteri (G07)

**Tarih:** 2026-08-09 · **Dal:** `feat/g07-sistem-ayarlari` · **Tip:** Keşif (salt-okunur)
**Girdi raporu:** `docs/audit/01-bilgi-mimarisi.md` (özellikle Bulgu 6.2b/6.3d/6.4-10/6.7e)
**Yöntem:** 5 ayar sayfası + ortak sekme şeridi + API/şema dosyaları elle okundu; her ayarın
kod genelindeki okuma yerleri 8 paralel ajanla (3'erli turlar) grep-kanıtlı sayıldı
(391 araç çağrısı); sayımlar migration tarihçesindeki ezilen (superseded) fonksiyon
tanımlarını DIŞLAR — yalnız canlı tanımlar sayıldı.

**Kaynak dosyalar (gerçeğin tek kaynağı):**

| Yüzey | Dosya |
|---|---|
| Okul Ayarları | `apps/web/src/routes/settings/organization.tsx` + `apps/web/src/features/settings/api.ts` |
| Hesaplar & Davetler | `apps/web/src/routes/settings/members.tsx` + `apps/web/src/features/staff/api.ts` |
| Profilim | `apps/web/src/routes/settings/profile.tsx` |
| Abonelik | `apps/web/src/routes/settings/subscription.tsx` + `apps/web/src/features/subscription/` |
| KVKK & Onaylar | `apps/web/src/routes/settings/privacy.tsx` + `apps/web/src/features/privacy/api.ts` |
| Ortak sekme şeridi | `apps/web/src/features/settings/components/settings-tabs.tsx` |
| Şema/doğrulama | `packages/shared/src/settings.ts` · DB kolonları `supabase/migrations/20260727214711_platform.sql:10-33` |

---

## §0 · Kapsam tespiti: "Sistem Ayarları" tek sayfa değil, dağınık bir aile

Menüdeki **"Sistem Ayarları"** öğesi tek bir sayfaya (`/settings/organization`, H1'i "Okul
Ayarları") gider ve o sayfa aslında KÜÇÜKTÜR (4 form alanı + logo). Görev kartındaki
"sayfa aşırı kalabalık, menüler birbirine giriyor" gözleminin kök nedeni ayar sayısı değil,
**aynı ailenin 5 sayfasının üç bağımsız gezinme mekanizmasına dağılmış olmasıdır**:

1. **Sidebar** ("Okul Yönetimi" kategorisi): Sistem Ayarları · Hesaplar & Davetler ·
   Abonelik · KVKK & Onaylar — 4 ayrı öğe (`nav-items.ts:98,105,108,109`). Profilim YOK.
2. **Topbar kullanıcı menüsü**: Profilim (`topbar.tsx:189`) — sidebar'da karşılığı olmayan tek giriş.
3. **SettingsTabs sekme şeridi**: yalnız Okul / Personel / Profil (`settings-tabs.tsx:27-33`) —
   Abonelik ve KVKK & Onaylar şeritte YOK; o iki sayfaya varınca üstte sekme çubuğu hiç
   çıkmaz, diğer ayarlara geçmek için sidebar'a dönmek gerekir ("ada" sayfalar).

Ek çelişki (G01 6.2b'nin doğrulanması): "Sistem Ayarları" nav öğesi izinsizdir (öğretmen de
görür) ama sayfanın tamamı `org.settings` (owner/admin) kilitlidir — öğretmen tıklayınca
kilit ekranına düşer. `accounting` rolü ise sidebar beyaz-listesi (`sidebar.tsx:61-63`,
`MUHASEBE_YOLLARI`) gereği ayar kategorisini hiç görmez; fiilen erişebildiği tek sayfa
Profilim'dir. Üç ad bir sayfayı işaret eder: menüde "Sistem Ayarları", sekmede "Okul",
H1'de "Okul Ayarları" (G01 6.4/10).

---

## §1 · Envanter tablosu

Sayım kuralı: **"Kodda kaç yerde okunuyor"** = değerin ayar sayfasının KENDİSİ dışında
gösterildiği/karar verdiği yer sayısı (ekran, PDF, guard, RPC/RLS, Edge Function). Formun
kendi kendini doldurması sayılmaz. Parantezli dökümler UI + SQL/EF ayrımını verir.

### A · Okul Ayarları (`/settings/organization` — menü adı "Sistem Ayarları")

| # | Mevcut sekme/grup | Ayar adı | Ne yapıyor | Veri tipi | Nerede saklanıyor | Kodda kaç yerde okunuyor | Durum |
|---|---|---|---|---|---|---|---|
| 1 | Okul Ayarları | Okul adı | Topbar/sidebar başlığı, veli karşılaması, duyuru yazdırma, hatırlatma taslağı, resmî yazı/makbuz PDF'i | metin | `organizations.name` | **9** (+2: kura PDF/doğrulama EF'leri kendi SELECT'iyle = 11) | AKTIF |
| 2 | Okul Ayarları | Şehir | Veli portalı "Okul İletişim" kartında adres satırı | metin | `organizations.city` | **2** | AKTIF |
| 3 | Okul Ayarları | Okul telefonu | Aynı kartta tıklanabilir `tel:` bağlantısı | metin (tel) | `organizations.phone` | **2** | AKTIF |
| 4 | Okul Ayarları | Adres | Aynı kartta adres satırı | metin | `organizations.address` | **2** | AKTIF |
| 5 | Okul Ayarları | Okul logosu | Sidebar logosu, duyuru yazdırma, resmî yazı/makbuz PDF başlığı | görsel (PNG/JPG/WebP ≤2 MB) | `org-logos` bucket + `organizations.logo_url` | **3** | AKTIF |
| 6 | Okul Ayarları (ekranda görünmez) | slug | Hiçbir şey — iki sorguda SELECT edilip taşınıyor, hiçbir yerde render edilmiyor, rotalar id ile çalışıyor | metin (unique) | `organizations.slug` | **0** | OLU |

### B · Hesaplar & Davetler (`/settings/members`)

| # | Mevcut sekme/grup | Ayar adı | Ne yapıyor | Veri tipi | Nerede saklanıyor | Kodda kaç yerde okunuyor | Durum |
|---|---|---|---|---|---|---|---|
| 7 | Üyeler | Üye rolü | Tüm izin sisteminin girdisi: menü görünürlüğü, sayfa kilitleri, RLS/RPC kapıları | enum (owner/admin/teacher/accounting) | `organization_members.role` | **98** (36 UI + 62 SQL/EF)¹ | AKTIF |
| 8 | Üyeler | Üye durumu (aktif/askıda) | Askıdaki üye hiçbir org verisi göremez (örtük erişim geçidi + öğretmen seçicisi filtresi) | enum (active/suspended) | `organization_members.status` | **23** (2 UI + 21 SQL/EF)¹ | AKTIF |
| 9 | Bekleyen Davetler | Personel daveti (e-posta + rol + son geçerlilik + bağlantı) | `/invite/:token` kabul akışını, mükerrer-davet ve koltuk-limiti kontrollerini besler | tablo satırı | `invitations` | **11** (8 alan + 3 token araması) | AKTIF |

¹ SQL/EF sayısı dosya bazlıdır: `current_role()`/`role_can()` ikilisi 59 migration
dosyasında toplam 452 kez çağrılır; her çağrı satırı değil, dosya sayıldı (+3 Edge Function).

### C · Profilim (`/settings/profile`)

| # | Mevcut sekme/grup | Ayar adı | Ne yapıyor | Veri tipi | Nerede saklanıyor | Kodda kaç yerde okunuyor | Durum |
|---|---|---|---|---|---|---|---|
| 10 | Profilim | Ad Soyad | Topbar/sidebar kullanıcı kartı, veli karşılaması, resmî yazı imzası, üye/sınıf/izin/mesaj/galeri/ilaç/gelişim ekranlarında yazar adı, öğretmen→personel aktarma RPC'si | metin (≥3 karakter) | `profiles.full_name` | **13** | AKTIF |
| 11 | Profilim | Telefon (kişisel) | Hiçbir şey — yazılıyor ama `useProfile()` bu alanı dışa vermiyor; hiçbir ekran/RPC okumuyor | metin (tel, opsiyonel) | `profiles.phone` | **0** | OLU |
| 12 | Profilim | E-posta (salt-okunur) | Topbar/sidebar görünen-ad yedeği + davet kabulünde hesap eşleşme kontrolü; kullanıcı DEĞİŞTİREMEZ | metin (salt-okunur) | `auth.users.email` (Supabase Auth) | **3** | KOD_ISI (bilinçli salt-okunur gösterge) |

### D · Abonelik (`/settings/subscription` — tamamı salt-okunur gösterge + tek talep butonu)

Bu ekrandaki hiçbir değer buradan değiştirilemez; yazan tek yüzey platform yöneticisinin
`/admin/organizations` ekranıdır (ayrı rota ağacı, ayrı persona).

| # | Mevcut sekme/grup | Ayar adı | Ne yapıyor | Veri tipi | Nerede saklanıyor | Kodda kaç yerde okunuyor | Durum |
|---|---|---|---|---|---|---|---|
| 13 | Abonelik | Plan adı | Kart başlığı; ayrıca platform-admin tablosu/paket değiştirme | metin | `subscriptions.plan_code` → `plans.name` | **4** | AKTIF (salt-okunur) |
| 14 | Abonelik | Abonelik durumu | Uygulamanın en yaygın kapısı: rota guard'ı, deneme/gecikme şeritleri, 34 canlı RPC'nin "Kapı 2"si, 3 EF, 8 ekranın özellik sorgusu | enum (trialing/active/past_due/cancelled) | `subscriptions.status` | **54** | AKTIF (salt-okunur) |
| 15 | Abonelik | Bitiş tarihi | Süre doldu/deneme bitiyor/yenileme uyarısı hesapları + platform-admin kolonu | tarih | `subscriptions.current_period_end` | **7** | AKTIF (salt-okunur) |
| 16 | Abonelik | Çocuk kullanımı/tavanı | Çocuk ekleme + kura kaydı limit kontrolü (tavan başka HİÇBİR ekranda gösterilmiyor) | sayı (NULL=sınırsız) | `plans.max_children` | **2** | AKTIF (salt-okunur) |
| 17 | Abonelik | Personel kullanımı/tavanı | Personel daveti koltuk-limiti kontrolü | sayı (NULL=sınırsız) | `plans.max_staff` | **1** | AKTIF (salt-okunur) |
| 18 | Abonelik (görünmez) | "Yükseltmek istiyorum" 24 saat kilidi | Butonun tekrar tıklanmasını 24 saat engeller; yalnız bu sayfa okur | zaman damgası | localStorage `subscription-upgrade-requested:<orgId>` | **0** | KOD_ISI |

### E · KVKK & Onaylar (`/settings/privacy`)

| # | Mevcut sekme/grup | Ayar adı | Ne yapıyor | Veri tipi | Nerede saklanıyor | Kodda kaç yerde okunuyor | Durum |
|---|---|---|---|---|---|---|---|
| 19 | Güncel Durum / çocuk başına | Fotoğraf rızası (photo) | Rıza yoksa foto yükleme kapanır: çocuk listesi rozeti, foto bölümü, medya EF'i (403), `set_child_photo` RPC'si, veli KVKK kartı | boolean + tarihçe | `consents` (photo) + `children.photo_consent` (senkron kopya) | **6** | AKTIF |
| 20 | Güncel Durum / çocuk başına | Sağlık verisi rızası (health_data) | Rıza yoksa sağlık alanları kilitli + resmî belgede maskelenir: sağlık kartı/tablo/modal, ilaç sekmesi, 4 RPC (fail-closed), belge gövdesi | boolean + tarihçe | `consents` (health_data) | **13** | AKTIF |
| 21 | Güncel Durum / çocuk başına | KVKK aydınlatma onayı (kvkk_aydinlatma) | YALNIZ rozet gösterimi (veli KVKK kartı) — hiçbir yazma/görünürlük kapısını kilitlemiyor | boolean + tarihçe | `consents` (kvkk_aydinlatma) | **1** | AKTIF (sınırda — işlevsel kapısı yok, §2 S5) |
| 22 | Veli Talepleri | Talep sonucu (işle/reddet + sonuç notu) | Velinin silme/düzeltme talebini kapatır; veli kartındaki "Taleplerim" listesine ve veri paketine düşer | enum + metin | `kvkk_requests` | **5** | AKTIF |

### F · Modülün DIŞINDA yaşayan kullanıcı tercihleri (envanterin tamamlanması için)

| # | Mevcut sekme/grup | Ayar adı | Ne yapıyor | Veri tipi | Nerede saklanıyor | Kodda kaç yerde okunuyor | Durum |
|---|---|---|---|---|---|---|---|
| 23 | Sidebar footer (ayar sayfası yok) | Tema (açık/koyu) | Tüm arayüzün temasını değiştirir; FOUC önlemek için React'ten önce ikinci kez okunur | enum (acik/koyu) | localStorage `anaokulu_tema` | **4** | AKTIF |
| 24 | Topbar menü düğmesi | Masaüstü sidebar gizleme | Sidebar'ı tamamen kapatıp genişliği sıfırlar | boolean | localStorage `anaokulu_sidebar_gizli` | **3** | AKTIF |
| 25 | Sidebar kategori başlıkları | Kategori aç/kapa durumu | Kapalı kategorileri oturumlar arası hatırlar | dizi (kategori id) | localStorage `anaokulu_kapali_kategoriler` | **2** | AKTIF |
| 26 | (görünmez — teknik bağlam) | Aktif okul | Çok kiracılı bağlam anahtarı; 61 tüketici `useOrganization()` üzerinden dolaylı okur | id | localStorage `anaokulu.aktif-org-id` | **61** | KOD_ISI |
| 27 | Veli portalı çocuk seçici | Seçili çocuk | Veli portalındaki 8 kartın hangi çocuğu göstereceğini hatırlar | id | localStorage `anaokulu_veli_secili_cocuk` | **9** | AKTIF |
| 28 | (görünmez — günlük bayrak) | Takvim hatırlatıcı "bugün gösterildi" | Hatırlatıcı modalını günde bir kez açtırır; sekme kapanınca sıfırlanır | bayrak | sessionStorage `takvim-hatirlatici-<gün>` | **1** | KOD_ISI |

### G · DB'de olup HİÇBİR ekranda görünmeyen ayar kolonları (bilgi)

`organizations` ve `profiles` tablolarının tam kolon listesi `platform.sql`'den çıkarıldı;
sonraki migration'larda bu iki tabloya `add column` YOK — liste tamdır. UI'a çıkmayanlar:

| # | Kolon | Kodda kaç yerde okunuyor | Durum | Not |
|---|---|---|---|---|
| 29 | `organizations.timezone` (default `Europe/Istanbul`) | **0** | OLU | grep sıfır isabet; saat dilimi kodda İstanbul-sabit |
| 30 | `profiles.avatar_url` | **0** | OLU | Avatar bileşenleri yalnız baş-harf fallback kullanıyor; yükleme akışı hiç yok |
| 31 | `organizations.status` + plan/süre/özellik yönetimi | 1 (platform-admin ekranı) | AKTIF (modül dışı) | `/admin/organizations` — okul personeli değil platform yöneticisi kullanır; `profiles.is_platform_admin` bayrağının ise hiçbir uygulama-içi yönetim arayüzü yok (yalnız guard okur; atama doğrudan DB'den — bilinçli güvenlik kararı görünümünde) |

**TEKRAR durumu:** Aynı işi yapan İKİ ayar bulunamadı — envanterde TEKRAR satırı yok.
En yakın aday isim düzeyindedir: aynı sayfanın üç adı ("Sistem Ayarları" / "Okul" /
"Okul Ayarları") ve onboarding formunun aynı şemayı paylaşması (aynı depoya yazar — kopya
değil). Ayrıca `children.photo_consent`, `consents(photo)`'nun bilinçli senkron kopyasıdır
(hızlı-erişim kolonu, aynı RPC'de birlikte güncellenir) — ayar tekrarı sayılmadı.

---

## §2 · Kaldırma adayları — kararlar sende, sorular şunlar

> **KARARLAR (kullanıcı, 2026-08-09):**
>
> | Soru | Karar | Doğuracağı iş |
> |---|---|---|
> | S1 slug | **Koddan temizlensin** (kolon durur) | İki SELECT + tip alanları temizliği (`use-organization.tsx`, `features/settings/api.ts`, `features/onboarding/api.ts`) — sonraki karta devreder |
> | S2 Profil telefonu | **Form alanı kalksın** (kolon + mevcut veri durur) | `profile.tsx` form alanı + `profileSchema.phone` + `updateProfile` gövdesi — sonraki karta devreder |
> | S3 timezone kolonu | **Dursun** | İş yok |
> | S4 avatar_url kolonu | **Dursun** | İş yok |
> | S5 KVKK aydınlatma rızası | **KALSIN** (öneri onaylandı) | İş yok |
>
> S1+S2 kod değişikliği bu kartın YAPMA listesinde — ayrı görev kartında uygulanacak.

**S1 — `organizations.slug` (satır 6, OLU):** Hiçbir ekranda gösterilmiyor, hiçbir rota
kullanmıyor; iki sorguda boşuna taşınıyor. Kaldırılırsa (iki SELECT'ten + tip
tanımlarından çıkarılırsa) hiçbir şey bozulmaz; onboarding EF'i üretmeye devam eder, kolon
DB'de durur. Kolonu tamamen silmek ise migration ister ve ileride "okul.ilkadimportal.app"
gibi adres verme fikrini kapatır. **Soru: (a) yalnız koddan temizleyelim mi, (b) kolon da
silinsin mi, (c) hiç dokunmayalım mı?**

**S2 — Profilim → Telefon (satır 11, OLU):** Kullanıcı dolduruyor ama değeri hiçbir ekran,
RPC ya da EF okumuyor — "yazılan ama asla okunmayan" alan. Form alanı kaldırılırsa hiçbir
akış bozulmaz (kolon + mevcut veriler durur); kalırsa kullanıcıya boş bir vaat veriyor.
**Soru: form alanı kaldırılsın mı, yoksa ileride personel-iletişim özelliği planlandığı
için kalsın mı?** (Not: personel telefonları zaten ayrı `staff_members.phone`'da tutuluyor.)

**S3 — `organizations.timezone` (satır 29, OLU kolon):** Kod her yerde İstanbul-sabit
çalışıyor (Aşama 16 seed-TZ dersi dahil); kolonu okuyan tek satır yok. Tek-ülke MVP'de
davranışsal etkisi sıfır. **Soru: kolon dursun mu (ileride çok-ülke ihtimaline karşı,
maliyeti sıfır), yoksa şema hijyeni için silinsin mi?** Önerim: dursun — silmek migration
maliyeti alıp hiçbir kullanıcı değeri üretmez.

**S4 — `profiles.avatar_url` (satır 30, OLU kolon):** Yükleme akışı hiç yazılmamış; tüm
avatarlar baş-harf. Kolon silinirse hiçbir şey bozulmaz; kalırsa maliyeti sıfır. **Soru:
S3 ile aynı — dursun mu, silinsin mi?** (Profil fotoğrafı EKLEMEK yeni-özellik önerisi
olur, bu görevin YAPMA listesinde — o yüzden yalnız kaldır/kal sorusu soruyorum.)

**S5 — KVKK aydınlatma onayı (satır 21, sınırda):** Üç rıza türünden ikisi (photo,
health_data) gerçek kapı; bu tür yalnız rozet. Ama KVKK aydınlatma yükümlülüğünün KANITI
olarak tarihçesiyle birlikte hukuki değer taşıyor. Kaldırılırsa ekran sadeleşir ama kanıt
kaydı üretimi durur. **Soru: kalsın mı?** Önerim: KALSIN — bu bir "işe yaramayan ayar"
değil, "kapısı olmayan kayıt"; kaldırmak KVKK tarafında geri teper.

**S6 — KOD_ISI üçlüsü (satır 18, 26, 28) + E-posta (satır 12):** Üçü zaten hiçbir ayar
ekranında görünmüyor (teknik iç durum) — kaldırılacak bir arayüz yok, işlem gerekmez.
E-posta ise salt-okunur bilgi olarak KALMALI (kullanıcı hangi hesapla girdiğini görür);
tek önerim altındaki açıklamanın korunması. **Bu madde bilgi amaçlı — onay istemiyorum.**

---

## §3 · Yeni gruplama önerisi — tek "Ayarlar" merkezi, 5 başlık

İlke uygulaması: kullanıcının zihnindeki soru "**kim/ne hakkında ayar yapıyorum?**" —
kendim / ekibim / öğrenci izinleri / okulum / param. Teknik katman (hangi tablo, hangi izin
anahtarı) gruplamaya sızmıyor. En sık ellenen üstte; kurulumda-bir-kez olanlar altta.

| Yeni grup adı | İçindeki ayarlar (envanter #) | Grup açıklaması (tek cümle) |
|---|---|---|
| 1 · Hesaplar & Davetler | Üye listesi, rol değiştir, askıya al/aktif et (7, 8) · davet gönder/kopyala/yeniden gönder/iptal (9) | Okulda kimlerin hesabı olduğunu ve kimin ne yapabileceğini buradan yönetirsin. |
| 2 · KVKK & Onaylar | Çocuk başına 3 rıza + tarihçe (19, 20, 21) · veli talepleri (22) | Veli izinlerini kaydeder, geri çekilmeleri ve talepleri buradan sonuçlandırırsın. |
| 3 · Okul Bilgileri | Okul adı, şehir, telefon, adres, logo (1-5) | Okulun kimlik ve iletişim bilgileri; belgelerde ve veli ekranlarında görünür. |
| 4 · Profilim | Ad Soyad (10), telefon (11 — S2 kararına bağlı), e-posta (12), tema (23) | Kendi hesabına ait bilgiler ve görünüm tercihin; yalnız seni etkiler. |
| 5 · Abonelik | Plan, durum, bitiş, kullanım çubukları, yükseltme talebi (13-17) | Paketinin durumu ve kullanım hakların; değişiklik için talep bırakırsın. |

Yerleşim kuralları:

- **Sidebar'da tek öğe:** "Okul Yönetimi" kategorisindeki 4 ayar öğesi → tek **"Ayarlar"**
  öğesi. Sayfa içinde SettingsTabs 5 sekmeye genişler ve İZİNLE SÜZÜLÜR: herkese yalnız
  erişebildiği sekme render edilir (öğretmen/muhasebe yalnız "Profilim", admin 1-2-3-4,
  owner 5/5, veli yalnız "Profilim"). Bu, G01 6.2b'deki "menüde görünen kilitli sayfa"
  çelişkisini ve 6.7e'deki iki-küme sorununu aynı anda kapatır.
- **Topbar "Profilim"** aynı kalır, sadece hedefi birleşik sayfanın Profilim sekmesi olur —
  Profilim böylece sidebar'dan da bulunabilir hale gelir (G01 6.3d kapanır).
- **Tema anahtarı** sidebar footer'ında da KALIR (tek tıkla erişim) — Profilim'deki kopya
  aynı localStorage anahtarını okur; iki yüzey tek depo, tekrar değil.
- **Abonelik/KVKK'nın `SUBSCRIPTION_EXEMPT_PATHS` muafiyeti** aynen korunmalı (süresi
  bitmiş abonelikte bile owner bu iki sekmeye ulaşabilmeli) — birleşik sayfa rotaları
  bugünkü URL'leri koruyabilir (`/settings/*` alt rotaları sekmelere bağlanır), guard
  listesi değişmez.
- Sıralama gerekçesi: davet/rol ve rıza işleri dönem içinde tekrarlanır (üstte); okul
  bilgileri + abonelik kurulumdan sonra nadiren ellenir (altta). Ayrı bir "Gelişmiş"
  başlığına gerek kalmadı — 5 başlık, kartın 6-7 sınırının altında.

---

## §4 · Etkileşim önerileri

**Arama kutusu: GEREKMİYOR.** Modülün tamamı ~22 görünür ayar; 5 sekmeli düzende hiçbir
sekme 9 satırı geçmiyor. Arama, ayar sayısı onlarcayı bulunca değer üretir — burada boş
sonuç ekranı ve bakım maliyeti getirir.

**Anında kayıt / "Kaydet" butonu / onay ekranı ayrımı:**

| Ayar | Önerilen kayıt modeli | Gerekçe |
|---|---|---|
| Okul Bilgileri formu (1-5) | "Kaydet" butonu (mevcut davranış doğru) | Çok alanlı form; yarım yazılmış adres anında kaydedilmemeli |
| Logo yükleme (5) | Anında (dosya seçince) — mevcut davranış doğru | Tek eylem, geri alınabilir (yeniden yükle) |
| Profilim formu (10-11) | "Kaydet" butonu — mevcut davranış doğru | Çok alanlı form |
| Tema / sidebar tercihleri (23-25) | Anında — mevcut davranış doğru | Görsel tercih, anında geri alınabilir |
| Rol değiştir (7) | Anında seçim + **onay ekranı** (mevcut ConfirmDialog doğru) | Yetki genişletme/daraltma — yanlış tık tüm ekranları açar/kapatır |
| Askıya al / aktif et (8) | **Onay ekranı**, askıya alma `danger` tonlu (mevcut doğru) | Kişinin erişimini tümüyle keser |
| Davet iptal (9) | **Onay ekranı** (mevcut doğru) | Bağlantıyı geçersizleştirir |
| Rıza ver / geri çek (19-21) | **Onay ekranı**, geri çekme `danger` tonlu (mevcut doğru) | Hukuki kayıt üretir; geri çekme veli tarafını anında etkiler |
| KVKK talebi işle/reddet (22) | **Onay diyaloğu + zorunlu sonuç notu** (mevcut doğru) | Veliye dönen resmî sonuç |
| "Yükseltmek istiyorum" (D) | Tek tık + 24 saat kilidi (mevcut doğru) | Yalnız talep bırakır, veri değiştirmez |

Tehlikeli işlemlerin TAMAMI bugün zaten ConfirmDialog arkasında — bu başlıkta kod eksiği
bulunmadı; öneriler mevcut davranışın yeni düzende korunması yönünde.

**Her ayarın altına önerilen tek cümlelik açıklamalar** (sade Türkçe, jargonsuz; mevcut
durumda yalnız e-postanın altında açıklama var):

| Ayar | Önerilen açıklama metni |
|---|---|
| Okul adı | "Bu ad menüde, veli ekranlarında ve resmî belgelerde görünür." |
| Şehir / Telefon / Adres | "Veliler bu bilgileri Veli Portalı'ndaki Okul İletişim kartında görür." |
| Okul logosu | "PNG, JPG veya WebP; en fazla 2 MB. Menüde ve belge başlıklarında görünür." |
| Ad Soyad | "Adın menüde, mesajlarda ve hazırladığın belgelerin imza alanında görünür." |
| Telefon (profil — S2'de kalırsa) | "Şimdilik yalnız kayıt amaçlıdır; hiçbir ekranda gösterilmez." |
| E-posta | "Giriş adresindir; değiştirilemez." (mevcut metin korunur) |
| Üye rolü | "Rol, bu kişinin hangi sayfaları görüp neleri değiştirebileceğini belirler." |
| Askıya al | "Askıya alınan kişi okula ait hiçbir sayfayı açamaz; hesabı silinmez." |
| Davet | "Bağlantıyı paylaştığın kişi bu rolle katılır; son geçerlilik tarihi listede yazar." |
| Fotoğraf rızası | "Rıza yoksa bu çocuk için fotoğraf yüklenemez." |
| Sağlık verisi rızası | "Rıza yoksa sağlık bilgisi girilemez ve belgelere yazılmaz." |
| KVKK aydınlatma onayı | "Aydınlatma metninin veliye ulaştığının kaydıdır." |
| Abonelik kartı | "Planını değiştirmek için 'Yükseltmek istiyorum' ile talep bırak; sizinle iletişime geçilir." |
| Tema | "Yalnız senin ekranını etkiler; açık ve koyu arasında geçiş yapar." |

---

## §5 · ASCII wireframe — önerilen "Ayarlar" sayfası

Owner görünümü (5 sekmenin tamamı; örnek içerik: Okul Bilgileri sekmesi):

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ TOPBAR   İlkadım Anaokulu                              [Ayşe Yılmaz ▾]       │
│                                                         ├ Profilim ──────┐   │
│                                                         └ Çıkış Yap      │   │
├────────────────┬─────────────────────────────────────────────────────────┼───┤
│ SIDEBAR        │  Ayarlar                                    (H1 = menü adı) │
│  …             │                                                             │
│  OKUL YÖNETİMİ │  ┌───────────────────┬───────────────┬────────────────┬──────────┬───────────┐
│  ├ Şube Karş.  │  │ Hesaplar&Davetler │ KVKK & Onaylar│ Okul Bilgileri │ Profilim │ Abonelik  │
│  ├ ▸ Ayarlar ◂ │  └───────────────────┴───────────────┴═══════════════─┴──────────┴───────────┘
│  └ AI Asistan  │        (sekmeler izinle süzülür: admin 4, öğretmen/muhasebe/veli yalnız       │
│  …             │         Profilim — kilitli sayfaya giden menü linki KALMAZ)                   │
│  ─────────     │                                                             │
│  [☀/🌙 Tema]   │  ┌─ Okul Bilgileri ──────────────────────────────────────┐  │
│  Ayşe Yılmaz   │  │  (logo)  [Logo Yükle]                                 │  │
│                │  │   PNG, JPG veya WebP; en fazla 2 MB. Menüde ve        │  │
│                │  │   belge başlıklarında görünür.                        │  │
│                │  │                                                       │  │
│                │  │  Okul adı*      [İlkadım Anaokulu            ]        │  │
│                │  │   Bu ad menüde, veli ekranlarında ve resmî            │  │
│                │  │   belgelerde görünür.                                 │  │
│                │  │  Şehir*         [İstanbul                    ]        │  │
│                │  │  Telefon        [0212 …                      ]        │  │
│                │  │  Adres          [                            ]        │  │
│                │  │   Veliler bu bilgileri Okul İletişim kartında görür.  │  │
│                │  │                                                       │  │
│                │  │  [ Kaydet ]                                           │  │
│                │  └───────────────────────────────────────────────────────┘  │
└────────────────┴─────────────────────────────────────────────────────────────┘
```

Öğretmen / muhasebe / veli görünümü (aynı rota, süzülmüş sekmeler):

```
│  Ayarlar                                                    │
│  ┌──────────┐                                               │
│  │ Profilim │   ← görülebilen tek sekme; kilit ekranı,      │
│  └──────────┘     "yetkisiz" boş-durumu ve ölü menü         │
│  Ad Soyad  [........]                    linki tamamen yok  │
│  Tema      (○ Açık  ● Koyu)                                 │
```

Not: wireframe mevcut tasarım sistemi parçalarıyla kurulabilir (PageContainer +
genişletilmiş SettingsTabs + Card/FormField) — yeni bileşen türü gerektirmez; `dark:`
öneki/ham hex gerektiren hiçbir öğe yok.

---

## Kabul kriterleri durumu

- [x] Her ayarın kodda kaç yerde okunduğu sayısal olarak yazılı (§1, 31 satırın tamamında;
      sayım yöntemi ve UI/SQL dökümü tablo altlarında)
- [x] Kaldırma adayları soru olarak sunuldu (§2 — S1-S5 karar bekliyor, S6 bilgi)
- [x] Yeni gruplama en fazla 6-7 başlık içeriyor (§3 — 5 başlık)
- [x] Hiçbir kaynak dosya değişmedi (kapanışta `git status` ile kanıtlandı; görev
      öncesinden gelen `CLAUDE.md` değişikliği ve `docs/gorev-kartlari/` bu görevin dışıdır)

## Kapsam dışı bulgular

1. **"Kapı 2" kopyala-yapıştır dağılımı:** 34 canlı RPC, abonelik-durumu kontrolünü ortak
   bir fonksiyona çekmeden kendi gövdesinde tekrarlıyor; ayrıca `fetchOrgFeatures`
   (`apps/web/src/features/fees/api.ts:450-456`) `subscriptions.status`'u istemciden ham
   sorguyla okuyor ve 8 ekran bunu ayrı ayrı tüketiyor. Davranışsal hata değil, bakım riski.
2. **Tema anahtarı iki dosyada sabit:** `lib/theme.ts:7` + `public/theme-init.js:16` —
   anahtar adı değişirse ikisi birden güncellenmeli (CSP nedeniyle bilinçli, ama kırılgan).
3. **Plan tavanları hiçbir yerde görünmüyor:** `max_children`/`max_staff` yalnız
   `/settings/subscription`'da (owner) görünüyor; limit hatası alan admin/öğretmen tavanı
   hiçbir ekranda göremiyor.
4. **`create_parent_invitation` koltuk sayımı dışı** (bilinçli, migration yorumunda belgeli) —
   davranış doğru; yalnız gelecekteki limit tartışmaları için not.
5. **G01 raporu §3 eskidi:** "muhasebe rolü kodda yok" tespiti G03 Faz 2 ile geçersizleşti
   (`accounting` rolü + 4 izin + sidebar beyaz-listesi canlı) — G01 güncellenmedi (bu
   görevin kapsamı dışı).
