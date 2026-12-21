// Dosya açıcı (Y7-1 kartı A5, G15): ekrandaki "Görüntüle" düğmesinin açmak istediği ağ geçidi dosya adresi yeni
// pencerede açılmaz; ana süreç dosyayı okur, geçici bir kopyasını yazar ve Windows'un o tür için ayarlı programıyla
// açar.
//   - uzantı YALNIZ yanıtın içerik türünden, `TUR_UZANTILARI` sabit eşlemesiyle gelir; eşlemede olmayan tür, 2xx
//     olmayan yanıt ya da okuma hatası → dosya yazılmaz, program açılmaz, Türkçe hata kutusu çıkar;
//   - kopya `<goruntuleDizini>\<rastgele>\belge-<rastgele>.<uzantı>` yolundadır; nesne adı ve adresin hiçbir bölümü
//     dosya adına girmez; program açılamazsa kopya silinir;
//   - `bosalt` klasörün içeriğini siler (açılışta ve kapanışta); açık kalmış (kilitli) dosyada fırlatmaz.
// Günlüğe yalnız uzantı, bayt, HTTP durumu ve sonuç yazılır; adres, belirteç, yol ve dosya adı yazılmaz (G16).
// `shell` ve `dialog` çağrı anında modül nesnesi üstünden okunur.
import { dialog, shell, type BrowserWindow, type MessageBoxOptions } from 'electron';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Gunluk } from '../../cekirdek/gunluk.ts';
import { ANA_MESAJLAR } from '../../mesajlar/ana.ts';

export const TUR_UZANTILARI: Readonly<Record<string, string>> = Object.freeze({
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
});

type Ayrinti = keyof Omit<typeof ANA_MESAJLAR.dosyaAc, 'basarisiz'>;

// `content-type` başlığından tür (parametresiz, küçük harf) → uzantı; eşlemede yoksa null.
function uzantisi(baslik: string | null): string | null {
  const tur = (baslik ?? '').split(';')[0].trim().toLowerCase();
  return Object.hasOwn(TUR_UZANTILARI, tur) ? TUR_UZANTILARI[tur] : null;
}

function rastgele(): string {
  return crypto.randomBytes(8).toString('hex');
}

export function dosyaAcici(girdi: { goruntuleDizini: string; gunluk: Gunluk }): {
  ac(url: string, pencere: BrowserWindow | null): Promise<void>;
  bosalt(): void;
} {
  const { goruntuleDizini, gunluk } = girdi;

  function hataKutusu(pencere: BrowserWindow | null, ayrinti: Ayrinti): void {
    const secenekler: MessageBoxOptions = {
      type: 'error',
      title: ANA_MESAJLAR.uygulamaAdi,
      message: ANA_MESAJLAR.dosyaAc.basarisiz,
      detail: ANA_MESAJLAR.dosyaAc[ayrinti],
      buttons: [ANA_MESAJLAR.tamam],
      noLink: true,
    };
    try {
      const kutu =
        pencere === null || pencere.isDestroyed()
          ? dialog.showMessageBox(secenekler)
          : dialog.showMessageBox(pencere, secenekler);
      kutu.catch(() => gunluk.uyari('dosya-ac', { durum: 'kutu-gosterilemedi' }));
    } catch {
      gunluk.uyari('dosya-ac', { durum: 'kutu-gosterilemedi' });
    }
  }

  function basarisiz(pencere: BrowserWindow | null, ayrinti: Ayrinti, gunlukAyrinti: Record<string, unknown>): void {
    gunluk.uyari('dosya-ac', gunlukAyrinti);
    hataKutusu(pencere, ayrinti);
  }

  async function ac(url: string, pencere: BrowserWindow | null): Promise<void> {
    let yanit: Response;
    try {
      yanit = await fetch(url);
    } catch {
      basarisiz(pencere, 'okunamadi', { durum: 'okunamadi' });
      return;
    }
    if (!yanit.ok) {
      await yanit.body?.cancel().catch(() => undefined);
      basarisiz(pencere, 'okunamadi', { durum: 'okunamadi', http: yanit.status });
      return;
    }
    const uzanti = uzantisi(yanit.headers.get('content-type'));
    if (uzanti === null) {
      await yanit.body?.cancel().catch(() => undefined);
      basarisiz(pencere, 'turDesteklenmiyor', { durum: 'tur-desteklenmiyor' });
      return;
    }

    let klasor: string | null = null;
    try {
      const bayt = new Uint8Array(await yanit.arrayBuffer());
      klasor = path.join(goruntuleDizini, rastgele());
      const dosya = path.join(klasor, `belge-${rastgele()}.${uzanti}`);
      await fs.promises.mkdir(klasor, { recursive: true });
      await fs.promises.writeFile(dosya, bayt, { flag: 'wx' });
      const sonuc = await shell.openPath(dosya);
      if (sonuc !== '') {
        await fs.promises.rm(klasor, { recursive: true, force: true }).catch(() => undefined);
        basarisiz(pencere, 'programYok', { uzanti, durum: 'program-yok' });
        return;
      }
      gunluk.bilgi('dosya-ac', { uzanti, bayt: bayt.byteLength, durum: 'acildi' });
    } catch {
      if (klasor !== null) await fs.promises.rm(klasor, { recursive: true, force: true }).catch(() => undefined);
      basarisiz(pencere, 'okunamadi', { uzanti, durum: 'yazilamadi' });
    }
  }

  // Her alt klasör ayrı silinir: açık kalmış (kilitli) bir belge öbürlerinin silinmesini engellemez.
  function bosalt(): void {
    let girdiler: string[];
    try {
      girdiler = fs.readdirSync(goruntuleDizini);
    } catch {
      return;
    }
    let kalan = 0;
    for (const ad of girdiler) {
      try {
        fs.rmSync(path.join(goruntuleDizini, ad), { recursive: true, force: true });
      } catch {
        kalan += 1;
      }
    }
    if (kalan > 0) gunluk.uyari('goruntule-bosalt', { kalan });
  }

  return { ac, bosalt };
}
