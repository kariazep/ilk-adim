// Göç koşucusu: boş veri kökünden tam şemayı kurar, yarıda kalmış kurulumdan toparlanır, kurulu kümede bekleyen
// migration'ları uygular (Y6-2 kartı A8, G7, G8, G9, G10).
//
// Denemedeki ölçülmüş akış taşındı (spike/yerel-windows/arac/goc.mjs, uygulama/veritabani.mjs); farklar kartın
// kararlarıdır:
//   - G7: kurulum işareti (<veriKoku>\pg\ilkadim-kurulum.json) ilk kurulumun EN SON adımında yazılır. İşaretsiz dolu
//     küme hiç tamamlanmamış kurulumdur: postgres.kumeyiSil ile silinip baştan kurulur. İşaretli küme silinmez;
//     yalnız bekleyen migration'lar uygulanır, taklit ve tohum yeniden koşmaz.
//   - G8: migration gövdesi ile supabase_migrations.schema_migrations kayıt satırı AYNI --single-transaction psql
//     çağrısında gider: kesilme ya ikisini birden bırakır ya hiçbirini.
//   - G9: her metin psql'e gitmeden bellekte metniHazirla'dan geçer (CRLF → LF, baştaki BOM atılır); dosyalara
//     dokunulmaz.
//   - G10: pg_cron taklidinin iki dosyası <pgKoku>\share\extension altına kopyalanır (içerik aynıysa dokunulmaz).
// Sır disiplini: yer tutucular yalnız bellekte doldurulur; doldurulmuş metin diske, olaya ya da hata nesnesine
// girmez. GocHatasi.ayrinti psql'in maskelenmiş çıktısıdır. PostgreSQL'e yalnız süreç denetçisi üzerinden erişilir.
// İçe aktarmak yan etki üretmez.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { postgresDenetcisi, type PostgresDenetcisi } from './surec/postgres.ts';
import { TAKLIT_DOSYALARI, UZANTI_DOSYALARI, yerTutuculariDoldur } from './taklit.ts';
import { sirlariDogrula, type VeritabaniSirlari } from './vt-sirlari.ts';
import type { Yollar } from './yollar.ts';

export type GocAdimi = 'kume' | 'sunucu' | 'taklit' | 'goc' | 'tohum' | 'bitti';

export interface GocOlayi {
  adim: GocAdimi;
  tamamlanan: number;
  toplam: number;
  ad?: string;
}

export interface GocSonucu {
  kurulum: 'yeni' | 'yarimdan' | 'mevcut';
  uygulanan: number;
  atlanan: number;
  toplam: number;
  port: number;
  sureMs: number;
}

const AYRINTI_SINIRI = 2000;

// dosya: düşen migration, taklit ya da tohum dosyasının adı; eksik sürümde sürüm damgası. ayrinti maskelenmiştir.
export class GocHatasi extends Error {
  dosya: string;
  ayrinti: string;

  constructor(mesaj: string, dosya: string, ayrinti = '') {
    super(mesaj);
    this.name = 'GocHatasi';
    this.dosya = dosya;
    this.ayrinti = ayrinti.slice(0, AYRINTI_SINIRI);
  }
}

export interface GocDosyasi {
  ad: string; // dosya adı
  surum: string; // 14 haneli damga
  isim: string; // damgadan sonraki ad (kayıt satırının name sütunu)
}

const DOSYA_KALIBI = /^(\d{14})_(.+)\.sql$/;

// G9: CRLF → LF ve baştaki BOM atılır; LF'siz tek \r'ye dokunulmaz.
export function metniHazirla(metin: string): string {
  return (metin.charCodeAt(0) === 0xfeff ? metin.slice(1) : metin).replace(/\r\n/g, '\n');
}

// Klasördeki migration dosyaları damga sırasıyla. Kalıba uymayan bir .sql dosyası sessizce atlanmaz (yarım şema).
export function gocDosyalari(dizin: string): GocDosyasi[] {
  let girdiler: fs.Dirent[];
  try {
    girdiler = fs.readdirSync(dizin, { withFileTypes: true });
  } catch {
    throw new GocHatasi(`migration klasörü okunamadı: ${dizin}`, dizin);
  }
  const dosyalar: GocDosyasi[] = [];
  for (const girdi of girdiler) {
    if (!girdi.isFile() || !girdi.name.toLowerCase().endsWith('.sql')) continue;
    const eslesme = DOSYA_KALIBI.exec(girdi.name);
    if (!eslesme) {
      throw new GocHatasi(`migration dosya adı <14 haneli damga>_<ad>.sql kalıbına uymuyor: ${girdi.name}`, girdi.name);
    }
    dosyalar.push({ ad: girdi.name, surum: eslesme[1], isim: eslesme[2] });
  }
  return dosyalar.sort((a, b) => (a.ad < b.ad ? -1 : a.ad > b.ad ? 1 : 0));
}

