// Uygulama pencereleri (Y6-3 kartı P3, K2, G11, G14). Seçenekler `kurallar/pencere.ts`ten, bağlantı kararları
// `kurallar/erisim.ts`ten gelir; burada Electron olaylarına bağlanır:
//   - her pencerede gezinti ve yeni pencere isteği `baglantiKarari`na göre: uygulama içi adres ikinci uygulama
//     penceresinde açılır, https ve mailto bilgisayarın varsayılan programına verilir, gerisi açılmaz;
//   - her pencere içerik alanı EN_AZ_ICERIK'in altına küçültülemez ve `ready-to-show` olayında gösterilir.
// Y7-1 kartı A5, G15: yeni pencere isteğinde önce `dosyaAdresiKarari` sorulur — ağ geçidinin dosya adresi `ac` ise
// `dosyaAc`a (bilgisayarın programı), `indir` ise içeriğin indirme çağrısına (indirme köprüsünün kayıt penceresi)
// gider; ikisinde de pencere açılmaz. Öbür adresler yukarıdaki akıştan geçer.
// Y7-4 kartı G6: sayfadan açılan pencere (iç içe açılanlar dahil) açan pencereyle birlikte kapanır. Bunu Electron
// yapar (`outlivesOpener: false`): açanın sayfası yok olunca açılanı sormadan yok eder; son pencere de gidince giris.ts
// `window-all-closed` ile uygulamayı ve arka ucu durdurur. Ana süreçte doğrudan yaratılan pencere kuralın dışındadır.
// Y7-4 kartı K-Y7-21 (a): sayfadan açılan pencerede tuşlar `tamEkranKarari`na sorulur; ana pencerede sorulmaz.
// Günlüğe adres yazılmaz, yalnız şeması (G14).
import { app, BrowserWindow, shell } from 'electron';
import type { Gunluk } from '../cekirdek/gunluk.ts';
import { ANA_MESAJLAR } from '../mesajlar/ana.ts';
import { baglantiKarari, dosyaAdresiKarari } from './kurallar/erisim.ts';
import { EN_AZ_ICERIK, pencereSecenekleri, tamEkranKarari, type PencereSecenekleri } from './kurallar/pencere.ts';

export interface PencereAyari {
  gunluk: Gunluk;
  paketli: boolean;
  onyuklemeYolu: string;
  surum: string;
  apiKokenleri: () => readonly string[];
  dosyaAc: (url: string, pencere: BrowserWindow | null) => void;
}

function secenekler(ayar: PencereAyari): PencereSecenekleri {
  return pencereSecenekleri({
    paketli: ayar.paketli,
    onyuklemeYolu: ayar.onyuklemeYolu,
    surum: ayar.surum,
    baslik: ANA_MESAJLAR.uygulamaAdi,
  });
}

function semasi(url: string): string {
  try {
    return new URL(url).protocol;
  } catch {
    return '';
  }
}

// Çerçeve payı ölçülür; en küçük pencere boyutu içerik alanı EN_AZ_ICERIK'te kalacak biçimde verilir.
function enAzBoyutuUygula(pencere: BrowserWindow): void {
  const [disGenislik, disYukseklik] = pencere.getSize();
  const [icGenislik, icYukseklik] = pencere.getContentSize();
  pencere.setMinimumSize(
    EN_AZ_ICERIK.genislik + disGenislik - icGenislik,
    EN_AZ_ICERIK.yukseklik + disYukseklik - icYukseklik,
  );
}

function hazirlaVeGoster(pencere: BrowserWindow): void {
  enAzBoyutuUygula(pencere);
  pencere.once('ready-to-show', () => pencere.show());
}

// Karar `yok` değilse olay sayfaya geçmez; basılı tutulan F11 tam ekranı bir kez değiştirir.
function tamEkranTuslariniBagla(pencere: BrowserWindow): void {
  pencere.webContents.on('before-input-event', (olay, girdi) => {
    const karar = tamEkranKarari({
      tus: girdi.key,
      tur: girdi.type,
      adres: pencere.webContents.getURL(),
      tamEkran: pencere.isFullScreen(),
    });
    if (karar === 'yok') return;
    olay.preventDefault();
    if (!girdi.isAutoRepeat) pencere.setFullScreen(karar === 'ac');
  });
}

// `shell` çağrı anında modül nesnesi üstünden okunur.
function disaAc(url: string, gunluk: Gunluk): void {
  const sema = semasi(url);
  gunluk.bilgi('dis-baglanti', { sema });
  shell.openExternal(url).catch(() => gunluk.uyari('dis-baglanti', { sema, durum: 'acilamadi' }));
}

// `ready` sonrasında, ilk pencereden ÖNCE çağrılır; sonradan doğan her pencereye de uygulanır.
export function pencereKurallariniKur(ayar: PencereAyari): void {
  const { gunluk } = ayar;
  app.on('web-contents-created', (_olay, icerik) => {
    icerik.on('will-navigate', (olay) => {
      const karar = baglantiKarari(olay.url);
      if (karar.tur === 'uygulama') return;
      olay.preventDefault();
      if (karar.tur === 'dis') disaAc(karar.url, gunluk);
      else gunluk.uyari('baglanti-engellendi', { sema: karar.sema });
    });

    icerik.setWindowOpenHandler(({ url }) => {
      const dosyaKarari = dosyaAdresiKarari({ url, apiKokenleri: ayar.apiKokenleri() });
      if (dosyaKarari === 'ac') {
        ayar.dosyaAc(url, BrowserWindow.fromWebContents(icerik));
        return { action: 'deny' };
      }
      if (dosyaKarari === 'indir') {
        icerik.downloadURL(url);
        return { action: 'deny' };
      }
      const karar = baglantiKarari(url);
      if (karar.tur === 'uygulama') {
        return { action: 'allow', outlivesOpener: false, overrideBrowserWindowOptions: secenekler(ayar) };
      }
      if (karar.tur === 'dis') disaAc(karar.url, gunluk);
      else gunluk.uyari('baglanti-engellendi', { sema: karar.sema });
      return { action: 'deny' };
    });

    icerik.on('did-create-window', (pencere) => {
      hazirlaVeGoster(pencere);
      tamEkranTuslariniBagla(pencere);
    });
  });
}

export function anaPencereAc(ayar: PencereAyari): BrowserWindow {
  const pencere = new BrowserWindow(secenekler(ayar));
  hazirlaVeGoster(pencere);
  return pencere;
}

// İkinci örnek açılmak istendiğinde: küçültülmüş pencere geri getirilir ve öne alınır.
export function pencereyiOneGetir(pencere: BrowserWindow | undefined): void {
  if (pencere === undefined || pencere.isDestroyed()) return;
  if (pencere.isMinimized()) pencere.restore();
  pencere.show();
  pencere.focus();
}
