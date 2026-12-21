// Arka uç (Y6-4 kartı A9, G4, G6, G11, G13): uygulamanın yerel sunucu katmanını sırayla başlatır ve durdurur.
//
// Başlatma sırası: sırlar (sirlar.ts) → veritabanı (goc.ts `veritabaniniHazirla`) → PostgREST → sahip okuması
// (gecit/oturum.ts `sahibiOku`) → ağ geçidi → sunucu programı kabuğu. Ağ geçidinin `efCagir`ı kabuğa sonradan
// bağlanan bir kapanıştır: kabuk kurulana dek ve bilinmeyen adda `null` (404) döner. Programlara verilen
// `SUPABASE_URL` ağ geçidinin adresidir (G11: yalnız üç değişken).
// Bir adım hata verirse o ana dek başlatılanlar TERS sırayla durdurulur ve hata yeniden fırlatılır.
// Durdurma sırası: zamanlayıcı, süren yedek ve süren imha → ağ geçidi → PostgREST → PostgreSQL → oturum sonu
// yardımcısı; `durdur` yinelenebilir ve hata fırlatmaz.
//
// Y6-5 kartı A5, G5: ağ geçidine verilen oturum yöneticisi, arka ucun tuttuğu ETKİN yöneticiye yönlendiren bir
// vekildir. Sahip yokken etkin yönetici oturum vermez; ilk kurulum (ilk-kurulum.ts) başarıyla bitince sahip yeniden
// okunur ve etkin yönetici onunla değişir. İlk kurulum tek uçuşludur: aynı anda yalnız bir kurulum koşar, sonraki
// çağrı öncekinin bitmesini bekler. Sahip zaten okunmuşsa yönetici yeniden kurulmaz (yenileme belirteci değişmez).
//
// Y6-6 kartı A10, G9, G10: arka uç uygulama kilidinin yöneticisini (kilit/yonetici.ts) kurar. Ağ geçidi her istekte
// kilidin `acik` olup olmadığını sorar; kilit `acik` değilken `oturumAl` null döner. `kilitle` kilidi kapatır ve oturum
// dönemini değiştirir (vekil üzerinden etkin yöneticinin `sifirla`sı): önceden verilmiş belirteçler ağ geçidinde geçmez.
// "Parola kuruldu" işareti `sirlariYaz(… kilitKuruldu: true)` ile yazılır. İlk kurulum ağ geçidinden geçmediği için
// kilit durumundan bağımsızdır.
//
// Y6-7 kartı A3, G3, G5: arka uç disk şifrelemesi izleyicisini (disk-sifreleme/izleyici.ts) ilk adımda kurar; ilk okuma
// öbür adımlarla birlikte yürür ve arkaUcuBaslat dönmeden (arka-uc-hazir satırından önce) beklenir. Ağ geçidinin sağlık
// kapısı her istekte izleyicinin son durumunu sorar (`saglikKilitliMi`): durum `acik` değilken — ilk okumadan önce de —
// kilitlidir; kilitli → açık geçişi yeniden başlatma istemez. İzleyici durdurucular listesinin ilk öğesidir: hem
// `durdur()`da hem başlatma yarıda düşünce (ters sırada, en son) durdurulur ve zamanlayıcısı kalmaz.
//
// Y7-1 kartı A6, G6: arka uç dosya deposunu (dosyalar/depo.ts, `yollar.dosyalarDizini`) kurar ve ağ geçidine verir.
// Hazır olduktan sonra (arka-uc-hazir satırından sonra) yetim temizliği (dosyalar/temizlik.ts) BEKLENMEDEN başlar:
// kayıtlar servis anahtarıyla PostgREST'ten okunur, `psql` ile silinir (gecit/dosya-kayit.ts). Temizlik açılışı
// bekletmez ve hata fırlatmaz; `durdur()` sürüyorsa önce onun bitmesini bekler (PostgREST ve PostgreSQL ona gerekir).
//
// Y7-3 kartı A4, G1, G7: arka uç sessiz gece işlerinin zamanlayıcısını (zamanlayici/zamanlayici.ts) ve bekleyen imha
// yöneticisini (zamanlayici/imha.ts) kurar. Zamanlayıcının ilk turu yetim temizliğinden sonra başlar ve açılışı
// bekletmez; ikisi de veritabanına doğrudan `psql` ile gider, bu yüzden sessiz işler uygulama kilitliyken ve disk
// şifrelemesi kapalıyken de koşar. Kalıcı silme kendiliğinden koşmaz, yalnız `imha.onayla` ile. `durdur()` süren işi ve
// o ana dek verilmiş imha çağrılarını bekler; sonra gelen imha çağrıları kapalı devre yanıt alır.
//
// Y7-6 kartı A7, G10, G11: oturum sonu yardımcısı (surec/nobetci.ts) disk izleyicisinden hemen sonra, sırlardan ve
// veritabanından ÖNCE başlar (ilk kurulum ve göç sırasında kapanan oturum da kapsanır); durdurucusu `postgres`inkinden
// önce listeye girer, yani PostgreSQL'den SONRA durur. Windows oturumu kapanırken PostgreSQL'i yardımcı durdurur;
// arka uç onu ne bekler ne denetler. Yardımcı yoksa ya da başlamazsa açılış sürer (yalnız günlükte uyarı).
//
// Y8-2 kartı A5, G9, G15, G16: açılışın İLK adımı yarım kalan geri yüklemeyi tamamlar ya da artığını siler
// (yedek/geri-yukle.ts `yarimKalaniTamamla`; izleyiciden ve yardımcıdan önce). Hazır olduktan sonra, beklenmeden, geri
// yüklemenin işlem kaydı yazılır (`backup.restored`, Y8-4 G12) ve eski verisi silinir ya da kenara alınır
// (`eskiVeriyiSil`, Y8-4 G9); yedeğin ilk turu ikisinden sonra başlar.
//
// Y8-5 kartı G7, L-10: geri yüklemenin sonundan hemen sonra (izleyiciden, yardımcıdan ve sırlardan önce) kümenin
// PG_VERSION'u denetlenir (surec/kume-surumu.ts); programın ana sürümü değilse `KumeSurumuHatasi` fırlatılır, hiçbir
// süreç başlamaz ve veri kökünde hiçbir dosya yazılmaz. Günlük olayı: kume-surumu-uyusmuyor (iki sayı).
//
// Y8-3 kartı A2, G3, G6, G9, G10: arka uç yedek yöneticisini (yedek/yonetici.ts) kurar; yönetici ağ geçidinin dosya
// deposunu kullanır (silme bekletmesi aynı nesnededir; depo bu yüzden veritabanından önce kurulur) ve kilitliyken de
// çalışır. Tur sırası: yetim temizliği ve geri yüklemenin sonu → yedeğin ilk turu → gece işlerinin ilk turu. Kurulu kümede bekleyen migration
// varsa ilki uygulanmadan önce `goc` yedeği alınır (`gocOncesi`); alınamazsa `GocYedegiHatasi` ile açılış düşer ve hiçbir
// migration koşmaz. `imha.onayla` önce `imha` yedeği alır; alınamazsa `yedek-alinamadi` döner ve hiçbir şey silinmez.
// `durdur()` zamanlayıcıdan sonra süren yedeği bırakır ve bitmesini bekler.
//
// Günlük olayları: arka-uc-basliyor, arka-uc-hazir (kurulum, uygulanan migration, program sayısı, süre), oturum-yok,
// arka-uc-durdu (süre), arka-uc-hatasi (yalnız hata adı ve türü / adımı; mesaj yol ya da kişisel değer
// taşıyabileceği için yazılmaz), oturum-yenilenemedi (hata adı). Electron'ı ithal etmez.
import fs from 'node:fs';
import type { GuvenliDepo } from '../ana/guvenli-depo.ts';
import type { DiskSifrelemeDurumu } from './disk-sifreleme/esle.ts';
import { diskIzleyici } from './disk-sifreleme/izleyici.ts';
import type { DiskOkuma } from './disk-sifreleme/oku.ts';
import { dosyaDeposu } from './dosyalar/depo.ts';
import { yetimleriTemizle } from './dosyalar/temizlik.ts';
import { efKabuguKur, type EfKabugu } from './ef-kabuk.ts';
import { dosyaKayitlari } from './gecit/dosya-kayit.ts';
import { gecidiBaslat } from './gecit/gecit.ts';
import { anahtarlariUret } from './gecit/jwt.ts';
import { oturumYoneticisi, sahibiOku, type Oturum, type OturumYoneticisi } from './gecit/oturum.ts';
import { veritabaniniHazirla, type GocOlayi, type GocSonucu } from './goc.ts';
import type { Gunluk } from './gunluk.ts';
import { ilkKurulumuYap, type IlkKurulumSonucu } from './ilk-kurulum.ts';
import { kilitYoneticisi, type KilitYoneticisi } from './kilit/yonetici.ts';
import { sirlariYaz, sirlariYukleVeyaUret } from './sirlar.ts';
import { KumeSurumuHatasi, kumeSurumunuDenetle } from './surec/kume-surumu.ts';
import { nobetciBaslat } from './surec/nobetci.ts';
import { postgrestDenetcisi } from './surec/postgrest.ts';
import { eskiVeriyiSil, geriYuklenenTarih, yarimKalaniTamamla } from './yedek/geri-yukle.ts';
import { geriYuklemeKaydi, gocYedegiAl, yedekYoneticisi, type YedekYoneticisi } from './yedek/yonetici.ts';
import type { Yollar } from './yollar.ts';
import { imhaYoneticisi, type ImhaYoneticisi } from './zamanlayici/imha.ts';
import { kosuKaydi } from './zamanlayici/kosu-kaydi.ts';
import { zamanlayiciKur } from './zamanlayici/zamanlayici.ts';

