import { z } from 'zod';

// Aşama 16 Dalga 2 (İletişim) Görev 12 — 8 hazır (statik) duyuru şablonu.
// Kaynak: git show 4ff0a4c:src/components/AnnouncementsPanel.tsx (satır 37+ — eski uygulama, silindi —,
// `ANNOUNCEMENT_TEMPLATES`) — İlkadım'ın canlı yayın commit'i, HARFİYEN çeviri
// kaynağı. Görev 10 dersi: SAYIYI KAYNAKTAN DOĞRULA — brief "8 kayıt" der;
// kaynakta da GERÇEKTEN 8 kayıt var (id: toplanti/gezi/kura/aidat/tatil/
// saglik/gosteri/beslenme) — bu kez brief/kaynak arasında UYUŞMAZLIK YOK
// (meb-calendar'daki 13→14 farkının aksine).
//
// Alan eşlemesi: brief arayüzü yalnız `{ kategori; baslik; icerik }` ister —
// kaynaktaki `id` (şablon anahtarı) ve `targetType` (kaynakta HER KAYITTA
// 'Genel', hiç varyasyon yok) alanları BİLEREK taşınmadı; DB'de kalıcı bir
// karşılığı yok (bu liste salt-okunur/statik, `announcement_templates`
// tablosuyla KARIŞTIRILMAZ — o tablo personelin KENDİ kaydettiği şablonlar
// içindir, bkz. 20260805140000_duyuru_sablonlari.sql başlık yorumu). İçerik
// metinleri (yer tutucular [Tarih]/[Saat] dahil, satır sonları ve kaynaktaki
// tutarsız tırnak karakterleri ’/' dahil) BİREBİR korunmuştur.
export interface HazirSablon {
  kategori: string;
  baslik: string;
  icerik: string;
}

