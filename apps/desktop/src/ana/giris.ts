// Electron ana süreci (Y6-3 kartı P3; Y6-4 kartı P4; Y6-5 kartı A8): uygulamanın açılış ve kapanış sırası. Karar
// veren kurallar `kurallar/` altındaki saf işlevlerdedir; bu dosya yalnız sırayı kurar. Ortamdan ILKADIM_VERI
// okunur (paketsiz kip, Y6-3 G6); tohum yalnız paketsiz kipte `--tohum` argümanıyla uygulanır (Y6-4 G12).
// Y6-7 kartı G1, G4: disk şifrelemesi okuyucusu burada kurulur. Ortam nesnesi `testKipiDegeri`ne verilir (test kipi
// değişkenini yalnız paketsiz kipte o okur, cekirdek/disk-sifreleme/test-kipi.ts); test kipi değeri yoksa gerçek okuyucu
// `SystemRoot` altındaki powershell.exe ile okur. `SystemRoot` mutlak bir yol değilse okuma yapılmaz, sonuç "okunamadı".
//
// Açılış sırası (Y6-5 kartı A8):
//   0. (Y6-8 kartı A3) paketli program uzaktan hata ayıklama anahtarıyla başlatıldıysa günlüğe `yasak-anahtar`
//      (yalnız veri kökü varsa) ve çıkış 1; sonraki adımların hiçbiri koşmaz
//   1. yollar çözülür; veri kökü yoksa stderr ILKADIM_VERI_YOK, çıkış 3
//   2. veri kökünün sahibi ve izinleri hazırlanır (cekirdek/veri-koku.ts); güvenilmezse Türkçe kutu ya da `--duman`da
//      stderr DUMAN_VERI_KOKU_HATASI <tür>, çıkış 6 (G17). Bu adımdan önce veri köküne hiçbir şey yazılmaz
//   3. userData veri kökü altına alınır, app:// şeması kaydedilir (ikisi de `ready`den önce), tek örnek kilidi;
//      alınamazsa hiçbir şey yazmadan çıkış 0 (kilit arka uçtan ÖNCE alınır)
//   4. `ready`: günlük, beklenmeyen hata yakalama (Y6-3 G12), uygulama menüsünün kaldırılması (Y6-3 G11), arayüz
//      denetimi (`index.html` ve `acilis.html`; biri yoksa çıkış 4)
//   5. açılış durumu `aciliyor` (ilk kurulum = kurulum işareti dosyası yok, yüzde 0)
//   6. oturum kuralları ve şema işleyicisi (API kökeni okuyucuyla; arka uç hazır olana dek liste boş) ve köprüler
//   7. ana pencere kapı sayfasıyla (`acilis.html`) açılır — arka uçtan ÖNCE (G6)
//   8. arka uç (cekirdek/arka-uc.ts) başlatılır; her ilerleme olayı yüzdeyi günceller (G10). Başarı: durum
//      `kurulum-gerekli` ya da `hazir`. Hata (Y8-1 kartı A1, G5): durum `hata` (nedeni `kurallar/acilis-hatasi.ts`
//      verir) ve kapı sayfası açılış hata ekranını çizer; program açık kalır, "Kapat" ya da pencerenin çarpısı olağan
//      kapanışla çıkar (0). `--duman`da stderr DUMAN_ARKA_UC_HATASI, Windows oturumu biterken ya da pencere yokken
//      ekran yok, çıkış 5; kapanış zaten sürüyorsa o yol çıkar. Windows hata kutusunda yalnız üç durum kalır
//      (K-Y8-19 a): veri kökü güvenilmez (adım 2), arayüz dosyaları eksik (adım 4), beklenmeyen hata
//   9. ilk kurulum köprüsü arka ucun `ilkKurulum`unu çağırır; `tamam` ya da `zaten-kurulu`da durum `hazir` olur
//  10. son pencere kapanınca uygulama kapanır
// `--duman` (G9): `DUMAN_OK` arka uç hazır olduktan VE ilk sayfa yüklendikten sonra yazılır, uygulama arka ucu
// durdurarak kapanır.
// Kapanış (Y6-4 G13; Y6-5 G8): `before-quit` ilk çağrıda durdurulur. Arka uç hâlâ açılıyorsa açılışın bitmesi
// beklenir (en çok ILK_KURULUM_KAPANIS_SINIRI_MS; kurulum iptal EDİLMEZ), sonra arka uç kapatılır (ağ geçidi →
// PostgREST → PostgreSQL → oturum sonu yardımcısı; en çok 20 sn) ve `app.quit()` ile düzgün çıkılır (`app.exit`
// tarayıcı deposunu diske yazmadan çıkar). Beklenmeyen hatada önce arka uç durdurulmaya çalışılır (en çok 10 sn),
// sonra 1 koduyla çıkılır.
// Windows oturumu biterken (Y6-8 kartı K-Y6-26, sanal makine ölçümü): Windows `before-quit`i yayımlamaz ve oturum
// sonu sorusundan kısa süre sonra veritabanı süreçlerini (PostgreSQL, PostgREST) kendisi sonlandırır; ana süreç onları
// durduramaz (ne eşzamansız durdurma ne pg_ctl ne de işaret borusu yarışı kazanır). Bu yüzden burada durdurma
// DENENMEZ: ilk `query-session-end`te (yoksa `session-end`te; ikisi birden gelirse yalnız ilki) günlüğe olay ve
// nedenler yazılır, `preventDefault` ÇAĞRILMAZ (Windows kapanışı engelleyen program ekranını göstermesin, oturum
// gerçekten bitsin) ve uygulama `app.quit()` ile kapanır (oturum sonu iptal edilirse de veritabanısız açık kalmasın);
// `before-quit` durdurmaz. Temiz duruşu oturum sonu yardımcısı sağlar (Y7-6 kartı K-Y7-27, G12;
// cekirdek/surec/nobetci.ts, arka uçla başlar): kapanış önceliğini en yükseğe alır, oturum sonu sorusunda önce
// PostgREST'i durdurur (Y9-1c kartı P2: kapanış sürerken yeni veritabanı bağlantısı açmasın), sonra PostgreSQL'e hızlı
// kapanış işaretini yollar ve küme durana dek (toplam en çok 4 sn) yanıtı tutar. Yardımcı yoksa ya da çalışmazsa,
// ya da ana sürecin bir `psql` çağrısı tam kapanışa denk gelirse (K-Y9-38) veri yine korunur; sonraki açılış
// PostgreSQL'in kurtarmasıyla açılır.
//
// Uygulama kilidi (Y6-6 kartı A11, G11, G12, G13, G16):
//   - açılış durumunun aşaması tek yerde hesaplanır (`acilisDurumu`): sır hatası + emanet → `sir-kurtarma` · arka uç
//     düştü → `hata` (Y8-1) · arka uç açılıyor → `aciliyor` · sahip yok → `kurulum-gerekli` · kilit `parola-yok` →
//     `parola-belirle` · `kilitli` → `kilitli` · `bozuk` → `kilit-bozuk` · `acik` → `hazir` (dönüş yoluyla);
//   - kilitleme sırası (G11): dönüş yolu saklanır → kilit kapanır, oturum dönemi değişir → ikincil pencereler sormadan
//     kapanır → ana pencere SORMADAN kapı sayfasına gider ve gezinti geçmişi silinir;
//   - kendiliğinden kilit: `powerMonitor`ın `lock-screen`, `suspend`, `resume` olayları ve boşta denetimi
//     (`kilit-olaylari.ts`); etkinliği preload bildirir;
//   - sırların kurtarılması (G16): arka uç sır hatasıyla (`eksik` / `cozulemedi`) düşerse, `--duman` değilse ve kilit
//     dosyasında emanet varsa çıkış yerine `sir-kurtarma` aşamasına geçilir; doğru kurtarma anahtarıyla sırlar yeni
//     depoyla yazılır ve arka uç baştan başlatılır (hata durumu sıfırlanır). Yeniden başlatma da düşerse adım 8'in
//     hata yolu (açılış hata ekranı; Y8-1).
// Saat her okumada `Date.now()` çağrısıyla alınır. Günlüğe kilit olayları yalnız adı ve nedeniyle yazılır.
//
// Yedeğin günlük kullanımı (Y8-3 kartı A1, G4, G5; karar `kurallar/kapanis.ts`):
//   - açılış durumu: kilit `acik` iken yedek klasörü kararı verilmemişse (`yedek.klasorSorulacakMi()`) `yedek-klasoru`;
//     kapanış yedeği sürerken ya da durmuşken her şeyden önce `kapaniyor` (adım yöneticinin süren adımıdır);
//   - ana pencerenin çarpısı (`close`): `--duman`, Windows oturum sonu, süren çıkış (`app.quit()`, beklenmeyen hata),
//     arka uç yok, parola yok, kilit bozuk → bugünkü kapanış. Yoksa kapanış durdurulur ve yöneticiye yedek gerekip
//     gerekmediği sorulur: gerekmiyorsa pencere yeniden kapatılır (bugünkü kapanış, kaydedilmemiş değişiklik sorusu
//     dahil). Gerekiyorsa ana pencere kapı sayfasına gider (kaydedilmemiş değişiklik sorusu önce çıkar; "Sayfada kal"
//     kapanışı iptal eder), program kilitlenir, ikincil pencereler kapanır, kapanış yedeği alınır ve program kapanır.
//     Yedek alınamazsa kapanış ekranı nedeni söyler: "Yeniden dene" ya da "Yedeklemeden kapat" (yöneticiye iptal,
//     sonra `app.quit()`; süren yedeği arka ucun `durdur()`u bırakır). Kapanış ekranındayken çarpı hiçbir şey yapmaz;
//     oturum sonu yine bekletmeden kapatır. Klasör kopyası tutmasa da yedek alındıysa program kapanır.
//
// Geri yükleme ve kopya kapatma (Y8-4 kartı P2; sıra ve evreler `geri-yukleme-akisi.ts`tedir):
//   - açılış durumunun önceliği: `kapaniyor` → akışın aşamaları (`geri-yukleme`, `geri-yukleniyor`,
//     `geri-yukleme-bitti`, `kopya-kapatiliyor`) → kapatılmış kopyada `kopya-kapali` → yukarıdaki aşamalar;
//   - akış arka ucu durdurur (`arkaUc` hemen null olur) ve yeniden açar. Her açılış sır kurtarma bayrağını ve önceki
//     hata durumunu sıfırlar; kapatılmış kopyada arka uç HİÇ başlatılmaz (`--duman` yine `DUMAN_OK` ile biter);
//   - iş sürerken pencerenin çarpısı yoksayılır (`mesgul`, G14); Windows oturum sonu yine kapatır;
//   - geri yüklenen veri açılmadıysa hata ekranı "Önceki verilere dön"ü sunar (G8): önceki veri dururken sır hatası da
//     `sir-kurtarma` değil `hata` aşamasına gider.
//
// Güncelleme (Y8-5 kartı P2; sıra `guncelleme-akisi.ts`te, denetim ve indirme `cekirdek/guncelleme/yonetici.ts`te):
//   - ortam nesnesi `guncellemeTestAdresi`ne verilir (test kipi değişkenini yalnız paketsiz kipte o okur); paketli
//     programda ya da test kipinde güncelleme etkindir, değilse kütüphane hiç yüklenmez (L-13);
//   - yönetici arka uç ilk kez hazır olunca başlar, kapanışta durur;
//   - açılış durumunun önceliği: `kapaniyor` → `guncelleniyor` → yukarıdaki aşamalar; kurulum sürerken pencerenin
//     çarpısı yoksayılır (`mesgul`); tören penceresi açıkken kurulum engellidir (L8);
//   - kurucu başlayınca (paketsizde başlatılmadan) program `app.quit()` ile kapanır.
import { app, BrowserWindow, dialog, Menu, powerMonitor, safeStorage, type WebContents } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AcilisDurumu,
  IlkKurulumSonucu,
  YedekAlmaHatasi,
  YedekAlmaSonucu,
} from '../../../../packages/shared/src/masaustu-kopru.js';
import { ilerlemeYuzdesi } from '../cekirdek/acilis-ilerleme.ts';
import { arkaUcuBaslat, type ArkaUc } from '../cekirdek/arka-uc.ts';
import { diskOkuyucu, type DiskOkuma } from '../cekirdek/disk-sifreleme/oku.ts';
import { testKipiDegeri, testKipiOkuyucu } from '../cekirdek/disk-sifreleme/test-kipi.ts';
import { kurulumKimligi } from '../cekirdek/goc.ts';
import { guncellemeTestAdresi } from '../cekirdek/guncelleme/test-kipi.ts';
import { guncellemeYoneticisi } from '../cekirdek/guncelleme/yonetici.ts';
import { gunlukAc, type Gunluk } from '../cekirdek/gunluk.ts';
import { VARSAYILAN_BOSTA } from '../cekirdek/kilit/bosta.ts';
import { emanetBeklemeSn, emanettenKurtar, emanetVarMi } from '../cekirdek/kilit/sir-kurtarma.ts';
import { SirHatasi, sirlariYaz } from '../cekirdek/sirlar.ts';
import { VeriKokuGuvenlikHatasi, veriKokunuHazirla } from '../cekirdek/veri-koku.ts';
import { ayarOku, kurulumuEkle } from '../cekirdek/yedek/ayar.ts';
import { geriYukle, oncekiVeriVarMi, oncekiVeriyeDon, yedegiSina } from '../cekirdek/yedek/geri-yukle.ts';
import { yedekBasligiOku } from '../cekirdek/yedek/kapsayici.ts';
import { kopyaKapaliMi, kopyayiKapaliYaz } from '../cekirdek/yedek/kopya-kapali.ts';
import { VeriKokuHatasi, yollariCoz, type Yollar } from '../cekirdek/yollar.ts';
import { ANA_MESAJLAR } from '../mesajlar/ana.ts';
import { geriYuklemeAkisi } from './geri-yukleme-akisi.ts';
import { guncellemeAkisi } from './guncelleme-akisi.ts';
import { guncelleyiciKur } from './guncelleyici.ts';
import { guvenliDepoOlustur } from './guvenli-depo.ts';
import { kilitOlaylariniBagla, type KilitNedeni } from './kilit-olaylari.ts';
import { kopruleriBagla } from './kopruler/bagla.ts';
import type { SirKurtarmaSonucu } from './kopruler/kilit.ts';
import { acilisHataNedeni } from './kurallar/acilis-hatasi.ts';
import { tohumKarari, yasakAnahtarVarMi, yerelDurumdaAnahtarVarMi } from './kurallar/baslatma.ts';
import { kapanisKarari, type KapanisGirdisi } from './kurallar/kapanis.ts';
import { donusYolu } from './kurallar/kilit.ts';
import { konsolKaydi, sahneAdresiMi } from './kurallar/pencere.ts';
import { baslangicDenetimi, UYGULAMA_KOKENI } from './kurallar/sema.ts';
import { oturumKurallariniKur } from './oturum-kurallari.ts';
import { dosyaAcici } from './kopruler/dosya-ac.ts';
import { anaPencereAc, pencereKurallariniKur, pencereyiOneGetir, type PencereAyari } from './pencere.ts';
import { dosyaVarMi, semaIsleyicisiniKur, semayiKaydet } from './uygulama-semasi.ts';

