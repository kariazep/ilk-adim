import type { OfficialDocType } from './api';

// features/official-letter/messages.ts — §10.7: Resmî Yazı modalının tükettiği
// tüm metinler + saf yardımcı fonksiyonlar (evrak no/tarih biçimi/belge
// adı). Kaynak: 4ff0a4c OfficialDocumentPrintModal.tsx (A4 mockup
// :723-1026, evrak no :171-197, docTitle :304-308 (eski uygulama, silindi), tür-özel bölümler
// :792-995; eski uygulama, silindi) + çeviriler src/lib/i18n/translations/officialprint.ts.
//
// SAPMALAR (rapora taşınır — "kaynak sayımı spec'i yener"):
// 1) Evrak No — TC Kimlik No'nun ilk 5 hanesi (`student.tcNo.substring(0,5)`)
//    KULLANILAMAZ: children tablosunda TC No YOK (documents/api.ts'teki AYNI
//    gerekçe — "bu şemada children'da TC No yok, hassas veri yalnız
//    guardians'de"). Brief AYNEN "TC yerine çocuk-id son-6" der — evrakNo()
//    bunu üç belge türü için de TEK bir kalıpla uygular (kaynağın makbuz
//    türü için ayrı bir WORM `payment_receipts` tablosundan gerçek makbuz no
//    çekme davranışı BURADA YOK — bizim şemamızda payments.id bir UUID'dir,
//    insan-okunur bir "makbuz seri no" kolonu TAŞIMAZ).
// 1b) FİX TURU 1 (inceleme — KRİTİK): kaynağın `MEB-E-70494440-` öneki
//    Millî Eğitim Bakanlığı e-yazışma KURUM KODUDUR — sabit, HER kiracının
//    HER belgesinde AYNI değer. SAPMA 2'nin (antet kaldırma) mantıksal
//    devamı: hiçbir okul gerçek bir MEB kurumu DEĞİLKEN bu kodu basmak
//    sahte kurum ilişkilendirmesi/hukuki risk taşır — TAMAMEN KALDIRILDI.
// 2) M.E.B./Valilik resmi antetli başlığı (kaynağın sabit "T.C. ELAZIĞ
//    VALİLİĞİ" + MEB yıldız amblemi) TAMAMEN KALDIRILDI — çok kiracılı bir
//    üründe HİÇBİR okul gerçekten bir devlet dairesi DEĞİLDİR, sabit bir
//    ilin adını basmak (kaynağın tekil-okul varsayımı) BAŞKA bir organizasyon
//    için YANLIŞ/YANILTICI olurdu (announcements/yazdir-onizleme.tsx'in
//    "sabit okul adı" kararından SAPMA notuyla AYNI ilke). Antet burada
//    yazdir-onizleme.tsx İLE AYNI kalıp: org adı + logosu (useOrganization).
// 3) "Öğrenci Kimlik Bilgileri" tablosundaki T.C. Kimlik No satırı bu
//    yüzden TAMAMEN YOK (kaynakta vardı) — kimlik tablosu ad/cinsiyet/doğum
//    tarihi/kayıt şubesi/kayıt tarihi/durum alanlarına daraldı.
// 4) "Veli İletişim Bilgileri" — kaynağın SABİT anne/baba iki-alan modeli
//    (Student.motherName/fatherName vb.) YERİNE children şemasının esnek
//    `guardians[]` dizisi (yakınlık etiketiyle) listelenir — TÜM veliler
//    görünür, yalnız anne/baba değil (vasi/anneanne/dede/diğer de olabilir).
// 5) KVKK dipnotu "Millî Eğitim Bakanlığı mevzuat yükümlülükleri" ifadesini
//    TAŞIMAZ (bu bir MEB kurumu değil, özel bir SaaS ürünüdür) — okul
//    idaresine başvuru cümlesi KORUNDU (kaynağın yasal-ciddiyet çerçevesi).

// ── Evrak No / tarih ─────────────────────────────────────────────────────

/** UUID'nin tire'siz son 6 hanesi, büyük harf — TC No'nun uyarlanmış karşılığı. */
function sonAlti(uuid: string): string {
  return uuid.replace(/-/g, '').slice(-6).toUpperCase();
}