export const HAZIR_SABLONLAR: HazirSablon[] = [
  {
    kategori: 'Toplantı & Etkinlik',
    baslik: 'Olağan Veli Toplantısı Daveti',
    icerik: `Sayın Velimiz,

2026-2027 eğitim-öğretim yılı birinci dönem gelişim değerlendirme ve bilgilendirme toplantımız [Tarih] günü saat [Saat]’te okul konferans salonumuzda gerçekleştirilecektir.

Öğrencilerimizin akademik, sosyal ve bireysel gelişim süreçlerinin ele alınacağı, branş öğretmenlerimiz ile birebir görüşmelerin yapılacağı bu önemli toplantıya katılımınız, çocuğunuzun gelişim takibi açısından büyük önem taşımaktadır.

Gereğini rica eder, sağlıklı günler dileriz.

Okul Yönetimi`,
  },
  {
    kategori: 'Toplantı & Etkinlik',
    baslik: 'Eğitici Okul Dışı Gezi Duyurusu',
    icerik: `Sayın Velimiz,

Öğrencilerimizin çevre bilincini, gözlem yeteneklerini ve sosyal becerilerini geliştirmek amacıyla [Tarih] günü [Saat] saatleri arasında [Gidilecek Yer] gezisi düzenlenecektir.

Geziye katılacak öğrencilerimizin sabah en geç saat [Saat]’te tam zamanında okulda hazır bulunmaları, mevsim şartlarına uygun rahat kıyafetler ve spor ayakkabı tercih etmeleri önemle rica olunur. Gezi katılım ve izin formlarının en geç [Son Tarih] tarihine kadar sınıf öğretmenlerimize teslim edilmesi gerekmektedir.

Bilgilerinize sunar, iyi günler dileriz.

Okul Yönetimi`,
  },
  {
    kategori: 'Kayıt & Kabul',
    baslik: 'Yeni Dönem Öğrenci Kura Sonuçları ve Kayıt İşlemleri',
    icerik: `Sayın Velimiz,

2026-2027 eğitim-öğretim yılı öğrenci ön kayıt kura çekimi işlemleri noter huzurunda ve şeffaf bir şekilde tamamlanmıştır.

Kura sonucunda okulumuza asil listeden kayıt hakkı kazanan öğrencilerimizin kesin kayıt işlemleri [Başlangıç Tarihi] - [Bitiş Tarihi] tarihleri arasında gerçekleştirilecektir. Belirtilen tarihler arasında kesin kayıt yaptırmayan adayların yerine yedek listeden sırasıyla çağrı yapılacaktır.

Kesin kayıt için gerekli belgeler ve ayrıntılı bilgi için okulumuz web sitesini ziyaret edebilir veya öğrenci işleri birimimizle iletişime geçebilirsiniz.

Saygılarımızla,

Kura ve Kesin Kayıt Komisyonu`,
  },
  {
    kategori: 'Mali İşler',
    baslik: 'Aylık Aidat ve Eğitim Ücreti Ödeme Hatırlatması',
    icerik: `Sayın Velimiz,

Okulumuzun eğitim kalitesinin sürdürülebilirliği, eğitim materyalleri tedariği ve günlük faaliyetlerimizin aksamadan devam etmesi adına her ayın ilk 5 günü içerisinde ödenmesi gereken aylık okul aidat bedelinin yatırılması gerekmektedir.

Henüz [Ay Adı] ayı aidat ödemesini gerçekleştirmemiş olan velilerimizin, ödemelerini okulumuzun resmi banka hesabına [Açıklama Kısmına: Öğrenci Adı Soyadı ve Sınıfı] yazarak en kısa sürede ulaştırmalarını önemle rica ederiz.

Göstermiş olduğunuz hassasiyet ve iş birliği için teşekkür ederiz.

Okul Yönetimi / Muhasebe Birimi`,
  },
  {
    kategori: 'Acil & Sağlık',
    baslik: 'Olumsuz Hava Şartları Nedeniyle Eğitim-Öğretime Ara Verilmesi',
    icerik: `Sayın Velimiz,

Bölgemizde etkili olan yoğun kar yağışı ve olumsuz hava şartları (buzlanma) nedeniyle, Valiliğimiz kararı doğrultusunda [Tarih] günü (yarın) okulumuzda eğitim ve öğretime 1 (bir) gün süreyle ara verilmiştir.

Eğitim ve öğretime ara verilen bu süre zarfında öğrencilerimizin güvenliği açısından evde kalmaları ve öğretmenlerimizin dijital platformlar üzerinden paylaşacağı günlük tekrar etkinliklerini tamamlamaları tavsiye edilmektedir.

Hava şartlarının durumuna göre bir sonraki gün eğitim faaliyetlerimiz normal seyrinde devam edecektir.

Sağlıklı ve güvenli günler dileriz.

Okul Müdürlüğü`,
  },
  {
    kategori: 'Acil & Sağlık',
    baslik: 'Mevsimsel Salgın ve Sağlık Önlemleri Bilgilendirmesi',
    icerik: `Sayın Velimiz,

Son günlerde mevsimsel geçişlere bağlı olarak grip, nezle ve benzeri üst solunum yolu enfeksiyonlarında artış gözlemlenmektedir. Ortak yaşam alanımız olan okulumuzda tüm öğrencilerimizin sağlığını korumak amacıyla aşağıdaki önlemlere dikkat edilmesi gerekmektedir:

1. Ateş, yoğun öksürük veya halsizlik belirtisi gösteren öğrencilerimizin tam iyileşme sağlanana kadar evde dinlendirilmesi ve okula gönderilmemesi,
2. Hekim raporunun sınıf öğretmenlerimize iletilmesi,
3. Öğrencilerimize kişisel hijyen (el yıkama vb.) konusunda evde de rehberlik edilmesi önem arz etmektedir.

Okulumuz genelinde dezenfeksiyon ve sınıf havalandırma işlemleri periyodik ve titizlikle sürdürülmektedir.

Desteğiniz ve sağduyunuz için teşekkür ederiz.

Okul Sağlık ve Hijyen Kurulu`,
  },
  {
    kategori: 'Toplantı & Etkinlik',
    baslik: 'Yıl Sonu Şenliği ve Mezuniyet Töreni Davetiyesi',
    icerik: `Sayın Velimiz,

Minik kalplerin büyük emeklerle hazırladığı, yıl boyunca edindikleri becerileri sergileyecekleri "Geleneksel Yıl Sonu Şenliği ve Mezuniyet Töreni" heyecanımıza ortak olmanızdan onur duyarız.

Törenimiz [Tarih] günü saat [Saat]’te [Yer / Kültür Merkezi] salonunda başlayacaktır. Çocuklarımızın bu mutlu gününde yanlarında bulunarak alkışlarınızla onlara destek olmanızı dileriz.

Önemli Not: Etkinlik düzeni ve koltuk kapasitesi nedeniyle tören salonuna en geç saat [Saat]’te giriş yapılması rica olunur.

Tüm velilerimiz davetlidir.

Okul Yönetimi ve Öğretmen Kadrosu`,
  },
  {
    kategori: 'Eğitim & Beslenme',
    baslik: 'Aylık Beslenme ve Yemek Listesi Yayınlanması',
    icerik: `Sayın Velimiz,

Öğrencilerimizin fiziksel ve zihinsel gelişimlerini en sağlıklı şekilde desteklemek amacıyla uzman diyetisyen kontrolünde hazırlanan [Ay Adı] ayı "Haftalık Yemek ve Beslenme Menüsü" okulumuz panosunda ve dijital kanallarda yayınlanmıştır.

Beslenme programımızda yer alan tüm yemekler okulumuz mutfağında günlük ve taze malzemeler kullanılarak hijyenik koşullarda hazırlanmaktadır. Gıda alerjisi veya özel beslenme hassasiyeti olan öğrencilerimizin durumlarını güncel raporları ile birlikte sınıf öğretmenlerine yazılı olarak bildirmeleri gerektiğini tekrar hatırlatmak isteriz.

Dengeli beslenen, sağlıklı büyüyen nesiller için iş birliğinize teşekkür ederiz.

Okul Beslenme Komisyonu`,
  },
];