const DUMAN_SURESI_MS = 300_000;
const KAPANIS_SINIRI_MS = 20_000;
const HATA_KAPANIS_SINIRI_MS = 10_000;
const ILK_KURULUM_KAPANIS_SINIRI_MS = 90_000; // G8: kapanışta süren açılışın beklenme sınırı
const KAPANIS_DENETIM_SINIRI_MS = 5_000; // Y8-3 G4: yanıt gelmezse kapanış ekranı açılır ("Yedeklemeden kapat" çalışır)
const ARKA_UC_HATA_KODU = 5;
const VERI_KOKU_HATA_KODU = 6; // G17
const DERLEME_DIZINI = import.meta.dirname; // dist/ana
const KAYNAK_KOKU = path.resolve(DERLEME_DIZINI, '..', '..'); // apps/desktop (paketsiz kip)

const duman = process.argv.includes('--duman');
const paketli = app.isPackaged;
const simdi = (): number => Date.now();
const ortam = process.env;

function yollariBul(): Yollar {
  try {
    return yollariCoz({
      paketli,
      kaynakKoku: paketli ? process.resourcesPath : KAYNAK_KOKU,
      ortam,
    });
  } catch (hata) {
    if (!(hata instanceof VeriKokuHatasi)) throw hata;
    console.error('ILKADIM_VERI_YOK');
    process.exit(3);
  }
}

