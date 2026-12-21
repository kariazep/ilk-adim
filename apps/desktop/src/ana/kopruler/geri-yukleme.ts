// Geri yükleme köprüsü (Y8-4 kartı A1, P2; G1 – G4, G8, G13). İşin kendisi `geri-yukleme-akisi.ts`tedir; bu köprü yalnız
// kimin, hangi aşamada, hangi girdiyle isteyebileceğini denetler. Dokuz `invoke` kanalı vardır; düzen
// `kopruler/yedek.ts` ile aynıdır:
//   - kanallar yalnız uygulama kökeninden yüklenmiş ana çerçeveden kabul edilir (`gonderenUygunMu`); uygun olmayan
//     gönderende günlüğe `reddedildi` düşer;
//   - her kanal yalnız yazılı aşamasında çalışır; yoksa akış HİÇ çağrılmaz ve kapalı devre yanıt döner. Ayarlar'dan
//     gelen iki istek (`geriYuklemeyeGec`, `kopyayiKapat`) ayrıca uygulama kilidinin `acik` olmasını ister (G2);
//   - girdi denetlenir: kimlik ana sürecin verdiği biçimde (UUID), anahtar `null` ya da türü ve uzunluğu uygun dize;
//   - dosya (G3): yol arayüzden KABUL EDİLMEZ (gelen yük yok sayılır); Windows'un dosya penceresiyle burada seçilir ve
//     yalnız akışa verilir. Aynı anda tek pencere açılır; açıkken gelen ikinci istek vazgeçilmiş sayılır. Pencere
//     açıkken sihirbaz kapanırsa seçim uygulanmaz;
//   - sayfaya yalnız sözleşmedeki alanlar kopyalanır: dosyanın yolu ve adı hiçbir yanıtta yoktur, günlüğe de yazılmaz
//     (günlüğe yalnız olay adı ve durum düşer, hata nesnesi yazılmaz).
import { BrowserWindow, dialog, ipcMain, type IpcMainInvokeEvent, type OpenDialogOptions } from 'electron';
import type {
  AcilisDurumu,
  GeriYuklemeDosyaSecimi,
  GeriYuklemeListesi,
  GeriYuklemeSinamaGirdisi,
  GeriYuklemeSinamasi,
  GeriYuklenebilirYedek,
  KopyaKapatmaBaslangici,
} from '../../../../../packages/shared/src/masaustu-kopru.js';
import type { Gunluk } from '../../cekirdek/gunluk.ts';
import { ANA_MESAJLAR } from '../../mesajlar/ana.ts';
import type { GeriYuklemeAkisi } from '../geri-yukleme-akisi.ts';
import { KANALLAR } from '../kopru-kanallari.ts';
import { gonderenUygunMu } from '../kurallar/erisim.ts';
import { geriYuklemeKurali } from '../kurallar/geri-yukleme.ts';

const SECILEMEDI: GeriYuklemeDosyaSecimi = { durum: 'hata', neden: 'okunamadi' };
const VAZGECILDI: GeriYuklemeDosyaSecimi = { durum: 'vazgecildi' };
const SINANAMADI: GeriYuklemeSinamasi = { tamam: false, hata: 'okunamadi' };
const KAPATILAMADI: KopyaKapatmaBaslangici = { basladi: false, neden: 'bilinmeyen' };
const KIMLIK = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const SIR_EN_COK = 1024; // parola en çok 128 karakterdir; kurtarma anahtarı boşluk ve tireyle yazılabilir

function uygunMu(olay: IpcMainInvokeEvent): boolean {
  const cerceve = olay.senderFrame;
  return cerceve !== null && gonderenUygunMu({ url: cerceve.url, anaCerceve: cerceve === olay.sender.mainFrame });
}

function nesne(deger: unknown): Record<string, unknown> | null {
  return deger !== null && typeof deger === 'object' && !Array.isArray(deger) ? (deger as Record<string, unknown>) : null;
}

