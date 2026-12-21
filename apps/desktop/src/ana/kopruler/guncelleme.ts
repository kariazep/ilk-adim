// Güncelleme köprüsü (Y8-5 kartı A1, G11). Denetimi ve indirmeyi yürüten çekirdekteki güncelleme yöneticisidir
// (`cekirdek/guncelleme/yonetici.ts`), kurulumu yürüten `guncelleme-akisi.ts`tir; bu köprü yalnız durumu verir ve isteği
// iletir. Üç `invoke` kanalı vardır; ana süreçten sayfaya olay iten kanal yoktur. Düzen `kopruler/yedek.ts` ile aynıdır:
//   - kanallar yalnız uygulama kökeninden yüklenmiş ana çerçeveden kabul edilir (`gonderenUygunMu`); uygun olmayan
//     gönderende günlüğe `reddedildi` düşer;
//   - kapalı devre: gönderen uygun değilken ve uygulama kilidi `acik` değilken yönetici ve akış HİÇ çağrılmaz; durum ve
//     denetim `null`, kurulum `hazir-degil` döner; yönetici ya da akış hata verirse de yanıt başarısızdır;
//   - `engel` köprüde hesaplanır (L8): yalnız aşama `hazir` iken akışa sorulur, öbür aşamalarda `null`dır;
//   - gelen yük işe hiç verilmez; sayfaya yalnız sözleşmedeki alanlar kopyalanır.
import { ipcMain, type IpcMainInvokeEvent } from 'electron';
import type {
  GuncellemeDurumu,
  GuncellemeKurSonucu,
} from '../../../../../packages/shared/src/masaustu-kopru.js';
import type { Gunluk } from '../../cekirdek/gunluk.ts';
import type { GuncellemeYoneticisi } from '../../cekirdek/guncelleme/yonetici.ts';
import type { GuncellemeAkisi } from '../guncelleme-akisi.ts';
import { KANALLAR } from '../kopru-kanallari.ts';
import { gonderenUygunMu } from '../kurallar/erisim.ts';

const HAZIR_DEGIL: GuncellemeKurSonucu = { durum: 'hazir-degil' };
const KURULAMADI: GuncellemeKurSonucu = { durum: 'kurulamadi' };

function uygunMu(olay: IpcMainInvokeEvent): boolean {
  const cerceve = olay.senderFrame;
  return cerceve !== null && gonderenUygunMu({ url: cerceve.url, anaCerceve: cerceve === olay.sender.mainFrame });
}

function kurKopyasi(s: GuncellemeKurSonucu): GuncellemeKurSonucu {
  switch (s.durum) {
    case 'yedek-alinamadi':
      return { durum: 'yedek-alinamadi', hata: s.hata };
    case 'engelli':
      return { durum: 'engelli', neden: s.neden };
    default:
      return { durum: s.durum };
  }
}

export function guncellemeKoprusunuBagla(baglam: {
  gunluk: Gunluk;
  kilitAcikMi: () => boolean;
  yonetici: Pick<GuncellemeYoneticisi, 'durum' | 'denetle'>;
  akis: Pick<GuncellemeAkisi, 'engel' | 'kur'>;
}): void {
  const { gunluk, kilitAcikMi, yonetici, akis } = baglam;

  function durumOku(): GuncellemeDurumu {
    const d = yonetici.durum();
    return {
      surum: d.surum,
      etkin: d.etkin,
      asama: d.asama,
      yeniSurum: d.yeniSurum,
      notlar: d.notlar,
      yuzde: d.yuzde,
      sonDenetim: d.sonDenetim,
      sonHata: d.sonHata,
      engel: d.asama === 'hazir' ? akis.engel() : null,
    };
  }

  function isle<T>(kanal: string, olayAdi: string, kapali: T, hatada: T, is: () => Promise<T>): void {
    ipcMain.handle(kanal, async (olay: IpcMainInvokeEvent): Promise<T> => {
      if (!uygunMu(olay)) {
        gunluk.uyari(olayAdi, { durum: 'reddedildi' });
        return kapali;
      }
      if (!kilitAcikMi()) return kapali;
      try {
        return await is();
      } catch {
        gunluk.hata(olayAdi, undefined, { durum: 'hata' });
        return hatada;
      }
    });
  }

  isle<GuncellemeDurumu | null>(KANALLAR.guncellemeDurumu, 'guncelleme-durumu-kopru', null, null, async () => durumOku());
  isle<GuncellemeDurumu | null>(KANALLAR.guncellemeDenetle, 'guncelleme-denetle-kopru', null, null, async () => {
    await yonetici.denetle();
    return durumOku();
  });
  isle<GuncellemeKurSonucu>(KANALLAR.guncellemeKur, 'guncelleme-kur-kopru', HAZIR_DEGIL, KURULAMADI, async () =>
    kurKopyasi(await akis.kur()),
  );
}