// Y6-8 kartı A3, K-Y6-24 (a): paketli program uzaktan hata ayıklama anahtarıyla başlatıldı. Pencere, arka uç ve tek
// örnek kilidi yok; çıkış 1. Günlüğe `yasak-anahtar` yalnız veri kökü ZATEN varsa yazılır: kök burada yaratılmaz,
// çünkü izinleri hazırlanmamış bir veri kökü açılmamalıdır (adım 2). Argümanın kendisi günlüğe yazılmaz.
function yasakAnahtarlaCik(): void {
  try {
    const { veriKoku, gunlukDizini } = yollariCoz({ paketli, kaynakKoku: process.resourcesPath, ortam });
    if (fs.existsSync(veriKoku)) gunlukAc({ dizin: gunlukDizini }).uyari('yasak-anahtar');
  } catch {
    // Veri kökü çözülemedi: yalnız çıkılır.
  }
  app.exit(1);
}

// Adım 2: veri kökü güvenilir ve hedef izin biçimindeyse true; değilse kullanıcıya bildirilir, çıkış 6 istenir ve
// false döner (çağıran başka hiçbir şey yapmaz). İletiler yol ve kimlik taşımaz.
function veriKokuHazirMi(yollar: Yollar): boolean {
  try {
    veriKokunuHazirla(yollar.veriKoku);
    return true;
  } catch (hata) {
    if (!(hata instanceof VeriKokuGuvenlikHatasi)) throw hata;
    if (duman) console.error(`DUMAN_VERI_KOKU_HATASI ${hata.tur}`);
    else {
      const ileti = hata.tur === 'guvenilmez' ? ANA_MESAJLAR.hata.veriKokuGuvenilmez : ANA_MESAJLAR.hata.veriKokuIzin;
      dialog.showErrorBox(ANA_MESAJLAR.hata.baslik, ileti);
    }
    app.exit(VERI_KOKU_HATA_KODU);
    return false;
  }
}

// Y6-7 kartı G1, G4: test kipi değeri varsa onun okuyucusu, yoksa veri kökünün sürücüsünü okuyan gerçek okuyucu.
function diskOkuyucusuKur(yollar: Yollar): { oku: () => Promise<DiskOkuma>; kaynak: 'okuma' | 'test-kipi' } {
  const deger = testKipiDegeri({ paketli, ortam });
  if (deger !== null) return { oku: testKipiOkuyucu(deger), kaynak: 'test-kipi' };
  const sistemKoku = ortam.SystemRoot;
  if (sistemKoku === undefined || !path.win32.isAbsolute(sistemKoku)) {
    return { oku: async () => ({ ham: null, sureMs: 0, hata: 'surec' }), kaynak: 'okuma' };
  }
  return { oku: diskOkuyucu({ veriKoku: yollar.veriKoku, sistemKoku }), kaynak: 'okuma' };
}

// Chromium şifreleme anahtarını `Local State` dosyasına gecikmeyle yazar (Y6-4 G5); dosya yoksa ya da okunamazsa null.
function yerelDurumMetni(): string | null {
  try {
    return fs.readFileSync(path.join(app.getPath('userData'), 'Local State'), 'utf8');
  } catch {
    return null;
  }
}

// İş `ms` içinde biterse true; bitmezse false (iş sürmeye devam eder, beklenmez).
function sinirla(is: Promise<unknown>, ms: number): Promise<boolean> {
  return new Promise((coz) => {
    const zamanlayici = setTimeout(() => coz(false), ms);
    is.then(
      () => {
        clearTimeout(zamanlayici);
        coz(true);
      },
      () => {
        clearTimeout(zamanlayici);
        coz(true);
      },
    );
  });
}

