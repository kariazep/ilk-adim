// Köprülerin kabuğa bağlanması (Y6-3 kartı A8; Y6-4 kartı P4; Y6-5 kartı A8). `giris.ts` bunu `ready` sonrasında,
// ilk pencereden ve arka uçtan ÖNCE çağırır (G6): kapatma onayı her pencereye `web-contents-created` ile, indirme
// oturum olayıyla, PDF kaydetme ile bağlantı / oturum / açılış kanalları IPC işleyicisiyle bağlanır. Bağlantı,
// oturum ve açılış durumu okuyucu işlevlerle alınır (arka uç hazır olana dek bağlantı ve oturum `null`). Sonradan
// açılan uygulama pencereleri (K2) aynı köprüleri alır.
// Y6-6 kartı A11: uygulama kilidinin kanalları (`kopruler/kilit.ts`) ve kilitlenirken kapatma onayını susturan
// `sormadanBirak` da buradan bağlanır.
// Y6-7 kartı A4: disk şifrelemesinin iki kanalı (`kopruler/disk-sifreleme.ts`) da buradan bağlanır.
// Y7-3 kartı A4: bekleyen imhanın üç kanalı (`kopruler/imha.ts`) da buradan bağlanır.
// Y7-5 kartı A1: tanılama dosyasının kanalı (`kopruler/tanilama.ts`) da buradan bağlanır.
// Y8-3 kartı A1: yedeğin altı kanalı (`kopruler/yedek.ts`) da buradan bağlanır; kurtarma anahtarını yenilemenin iki
// kanalı kilit köprüsündedir.
// Y8-4 kartı A1: geri yükleme ve kopya kapatmanın dokuz kanalı (`kopruler/geri-yukleme.ts`) da buradan bağlanır.
// Y8-5 kartı A1: güncellemenin üç kanalı (`kopruler/guncelleme.ts`) da buradan bağlanır.
import type {
  AcilisDurumu,
  IlkKurulumSonucu,
  MasaustuBaglantisi,
  MasaustuOturumu,
} from '../../../../../packages/shared/src/masaustu-kopru.js';
import type { Gunluk } from '../../cekirdek/gunluk.ts';
import type { GuncellemeYoneticisi } from '../../cekirdek/guncelleme/yonetici.ts';
import type { KilitYoneticisi } from '../../cekirdek/kilit/yonetici.ts';
import type { GeriYuklemeAkisi } from '../geri-yukleme-akisi.ts';
import type { GuncellemeAkisi } from '../guncelleme-akisi.ts';
import { acilisKoprusunuBagla } from './acilis.ts';
import { baglantiKoprusunuBagla } from './baglanti.ts';
import { diskSifrelemeKoprusunuBagla, type DiskKaynagi } from './disk-sifreleme.ts';
import { geriYuklemeKoprusunuBagla } from './geri-yukleme.ts';
import { guncellemeKoprusunuBagla } from './guncelleme.ts';
import { imhaKoprusunuBagla, type ImhaKaynagi } from './imha.ts';
import { indirmeyiBagla } from './indirme.ts';
import { kapatmaOnayiniBagla } from './kapatma-onayi.ts';
import { kilitKoprusunuBagla, type SirKurtarmaSonucu } from './kilit.ts';
import { pdfKaydetmeyiBagla } from './pdf.ts';
import { tanilamaKoprusunuBagla, type TanilamaKaynagi } from './tanilama.ts';
import { yedekKoprusunuBagla, type YedekKaynagi } from './yedek.ts';

export function kopruleriBagla(baglam: {
  gunluk: Gunluk;
  baglantiAl: () => MasaustuBaglantisi | null;
  oturumAl: () => MasaustuOturumu | null;
  acilisDurumu: () => AcilisDurumu;
  ilkKurulum: (ham: unknown) => Promise<IlkKurulumSonucu>;
  sormadanBirak: () => boolean;
  kilitAl: () => KilitYoneticisi | null;
  kilitle: () => Promise<void>;
  sirlariKurtar: (anahtar: string) => Promise<SirKurtarmaSonucu>;
  kilitAcildi: () => void;
  etkinlik: () => void;
  arkaUcAl: () => (DiskKaynagi & ImhaKaynagi & YedekKaynagi) | null;
  apiKokenleri: () => readonly string[];
  tanilama: TanilamaKaynagi;
  kurtarmaYenilendi: () => Promise<void>;
  yedeklemedenKapat: () => void;
  kapanisYedeginiYenile: () => void;
  akis: GeriYuklemeAkisi;
  guncellemeYoneticisi: Pick<GuncellemeYoneticisi, 'durum' | 'denetle'>;
  guncellemeAkisi: Pick<GuncellemeAkisi, 'engel' | 'kur'>;
}): void {
  kapatmaOnayiniBagla(baglam);
  indirmeyiBagla(baglam);
  pdfKaydetmeyiBagla(baglam);
  baglantiKoprusunuBagla(baglam);
  acilisKoprusunuBagla(baglam);
  kilitKoprusunuBagla(baglam);
  diskSifrelemeKoprusunuBagla(baglam);
  imhaKoprusunuBagla(baglam);
  tanilamaKoprusunuBagla(baglam);
  yedekKoprusunuBagla(baglam);
  const kilitAcikMi = (): boolean => baglam.kilitAl()?.durum() === 'acik';
  geriYuklemeKoprusunuBagla({ ...baglam, kilitAcikMi });
  guncellemeKoprusunuBagla({
    gunluk: baglam.gunluk,
    kilitAcikMi,
    yonetici: baglam.guncellemeYoneticisi,
    akis: baglam.guncellemeAkisi,
  });
}
