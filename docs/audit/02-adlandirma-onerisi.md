# 02 · Menü ve Başlık Adlandırma Önerisi (G02)

**Tarih:** 2026-08-08 · **Dal:** `feat/g02-adlandirma` · **Tip:** Keşif (salt-okunur)
**Girdi:** `docs/audit/01-bilgi-mimarisi.md` (G01 envanteri) — bu rapordaki tüm "mevcut durum"
bilgisi oradan alınmıştır; kod yeniden taranmamıştır.
**Yöntem:** Öneriler görev kartındaki beş adlandırma ilkesine göre üretildi; taslak, 3 bağımsız
denetçi ajanla (ilke uyumu · kart kapsamı · kaynak sadakati) çapraz kontrol edildi.

> **Önemli:** Bu rapordaki her madde **öneridir** — hiçbir kod, menü adı ya da başlık
> değiştirilmemiştir. Kabul/ret kararı size aittir. Tasarım/renk/düzen konuları bilinçli
> olarak kapsam dışıdır; rapor yalnız adlandırma ve hiyerarşi ile ilgilenir.

**Adlandırma ilkeleri (görev kartından, numaralarıyla):**

1. İsim, kullanıcının kontrol ettiği şeyden türer — sistemin nasıl kurulduğundan değil.
2. Okul personelinin günlük dili kullanılır; yazılım terimi kullanılmaz.
3. Menü adı, sayfanın H1 başlığıyla (sayfanın en üstündeki ana başlık) birebir aynıdır.
4. Tek kelime yeterse iki kelime kullanılmaz.
5. Kısaltma ve İngilizce kelime kullanılmaz.

---

## §1 · Adlandırma önerisi tablosu

**Rol kolonu kısaltmaları yerine tam adlar kullanıldı:** "Personel" = kurucu + yönetici +
öğretmen (kategorili menüyü gören üç rol; veli de sidebar görür ama yalnız tek öğeli hâlini —
G01 §4); "Yönetici" = kurucu + yönetici; "Kurucu" = yalnız kurucu;
"Veli"; "Tümü" = dört rol. G01'deki kural gereği kurucu (owner) ve yönetici (admin) menüleri
iki öğe dışında aynıdır.

**Öncelik lejantı:** **yüksek** = mevcut ad kullanıcıyı yanıltıyor ya da ilkeleri açıkça
ihlal ediyor · **orta** = tutarsızlık/fazlalık var ama yanıltma sınırlı · **düşük** = yalnız
sadeleştirme · **—** = değişiklik önerilmiyor *(kartın üçlü ölçeğine bu raporda bilinçli
eklenen dördüncü değer — değişmeyen öğeler de tabloda görünür kalsın diye)*.

Önerilen ad, İlke 3 gereği **hem menü etiketi hem sayfa H1'i** olarak düşünülmüştür; H1'i
bugün farklı olan satırlarda H1'in de bu ada eşitlenmesi önerinin parçasıdır.

### Üst blok ve kategoriler

| Rol | Mevcut ad | Önerilen ad | Gerekçe | Öncelik |
|---|---|---|---|---|
| Personel | Genel Durum (H1: "Panel") | **Genel Durum** | Menü adı zaten günlük dilde; "Panel" yazılım sözcüğü (İlke 2). Öneri, H1'in menü adına eşitlenmesidir (İlke 3) | yüksek |
| Personel | Öğretmen Portalı | **Öğretmen Odası** | "Portal" günlük okul dilinde yaşamayan yazılım terimi (İlke 2); "öğretmen odası" okulun günlük dilinden. Alternatif: yalnız öğretmen menüsünde "Sınıflarım" (panodaki "Sınıflarım Bugün" diliyle uyumlu) — ama tek ad sadeliği bozulur | orta |
| Personel | Veli Portalı & Durum | *(personel menüsünden kaldırma adayı — §4/4)* | Veli bağı olmayan personel bu sayfada yalnız boş durum görür (G01 Bulgu 6.2-b); ad düzeltmek sorunu çözmez | orta |
| Veli | Veli Portalı & Durum | **Anasayfa** | Velinin tek sayfası bir "portal durumu" değil, günlük giriş noktası; "& Durum" eki anlamsız. Sayfadaki karşılama H1'i ("Hoş Geldiniz, ‹ad›") korunacaksa İlke 3'e bilinçli istisna olarak not düşülmeli — karar sizin | orta |
| Personel | KAYIT & YERLEŞTİRME *(kategori)* | **KAYIT** | Tek kelime yeter (İlke 4): §2 hiyerarşisinde Öğrenciler/Sınıflar başka kümeye taşınınca kategoride dönemsel işler (Başvurular, Kura) kalıyor | orta |
| Personel | ÖĞRENCİ İZLEME *(kategori)* | **ÖĞRENCİ TAKİBİ** | "İzleme" mesafeli/sistem dili; okulun günlük sözcüğü "takip" (İlke 2) | düşük |
| Personel | FİNANS & MUHASEBE *(kategori)* | **MUHASEBE** | Tek kelime (İlke 4); "finans" günlük okul dilinde yok (İlke 2). Ayrıca çift ad, arkasında ayrı bir rol varmış izlenimi veriyor (G01 Bulgu 6.7a) | orta |
| Personel | PERSONEL & SERVİS *(kategori)* | *(değişiklik önerilmez)* | İki ayrı alanı (çalışanlar + servis) dürüstçe adlandırıyor; tek kelime kapsamı daraltırdı | — |
| Personel | İLETİŞİM & TAKVİM *(kategori)* | **İLETİŞİM** | Tek kelime (İlke 4); takvim de duyuru/mesaj gibi okul-veli iletişim ailesinin parçası | düşük |
| Personel | OKUL YÖNETİMİ *(kategori)* | **AYARLAR** | Kategorinin içeriği ayar sayfaları; "kurulum niteliğindekiler en altta" kuralını adıyla da taşır; tek kelime (İlke 4) | orta |

