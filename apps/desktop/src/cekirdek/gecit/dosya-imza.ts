// Dosya adresi belirteci (Y7-1 kartı G7). Belirteç `<yük>.<imza>` biçimindedir (iki parça; JWT değildir): yük tür
// (okuma / yükleme), kova, nesne adı, son geçerlilik anı ve yüklemede "üstüne yaz" bayrağını taşır; imza
// HMAC-SHA256'dır. Sır her açılışta rastgele üretilir (32 bayt), yalnız bellekte durur ve JWT gizlisinden AYRIDIR:
// uygulama yeniden açılınca eski adresler geçersizdir; bir dosya belirteci PostgREST'te oturum belirteci yerine geçemez.
// Okuma süresi çağıranın istediği kadardır, en çok 3 600 sn; yükleme süresi 7 200 sn. Doğrulama hiçbir girdide
// fırlatmaz. Belirteç ve sır günlüğe ya da hata mesajına yazılmaz. İçe aktarmak yan etki üretmez.
import crypto from 'node:crypto';

export type DosyaBelirteciTuru = 'okuma' | 'yukleme';

export const OKUMA_UST_SINIRI_SN = 3600;
export const YUKLEME_SURESI_SN = 7200;

const ALAN = 'ilkadim-dosya-v1.';
const PARCA = /^[A-Za-z0-9_-]+$/;

export interface DosyaImzacisi {
  uret(girdi: { tur: DosyaBelirteciTuru; kova: string; ad: string; sureSn: number; upsert?: boolean }): string;
  dogrula(belirtec: string, beklenen: { tur: DosyaBelirteciTuru; kova: string; ad: string }): { upsert: boolean } | null;
}

export function dosyaImzacisi(girdi: { sir?: Buffer; simdi?: () => number } = {}): DosyaImzacisi {
  const sir = girdi.sir ?? crypto.randomBytes(32);
  const simdi = girdi.simdi ?? Date.now;
  const imzala = (yuk: string): Buffer => crypto.createHmac('sha256', sir).update(`${ALAN}${yuk}`, 'utf8').digest();

  return {
    uret({ tur, kova, ad, sureSn, upsert }) {
      if (!Number.isFinite(sureSn) || sureSn <= 0) throw new Error('dosya belirteci süresi geçersiz');
      const sure = tur === 'okuma' ? Math.min(Math.floor(sureSn), OKUMA_UST_SINIRI_SN) : YUKLEME_SURESI_SN;
      if (sure <= 0) throw new Error('dosya belirteci süresi geçersiz');
      const e = Math.floor(simdi() / 1000) + sure;
      const yuk = Buffer.from(JSON.stringify({ t: tur, k: kova, a: ad, e, u: upsert === true }), 'utf8').toString('base64url');
      return `${yuk}.${imzala(yuk).toString('base64url')}`;
    },

    dogrula(belirtec, beklenen) {
      try {
        if (typeof belirtec !== 'string') return null;
        const parcalar = belirtec.split('.');
        if (parcalar.length !== 2 || !PARCA.test(parcalar[0]) || !PARCA.test(parcalar[1])) return null;
        const [yuk, imzaMetni] = parcalar;
        const gelen = Buffer.from(imzaMetni, 'base64url');
        const olmasi = imzala(yuk);
        // base64url gevşek çözülür (sondaki fazla bit yok sayılır); yeniden kodlama birebir aynı olmalı.
        if (gelen.toString('base64url') !== imzaMetni) return null;
        if (gelen.length !== olmasi.length || !crypto.timingSafeEqual(gelen, olmasi)) return null;
        const yukMetni = Buffer.from(yuk, 'base64url');
        if (yukMetni.toString('base64url') !== yuk) return null;
        const deger: unknown = JSON.parse(yukMetni.toString('utf8'));
        if (deger === null || typeof deger !== 'object') return null;
        const { t, k, a, e, u } = deger as Record<string, unknown>;
        if (t !== beklenen.tur || k !== beklenen.kova || a !== beklenen.ad) return null;
        if (typeof e !== 'number' || !Number.isFinite(e) || e <= simdi() / 1000) return null;
        return { upsert: u === true };
      } catch {
        return null;
      }
    },
  };
}
