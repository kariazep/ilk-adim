// Güncelleme pencere testlerinin sahte beslemesi (Y8-5 kartı P4). `electron-updater`ın `generic` sağlayıcısının istediği
// iki dosyayı bu bilgisayarda verir: `latest.yml` ve onun gösterdiği "kurucu". Kurallar:
//   - yalnız `127.0.0.1`de, işletim sisteminin seçtiği rastgele kapıda dinler; yalnız GET ve HEAD yanıtlanır (öbürü 405);
//   - "kurucu" bellekte üretilmiş rastgele bayttır, diske yazılmaz ve HİÇBİR koşulda çalıştırılmaz (paketsiz programda
//     kurucu zaten başlatılmaz, L7);
//   - `latest.yml`deki SHA-512 özeti (base64) kipine göre baytların gerçek özeti ya da bilerek bozulmuş bir özettir;
//   - `.blockmap` ve bilinmeyen her yol 404'tür (kütüphane ayrımsal indirmeden vazgeçip dosyanın tamamını ister);
//   - kurucu yavaş akıtılır (`akisSuresiMs`): sayfanın "indiriliyor" durumunu görebilmesi için;
//   - her gelen istek sayılır (yöntem, sorgusuz yol ve küçük harfli başlık ADLARI; başlık değerleri tutulmaz); sayaç
//     testin "0 istek" iddiası, başlık adları "beslemeye çerez, yetki ve kurulum kimliği gitmez" iddiası içindir.
// Kipler: `dogru` · `ozet-yanlis` · `eski-surum` (kuruludan büyük olmayan sürüm) · `kapali` (kapıda dinleyen yok; açık
// bağlantılar kesilir). Kip koşu içinde değiştirilebilir; `kapali`dan çıkınca aynı kapı yeniden dinlenir.
// Adres, kapı ve dosya adı test çıktısına yazılmaz; testler onları yalnız sızıntı denetiminde (`includes`) kullanır.
import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';

export type BeslemeKipi = 'dogru' | 'ozet-yanlis' | 'eski-surum' | 'kapali';

export interface BeslemeIstegi {
  yontem: string;
  yol: string;
  /** Gelen başlıkların küçük harfli adları (değerleri tutulmaz). */
  basliklar: string[];
}

export interface SahteBesleme {
  /** Programa `ILKADIM_GUNCELLEME_ADRESI` olarak verilen adres (`http://127.0.0.1:<kapı>/besleme`). */
  readonly adres: string;
  readonly kapi: number;
  /** "Kurucu"nun dosya adı (sızıntı denetimi için). */
  readonly dosyaAdi: string;
  /** `latest.yml`deki ham sürüm notu (sızıntı denetimi için). */
  readonly notlar: string;
  readonly yeniSurum: string;
  readonly eskiSurum: string;
  kip(): BeslemeKipi;
  kipAyarla(kip: BeslemeKipi): Promise<void>;
  istekSayisi(): number;
  istekler(): BeslemeIstegi[];
  kapat(): Promise<void>;
}

const HOST = '127.0.0.1';
const KOK_YOL = '/besleme';

function ozet(bayt: Buffer): string {
  return crypto.createHash('sha512').update(bayt).digest('base64');
}

function bekle(ms: number): Promise<void> {
  return new Promise((coz) => setTimeout(coz, ms));
}

/** YAML blok metni (`|-`): her satır iki boşlukla girintilenir. */
function blokMetin(metin: string): string {
  return metin
    .split('\n')
    .map((satir) => `  ${satir}`)
    .join('\n');
}

