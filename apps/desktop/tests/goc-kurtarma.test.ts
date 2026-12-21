// Göç koşucusunun kurulum ve kurtarma senaryoları — gerçek ikililer, gerçek taklit, fikstür migration'ları
// (Y6-2 kartı A8, G7, G8, G10, G12; P3 "Testler" 1 … 12).
// Her senaryo kendi geciciKok() kökünü kurar; migration klasörü kökün altındaki "goc" klasörüdür ve fikstür
// setlerinden (tests/fikstur/goc/) doldurulur. Sonunda sunucular durdurulur ve kök silinir (hata yolunda da).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { inspect } from 'node:util';
import { describe, expect, it } from 'vitest';
import { GocHatasi, kurulumKimligi, veritabaniniHazirla, type GocOlayi, type GocSonucu } from '../src/cekirdek/goc.ts';
import { postgresDenetcisi, type PostgresDenetcisi } from '../src/cekirdek/surec/postgres.ts';
import { VeriKokuKullanimdaHatasi } from '../src/cekirdek/surec/ortak.ts';
import { TAKLIT_DOSYALARI } from '../src/cekirdek/taklit.ts';
import { maskele, type VeritabaniSirlari } from '../src/cekirdek/vt-sirlari.ts';
import type { Yollar } from '../src/cekirdek/yollar.ts';
import { geciciKok, metinGecenDosyalar } from './yardimci/gecici-kok.ts';

const UZUN = 240_000;
const FIKSTUR = path.join(import.meta.dirname, 'fikstur', 'goc');
const KESILEN_GOC = path.join(FIKSTUR, 'kesilen-goc.ts');
const TOHUM = path.join(FIKSTUR, 'tohum.sql');

const HIZLI = ['20990101000001_hizli_bir.sql', '20990101000002_hizli_iki.sql', '20990101000003_hizli_uc.sql'];
const YAVAS_IKI = '20990201000002_yavas_iki.sql';
const BOZUK_IKI = '20990301000002_bozuk_iki.sql';

interface TestKoku {
  yollar: Yollar;
  sirlar: VeritabaniSirlari;
  gocDizini: string;
  denetciler: PostgresDenetcisi[];
}

// Kök kurulur, verilen setler "goc" klasörüne kopyalanır, iş koşar; sonunda bütün denetçiler ve olası yetim sunucu
// durdurulur, kök silinir.
async function kokta(setler: string[], is: (k: TestKoku) => Promise<void>): Promise<void> {
  const kok = await geciciKok();
  const gocDizini = path.join(kok.yollar.veriKoku, 'goc');
  fs.mkdirSync(gocDizini);
  const k: TestKoku = { yollar: { ...kok.yollar, gocDizini }, sirlar: kok.sirlar, gocDizini, denetciler: [] };
  for (const set of setler) setiEkle(k, set);
  try {
    await is(k);
  } finally {
    for (const d of k.denetciler) await d.durdur();
    await postgresDenetcisi({ yollar: k.yollar, sirlar: k.sirlar }).durdur();
    await kok.temizle();
  }
}

function setiEkle(k: TestKoku, set: string, yalniz?: string): void {
  for (const ad of fs.readdirSync(path.join(FIKSTUR, set))) {
    if (yalniz === undefined || ad === yalniz) fs.copyFileSync(path.join(FIKSTUR, set, ad), path.join(k.gocDizini, ad));
  }
}

async function hazirla(
  k: TestKoku,
  ek: {
    ilerleme?: (olay: GocOlayi) => void;
    tohumDosyasi?: string;
    gocOncesi?: (b: { postgres: PostgresDenetcisi; surum: string }) => Promise<void>;
  } = {},
): Promise<{ sonuc: GocSonucu; postgres: PostgresDenetcisi; olaylar: GocOlayi[] }> {
  const olaylar: GocOlayi[] = [];
  const { sonuc, postgres } = await veritabaniniHazirla({
    yollar: k.yollar,
    sirlar: k.sirlar,
    tohumDosyasi: ek.tohumDosyasi,
    gocOncesi: ek.gocOncesi,
    ilerleme: (olay) => {
      olaylar.push(olay);
      ek.ilerleme?.(olay);
    },
  });
  k.denetciler.push(postgres);
  return { sonuc, postgres, olaylar };
}