// Kayıtlı sürümler atlanır. Veritabanında kayıtlı olup klasörde dosyası olmayan sürüm varsa veritabanı bu
// uygulamadan yenidir: GocHatasi, hiçbir şey uygulanmaz.
export function bekleyenleriHesapla(
  dosyalar: readonly GocDosyasi[],
  kayitli: Iterable<string>,
): { bekleyen: GocDosyasi[]; atlanan: number } {
  const kayitliKume = new Set(kayitli);
  const klasordeki = new Set(dosyalar.map((d) => d.surum));
  const eksik = [...kayitliKume].filter((s) => !klasordeki.has(s)).sort();
  if (eksik.length > 0) {
    throw new GocHatasi(
      `veritabanında kayıtlı ama migration klasöründe dosyası olmayan sürüm var (veritabanı bu uygulamadan yeni): ${eksik.join(', ')}`,
      eksik[0],
    );
  }
  const bekleyen = dosyalar.filter((d) => !kayitliKume.has(d.surum));
  return { bekleyen, atlanan: dosyalar.length - bekleyen.length };
}

function kurulumDurumu(yollar: Yollar): GocSonucu['kurulum'] {
  if (fs.existsSync(yollar.kurulumIsareti)) return 'mevcut';
  if (fs.existsSync(yollar.pgKumesi) && fs.readdirSync(yollar.pgKumesi).length > 0) return 'yarimdan';
  return 'yeni';
}

function ayniIcerikMi(dosya: string, icerik: Buffer): boolean {
  try {
    return fs.readFileSync(dosya).equals(icerik);
  } catch {
    return false;
  }
}

