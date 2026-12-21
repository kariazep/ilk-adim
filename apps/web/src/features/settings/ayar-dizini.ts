import { SETTINGS_METIN } from './messages';
import { listelenirMi, sayfaRotasi, type SayfaKimligi } from './ayar-rotalari';
import { sayfaKonumMetni } from './ayar-gruplari';

// features/settings/ayar-dizini.ts — G16 (görev kartı Adım 5): ayar-içi
// aramanın endeksi. G55 Dalga 1 (spec §7.1, plan Görev 1.2): her kayıt artık
// HANGİ SAYFAYA ait olduğunu `sayfa: SayfaKimligi` ile söyler; hedef rota ve
// konum metni (`AramaSonucu.rota`/`.konum`) `aramaEslesenler` içinde
// `ayar-rotalari.ts`/`ayar-gruplari.ts` sözleşmesinden TÜRETİLİR — burada
// elle `rota`/`sekme` alanı TUTULMAZ (tek doğru kaynak ilkesi, Dalga 0
// sözleşmesi).
//
// NOT: KVKK&Onaylar metinleri kendi messages.ts
// dosyasında da yaşar (features/privacy). Oradan DEĞER
// importu yapılmaz — settings kabuğu dört grubun hepsinde eager, öbür
// feature'ların messages dosyaları kendi lazy chunk'larında kalmalı
// (cross-feature import yasağı, privacy.tsx (bugün kayit/kvkk.tsx)
// başlık yorumundaki ilke). `./ayar-gruplari` içe aktarımı bu yasağın
// DIŞINDADIR — aynı feature'ın (settings) kendi lazy birleşim dosyasıdır,
// yalnız `sayfaKonumMetni` (konum metni üretimi) için kullanılır. Buradaki
// metin kopyaları arama endeksidir; ilgili messages.ts değişirse elle
// senkron tutulur.

export interface AyarKaydi {
  /** Hedef sayfadaki DOM çıpası (id) — arama sonucu tıklanınca kaydırılır. */
  cipa: string;
  /** Sözleşmedeki sayfa ('okul/kampusler'); rota ve konum metni BURADAN türer. */
  sayfa: SayfaKimligi;
  ad: string;
  aciklama: string;
}
export interface AramaSonucu extends AyarKaydi {
  rota: string;
  konum: string;
}

const S = SETTINGS_METIN;