async function hataYakala(is: () => Promise<unknown>): Promise<unknown> {
  try {
    await is();
  } catch (hata) {
    return hata;
  }
  throw new Error('hata bekleniyordu, iş başarıyla bitti');
}

async function sorgu(p: PostgresDenetcisi, sql: string): Promise<string> {
  const sonuc = await p.psql(sql);
  if (sonuc.cikisKodu !== 0) throw new Error(`sorgu düştü (${sonuc.cikisKodu}): ${sonuc.stderr}`);
  return sonuc.stdout.trim();
}

// Kümeyi yeni bir denetçiyle başlatır, sorguları koşar, durdurur.
async function sonradanSorgula(k: TestKoku, sqller: string[]): Promise<string[]> {
  const d = postgresDenetcisi({ yollar: k.yollar, sirlar: k.sirlar });
  k.denetciler.push(d);
  await d.baslat();
  const sonuclar: string[] = [];
  for (const sql of sqller) sonuclar.push(await sorgu(d, sql));
  await d.durdur();
  return sonuclar;
}

const tabloVar = (ad: string): string => `select to_regclass('public.${ad}') is not null`;
const KAYIT_SAYISI = 'select count(*) from supabase_migrations.schema_migrations';

function isaretVar(k: TestKoku): boolean {
  return fs.existsSync(k.yollar.kurulumIsareti);
}