### Menü öğeleri (mevcut sidebar sırasıyla)

| Rol | Mevcut ad | Önerilen ad | Gerekçe | Öncelik |
|---|---|---|---|---|
| Yönetici | Başvurular & Bekleme (H1: "Başvurular") | **Başvurular** | H1 zaten böyle; bekleme listesi sayfa içi bir kavram (İlke 3, 4) | orta |
| Personel | Öğrenci Kayıt (H1: "Öğrenciler") | **Öğrenciler** | Sayfa bir öğrenci listesi; "kayıt" bir eylem çağrışımı yapıyor ve yanıltıyor (İlke 1); H1 zaten "Öğrenciler" | yüksek |
| Yönetici | Kura & Sınıf Dağıtımı (H1: "Kura Çekimi") | **Kura** | Tek kelime yeter (İlke 4); okul dilinde "kura" (İlke 2); H1 de "Kura" olur | orta |
| Personel | Şube & Öğretmenler (H1: "Sınıflar") | **Sınıflar** | Sayfanın tüm dili "sınıf"; menü adı H1'den tamamen farklı (G01 Bulgu 6.4/3) | yüksek |
| Personel | Evrak Takibi | **Evrak** | Tek kelime yeter (İlke 4); günlük dilde "evraklar hazır mı?" denir | düşük |
| Personel | Sağlık & Özel Durum | **Sağlık** | Tek kelime (İlke 4); özel durumlar sağlık dosyasının parçası. Ayrımın menüde görünür kalması isteniyorsa mevcut ad korunabilir — karar sizin | düşük |
| Personel | Yoklama | *(değişiklik önerilmez)* | Tek kelime, günlük dil, H1 birebir — ilkelerin örnek uygulaması | — |
| Personel | Günlük Rapor (H1: "Günlük Rapor Yazma") | **Günlük Rapor** | Menü adı doğru; H1'deki "Yazma" eylem eki kaldırılarak eşitlenir (İlke 3) | düşük |
| Personel | Aidat Yönetimi (H1: "Faturalar") | **Aidatlar** | Okulun günlük sözcüğü "aidat" (görev kartındaki örneklerden); "fatura" ticari terim, "yönetimi" sistem dili (İlke 1, 2); H1 de "Aidatlar" olur | yüksek |
| Personel | Gelir-Gider Analizi | **Gelir-Gider** | "Analiz" teknik söz (İlke 2); sayfanın işi gelir-gider dökümü | düşük |
| Personel | Manuel Hatırlatma Gönder (H1: "Manuel Hatırlatma") | **Hatırlatmalar** | "Manuel" günlük okul dilinde yaşamayan teknik söz (İlke 2); §4/1'deki birleştirmeyle manuel/otomatik ayrımı menüden kalkar, tek öğe kalır | orta |
| Personel | Otomatik Hatırlatma Kuralları | *(birleştirme adayı — §4/2)* | Gerçek sayfası yok, "Yakında" yer tutucusu (G01 Bulgu 6.1); "Hatırlatmalar" içinde "Kurallar" sekmesi olması önerilir | orta |
| Personel | Personel & Vardiya | **Personel** | Tek kelime yeter (İlke 4); vardiya sayfa içi bir bölüm | düşük |
| Personel | İzin Yönetimi | **İzinler** | "Yönetimi" sistem dili (İlke 1, 2 — "Aidat Yönetimi" satırıyla aynı kalıp); kullanıcının kontrol ettiği şey izinler — talep eder, onaylar | düşük |
| Personel | Servis & Taşıma | **Servis** | Günlük dil tam olarak "servis" (görev kartındaki örneklerden, İlke 2, 4); "taşıma" fazlalık | orta |
| Personel | Duyurular & İletişim (H1: "Duyurular") | **Duyurular** | H1 zaten böyle; "& İletişim" eki öğenin değil kategorinin işi (İlke 3, 4) | orta |
| Yönetici | Mesaj Merkezi | **Mesajlar** | "Merkez" sistem kavramı (İlke 2). Aynı kavram bugün üç rolde üç ad taşıyor: "Mesaj Merkezi" / öğretmende "Mesajlar" sekmesi / velide "Mesajlar Kartı" (G01 Bulgu 6.7b) — tek ad "Mesajlar" her yüzeyde kullanılmalı | yüksek |
| Personel | Eğitim Takvimi | **Takvim** | Okul bağlamında tek kelime yeter (İlke 4) | düşük |
| Personel | Şube Karşılaştırma | *(kaldırma adayı — §4/3)* | Yer tutucu sayfa (G01 Bulgu 6.1). Özellik gerçek içerikle geldiğinde tek kelimelik "Şubeler" adı önerilir | düşük |
| Personel | Sistem Ayarları (H1: "Okul Ayarları") | **Okul Ayarları** | İlke 1'in ders kitabı örneği: kullanıcı okulunu ayarlıyor, sistemi değil (kartta "Bildirim Ayarları ✓ / Webhook Yapılandırması ✗" örneğinin birebir karşılığı); H1 zaten böyle | yüksek |
| Yönetici | Hesaplar & Davetler | *(değişiklik önerilmez)* | H1 birebir. Not: "hesap" sözcüğü muhasebe çağrışımı yapıyorsa alternatif "Giriş Hesapları"; ayrıca "Personel" sayfasıyla kavram ayrımı için §4/6'ya bakınız | düşük |
| Yönetici | AI Asistan | **Asistan** | "AI" hem kısaltma hem İngilizce — İlke 5'in çift ihlali; tek kelime yeter (İlke 4). Açılım gerekirse "Yapay Zekâ" sayfa içi açıklamada kullanılabilir, menü adında değil | yüksek |
| Kurucu | Abonelik | *(değişiklik önerilmez)* | Tek kelime, günlük dil, H1 birebir | — |
| Kurucu | KVKK & Onaylar | *(değişiklik önerilmez — bilinçli istisna)* | "KVKK" kısaltma yasağına (İlke 5) takılır; ama resmî ve velilerin okuldan tanıdığı yerleşik ad — açılımı yazmak anlaşılırlığı düşürür. Tam uyum isterseniz "Kişisel Veriler & Onaylar" | düşük |
| Tümü | Profil *(topbar)* / Profilim *(H1)* / Profil *(ayarlar sekmesi)* | **Profilim** | Aynı sayfa üç yüzeyde iki ad taşıyor (G01 Bulgu 6.4/12); tek ad seçilmeli (İlke 3). "Profilim", uygulamanın sen-diliyle ("Okulunu Kur", "Şifremi Unuttum") uyumlu | düşük |
| Tümü | Çıkış Yap | *(değişiklik önerilmez)* | Eylem düğmesi, sayfa değil; H1 eşleşmesi aranmaz | — |

