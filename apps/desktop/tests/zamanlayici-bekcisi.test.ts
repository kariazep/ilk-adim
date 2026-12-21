// Gece işleri bekçisi (Y7-3 kartı A4, G8; P4-3). Üç şeyi sabitler:
//   1. Veritabanındaki gece işleri (`cron.job`) ile programdaki iki liste aynıdır: SESSIZ_ISLER kendiliğinden koşar,
//      IMHA_ISLERI yalnız onayla. Yeni bir migration iş ekler ya da komutu değiştirirse test kırmızı olur ve işin hangi
//      listeye gireceği bilerek seçilir.
//   2. Kalıcı silme yapan üç işlevin ve işin adı `src` ağacında yalnız imha yöneticisinde geçer (tek çağrı yeri).
//   3. İmha yöneticisinin yazdığı iki eylem adı işlem kaydının izinli eylem listesindedir (arayüz etiketini oradan alır).
//   4. Y8-3 (G18, YG-11), Y8-4 (G12): yedek yöneticisinin yazdığı dört `backup.…` eylem adı da bu listededir.
// Her denetimin yakaladığı olumsuz örnek de bu dosyadadır.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { veritabaniniHazirla } from '../src/cekirdek/goc.ts';
import type { PostgresDenetcisi } from '../src/cekirdek/surec/postgres.ts';
import { IMHA_ISLERI } from '../src/cekirdek/zamanlayici/imha.ts';
import { SESSIZ_ISLER } from '../src/cekirdek/zamanlayici/isler.ts';
import { geciciKok, MASAUSTU_KOKU } from './yardimci/gecici-kok.ts';

const UZUN = 900_000;
const KAYNAK = path.join(MASAUSTU_KOKU, 'src');
const IMHA_DOSYASI = 'cekirdek/zamanlayici/imha.ts';
const YEDEK_DOSYASI = 'cekirdek/yedek/yonetici.ts';
// Adresle yüklenir: `packages/shared` bu klasörün tip denetimine girmez (modül biçimi ayarı farklıdır).
const { AUDIT_ACTIONS } = (await import(
  pathToFileURL(path.resolve(MASAUSTU_KOKU, '..', '..', 'packages', 'shared', 'src', 'audit-actions.ts')).href
)) as { AUDIT_ACTIONS: readonly string[] };
const YASAKLI_ADLAR =IMHA_ISLERI.flatMap((is) => [is.ad, is.islev]);

type Kaynak = { yol: string; icerik: string };

function kaynaklar(): Kaynak[] {
  return fs
    .readdirSync(KAYNAK, { recursive: true, withFileTypes: true })
    .filter((g) => g.isFile() && /\.(?:ts|cts|mts|js|cjs|mjs|html)$/.test(g.name))
    .map((g) => {
      const tam = path.join(g.parentPath, g.name);
      return { yol: path.relative(KAYNAK, tam).replaceAll('\\', '/'), icerik: fs.readFileSync(tam, 'utf8') };
    });
}

// Kalıcı silme işlerinden birinin adının geçtiği dosyalar.
function silmeAdiGecenler(dosyalar: readonly Kaynak[]): string[] {
  return dosyalar.filter((d) => YASAKLI_ADLAR.some((ad) => d.icerik.includes(ad))).map((d) => d.yol);
}

// Metindeki tırnaklı `retention.…` eylem adları.
function eylemAdlari(metin: string): string[] {
  return [...new Set([...metin.matchAll(/'(retention\.[a-z_]+)'/g)].map((m) => m[1]))];
}

// Metindeki tırnaklı `backup.…` eylem adları.
function yedekEylemAdlari(metin: string): string[] {
  return [...new Set([...metin.matchAll(/'(backup\.[a-z_]+)'/g)].map((m) => m[1]))];
}
const listedeOlmayan = (adlar: readonly string[]): string[] =>
  adlar.filter((ad) => !AUDIT_ACTIONS.includes(ad));

