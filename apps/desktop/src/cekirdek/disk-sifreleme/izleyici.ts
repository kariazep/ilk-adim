// Disk şifrelemesi izleyicisi (Y6-7 kartı A1, G3, G11). Durumun ana süreçteki tek kaynağı.
//
// Kurulunca ilk okuma kendiliğinden başlar; `yenile()` süren okumaya bağlanır (tek uçuş), böylece arka uç ilk sonucu
// `await izleyici.yenile()` ile bekleyebilir. Her okuma bitince bir sonraki zamanlanır: kilitliyken 60 sn, açıkken
// 10 dk sonra. `yenile()` hemen okur ve sayacı baştan kurar. `durdur()` zamanlayıcıyı temizler; sonrasında okuma
// yapılmaz, `yenile()` son bilinen durumu döner.
//
// Okuyucu fırlatır ya da hata bildirirse durum "okunamadi" nedeniyle kilitlidir (kapalı devre). Günlüğe yalnız durum
// DEĞİŞTİĞİNDE (ilk okuma dahil) tek satır düşer: olay `disk-sifreleme`; alanlar durum, neden, ham, sureMs, kaynak.
import type { Gunluk } from '../gunluk.ts';
import { diskDurumu, type DiskSifrelemeDurumu } from './esle.ts';
import type { DiskOkuma } from './oku.ts';

export interface DiskIzleyici {
  durum(): DiskSifrelemeDurumu;
  yenile(): Promise<DiskSifrelemeDurumu>;
  durdur(): void;
}

const VARSAYILAN_KILITLI_ARALIK_MS = 60_000;
const VARSAYILAN_ACIK_ARALIK_MS = 600_000;

function anahtar(d: DiskSifrelemeDurumu): string {
  return d.durum === 'acik' ? 'acik' : `kilitli:${d.neden}`;
}

export function diskIzleyici(girdi: {
  oku: () => Promise<DiskOkuma>;
  kaynak: 'okuma' | 'test-kipi';
  gunluk: Gunluk;
  kilitliAralikMs?: number;
  acikAralikMs?: number;
}): DiskIzleyici {
  const { oku, kaynak, gunluk } = girdi;
  const kilitliAralik = girdi.kilitliAralikMs ?? VARSAYILAN_KILITLI_ARALIK_MS;
  const acikAralik = girdi.acikAralikMs ?? VARSAYILAN_ACIK_ARALIK_MS;

  let son: DiskSifrelemeDurumu = { durum: 'kilitli', neden: 'okunamadi' };
  let yazilan: string | null = null;
  let ucus: Promise<DiskSifrelemeDurumu> | null = null;
  let zamanlayici: NodeJS.Timeout | null = null;
  let durdu = false;

  function zamanlayiciyiTemizle(): void {
    if (zamanlayici !== null) clearTimeout(zamanlayici);
    zamanlayici = null;
  }

  function planla(): void {
    zamanlayiciyiTemizle();
    if (durdu) return;
    zamanlayici = setTimeout(() => void yenile(), son.durum === 'acik' ? acikAralik : kilitliAralik);
    zamanlayici.unref?.();
  }

  async function okuVeIsle(): Promise<DiskSifrelemeDurumu> {
    const bas = Date.now();
    let okuma: DiskOkuma;
    try {
      okuma = await oku();
    } catch {
      okuma = { ham: null, sureMs: Date.now() - bas, hata: 'surec' };
    }
    const yeni = diskDurumu(okuma.hata === null ? okuma.ham : null);
    son = yeni;
    if (anahtar(yeni) !== yazilan) {
      yazilan = anahtar(yeni);
      gunluk.bilgi('disk-sifreleme', {
        durum: yeni.durum,
        neden: yeni.durum === 'acik' ? null : yeni.neden,
        ham: okuma.hata === null ? okuma.ham : null,
        sureMs: okuma.sureMs,
        kaynak,
      });
    }
    return yeni;
  }

  function yenile(): Promise<DiskSifrelemeDurumu> {
    if (ucus !== null) return ucus;
    if (durdu) return Promise.resolve(son);
    zamanlayiciyiTemizle();
    const bu = okuVeIsle().finally(() => {
      ucus = null;
      planla();
    });
    ucus = bu;
    return bu;
  }

  void yenile();

  return {
    durum: () => son,
    yenile,
    durdur() {
      durdu = true;
      zamanlayiciyiTemizle();
    },
  };
}