export interface ArkaUc {
  readonly baglanti: { adres: string; anonAnahtar: string };
  readonly kurulum: GocSonucu['kurulum'];
  readonly kilit: KilitYoneticisi;
  oturumAl(): Oturum | null; // kilit 'acik' değilken null
  kilitle(): boolean; // kilit.kilitle() + oturum.sifirla(); değiştiyse true
  kurulumGerekliMi(): boolean; // sahip üyeliği yokken true
  ilkKurulum(ham: unknown): Promise<IlkKurulumSonucu>; // tek uçuş; başarıda oturum yöneticisi yenilenir (G5)
  diskSifreleme(): DiskSifrelemeDurumu; // izleyicinin son bildiği durum (Y6-7 A3)
  diskSifrelemeYenile(): Promise<DiskSifrelemeDurumu>; // şimdi oku (tek uçuş); durdurulduysa son durum
  readonly imha: ImhaYoneticisi; // bekleyen imha (Y7-3 A4); `durdur()` başladıktan sonra kapalı devre yanıt verir
  // Y8-3 A2: yedek yöneticisi (yedek/yonetici.ts); kilitliyken de çalışır, hiçbir işlevi hata fırlatmaz.
  readonly yedek: YedekYoneticisi;
  // zamanlayıcı ve yedek turu → süren yedek bırakılır → süren imha → ağ geçidi → PostgREST → PostgreSQL → yardımcı →
  // izleyici; yinelenebilir, hata fırlatmaz
  durdur(): Promise<void>;
}