describe('gece işleri bekçisi — veritabanındaki işler', () => {
  let kok: Awaited<ReturnType<typeof geciciKok>>;
  let pg: PostgresDenetcisi | null = null;

  const beklenen = [...SESSIZ_ISLER, ...IMHA_ISLERI]
    .map((is) => `${is.ad}|select public.${is.islev}()`)
    .sort();

  async function sql(metin: string): Promise<string> {
    const sonuc = await pg?.psql(metin);
    expect(sonuc?.cikisKodu, sonuc?.stderr).toBe(0);
    return sonuc?.stdout.trim() ?? '';
  }
  // Komutun sonundaki noktalı virgül ve boşluk farkı önemsizdir. `degisiklik` yalnız bu okumanın içinde geçerlidir.
  const kayitliIsler = async (degisiklik = ''): Promise<string[]> =>
    (
      await sql(
        `begin; ${degisiklik} select jobname || '|' || btrim(regexp_replace(command, '\\s+', ' ', 'g'), ' ;') ` +
          'from cron.job; rollback;',
      )
    )
      .split(/\r?\n/)
      .filter((s) => s.includes('|'))
      .sort();

  beforeAll(async () => {
    kok = await geciciKok();
    pg = (await veritabaniniHazirla({ yollar: kok.yollar, sirlar: kok.sirlar })).postgres;
  }, UZUN);

  afterAll(async () => {
    await pg?.durdur();
    await kok?.temizle();
  }, UZUN);

  it('P4-3 — cron.job ad ve komutları = sessiz işler ve onaylı işler; iki liste kesişmez', async () => {
    expect(await kayitliIsler()).toEqual(beklenen);
    expect(new Set(beklenen).size).toBe(6);
  });

  it('P4-3 — olumsuz örnek: yeni iş, değişen komut ve silinen iş yakalanır', async () => {
    const degisiklikler = [
      "insert into cron.job (jobname, schedule, command) values ('deneme-isi', '0 0 * * *', 'select public.deneme()');",
      "update cron.job set command = 'select public.deneme()' where jobname = 'purge-audit-log';",
      "delete from cron.job where jobname = 'scan-attendance-alerts';",
    ];
    for (const degisiklik of degisiklikler) {
      const isler = await kayitliIsler(degisiklik);
      expect(isler.length).toBeGreaterThan(4);
      expect(isler).not.toEqual(beklenen);
    }
    expect(await kayitliIsler()).toEqual(beklenen);
  });
});

describe('gece işleri bekçisi — kaynak ağacı', () => {
  it('P4-3 — üç silme işlevinin ve işinin adı yalnız imha yöneticisinde geçer', () => {
    const dosyalar = kaynaklar();
    expect(dosyalar.length).toBeGreaterThan(50);
    expect(silmeAdiGecenler(dosyalar)).toEqual([IMHA_DOSYASI]);
    // Altı adın altısı da imha yöneticisinde bulunur (arama boşa dönmüyor).
    const imha = dosyalar.find((d) => d.yol === IMHA_DOSYASI)?.icerik ?? '';
    expect(YASAKLI_ADLAR.filter((ad) => !imha.includes(ad))).toEqual([]);
  });

  it('P4-3 — olumsuz örnek: başka dosyada geçen işlev ya da iş adı yakalanır', () => {
    const ornekler: Kaynak[] = [
      { yol: 'a.ts', icerik: "psql('select public.purge_audit_log();')" },
      { yol: 'b.ts', icerik: "const is = 'anonimize-lottery-applications';" },
      { yol: 'c.ts', icerik: "const is = 'mark-overdue-invoices';" },
    ];
    expect(silmeAdiGecenler(ornekler)).toEqual(['a.ts', 'b.ts']);
  });

  it('P4-3 — imha yöneticisinin yazdığı iki eylem adı AUDIT_ACTIONS içindedir; listede olmayan ad yakalanır', () => {
    const adlar = eylemAdlari(fs.readFileSync(path.join(KAYNAK, IMHA_DOSYASI), 'utf8'));
    expect([...adlar].sort()).toEqual(['retention.purge_approved', 'retention.purge_postponed']);
    expect(listedeOlmayan(adlar)).toEqual([]);
    expect(listedeOlmayan(eylemAdlari("eylem: 'retention.purge_silent'"))).toEqual(['retention.purge_silent']);
  });

  it('YG-11, GY-18 — yedek yöneticisinin yazdığı dört eylem adı AUDIT_ACTIONS içindedir; listede olmayan ad yakalanır', () => {
    const adlar = yedekEylemAdlari(fs.readFileSync(path.join(KAYNAK, YEDEK_DOSYASI), 'utf8'));
    expect([...adlar].sort()).toEqual([
      'backup.created',
      'backup.folder_changed',
      'backup.recovery_key_renewed',
      'backup.restored',
    ]);
    expect(listedeOlmayan(adlar)).toEqual([]);
    expect(listedeOlmayan(yedekEylemAdlari("eylem: 'backup.deleted'"))).toEqual(['backup.deleted']);
  });
});