const EVRAK_ON_EK: Record<OfficialDocType, string> = {
  ogrenci_kayit: 'KAY',
  saglik_bilgi: 'SAG',
  aidat_makbuzu: 'MAK',
  kvkk_acik_riza: 'RIZ',
};

// Kaynağın sabit `MEB-E-70494440-` kurum kodu BİLEREK TAŞINMAZ (çok-kiracılı
// bir SaaS'ta hiçbir okul gerçek bir MEB kurumu değildir — sabit basılırsa
// sahte kurum ilişkilendirmesi/hukuki risk oluşur, SAPMA 1b).
export function evrakNo(docType: OfficialDocType, childId: string): string {
  return `${EVRAK_ON_EK[docType]}-${sonAlti(childId)}`;
}

/** Bugünün tarihi, "06 Ağustos 2026" biçiminde (kaynağın toLocaleDateString İLE AYNI biçim). */
export function formatTarihUzun(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('tr-TR', { day: '2-digit', month: 'long', year: 'numeric' }).format(date);
}

// G19 Görev 6 (A4/B7) — PDF olarak kaydet önerisi bu addan türer
// (lib/print.ts:belgeAdiylaYazdir). Düzeltme turu 1 (M3, mimar kararı) —
// tür etiketi DOC_TYPE_BASLIK (ALL CAPS, belge-govde.tsx'in basılan H1'i)
// YERİNE OFFICIAL_LETTER_METIN.modal.tur[docType].etiket'ten (Title Case,
// ör. "Sağlık Bilgi Formu") gelir: diğer 6 çağrı noktasının belge adları
// (Duyuru/Sağlık Kartı/Veli Tebligatı/…) hep Title Case, tutarlılık için.
export function resmiYaziBelgeAdi(docType: OfficialDocType, ogrenciAdi: string): string {
  return `${OFFICIAL_LETTER_METIN.modal.tur[docType].etiket} — ${ogrenciAdi}`;
}

// ── Belge türü sözlükleri ────────────────────────────────────────────────

export const DOC_TYPE_KONU: Record<OfficialDocType, string> = {
  ogrenci_kayit: 'Resmi Öğrenci Kayıt Sureti',
  saglik_bilgi: 'Öğrenci Tıbbi Kayıt ve Sağlık Bilgi Formu',
  aidat_makbuzu: 'Öğrenci Aidat Tahsilat Makbuzu',
  kvkk_acik_riza: 'Kişisel Verilerin İşlenmesine İlişkin Açık Rıza Formu',
};

export const DOC_TYPE_BASLIK: Record<OfficialDocType, string> = {
  ogrenci_kayit: 'ÖĞRENCİ KAYIT BİLGİ FORMU',
  saglik_bilgi: 'ÖĞRENCİ SAĞLIK BİLGİ FORMU',
  aidat_makbuzu: 'AYLIK AİDAT ÖDEME MAKBUZU',
  // 2026/347 İlke Kararı ①②③ — bu başlık AYRI bir belgedir, aydınlatma
  // metniyle (kvkk_aydinlatma legal_texts tipi) TEK metinde BİRLEŞTİRİLMEZ.
  kvkk_acik_riza: 'KİŞİSEL VERİLERİN İŞLENMESİNE İLİŞKİN AÇIK RIZA FORMU',
};

export const DOC_TYPE_YETKILI_ROLU: Record<OfficialDocType, string> = {
  ogrenci_kayit: 'Okul Müdürü / Yetkilisi',
  saglik_bilgi: 'Okul Müdürü / Yetkilisi',
  aidat_makbuzu: 'Muhasebe / Gelir Kabul Yetkilisi',
  kvkk_acik_riza: 'Okul Müdürü / Yetkilisi',
};

// communication_logs (G11) — targetSummary KİŞİ ADI TAŞIMAZ (brief örneği
// AYNEN "1 öğrenci — sağlık bilgi formu").
export const DOC_TYPE_LOG_BASLIK: Record<OfficialDocType, string> = {
  ogrenci_kayit: 'Öğrenci Kayıt Resmî Yazısı',
  saglik_bilgi: 'Öğrenci Sağlık Bilgi Formu',
  aidat_makbuzu: 'Aidat Ödeme Makbuzu',
  kvkk_acik_riza: 'KVKK Açık Rıza Formu',
};