**Kapsam notları:**

- Giriş/kayıt gibi akış sayfalarının başlıkları (Giriş Yap, Okul Hesabı Aç, Şifremi Unuttum,
  Okulunu Kur…) ilkelerle uyumlu bulundu; öneri çıkarılmadı.
- "Showcase (dev)" bağlantısı İngilizce ad taşır ama yalnız geliştirici derlemesinde görünür
  (G01 §5.5) — son kullanıcı yüzeyi olmadığı için kapsam dışı bırakıldı.
- H1'i hiç olmayan sayfalar (G01 Bulgu 6.5b) adlandırma değil yapı sorunudur; bu görevin
  kapsamı dışında, ileriki bir göreve not.
- **İlke 5 ölçütü şöyle uygulandı:** yalnız gerçekten İngilizce sözcükler ve kısaltmalar
  ("AI", "KVKK") İlke 5 sayıldı. Yabancı kökenli ama TDK'de yer alan ve günlük dilde yaşayan
  sözcükler ("servis", "galeri", "asistan", "abonelik") ihlal sayılmadı; "portal" ve "manuel"
  ise günlük okul dilinde yaşamadıkları için İlke 2 (yazılım/teknik dil) altında ele alındı.
- **G01 etiket notu:** G01'in rol tablolarında "Bulgu 6.2c" olarak anılan boş-durum bulgusu,
  §6.2'nin kendi listesinde "b)" maddesidir. Bu rapor fiili etiketi ("6.2-b") kullanır;
  G01'deki numaralandırma tutarsızlığı kaynak dosya değiştirilemeyeceği için kapsam dışı
  bulgu olarak ayrıca raporlanmıştır.