// G10. Yan yana koşan kurulumlar aynı klasöre yazabilir: dosya geçici adla yazılıp yerine taşınır; taşıma düşerse
// ve hedef artık aynı içerikteyse (başka kurulum yazdı) hata sayılmaz.
function uzantiDosyalariniKopyala(yollar: Yollar): void {
  const hedefDizin = path.join(yollar.pgKoku, 'share', 'extension');
  for (const goreli of UZANTI_DOSYALARI) {
    const icerik = fs.readFileSync(path.join(yollar.taklitDizini, goreli));
    const hedef = path.join(hedefDizin, path.basename(goreli));
    if (ayniIcerikMi(hedef, icerik)) continue;
    const gecici = `${hedef}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    fs.writeFileSync(gecici, icerik, { flag: 'wx' });
    try {
      fs.renameSync(gecici, hedef);
    } catch (hata) {
      fs.rmSync(gecici, { force: true });
      if (!ayniIcerikMi(hedef, icerik)) throw hata;
    }
  }
}

// G7: işaret yarım yazılmış hâlde kalmasın diye geçici adla yazılıp yerine taşınır. Sır içermez. `kimlik` her kurulumda
// yeni rastgele numaradır (Y8-2 kartı G7): yedek başlığı onu taşır, geri yüklenen kopya yenisini alır.
function isaretYaz(yollar: Yollar, migration: number): void {
  const gecici = `${yollar.kurulumIsareti}.tmp`;
  const icerik = { kuruldu: new Date().toISOString(), migration, kimlik: crypto.randomUUID() };
  fs.writeFileSync(gecici, `${JSON.stringify(icerik, null, 2)}\n`, { encoding: 'utf8', flush: true });
  fs.renameSync(gecici, yollar.kurulumIsareti);
}

const KIMLIK = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

// Y8-2 kartı A1: kurulum işaretindeki `kimlik`; işaret yoksa, okunamıyorsa ya da kimlik taşımıyorsa null.
export function kurulumKimligi(yollar: Yollar): string | null {
  try {
    const isaret: unknown = JSON.parse(fs.readFileSync(yollar.kurulumIsareti, 'utf8'));
    const kimlik = (isaret as { kimlik?: unknown } | null)?.kimlik;
    return typeof kimlik === 'string' && KIMLIK.test(kimlik) ? kimlik : null;
  } catch {
    return null;
  }
}

// Y8-2 kartı A1: programın taşıdığı en yeni migration damgası.
export function sonGocSurumu(yollar: Yollar): string {
  const son = gocDosyalari(yollar.gocDizini).at(-1);
  if (son === undefined) throw new GocHatasi('migration klasöründe dosya yok', '');
  return son.surum;
}

function psqlCiktisi(sonuc: { stdout: string; stderr: string }): string {
  return sonuc.stderr.trim() !== '' ? sonuc.stderr : sonuc.stdout;
}

async function kayitliSurumler(postgres: PostgresDenetcisi): Promise<string[]> {
  const sonuc = await postgres.psql('select version from supabase_migrations.schema_migrations order by version');
  if (sonuc.cikisKodu !== 0) {
    throw new GocHatasi('kayıtlı migration sürümleri okunamadı', 'supabase_migrations.schema_migrations', psqlCiktisi(sonuc));
  }
  return sonuc.stdout.split('\n').map((s) => s.trim()).filter((s) => s !== '');
}

export async function veritabaniniHazirla(girdi: {
  yollar: Yollar;
  sirlar: VeritabaniSirlari;
  ilerleme?: (olay: GocOlayi) => void;
  tohumDosyasi?: string; // yalnız geliştirme ve test; ürün vermez
  // Y8-3 kartı A2, G9: kurulu kümede bekleyen migration varsa, ilki uygulanmadan önce çağrılır; `surum` veritabanının
  // son kayıtlı migration'ıdır. Hata fırlatırsa hiçbir migration uygulanmaz ve hata yayılır.
  gocOncesi?: (b: { postgres: PostgresDenetcisi; surum: string }) => Promise<void>;
}): Promise<{ sonuc: GocSonucu; postgres: PostgresDenetcisi }> {
  const { yollar, sirlar, ilerleme, tohumDosyasi, gocOncesi } = girdi;
  const baslangic = performance.now();
  sirlariDogrula(sirlar);
  // Dosya listesi diske ve sunucuya dokunmadan önce okunur: kalıba uymayan dosya hiçbir şey başlatmaz.
  const dosyalar = gocDosyalari(yollar.gocDizini);
  const postgres = postgresDenetcisi({ yollar, sirlar });
  const bildir = (olay: GocOlayi): void => ilerleme?.(olay);

  async function psqlBasarili(sql: string, dosya: string, mesaj: string): Promise<void> {
    const sonuc = await postgres.psql(sql, { tekIslem: true });
    if (sonuc.cikisKodu !== 0) throw new GocHatasi(`${mesaj}: ${dosya}`, dosya, psqlCiktisi(sonuc));
  }

  async function taklitUygula(): Promise<void> {
    bildir({ adim: 'taklit', tamamlanan: 0, toplam: TAKLIT_DOSYALARI.length });
    uzantiDosyalariniKopyala(yollar);
    const degerler = { AUTHENTICATOR_PAROLA: sirlar.authenticatorParolasi };
    for (const [sira, ad] of TAKLIT_DOSYALARI.entries()) {
      const metin = metniHazirla(fs.readFileSync(path.join(yollar.taklitDizini, ad), 'utf8'));
      await psqlBasarili(`${yerTutuculariDoldur(metin, degerler)}\n`, ad, 'taklit dosyası uygulanamadı');
      bildir({ adim: 'taklit', tamamlanan: sira + 1, toplam: TAKLIT_DOSYALARI.length, ad });
    }
  }

  // G8: gövdenin son ifadesi noktalı virgülsüz ya da yorumla bitebilir; araya konan ';' onu sonlandırır.
  async function migrationlariUygula(bekleyen: readonly GocDosyasi[]): Promise<number> {
    bildir({ adim: 'goc', tamamlanan: 0, toplam: bekleyen.length });
    for (const [sira, dosya] of bekleyen.entries()) {
      const govde = metniHazirla(fs.readFileSync(path.join(yollar.gocDizini, dosya.ad), 'utf8'));
      const kayit =
        'insert into supabase_migrations.schema_migrations (version, name) ' +
        `values ('${dosya.surum}', '${dosya.isim.replaceAll("'", "''")}');`;
      await psqlBasarili(`${govde}\n;\n${kayit}\n`, dosya.ad, 'migration uygulanamadı');
      bildir({ adim: 'goc', tamamlanan: sira + 1, toplam: bekleyen.length, ad: dosya.ad });
    }
    return bekleyen.length;
  }

  try {
    const kurulum = kurulumDurumu(yollar);
    let port: number;
    let uygulanan: number;
    let atlanan = 0;
    if (kurulum === 'mevcut') {
      bildir({ adim: 'sunucu', tamamlanan: 0, toplam: 1 });
      port = await postgres.baslat();
      const kayitli = await kayitliSurumler(postgres);
      const hesap = bekleyenleriHesapla(dosyalar, kayitli);
      atlanan = hesap.atlanan;
      if (hesap.bekleyen.length > 0 && gocOncesi !== undefined) await gocOncesi({ postgres, surum: kayitli.at(-1) ?? '' });
      uygulanan = await migrationlariUygula(hesap.bekleyen);
    } else {
      if (kurulum === 'yarimdan') await postgres.kumeyiSil();
      bildir({ adim: 'kume', tamamlanan: 0, toplam: 1 });
      await postgres.kumeKur();
      bildir({ adim: 'sunucu', tamamlanan: 0, toplam: 1 });
      port = await postgres.baslat();
      await taklitUygula();
      uygulanan = await migrationlariUygula(dosyalar);
      if (tohumDosyasi !== undefined) {
        bildir({ adim: 'tohum', tamamlanan: 0, toplam: 1 });
        const ad = path.basename(tohumDosyasi);
        await psqlBasarili(`${metniHazirla(fs.readFileSync(tohumDosyasi, 'utf8'))}\n`, ad, 'tohum uygulanamadı');
      }
      isaretYaz(yollar, dosyalar.length);
    }
    bildir({ adim: 'bitti', tamamlanan: 1, toplam: 1 });
    const sonuc: GocSonucu = {
      kurulum,
      uygulanan,
      atlanan,
      toplam: dosyalar.length,
      port,
      sureMs: Math.round(performance.now() - baslangic),
    };
    return { sonuc, postgres };
  } catch (hata) {
    // Sunucu durur ve kilit bırakılır; durdurma da düşerse özgün hata yayılır.
    try {
      await postgres.durdur();
    } catch {
      // özgün hata aşağıda yeniden fırlatılır
    }
    throw hata;
  }
}