export const DOC_TYPE_LOG_HEDEF: Record<OfficialDocType, string> = {
  ogrenci_kayit: '1 öğrenci — öğrenci kayıt formu',
  saglik_bilgi: '1 öğrenci — sağlık bilgi formu',
  aidat_makbuzu: '1 öğrenci — aidat makbuzu',
  kvkk_acik_riza: '1 öğrenci — KVKK açık rıza formu',
};

// ── Küçük yerel sözlükler (features NÖTR ilkesi — çapraz-feature import
// YERİNE, reminders/messages.ts:formatReminderTarih / health/api.ts:
// toColorIndex kalıbıyla AYNI gerekçeyle BURADA TEKRAR tanımlanır) ─────────

export const CINSIYET_ETIKETLERI: Record<string, string> = {
  female: 'Kız',
  male: 'Erkek',
  unspecified: 'Belirtilmemiş',
};

// G22 Faz 4 — 'babaanne' eklendi + 'dede' etiketi "Dede/Büyükbaba" olarak
// children/messages.ts:CHILDREN_METIN.yakinlik İLE SENKRON tutuldu (Opus fix
// turu 1, minor 1 — iki elle-tutulan harita AYRIŞMASIN). Bu harita
// `Record<string,string>` tipli, @shared/children RELATIONS'a yeni bir üye
// eklense bile DERLEYİCİ eksikliği YAKALAMAZ — ELLE senkron tutulmalı.
export const YAKINLIK_ETIKETLERI: Record<string, string> = {
  anne: 'Anne',
  baba: 'Baba',
  anneanne: 'Anneanne',
  babaanne: 'Babaanne',
  dede: 'Dede/Büyükbaba',
  vasi: 'Vasi',
  diger: 'Diğer',
};

export const ODEME_SEKLI_ETIKETLERI: Record<string, string> = {
  cash: 'Elden Nakit',
  transfer: 'Banka Havalesi / EFT',
  card: 'Kredi / Banka Kartı',
};

// children/messages.ts:CHILDREN_METIN.durum İLE AYNI metinler (features NÖTR
// ilkesi — küçük sözlük burada TEKRAR tanımlanır).
export const DURUM_ETIKETLERI: Record<string, string> = {
  active: 'Aktif',
  on_leave: 'İzinli',
  graduated: 'Mezun',
  left: 'Ayrıldı',
};

/** ISO tarihten "Ağustos 2026" biçiminde dönem adı (aidat_makbuzu bölümü). */
export function formatDonemAdi(dateStr: string): string {
  return new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric' }).format(new Date(`${dateStr}T00:00:00`));
}

// Üç mount noktasının (children/detail.tsx, saglik-tablosu.tsx, fees/index.tsx)
// PAYLAŞTIĞI tetikleyici buton metni — TEK kaynak, üçü de AYNI etiketi kullanır.
export const OFFICIAL_LETTER_MOUNT = {
  buton: 'Resmî Yazı',
  satirAria: (isim: string) => `${isim} için resmî yazı hazırla`,
};