// Geçersizse null; geçerliyse yalnız bilinen alanlar.
function sinamaGirdisi(ham: unknown): GeriYuklemeSinamaGirdisi | null {
  const girdi = nesne(ham);
  if (girdi === null || typeof girdi.kimlik !== 'string' || !KIMLIK.test(girdi.kimlik)) return null;
  if (girdi.anahtar === null) return { kimlik: girdi.kimlik, anahtar: null };
  const anahtar = nesne(girdi.anahtar);
  if (anahtar === null) return null;
  const { tur, sir } = anahtar;
  if ((tur !== 'parola' && tur !== 'kurtarma') || typeof sir !== 'string' || sir === '' || sir.length > SIR_EN_COK) return null;
  return { kimlik: girdi.kimlik, anahtar: { tur, sir } };
}

function yedekKopyasi(y: GeriYuklenebilirYedek): GeriYuklenebilirYedek {
  return { kimlik: y.kimlik, tarih: y.tarih, neden: y.neden, bayt: y.bayt, yer: y.yer };
}

function secimKopyasi(s: GeriYuklemeDosyaSecimi): GeriYuklemeDosyaSecimi {
  if (s.durum === 'secildi') return { durum: 'secildi', yedek: yedekKopyasi(s.yedek) };
  return s.durum === 'hata' ? { durum: 'hata', neden: s.neden } : VAZGECILDI;
}

function sinamaKopyasi(s: GeriYuklemeSinamasi): GeriYuklemeSinamasi {
  if (!s.tamam) return { tamam: false, hata: s.hata };
  const o = s.ozet;
  return {
    tamam: true,
    ozet: {
      yedekTarihi: o.yedekTarihi,
      sonDegisiklik: o.sonDegisiklik,
      sonYedek: o.sonYedek,
      okulVar: o.okulVar,
      baskaKurulum: o.baskaKurulum,
      parolaDegisir: o.parolaDegisir,
      guvenlikYedegi: o.guvenlikYedegi,
    },
  };
}