export const AYAR_DIZINI: AyarKaydi[] = [
  // 2 · KVKK & Onaylar
  {
    cipa: 'ayar-riza-photo',
    sayfa: 'kayit/kvkk',
    ad: 'Fotoğraf rızası',
    aciklama: 'Rıza yoksa bu çocuk için fotoğraf yüklenemez.',
  },
  {
    cipa: 'ayar-riza-health_data',
    sayfa: 'kayit/kvkk',
    ad: 'Sağlık verisi rızası',
    aciklama: 'Rıza yoksa sağlık bilgisi girilemez ve belgelere yazılmaz.',
  },
  {
    cipa: 'ayar-riza-kvkk_aydinlatma',
    sayfa: 'kayit/kvkk',
    ad: 'KVKK aydınlatma onayı',
    aciklama: 'Aydınlatma metninin veliye ulaştığının kaydıdır.',
  },
  {
    cipa: 'ayar-veli-talepleri',
    sayfa: 'kayit/kvkk',
    ad: 'Veli talepleri',
    aciklama: 'Velilerin silme ve düzeltme taleplerini buradan sonuçlandırırsınız.',
  },
  // G26 Bölüm 4 Görev 5 — hukuki metin yönetimi + yeniden onay bekleyenler
  // listesi. Sayfa/çıpa kalıbı mevcut 4 KVKK girdisiyle AYNEN.
  {
    cipa: 'ayar-hukuki-metinler',
    sayfa: 'kayit/kvkk',
    ad: 'Hukuki metinler',
    aciklama: 'Aydınlatma ve açık rıza metinlerinin yeni sürümünü buradan yayımlarsın.',
  },
  {
    cipa: 'ayar-yeniden-onay',
    sayfa: 'kayit/kvkk',
    ad: 'Yeniden onay bekleyenler',
    aciklama: 'Eski metin sürümüyle verilmiş rızaların bilgi amaçlı listesi.',
  },
  // G26 Bölüm 5 Görev 4 — "Saklama ve İmha" kartı. Metin YEREL kopyadır —
  // `features/privacy/messages.ts`'ten DEĞER İTHAL EDİLMEZ (bu dosyanın
  // kendi kuralı — yukarıdaki başlık yorumu).
  {
    cipa: 'ayar-saklama',
    sayfa: 'kayit/kvkk',
    ad: 'Saklama ve imha',
    aciklama: 'Ayrılan öğrenci kaydının ne kadar süre tutulacağını buradan belirlersin.',
  },
  // G26 Bölüm 7 Görev 3 — "İşlem ve Erişim Kayıtları" kartı. Metin YEREL
  // kopyadır — `features/privacy/messages.ts`'ten DEĞER İTHAL EDİLMEZ (bu
  // dosyanın kendi kuralı — yukarıdaki başlık yorumu). Saklama kaydının
  // HEMEN ARDINA, AYNI sayfa değeriyle. Y5-5b (2026-12-08) — bölümün dar izni (org.audit) kalktı.
  {
    cipa: 'ayar-erisim-kayitlari',
    sayfa: 'kayit/kvkk',
    ad: 'İşlem ve erişim kayıtları',
    aciklama: 'Kimin, ne zaman, hangi kayda eriştiğini buradan görebilirsiniz.',
  },
  // 3 · Okul Bilgileri
  {
    cipa: 'ayar-okul-adi',
    sayfa: 'okul/bilgiler',
    ad: S.organizasyon.alanlar.name.etiket,
    aciklama: S.organizasyon.alanlar.name.aciklama,
  },
  {
    cipa: 'ayar-sehir',
    sayfa: 'okul/bilgiler',
    ad: S.organizasyon.alanlar.city.etiket,
    aciklama: S.organizasyon.alanlar.city.aciklama,
  },
  {
    cipa: 'ayar-okul-telefonu',
    sayfa: 'okul/bilgiler',
    ad: 'Okul telefonu',
    aciklama: S.organizasyon.alanlar.phone.aciklama,
  },
  {
    cipa: 'ayar-adres',
    sayfa: 'okul/bilgiler',
    ad: S.organizasyon.alanlar.address.etiket,
    aciklama: S.organizasyon.alanlar.address.aciklama,
  },
  // Y7-5 P2 — "Okul müdürü" (resmî yazının imza alanı).
  {
    cipa: 'ayar-okul-muduru',
    sayfa: 'okul/bilgiler',
    ad: S.organizasyon.alanlar.principalName.etiket,
    aciklama: S.organizasyon.alanlar.principalName.aciklama,
  },
  {
    cipa: 'ayar-logo',
    sayfa: 'okul/bilgiler',
    ad: 'Okul logosu',
    aciklama: S.organizasyon.logo.aciklama,
  },
  // 4 · Kampüsler (G20 Faz 4B)
  {
    cipa: 'ayar-kampus-liste',
    sayfa: 'okul/kampusler',
    ad: 'Kampüs listesi',
    aciklama: 'Okulunuzun kampüslerini ekleyin, düzenleyin ya da pasife alın.',
  },
  // 4b · Eğitim Yılı (G67-C Görev 2, Sonnet-B) — cari yıl kartı, yıl devri
  // sihirbazı ve devir geçmişi; üç çıpa routes/settings/okul/egitim-yili.tsx'te.
  {
    cipa: 'ayar-cari-yil',
    sayfa: 'okul/egitim-yili',
    ad: 'Cari eğitim yılı',
    aciklama: 'Sınıf ve kura ekranlarının varsayılan aldığı eğitim yılını buradan görebilir, gerekirse elle değiştirebilirsiniz.',
  },
  {
    cipa: 'ayar-yil-devri',
    sayfa: 'okul/egitim-yili',
    ad: 'Yıl devri',
    aciklama: 'Sınıfları ve öğrencileri bir sonraki eğitim yılına taşıyan sihirbaz; yeni sınıf planı, terfi/mezun/ayrıldı kararları.',
  },
  {
    cipa: 'ayar-devir-gecmisi',
    sayfa: 'okul/egitim-yili',
    ad: 'Devir geçmişi',
    aciklama: 'Daha önce yapılmış ya da taslak hâlindeki yıl devirlerinin listesi.',
  },
  // 4c · Yedekleme (Y8-3 kartı P3-6) — iki çıpa routes/settings/okul/yedekleme.tsx'te. Ad ve açıklama YEREL
  // kopyadır (`features/masaustu/messages.ts` `MASAUSTU_METIN.yedek.sayfa`; bu dosyanın kendi kuralı).
  {
    cipa: 'ayar-yedek',
    sayfa: 'okul/yedekleme',
    ad: 'Son yedek',
    aciklama: 'Son yedeğin ne zaman alındığını görür, gerektiğinde şimdi yedek alırsınız.',
  },
  {
    cipa: 'ayar-yedek-klasoru',
    sayfa: 'okul/yedekleme',
    ad: 'Yedek klasörü',
    aciklama: 'Her yedeğin bir kopyasının konduğu klasörü seçer ya da değiştirirsiniz.',
  },
  // Y8-4 kartı P3-6 — çıpalar features/masaustu/geri-yukleme-karti.tsx'te.
  {
    cipa: 'ayar-geri-yukleme',
    sayfa: 'okul/yedekleme',
    ad: 'Yedekten geri yükle',
    aciklama: 'Seçtiğiniz yedekteki kayıtlara dönersiniz.',
  },
  {
    cipa: 'ayar-kopya-kapat',
    sayfa: 'okul/yedekleme',
    ad: 'Bu kopyayı kapat',
    aciklama: 'Programı başka bir bilgisayarda kullanmaya geçerken bu bilgisayardaki kopyayı kapatırsınız.',
  },
  // 4d · Güncelleme (Y8-5 kartı G18) — çıpalar features/masaustu/guncelleme-karti.tsx'te. Ad ve açıklama YEREL
  // kopyadır (`features/masaustu/messages.ts` `MASAUSTU_METIN.guncelleme.sayfa`; bu dosyanın kendi kuralı).
  {
    cipa: 'ayar-guncelleme',
    sayfa: 'okul/guncelleme',
    ad: 'Sürüm ve güncelleme',
    aciklama: 'Kurulu sürümü görür, yeni sürüm olup olmadığını denetlersiniz.',
  },
  {
    cipa: 'ayar-guncelleme-kur',
    sayfa: 'okul/guncelleme',
    ad: 'Güncellemeyi kur',
    aciklama: 'İndirilen yeni sürümü, önce yedek alarak kurarsınız.',
  },
  // 5 · Günlük Akış (G23 Faz 6). Metinler YEREL kopyadır —
  // `features/bulletins/messages.ts`'ten DEĞER İTHAL EDİLMEZ (bu dosyanın
  // kendi başlık yorumu — settings kabuğu eager, öbür feature'ların
  // messages dosyaları kendi lazy chunk'ında kalmalı).
  {
    cipa: 'ayar-bulten-etkinlikler',
    sayfa: 'isleyis/gunluk-akis',
    ad: 'Etkinlikler bölümü',
    aciklama: 'Sınıfta yapılan etkinlikler bölümü.',
  },
  {
    cipa: 'ayar-bulten-beslenme',
    sayfa: 'isleyis/gunluk-akis',
    ad: 'Beslenme bölümü',
    aciklama: 'Kahvaltı/öğle/ikindi porsiyon bilgisi bölümü.',
  },
  {
    cipa: 'ayar-bulten-uyku',
    sayfa: 'isleyis/gunluk-akis',
    ad: 'Uyku bölümü',
    aciklama: 'Uyku durumu ve süresi bölümü.',
  },
  {
    cipa: 'ayar-bulten-ruh_hali',
    sayfa: 'isleyis/gunluk-akis',
    ad: 'Ruh hâli bölümü',
    aciklama: 'Çocuğun günün genel ruh hâli bölümü.',
  },
  {
    cipa: 'ayar-bulten-yarin_notlari',
    sayfa: 'isleyis/gunluk-akis',
    ad: 'Yarın için notlar bölümü',
    aciklama: 'Yarın için hatırlatma notları bölümü.',
  },
  {
    cipa: 'ayar-bulten-fotograflar',
    sayfa: 'isleyis/gunluk-akis',
    ad: 'Fotoğraflar bölümü',
    aciklama: 'Sınıf fotoğrafları bölümü.',
  },
  // 6 · Devamsızlık (G24 Görev 4). Metinler YEREL kopyadır —
  // `features/attendance-alerts/messages.ts`'ten DEĞER İTHAL EDİLMEZ (bu
  // dosyanın kendi kuralı — yukarıdaki başlık yorumu — settings kabuğu
  // eager, feature messages kendi lazy chunk'ında kalmalı).
  {
    cipa: 'ayar-uyari-kurallar',
    sayfa: 'isleyis/devamsizlik',
    ad: 'Uyarı kuralları',
    aciklama: 'Kaç gün devamsızlıkta hangi bildirimin gönderileceğini belirleyin.',
  },
  {
    cipa: 'ayar-uyari-resmi-yazi-sablonu',
    sayfa: 'isleyis/devamsizlik',
    ad: 'Resmî yazı şablonu',
    aciklama: 'Yazdırılıp elden teslim edilecek belgenin metni.',
  },
  // 6b · Evrak (G45 Faz 2 Görev 9). Metin YEREL kopyadır — bu dosyanın
  // kendi kuralı (yukarıdaki başlık yorumu). Devamsızlık'tan SONRA, Profilim'den
  // ÖNCE (spec §3 grup sırası: kayıt grubu içinde evrak → kvkk; Y3-3: ön kayıt
  // sayfası silindi).
  {
    cipa: 'ayar-belge-katalogu',
    sayfa: 'kayit/evrak',
    ad: 'Belge kataloğu',
    aciklama: 'Okulunun kullandığı belge türlerinin tam listesi ve sırası.',
  },
  // G55 Dalga 3 (spec §5.4, D-3) — bu iki kayıt artık kendi çıpalarına
  // bağlı (evrak-katalog-listesi.tsx'in başlık altındaki açıklama listesi);
  // önceden ÜÇÜ de 'ayar-belge-katalogu'ya bağlıydı. Üçüncü kayıt (üstteki
  // "Belge kataloğu") DEĞİŞMEDİ.
  {
    cipa: 'ayar-belge-zorunluluk',
    sayfa: 'kayit/evrak',
    ad: 'Belge zorunluluğu',
    aciklama: 'Bir belgenin zorunlu, koşullu ya da isteğe bağlı olduğunu buradan belirlersin.',
  },
  {
    cipa: 'ayar-belge-tarama-izni',
    sayfa: 'kayit/evrak',
    ad: 'Tarama yükleme izni',
    aciklama: 'Bir belge türü için taranmış kopya yüklenip yüklenemeyeceği her satırda ayrı ayrı açılır ya da kapatılır.',
  },
  // G46 Dalga B (spec §6.5) — sözleşme ek maddeleri kartı (features/settings/components/
  // sozlesme-ozel-hususlar-karti.tsx).
  {
    cipa: 'ayar-sozlesme-ozel-hususlar',
    sayfa: 'kayit/evrak',
    ad: 'Sözleşme ek maddeleri',
    aciklama: 'Kayıt sözleşmesinin resmî 19 maddesinden sonra basılan okul maddeleri; sürümlü, eski sürümler saklanır.',
  },
  // 7 · Profilim (izin yok — herkes)
  {
    cipa: 'ayar-ad-soyad',
    sayfa: 'hesabim/profil',
    ad: S.profil.alanlar.fullName.etiket,
    aciklama: S.profil.alanlar.fullName.aciklama,
  },
  {
    cipa: 'ayar-tema',
    sayfa: 'hesabim/profil',
    ad: S.profil.tema.etiket,
    aciklama: S.profil.tema.aciklama,
  },
  // Y6-6 kartı A8 / Y7-7 (G6) — Profilim > Uygulama kilidi. Çıpa, profil sayfasındaki
  // (routes/settings/hesabim/profil.tsx) `Card` `id`'sidir. Metin YEREL kopyadır
  // (`features/masaustu/messages.ts` `MASAUSTU_METIN.ayar`; bu dosyanın kendi kuralı, başlık
  // yorumu) — oradaki metin değişirse elle senkron tutulur.
  {
    cipa: 'ayar-uygulama-kilidi',
    sayfa: 'hesabim/profil',
    ad: 'Uygulama kilidi',
    aciklama: 'İLK ADIM açılışta ve bir süre kullanılmadığında parola sorar.',
  },
  // Y7-7 (G6, A1) — Profilim > Tanılama dosyası. Çıpa tanılama kartının (`features/masaustu/tanilama-karti.tsx`)
  // `id`'sidir; metin YEREL kopyadır (yukarıdaki kural).
  {
    cipa: 'ayar-tanilama',
    sayfa: 'hesabim/profil',
    ad: 'Tanılama dosyası',
    aciklama: 'Bir sorun yaşadığınızda destek için teknik kayıtları tek dosyada toplar.',
  },
  // G26 Bölüm 6 Görev 5 (D5) — Profilim > Sistemdeki Verilerim. Metin YEREL
  // kopyadır — `features/privacy/messages.ts`'ten DEĞER İTHAL EDİLMEZ (bu
  // dosyanın kendi kuralı, yukarıdaki başlık yorumu).
  {
    cipa: 'ayar-sistemdeki-verilerim',
    sayfa: 'hesabim/profil',
    ad: 'Sistemdeki verilerim',
    aciklama: 'Hakkınızda sistemde tutulan kayıtları buradan görebilirsiniz.',
  },
];

/** Türkçe büyük/küçük duyarsız arama (İ→i, I→ı) — ad VE açıklamada arar. Y4-8 (F10) — sayfası listelenmeyen
 * (ör. tek kampüste Kampüsler) ayarlar sonuçta yer almaz. */
export function aramaEslesenler(sorgu: string, kampusSayisi: number): AramaSonucu[] {
  const aranan = sorgu.trim().toLocaleLowerCase('tr');
  if (!aranan) return [];
  return AYAR_DIZINI
    .filter((ayar) => listelenirMi(sayfaRotasi(ayar.sayfa), kampusSayisi))
    .filter(
      (ayar) =>
        ayar.ad.toLocaleLowerCase('tr').includes(aranan) ||
        ayar.aciklama.toLocaleLowerCase('tr').includes(aranan),
    )
    .map((ayar) => ({ ...ayar, rota: sayfaRotasi(ayar.sayfa).rota, konum: sayfaKonumMetni(ayar.sayfa) }));
}
