// Uygulama kilidi köprüsü (Y6-6 kartı A6, A11, G12, G16). Kapı sayfası, Ayarlar ve üst çubuk kilit işlemlerini dokuz
// `invoke` kanalıyla ister; preload uygulamanın kullanımını `KANALLAR.etkinlik` ile (`send`) bildirir.
//   - dokuz kanal (Y8-3'ten beri on bir) yalnız uygulama kökeninden yüklenmiş ana çerçeveden kabul edilir
//     (`gonderenUygunMu`); `etkinlik` uygulama kökenindeki HER pencerenin ana çerçevesinden kabul edilir. Uygun
//     olmayan gönderende sonuç `bilinmeyen`, `false` ya da `null` olur ve günlüğe `reddedildi` düşer;
//   - köprü arayüze güvenmez: her girdinin türü ve biçimi burada denetlenir (dize mi, nesne mi, boşta süresi dört
//     değerden biri mi); uymayan girdi `bilinmeyen` / `false` döner, hata fırlatmaz;
//   - kilit yöneticisinin `durum` reddi (çağrı o durumda anlamsız) arayüze `bilinmeyen` olarak döner; arka uç hazır
//     değilken de öyledir;
//   - günlüğe yalnız olay adı ve sonuç türü yazılır; parola, kurtarma anahtarı ve kalan deneme sayısı yazılmaz.
// Kilitleme sırası (G11) ve sırların kurtarılması (G16) ana süreçtedir (`giris.ts`); bu köprü onları çağırır.
// Y8-3 kartı A1, G17: kurtarma anahtarını yenilemenin iki kanalı (`kurtarmaYenilemeHazirla` → `kurtarmaYenilemeOnayla`).
// Onay başarılıysa yedek yöneticisine haber verilir (`kurtarmaYenilendi`: işlem kaydı ve beklemeden yeni yedek);
// köprü yanıtı yedeğin bitmesini beklemez.
import { ipcMain, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron';
import type {
  KilitAyari,
  KilitHatasi,
  KilitSonucu,
  ParolaHazirlamaSonucu,
} from '../../../../../packages/shared/src/masaustu-kopru.js';
import { bostaDakikaMi } from '../../cekirdek/kilit/bosta.ts';
import type { KilitRet, KilitYoneticisi } from '../../cekirdek/kilit/yonetici.ts';
import type { Gunluk } from '../../cekirdek/gunluk.ts';
import { KANALLAR } from '../kopru-kanallari.ts';
import { gonderenUygunMu } from '../kurallar/erisim.ts';

export type SirKurtarmaSonucu =
  | { tamam: true }
  | { tamam: false; hata: 'yanlis' | 'bekle' | 'emanet-yok' | 'durum'; beklemeSn: number };

const BILINMEYEN: KilitHatasi = { tamam: false, hata: 'bilinmeyen' };

function uygunMu(olay: IpcMainEvent | IpcMainInvokeEvent): boolean {
  const cerceve = olay.senderFrame;
  return cerceve !== null && gonderenUygunMu({ url: cerceve.url, anaCerceve: cerceve === olay.sender.mainFrame });
}

function dizeMi(deger: unknown): deger is string {
  return typeof deger === 'string';
}

function nesne(deger: unknown): Record<string, unknown> | null {
  return deger !== null && typeof deger === 'object' && !Array.isArray(deger) ? (deger as Record<string, unknown>) : null;
}

// Kilit yöneticisinin reddi → köprü sonucu (yalnız izinli alanlar kopyalanır).
function hataya(ret: KilitRet): KilitHatasi {
  switch (ret.hata) {
    case 'yanlis':
      return { tamam: false, hata: 'yanlis', kalanDeneme: ret.kalanDeneme, beklemeSn: ret.beklemeSn };
    case 'bekle':
      return { tamam: false, hata: 'bekle', beklemeSn: ret.beklemeSn };
    case 'gecersiz-parola':
      return { tamam: false, hata: 'gecersiz-parola' };
    default:
      return BILINMEYEN;
  }
}

// Emanetten kurtarma sonucu → köprü sonucu. Emanet `kalanDeneme` taşımaz: bekleme başladıysa 0, başlamadıysa 1.
export function sirKurtarmaHatasi(sonuc: SirKurtarmaSonucu): KilitSonucu {
  if (sonuc.tamam) return { tamam: true };
  if (sonuc.hata === 'yanlis') {
    return { tamam: false, hata: 'yanlis', kalanDeneme: sonuc.beklemeSn > 0 ? 0 : 1, beklemeSn: sonuc.beklemeSn };
  }
  if (sonuc.hata === 'bekle') return { tamam: false, hata: 'bekle', beklemeSn: sonuc.beklemeSn };
  return BILINMEYEN;
}

export function kilitKoprusunuBagla(baglam: {
  gunluk: Gunluk;
  kilitAl: () => KilitYoneticisi | null; // arka uç hazır değilken null
  kilitle: () => Promise<void>; // G11 sırası
  sirlariKurtar: (anahtar: string) => Promise<SirKurtarmaSonucu>; // G16
  kilitAcildi: () => void; // kilit açıldı (boşta sayacı o andan başlar)
  etkinlik: () => void;
  kurtarmaYenilendi: () => Promise<void>; // Y8-3 G17: yedek yöneticisine haber
}): void {
  const { gunluk, kilitAl, kilitle, sirlariKurtar, kilitAcildi, etkinlik, kurtarmaYenilendi } = baglam;

  // Kanal işleyicisi: gönderen denetimi + hata yakalama; hata ayrıntısı günlüğe yazılmaz.
  function isle<T>(kanal: string, olayAdi: string, ret: T, is: (ham: unknown) => Promise<T>): void {
    ipcMain.handle(kanal, async (olay: IpcMainInvokeEvent, ham: unknown): Promise<T> => {
      if (!uygunMu(olay)) {
        gunluk.uyari(olayAdi, { durum: 'reddedildi' });
        return ret;
      }
      try {
        return await is(ham);
      } catch {
        gunluk.hata(olayAdi, undefined, { durum: 'hata' });
        return ret;
      }
    });
  }

  // Kilit açan çağrıların ortak sonucu: başarı ve yanlış deneme günlüğe yazılır.
  function acmaSonucu(olayAdi: string, sonuc: { tamam: true } | KilitRet, ayrinti?: Record<string, unknown>): KilitSonucu {
    if (sonuc.tamam) {
      kilitAcildi();
      gunluk.bilgi(olayAdi, ayrinti);
      return { tamam: true };
    }
    const hata = hataya(sonuc);
    if (hata.hata === 'yanlis') gunluk.uyari('kilit-yanlis', { kanal: olayAdi });
    else if (hata.hata === 'bekle') gunluk.uyari('kilit-bekle', { kanal: olayAdi });
    return hata;
  }

  isle<ParolaHazirlamaSonucu>(KANALLAR.parolaHazirla, 'parola-hazirla', BILINMEYEN, async (ham) => {
    const kilit = kilitAl();
    if (kilit === null || !dizeMi(ham)) return BILINMEYEN;
    const sonuc = await kilit.parolaHazirla(ham);
    if (sonuc.tamam) return { tamam: true, kurtarmaAnahtari: sonuc.kurtarmaAnahtari };
    return hataya(sonuc);
  });

  isle<boolean>(KANALLAR.parolaOnayla, 'parola-onayla', false, async () => {
    const kilit = kilitAl();
    if (kilit === null) return false;
    const tamam = await kilit.parolaOnayla();
    if (tamam) {
      kilitAcildi();
      gunluk.bilgi('parola-belirlendi');
    }
    return tamam;
  });

  isle<KilitSonucu>(KANALLAR.kilidiAc, 'kilit-acildi', BILINMEYEN, async (ham) => {
    const kilit = kilitAl();
    if (kilit === null || !dizeMi(ham)) return BILINMEYEN;
    return acmaSonucu('kilit-acildi', await kilit.ac(ham));
  });

  isle<KilitSonucu>(KANALLAR.kurtarmaIleYenile, 'kurtarma', BILINMEYEN, async (ham) => {
    const kilit = kilitAl();
    const girdi = nesne(ham);
    if (kilit === null || girdi === null || !dizeMi(girdi.anahtar) || !dizeMi(girdi.yeniParola)) return BILINMEYEN;
    return acmaSonucu('kurtarma', await kilit.kurtarmaIleYenile(girdi.anahtar, girdi.yeniParola), { tur: 'parola' });
  });

  isle<KilitSonucu>(KANALLAR.sirlariKurtar, 'kurtarma', BILINMEYEN, async (ham) => {
    if (!dizeMi(ham)) return BILINMEYEN;
    const sonuc = sirKurtarmaHatasi(await sirlariKurtar(ham));
    if (sonuc.tamam) gunluk.bilgi('kurtarma', { tur: 'sirlar' });
    else if (sonuc.hata === 'yanlis') gunluk.uyari('kilit-yanlis', { kanal: 'sirlari-kurtar' });
    else if (sonuc.hata === 'bekle') gunluk.uyari('kilit-bekle', { kanal: 'sirlari-kurtar' });
    return sonuc;
  });

  isle<undefined>(KANALLAR.kilitle, 'kilitle', undefined, async () => {
    await kilitle();
    return undefined;
  });

  isle<KilitSonucu>(KANALLAR.parolaDegistir, 'parola-degisti', BILINMEYEN, async (ham) => {
    const kilit = kilitAl();
    const girdi = nesne(ham);
    if (kilit === null || girdi === null || !dizeMi(girdi.eski) || !dizeMi(girdi.yeni)) return BILINMEYEN;
    const sonuc = await kilit.parolaDegistir(girdi.eski, girdi.yeni);
    if (sonuc.tamam) {
      gunluk.bilgi('parola-degisti');
      return { tamam: true };
    }
    const hata = hataya(sonuc);
    if (hata.hata === 'yanlis') gunluk.uyari('kilit-yanlis', { kanal: 'parola-degistir' });
    else if (hata.hata === 'bekle') gunluk.uyari('kilit-bekle', { kanal: 'parola-degistir' });
    return hata;
  });

  isle<KilitAyari | null>(KANALLAR.kilitAyari, 'kilit-ayari', null, async () => {
    const kilit = kilitAl();
    if (kilit === null || kilit.durum() !== 'acik') return null;
    return { bostaDakika: kilit.bostaDakika() };
  });

  isle<boolean>(KANALLAR.kilitAyariYaz, 'kilit-ayari', false, async (ham) => {
    const kilit = kilitAl();
    const girdi = nesne(ham);
    if (kilit === null || girdi === null || !bostaDakikaMi(girdi.bostaDakika)) return false;
    const tamam = await kilit.bostaDakikaYaz(girdi.bostaDakika);
    if (tamam) gunluk.bilgi('kilit-ayari', { bostaDakika: girdi.bostaDakika });
    return tamam;
  });

  isle<ParolaHazirlamaSonucu>(KANALLAR.kurtarmaYenilemeHazirla, 'kurtarma-yenileme', BILINMEYEN, async (ham) => {
    const kilit = kilitAl();
    if (kilit === null || !dizeMi(ham)) return BILINMEYEN;
    const sonuc = await kilit.kurtarmaYenilemeHazirla(ham);
    if (sonuc.tamam) return { tamam: true, kurtarmaAnahtari: sonuc.kurtarmaAnahtari };
    const hata = hataya(sonuc);
    if (hata.hata === 'yanlis') gunluk.uyari('kilit-yanlis', { kanal: 'kurtarma-yenileme' });
    else if (hata.hata === 'bekle') gunluk.uyari('kilit-bekle', { kanal: 'kurtarma-yenileme' });
    return hata;
  });

  isle<boolean>(KANALLAR.kurtarmaYenilemeOnayla, 'kurtarma-yenileme', false, async () => {
    const kilit = kilitAl();
    if (kilit === null) return false;
    const tamam = await kilit.kurtarmaYenilemeOnayla();
    if (tamam) {
      gunluk.bilgi('kurtarma-yenilendi');
      kurtarmaYenilendi().catch(() => gunluk.hata('kurtarma-yenilendi', undefined, { durum: 'hata' }));
    }
    return tamam;
  });

  // Etkinlik: uygulama kökenindeki her pencerenin ana çerçevesinden; uygun olmayan gönderen sessizce yok sayılır
  // (sık gelen bir olaydır, günlüğü doldurmaz).
  ipcMain.on(KANALLAR.etkinlik, (olay: IpcMainEvent) => {
    if (uygunMu(olay)) etkinlik();
  });
}