// kesilen-goc.ts çocuk süreçte koşar; olay koşulu ilk kez sağlandıktan 1 sn sonra süreç öldürülür. PostgreSQL ve
// psql yetim kalır. Öldürülmeden biterse test düşer.
async function cocuktaKes(k: TestKoku, oldurOlayi: (olay: GocOlayi) => boolean): Promise<GocOlayi[]> {
  const cocuk = spawn(process.execPath, [KESILEN_GOC], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
  const olaylar: GocOlayi[] = [];
  let tampon = '';
  let hataCiktisi = '';
  let zamanlayici: NodeJS.Timeout | undefined;
  const cikis = new Promise<number | null>((coz) => cocuk.once('exit', coz));
  cocuk.stdout.on('data', (parca: Buffer) => {
    tampon += parca.toString('utf8');
    for (let i = tampon.indexOf('\n'); i >= 0; i = tampon.indexOf('\n')) {
      const satir = tampon.slice(0, i).trim();
      tampon = tampon.slice(i + 1);
      if (satir === '') continue;
      const olay = JSON.parse(satir) as GocOlayi;
      olaylar.push(olay);
      if (zamanlayici === undefined && oldurOlayi(olay)) zamanlayici = setTimeout(() => cocuk.kill(), 1000);
    }
  });
  cocuk.stderr.on('data', (parca: Buffer) => (hataCiktisi += parca.toString('utf8')));
  cocuk.stdin.end(JSON.stringify({ yollar: k.yollar, sirlar: k.sirlar }));
  const kod = await cikis;
  if (zamanlayici === undefined) {
    throw new Error(`çocuk süreç öldürülmeden bitti (çıkış ${kod}): ${maskele(hataCiktisi, k.sirlar).slice(-1500)}`);
  }
  return olaylar;
}

describe('veritabaniniHazirla — kurulum ve kurtarma', () => {
  it('1. boş kök + hizli → yeni, 3 uygulandı, işaret var, 3 kayıt, olay sırası kume/sunucu/taklit/goc/bitti', async () => {
    await kokta(['hizli'], async (k) => {
      const { sonuc, postgres, olaylar } = await hazirla(k);
      expect(sonuc).toMatchObject({ kurulum: 'yeni', uygulanan: 3, atlanan: 0, toplam: 3 });
      expect(sonuc.port).toBeGreaterThan(0);
      expect(isaretVar(k)).toBe(true);
      expect(await sorgu(postgres, KAYIT_SAYISI)).toBe('3');
      expect(await sorgu(postgres, tabloVar('hizli_uc'))).toBe('t');
      expect(olaylar).toEqual([
        { adim: 'kume', tamamlanan: 0, toplam: 1 },
        { adim: 'sunucu', tamamlanan: 0, toplam: 1 },
        { adim: 'taklit', tamamlanan: 0, toplam: 5 },
        ...TAKLIT_DOSYALARI.map((ad, i) => ({ adim: 'taklit', tamamlanan: i + 1, toplam: 5, ad })),
        { adim: 'goc', tamamlanan: 0, toplam: 3 },
        ...HIZLI.map((ad, i) => ({ adim: 'goc', tamamlanan: i + 1, toplam: 3, ad })),
        { adim: 'bitti', tamamlanan: 1, toplam: 1 },
      ]);
      // G10: pg_cron taklidi uzantı klasöründe; sunucu onu kurulabilir uzantı olarak görür (kurulumu migration yapar).
      expect(fs.existsSync(path.join(k.yollar.pgKoku, 'share', 'extension', 'pg_cron.control'))).toBe(true);
      expect(await sorgu(postgres, "select count(*) from pg_available_extensions where name = 'pg_cron'")).toBe('1');
      expect(await postgres.durum()).toBe('calisiyor');
    });
  }, UZUN);

  it('2. aynı kökte ikinci çağrı → mevcut, 0 uygulandı, 3 atlandı; olaylarda kume ve taklit yok; kurulum kimliği aynı', async () => {
    await kokta(['hizli'], async (k) => {
      await (await hazirla(k)).postgres.durdur();
      const kimlik = kurulumKimligi(k.yollar);
      expect(kimlik).toMatch(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
      const { sonuc, olaylar } = await hazirla(k);
      expect(sonuc).toMatchObject({ kurulum: 'mevcut', uygulanan: 0, atlanan: 3, toplam: 3 });
      expect(olaylar.map((o) => o.adim)).toEqual(['sunucu', 'goc', 'bitti']);
      // Y8-2 kartı G7: kimlik kurulumda bir kez yazılır, açılışlarda değişmez.
      expect(kurulumKimligi(k.yollar)).toBe(kimlik);
    });
  }, UZUN);

  it('3. klasöre dördüncü dosya eklenince → mevcut, 1 uygulandı', async () => {
    await kokta(['hizli'], async (k) => {
      await (await hazirla(k)).postgres.durdur();
      fs.writeFileSync(
        path.join(k.gocDizini, '20990101000004_hizli_dort.sql'),
        'create table public.hizli_dort (id integer primary key);\n',
        'utf8',
      );
      const { sonuc, postgres, olaylar } = await hazirla(k);
      expect(sonuc).toMatchObject({ kurulum: 'mevcut', uygulanan: 1, atlanan: 3, toplam: 4 });
      expect(olaylar.filter((o) => o.adim === 'goc').at(-1)).toEqual({
        adim: 'goc',
        tamamlanan: 1,
        toplam: 1,
        ad: '20990101000004_hizli_dort.sql',
      });
      expect(await sorgu(postgres, tabloVar('hizli_dort'))).toBe('t');
      expect(await sorgu(postgres, KAYIT_SAYISI)).toBe('4');
    });
  }, UZUN);

  it('4a. kesilmiş initdb (pg içinde birkaç dosya, PG_VERSION yok) → yarimdan, kurulum tamamlanır', async () => {
    await kokta(['hizli'], async (k) => {
      fs.mkdirSync(path.join(k.yollar.pgKumesi, 'base', '1'), { recursive: true });
      fs.writeFileSync(path.join(k.yollar.pgKumesi, 'postgresql.conf'), '# yarım\n', 'utf8');
      fs.writeFileSync(path.join(k.yollar.pgKumesi, 'base', '1', '1259'), 'yarim', 'utf8');
      const { sonuc, postgres } = await hazirla(k);
      expect(sonuc).toMatchObject({ kurulum: 'yarimdan', uygulanan: 3, atlanan: 0 });
      expect(isaretVar(k)).toBe(true);
      expect(fs.existsSync(path.join(k.yollar.pgKumesi, 'PG_VERSION'))).toBe(true);
      expect(await sorgu(postgres, KAYIT_SAYISI)).toBe('3');
    });
  }, UZUN);

  it('4b. tam kurulmuş ama işareti silinmiş küme → yarimdan; elle yaratılmış public.artik YOK; yeni kurulum kimliği', async () => {
    await kokta(['hizli'], async (k) => {
      const ilk = await hazirla(k);
      await sorgu(ilk.postgres, 'create table public.artik (id integer)');
      await ilk.postgres.durdur();
      const ilkKimlik = kurulumKimligi(k.yollar);
      fs.rmSync(k.yollar.kurulumIsareti);
      expect(kurulumKimligi(k.yollar)).toBeNull();
      const { sonuc, postgres } = await hazirla(k);
      expect(kurulumKimligi(k.yollar)).not.toBe(ilkKimlik);
      expect(kurulumKimligi(k.yollar)).not.toBeNull();
      expect(sonuc).toMatchObject({ kurulum: 'yarimdan', uygulanan: 3 });
      expect(await sorgu(postgres, tabloVar('artik'))).toBe('f');
      expect(await sorgu(postgres, tabloVar('hizli_bir'))).toBe('t');
      expect(isaretVar(k)).toBe(true);
    });
  }, UZUN);

  it('5. kesilmiş ilk kurulum (çocuk süreç goc 1/3 sonrası öldürülür) → yarimdan, 3/3, yavas_iki tam bir kez', async () => {
    await kokta(['yavas'], async (k) => {
      const cocukOlaylari = await cocuktaKes(k, (o) => o.adim === 'goc' && o.tamamlanan === 1);
      expect(cocukOlaylari.some((o) => o.adim === 'bitti')).toBe(false);
      expect(isaretVar(k)).toBe(false);
      // Sunucu gerçekten yetim kaldı (öldürülen süreç durduramadı).
      expect(await postgresDenetcisi({ yollar: k.yollar, sirlar: k.sirlar }).durum()).toBe('calisiyor');

      const { sonuc, postgres } = await hazirla(k);
      expect(sonuc).toMatchObject({ kurulum: 'yarimdan', uygulanan: 3, atlanan: 0, toplam: 3 });
      expect(isaretVar(k)).toBe(true);
      expect(
        await sorgu(postgres, "select count(*) from pg_class where relname = 'yavas_iki' and relnamespace = 'public'::regnamespace"),
      ).toBe('1');
      expect(await sorgu(postgres, KAYIT_SAYISI)).toBe('3');
    });
  }, UZUN);

  it('6. kesilmiş güncelleme (onaylı veri) → mevcut; bekleyen uygulanır, önceki tablolar ve satır durur', async () => {
    await kokta(['hizli'], async (k) => {
      const ilk = await hazirla(k);
      await sorgu(ilk.postgres, "insert into public.hizli_bir (id, ad) values (7, 'onayli')");
      await ilk.postgres.durdur();
      setiEkle(k, 'yavas', YAVAS_IKI);

      await cocuktaKes(k, (o) => o.adim === 'goc' && o.tamamlanan === 0);
      expect(await postgresDenetcisi({ yollar: k.yollar, sirlar: k.sirlar }).durum()).toBe('calisiyor');

      const { sonuc, postgres } = await hazirla(k);
      expect(sonuc).toMatchObject({ kurulum: 'mevcut', uygulanan: 1, atlanan: 3, toplam: 4 });
      expect(await sorgu(postgres, "select ad from public.hizli_bir where id = 7")).toBe('onayli');
      for (const ad of ['hizli_bir', 'hizli_iki', 'hizli_uc', 'yavas_iki']) {
        expect(await sorgu(postgres, tabloVar(ad))).toBe('t');
      }
      expect(await sorgu(postgres, KAYIT_SAYISI)).toBe('4');
    });
  }, UZUN);

  it('7. bozuk, yeni kurulum → GocHatasi (dosya düşen dosya), işaret yok, durmus; yeniden çağrı kilit hatası vermez', async () => {
    await kokta(['bozuk'], async (k) => {
      const hata = await hataYakala(() => hazirla(k));
      expect(hata).toBeInstanceOf(GocHatasi);
      expect((hata as GocHatasi).dosya).toBe(BOZUK_IKI);
      expect(isaretVar(k)).toBe(false);
      expect(await postgresDenetcisi({ yollar: k.yollar, sirlar: k.sirlar }).durum()).toBe('durmus');

      const ikinci = await hataYakala(() => hazirla(k));
      expect(ikinci).not.toBeInstanceOf(VeriKokuKullanimdaHatasi);
      expect(ikinci).toBeInstanceOf(GocHatasi);
      expect((ikinci as GocHatasi).dosya).toBe(BOZUK_IKI);
      expect(isaretVar(k)).toBe(false);
    });
  }, UZUN);

  it('8. bozuk dosya işaretli kümeye eklenince → GocHatasi; veri yerinde, düşen tablo ve kaydı yok, işaret durur', async () => {
    await kokta(['hizli'], async (k) => {
      const ilk = await hazirla(k);
      await sorgu(ilk.postgres, "insert into public.hizli_bir (id, ad) values (8, 'veri')");
      await ilk.postgres.durdur();
      setiEkle(k, 'bozuk', BOZUK_IKI);

      const hata = await hataYakala(() => hazirla(k));
      expect(hata).toBeInstanceOf(GocHatasi);
      expect((hata as GocHatasi).dosya).toBe(BOZUK_IKI);
      expect(isaretVar(k)).toBe(true);

      const [satir, bozukTablo, kayit, sayi] = await sonradanSorgula(k, [
        'select ad from public.hizli_bir where id = 8',
        tabloVar('bozuk_iki'),
        "select count(*) from supabase_migrations.schema_migrations where version = '20990301000002'",
        KAYIT_SAYISI,
      ]);
      expect(satir).toBe('veri');
      expect(bozukTablo).toBe('f');
      expect(kayit).toBe('0');
      expect(sayi).toBe('3');
    });
  }, UZUN);

  it('9. kayıtlı sürümün dosyası silinmiş klasör → GocHatasi, hiçbir dosya uygulanmaz', async () => {
    await kokta(['hizli'], async (k) => {
      await (await hazirla(k)).postgres.durdur();
      fs.rmSync(path.join(k.gocDizini, HIZLI[2]));
      setiEkle(k, 'yavas', '20990201000001_yavas_bir.sql');

      const hata = await hataYakala(() => hazirla(k));
      expect(hata).toBeInstanceOf(GocHatasi);
      expect((hata as GocHatasi).dosya).toBe('20990101000003');
      const [yeniTablo, sayi] = await sonradanSorgula(k, [tabloVar('yavas_bir'), KAYIT_SAYISI]);
      expect(yeniTablo).toBe('f');
      expect(sayi).toBe('3');
    });
  }, UZUN);

  it('10. ilerleme geri çağrısı goc adımında fırlatır → hata yayılır, durmus, işaret yok', async () => {
    await kokta(['hizli'], async (k) => {
      const firlatilan = new Error('ilerleme geri çağrısı düştü');
      const hata = await hataYakala(() =>
        hazirla(k, {
          ilerleme: (olay) => {
            if (olay.adim === 'goc') throw firlatilan;
          },
        }),
      );
      expect(hata).toBe(firlatilan);
      expect(await postgresDenetcisi({ yollar: k.yollar, sirlar: k.sirlar }).durum()).toBe('durmus');
      expect(isaretVar(k)).toBe(false);
    });
  }, UZUN);

  it('11. tohumDosyasi yeni kurulumda uygulanır, mevcut çağrıda yeniden uygulanmaz', async () => {
    await kokta(['hizli'], async (k) => {
      const ilk = await hazirla(k, { tohumDosyasi: TOHUM });
      expect(ilk.olaylar.map((o) => o.adim)).toContain('tohum');
      expect(await sorgu(ilk.postgres, 'select count(*) from public.hizli_bir')).toBe('1');
      expect(await sorgu(ilk.postgres, 'select ad from public.hizli_bir where id = 1')).toBe('tohum');
      await ilk.postgres.durdur();

      const ikinci = await hazirla(k, { tohumDosyasi: TOHUM });
      expect(ikinci.sonuc.kurulum).toBe('mevcut');
      expect(ikinci.olaylar.map((o) => o.adim)).not.toContain('tohum');
      expect(await sorgu(ikinci.postgres, 'select count(*) from public.hizli_bir')).toBe('1');
    });
  }, UZUN);

  it('12. GocHatasi ayrıntısında, hata dökümünde, olaylarda ve gunluk / calisma dosyalarında sır değeri geçmez', async () => {
    await kokta(['bozuk'], async (k) => {
      const olaylar: GocOlayi[] = [];
      const hata = await hataYakala(() => hazirla(k, { ilerleme: (o) => olaylar.push(o) }));
      expect(hata).toBeInstanceOf(GocHatasi);
      const gocHatasi = hata as GocHatasi;
      // Ayrıntı boş değil: psql'in hata metni (maskelenmiş) gerçekten taşınıyor.
      expect(gocHatasi.ayrinti).toContain('olmayan_tablo');
      expect(gocHatasi.ayrinti.length).toBeLessThanOrEqual(2000);

      const dokum = [gocHatasi.message, gocHatasi.ayrinti, gocHatasi.dosya, String(gocHatasi.stack), inspect(gocHatasi)]
        .concat(JSON.stringify(olaylar))
        .join('\n');
      const sirlar = [k.sirlar.postgresParolasi, k.sirlar.authenticatorParolasi, k.sirlar.jwtGizlisi];
      const gecen = sirlar.filter((s) => dokum.includes(s)).length;
      expect(gecen).toBe(0);
      // pg klasörü bilinçli olarak dışarıda: JWT gizlisi tasarım gereği küme içinde veritabanı ayarıdır.
      expect(metinGecenDosyalar(k.yollar.gunlukDizini, sirlar)).toEqual([]);
      expect(metinGecenDosyalar(k.yollar.calismaDizini, sirlar)).toEqual([]);
      expect(fs.existsSync(k.yollar.gunlukDizini)).toBe(true);
    });
  }, UZUN);
});

// Y8-3 kartı A2, G9: migration öncesi yedeğin kancası.
describe('veritabaniniHazirla — gocOncesi (Y8-3)', () => {
  const DORDUNCU = '20990101000004_hizli_dort.sql';
  const dorduncuEkle = (k: TestKoku): void =>
    fs.writeFileSync(path.join(k.gocDizini, DORDUNCU), 'create table public.hizli_dort (id integer primary key);\n', 'utf8');

  it('YG-9 — yalnız bekleyen migration varken, ilki uygulanmadan önce bir kez çağrılır; surum veritabanının eski son damgası', async () => {
    await kokta(['hizli'], async (k) => {
      const cagrilar: Array<{ surum: string; tablo: string; kayit: string }> = [];
      const gocOncesi = async (b: { postgres: PostgresDenetcisi; surum: string }): Promise<void> => {
        cagrilar.push({
          surum: b.surum,
          tablo: await sorgu(b.postgres, tabloVar('hizli_dort')),
          kayit: await sorgu(b.postgres, KAYIT_SAYISI),
        });
      };
      await (await hazirla(k, { gocOncesi })).postgres.durdur(); // yeni kurulum: çağrılmaz
      expect(cagrilar).toEqual([]);
      dorduncuEkle(k);
      const { sonuc, postgres } = await hazirla(k, { gocOncesi });
      expect(sonuc).toMatchObject({ kurulum: 'mevcut', uygulanan: 1 });
      expect(cagrilar).toEqual([{ surum: '20990101000003', tablo: 'f', kayit: '3' }]);
      await postgres.durdur();
      await (await hazirla(k, { gocOncesi })).postgres.durdur(); // bekleyen yok: çağrılmaz
      expect(cagrilar).toHaveLength(1);
    });
  }, UZUN);

  it('YG-9 — gocOncesi hata fırlatırsa hiçbir migration uygulanmaz, hata yayılır, sunucu durur', async () => {
    await kokta(['hizli'], async (k) => {
      await (await hazirla(k)).postgres.durdur();
      dorduncuEkle(k);
      const ozel = new Error('yedek alınamadı');
      const hata = await hataYakala(() =>
        hazirla(k, {
          gocOncesi: async () => {
            throw ozel;
          },
        }),
      );
      expect(hata).toBe(ozel);
      expect(await postgresDenetcisi({ yollar: k.yollar, sirlar: k.sirlar }).durum()).toBe('durmus');
      expect(await sonradanSorgula(k, [tabloVar('hizli_dort'), KAYIT_SAYISI])).toEqual(['f', '3']);
    });
  }, UZUN);
});