// Yedek başlığının program alanı (kapsayici.ts kuralı); verilmemişse ya da uymuyorsa "bilinmiyor".
const PROGRAM_SURUMU = /^[0-9A-Za-z.+-]{1,64}$/;

type Durdurucu = { ad: string; durdur: () => Promise<void> };

function sure(baslangic: number): number {
  return Math.round(performance.now() - baslangic);
}

// Hata satırının ayrıntısı: ad ve (varsa) tür, adım, çıkış kodu. Mesaj ve yığın yazılmaz.
function hataOzeti(hata: unknown): Record<string, unknown> {
  if (!(hata instanceof Error)) return { ad: typeof hata };
  const ozet: Record<string, unknown> = { ad: hata.name };
  const ek = hata as Error & { tur?: unknown; adim?: unknown; cikisKodu?: unknown };
  if (typeof ek.tur === 'string') ozet.tur = ek.tur;
  if (typeof ek.adim === 'string') ozet.adim = ek.adim;
  if (typeof ek.cikisKodu === 'number') ozet.cikisKodu = ek.cikisKodu;
  return ozet;
}

// Ters sırada durdurur; bir adımın hatası öbürlerini engellemez (günlüğe yalnız adım ve hata adı düşer).
async function tersSiradaDurdur(durduruculer: readonly Durdurucu[], gunluk: Gunluk): Promise<void> {
  for (const { ad, durdur } of [...durduruculer].reverse()) {
    try {
      await durdur();
    } catch (hata) {
      gunluk.uyari('arka-uc-durdurma-hatasi', { parca: ad, ...hataOzeti(hata) });
    }
  }
}