// Görev 13 — `announcement_templates` (personelin KAYDETTİĞİ şablonlar,
// yukarıdaki HAZIR_SABLONLAR'la KARIŞTIRILMAZ, dosya başı yorumu AYNEN)
// INSERT şeması. classes/api.ts'teki classFormSchema İLE AYNI gerekçeyle
// BURADA (@shared) yaşar — tek tüketicisi olsa da bu repoda tüm form/DB-yazma
// zod şemaları @shared'te toplanır (announcements.ts emsali). Sınır değerleri
// 20260805140000_duyuru_sablonlari.sql CHECK kısıtlarıyla BİREBİR: name/
// category ≤80, title ≤120, body ≤5000.
export const announcementTemplateInputSchema = z.object({
  name: z.string().trim().min(1, 'Şablon adı gerekli').max(80, 'Şablon adı en fazla 80 karakter olabilir'),
  category: z.string().trim().min(1, 'Kategori gerekli').max(80, 'Kategori en fazla 80 karakter olabilir'),
  title: z.string().trim().min(1, 'Başlık gerekli').max(120, 'Başlık en fazla 120 karakter olabilir'),
  body: z.string().trim().min(1, 'İçerik gerekli').max(5000, 'İçerik en fazla 5000 karakter olabilir'),
});

export type AnnouncementTemplateInput = z.infer<typeof announcementTemplateInputSchema>;

// Kayıtlı-şablon "ad + kategori" diyaloğu (sablon-kutuphanesi.tsx) yalnız bu
// iki alanı toplar — title/body o an açık duyuru formundan (Oluştur sekmesi)
// kopyalanır, kullanıcıya İKİNCİ kez sorulmaz.
export const announcementTemplateNameDialogSchema = announcementTemplateInputSchema.pick({
  name: true,
  category: true,
});

export type AnnouncementTemplateNameDialogInput = z.infer<typeof announcementTemplateNameDialogSchema>;