export function geriYuklemeKoprusunuBagla(baglam: {
  gunluk: Gunluk;
  akis: Pick<
    GeriYuklemeAkisi,
    'gec' | 'listele' | 'dosyaEkle' | 'sina' | 'baslat' | 'cik' | 'oncekiVeriyeDon' | 'kopyayiKapat' | 'kapatmaYaniti'
  >;
  acilisDurumu: () => AcilisDurumu;
  kilitAcikMi: () => boolean; // arka uç hazır ve uygulama kilidi `acik`
}): void {
  const { gunluk, akis, acilisDurumu, kilitAcikMi } = baglam;

  // Kanal işleyicisi: gönderen denetimi, aşama denetimi, hata yakalama.
  function isle<T>(
    kanal: string,
    olayAdi: string,
    kapali: T,
    asamaUygunMu: (d: AcilisDurumu) => boolean,
    is: (ham: unknown, olay: IpcMainInvokeEvent) => T | Promise<T>,
  ): void {
    ipcMain.handle(kanal, async (olay: IpcMainInvokeEvent, ham: unknown): Promise<T> => {
      if (!uygunMu(olay)) {
        gunluk.uyari(olayAdi, { durum: 'reddedildi' });
        return kapali;
      }
      try {
        return asamaUygunMu(acilisDurumu()) ? await is(ham, olay) : kapali;
      } catch {
        gunluk.hata(olayAdi, undefined, { durum: 'hata' });
        return kapali;
      }
    });
  }

  const sihirbazda = (d: AcilisDurumu): boolean => d.asama === 'geri-yukleme';

  let pencereAcik = false;
  async function dosyaSor(olay: IpcMainInvokeEvent): Promise<string | null> {
    const secenekler: OpenDialogOptions = {
      title: ANA_MESAJLAR.geriYukleme.dosyaBaslik,
      buttonLabel: ANA_MESAJLAR.geriYukleme.dosyaDugme,
      filters: [{ name: ANA_MESAJLAR.geriYukleme.dosyaSuzgeci, extensions: ['ilkyedek'] }],
      properties: ['openFile'],
    };
    const pencere = BrowserWindow.fromWebContents(olay.sender);
    const yanit = pencere === null ? await dialog.showOpenDialog(secenekler) : await dialog.showOpenDialog(pencere, secenekler);
    const yol = yanit.canceled ? undefined : yanit.filePaths[0];
    return yol === undefined || yol === '' ? null : yol;
  }

  isle<boolean>(
    KANALLAR.geriYuklemeyeGec,
    'geri-yuklemeye-gec-kopru',
    false,
    (d) => {
      const kural = geriYuklemeKurali(d);
      return kural !== null && (kural.giris !== 'ayar' || kilitAcikMi());
    },
    () => akis.gec(),
  );

  isle<GeriYuklemeListesi | null>(KANALLAR.geriYuklemeListesi, 'geri-yukleme-listesi-kopru', null, sihirbazda, async () => {
    const liste = await akis.listele();
    if (liste === null) return null;
    return { yedekler: liste.yedekler.map(yedekKopyasi), klasorOkunamadi: liste.klasorOkunamadi };
  });

  isle<GeriYuklemeDosyaSecimi>(
    KANALLAR.geriYuklemeDosyasiSec,
    'geri-yukleme-dosyasi-sec-kopru',
    SECILEMEDI,
    sihirbazda,
    async (_ham, olay) => {
      if (pencereAcik) return VAZGECILDI;
      pencereAcik = true;
      let yol: string | null;
      try {
        yol = await dosyaSor(olay);
      } finally {
        pencereAcik = false;
      }
      // Pencere dakikalarca açık kalabilir: bu arada sihirbaz kapandıysa (program kilitlendi) seçim uygulanmaz.
      if (yol === null || !sihirbazda(acilisDurumu())) return VAZGECILDI;
      return secimKopyasi(await akis.dosyaEkle(yol));
    },
  );

  isle<GeriYuklemeSinamasi>(KANALLAR.geriYuklemeSina, 'geri-yukleme-sina-kopru', SINANAMADI, sihirbazda, async (ham) => {
    const girdi = sinamaGirdisi(ham);
    return girdi === null ? SINANAMADI : sinamaKopyasi(await akis.sina(girdi.kimlik, girdi.anahtar));
  });

  isle<boolean>(KANALLAR.geriYuklemeBaslat, 'geri-yukleme-baslat-kopru', false, sihirbazda, () => akis.baslat());

  isle<undefined>(
    KANALLAR.geriYuklemedenCik,
    'geri-yuklemeden-cik-kopru',
    undefined,
    (d) => sihirbazda(d) || d.asama === 'geri-yukleme-bitti',
    () => {
      akis.cik();
      return undefined;
    },
  );

  isle<boolean>(
    KANALLAR.oncekiVeriyeDon,
    'onceki-veriye-don-kopru',
    false,
    (d) => d.asama === 'hata' && d.oncekiVeri,
    () => akis.oncekiVeriyeDon(),
  );

  isle<KopyaKapatmaBaslangici>(
    KANALLAR.kopyayiKapat,
    'kopyayi-kapat-kopru',
    KAPATILAMADI,
    (d) => d.asama === 'hazir' && kilitAcikMi(),
    async () => {
      const s = await akis.kopyayiKapat();
      return s.basladi ? { basladi: true } : { basladi: false, neden: s.neden };
    },
  );

  isle<undefined>(
    KANALLAR.kopyaKapatmaYaniti,
    'kopya-kapatma-yaniti-kopru',
    undefined,
    (d) => d.asama === 'kopya-kapatiliyor' && d.hata !== null,
    (ham) => {
      if (ham === 'yinele' || ham === 'vazgec') akis.kapatmaYaniti(ham);
      return undefined;
    },
  );
}
