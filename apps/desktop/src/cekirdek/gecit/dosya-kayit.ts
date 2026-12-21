// Dosya kayıtları (Y7-1 kartı A4, G1, G3, G11). Her dosyanın kaydı `storage.objects` satırıdır. Okuma ve yazma
// PostgREST'e `storage` profiliyle (`Accept-Profile` / `Content-Profile`) ve ÇAĞIRANIN belirteciyle gider: kullanıcı
// belirtecinde yetkiye tablonun politikaları karar verir, servis anahtarı politikaları aşar. Node tarafında yetki kuralı
// YAZILMAZ.
// Silme PostgREST'ten yapılamaz (`protect_objects_delete` tetikleyicisi); kayıt `psql` ile tek işlemde silinir:
// `set_config('storage.allow_delete_query', 'true', true)` + `delete … returning`. SQL metnine giren her değer
// onaltılık kodlanır (`convert_from(decode('<onaltılık>', 'hex'), 'utf8')`); dize birleştirmeyle değer gömülmez.
// Nesne adı ve belirteç günlüğe ya da hata mesajına yazılmaz. İçe aktarmak yan etki üretmez.
import type { PostgresDenetcisi } from '../surec/postgres.ts';
import { HOST } from '../surec/ortak.ts';

export interface NesneKaydi {
  id: string;
  bucket_id: string;
  name: string;
  owner: string | null;
  owner_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string | null;
  updated_at: string | null;
  last_accessed_at: string | null;
}

export interface KovaAyari {
  id: string;
  public: boolean;
  file_size_limit: number | null;
  allowed_mime_types: string[] | null;
}

// Başarısız kayıt işlemi: PostgREST'in durumu ve (varsa) PostgreSQL hata kodu.
export interface KayitReddi {
  tamam: false;
  durum: number;
  kod: string | null;
}
export type KayitSonucu<T> = { tamam: true; deger: T } | KayitReddi;

export interface DosyaKayitlari {
  tumu(): Promise<Array<{ kova: string; kimlik: string; boyut: number | null }>>;
  kimlikleSil(kova: string, kimlikler: readonly string[]): Promise<number>;
  kovalar(): Promise<KovaAyari[]>;
  ekle(belirtec: string, satir: YeniSatir): Promise<KayitSonucu<NesneKaydi>>;
  guncelle(belirtec: string, satir: YeniSatir): Promise<KayitSonucu<NesneKaydi | null>>;
  bul(belirtec: string, kova: string, ad: string): Promise<KayitSonucu<NesneKaydi | null>>;
  listele(belirtec: string, kova: string, onek: string): Promise<KayitSonucu<NesneKaydi[]>>;
  adlarlaSil(kova: string, adlar: readonly string[]): Promise<Array<{ id: string; bucket_id: string; name: string }>>;
}

export interface YeniSatir {
  kova: string;
  ad: string;
  sahip: string | null;
  metadata: Record<string, unknown>;
}

const SAYFA = 1000;
const ZAMAN_ASIMI_MS = 60_000;
const SECIM = 'id,bucket_id,name,owner,owner_id,metadata,created_at,updated_at,last_accessed_at';
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

// SQL metnine giren değer: UTF-8 baytlarının onaltılık yazımı; çıktı yalnız [0-9a-f] taşır.
function sqlMetni(deger: string): string {
  return `convert_from(decode('${Buffer.from(deger, 'utf8').toString('hex')}', 'hex'), 'utf8')`;
}

export class KayitHatasi extends Error {
  constructor(mesaj: string) {
    super(mesaj);
    this.name = 'KayitHatasi';
  }
}