---

## §2 · Hiyerarşi önerisi

**Sıralama mantığı** (görev kartındaki üç kural + uygulanışı):

1. **Günlük kullanım sıklığı yüksek olan üstte:** Her sabah yoklama alınır, her gün rapor
   yazılır, mesajlar günlük akar → "Öğrenci Takibi" ve "İletişim" kümeleri en üstte.
   Muhasebe işleri aylık döngülü → ortada. Başvuru/kura yılda bir dönem yoğundur → alta
   yakın. *(Not: kayıt döneminde bu küme geçici olarak yukarı taşınabilir; bu bir ürün
   kararıdır, size bırakıldı.)*
2. **Aynı iş akışına ait olanlar yan yana:** Öğrenciyle ilgili her şey (yoklama, rapor,
   liste, sınıf, sağlık, evrak) tek kümede; para işleri tek kümede; çalışan işleri tek
   kümede. Bugünkü yapıda öğrenci listesi "Kayıt" altında, günlük takip başka kümededir —
   öneri bunları birleştirir.
3. **Kurulum/yapılandırma en altta:** "Ayarlar" kümesi (okul ayarları, hesaplar, abonelik,
   onaylar) her rolde en sonda.

Ağaçlarda önerilen adlar kullanıldı; köşeli parantezler davranış notudur. "◇" işareti,
§3'teki adaylardan gelen (bugün menüde olmayan) öğeleri gösterir — kabul edilmezlerse o
satır ağaçtan düşer, kalanı geçerliliğini korur.

**Ad tekrarı notu:** "Ayarlar → Okul Ayarları" ve "Personel & Servis → Personel"
dallanmalarındaki üst-alt ad benzerliği bilinçlidir: İlke 3 gereği öğe adı aynı zamanda
sayfanın H1'i olur ve tek başına da anlamlı kalmalıdır — "Genel" gibi yalnız kategori
bağlamında anlaşılan bir sayfa başlığı bu yüzden tercih edilmedi.

### Yönetici (kurucu + yönetici)

```
İLK ADIM PORTAL — önerilen menü
├─ Genel Durum ························ /
├─ Asistan ···························· /assistant
├─ ÖĞRENCİ TAKİBİ
│  ├─ Yoklama ························· /attendance
│  ├─ Günlük Rapor ···················· /reports/new
│  ├─ Öğrenciler ······················ /children
│  ├─ Sınıflar ························ /classes
│  ├─ Sağlık ·························· /health
│  └─ Evrak ··························· /documents
├─ İLETİŞİM
│  ├─ Mesajlar ························ /messages              [salt-okunur akış]
│  ├─ Duyurular ······················· /announcements
│  └─ Takvim ·························· /calendar
├─ MUHASEBE
│  ├─ Aidatlar ························ /fees
│  ├─ Hatırlatmalar ··················· /reminders/manual      [Kurallar ile birleşik — §4/1]
│  └─ Gelir-Gider ····················· /finance/analytics
├─ PERSONEL & SERVİS
│  ├─ Personel ························ /staff
│  ├─ Öğretmen Odası ·················· /portal/teacher        [gözetim; salt-okunur]
│  ├─ İzinler ························· /leave
│  └─ Servis ·························· /transport
├─ KAYIT
│  ├─ Başvurular ······················ /lottery/applications
│  └─ Kura ···························· /lottery/draw
└─ AYARLAR
   ├─ Okul Ayarları ··················· /settings/organization
   ├─ Hesaplar & Davetler ············· /settings/members
   ├─ Abonelik ························ /settings/subscription [yalnız kurucu]
   └─ KVKK & Onaylar ·················· /settings/privacy      [yalnız kurucu]

Topbar: ‹kullanıcı adı› ▾ → Profilim (/settings/profile) · Çıkış Yap
```

Bu ağaçta bugüne göre değişenler ve gerekçeleri:

- **Yoklama + Günlük Rapor en üst kümeye, kümenin başına** taşındı — günün ilk işleri (kural 1).
- **Öğrenciler ve Sınıflar** kayıt kümesinden öğrenci kümesine taşındı — öğrenci dosyasına
  bakan biri yoklamayla/sağlıkla aynı akıştadır; başvuru-kura ise dönemseldir (kural 2).
- **Asistan** üst bloğa alındı — kategoriye ait olmayan, her an başvurulan bir araç; bugünkü
  yeri (ayarlar arası) kullanım niteliğiyle uyuşmuyor.