export const OFFICIAL_LETTER_METIN = {
  modal: {
    baslik: 'Resmî Yazı Hazırla',
    aciklama: (isim: string) => `Öğrenci: ${isim}`,
    turBaslik: 'Belge Türü',
    tur: {
      ogrenci_kayit: { etiket: 'Öğrenci Kayıt Formu', aciklama: 'Kimlik + veli bilgileri + evrak çizelgesi' },
      saglik_bilgi: { etiket: 'Sağlık Bilgi Formu', aciklama: 'Alerji, hastalık, diyet ve acil protokol' },
      aidat_makbuzu: { etiket: 'Aidat Makbuzu', aciklama: 'Son ödeme kaydından resmî makbuz' },
      kvkk_acik_riza: { etiket: 'KVKK Açık Rıza Formu', aciklama: 'Islak imzalı — sağlık ve fotoğraf rızası' },
    } satisfies Record<OfficialDocType, { etiket: string; aciklama: string }>,
    govdeEtiket: 'Açıklama Metni',
    govdeYerTutucu: 'Açıklama metnini buraya yazın…',
    onizlemeBaslik: 'Belge Önizleme',
    yazdirButon: 'Yazdır / PDF',
    kopyalaButon: 'Kopyala',
    kopyalandiBanner: 'Belge metni panoya kopyalandı.',
    kopyalanamadi: 'Metin kopyalanamadı. Lütfen tekrar deneyin.',
    logHata: 'Kayıt günlüğü tutulamadı ama işlemin gerçekleşti.',
    yukleniyor: 'Belge verileri yükleniyor…',
    hataBaslik: 'Belge verileri yüklenemedi',
    hataAciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
  },
  belge: {
    sayiEvrakNo: 'Sayı / Evrak No:',
    konu: 'Konu:',
    tarih: 'Tarih:',
    veliImzaBaslik: 'TAAHHÜT EDEN / VELİ BEYANI',
    veliImzaAlt: 'Veli Adı Soyadı & İmza',
    yetkiliImzaAlt: 'Yetkili İmza',
    kvkkBaslik: 'KVKK Aydınlatma Notu:',
    kvkkFooter:
      '6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) uyarınca, öğrencimiz ve velilerimize ait yukarıda ' +
      'listeli kimlik, iletişim ve sağlık gibi özel nitelikli kişisel veriler yalnızca eğitim-öğretim idaresi ' +
      'süreçleri kapsamında işlenmekte ve güvenle saklanmaktadır. Kanuni haklarınız kapsamında bilgi edinmek ' +
      'üzere okul idaresine yazılı olarak başvurabilirsiniz.',
  },
  ogrenciKayit: {
    kimlikBaslik: 'Öğrenci Kimlik Bilgileri',
    veliBaslik: 'Veli İletişim Bilgileri',
    cizelgeBaslik: (adet: number, toplam: number) => `Evrak Teslim Çizelgesi (${adet} / ${toplam} Tamamlandı)`,
    teslimEdildi: '[ X ] Teslim Edildi',
    eksik: '[   ] Eksik Evrak',
    adSoyad: 'Adı Soyadı:',
    cinsiyet: 'Cinsiyet:',
    dogumTarihi: 'Doğum Tarihi:',
    sube: 'Kayıt Sınıfı:',
    kayitTarihi: 'Kayıt Tarihi:',
    durum: 'Kayıt Durumu:',
    subeYok: 'Sınıfa atanmadı',
    veliYok: 'Kayıtlı veli bulunamadı.',
    telefon: 'Telefon:',
    eposta: 'E-Posta:',
    birincilVeliEki: ' — Birincil',
  },
  saglikBilgi: {
    ogrenciEtiket: 'Aday Öğrenci:',
    subeEtiket: 'Kayıt Sınıfı:',
    alerjiBaslik: 'Besin ve Çevre Alerjileri Kaydı',
    alerjiYok: 'Velisi tarafından beyan edilmiş herhangi bir alerji bulunmamaktadır.',
    hastalikBaslik: 'Kronik Rahatsızlıklar ve Takip Gerektiren Durumlar',
    hastalikYok: 'Aktif takip veya acil tıbbi protokol gerektiren kronik bir durum bildirilmemiştir.',
    diyetBaslik: 'Okul Yemekhanesi Özel Diyet Notları',
    diyetYok: 'Özel bir beslenme şekli bildirilmemiştir. Standart okul yemek listesi uygulanabilir.',
    ilacBaslik: 'Okul Saatlerinde Düzenli İlaç Kullanımı',
    ilacYok: 'Düzenli ilaç kullanımı bulunmamaktadır.',
    acilBaslik: 'Acil Durum Sağlık Protokolü',
    acilYok: 'Acil bir durumda öncelikle kayıtlı veliler aranacaktır.',
    rizaYokUyari:
      'Veli KVKK açık rızası bulunmadığından bu belgede sağlık bilgileri gösterilemiyor (alanlar "—" olarak basılır).',
  },
  aidatMakbuzu: {
    ogrenciEtiket: 'Öğrenci Adı Soyadı:',
    subeEtiket: 'Kayıt Sınıfı:',
    veliEtiket: 'Kayıt Veli Adı:',
    donemEtiket: 'Tahsilat Dönemi:',
    odemeSekliEtiket: 'Ödeme Şekli:',
    tabloAciklama: 'Ödeme Açıklaması / Detay',
    tabloTutar: 'Tahsil Edilen Net Tutar',
    aciklamaMetni: (orgAdi: string, donem: string) => `${orgAdi} Öğrenci Aidat Bedeli — ${donem} ayına aittir.`,
    toplamEtiket: 'TOPLAM ALINAN TUTAR:',
    yaziylaEtiket: 'Yalnızca (Yazıyla):',
    odemeYokUyari:
      'Bu öğrenci için kayıtlı bir tahsilat bulunamadı — tutar/dönem alanları boş bırakıldı, gövde metnini elle düzenleyebilirsiniz.',
    donemBelirtilmemis: '—',
  },
  // T4 (G31) — Islak İmzalı KVKK Açık Rıza Formu. Araştırma Raporu 2 §4.2'nin
  // 13 unsuru karşılanır (rapor + Migration A'nın kapanış raporu ile birlikte
  // doğrulanabilir): ① ayrı başlık+metin (DOC_TYPE_BASLIK, yukarıda) ② yalnız
  // "okudum/bilgilendirildim" teyidi (aydinlatmaTeyit) ③④ her kategori AYRI
  // kalem+amaç (kategoriler dizisi) ⑤ (aktarım yok, N/A) ⑥⑦ "Onay veriyorum/
  // vermiyorum" simetrik, ÖNCEDEN İŞARETLİ DEĞİL (statik yazdırma şablonu,
  // React'ta hiçbir checked/defaultChecked state'i YOK) + rıza vermeme
  // notunun kaydı/hizmeti ETKİLEMEDİĞİ notu ⑧ okudum-teyidi rıza kalemlerinden
  // ÖNCE render edilir (KvkkAcikRizaBolumu'nun kendi sırası) ⑨ sade dil ⑩
  // jenerik "Okulumuz" (K8, org adı BelgeGovde'nin ORTAK üst bloğundan gelir,
  // bu metnin GÖVDESİNE gömülmez) ⑪ kimlik+tarih+imza (BelgeGovde'nin ortak
  // imza bloğu, AŞAĞIDAKİ veliSifatiEtiket/tcknEtiket ile TAMAMLANIR) ⑫ geri
  // alma hakkı+yöntemi (geriAlmaBaslik/geriAlmaMetni) ⑬ gizlilik dereceli
  // belge alt bilgisi (gizlilikNotu, 2018/10 md.4/5-ç).
  kvkkAcikRiza: {
    girisMetni:
      'Bu form, çocuğunuzla ilgili aşağıda sayılan özel nitelikli kişisel verilerin işlenmesine ilişkin açık rızanızı yazılı olarak belgelemek amacıyla hazırlanmıştır.',
    aydinlatmaBaslik: 'Aydınlatma Metni Teyidi',
    aydinlatmaTeyit:
      'Okulun Kişisel Verilerin Korunması Hakkında Aydınlatma Metnini okudum, bilgilendirildim.',
    rizaBaslik: 'Açık Rıza Beyanı',
    kategoriler: [
      {
        baslik: 'Sağlık Verisi',
        aciklama: 'Kan grubu, alerjiler, kronik hastalıklar, düzenli kullanılan ilaçlar, diyet notu, acil durum protokolü.',
        amac: 'Çocuğumun okuldaki sağlığının ve güvenliğinin sağlanması, acil durumda doğru müdahale edilmesi.',
      },
      {
        baslik: 'Fotoğraf',
        aciklama: 'Okul içi etkinlik fotoğrafları, günlük rapor fotoğrafları, profil fotoğrafı.',
        amac: 'Çocuğumun okul içi etkinliklerinin ve günlük durumunun kapalı sistemde benimle paylaşılması.',
      },
    ],
    onayVeriyorum: 'Onay veriyorum',
    onayVermiyorum: 'Onay vermiyorum',
    rizaVermemeNotu:
      'Bu formu imzalamamanız veya bir kalemi onaylamamanız kaydınızı/hizmetinizi etkilemez; ilgili veri alanı boş bırakılır.',
    veliSifatiEtiket: 'Veli/Vasi Sıfatı:',
    tcknEtiket: 'T.C. Kimlik No (opsiyonel):',
    ogrenciAdiEtiket: 'Öğrenci Adı Soyadı:',
    geriAlmaBaslik: 'Geri Alma Hakkım',
    geriAlmaMetni:
      'Bu rızamı istediğim zaman, ileriye dönük olarak, okul idaresine yazılı başvuruda bulunarak veya uygulama üzerinden geri çekebilirim. Geri çekme, geri çekme tarihinden önceki işlemlerin hukuka uygunluğunu etkilemez.',
    gizlilikNotu: 'Bu form gizlilik dereceli belgedir.',
  },
} as const;