export async function arkaUcuBaslat(girdi: {
  yollar: Yollar;
  depo: GuvenliDepo;
  anahtarKaliciMi: () => boolean;
  gunluk: Gunluk;
  efDizini: string;
  izinliKoken: string;
  yoneticiAdi: string;
  tohumDosyasi?: string;
  ilerleme?: (olay: GocOlayi) => void;
  diskOkuyucu: { oku: () => Promise<DiskOkuma>; kaynak: 'okuma' | 'test-kipi' };
  surum?: string; // programın sürümü (yedek başlığına yazılır)
}): Promise<ArkaUc> {
  const { yollar, depo, anahtarKaliciMi, gunluk, efDizini, izinliKoken, yoneticiAdi, tohumDosyasi, ilerleme } = girdi;
  const program = girdi.surum !== undefined && PROGRAM_SURUMU.test(girdi.surum) ? girdi.surum : 'bilinmiyor';
  const baslangic = performance.now();
  const durduruculer: Durdurucu[] = [];
  gunluk.bilgi('arka-uc-basliyor', { tohum: tohumDosyasi !== undefined });

  // Y8-2 G15, Y8-4 G8, G10: ilk adım. Hazır işaretli geri yükleme ya da önceki veriye dönüş tamamlanır, işaretsiz artık
  // silinir; okunamayan işaret açılışı düşürmez. Yalnız dosya taşınamazsa hata çıkar ve açılış düşer.
  try {
    await yarimKalaniTamamla({ yollar, gunluk });
  } catch (hata) {
    gunluk.hata('arka-uc-hatasi', undefined, { asama: 'geri-yukleme', ...hataOzeti(hata) });
    throw hata;
  }

  // Y8-5 G7, L-10: geri yüklemenin sonundan hemen sonra, hiçbir süreç başlamadan ve veri kökünde hiçbir şey yazılmadan
  // kümenin ana sürümü denetlenir; programınkinden farklıysa açılış `KumeSurumuHatasi` ile düşer.
  try {
    kumeSurumunuDenetle(yollar.pgKumesi);
  } catch (hata) {
    if (hata instanceof KumeSurumuHatasi) {
      gunluk.hata('kume-surumu-uyusmuyor', undefined, { kume: hata.kume, program: hata.program });
    }
    gunluk.hata('arka-uc-hatasi', undefined, { asama: 'kume-surumu', ...hataOzeti(hata) });
    throw hata;
  }

  // İlk okuma kurulunca başlar (izleyici.ts); sonucu arka-uc-hazir'dan önce beklenir. `yenile()` HEMEN çağrılır ki
  // süren ilk okumaya bağlansın: veritabanı açılışından sonra çağrılsa ilk okuma bitmiş olur ve ikinci bir okuma başlar.
  const izleyici = diskIzleyici({ oku: girdi.diskOkuyucu.oku, kaynak: girdi.diskOkuyucu.kaynak, gunluk });
  const ilkOkuma = izleyici.yenile();
  durduruculer.push({ ad: 'disk-izleyici', durdur: async () => izleyici.durdur() });
  const saglikKilitliMi = (): boolean => izleyici.durum().durum !== 'acik';

  // Y7-6 A7: veritabanından ÖNCE başlar, PostgreSQL'den SONRA durur; yoksa ya da başlamazsa yalnız uyarı (G10).
  const nobetci = nobetciBaslat({ yollar, gunluk });
  durduruculer.push({ ad: 'nobetci', durdur: () => nobetci.durdur() });

  try {
    const { sirlar, kilitKuruldu } = await sirlariYukleVeyaUret({
      dosya: yollar.sirDosyasi,
      depo,
      kurulumTamamMi: fs.existsSync(yollar.kurulumIsareti),
      anahtarKaliciMi,
    });
    const kilit = kilitYoneticisi({
      dosya: yollar.kilitDosyasi,
      sirlar,
      depo,
      kilitKuruldu,
      isaretiYaz: () => sirlariYaz({ dosya: yollar.sirDosyasi, depo, sirlar, kilitKuruldu: true, anahtarKaliciMi }),
      // Saat her çağrıda yeniden okunur (sabit `Date.now` başvurusu tutulmaz).
      simdi: () => Date.now(),
    });
    const acikMi = (): boolean => kilit.durum() === 'acik';

    const dosyaDepo = dosyaDeposu({ dosyalarDizini: yollar.dosyalarDizini });
    const { sonuc, postgres } = await veritabaniniHazirla({
      yollar,
      sirlar,
      ilerleme,
      tohumDosyasi,
      gocOncesi: ({ postgres: pg, surum }) =>
        gocYedegiAl({ yollar, program, postgres: pg, dosyalar: dosyaDepo, kilit, sirlar, gunluk, surum }),
    });
    durduruculer.push({ ad: 'postgres', durdur: () => postgres.durdur() });

    const postgrest = postgrestDenetcisi({ yollar, sirlar });
    durduruculer.push({ ad: 'postgrest', durdur: () => postgrest.durdur() });
    const postgrestPortu = await postgrest.baslat(sonuc.port);

    let sahip = await sahibiOku(postgres.psql);
    if (sahip === null) gunluk.bilgi('oturum-yok');
    let etkin = oturumYoneticisi({ kullanici: sahip, jwtGizlisi: sirlar.jwtGizlisi });
    const oturum: OturumYoneticisi = {
      oturumAl: () => etkin.oturumAl(),
      yenile: (belirtec) => etkin.yenile(belirtec),
      kullaniciyiDogrula: (belirtec) => etkin.kullaniciyiDogrula(belirtec),
      sifirla: () => etkin.sifirla(),
    };
    const anahtarlar = anahtarlariUret({ jwtGizlisi: sirlar.jwtGizlisi });

    let kabuk: EfKabugu | null = null;
    const gecit = await gecidiBaslat({
      tercihPort: yollar.gecitPortu,
      izinliKoken,
      postgrestPortu,
      anahtarlar,
      oturum,
      acikMi,
      saglikKilitliMi,
      efCagir: async (ad, istek) => (kabuk !== null && kabuk.adlar.includes(ad) ? kabuk.cagir(ad, istek) : null),
      gunluk,
      dosyalar: { depo: dosyaDepo, psql: postgres.psql },
    });
    durduruculer.push({ ad: 'gecit', durdur: () => gecit.kapat() });

    kabuk = await efKabuguKur({
      efDizini,
      ortam: {
        SUPABASE_URL: gecit.adres,
        SUPABASE_ANON_KEY: anahtarlar.anon,
        SUPABASE_SERVICE_ROLE_KEY: anahtarlar.servis,
      },
      gunluk,
      gizliler: [
        anahtarlar.anon,
        anahtarlar.servis,
        sirlar.jwtGizlisi,
        sirlar.postgresParolasi,
        sirlar.authenticatorParolasi,
      ],
    });

    // G3: ilk okuma bitmeden açılış "hazır" olmaz (süren okumaya bağlanır; hata fırlatmaz).
    await ilkOkuma;

    gunluk.bilgi('arka-uc-hazir', {
      kurulum: sonuc.kurulum,
      uygulanan: sonuc.uygulanan,
      programlar: kabuk.adlar.length,
      sureMs: sure(baslangic),
    });

    // G6: beklenmez; yetimleriTemizle hata fırlatmaz (kendi uyarısını yazar).
    const kayitlar = dosyaKayitlari({ postgrestPortu, servisAnahtari: anahtarlar.servis, psql: postgres.psql });
    const temizlik = yetimleriTemizle({
      depo: dosyaDepo,
      kayitlar: () => kayitlar.tumu(),
      kayitSil: (kova, kimlikler) => kayitlar.kimlikleSil(kova, kimlikler),
      gunluk,
    });

    // Y8-2 G16, Y8-4 G9, G12: açılış başarılı. Önce `backup.restored` kaydı (tarih işaretten okunur), sonra eski verinin
    // silinmesi ya da kenara alınması (işaret da gider). Beklenmez, hata fırlatmaz; durdur() bitmesini bekler.
    const geriYuklemeSonu = (async () => {
      const tarih = await geriYuklenenTarih(yollar);
      if (tarih !== null) await geriYuklemeKaydi({ psql: postgres.psql, gunluk, tarih });
      await eskiVeriyiSil({ yollar, gunluk });
    })();

    // Y8-3 G3: yedeğin ilk turu ikisi de sonuçlanınca, gece işlerinin ilk turu yedeğin ilk turundan sonra başlar; ikisi
    // de açılışı bekletmez. Y7-3 G1, G7: kilit ve disk şifrelemesi durumuna bakmazlar.
    const yedek = yedekYoneticisi({
      yollar,
      program,
      postgres,
      dosyalar: dosyaDepo,
      kilit,
      sirlar,
      gunluk,
      aktor: () => sahip?.id ?? null,
    });
    const yedekIlkTur = yedek.baslat(Promise.all([temizlik, geriYuklemeSonu]));
    const zamanlayici = zamanlayiciKur({ kayit: kosuKaydi({ psql: postgres.psql }), gunluk, once: yedekIlkTur });
    const imhaIci = imhaYoneticisi({ psql: postgres.psql, aktor: () => sahip?.id ?? null, gunluk });

    let durdurma: Promise<void> | null = null;
    let kurulumSirasi: Promise<unknown> = Promise.resolve();
    const bilinmeyen: IlkKurulumSonucu = { tamam: false, hata: 'bilinmeyen' };

    // Köprü arka ucu kapanırken de görür; durdurma başladıktan sonra gelen çağrı yöneticiye ulaşmaz (silme başlamaz).
    // G10: onay önce `imha` yedeği alır; yedek alınamazsa ya da bu arada durdurma başladıysa hiçbir şey silinmez.
    const imha: ImhaYoneticisi = {
      durum: async () => (durdurma === null ? imhaIci.durum() : { tamam: false }),
      onayla: async (beklenen) => {
        if (durdurma !== null) return { tamam: false, hata: 'bilinmeyen' };
        const oncesi = await yedek.al('imha');
        if (!oncesi.tamam) return { tamam: false, hata: 'yedek-alinamadi' };
        if (durdurma !== null) return { tamam: false, hata: 'bilinmeyen' };
        return imhaIci.onayla(beklenen);
      },
      ertele: async () => (durdurma === null ? imhaIci.ertele() : false),
      bekle: () => imhaIci.bekle(),
    };

    // Sahip yeni yazıldıysa etkin yönetici onunla değişir; okunamazsa false.
    async function sahibiYenile(): Promise<boolean> {
      if (sahip !== null) return true;
      try {
        const yeni = await sahibiOku(postgres.psql);
        if (yeni === null) return false;
        sahip = yeni;
        etkin = oturumYoneticisi({ kullanici: yeni, jwtGizlisi: sirlar.jwtGizlisi });
        return true;
      } catch (hata) {
        gunluk.uyari('oturum-yenilenemedi', hataOzeti(hata));
        return false;
      }
    }

    async function kurulumKos(ham: unknown): Promise<IlkKurulumSonucu> {
      if (durdurma !== null) return bilinmeyen;
      const kurulumSonucu = await ilkKurulumuYap({
        ham,
        psql: postgres.psql,
        postgrestPortu,
        jwtGizlisi: sirlar.jwtGizlisi,
        yoneticiAdi,
        gunluk,
      });
      if (kurulumSonucu.tamam || kurulumSonucu.hata === 'zaten-kurulu') {
        return (await sahibiYenile()) ? kurulumSonucu : bilinmeyen;
      }
      return kurulumSonucu;
    }

    return {
      baglanti: Object.freeze({ adres: gecit.adres, anonAnahtar: anahtarlar.anon }),
      kurulum: sonuc.kurulum,
      kilit,
      oturumAl: () => (acikMi() ? oturum.oturumAl() : null),
      kilitle() {
        const degisti = kilit.kilitle();
        oturum.sifirla();
        return degisti;
      },
      kurulumGerekliMi: () => sahip === null,
      ilkKurulum(ham) {
        const is = kurulumSirasi.then(() => kurulumKos(ham)).catch(() => bilinmeyen);
        kurulumSirasi = is;
        return is;
      },
      diskSifreleme: () => izleyici.durum(),
      diskSifrelemeYenile: () => izleyici.yenile(),
      imha,
      yedek,
      durdur() {
        durdurma ??= (async () => {
          const durdurmaBaslangici = performance.now();
          await zamanlayici.durdur();
          await yedek.durdur();
          await imhaIci.bekle();
          await temizlik;
          await geriYuklemeSonu;
          await tersSiradaDurdur(durduruculer, gunluk);
          gunluk.bilgi('arka-uc-durdu', { sureMs: sure(durdurmaBaslangici) });
        })();
        return durdurma;
      },
    };
  } catch (hata) {
    gunluk.hata('arka-uc-hatasi', undefined, hataOzeti(hata));
    await tersSiradaDurdur(durduruculer, gunluk);
    throw hata;
  }
}