- **Öğretmen Odası** yönetici için "Personel & Servis" altına taşındı — yöneticinin buradaki
  işi gözetimdir, günlük çalışma değil; öğretmen ağacında ise en üsttedir (rol başına sıklık
  farkı, kural 1).
- **Veli Portalı & Durum ve Şube Karşılaştırma** ağaçtan çıkarıldı (§4/3, §4/4).
- **Kayıt** kümesi alta indi (dönemsellik), **Ayarlar** en altta sabitlendi (kural 3).

### Öğretmen

```
İLK ADIM PORTAL — önerilen menü
├─ Genel Durum ························ /
├─ Öğretmen Odası ····················· /portal/teacher        [günlük ana çalışma alanı]
├─ ÖĞRENCİ TAKİBİ
│  ├─ Yoklama ························· /attendance
│  ├─ Günlük Rapor ···················· /reports/new
│  ├─ Öğrenciler ······················ /children              [salt-okunur: ekleme yok]
│  ├─ Sınıflar ························ /classes               [salt-okunur]
│  ├─ Sağlık ·························· /health
│  ├─ ◇ İlaç Takibi ··················· (§3/3 — bugün Öğretmen Odası sekmesi)
│  ├─ ◇ Gelişim ······················· (§3/4 — bugün Öğretmen Odası sekmesi)
│  └─ Evrak ··························· /documents
├─ İLETİŞİM
│  ├─ ◇ Mesajlar ······················ (§3/1 — bugün Öğretmen Odası sekmesi)
│  ├─ ◇ Galeri ························ (§3/2 — bugün Öğretmen Odası sekmesi)
│  ├─ Duyurular ······················· /announcements
│  └─ Takvim ·························· /calendar              [salt-okunur]
└─ PERSONEL & SERVİS
   ├─ İzinler ························· /leave                 [yalnız kendi talebi]
   ├─ Personel ························ /staff                 [salt-okunur]
   └─ Servis ·························· /transport             [salt-okunur]

Topbar: ‹kullanıcı adı› ▾ → Profilim · Çıkış Yap

Öğretmen menüsünden ÇIKARILMASI önerilenler (bugün görünüyor):
Aidatlar · Gelir-Gider · Hatırlatmalar · Okul Ayarları  → sayfaları öğretmene tamamen
kilitli, tıklayınca "yetkisiz" ekranı (G01 Bulgu 6.2 — işlevsel ölü bağlantı)
Şube Karşılaştırma → yer tutucu (§4/3) · Veli Portalı & Durum → boş durum (§4/4)
```

Gerekçe: Öğretmenin günü Öğretmen Odası + yoklama + rapor üçgeninde geçer → ilk üç sıra.
◇'lu satırlar kabul edilirse Öğretmen Odası sekme yükünden kurtulur; edilmezse öğretmen bu
işlevlere bugünkü gibi Öğretmen Odası içinden erişmeye devam eder, ağacın kalanı değişmez.

### Muhasebe (koşullu — bu rol bugün kodda yok)

G01 §3 ve Bulgu 6.7a: "muhasebe" rolü uygulamada tanımlı değildir; finans yetkileri
kurucu/yöneticiye gömülüdür. Rolün açılıp açılmayacağı **sizin kararınızdır** — aşağıdaki
ağaç yalnız "rol tanımlanırsa" senaryosunun önerisidir:

```
İLK ADIM PORTAL — önerilen menü (muhasebe rolü TANIMLANIRSA)
├─ Genel Durum ························ /                      [finans ağırlıklı özet]
├─ MUHASEBE
│  ├─ Aidatlar ························ /fees
│  ├─ Hatırlatmalar ··················· /reminders/manual
│  └─ Gelir-Gider ····················· /finance/analytics
└─ ÖĞRENCİ TAKİBİ
   └─ Öğrenciler ······················ /children              [salt-okunur — aidat bağlamı]

Topbar: ‹kullanıcı adı› ▾ → Profilim · Çıkış Yap
```

Sıralama gerekçesi: rolün asıl işi para olduğundan MUHASEBE kümesi en üstte (kural 1);
Öğrenciler yalnız aidat bağlamı için destekleyici olduğundan altta (kural 2); bu rolde
kurulum sayfası olmadığından AYARLAR kümesi hiç yok (kural 3).

Rol açılmazsa bu ağaç doğmaz; muhasebe işleri yönetici ağacındaki MUHASEBE kümesinde kalır
ve bu rapordaki başka hiçbir öneri bundan etkilenmez.

### Veli