export function dosyaKayitlari(girdi: {
  postgrestPortu: number;
  servisAnahtari: string;
  psql: PostgresDenetcisi['psql'];
}): DosyaKayitlari {
  const { postgrestPortu, servisAnahtari, psql } = girdi;
  const kok = `http://${HOST}:${postgrestPortu}`;

  async function istek(
    yontem: string,
    tablo: 'objects' | 'buckets',
    sorgu: URLSearchParams,
    belirtec: string,
    govde?: unknown,
  ): Promise<{ durum: number; veri: unknown }> {
    const basliklar: Record<string, string> = {
      authorization: `Bearer ${belirtec}`,
      'accept-profile': 'storage',
      accept: 'application/json',
    };
    if (govde !== undefined) {
      basliklar['content-profile'] = 'storage';
      basliklar['content-type'] = 'application/json';
      basliklar.prefer = 'return=representation';
    }
    const yanit = await fetch(`${kok}/${tablo}?${sorgu.toString()}`, {
      method: yontem,
      headers: basliklar,
      body: govde === undefined ? undefined : JSON.stringify(govde),
      signal: AbortSignal.timeout(ZAMAN_ASIMI_MS),
    });
    const metin = await yanit.text();
    let veri: unknown;
    try {
      veri = metin === '' ? null : JSON.parse(metin);
    } catch {
      veri = null;
    }
    return { durum: yanit.status, veri };
  }

  function ret(durum: number, veri: unknown): KayitReddi {
    const kod = veri !== null && typeof veri === 'object' && typeof (veri as { code?: unknown }).code === 'string'
      ? (veri as { code: string }).code
      : null;
    return { tamam: false, durum, kod };
  }

  function satirlar(veri: unknown): NesneKaydi[] {
    if (!Array.isArray(veri)) throw new KayitHatasi('kayıt yanıtı dizi değil');
    return veri as NesneKaydi[];
  }

  // psql -At çıktısının son dolu satırı (öncesindeki set_config sonucu atlanır).
  function sonSatir(stdout: string): string {
    const dolu = stdout.split(/\r?\n/).map((s) => s.trim()).filter((s) => s !== '');
    return dolu.at(-1) ?? '';
  }

  async function silmeKos(sql: string): Promise<Array<{ id: string; bucket_id: string; name: string }>> {
    const sonuc = await psql(sql, { tekIslem: true });
    if (sonuc.cikisKodu !== 0) throw new KayitHatasi(`kayıt silinemedi (psql çıkış kodu ${sonuc.cikisKodu})`);
    let veri: unknown;
    try {
      veri = JSON.parse(sonSatir(sonuc.stdout));
    } catch {
      throw new KayitHatasi('kayıt silme çıktısı okunamadı');
    }
    if (!Array.isArray(veri)) throw new KayitHatasi('kayıt silme çıktısı dizi değil');
    return veri as Array<{ id: string; bucket_id: string; name: string }>;
  }

  function silmeSqli(kova: string, kosul: string): string {
    return [
      "select set_config('storage.allow_delete_query', 'true', true);",
      `with silinen as (delete from storage.objects where bucket_id = ${sqlMetni(kova)} and ${kosul} ` +
        'returning id, bucket_id, name) ' +
        "select coalesce(json_agg(json_build_object('id', id, 'bucket_id', bucket_id, 'name', name)), '[]'::json) " +
        'from silinen;',
    ].join('\n');
  }

  return {
    async tumu() {
      const sonuc: Array<{ kova: string; kimlik: string; boyut: number | null }> = [];
      for (let atla = 0; ; atla += SAYFA) {
        const sorgu = new URLSearchParams({
          select: 'id,bucket_id,metadata',
          order: 'id.asc',
          limit: String(SAYFA),
          offset: String(atla),
        });
        const { durum, veri } = await istek('GET', 'objects', sorgu, servisAnahtari);
        if (durum !== 200) throw new KayitHatasi(`kayıtlar okunamadı (durum ${durum})`);
        const sayfa = satirlar(veri);
        for (const s of sayfa) {
          const boyut = (s.metadata as { size?: unknown } | null)?.size;
          sonuc.push({ kova: s.bucket_id, kimlik: s.id, boyut: typeof boyut === 'number' ? boyut : null });
        }
        if (sayfa.length < SAYFA) return sonuc;
      }
    },

    async kimlikleSil(kova, kimlikler) {
      if (kimlikler.length === 0) return 0;
      if (kimlikler.some((k) => !UUID.test(k))) throw new KayitHatasi('kimlik uuid kalıbına uymuyor');
      const liste = kimlikler.map((k) => `${sqlMetni(k)}::uuid`).join(', ');
      return (await silmeKos(silmeSqli(kova, `id = any(array[${liste}])`))).length;
    },

    async adlarlaSil(kova, adlar) {
      if (adlar.length === 0) return [];
      const liste = adlar.map((a) => sqlMetni(a)).join(', ');
      return silmeKos(silmeSqli(kova, `name = any(array[${liste}]::text[])`));
    },

    async kovalar() {
      const sorgu = new URLSearchParams({ select: 'id,public,file_size_limit,allowed_mime_types' });
      const { durum, veri } = await istek('GET', 'buckets', sorgu, servisAnahtari);
      if (durum !== 200 || !Array.isArray(veri)) throw new KayitHatasi(`kova ayarları okunamadı (durum ${durum})`);
      return veri as KovaAyari[];
    },

    async ekle(belirtec, satir) {
      const govde = { bucket_id: satir.kova, name: satir.ad, owner: satir.sahip, owner_id: satir.sahip, metadata: satir.metadata };
      const { durum, veri } = await istek('POST', 'objects', new URLSearchParams({ select: SECIM }), belirtec, govde);
      if (durum !== 201) return ret(durum, veri);
      const [ilk] = satirlar(veri);
      if (ilk === undefined) throw new KayitHatasi('eklenen kayıt dönmedi');
      return { tamam: true, deger: ilk };
    },

    async guncelle(belirtec, satir) {
      const sorgu = new URLSearchParams({ select: SECIM, bucket_id: `eq.${satir.kova}`, name: `eq.${satir.ad}` });
      const govde = { owner: satir.sahip, owner_id: satir.sahip, metadata: satir.metadata };
      const { durum, veri } = await istek('PATCH', 'objects', sorgu, belirtec, govde);
      if (durum !== 200) return ret(durum, veri);
      return { tamam: true, deger: satirlar(veri)[0] ?? null };
    },

    async bul(belirtec, kova, ad) {
      const sorgu = new URLSearchParams({ select: SECIM, bucket_id: `eq.${kova}`, name: `eq.${ad}` });
      const { durum, veri } = await istek('GET', 'objects', sorgu, belirtec);
      if (durum !== 200) return ret(durum, veri);
      return { tamam: true, deger: satirlar(veri)[0] ?? null };
    },

    // Önekin altındaki kayıtlar (önek boşsa kovanın tümü). `like` deseni bir üst kümedir (önekteki `%`, `_`, `*`
    // joker sayılır); kesin süzme çağıranın işidir.
    async listele(belirtec, kova, onek) {
      const sonuc: NesneKaydi[] = [];
      for (let atla = 0; ; atla += SAYFA) {
        const sorgu = new URLSearchParams({ select: SECIM, bucket_id: `eq.${kova}` });
        if (onek !== '') sorgu.set('name', `like.${onek}/*`);
        sorgu.set('order', 'id.asc');
        sorgu.set('limit', String(SAYFA));
        sorgu.set('offset', String(atla));
        const { durum, veri } = await istek('GET', 'objects', sorgu, belirtec);
        if (durum !== 200) return ret(durum, veri);
        const sayfa = satirlar(veri);
        sonuc.push(...sayfa);
        if (sayfa.length < SAYFA) return { tamam: true, deger: sonuc };
      }
    },
  };
}
