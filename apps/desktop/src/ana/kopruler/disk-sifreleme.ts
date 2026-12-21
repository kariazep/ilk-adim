// Disk şifrelemesi köprüsü (Y6-7 kartı A4, G7). Arayüzün `useSaglikKilidi` kancası durumu iki `invoke` kanalıyla sorar:
// `diskSifreleme` arka ucun son bildiği durumu, `diskSifrelemeYenile` şimdi okunan durumu verir (rehberdeki "Yeniden
// denetle"). Ana süreçten sayfaya olay iten kanal yoktur.
//   - iki kanal da yalnız uygulama kökeninden yüklenmiş ana çerçeveden kabul edilir (`gonderenUygunMu`); uygun olmayan
//     gönderende günlüğe `reddedildi` düşer;
//   - kapalı devre: arka uç hazır değilken, uygulama kilidi `acik` değilken, gönderen uygun değilken ya da arka uç hata
//     verirse yanıt `{ durum: 'kilitli', neden: 'okunamadi' }`dır;
//   - sayfaya yalnız `durum` ve `neden` alanları kopyalanır; günlüğe yalnız olay adı ve sonuç türü yazılır.
import { ipcMain, type IpcMainInvokeEvent } from 'electron';
import type { DiskSifrelemeDurumu } from '../../../../../packages/shared/src/masaustu-kopru.js';
import type { Gunluk } from '../../cekirdek/gunluk.ts';
import type { KilitYoneticisi } from '../../cekirdek/kilit/yonetici.ts';
import { KANALLAR } from '../kopru-kanallari.ts';
import { gonderenUygunMu } from '../kurallar/erisim.ts';

/** Köprünün arka uçtan okuduğu parça (`ArkaUc` bunu karşılar). */
export interface DiskKaynagi {
  readonly kilit: Pick<KilitYoneticisi, 'durum'>;
  diskSifreleme(): DiskSifrelemeDurumu;
  diskSifrelemeYenile(): Promise<DiskSifrelemeDurumu>;
}

const OKUNAMADI: DiskSifrelemeDurumu = { durum: 'kilitli', neden: 'okunamadi' };

function uygunMu(olay: IpcMainInvokeEvent): boolean {
  const cerceve = olay.senderFrame;
  return cerceve !== null && gonderenUygunMu({ url: cerceve.url, anaCerceve: cerceve === olay.sender.mainFrame });
}

function kopya(durum: DiskSifrelemeDurumu): DiskSifrelemeDurumu {
  return durum.durum === 'acik' ? { durum: 'acik' } : { durum: 'kilitli', neden: durum.neden };
}

export function diskSifrelemeKoprusunuBagla(baglam: {
  gunluk: Gunluk;
  arkaUcAl: () => DiskKaynagi | null; // arka uç hazır değilken null
}): void {
  const { gunluk, arkaUcAl } = baglam;

  function isle(kanal: string, olayAdi: string, is: (kaynak: DiskKaynagi) => Promise<DiskSifrelemeDurumu>): void {
    ipcMain.handle(kanal, async (olay: IpcMainInvokeEvent): Promise<DiskSifrelemeDurumu> => {
      if (!uygunMu(olay)) {
        gunluk.uyari(olayAdi, { durum: 'reddedildi' });
        return OKUNAMADI;
      }
      const kaynak = arkaUcAl();
      if (kaynak === null || kaynak.kilit.durum() !== 'acik') return OKUNAMADI;
      try {
        return kopya(await is(kaynak));
      } catch {
        gunluk.hata(olayAdi, undefined, { durum: 'hata' });
        return OKUNAMADI;
      }
    });
  }

  // Olay adı izleyicinin durum satırından (`disk-sifreleme`, G11) ayrıdır.
  isle(KANALLAR.diskSifreleme, 'disk-sifreleme-kopru', async (kaynak) => kaynak.diskSifreleme());
  isle(KANALLAR.diskSifrelemeYenile, 'disk-sifreleme-yenile', (kaynak) => kaynak.diskSifrelemeYenile());
}