```
İLK ADIM PORTAL — önerilen menü (§3/5-11 ve §3/14 adayları kabul edilirse)
├─ Anasayfa ··························· /portal/parent  [karşılama + künye + duyurular
│                                                        + etkinlikler + küçük kartlar]
├─ ◇ Mesajlar ························· (§3/5)
├─ ◇ Galeri ··························· (§3/6)
├─ ◇ Mazeret Bildir ··················· (§3/9)
├─ ◇ Aidat ···························· (§3/7)
├─ ◇ Gelişim & Karne ·················· (§3/8)
├─ ◇ İlaç Takibi ······················ (§3/10)
├─ ◇ Servis ··························· (§3/11)
└─ ◇ Onaylar ·························· (§3/14 — en altta: kurulum niteliği, kural 3)

Topbar: ‹kullanıcı adı› ▾ → Profilim · Çıkış Yap
```

Sıralama: mesaj/galeri/mazeret günlük-haftalık işler (üstte), aidat aylık, gelişim-karne
dönemsel, onaylar tek seferlik (en altta). Küçük kartlar (Künye, Kişiler, Okul İletişim,
QR ve Bildirim "yakında" kartları) kendi menüsünü hak edecek büyüklükte değildir —
Anasayfa'da kalmaları önerilir. **Adaylar kabul edilmezse** velinin ağacı bugünkü gibi tek
öğedir; bu durumda tek önerimiz öğe adının "Anasayfa" olmasıdır (§1).

---

## §3 · Yeni menü adayları

