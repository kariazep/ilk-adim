# İLK ADIM PORTAL — Okul Yönetim Sistemi

<p align="center">
  <img src="apps/web/public/favicon.svg" alt="İLK ADIM PORTAL — Okul Yönetim Sistemi" width="96">
</p>

![Durum: geçiş](https://img.shields.io/badge/durum-ge%C3%A7i%C5%9F-F9A825)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-3ECF8E?logo=supabase&logoColor=white)
![Lisans: PolyForm Noncommercial 1.0.0 — kaynağı açık, ticari kullanıma kapalı](https://img.shields.io/badge/lisans-PolyForm%20Noncommercial%201.0.0-555555)

Anaokulu için kayıt, kura, yoklama, aidat ve veli iletişimi kayıtlarını tek panelde toplayan okul yönetim sistemi.

> 🇹🇷 Türkçe · 🇬🇧 [English](README.en.md)

> [!IMPORTANT]
> **Geçiş durumu (2026-12-16):** Ürün, tek okulun tek bilgisayarında çalışan, tek yöneticili bir Windows uygulamasına dönüşüyor ([tasarım](docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md)). Web sürümü 2026-11-11'de yayından kaldırıldı; yayın dosyaları da Y7-8'de depodan söküldü. Kodda yalnız yönetici ekranları var: veli portalı, öğretmen ekranları, muhasebe rolünün ekranları, mesajlaşma, gelişim raporu ve davet kaldırıldı. Uygulama yalnız masaüstü penceresinde (Electron: web teknolojisiyle yazılmış arayüzü Windows'ta kendi penceresinde açan çatı) çalışır; veritabanı aynı bilgisayardadır, giriş ekranı yoktur. Kurucu henüz okullara dağıtılmıyor (Y8). "Web dönemi" işaretli bölümler eski düzeni anlatır; Y8 ve Y10 aşamalarında (geçiş planının sonraki adımları) yeniden yazılacak.

**Bağlayıcı teknik kaynak:** [teknik-mimari.md](teknik-mimari.md) (kod dokümanla çelişirse ya doküman güncellenir ya kod düzeltilir) · **Çalışma kuralları:** [CLAUDE.md](CLAUDE.md)

## Bölümler

- [Nedir ve kimin için](#nedir-ve-kimin-için)
- [Öne çıkanlar](#öne-çıkanlar)
- [Nasıl çalışır](#nasıl-çalışır)
- [Özellikler](#özellikler)
- [Roller ve yetkiler](#roller-ve-yetkiler)
- [Veri güvenliği, KVKK ve GDPR](#veri-güvenliği-kvkk-ve-gdpr)
- [Mimari ve teknoloji](#mimari-ve-teknoloji)
- [Kurulum ve geliştirme](#kurulum-ve-geliştirme)
- [Depo yapısı](#depo-yapısı)
- [Dağıtım ve dallar](#dağıtım-ve-dallar)
- [Yol haritası ve durum](#yol-haritası-ve-durum)
- [Destek ve güvenlik bildirimi](#destek-ve-güvenlik-bildirimi)
- [Katkı ve çalışma kuralları](#katkı-ve-çalışma-kuralları)
- [Lisans](#lisans)
- [Geçmiş](#geçmiş)

## Nedir ve kimin için

İLK ADIM PORTAL, tek bir anaokulunun yönetim işleri için hazırlanan bir okul yönetim sistemidir. Veritabanında tek okul bulunur. Kayıt dönemi, günlük işleyiş, mali işler ve veli iletişimi kayıtları tek yerde yürür.

**Kimler kullanır:** Okulun yönetimi, yani kurucu ve yönetici. Öğretmenler, muhasebe görevlileri ve veliler uygulamaya girmez; onlarla ilgili kayıtları yönetim tutar, velilere verilecek bilgiler yazdırılır ya da metin olarak kopyalanır. Okul tek ya da çok kampüslü olabilir. Teknik bilgi gerekmez: arayüz Türkçedir.

**Kullanım alanları:**

- **Kayıt dönemi:** kura, kayıt belgeleri.
- **Günlük işleyiş:** yoklama, günlük rapor, günlük akış bülteni, sağlık ve ilaç takibi.
- **Mali işler:** aidat, tahsilat ve ödeme belgeleri, gelir-gider.
- **Personel ve servis:** personel kayıtları, vardiya, izin, servis güzergâhları.
- **Veli iletişimi:** görüşme notları, duyuru, takvim, galeri.
- **Yönetim raporları:** yoklama, öğrenci hareketi, finans ve kura özetleri.

> [!NOTE]
> **Ne değildir:** MEB / e-Okul ile resmî bütünleşme yoktur; resmî işlemler ilgili resmî sistemlerde yapılır. Sistemdeki kayıtlar okulun kendi idari kayıtlarıdır. Uygulama velilere ileti göndermez. Çevrim içi ödeme tahsilatı yoktur.

## Öne çıkanlar

- **Veritabanında erişim kontrolü:** Veritabanı, her satır için "bu kullanıcı bunu görebilir mi" sorusunu kendisi yanıtlar (satır bazlı erişim kontrolü, kısaca RLS). Yetkisiz erişimin engellendiğini otomatik testler (pgTAP, veritabanının içinde çalışan test aracı) doğrular.
- **Herkese açık ve doğrulanabilir kura:** Çekimden önce kurallar ve aday listesi kilitlenip kayda geçirilir (taahhüt); rastgelelik, herkese açık bir rastgele sayı hizmeti olan drand'dan alınır. Sonuç, uygulamanın içinde ayrı bir pencerede açılan Sahne ekranında (projeksiyona yansıtılabilir, F11 ile tam ekran) adım adım oynatılır ve PDF tutanak alınır.
- **Veliye çıktı ile bilgi:** Duyuru, günlük akış bülteni ve günlük rapor yazdırılır, PDF olarak kaydedilir ya da metin olarak kopyalanır. Sınıf telefon listesi, boş başvuru formu ve rıza formu yazdırılır.
- **KVKK odaklı tasarım:** KVKK (Kişisel Verilerin Korunması Kanunu) için sürümlü hukuki metinler, rıza kayıtları, saklama süresi ve anonimleştirme, veri dışa aktarma ve değiştirilemez denetim izi ürünün parçasıdır.
- **Sade Türkçe arayüz:** Gündüz / Gece teması vardır; telefonda ve tablette çalışır, klavye ve ekran okuyucuyla kullanılabilir. Ekranlar yükleniyor, boş ve hata durumlarını ayrı ayrı gösterir.
- **Yardım Merkezi:** Uygulamaya gömülü 52 konuluk rehber işlerin nasıl yapılacağını adım adım anlatır; sık sorulanlar ilgili konuyu açar.
- **Dışa ve içe aktarma:** 14 ekranda Excel, CSV ve PDF; okul, çocuk ve personel veri paketleri; Excel ya da CSV ile toplu öğrenci ve personel içe aktarma.
- **Yönetici araçları:** 21 öğeli tek menü, 12 bloklu genel durum panosu, komut kutusu (Ctrl / ⌘ + K), 15 eylemli "Yeni" menüsü, bildirim zili, analitik raporlar ve çok kampüs desteği.

## Nasıl çalışır

```mermaid
flowchart LR
  A["Başvuru<br/>yönetim girişi ve inceleme"] --> B["Kura<br/>herkese açık, doğrulanabilir çekim"]
  B --> C["Kayıt<br/>öğrenci, veli, belgeler, ödeme planı"]
  C --> D["Günlük takip<br/>yoklama, rapor, görüşme notu, aidat"]
  D --> E["Veliye çıktı<br/>yazdır, PDF ya da metni kopyala"]
```

1. **Başvuru:** Başvurular okul yönetimince kaydedilir ve incelenir.
2. **Kura:** Yerleştirme herkese açık kurayla yapılır, sonuç doğrulanabilir.
3. **Kayıt:** Öğrenci kaydı ve ödeme planı oluşturulur, belgeler izlenir.
4. **Günlük takip:** Yoklama, günlük rapor, görüşme notları ve aidat işlenir.
5. **Veliye çıktı:** Duyuru, bülten ve rapor yazdırılır, PDF olarak kaydedilir ya da metni kopyalanır; veliye yönetim iletir.

Kurayı kullanmayan okul ikinci adımı atlayıp doğrudan kayıtla başlayabilir.

## Özellikler

İlk beş grup yönetici menüsünün sırasını izler; ardından her ekranda ortak özellikler gelir.

### Öğrenci Takibi

- **Yoklama:** Günlük yoklama alınır, geçmiş yoklamalar görüntülenir. Devamsızlık Uyarıları sekmesi kurala bağlı uyarıları gösterir ve resmî yazı üretir.
- **Mazeret Kayıtları:** Yoklama'nın bir sekmesidir. Velinin ilettiği mazereti yönetim kaydeder; kayıtlar listelenir ve dışa aktarılır.
- **Günlük Rapor:** Her çocuk için günlük rapor yazılır; rapor "Taslak" ya da "Hazır" olarak saklanır, yazdırılır, PDF olarak kaydedilir ya da metni kopyalanır.
- **Öğrenciler:** Kayıt ve detay sekmeleri, acil durum listesi ve dışa aktarma vardır; çocuğun KVKK veri paketi detay ekranından indirilir. Excel ya da CSV ile toplu içe aktarma dosya başına 2000 satıra kadar çalışır.
- **Veliler:** Veli listesi ve çocuğa bağlama işlemleri bulunur. Okul geneli "diğer kişiler" listesi de buradadır.
- **Sınıflar:** Eğitim yılı seçicisiyle sınıflar listelenir, personel kayıtlarından öğretmen atanır ve sınıfın telefon listesi yazdırılır.
- **Sağlık:** İlaç Kayıtları sekmesinde verilen ilaçlar kaydedilir ve geçmişi listelenir. Sağlık bilgilerinde kan grubu, alerji, kronik hastalık, ilaç, diyet ve acil durum protokolü kaydedilir. Bu bilgiler için ayrı açık rıza gerekir; rıza yoksa sağlık alanları belgelere basılmaz.
- **Evrak:** Okulun belge kataloğu ve dört durumlu belge takibi vardır. EK-1, Öğrenci Bilgi Formu ve sözleşme yazdırılır; toplu tebligat kaydı tutulur.

### İletişim

- **Duyurular:** Şablon kütüphanesi ve hedef kitle seçimi sunar; duyuru yazdırılır, PDF olarak kaydedilir ya da metni kopyalanır.
- **Günlük Akış bültenleri:** Sınıf bazlı, fotoğraflı bültenler "Taslak" ya da "Hazır" olarak saklanır; yazdırılır, PDF olarak kaydedilir ya da metni kopyalanır. Eksik fotoğraf rızası kontrol edilir.
- **Görüşme Notları:** Veliyle yapılan görüşmenin tarihi, kanalı, özeti ve takip günü kaydedilir; takip günü gelen görüşme bildirim zilinde görünür.
- **Galeri:** Sınıfın ya da tek bir öğrencinin fotoğraf ve videoları tutulur, fotoğraf rızası kontrol edilir. Arşiv "Klasöre kaydet" ile bilgisayardaki bir klasöre indirilir.
- **Takvim:** Okul etkinlikleri yönetilir. MEB 2026–27 çalışma takvimi okula aktarılabilir.

### Muhasebe

- **Aidat:** Aidat planları ve çocuk bazlı indirim ya da ek kalemler tanımlanır. Faturalar önizlemeyle üretilir ve durumları izlenir.
- **Tahsilat:** Tahsilat kaydedilir ve makbuz PDF olarak alınır. Aidat satırındaki "Belge ekle" düğmesiyle dekont gibi ödeme belgeleri faturaya eklenir.
- **Gelir-gider:** Defter ve analiz grafikleri dönem seçici, kalem kataloğu ve belge dosyası içerir. Defter Excel'e aktarılır.
- **Hatırlatma:** Gecikmiş ödeme hatırlatması metni elle yazılır; kopyalanır ya da yazdırılır.

### Personel ve Servis

- **Personel:** Personel kayıtları ve vardiya planı tutulur. Excel ya da CSV ile toplu personel içe aktarma yapılır.
- **İzin:** Personelin izin taleplerini yönetim kaydeder ve sonuçlandırır.
- **Servis:** Servis güzergâhları ve şoförler belgeleriyle tutulur, öğrenciler güzergâha atanır.

### Yönetim

- **Başvuru:** Başvuru sihirbazı aile grubu / kardeş bilgisini ve sınıf talebini alır. Velinin elle doldurması için boş başvuru formu yazdırılır.
- **Kura:** Yaş grupları tanımlanır, kurallar kilitlenip taahhüt edilir ve tören yapılır. Sonuç asil, yedek ve doğrudan yerleşen listeleri olarak çıkar.
- **Kura sonrası:** Onay ve kayda dönüştürme, yedek çağırma ve PDF tutanak buradadır. Çekilmiş kura da Sahne penceresinde yeniden oynatılabilir; herkese açık bir tören sayfası yoktur.
- **Şube dağıtımı:** Sihirbaz dengeli bir öneri üretir, elle düzeltmeye izin verir.
- **Raporlar:** Analitik raporlar yoklama, öğrenci hareketi, finans ve kura kartlarını dönem ve kampüs filtresiyle, önceki dönemle karşılaştırarak gösterir. Raporlar Excel'e aktarılır. "Personel ve Sınıf Özeti" ile "Veli ve Aidat Takibi" raporları da buradadır.
- **Ayarlar:** 8 sayfadır: okul bilgileri, kampüsler ve personel ataması (yalnız birden fazla kampüs varsa listelenir), eğitim yılı devri sihirbazı, belge kataloğu ve sözleşme ek maddeleri, KVKK ve Onaylar, günlük akış ayarları, devamsızlık uyarı ayarları ve Hesabım.
- **KVKK ve Onaylar:** Rızalar, yazdırılabilir rıza formu, hukuki metinler, saklama politikası ve velinin ilettiği talepler yönetilir. Okul veri paketi ile işlem ve erişim kayıtlarını yalnız kurucu görür.
- **Hesabım:** Profil, uygulama kilidinin parolası ve tanılama dosyası bulunur.

### Her ekranda ortak

- **Komut kutusu:** Ctrl / ⌘ + K ile sayfa, öğrenci, veli, personel, sınıf ve duyuru aranır.
- **Hızlı erişim:** "Yeni" hızlı eylem menüsü, bildirim zili ve üst çubukta "Bu ekranda yardım" düğmesi bulunur.
- **Bildirim zili:** Bekleyen mazeret, izin ve devamsızlık uyarıları, geciken faturalar, güncellenmesi gereken rızalar, eksik evrak ve takip bekleyen görüşmeler tek yerde görünür.
- **Görünüm:** Gündüz / Gece teması, 320–1280 px arasında duyarlı tasarım, klavye ve ekran okuyucu desteği ("İçeriğe atla" bağlantısı dahil).
- **Dışa aktarma:** Liste ekranlarında tek "Dışa aktar" menüsü Excel, CSV ve PDF üretir.
- **Tutarlılık:** Ekranlar yükleniyor, boş ve hata durumlarını gösterir. Arayüz Türkçedir; metinler tek sözlükten gelir.

## Roller ve yetkiler

Uygulamada tek hesap türü vardır: okulu yöneten hesap. Bu hesap **kurucu** ya da **yönetici** olabilir; ikisi uygulamada aynı ekranları görür. Öğretmen, muhasebe ya da veli hesabı yoktur: bu hesaplara ait veritabanı yolları Y5 aşamasında kaldırıldı. Personel ve veliler okulda yalnız kayıt olarak tutulur. Uygulamanın içinden yeni hesap açılmaz ve davet gönderilmez. Giriş ekranı yoktur: okul, uygulama ilk açıldığında kurulum sihirbazıyla kurulur ve uygulamaya uygulama kilidinin parolasıyla girilir.

| Rol | Ekrandaki adı | Yetki alanı |
|---|---|---|
| `owner` | Kurucu | Okulun tamamı: tüm ekranlar, okul veri paketi, işlem ve erişim kayıtları |
| `admin` | Yönetici | Kurucuyla aynı günlük yetkiler; okul veri paketi ile işlem ve erişim kayıtları dışında |
| `teacher`, `accounting`, `parent` | Öğretmen, Muhasebe, Veli | Hesabı yoktur; bu rol adları yalnız veritabanındaki rol listesinde durur |

**Yetki matrisi (özet):** ✅ tam yetki · — yetki yok

| İşlem | Kurucu | Yönetici |
|---|---|---|
| Okul ayarları, kampüsler, eğitim yılı devri | ✅ | ✅ |
| Öğrenci, veli ve sınıf kayıtları; toplu içe aktarma | ✅ | ✅ |
| Yoklama, mazeret kayıtları, günlük rapor, günlük akış bülteni, galeri | ✅ | ✅ |
| Duyurular, takvim ve görüşme notları | ✅ | ✅ |
| Sağlık bilgileri ve ilaç kayıtları | ✅ | ✅ |
| Evrak takibi ve kayıt belgeleri | ✅ | ✅ |
| Aidat planı, fatura, tahsilat, ödeme belgeleri, hatırlatma ve gelir-gider | ✅ | ✅ |
| Personel, vardiya, izin ve servis yönetimi | ✅ | ✅ |
| Başvuru, kura, şube dağıtımı ve raporlar | ✅ | ✅ |
| KVKK yönetimi: rızalar, hukuki metinler, saklama, veli talepleri, çocuk veri paketi | ✅ | ✅ |
| Okul veri paketi | ✅ | — |
| İşlem ve erişim kayıtları | ✅ | — |

Yetkiler veritabanında satır bazlı erişim kontrolüyle ve sunucudaki işlevlerde zorlanır; uygulamanın kendisinde ayrıca bir yetki katmanı yoktur.

## Veri güvenliği, KVKK ve GDPR

İLK ADIM PORTAL, 6698 sayılı Kişisel Verilerin Korunması Kanunu'nun (KVKK) ve Avrupa Birliği Genel Veri Koruma Tüzüğü'nün (GDPR) temel ilkeleri gözetilerek tasarlanmıştır; aşağıdaki tablo her ilkenin üründeki somut karşılığını verir. Barındırma ve yayınla ilgili ifadeler (HTTPS, güvenlik başlıkları, verinin Frankfurt'ta tutulması, herkese açık sayfalar) **web dönemi** düzenini anlatır — Y7 / Y8'de yeniden yazılır.

| İlke (KVKK m.4 · GDPR m.5) | Üründeki karşılığı |
|---|---|
| Hukuka uygunluk ve şeffaflık | Okul aydınlatma metni ve açık rıza metinleri okul başına sürümlü tutulur; platform aydınlatma metni ve kullanım koşulları herkese açık sayfalarda yayımlanır; girişte onay zorunludur, onay kaydı sürüm, kanal ve tarihle saklanır |
| Açık rıza (özel nitelikli veri) | Sağlık bilgisi ve fotoğraf için ayrı açık rıza; rıza yoksa fotoğraf yüklenemez, sağlık alanları belgelere basılmaz; metin sürümü değişince eski rıza "güncellenmeli" sayılır; rıza formu yazdırılıp veliye imzalatılır ve yeni rızayı yönetim kaydeder |
| Amaçla sınırlılık ve veri minimizasyonu | Uygulamaya yalnız kurucu ve yönetici girer; kimlik numarası listelerde maskelenir ve her açık görüntüleme erişim kaydına yazılır |
| Saklama süresinin sınırlanması | Ayrılan çocuğun verisi okulun belirlediği süre sonunda zamanlanmış işle anonimleştirilir ya da silinir; yerleşmeyen kura başvuruları dönem sonunda anonimleştirilir; kura sonucu herkese açık bir sayfada yayımlanmaz, yalnız uygulama içindeki Sahne penceresinde gösterilir; erişim kayıtlarının saklama süresi tanımlıdır |
| İlgili kişinin hakları (KVKK m.11 · GDPR m.15–20) | Velinin ilettiği silme ve düzeltme taleplerini yönetim kaydeder, sonuçlandırır ve not düşer; çocuğun ve personelin veri paketini yönetim indirip ilgili kişiye verir; okul tüm verisini Excel paketi olarak dışa aktarır; KVKK başvuru formu depoda |
| Bütünlük ve gizlilik | Her okulun verisi veritabanı düzeyinde satır bazlı erişim kontrolüyle ayrılır ve negatif testlerle doğrulanır; iş kuralları sunucuda çalışır; yalnız HTTPS, güvenlik başlıkları ve içerik güvenliği politikası; gizli anahtarlar yalnız sunucuda |
| Hesap verebilirlik | Değiştirilemez işlem kaydı; kişisel veri görüntülemeleri erişim kaydına yazılır; dışa aktarmalar kayda geçer |
| Veri ihlali müdahalesi (KVKK m.12 · GDPR m.33) | Yazılı olay planı: oturumları sonlandır → etkiyi işlem kaydından çıkar → etkilenen okulları ve gerekiyorsa Kişisel Verileri Koruma Kurulu'nu 72 saat içinde bilgilendir |
| Veri yeri ve yurt dışı aktarım | Veritabanı ve dosyalar Avrupa Birliği içinde (Frankfurt) barındırılır |
| Roller | Okul veri sorumlusudur; uygulama okulun bilgisayarında çalışır, veri işleyen üçüncü taraf yoktur (Y3) |

**Çocuk verisi:** Sağlık bilgisi ve fotoğraf için ayrı açık rıza alınır; rıza yoksa fotoğraf yüklenemez ve sağlık alanları belgelere basılmaz.

> [!IMPORTANT]
> Bu bölüm hukuki tavsiye değildir. Hukuki metinler sürümlüdür ve hukukçu incelemesine tabidir; metinler ve sürümler [legal/README.md](legal/README.md) ile uygulama içindeki KVKK ve Onaylar ekranında izlenir.

## Mimari ve teknoloji

Uygulamanın her parçası okulun bilgisayarında çalışır; bulut hizmeti, web sitesi ve barındırma yoktur. Electron'un ana süreci (pencereleri açan, diske erişen Node.js süreci) gömülü PostgreSQL 17 veritabanını, PostgREST'i (veritabanının HTTP arayüzü) ve yerel ağ geçidini başlatır. Arayüz, bulut döneminde yazılmış istemci kodunu değiştirmeden bu ağ geçidiyle konuşur: ağ geçidi istekleri denetler, okumaları PostgREST'e, yazma ve iş kurallarını sunucu programlarına (`supabase/functions`; ana sürecin içinde çalışır) iletir, dosyaları veri kökündeki klasörde saklar. Satır bazlı erişim kontrolü veritabanında ikinci bariyerdir. Ayrıntı: [teknik-mimari.md §21](teknik-mimari.md).

```mermaid
flowchart TB
  W["Pencere — React arayüzü (app://ilkadim/)"]
  W -->|"köprü: window.ilkadim"| A["Ana süreç (Electron)"]
  W -->|"HTTP 127.0.0.1"| G["Yerel ağ geçidi"]
  A --> G
  G -->|"okuma — satır bazlı erişim kontrolü"| R["PostgREST"]
  G -->|"yazma ve iş kuralları"| K["Sunucu programları"]
  G -->|"belge ve fotoğraf"| D[("Veri kökündeki dosya klasörü")]
  R --> P[("PostgreSQL 17 + RLS")]
  K --> P
  K --> DR["drand — kura rastgeleliği (internet varsa)"]
```

Tablodaki kısaltmalar: CI (sürekli entegrasyon) her değişiklikte denetimlerin otomatik çalışması, e2e ise uygulamayı gerçek bir kullanıcı gibi gezen uçtan uca testlerdir.

| Katman | Seçim |
|---|---|
| Arayüz | React 19 · TypeScript (strict) · Vite 8 (Rolldown) · Tailwind CSS 4 (token tabanlı iki tema) · Radix UI · TanStack Query · React Hook Form + zod · React Router 8 · date-fns · lucide-react · sonner · recharts (yalnız analitik parçasında) |
| Masaüstü | Electron 45 · gömülü PostgreSQL 17 + satır bazlı erişim kontrolü (RLS) · PostgREST · yerel ağ geçidi · sunucu programları ana süreçte · gece işlerini ana süreç yürütür · uygulama kilidi |
| Kura rastgeleliği | drand herkese açık rastgelelik işareti ya da salonda üretilen değer + taahhüt zinciri (commit–reveal) |
| Belgeler | pdf-lib (PDF) · exceljs (Excel içe ve dışa aktarma) |
| Paket ve işletim | electron-builder (kullanıcı başına kurulan Windows kurucusu) · GitHub Actions (CI) |
| Test | Vitest + Testing Library · Playwright (Electron penceresinde) · pgTAP |

**Kalite güvencesi:** 293 migration (veritabanı şemasındaki her değişikliği sırayla kaydeden betik), 116 pgTAP test dosyası, 390'ı aşkın web ve 78 masaüstü birim ve bekçi test dosyası (bekçi testleri kuralların bozulmasını yakalar) ve masaüstü penceresinde koşan 24 uçtan uca test dosyası bulunur (2026-12-16). Her değişiklikte CI şu kapıları çalıştırır: lint (kod yazım kuralı denetimi), tip denetimi, sunucu programlarının tip denetimi, testler, build ve pgTAP. Bekçi testleri tasarım sistemini, satır numaralı atıf yasağını ve bulut hizmetlerinin geri gelmemesini (`apps/web/tests/bulut-bekcisi.test.ts`) korur.

## Kurulum ve geliştirme

> [!NOTE]
> Aşağıdaki adımlar geliştirme ortamı içindir; okul bilgisayarına kurulum adımları henüz yoktur (kurucunun dağıtımı Y8'de).

**Gereksinimler:** Node 24, npm ve Git.

```bash
cd apps/web && npm ci                 # bağımlılıklar (kökte package.json YOKTUR)
npm run dev                           # http://localhost:5173 — yalnız /dev/showcase tasarım sayfası için
```

**Tarayıcı kipi kapandı (Y7-7):** arayüz yalnız masaüstü penceresinde, uygulamanın köprüsüyle veriye bağlanır. Giriş ekranı, `apps/web/.env.example` dosyası ve `VITE_*` ortam değişkenleri kaldırıldı. Geliştirme sunucusunda açılan sayfa veriye ulaşamaz ve "Oturum açılamadı" ekranını gösterir; tasarım sayfası `/dev/showcase` köprüsüz de çizilir.

**Kalite kapıları:** `apps/web` içinde `npm run lint` · `npm run typecheck` · `npm run test` · `npm run build`. `apps/desktop` içinde `npm run typecheck` · `npm run lint` · `npx vitest run` · `npm run e2e` (uçtan uca testler masaüstü penceresinde koşar; tarayıcıda koşan web e2e ağacı Y7-7'de kaldırıldı) · `npm run duman` (açılışı uçtan uca dener) · veritabanı testleri (pgTAP) için önce bir kez `npm run pgtap-kur`, sonra `node arac/pgtap-kos.ts`; testler programın kendi PostgreSQL'inde koşar. Giriş yükü bütçesi ve güvenlik başlıkları denetimleri (`check:bundle`, `check:headers`) web sitesiyle birlikte Y7-8'de kaldırıldı.

Geliştirme için ek bir veritabanı sunucusu ya da Supabase komut satırı aracı gerekmez (Y8-7, 2026-12-21).

Yedek alma ve geri yükleme adımları [docs/runbooks/yedek-ve-geri-yukleme.md](docs/runbooks/yedek-ve-geri-yukleme.md) dosyasındadır.

### Masaüstü uygulamasını geliştirme bilgisayarında çalıştırma

Masaüstü uygulamasının kodu `apps/desktop` altındadır (ayrıntı: [apps/desktop/README.md](apps/desktop/README.md)). Arayüz `apps/web`in derlenmiş hâlidir; uygulama bulut hesabı ya da ayrı bir sunucu istemez. Komutlar PowerShell içindir:

```powershell
cd apps/web; npm ci; npm run build            # arayüzü derler (apps/web/dist)
cd ../desktop; npm ci                          # masaüstü bağımlılıkları
npm run indir                                  # PostgreSQL ve PostgREST ikililerini .bin altına indirir ve doğrular
npm run derle                                  # ana süreci ve sunucu programlarını dist altına derler
$env:ILKADIM_VERI = 'C:\IlkAdimGelistirme'     # veri kökü: mutlak, yalnız ASCII harfli bir klasör
node arac/electron-kos.ts .                    # uygulamayı açar
```

**Kurallar:** geliştirme bilgisayarında `ILKADIM_VERI` verilmeden uygulama açılmaz (gerçek veri klasörü `C:\ProgramData\IlkAdim` kendiliğinden oluşmasın diye). Electron yalnız `node arac/electron-kos.ts` ile açılır: ortamda `ELECTRON_RUN_AS_NODE` tanımlıysa Electron pencere yerine düz Node olarak çalışır, başlatıcı bu değişkeni siler. Paketlenmiş `IlkAdim.exe` ve kurucu geliştirme bilgisayarında çalıştırılmaz; yalnız sanal makinede sınanır.

## Depo yapısı

| Dizin | İçerik |
|---|---|
| `apps/web` | React 19 + Vite + Tailwind v4 istemcisi (ürünün tamamı) |
| `apps/desktop` | Masaüstü uygulaması İLK ADIM: Electron ana süreci, gömülü veritabanının süreç denetçileri, yerel ağ geçidi, paket ve sanal makine araçları ([README](apps/desktop/README.md)) |
| `packages/shared` | Ortak TypeScript modülleri (`@shared/*` takma adıyla tüketilir): şemalar, izin matrisi, kura motoru |
| `supabase` | Migration'lar, Edge Function'lar, pgTAP testleri |
| `legal` | KVKK belgeleri (başvuru formu, olay planı); e-posta şablonları (`emails`) Y7-7'de kaldırıldı |
| `docs/superpowers` | Aşama spec'leri ve uygulama planları |
| `docs/audit` | Denetim ve aşama / seri kapanış raporları |
| `docs/plans` | Onaylı uygulama planları |
| `docs/gorev-kartlari` | Görev kartları |
| `docs/runbooks` | Operasyon yordamları (ör. `yedek-ve-geri-yukleme.md`) |
| `.github/workflows` | CI (`saas-ci.yml`; web e2e iş akışı Y7-7'de, yayına alma iş akışı Y8-7'de kaldırıldı) |
| `.claude` | Geliştirme ortamı ayarları ve yardımcı denetim betikleri (ürün kodu değildir) |

Ayrıntılı doküman haritası: [docs/README.md](docs/README.md).

## Dağıtım ve dallar

Repoda yalnız iki dal yaşar: `main` varsayılan daldır, `dev` tek çalışma dalıdır; özellik dalı açılmaz.

**CI** (sürekli entegrasyon: GitHub'ın her gönderimde testleri kendiliğinden koşan hizmeti; `.github/workflows/saas-ci.yml`) `dev` dalına her push'ta ve `dev` ya da `main` dalına açılan her çekme isteğinde (pull request: koda önerilen değişiklik) çalışır; yalnız Markdown değişikliği CI'yı tetiklemez. Birbirini beklemeyen iki iş koşar:

- **web** (Ubuntu, `apps/web` içinde, Node 24): `npm ci` → lint → tip denetimi → sunucu programlarının tip denetimi (Deno) → vitest (başarısızlıkta JSON raporu saklanır) → build.
- **masaustu** (Windows, süre sınırı 120 dakika): önce koşucunun ortamı tek satırda yazılır (kod sayfası, yerleşik Yönetici hesabı olup olmadığı, geçici klasör, Git satır sonu ayarı, işlemci sayısı); saat dilimi ve ekran boyu okul bilgisayarına benzetilir; arayüz derlenir, PostgreSQL ve PostgREST ikilileri indirilip doğrulanır (önbellekte tutulur), pgTAP dosyaları yerine konur. Sonra: tip denetimi → lint → birim testleri → programın kendi PostgreSQL'inde pgTAP → duman (açılış denemesi). pgTAP ve duman önceki adım düşse de koşar; her kapı kendi sonucunu verir.

Masaüstü penceresinde koşan uçtan uca testler CI'da koşmaz (K-Y8-31, 2026-12-21): GitHub'ın Windows koşucusu geliştirme bilgisayarından yaklaşık 2,75 kat yavaştır, testlerle birlikte iş yaklaşık 190 dakika ve 1,9 $ tutardı. Takım lideri bu testlerin tamamını her koşu sonunda geliştirme bilgisayarında koşar.

İş akışı gizli değer kullanmaz; kurallarını `apps/desktop/tests/ci-bekcisi.test.ts` kilitler. Bir koşunun hedef bedeli en çok 1,20 $'dır. Depodaki metin dosyaları her bilgisayarda LF satır sonuyla çıkar (kökteki `.gitattributes`: `* text=auto eol=lf`); böylece koşucu, geliştirme bilgisayarı ve kurucuya giren dosyalar aynı satır sonunu taşır.

**Yayım hattı** (Y8-8, 2026-12-21; `.github/workflows/yayim.yml`, adı `yayim`) kurucuyu GitHub'ın Windows koşucusunda derler ve bu deponun [sürümler sayfasında](https://github.com/kariazep/ilk-adim/releases) **taslak** sürüm olarak açar; taslak okullardaki programlara görünmez, yayımlama düğmesine ("Publish release") yalnız kullanıcı basar. Hat iki durumda koşar: `deneme-<sürüm>` (yeniden denemede `deneme-<sürüm>-<sayı>`) etiketinin push'unda deneme sürümü, `main` dalına push'ta asıl sürüm; etiketteki sürüm `apps/desktop/package.json` sürümüne eşit olmalıdır. Sürümün adı `v<sürüm>`, başlığı `İLK ADIM <sürüm>`dır; `v<sürüm>` etiketi kurucunun derlendiği commit'i gösterir; sürüm notu `apps/desktop/surum-notlari.md` dosyasının `## <sürüm>` bölümünden gelir. Aynı sürüm ikinci kez yüklenmez: `v<sürüm>` yayımlanmışsa hat paketlemeye girmeden, yalnız taslağı varsa yükleme adımında durur; var olana dokunmaz. Hat testleri yeniden koşmaz (aynı commit `dev` push'unda `ci`dan geçmiştir) ve önbellek kullanmaz. Jeton iş akışının kendi jetonudur (`GITHUB_TOKEN`; koşu bitince geçersizdir, saklanan gizli değer yoktur) ve yalnız iki adımda, denetim aracının (`apps/desktop/arac/yayim.ts`) ortamındadır; iş akışının izni `contents: read`dir, `contents: write` yalnız taslağı açan `taslak` işindedir. İki iş akışında da eylemler tam commit özetiyle yazılır. Kurallarını `apps/desktop/tests/yayim-bekcisi.test.ts` kilitler; adım adım kullanım, sonuç satırları ve hata nedenleri: [docs/runbooks/yayimlama.md](docs/runbooks/yayimlama.md).

Web dönemindeki yayına alma iş akışı yoktur (web sitesi 2026-11-11'de kapandı, iş akışı Y8-7'de silindi). Geçiş bitene dek `main` dalına birleştirme yapılmaz; o güne dek hat yalnız deneme etiketleriyle koşar.

## Yol haritası ve durum

**Durum:** Yerel Windows uygulamasına geçiş sürüyor; web sürümü 2026-11-11'de yayından kaldırıldı. Tek yönetici ekranları (Y4), tek yönetici veritabanı (Y5) ve masaüstü çekirdeği (Y6: Electron penceresi, gömülü PostgreSQL ve PostgREST, yerel ağ geçidi, ilk kurulum sihirbazı, uygulama kilidi, disk şifrelemesi denetimi, kullanıcı başına kurucu, sanal makine kabul turu) aşamaları tamamlandı. Y7 aşaması bulut hizmetlerinin kalan işlerini yerel karşılıklarına taşıdı: dosya saklama, sunucu programları, gece işleri ve bekleyen imha, kura Sahne penceresi ve tutanak, tanılama dosyası, Windows oturumu kapanırken veritabanının temiz durması, giriş ekranının ve web yayın dosyalarının sökümü, internet kesikken de çalışan ekranlar. Aşama, kurulu programın temiz bir Windows sanal makinesinde on üç senaryoyla sınanmasıyla 2026-12-16'da tamamlandı. Sıradaki aşama Y8: şifreli yedek, güncelleme ve dağıtım. Kurucu henüz okullara dağıtılmıyor (dağıtım ve güncelleme Y8'de). Mimari: [teknik-mimari.md §21 "Masaüstü çekirdeği"](teknik-mimari.md). Aşamalar [geçiş yol haritasında](docs/superpowers/plans/2026-11-11-yerel-windows-gecisi-ana-yol-haritasi.md) izlenir.

**Açık adım:** Bu belgeye ekran görüntüleri eklenmesi (ayrı iş).

**Web dönemi sürüm planı** (tarihçe; geçiş yol haritasının parçası değildir):

- **v1.2:** Web uygulaması bildirimleri (PWA, yani telefona uygulama gibi eklenen web sitesi, üzerinden anlık bildirim).
- **v1.3:** Çevrim içi ödeme (iyzico), otomatik yenileme ve fatura.
- **v2.0:** Çok şubeli zincirler, karne, markalı sürüm (white-label) ve rol özelleştirme.

Web dönemindeki kural: her sürüm, onu isteyen ödeme yapan bir müşteri olduğunda başlardı.

## Destek ve güvenlik bildirimi

Destek kanalları:

- **Yardım Merkezi:** Uygulamanın içindedir; kurucu ve yönetici kullanır.
- **E-posta:** Uygulamanın hukuki sayfalarında (Aydınlatma Metni ve Kullanım Koşulları) yazılı destek adresi.

- **Hata ve öneri:** Deponun herkese açık kayıtlarında (issue) yeni kayıt açabilirsiniz; gerçek okul verisi eklemeyin.

**Güvenlik açığı bildirimi:** Güvenlik açığını herkese açık kayıtla bildirmeyin; deponun **Security** sekmesindeki özel bildirimi ("Report a vulnerability") kullanın. Ayrıntı: [SECURITY.md](SECURITY.md).

## Katkı ve çalışma kuralları

Katkılarınızı bekliyoruz: hata bildirimi, öneri ve pull request (değişiklik önerisi) herkese açıktır. Nasıl katkı verileceği [CONTRIBUTING.md](CONTRIBUTING.md), güvenlik açığının nasıl bildirileceği [SECURITY.md](SECURITY.md) dosyasındadır.

Depo içi kurallar `CLAUDE.md` ve `teknik-mimari.md` dosyalarındadır; mimaride tek doğru kaynak `teknik-mimari.md`'dir:

- Dallar `dev` ve `main`'dir; commit mesajları Conventional Commits biçimindedir (`feat`, `fix` gibi sabit tür öneki) ve gövdesi Türkçe yazılır.
- Arayüzde tasarım sistemi dışında ham bileşen ve renk kullanılmaz; arayüz metinleri tek sözlükten gelir.
- Yeni tablo, satır bazlı erişim kontrolü ve başka okulun verisine erişimin engellendiğini gösteren negatif test olmadan bitmiş sayılmaz.

**Bakımcı:** depo sahibi (GitHub `kariazep`).

## Lisans

İLK ADIM'ın kaynağı açıktır ve ticari kullanıma kapalıdır: proje [PolyForm Noncommercial 1.0.0](LICENSE) lisansıyla sunulur. Herkes kodu okuyabilir, kullanabilir, değiştirebilir ve paylaşabilir; okullar ve ticari amaç gütmeyen herkes programı ücretsiz kullanır. Program satılamaz ve ticari amaçla kullanılamaz. Lisansın tam metni [LICENSE](LICENSE) dosyasındadır. Üçüncü taraf bağımlılıklar kendi lisanslarına tabidir.

## Geçmiş

Bu repo 2026-07-27'de Firestore tabanlı tek okul uygulamasından çok kiracılı, bulut tabanlı bir hizmete (SaaS) geçti; ayrıntı `teknik-mimari.md` içindedir. Eski uygulama 2026-08-04'te tamamen söküldü: verisi simülasyondu, gerçek kişi verisi taşımıyordu ve kaynağı git geçmişinde durur. 2026-11-11'de web sürümü yayından kaldırıldı ve tek okulun yerel Windows uygulamasına geçiş başladı.
