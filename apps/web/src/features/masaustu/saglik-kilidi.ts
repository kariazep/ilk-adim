import { useCallback, useSyncExternalStore } from 'react';
import type { DiskSifrelemeDurumu, IlkadimKoprusu } from '@shared/masaustu-kopru';
import { masaustuKoprusu } from '../../lib/masaustu';

// features/masaustu/saglik-kilidi.ts — Y6-7 kartı A5, G7: sağlık kilidinin arayüzdeki tek kaynağı.
// Durumu yalnız ana süreç bilir; arayüz köprünün `diskSifreleme()` üyesine sorar (30 sn'de bir ve pencere odağa
// gelince yeniden). Köprü yoksa (tarayıcı, web dönemi) kilit yoktur. Kapalı devre: yalnız `{ durum: 'acik' }` kilidi
// açar; köprü hata verirse ya da tanınmayan bir yanıt dönerse durum `okunamadi`dır.
//
// Durum modül düzeyinde TEK depoda tutulur: şerit ve ekranlar aynı yanıtı paylaşır, köprüye yinelenen soru gitmez
// (tek uçuş). Depo köprü nesnesine bağlıdır; `window.ilkadim` değişirse depo baştan kurulur. Zamanlayıcı ve odak
// dinleyicisi yalnız kancayı kullanan en az bir bileşen varken çalışır.
//
// Kullanım kuralı (G8): sağlık sorgusu `enabled: !yukleniyor && !kilitli`; yükleniyorken ekran kendi yükleniyor
// iskeletini gösterir, kilitliyken `SaglikKilitliDurum`u çizer.

export type KilitNedeni = Extract<DiskSifrelemeDurumu, { durum: 'kilitli' }>['neden'];

const SAGLIK_KILIDI_ARALIK_MS = 30_000;

const NEDENLER: readonly KilitNedeni[] = ['kapali', 'sifreleniyor', 'cozuluyor', 'askida', 'etkin-degil', 'okunamadi'];
const OKUNAMADI: DiskSifrelemeDurumu = { durum: 'kilitli', neden: 'okunamadi' };
const ACIK: DiskSifrelemeDurumu = { durum: 'acik' };

function dogrula(yanit: unknown): DiskSifrelemeDurumu {
  if (typeof yanit !== 'object' || yanit === null) return OKUNAMADI;
  const { durum, neden } = yanit as { durum?: unknown; neden?: unknown };
  if (durum === 'acik') return ACIK;
  if (durum === 'kilitli' && NEDENLER.includes(neden as KilitNedeni)) {
    return { durum: 'kilitli', neden: neden as KilitNedeni };
  }
  return OKUNAMADI;
}

function ayniMi(a: DiskSifrelemeDurumu | null, b: DiskSifrelemeDurumu): boolean {
  if (a === null || a.durum !== b.durum) return false;
  return a.durum === 'acik' || (b.durum === 'kilitli' && a.neden === b.neden);
}

interface Depo {
  kopru: IlkadimKoprusu;
  son: DiskSifrelemeDurumu | null;
  dinleyiciler: Set<() => void>;
  zamanlayici: ReturnType<typeof setInterval> | null;
  ucus: Promise<void> | null;
}

let depo: Depo | null = null;

function depoAl(kopru: IlkadimKoprusu): Depo {
  if (depo === null || depo.kopru !== kopru) {
    if (depo !== null) durdur(depo);
    depo = { kopru, son: null, dinleyiciler: new Set(), zamanlayici: null, ucus: null };
  }
  return depo;
}

function yaz(d: Depo, yeni: DiskSifrelemeDurumu): DiskSifrelemeDurumu {
  if (ayniMi(d.son, yeni)) return d.son as DiskSifrelemeDurumu;
  d.son = yeni;
  d.dinleyiciler.forEach((dinle) => dinle());
  return yeni;
}

function sor(d: Depo): Promise<void> {
  if (d.ucus !== null) return d.ucus;
  d.ucus = d.kopru
    .diskSifreleme()
    .then(dogrula, () => OKUNAMADI)
    .then((yeni) => {
      d.ucus = null;
      yaz(d, yeni);
    });
  return d.ucus;
}

function odaklaninca() {
  if (depo !== null && depo.dinleyiciler.size > 0) void sor(depo);
}

function durdur(d: Depo) {
  if (d.zamanlayici !== null) clearInterval(d.zamanlayici);
  d.zamanlayici = null;
  window.removeEventListener('focus', odaklaninca);
}

function abone(kopru: IlkadimKoprusu, dinle: () => void): () => void {
  const d = depoAl(kopru);
  d.dinleyiciler.add(dinle);
  if (d.dinleyiciler.size === 1) {
    d.zamanlayici = setInterval(() => void sor(d), SAGLIK_KILIDI_ARALIK_MS);
    window.addEventListener('focus', odaklaninca);
    if (d.son === null) void sor(d);
  }
  return () => {
    d.dinleyiciler.delete(dinle);
    if (d.dinleyiciler.size === 0) durdur(d);
  };
}

const yanitYok = () => null;

export function useSaglikKilidi(): {
  yukleniyor: boolean;
  kilitli: boolean;
  neden: KilitNedeni | null;
  yenile: () => Promise<DiskSifrelemeDurumu | null>;
} {
  const kopru = masaustuKoprusu();
  const aboneOl = useCallback((dinle: () => void) => (kopru ? abone(kopru, dinle) : () => {}), [kopru]);
  const anlik = useCallback(() => (kopru ? depoAl(kopru).son : null), [kopru]);
  const durum = useSyncExternalStore(aboneOl, anlik, yanitYok);

  const yenile = useCallback(async (): Promise<DiskSifrelemeDurumu | null> => {
    if (!kopru) return null;
    const yeni = await kopru.diskSifrelemeYenile().then(dogrula, () => OKUNAMADI);
    return yaz(depoAl(kopru), yeni);
  }, [kopru]);

  if (!kopru) return { yukleniyor: false, kilitli: false, neden: null, yenile };
  if (durum === null) return { yukleniyor: true, kilitli: false, neden: null, yenile };
  return {
    yukleniyor: false,
    kilitli: durum.durum === 'kilitli',
    neden: durum.durum === 'kilitli' ? durum.neden : null,
    yenile,
  };
}
