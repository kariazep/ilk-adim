// Test yardımcısı (Y7-1 kartı P1): PostgREST `storage` profilinin bellekte taklidi ve ağ geçidinin silme SQL'ini çözen
// sahte psql. Yalnız ağ geçidinin dosya kayıtlarının kullandığı istekler karşılanır: GET /buckets, GET / POST / PATCH
// /objects ve süzgeçlerden `eq.` ile `like.<önek>/*`. İzin denetimi YAPMAZ (o gerçek veritabanı testinde,
// gecit-dosya-kayit.test.ts). Ürün kodu bu dosyayı içe aktarmaz.
import crypto from 'node:crypto';
import type http from 'node:http';
import type { KovaAyari, NesneKaydi } from '../../src/cekirdek/gecit/dosya-kayit.ts';
import type { PostgresDenetcisi } from '../../src/cekirdek/surec/postgres.ts';

export interface SahteDepolama {
  satirlar: NesneKaydi[];
  // İstek taklide aitse yanıtlar ve true döner; değilse false (çağıran kendi yanıtını yazar).
  isle(istek: http.IncomingMessage, govde: string, yanit: http.ServerResponse): boolean;
  psql: PostgresDenetcisi['psql'];
  psqlCagrilari: string[];
  satirEkle(kova: string, ad: string, metadata: Record<string, unknown>): NesneKaydi;
}

export function sahteDepolama(kovalar: KovaAyari[]): SahteDepolama {
  const satirlar: NesneKaydi[] = [];
  const psqlCagrilari: string[] = [];
  const yaz = (yanit: http.ServerResponse, durum: number, veri: unknown): void => {
    yanit.writeHead(durum, { 'content-type': 'application/json' });
    yanit.end(JSON.stringify(veri));
  };

  function uyanlar(sorgu: URLSearchParams): NesneKaydi[] {
    const kova = sorgu.get('bucket_id')?.replace(/^eq\./, '');
    const ad = sorgu.get('name');
    return satirlar.filter((s) => {
      if (kova !== undefined && s.bucket_id !== kova) return false;
      if (ad === null) return true;
      if (ad.startsWith('eq.')) return s.name === ad.slice(3);
      if (ad.startsWith('like.') && ad.endsWith('*')) return s.name.startsWith(ad.slice(5, -1));
      return false;
    });
  }

  function satirEkle(kova: string, ad: string, metadata: Record<string, unknown>, sahip: string | null = null): NesneKaydi {
    const simdi = new Date().toISOString();
    const satir: NesneKaydi = {
      id: crypto.randomUUID(),
      bucket_id: kova,
      name: ad,
      owner: sahip,
      owner_id: sahip,
      metadata,
      created_at: simdi,
      updated_at: simdi,
      last_accessed_at: simdi,
    };
    satirlar.push(satir);
    return satir;
  }

  return {
    satirlar,
    psqlCagrilari,
    satirEkle: (kova, ad, metadata) => satirEkle(kova, ad, metadata),
    isle(istek, govde, yanit) {
      if (istek.headers['accept-profile'] !== 'storage') return false;
      const url = new URL(istek.url ?? '/', 'http://yerel.test');
      if (url.pathname === '/buckets') {
        yaz(yanit, 200, kovalar);
        return true;
      }
      if (url.pathname !== '/objects') return false;
      if (istek.method === 'POST') {
        const g = JSON.parse(govde) as { bucket_id: string; name: string; owner: string | null; metadata: Record<string, unknown> };
        if (satirlar.some((s) => s.bucket_id === g.bucket_id && s.name === g.name)) {
          yaz(yanit, 409, { code: '23505' });
          return true;
        }
        yaz(yanit, 201, [satirEkle(g.bucket_id, g.name, g.metadata, g.owner)]);
        return true;
      }
      if (istek.method === 'PATCH') {
        const g = JSON.parse(govde) as Partial<NesneKaydi>;
        const bulunan = uyanlar(url.searchParams);
        for (const s of bulunan) Object.assign(s, g, { updated_at: new Date().toISOString() });
        yaz(yanit, 200, bulunan);
        return true;
      }
      const atla = Number(url.searchParams.get('offset') ?? '0');
      const sinir = Number(url.searchParams.get('limit') ?? '1000');
      yaz(yanit, 200, uyanlar(url.searchParams).slice(atla, atla + sinir));
      return true;
    },
    // Ağ geçidinin silme SQL'i: ilk onaltılık değer kova, kalanı adlar (`::uuid` varsa kimlikler).
    async psql(sql) {
      psqlCagrilari.push(sql);
      const degerler = [...sql.matchAll(/decode\('([0-9a-f]*)', 'hex'\)/g)].map((m) => Buffer.from(m[1], 'hex').toString('utf8'));
      const [kova, ...anahtarlar] = degerler;
      const kimlikle = sql.includes('::uuid');
      const silinen = satirlar.filter((s) => s.bucket_id === kova && anahtarlar.includes(kimlikle ? s.id : s.name));
      for (const s of silinen) satirlar.splice(satirlar.indexOf(s), 1);
      const cikti = JSON.stringify(silinen.map((s) => ({ id: s.id, bucket_id: s.bucket_id, name: s.name })));
      return { cikisKodu: 0, stdout: `\n${cikti}\n`, stderr: '' };
    },
  };
}