// Y8-2 kartı A1: boş köke pg_dump dökümünden küme kurar. Sıra: kumeKur → baslat → uzantı dosyaları → 00-roller.sql →
// dokumYukle → kurulum işareti → durdur. Roller dökümde yoktur; 00-roller.sql bu kökün sırlarıyla koşar. Hata yolunda
// sunucu durur ve işaret YAZILMAZ: işaretsiz küme sonraki olağan açılışta yarım kurulum sayılır.
export async function dokumdenKur(girdi: {
  yollar: Yollar;
  sirlar: VeritabaniSirlari;
  dokum: AsyncIterable<Uint8Array>;
}): Promise<void> {
  const { yollar, sirlar, dokum } = girdi;
  sirlariDogrula(sirlar);
  if (kurulumDurumu(yollar) !== 'yeni') throw new GocHatasi('dökümden kurulum yalnız boş köke yapılır', 'pg');
  const postgres = postgresDenetcisi({ yollar, sirlar });
  try {
    await postgres.kumeKur();
    await postgres.baslat();
    uzantiDosyalariniKopyala(yollar);
    const ad = '00-roller.sql';
    const roller = metniHazirla(fs.readFileSync(path.join(yollar.taklitDizini, ad), 'utf8'));
    const sonuc = await postgres.psql(
      `${yerTutuculariDoldur(roller, { AUTHENTICATOR_PAROLA: sirlar.authenticatorParolasi })}\n`,
      { tekIslem: true },
    );
    if (sonuc.cikisKodu !== 0) throw new GocHatasi(`taklit dosyası uygulanamadı: ${ad}`, ad, psqlCiktisi(sonuc));
    await postgres.dokumYukle(dokum);
    isaretYaz(yollar, (await kayitliSurumler(postgres)).length);
  } catch (hata) {
    try {
      await postgres.durdur();
    } catch {
      // özgün hata aşağıda yeniden fırlatılır
    }
    throw hata;
  }
  await postgres.durdur();
}