function calistir(yollar: Yollar): void {
  const gunluk: Gunluk = gunlukAc({ dizin: yollar.gunlukDizini });
  const surum = app.getVersion();
  gunluk.bilgi('acilis', { surum, paketli });

  // Başlatılmış (ya da başlatılmakta olan) arka uç; başlamadıysa ya da başlatma düştüyse null.
  let arkaUcSozu: Promise<ArkaUc | null> = Promise.resolve(null);
  // Hazır arka uç (açılış bitene dek null); köprüler ve köken okuyucusu bunu okur.
  let arkaUc: ArkaUc | null = null;
  let arkaUcAciliyor = false;

  // Arka uç durdurulur; `ms` aşılırsa günlüğe yazılır ve beklemeden false dönülür. Hata fırlatmaz.
  async function arkaUcuDurdur(ms: number): Promise<boolean> {
    const is = arkaUcSozu.then((hazir) => hazir?.durdur());
    const durdu = await sinirla(is, ms);
    if (!durdu) gunluk.uyari('arka-uc-durdurma-zaman-asimi', { sinirMs: ms });
    return durdu;
  }

  // Arka uç durdurulmaya çalışılır, sonra `kod` ile çıkılır (yalnız ilk çağrı).
  let zorlaCikiliyor = false;
  function durdurVeCik(kod: number): void {
    if (zorlaCikiliyor) return;
    zorlaCikiliyor = true;
    void arkaUcuDurdur(HATA_KAPANIS_SINIRI_MS).then(() => app.exit(kod));
  }

  // Y6-3 G12: beklenmeyen hata günlüğe yazılır, Türkçe hata kutusu gösterilir (duman koşusunda gösterilmez); Y6-4
  // G13: arka uç durdurulmaya çalışılır, çıkış 1.
  let cikiliyor = false;
  const beklenmeyenHata = (hata?: unknown, ayrinti?: Record<string, unknown>): void => {
    gunluk.hata('beklenmeyen-hata', hata, ayrinti);
    if (!cikiliyor && !duman) dialog.showErrorBox(ANA_MESAJLAR.uygulamaAdi, ANA_MESAJLAR.hata.beklenmeyen);
    cikiliyor = true;
    durdurVeCik(1);
  };
  process.on('uncaughtException', (hata) => beklenmeyenHata(hata));
  process.on('unhandledRejection', (neden) => beklenmeyenHata(neden));
  app.on('render-process-gone', (_olay, _icerik, ayrinti) => {
    if (cikiliyor || ayrinti.reason === 'clean-exit') return;
    beklenmeyenHata(undefined, { neden: ayrinti.reason, kod: ayrinti.exitCode });
  });
  // Y6-8 kartı A4, K-Y6-25 (a): hata düzeyindeki konsol iletisi `konsol-hata` olayıyla yazılır; yalnız kaynak dosya
  // adı ve satır (konsolKaydi), ileti metni hiçbir yere yazılmaz.
  app.on('web-contents-created', (_olay, icerik) => {
    icerik.on('console-message', (ayrinti) => {
      const kayit = konsolKaydi({ duzey: ayrinti.level, kaynak: ayrinti.sourceId, satir: ayrinti.lineNumber });
      if (kayit !== null) gunluk.hata('konsol-hata', undefined, kayit);
    });
  });

  // Y6-6: kendiliğinden kilit olayları (hazirOlunca bağlar); kapanışta bırakılır.
  let kilitOlaylari: { etkinlik(): void; durdur(): void } | null = null;
  // Y7-1 kartı G15: dosya açıcının `goruntule` klasörünü boşaltır (hazirOlunca bağlar); kapanışta çağrılır.
  let goruntuleyiBosalt: () => void = () => undefined;
  // Y8-5 kartı G1: güncelleme yöneticisinin sayacını ve süren işini bırakır (hazirOlunca bağlar); kapanışta çağrılır.
  let guncellemeyiDurdur: () => void = () => undefined;

  // G8: arka uç hâlâ açılıyorsa (ilk kurulum dahil) açılışın bitmesi beklenir; kurulum iptal edilmez.
  async function kapanistaDurdur(): Promise<void> {
    kilitOlaylari?.durdur();
    guncellemeyiDurdur();
    if (arkaUcAciliyor) {
      gunluk.bilgi('kapanis-acilis-bekleniyor');
      if (!(await sinirla(arkaUcSozu, ILK_KURULUM_KAPANIS_SINIRI_MS))) {
        gunluk.uyari('arka-uc-acilis-zaman-asimi', { sinirMs: ILK_KURULUM_KAPANIS_SINIRI_MS });
      }
    }
    await arkaUcuDurdur(KAPANIS_SINIRI_MS);
    goruntuleyiBosalt();
  }

  // G13: ilk `before-quit` durdurulur, arka uç kapanınca `app.quit()` yeniden çağrılır ve bu kez geçer.
  let kapanis: 'yok' | 'suruyor' | 'bitti' = 'yok';
  app.on('before-quit', (olay) => {
    cikiliyor = true;
    if (kapanis === 'bitti') return;
    olay.preventDefault();
    if (kapanis === 'suruyor') return;
    kapanis = 'suruyor';
    void kapanistaDurdur().then(() => {
      kapanis = 'bitti';
      app.quit();
    });
  });
  // Windows oturumu biterken (dosya başındaki "Kapanış"): yalnız ilk olay; durdurma denenmez (veritabanını oturum sonu
  // yardımcısı durdurur), uygulama kapanır.
  // Günlüğe hangi olayın tetiklediği (`sorgu` = query-session-end, `bitis` = session-end) ve Windows'un bildirdiği
  // nedenler yazılır.
  let oturumBitiyor = false;
  const oturumSonu = (olay: 'sorgu' | 'bitis', nedenler: readonly string[]): void => {
    if (oturumBitiyor) return;
    oturumBitiyor = true;
    cikiliyor = true;
    kapanis = 'bitti';
    gunluk.bilgi('oturum-sonu', { olay, nedenler });
    setImmediate(() => app.quit());
  };
  app.on('browser-window-created', (_olay, pencere) => {
    pencere.on('query-session-end', (olay) => oturumSonu('sorgu', olay.reasons));
    pencere.on('session-end', (olay) => oturumSonu('bitis', olay.reasons));
  });

  Menu.setApplicationMenu(null);

  let anaPencere: BrowserWindow | undefined;
  app.on('second-instance', () => {
    gunluk.bilgi('ikinci-ornek');
    pencereyiOneGetir(anaPencere ?? BrowserWindow.getAllWindows()[0]);
  });
  app.on('window-all-closed', () => app.quit());
  if (duman) {
    setTimeout(() => {
      console.error('DUMAN_ZAMAN_ASIMI');
      durdurVeCik(2);
    }, DUMAN_SURESI_MS).unref();
  }

  // G9: ilk sayfa yüklenmiş VE arka uç hazır (durum `aciliyor` değil) olunca DUMAN_OK; uygulama kapanır.
  let dumanArkaUcHazir: () => void = () => undefined;
  const dumanArkaUcSozu = new Promise<void>((coz) => {
    dumanArkaUcHazir = coz;
  });
  function dumanaBagla(icerik: WebContents): void {
    const sayfaYuklendi = new Promise<void>((coz) => icerik.once('did-finish-load', () => coz()));
    icerik.once('did-fail-load', (_olay, kod) => {
      console.error(`DUMAN_YUKLEME_HATASI ${kod}`);
      durdurVeCik(1);
    });
    void Promise.all([sayfaYuklendi, dumanArkaUcSozu]).then(() => {
      const s = process.versions;
      console.log(`DUMAN_OK electron=${s.electron} chrome=${s.chrome} node=${s.node}`);
      app.quit();
    });
  }

  async function hazirOlunca(): Promise<void> {
    const arayuzVar =
      baslangicDenetimi({ webDizini: yollar.webDizini, dosyaVarMi }) === 'tamam' &&
      dosyaVarMi(path.join(path.resolve(yollar.webDizini), 'acilis.html'));
    if (!arayuzVar) {
      gunluk.hata('arayuz-yok');
      if (duman) console.error('ILKADIM_WEB_YOK');
      else dialog.showErrorBox(ANA_MESAJLAR.hata.baslik, ANA_MESAJLAR.hata.arayuzYok);
      app.exit(4);
      return;
    }

    // Adım 5: açılış durumu (ana süreçte tek kaynak; kapı sayfası yoklar, G2; Y6-6 kartı A11).
    let yuzde = 0;
    let ilkKurulum = !fs.existsSync(yollar.kurulumIsareti);
    let sirKurtarma = false; // G16: arka uç sır hatasıyla düştü, emanet var
    // Y8-1 A1: arka uç açılamadı, kapı hata ekranını çizer (bayrakları akış hesaplar, Y8-4 A1).
    let acilisHatasi: Extract<AcilisDurumu, { asama: 'hata' }> | null = null;
    let donus: string | null = null; // G11: kilit açılınca dönülecek uygulama içi yol
    // Y8-3 G4: kapanış ekranı (null = kapanış yedeği yok). `hata` doluysa yedek durmuştur, ekran iki düğme gösterir.
    let kapanisDurumu: { hata: YedekAlmaHatasi | null } | null = null;
    const acilisDurumu = (): AcilisDurumu => {
      if (kapanisDurumu !== null) {
        const { hata } = kapanisDurumu;
        return { asama: 'kapaniyor', adim: hata === null ? (arkaUc?.yedek.durum().suren ?? null) : null, hata };
      }
      // Y8-5 kartı G17: güncelleme kuruluyor (arka uç durdurulmuş olabilir; `aciliyor` gösterilmez).
      if (guncellemeKurulumu.guncelleniyorMu()) return { asama: 'guncelleniyor' };
      // Y8-4: geri yükleme ve kopya kapatma aşamaları; akış boşsa kapatılmış kopyada `kopya-kapali`.
      const akisDurumu = akis.durum();
      if (akisDurumu !== null) return akisDurumu;
      if (sirKurtarma) return { asama: 'sir-kurtarma', beklemeSn: emanetBeklemeSn(yollar.kilitDosyasi, simdi) };
      if (acilisHatasi !== null) return acilisHatasi;
      if (arkaUc === null) return { asama: 'aciliyor', ilkKurulum, yuzde };
      if (arkaUc.kurulumGerekliMi()) return { asama: 'kurulum-gerekli' };
      switch (arkaUc.kilit.durum()) {
        case 'parola-yok':
          return { asama: 'parola-belirle' };
        case 'kilitli':
          return { asama: 'kilitli', beklemeSn: arkaUc.kilit.beklemeSn() };
        case 'bozuk':
          return { asama: 'kilit-bozuk' };
        default:
          return arkaUc.yedek.klasorSorulacakMi() ? { asama: 'yedek-klasoru' } : { asama: 'hazir', donus };
      }
    };
    const bilinmeyen: IlkKurulumSonucu = { tamam: false, hata: 'bilinmeyen' };

    const pencereBul = (): BrowserWindow | undefined =>
      anaPencere ?? BrowserWindow.getAllWindows().find((p) => !p.isDestroyed());
    function ikincilleriKapat(ana: BrowserWindow | undefined): void {
      for (const diger of BrowserWindow.getAllWindows()) {
        if (diger !== ana && !diger.isDestroyed()) diger.destroy();
      }
    }

    // G11: kilitleme sırası. Kilit zaten açık değilse hiçbir şey yapılmaz.
    let kilitleniyor = false;
    async function kilitle(neden: KilitNedeni | 'elle'): Promise<void> {
      const hazir = arkaUc;
      if (hazir === null) return;
      const pencere = pencereBul();
      const yol = pencere === undefined || pencere.isDestroyed() ? null : donusYolu(pencere.webContents.getURL());
      if (!hazir.kilitle()) return;
      akis.kilitlendi(); // Y8-4 G2: Ayarlar'dan açılan sihirbaz kapanır
      donus = yol;
      gunluk.bilgi('kilitlendi', { neden });
      kilitleniyor = true;
      try {
        ikincilleriKapat(pencere);
        if (pencere !== undefined && !pencere.isDestroyed()) {
          // Y7-4 kartı P2, yarış (b): ana pencere tam o anda kapanıyorsa içeriği pencereden ÖNCE yok olur.
          const icerik = pencere.webContents;
          try {
            await pencere.loadURL(`${UYGULAMA_KOKENI}/acilis.html`);
          } catch {
            gunluk.uyari('kilit-gezinti', { durum: 'hata' });
          }
          if (!icerik.isDestroyed()) icerik.navigationHistory.clear();
        }
      } finally {
        kilitleniyor = false;
      }
    }

    // G16: emanetten kurtarma → sırlar yeni depoyla yazılır → arka uç baştan başlar (aşama `aciliyor`).
    const depo = guvenliDepoOlustur(safeStorage);
    const anahtarKaliciMi = (): boolean => yerelDurumdaAnahtarVarMi(yerelDurumMetni());
    let kurtariliyor = false;
    async function sirlariKurtar(anahtar: string): Promise<SirKurtarmaSonucu> {
      // Aşama sorulur: geri yükleme sihirbazı açıkken ya da geri yükleme sürerken sırlara dokunulmaz (Y8-4).
      if (acilisDurumu().asama !== 'sir-kurtarma' || kurtariliyor) return { tamam: false, hata: 'durum', beklemeSn: 0 };
      kurtariliyor = true;
      try {
        const sonuc = await emanettenKurtar({ dosya: yollar.kilitDosyasi, anahtar, depo, simdi });
        if (!sonuc.tamam) return sonuc;
        await sirlariYaz({ dosya: yollar.sirDosyasi, depo, sirlar: sonuc.sirlar, kilitKuruldu: true, anahtarKaliciMi });
        sirKurtarma = false;
        if (!cikiliyor) void arkaUcuAc(false); // program kapanırken arka uç açılmaz (süreçleri yetim kalırdı)
        return { tamam: true };
      } finally {
        kurtariliyor = false;
      }
    }

    // Adım 9: arka uç hazır değilken `bilinmeyen`; sonraki aşamayı `acilisDurumu` arka uçtan okur.
    let kuruluyor = false;
    async function ilkKurulumuYap(ham: unknown): Promise<IlkKurulumSonucu> {
      if (arkaUc === null) return bilinmeyen;
      kuruluyor = true;
      try {
        return await arkaUc.ilkKurulum(ham);
      } finally {
        kuruluyor = false;
      }
    }

    // Y8-3 G4, G5: ana pencerenin kapanışı. Karar `kapanisKarari`ndadır; burada yalnız sıra kurulur.
    let kapanisDenetleniyor = false; // yöneticiye "yedek gerekli mi" soruluyor
    let kapanisIzni = false; // yedek gerekmiyor: pencerenin bir sonraki `close`u geçer (tek seferlik)
    let kapanisYedegiSuruyor = false;
    const kapanisGirdisi = (gerekli: boolean | undefined): KapanisGirdisi => ({
      duman,
      oturumBitiyor,
      cikiliyor,
      izinli: kapanisIzni,
      kapanisEkraninda: kapanisDurumu !== null,
      denetleniyor: kapanisDenetleniyor,
      mesgul: akis.mesgulMu() || guncellemeKurulumu.mesgulMu(),
      arkaUc: arkaUc !== null,
      kilit: arkaUc?.kilit.durum() ?? null,
      gerekli,
    });
    const kapiSayfasindaMi = (p: BrowserWindow): boolean =>
      !p.isDestroyed() && p.webContents.getURL() === `${UYGULAMA_KOKENI}/acilis.html`;

    // Pencere kapı sayfasına gider (kaydedilmemiş değişiklik sorusu burada çıkar). "Sayfada kal" gezintiyi iptal eder:
    // sayfa değişmez, false döner.
    async function kapiyaGit(p: BrowserWindow): Promise<boolean> {
      try {
        await p.loadURL(`${UYGULAMA_KOKENI}/acilis.html`);
      } catch {
        // aşağıdaki denetim karar verir
      }
      if (!kapiSayfasindaMi(p)) return false;
      p.webContents.navigationHistory.clear();
      return true;
    }

    // Kapanış yedeği; bitince program kapanır. Alınamazsa kapanış ekranı nedeni gösterir ve kullanıcıyı bekler.
    async function kapanisYedegiAl(): Promise<void> {
      const hazir = arkaUc;
      if (hazir === null || kapanisDurumu === null || kapanisYedegiSuruyor) return;
      kapanisYedegiSuruyor = true;
      kapanisDurumu = { hata: null };
      let sonuc: YedekAlmaSonucu;
      try {
        sonuc = await hazir.yedek.kapanis();
      } catch {
        sonuc = { tamam: false, hata: 'bilinmeyen' };
      } finally {
        kapanisYedegiSuruyor = false;
      }
      if (cikiliyor) return; // "Yedeklemeden kapat", oturum sonu ya da app.quit() çıkışı sürdürüyor
      if (sonuc.tamam) {
        gunluk.bilgi('kapanis-yedegi', { durum: 'tamam' });
        app.quit();
        return;
      }
      gunluk.uyari('kapanis-yedegi', { durum: 'hata', hata: sonuc.hata });
      kapanisDurumu = { hata: sonuc.hata };
    }

    // Yedek gerekiyor: ana pencere kapı sayfasına gider (kaydedilmemiş değişiklik sorusu burada çıkar), program
    // kilitlenir, ikincil pencereler kapanır, kapanış yedeği başlar. "Sayfada kal" kapanışı iptal eder.
    async function kapanisaGec(p: BrowserWindow): Promise<void> {
      const hazir = arkaUc;
      if (hazir === null) return;
      kapanisDurumu = { hata: null }; // kapı sayfası yüklenir yüklenmez `kapaniyor`u görür
      if (!(await kapiyaGit(p))) {
        kapanisDurumu = null;
        gunluk.bilgi('kapanis-yedegi', { durum: 'vazgecildi' });
        return;
      }
      if (hazir.kilitle()) gunluk.bilgi('kilitlendi', { neden: 'kapanis' });
      akis.kilitlendi();
      ikincilleriKapat(p);
      if (cikiliyor) return;
      gunluk.bilgi('kapanis-yedegi', { durum: 'basladi' });
      await kapanisYedegiAl();
    }

    async function kapanisiDenetle(p: BrowserWindow): Promise<void> {
      const hazir = arkaUc;
      if (hazir === null) return;
      kapanisDenetleniyor = true;
      let gerekli = true; // yanıt gelmezse kapanış ekranı açılır; oradan "Yedeklemeden kapat" her zaman çalışır
      try {
        const yanit = hazir.yedek.kapanistaGerekliMi().then((g: boolean) => {
          gerekli = g;
        });
        if (!(await sinirla(yanit, KAPANIS_DENETIM_SINIRI_MS))) gunluk.uyari('kapanis-denetimi-zaman-asimi');
      } finally {
        kapanisDenetleniyor = false;
      }
      if (p.isDestroyed()) return;
      const karar = kapanisKarari(kapanisGirdisi(gerekli));
      if (karar === 'yedekle') await kapanisaGec(p);
      else if (karar === 'olagan' && !cikiliyor && !oturumBitiyor) {
        kapanisIzni = true;
        p.close();
      }
    }

    // Y8-4: geri yükleme ve kopya kapatma akışı. Sıra akıştadır; burada yalnız pencere, arka uç ve çekirdek verilir.
    const akis = geriYuklemeAkisi({
      gunluk,
      acilisDurumu,
      arkaUcAl: () => arkaUc,
      cikiliyorMu: () => cikiliyor,
      baskaIsSuruyorMu: () => kurtariliyor || kuruluyor,
      yedeklerDizini: yollar.yedeklerDizini,
      simdi: () => new Date(simdi()),
      kapiyaGec: async () => {
        const p = pencereBul();
        if (p === undefined || p.isDestroyed()) return false;
        const yol = donusYolu(p.webContents.getURL());
        if (!(await kapiyaGit(p))) return false;
        donus = yol; // "Vazgeç"ten sonra gelinen sayfaya dönülür
        pencereyiOneGetir(p); // istek ikincil pencereden gelmiş olabilir
        return true;
      },
      kilitle: () => {
        if (arkaUc?.kilitle() === true) gunluk.bilgi('kilitlendi', { neden: 'geri-yukleme' });
        ikincilleriKapat(pencereBul());
      },
      durdur: () => {
        const durma = arkaUcuDurdur(KAPANIS_SINIRI_MS);
        arkaUc = null;
        donus = null; // geri yüklenen veride önceki sayfanın kaydı olmayabilir
        return durma;
      },
      ac: () => arkaUcuAc(true),
      cekirdek: {
        baslikOku: yedekBasligiOku,
        sina: (dosya, anahtar) => yedegiSina({ yollar, depo, anahtarKaliciMi, dosya, anahtar }),
        geriYukle: ({ ilerleme, ...is }) =>
          geriYukle({ yollar, depo, anahtarKaliciMi, gunluk, ...is, ilerleme: (o) => ilerleme(o.asama) }),
        oncekiVeriVarMi: () => oncekiVeriVarMi(yollar),
        oncekiVeriyeDon: () => oncekiVeriyeDon({ yollar, gunluk }),
        kopyaKapaliMi: () => kopyaKapaliMi(yollar),
        kopyayiKapaliYaz: (tarih) => kopyayiKapaliYaz(yollar, tarih),
        ayar: () => kurulumuEkle(ayarOku(yollar.yedekAyari, gunluk), kurulumKimligi(yollar)),
      },
    });

    // Y8-5: güncelleme. Etkin değilken (paketsiz ve test kipi yok) kütüphane hiç yüklenmez (L-13); yönetici arka uç ilk kez
    // hazır olunca başlar (`arkaUcuAc`), kapanışta durur. Kurulum sırası akıştadır; burada yalnız pencere, kilit, arka
    // uç ve kurucu verilir.
    const guncelleyici = guncelleyiciKur({ paketli, testAdresi: guncellemeTestAdresi({ paketli, ortam }), gunluk });
    const guncellemeYonetimi = guncellemeYoneticisi({
      surum,
      etkin: guncelleyici.etkin,
      guncelleyici: guncelleyici.guncelleyici,
      gunluk,
      simdi,
    });
    guncellemeyiDurdur = () => guncellemeYonetimi.durdur();
    let guncellemeBasladi = false;
    const guncellemeKurulumu = guncellemeAkisi({
      gunluk,
      yonetici: guncellemeYonetimi,
      acilisDurumu,
      arkaUcAl: () => arkaUc,
      cikiliyorMu: () => cikiliyor,
      torenAcikMi: () =>
        BrowserWindow.getAllWindows().some((p) => !p.isDestroyed() && sahneAdresiMi(p.webContents.getURL())),
      kapiyaGec: async () => {
        const p = pencereBul();
        if (p === undefined || p.isDestroyed()) return false;
        const yol = donusYolu(p.webContents.getURL());
        if (!(await kapiyaGit(p))) return false;
        donus = yol; // kurulum başlatılamazsa kilit açılınca gelinen sayfaya dönülür
        pencereyiOneGetir(p); // istek ikincil pencereden gelmiş olabilir
        return true;
      },
      kilitle: () => {
        if (arkaUc?.kilitle() === true) gunluk.bilgi('kilitlendi', { neden: 'guncelleme' });
        akis.kilitlendi();
        ikincilleriKapat(pencereBul());
      },
      durdur: () => {
        const durma = arkaUcuDurdur(KAPANIS_SINIRI_MS);
        arkaUc = null;
        return durma;
      },
      ac: () => arkaUcuAc(true),
      kurucuyuBaslat: () => guncelleyici.kurucuyuBaslat(),
      cik: () => {
        cikiliyor = true;
        app.quit();
      },
    });

    // Adım 6: kurallar ve köprüler pencereden ÖNCE; köken listesi arka uç hazır olana dek boş. Y7-1 kartı A6, G15:
    // ağ geçidinin dosya adresleri bilgisayarın programıyla açılır (`dosyaAcici`); `goruntule` klasörü açılışta
    // burada, kapanışta `kapanistaDurdur`da boşaltılır.
    const apiKokenleri = (): readonly string[] => (arkaUc === null ? [] : [arkaUc.baglanti.adres]);
    oturumKurallariniKur({ gunluk, apiKokenleri });
    semaIsleyicisiniKur({ webDizini: yollar.webDizini, apiKokenleri });
    const acici = dosyaAcici({ goruntuleDizini: yollar.goruntuleDizini, gunluk });
    acici.bosalt();
    goruntuleyiBosalt = () => acici.bosalt();
    const pencereAyari: PencereAyari = {
      gunluk,
      paketli,
      onyuklemeYolu: path.join(DERLEME_DIZINI, '..', 'onyukleme', 'onyukleme.cjs'),
      surum,
      apiKokenleri,
      dosyaAc: (url, pencere) => void acici.ac(url, pencere),
    };
    pencereKurallariniKur(pencereAyari);
    kopruleriBagla({
      gunluk,
      baglantiAl: () => arkaUc?.baglanti ?? null,
      oturumAl: () => arkaUc?.oturumAl() ?? null,
      acilisDurumu,
      ilkKurulum: ilkKurulumuYap,
      sormadanBirak: () => kilitleniyor,
      kilitAl: () => arkaUc?.kilit ?? null,
      kilitle: () => kilitle('elle'),
      sirlariKurtar,
      kilitAcildi: () => kilitOlaylari?.etkinlik(),
      etkinlik: () => kilitOlaylari?.etkinlik(),
      arkaUcAl: () => arkaUc,
      apiKokenleri,
      tanilama: { gunlukDizini: yollar.gunlukDizini, dosyalarDizini: yollar.dosyalarDizini, surum, paketli },
      // Y8-3 G17: kurtarma anahtarı yenilendi → işlem kaydı ve beklemeden yeni yedek (yönetici).
      kurtarmaYenilendi: async () => {
        await arkaUc?.yedek.kurtarmaYenilendi();
      },
      // Y8-3 G4: kapanış ekranının iki düğmesi (köprü yalnız `kapaniyor` aşamasında çağırır).
      yedeklemedenKapat: () => {
        if (kapanisDurumu === null) return;
        gunluk.bilgi('kapanis-yedegi', { durum: 'atlandi' });
        arkaUc?.yedek.iptalEt();
        app.quit();
      },
      kapanisYedeginiYenile: () => {
        if (kapanisDurumu === null || kapanisDurumu.hata === null) return;
        void kapanisYedegiAl();
      },
      akis,
      guncellemeYoneticisi: guncellemeYonetimi,
      guncellemeAkisi: guncellemeKurulumu,
    });
    kilitOlaylari = kilitOlaylariniBagla({
      gucIzleyici: powerMonitor,
      kilitle: (neden) => {
        kilitle(neden).catch((hata: unknown) => gunluk.hata('kilitle', hata));
      },
      acikMi: () => arkaUc?.kilit.durum() === 'acik',
      bostaDakika: () => arkaUc?.kilit.bostaDakika() ?? VARSAYILAN_BOSTA,
      simdi,
    });

    // Adım 7: pencere kapı sayfasıyla, arka uçtan ÖNCE.
    const pencere = anaPencereAc(pencereAyari);
    anaPencere = pencere;
    pencere.on('closed', () => {
      anaPencere = undefined;
    });
    // Y8-3 G4, G5: ana pencerenin çarpısı. `olagan` bugünkü kapanıştır (olay olduğu gibi geçer).
    pencere.on('close', (olay) => {
      const karar = kapanisKarari(kapanisGirdisi(undefined));
      kapanisIzni = false;
      if (karar === 'olagan') return;
      olay.preventDefault();
      if (karar === 'denetle') {
        kapanisiDenetle(pencere).catch(() => {
          gunluk.hata('kapanis-yedegi', undefined, { durum: 'hata' });
          // Ekran hiçbir durumda kapanamaz hâlde kalmaz: iki düğme çizilir.
          if (kapanisDurumu !== null && !kapanisYedegiSuruyor) kapanisDurumu = { hata: 'bilinmeyen' };
        });
      }
    });
    if (duman) dumanaBagla(pencere.webContents);
    pencere.loadURL(`${UYGULAMA_KOKENI}/acilis.html`).catch((hata: unknown) => gunluk.hata('beklenmeyen-hata', hata));

    // Adım 8: arka uç. İlk denemede sır hatası + emanet → `sir-kurtarma` (G16); kurtarmadan sonraki yeniden
    // başlatmada (kurtarmaIzni false) her hata açılış hata ekranına gider (Y8-1 A1, G5). Her başlatma önceki hata
    // durumunu sıfırlar.
    const tohum = tohumKarari({
      paketli,
      argumanlar: process.argv,
      depoKoku: path.resolve(KAYNAK_KOKU, '..', '..'),
      dosyaVarMi,
    });
    const disk = diskOkuyucusuKur(yollar);
    // Arka uç hazır olduysa true. Y8-4 G13: kapatılmış kopyada arka uç HİÇ başlatılmaz (kapı kapalı ekranını çizer).
    async function arkaUcuAc(kurtarmaIzni: boolean): Promise<boolean> {
      sirKurtarma = false;
      acilisHatasi = null;
      if (akis.kopyaKapaliMi()) {
        gunluk.bilgi('kopya-kapali');
        dumanArkaUcHazir();
        return false;
      }
      yuzde = 0;
      ilkKurulum = !fs.existsSync(yollar.kurulumIsareti);
      arkaUcAciliyor = true;
      const baslatma = arkaUcuBaslat({
        yollar,
        depo,
        anahtarKaliciMi,
        gunluk,
        efDizini: path.join(DERLEME_DIZINI, '..', 'ef'),
        izinliKoken: UYGULAMA_KOKENI,
        yoneticiAdi: ANA_MESAJLAR.yoneticiAdi,
        tohumDosyasi: tohum ?? undefined,
        diskOkuyucu: disk,
        surum,
        ilerleme: (olay) => {
          yuzde = ilerlemeYuzdesi(yuzde, olay);
        },
      });
      arkaUcSozu = baslatma.then(
        (hazir) => hazir,
        () => null,
      );
      let hazir: ArkaUc;
      try {
        hazir = await baslatma;
      } catch (hata) {
        // Günlüğe `arka-uc-hatasi` arka ucun kendisi yazar; başlatılmış parçaları da o durdurdu (G7).
        // Y8-4 G8: geri yüklenen veri açılmadıysa (önceki veri duruyor) kurtarma formu değil hata ekranı çıkar;
        // "Önceki verilere dön" oradadır.
        const hataDurumu = await akis.hataDurumu(acilisHataNedeni(hata));
        const kurtarilabilir =
          kurtarmaIzni &&
          !duman &&
          !hataDurumu.oncekiVeri &&
          hata instanceof SirHatasi &&
          (hata.tur === 'eksik' || hata.tur === 'cozulemedi') &&
          emanetVarMi(yollar.kilitDosyasi);
        if (kurtarilabilir) {
          sirKurtarma = true;
          gunluk.uyari('sir-kurtarma-gerekli', { tur: hata.tur });
          return false;
        }
        // Y8-1 G5: duman koşusu ve Windows oturum sonu bugünkü gibi çıkış 5 (ekran yok; oturum sonunda Windows
        // veritabanını kendisi sonlandırır).
        if (duman || oturumBitiyor) {
          if (duman) console.error('DUMAN_ARKA_UC_HATASI');
          app.exit(ARKA_UC_HATA_KODU);
          return false;
        }
        // Kapanış zaten sürüyor (pencere açılış sırasında kapatıldı ya da beklenmeyen hata): ekran açılmaz; o yol
        // düşen başlatmayı bekleyip (`arkaUcSozu` null olur) programı kapatır.
        if (cikiliyor) return false;
        // Ekran ancak kapı sayfası açıksa çizilebilir; pencere yoksa bugünkü gibi çıkış 5.
        if (anaPencere === undefined || anaPencere.isDestroyed()) {
          app.exit(ARKA_UC_HATA_KODU);
          return false;
        }
        // Hata ekranı (A1): program açık kalır; "Kapat" ya da pencerenin çarpısı son pencereyi kapatır ve program
        // olağan kapanış yolundan çıkar (çıkış 0; durdurulacak arka uç yoktur).
        acilisHatasi = hataDurumu;
        return false;
      } finally {
        arkaUcAciliyor = false;
      }
      yuzde = 100;
      arkaUc = hazir;
      dumanArkaUcHazir();
      if (!guncellemeBasladi) {
        guncellemeBasladi = true;
        guncellemeYonetimi.baslat(); // Y8-5 G1: arka uç ilk kez hazır olunca, yalnız bir kez
      }
      return true;
    }
    await arkaUcuAc(true);
  }

  void app.whenReady().then(hazirOlunca);
}

if (yasakAnahtarVarMi({ paketli, argumanlar: process.argv })) yasakAnahtarlaCik();
else {
  const yollar = yollariBul();
  if (veriKokuHazirMi(yollar)) {
    app.setPath('userData', path.join(yollar.veriKoku, 'electron'));
    semayiKaydet();
    if (app.requestSingleInstanceLock()) calistir(yollar);
    else app.exit(0);
  }
}