Mevcut bir sayfanın içine sıkışmış ama kendi menüsünü hak edecek büyüklükte içerikler
(kaynak: G01 Bulgu 6.6a/6.6b ve §5.1). Sekmelerin/kartların ortak sorunu: adresleri yoktur
(URL'e yansımaz), geri dönüşte ve paylaşımda kaybolurlar.

| # | Şu an nerede | Önerilen yeni menü adı | Hangi ana menü altında | Neden ayrılmalı |
|---|---|---|---|---|
| 1 | Öğretmen Odası → "Mesajlar" sekmesi (`/portal/teacher`) | Mesajlar | İletişim *(öğretmen menüsü)* | Günlük, bağımsız iş akışı; ayrıca aynı kavramın üç rolde üç ad taşıması sorunu (G01 6.7b) ancak üçü de "Mesajlar" adını alırsa çözülür |
| 2 | Öğretmen Odası → "Foto & Video Galerisi" sekmesi | Galeri | İletişim *(öğretmen menüsü)* | Medya çekip paylaşmak mesajlaşmadan bağımsız bir iş; sekmede gömülü kalınca bulunması zor |
| 3 | Öğretmen Odası → "İlaç Takibi" sekmesi | İlaç Takibi | Öğrenci Takibi | Sağlık akışının parçası ama sağlık sayfasından kopuk, portal sekmesinde saklı |
| 4 | Öğretmen Odası → "Gelişim Raporu" sekmesi | Gelişim | Öğrenci Takibi | Dönemsel değerlendirme; günlük rapordan ayrı bir iş türü |
| 5 | Veli sayfası → "Mesajlar" kartı (`/portal/parent`) | Mesajlar | Veli menüsü | Velinin en sık kullandığı işlev tek kartın içinde; 16+ kartlık tek sayfada kayboluyor (G01 6.6b) |
| 6 | Veli sayfası → "Galeri" kartı | Galeri | Veli menüsü | Fotoğraf/video izleme sık ve bağımsız bir kullanım |
| 7 | Veli sayfası → "Aidat" kartı | Aidat | Veli menüsü | Aylık ödeme takibi kendi başına bir iş; velide tekil "Aidat" (kendi çocuğunun aidatı), personelde çoğul "Aidatlar" |
| 8 | Veli sayfası → "Karne" + "Gelişim" kartları | Gelişim & Karne | Veli menüsü | İki kart aynı ailenin parçası; dönemsel inceleme işlevi. Ad, öğretmendeki "Gelişim" (satır 4) ile bilinçli olarak birebir eşitlenmedi: "Karne" yalnız veliye sunulan dönemsel belgedir, öğretmen tarafı üretim yüzüdür |
| 9 | Veli sayfası → "Mazeret Bildir" kartı | Mazeret Bildir | Veli menüsü | Yoklama alanının veli yüzü; hasta çocuk sabahında hızla bulunması gerekir. Eylem eki ("Bildir") bilinçli korundu: öğe doğrudan bir bildirim formu başlatır, yalın "Mazeret" başlık olarak belirsiz kalırdı (İlke 4'e gerekçeli istisna) |
| 10 | Veli sayfası → "İlaç" kartı | İlaç Takibi | Veli menüsü | Sağlık talebi ayrı akış; öğretmendeki adla (satır 3) birebir aynı ad kullanılmalı |
| 11 | Veli sayfası → "Servis Bilgisi" kartı | Servis | Veli menüsü | Güzergâh/saat bilgisine tek dokunuşla erişim; personeldeki "Servis" ile aynı ad |
| 12 | Aidatlar sayfası içi bağlantı → Aidat Planları (`/fees/plans`) | Aidat Planları | Muhasebe | Rotası zaten ayrı (G01 §5.1) ama menüde görünmüyor; dönem başı kurulum işi aranınca bulunamıyor |
| 13 | Yoklama sayfası → "Geçmiş" düğmesi (`/attendance/history`) | Yoklama Geçmişi | Öğrenci Takibi *(yalnız yönetici)* | Yöneticinin denetim/rapor işlevi yalnız sayfa içi düğmeyle bulunuyor (G01 §5.1) |
| 14 | Veli sayfası → "KVKK" kartı | Onaylar | Veli menüsü | KVKK metinleri ve veli onayları tek kartta, 16+ kart arasında kaybolur. Kurucudaki "KVKK & Onaylar" yönetim sayfasıdır; velideki yüz okuma/onaylama işidir — kısaltma içermeyen tek kelimelik "Onaylar" seçildi (İlke 4, 5) |

Satır 12-13 düşük ağırlıklı adaylardır: sayfaları zaten var ve erişilebilir; öneri yalnız
menüde görünürlük kazandırmaktır.

---

## §4 · Birleştirme / kaldırma adayları

| # | Menü | Sorun | Öneri (birleştir/kaldır) | Nereyle birleşsin |
|---|---|---|---|---|
| 1 | Manuel Hatırlatma Gönder | "Manuel" günlük okul dilinde yaşamayan teknik söz (İlke 2); tek işlevlik dar sayfa | **birleştir** | **Hatırlatmalar** (tek öğe; içinde "Gönder" ve "Kurallar" bölümleri) |
| 2 | Otomatik Hatırlatma Kuralları | Gerçek sayfası yok — "Yakında" yer tutucusu (G01 6.1) | **birleştir** (içerik hazır olana dek menüde ayrıca görünmesin) | **Hatırlatmalar** |
| 3 | Şube Karşılaştırma | Yer tutucu (G01 6.1); tüm personel menüsünde boş vaat | **kaldır** — özellik gerçek içerikle gelince "Şubeler" adıyla dönsün | — |
| 4 | Veli Portalı & Durum *(personel menülerinde)* | Veli bağı olmayan personel yalnız boş durum görür (G01 6.2-b) | **kaldır** (yalnız veli menüsünde kalsın; yöneticinin "veli ne görüyor?" önizleme ihtiyacı varsa ayrıca karara bağlanmalı) | — |
| 5 | Aidat Yönetimi · Gelir-Gider Analizi · Manuel Hatırlatma · Sistem Ayarları *(öğretmen menüsünde)* | Menüde görünüyor ama sayfa öğretmene tamamen kilitli — işlevsel ölü bağlantı (G01 6.2) | **kaldır** (yalnız öğretmen menüsünden; yönetici menüsünde kalırlar) | — |
| 6 | Personel & Vardiya ↔ Hesaplar & Davetler | İkisi de "personel" çağrışımlı, kullanıcı hangisine gideceğini bilemeyebilir (G01 6.7b) | **birleştirme önerilmez** — ayrım bilinçli (çalışan kayıtları ≠ giriş hesapları); ad ayrımı ("Personel" ↔ "Hesaplar & Davetler") + iki sayfa arasında karşılıklı bağlantı yeterli | — |

*Not: 6. satırın Öneri hücresi, kartın "birleştir/kaldır" ikilisinin dışında üçüncü bir sonuç
("değerlendirildi — önerilmiyor") taşır; aday incelenip reddedildi ama G01 Bulgu 6.7b'nin
yanıtsız kalmaması için tabloda bilinçli olarak tutuldu.*

---

## §5 · Rol bazlı fark tablosu

Dört rolün menüleri yan yana — **önerilen adlarla**. Muhasebe kolonu koşulludur (rol bugün
kodda yok; §2). İşaretler:

**✓** bugün var, korunsun · **○** bugün var, salt-okunur/kısıtlı olarak korunsun ·
**⛔** bugün var, **kaldırılması önerilir** (olmaması gereken) ·
**➕** bugün menüde yok, **eklenmesi önerilir** (eksik olan) · **—** ayrı menü öğesi yok ve
önerilmiyor *(hücrede not varsa içerik başka bir yüzeyde — ör. Anasayfa kartı — zaten vardır)*

| Önerilen menü | Yönetici | Öğretmen | Muhasebe *(koşullu)* | Veli |
|---|---|---|---|---|
| Genel Durum | ✓ | ✓ | ➕ | — |
| Asistan | ✓ | — | — | — |
| Öğretmen Odası | ○ *(gözetim)* | ✓ | — | — |
| Anasayfa | ⛔ *(bugün "Veli Portalı & Durum")* | ⛔ *(aynı)* | — | ✓ *(bugünkü tek öğenin yeni adı)* |
| Yoklama | ✓ | ✓ | — | — |
| Mazeret Bildir *(yoklamanın veli yüzü)* | — | — | — | ➕ *(bugün kart)* |
| Günlük Rapor | ✓ | ✓ | — | — |
| Gelişim / Gelişim & Karne | ○ *(Öğretmen Odası içinden)* | ➕ *(bugün sekme)* | — | ➕ *(bugün iki kart)* |
| Öğrenciler | ✓ | ○ | ➕ *(salt-okunur)* | — *(kendi çocuğu Anasayfa'da)* |
| Sınıflar | ✓ | ○ | — | — |
| Sağlık | ✓ | ✓ | — | — |
| İlaç Takibi | ○ *(Öğretmen Odası içinden)* | ➕ *(bugün sekme)* | — | ➕ *(bugün kart)* |
| Evrak | ✓ | ✓ | — | — |
| Mesajlar | ○ *(bugün "Mesaj Merkezi")* | ➕ *(bugün sekme)* | — | ➕ *(bugün kart)* |
| Galeri | ○ *(Öğretmen Odası içinden — G01 §1 sıra 2: sekmeler yöneticiye salt-okunur)* | ➕ *(bugün sekme)* | — | ➕ *(bugün kart)* |
| Duyurular | ✓ | ✓ | — | — *(Anasayfa'da kart)* |
| Takvim | ✓ | ○ | — | — *(Etkinlikler kartı Anasayfa'da)* |
| Aidatlar / Aidat | ✓ | ⛔ *(kilitli sayfa)* | ➕ | ➕ *(bugün kart, tekil "Aidat")* |
| Aidat Planları | ➕ *(bugün sayfa içi)* | — | ➕ | — |
| Hatırlatmalar | ✓ *(birleşik — §4/1)* | ⛔ *(kilitli)* | ➕ | — |
| Gelir-Gider | ✓ | ⛔ *(kilitli)* | ➕ | — |
| Personel | ✓ | ○ | — | — |
| İzinler | ✓ | ✓ *(kendi talebi)* | — | — |
| Servis | ✓ | ○ | — | ➕ *(bugün kart)* |
| Başvurular | ✓ | — | — | — |
| Kura | ✓ | — | — | — |
| Yoklama Geçmişi | ➕ *(bugün sayfa içi düğme)* | — | — | — |
| Okul Ayarları | ✓ | ⛔ *(kilitli)* | — | — |
| Hesaplar & Davetler | ✓ | — | — | — |
| Abonelik | ✓ *(yalnız kurucu)* | — | — | — |
| KVKK & Onaylar | ✓ *(yalnız kurucu)* | — | — | — |
| Onaylar *(veli yüzü)* | — | — | — | ➕ *(bugün kart)* |
| Şube Karşılaştırma | ⛔ *(yer tutucu)* | ⛔ | — | — |
| Profilim *(topbar)* | ✓ | ✓ | ➕ | ✓ |

**Özet — eksik olanlar (➕):** Öğretmenin günlük araçları (Mesajlar, Galeri, İlaç Takibi,
Gelişim) menüde değil, sekmelerde saklı. Velinin dokuz işlevi menüsüz, tek sayfaya gömülü.
Muhasebe rolü tanımlanırsa kolonu boş — dört finans menüsü + salt-okunur öğrenci listesi
gerekir. Yönetici tarafında Aidat Planları ve Yoklama Geçmişi menüden bulunamıyor.

**Özet — olmaması gerekenler (⛔):** Öğretmen menüsündeki dört kilitli öğe (tıklayınca
"yetkisiz" ekranı), personel menülerindeki boş "Veli Portalı & Durum" ve iki "Yakında" yer
tutucusundan menüde kalan "Şube Karşılaştırma".

---

## Kabul kriterleri durumu

- [x] Her öneri için gerekçe yazılı (§1 "Gerekçe", §3 "Neden ayrılmalı", §4 "Sorun/Öneri"
      kolonları; §2'de küme ve sıra gerekçeleri madde madde)
- [x] Dört rolün de yeni menü ağacı çizili (§2 — yönetici, öğretmen, muhasebe *(koşullu,
      rol kodda olmadığı için)*, veli)
- [x] Yeni menü adayları (§3) ve birleştirme/kaldırma adayları (§4) ayrı tablolarda
- [x] Hiçbir kaynak dosya değişmedi — bu görevde yalnız bu rapor dosyası oluşturuldu
      (kapanışta `git status` ile doğrulandı; görev öncesinden gelen `CLAUDE.md` değişikliği
      ve `docs/gorev-kartlari/` bu görevin dışındadır)