export async function beslemeBaslat(
  secenek: {
    kip?: BeslemeKipi;
    yeniSurum?: string;
    eskiSurum?: string;
    notlar?: string;
    boyut?: number;
    akisSuresiMs?: number;
  } = {},
): Promise<SahteBesleme> {
  const iz = crypto.randomBytes(4).toString('hex');
  const yeniSurum = secenek.yeniSurum ?? '0.0.2';
  const eskiSurum = secenek.eskiSurum ?? '0.0.0';
  const notlar = secenek.notlar ?? `Sahte sürüm notu ${iz}`;
  const dosyaAdi = `sahte-kurucu-${iz}.exe`;
  const bayt = crypto.randomBytes(secenek.boyut ?? 2 * 1024 * 1024);
  const dogruOzet = ozet(bayt);
  const yanlisOzet = ozet(Buffer.concat([bayt, Buffer.from('bozuk')]));
  const akisSuresiMs = secenek.akisSuresiMs ?? 0;

  let kip: BeslemeKipi = secenek.kip ?? 'dogru';
  const gelenler: BeslemeIstegi[] = [];

  function latestYml(): string {
    const surum = kip === 'eski-surum' ? eskiSurum : yeniSurum;
    const sha512 = kip === 'ozet-yanlis' ? yanlisOzet : dogruOzet;
    return [
      `version: ${surum}`,
      'files:',
      `  - url: ${dosyaAdi}`,
      `    sha512: ${sha512}`,
      `    size: ${bayt.length}`,
      `path: ${dosyaAdi}`,
      `sha512: ${sha512}`,
      "releaseDate: '2026-12-18T00:00:00.000Z'",
      'releaseNotes: |-',
      blokMetin(notlar),
      '',
    ].join('\n');
  }

  async function kurucuyuAkit(yanit: http.ServerResponse, yalnizBaslik: boolean): Promise<void> {
    yanit.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': String(bayt.length) });
    if (yalnizBaslik) {
      yanit.end();
      return;
    }
    const parca = 20;
    const boy = Math.ceil(bayt.length / parca);
    for (let i = 0; i < parca; i += 1) {
      if (yanit.destroyed) return;
      yanit.write(bayt.subarray(i * boy, Math.min(bayt.length, (i + 1) * boy)));
      if (akisSuresiMs > 0) await bekle(akisSuresiMs / parca);
    }
    yanit.end();
  }

  const sunucu = http.createServer((istek, yanit) => {
    const yontem = istek.method ?? '';
    const yol = new URL(istek.url ?? '/', `http://${HOST}`).pathname;
    gelenler.push({ yontem, yol, basliklar: Object.keys(istek.headers).map((ad) => ad.toLowerCase()) });
    if (yontem !== 'GET' && yontem !== 'HEAD') {
      yanit.writeHead(405, { Allow: 'GET, HEAD' });
      yanit.end();
      return;
    }
    const yalnizBaslik = yontem === 'HEAD';
    if (yol === `${KOK_YOL}/latest.yml`) {
      const govde = Buffer.from(latestYml(), 'utf8');
      yanit.writeHead(200, { 'Content-Type': 'text/yaml; charset=utf-8', 'Content-Length': String(govde.length) });
      yanit.end(yalnizBaslik ? undefined : govde);
      return;
    }
    if (yol === `${KOK_YOL}/${dosyaAdi}`) {
      void kurucuyuAkit(yanit, yalnizBaslik).catch(() => yanit.destroy());
      return;
    }
    yanit.writeHead(404);
    yanit.end();
  });

  function dinle(kapi: number): Promise<number> {
    return new Promise((coz, reddet) => {
      sunucu.once('error', reddet);
      sunucu.listen({ host: HOST, port: kapi, exclusive: true }, () => {
        sunucu.off('error', reddet);
        coz((sunucu.address() as AddressInfo).port);
      });
    });
  }

  function birak(): Promise<void> {
    if (!sunucu.listening) return Promise.resolve();
    return new Promise((coz) => {
      sunucu.close(() => coz());
      sunucu.closeAllConnections();
    });
  }

  const kapi = await dinle(0);
  if (kip === 'kapali') await birak();

  return {
    adres: `http://${HOST}:${kapi}${KOK_YOL}`,
    kapi,
    dosyaAdi,
    notlar,
    yeniSurum,
    eskiSurum,
    kip: () => kip,
    async kipAyarla(yeni) {
      if (yeni === 'kapali') await birak();
      else if (!sunucu.listening) await dinle(kapi);
      kip = yeni;
    },
    istekSayisi: () => gelenler.length,
    istekler: () => gelenler.map((g) => ({ ...g, basliklar: [...g.basliklar] })),
    kapat: birak,
  };
}
