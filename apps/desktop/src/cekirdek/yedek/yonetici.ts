// Yedek yöneticisi (Y8-3 kartı A2; G1 – G4, G7, G8, G10 – G14, G18). Electron ithal ETMEZ.
//
// Ne zaman (G1 – G3): günlük havuzun son yedeği bir değişiklik izi taşır — yedekten hemen önceki işlem numarası
// (`pg_snapshot_xmax`; o anda bitmemiş işlem varsa boş) ve yedek anahtarının iki sarımının SHA-256 özeti. Bugünkü
// değerlerden biri farklıysa ya da iz boşsa veri "değişti" sayılır. Yedeğin kendi işlem kaydı izi bozmaz: kaydın işlem
// numarası yedek öncesi numarayla aynıysa iz bir artırılır (G2). Denetim turu: ilk tur (`baslat`) değişiklik varsa
// yedek alır; sonraki turlar (15 dakikada bir) değişiklik varsa ve o İstanbul gününde günlük havuz yedeği yoksa alır.
// Yedek alınmayan turda klasör kopyası eksikse yalnız kopyalanır (G13). Kilitliyken de çalışır; parola belirlenmemişse
// ya da kilit bozuksa tur, yedek ve kapanış hiçbir şey yazmaz.
//
// Ne saklanır (G7, G8): günlük havuz yedeği klasöre kopyalanır ve izi günceller; işlem öncesi yedek (`goc`, `imha` …)
// yalnız bilgisayarda durur, izi ve "bugün yedek var" bilgisini değiştirmez. Saklama yalnız yeni yedek doğrulandıktan
// sonra ve yalnız adlandırma kalıbına uyan, başlığındaki kurulum kimliği bu kopyaya ait (`yedek.json` `kurulumlar`)
// dosyada yapılır; açılışı bekleyen göç yedeği silinmez.
//
// Klasör (G12 – G14): seçilen klasör var olmalı, veri kökünün içinde ya da üstünde olmamalı ve deneme dosyası
// yazılıp silinebilmelidir; seçilince son yerel yedek kopyalanır. Uyarı önceliği: `yedek-alinamadi` (son deneme
// başarısız) · `klasore-yazilamiyor` (son kopya başarısız ve son başarılı kopya, yoksa seçim, 3 günden eski) ·
// `klasor-yok` (klasör yok ve son ertelemeden 30 gün geçmiş).
//
// İşlem kaydı (G18): `backup.created` (fark: neden, bayt, kopya), `backup.folder_changed` (yol yazılmaz),
// `backup.recovery_key_renewed`. Elle ve imha yedeğinde aktör sahiptir, kendiliğinden alınanda boştur. Kayıt
// yazılamazsa yedek yine başarılıdır. Göç yedeğinin kaydı program açıldıktan sonra (`baslat`) yazılır ve yedek
// `yedek.json`dan düşer. `backup.restored` (Y8-4 G12; fark: yedeğin tarihi) geri yüklemeden sonraki ilk açılışta arka
// uçtan yazılır (`geriYuklemeKaydi`).
//
// İşler (tur, yedek, kopya, kapanış) sırayla, teker teker koşar. `iptalEt` süreni bırakır (G6); `durdur` zamanlayıcıyı
// kaldırır, süreni bırakır ve bitmesini bekler; sonra gelen çağrı kapalı devre yanıt alır. Veritabanına `psql` ile
// gidilir; SQL'e yalnız sabitler, doğrulanmış sayı, tarih ve uuid, katalogdan tırnaklı okunan tablo adları girer. Günlüğe yol yazılmaz.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  YedekAdimi,
  YedekAlmaHatasi,
  YedekAlmaSonucu,
  YedekDurumu,
  YedekKlasoruSonucu,
  YedekUyarisi,
} from '../../../../../packages/shared/src/masaustu-kopru.js';
import type { DosyaDeposu } from '../dosyalar/depo.ts';
import { kurulumKimligi } from '../goc.ts';
import type { Gunluk } from '../gunluk.ts';
import type { KilitYoneticisi } from '../kilit/yonetici.ts';
import type { PostgresDenetcisi } from '../surec/postgres.ts';
import type { VeritabaniSirlari } from '../vt-sirlari.ts';
import type { Yollar } from '../yollar.ts';
import { yedegiKopyala, yedekAl, yedekDosyaAdi, type YedekHatasi } from './al.ts';
import { ayarOku, ayarYaz, kurulumuEkle, type YedekAyari, type YedekIzi } from './ayar.ts';
import { yedekBasligiOku, type YedekNedeni } from './kapsayici.ts';
import { GUNLUK_HAVUZ, gunlukHavuzMu, ISLEM_ONCESI_HAVUZ, silinecekler, yedekAdiniCoz } from './saklama.ts';

// Hiçbir işlevi hata fırlatmaz.
export interface YedekYoneticisi {
  durum(): YedekDurumu;
  klasorSorulacakMi(): boolean; // klasör de erteleme de yok
  // Sürenin bitmesini bekler, sonra alır. `koru`: bu yedekten sonraki saklamanın dokunmayacağı dosyanın ADI (Y8-4 G5).
  al(neden: YedekNedeni, secenek?: { koru?: string }): Promise<YedekAlmaSonucu>;
  sonDegisiklik(): Promise<string | null>; // verideki son değişikliğin anı (ISO); okunamazsa null (Y8-4 G15)
  kapanistaGerekliMi(): Promise<boolean>;
  kapanis(): Promise<YedekAlmaSonucu>; // yedek ya da yalnız eksik kopya
  iptalEt(): void;
  klasorSec(yol: string): Promise<YedekKlasoruSonucu>;
  ertele(): boolean;
  kurtarmaYenilendi(): Promise<void>; // işlem kaydı + beklenmeden yeni yedek
  durdur(): Promise<void>;
}

// Arka ucun kullandığı iki ek: ilk tur (G3; `once` sonuçlanınca, döndürdüğü söz ilk tur bitince çözülür) ve sonraki
// tur. İkisi de hata fırlatmaz.
export interface YedekYoneticisiIc extends YedekYoneticisi {
  baslat(once?: Promise<unknown>): Promise<void>;
  tur(): Promise<void>;
}

// G9: bekleyen migration'dan önce alınması gereken yedek alınamadı; arka uç bu hatayla düşer (açılış nedeni `yedek`).
export class GocYedegiHatasi extends Error {
  readonly tur: YedekHatasi;
  constructor(tur: YedekHatasi) {
    super('Göç öncesi yedek alınamadı');
    this.name = 'GocYedegiHatasi';
    this.tur = tur;
  }
}

interface CekirdekGirdisi {
  yollar: Yollar;
  program: string;
  postgres: Pick<PostgresDenetcisi, 'dokumAl' | 'psql'>;
  dosyalar: Pick<DosyaDeposu, 'silmeyiBeklet' | 'kimlikler' | 'oku'>;
  kilit: Pick<KilitYoneticisi, 'durum' | 'yedekVerisi'>;
  sirlar: VeritabaniSirlari;
  gunluk: Gunluk;
  simdi?: () => Date;
}

type KayitEylemi = 'backup.created' | 'backup.folder_changed' | 'backup.recovery_key_renewed' | 'backup.restored';
type KopyaDurumu = 'tamam' | 'olmadi' | 'klasor-secilmedi';
type KayitFarki = { neden: YedekNedeni; bayt: number; kopya: KopyaDurumu } | { tarih: string } | null;

const GUN_MS = 86_400_000;
const VARSAYILAN_ARALIK_MS = 900_000;
const UYARI_KOPYA_GUN = 3;
const UYARI_KLASOR_GUN = 30; // K-Y8-20 (b)
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const ISO_TARIH = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const NEDENLER: ReadonlySet<string> = new Set([...GUNLUK_HAVUZ, ...ISLEM_ONCESI_HAVUZ]);
const ADIMLAR: ReadonlySet<string> = new Set<YedekAdimi>(['dokum', 'dosyalar', 'dogrulama', 'kopya']);
const BOS_OZET = '0'.repeat(64); // özet okunamadı: hiçbir gerçek özete eşit değildir, "değişti" sayılır
const BILINMEYEN: YedekAlmaSonucu = { tamam: false, hata: 'bilinmeyen' };
const KLASOR_BILINMEYEN: YedekKlasoruSonucu = { durum: 'hata', neden: 'bilinmeyen' };

// Çekirdeğin hatası → köprünün hatası (kartın eşlemesi).
function almaHatasi(hata: YedekHatasi): YedekAlmaHatasi {
  if (hata === 'hedef-yok') return 'klasor-yok';
  if (hata === 'yer-yok' || hata === 'dogrulama' || hata === 'iptal') return hata;
  return 'bilinmeyen';
}

function kullanilabilirMi(kilit: Pick<KilitYoneticisi, 'durum'>): boolean {
  const durum = kilit.durum();
  return durum !== 'parola-yok' && durum !== 'bozuk';
}

// Yedeğin adı için boş an: aynı saniyede aynı nedenle alınmış yedek varsa bir saniye ileri alınır.
function bosAn(dizin: string, an: Date, neden: YedekNedeni): Date {
  let sonuc = an;
  for (let i = 0; i < 60 && fs.existsSync(path.join(dizin, yedekDosyaAdi(sonuc, neden))); i += 1) {
    sonuc = new Date(sonuc.getTime() + 1000);
  }
  return sonuc;
}

// G8: yalnız adlandırma kalıbına uyan, dosya olan, başlığı okunan ve kurulum kimliği bu kopyaya ait yedekler aday olur.
async function sakla(g: {
  dizin: string;
  yer: 'bilgisayar' | 'klasor';
  kurulumlar: readonly string[];
  simdi: Date;
  korunan: ReadonlySet<string>;
  gunluk: Gunluk;
}): Promise<void> {
  let silinen = 0;
  let hata = 0;
  try {
    const adaylar: Array<{ ad: string; neden: YedekNedeni; an: Date }> = [];
    for (const ad of await fs.promises.readdir(g.dizin)) {
      const cozum = yedekAdiniCoz(ad);
      if (cozum === null) continue;
      const yol = path.join(g.dizin, ad);
      const bilgi = await fs.promises.lstat(yol).catch(() => null);
      if (bilgi === null || !bilgi.isFile()) continue;
      const baslik = await yedekBasligiOku(yol).catch(() => null);
      if (baslik === null || !g.kurulumlar.includes(baslik.kurulum)) continue;
      adaylar.push({ ad, ...cozum });
    }
    for (const ad of silinecekler({ dosyalar: adaylar, yer: g.yer, simdi: g.simdi })) {
      if (g.korunan.has(ad)) continue;
      try {
        await fs.promises.rm(path.join(g.dizin, ad));
        silinen += 1;
      } catch {
        hata += 1;
      }
    }
  } catch {
    hata += 1;
  }
  if (silinen > 0 || hata > 0) g.gunluk.bilgi('yedek-saklama', { tur: g.yer, silinen, hata });
}

const gercekYol = (yol: string): Promise<string> =>
  new Promise((coz, reddet) => fs.realpath(yol, (hata, sonuc) => (hata === null ? coz(sonuc) : reddet(hata))));

function icindeMi(yol: string, kok: string): boolean {
  const a = path.resolve(yol).toLowerCase();
  const b = path.resolve(kok).toLowerCase();
  return a === b || a.startsWith(b.endsWith(path.sep) ? b : `${b}${path.sep}`);
}

// Deneme dosyası yazılıp silinebiliyorsa true; yazılan dosya her durumda silinmeye çalışılır.
async function denemeYaz(dizin: string): Promise<boolean> {
  const yol = path.join(dizin, `.ilkadim-deneme-${crypto.randomUUID()}.tmp`);
  try {
    await fs.promises.writeFile(yol, 'ilkadim', { flag: 'wx' });
    await fs.promises.rm(yol);
    return true;
  } catch {
    await fs.promises.rm(yol, { force: true }).catch(() => undefined);
    return false;
  }
}

// Bir `audit_log` satırı; satırı yazan işlemin numarasını döndürür (satır yazılmadıysa null). Hata fırlatabilir.
async function kayitYaz(
  psql: PostgresDenetcisi['psql'],
  eylem: KayitEylemi,
  aktor: string | null,
  fark: KayitFarki,
): Promise<bigint | null> {
  const aktorSql = aktor !== null && UUID.test(aktor) ? `'${aktor}'::uuid` : 'null';
  let farkSql = 'null';
  let kosul = '';
  if (fark !== null && 'tarih' in fark) {
    if (!ISO_TARIH.test(fark.tarih)) throw new Error('fark');
    farkSql = `jsonb_build_object('tarih', '${fark.tarih}')`;
    // Aynı geri yüklemenin kaydı ikinci kez yazılmaz (işaret silinemeden kapanan açılış).
    kosul = ` where not exists (select 1 from public.audit_log where action = '${eylem}' and diff = ${farkSql})`;
  } else if (fark !== null) {
    if (!NEDENLER.has(fark.neden) || !Number.isSafeInteger(fark.bayt) || fark.bayt < 0) throw new Error('fark');
    farkSql = `jsonb_build_object('neden', '${fark.neden}', 'bayt', ${fark.bayt}, 'kopya', '${fark.kopya}')`;
  }
  const { cikisKodu, stdout } = await psql(
    `insert into public.audit_log (organization_id, actor_id, action, entity_type, diff)
select id, ${aktorSql}, '${eylem}', 'backup', ${farkSql} from public.organizations${kosul};
select 'xid=' || coalesce(pg_current_xact_id_if_assigned()::text, '');`,
    { tekIslem: true },
  );
  const es = /^xid=(\d{0,20})$/m.exec(stdout);
  if (cikisKodu !== 0 || es === null) throw new Error('kayıt yazılamadı');
  return es[1] === '' ? null : BigInt(es[1]);
}

// Hata fırlatmaz: kayıt yazılamazsa yalnız günlüğe düşer.
async function kayitGuvenli(
  g: { psql: PostgresDenetcisi['psql']; gunluk: Gunluk },
  eylem: KayitEylemi,
  aktor: string | null,
  fark: KayitFarki,
): Promise<bigint | null> {
  try {
    return await kayitYaz(g.psql, eylem, aktor, fark);
  } catch {
    g.gunluk.uyari('yedek-kaydi-yazilamadi', { olay: eylem });
    return null;
  }
}

// Y8-4 G12: geri yüklemeden sonraki ilk başarılı açılışın kaydı; fark yalnız yedeğin tarihidir.
export async function geriYuklemeKaydi(g: {
  psql: PostgresDenetcisi['psql'];
  gunluk: Gunluk;
  tarih: string;
}): Promise<void> {
  await kayitGuvenli(g, 'backup.restored', null, { tarih: g.tarih });
}

// Y8-4 G15: verideki son değişikliğin anı. `public` tablolarının `created_at` / `updated_at` sütunları katalogdan okunur
// (adlar veritabanında `%I` ile tırnaklanır); satır silen işlevler işlem kaydı yazar. Yedeğin kendi kayıtları sayılmaz.
const DEGISIKLIK_SUTUNLARI = `select format('select max(%I) as an from public.%I', a.attname, c.relname)
from pg_catalog.pg_attribute a join pg_catalog.pg_class c on c.oid = a.attrelid
where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname <> 'audit_log'
  and a.attname in ('created_at', 'updated_at') and a.atttypid = 'timestamptz'::regtype and not a.attisdropped;`;

async function sonDegisiklikOku(psql: PostgresDenetcisi['psql']): Promise<string | null> {
  const sutunlar = await psql(DEGISIKLIK_SUTUNLARI);
  if (sutunlar.cikisKodu !== 0) return null;
  const parcalar = sutunlar.stdout.split(/\r?\n/).filter((s) => s !== '');
  parcalar.push("select max(created_at) as an from public.audit_log where action not like 'backup.%'");
  const { cikisKodu, stdout } = await psql(
    `select 'an=' || to_char(max(an) at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') from (\n${parcalar.join('\nunion all\n')}\n) as t;`,
  );
  const es = /^an=(\S+)$/m.exec(stdout);
  return cikisKodu === 0 && es !== null && ISO_TARIH.test(es[1]) ? es[1] : null;
}

const ISTANBUL_GUNU = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Istanbul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function yedekYoneticisi(
  girdi: CekirdekGirdisi & {
    aktor: () => string | null; // sahibin kimliği (elle ve imha yedeğinin kaydı)
    aralikMs?: number;
  },
): YedekYoneticisiIc {
  const { yollar, postgres, kilit, gunluk } = girdi;
  const simdi = girdi.simdi ?? (() => new Date());
  const aralik = girdi.aralikMs ?? VARSAYILAN_ARALIK_MS;
  const cekirdek = {
    yollar,
    program: girdi.program,
    postgres,
    dosyalar: girdi.dosyalar,
    kilit,
    sirlar: girdi.sirlar,
    gunluk,
  };

  // Güncel kurulum kimliği listeye bellekte eklenir; ayar bir sonraki yazımda diske gider.
  let ayar: YedekAyari = kurulumuEkle(ayarOku(yollar.yedekAyari, gunluk), kurulumKimligi(yollar));
  let suren: YedekAdimi | null = null;
  let surdurucu: AbortController | null = null;
  let kuyruk: Promise<unknown> = Promise.resolve();
  let durduruldu = false;
  let sayac: NodeJS.Timeout | null = null;

  function kaydet(): void {
    if (!ayarYaz(yollar.yedekAyari, ayar)) gunluk.uyari('yedek-ayari-yazilamadi');
  }

  // İşler geliş sırasıyla, teker teker koşar; durdurulduktan sonra koşmaz. `is` hata fırlatırsa `yedek` döner.
  function sirayla<T>(is: () => Promise<T>, yedek: T): Promise<T> {
    const sonuc = kuyruk
      .then(() => (durduruldu ? yedek : is()))
      .catch(() => {
        gunluk.uyari('yedek-yonetici-hatasi');
        return yedek;
      });
    kuyruk = sonuc;
    return sonuc;
  }

  const kayitDuser = (eylem: KayitEylemi, aktor: string | null, fark: KayitFarki): Promise<bigint | null> =>
    kayitGuvenli({ psql: postgres.psql, gunluk }, eylem, aktor, fark);

  async function anahtarOzeti(): Promise<string> {
    const veri = await kilit.yedekVerisi().catch(() => null);
    if (veri === null) return BOS_OZET;
    try {
      return crypto.createHash('sha256').update(JSON.stringify(veri.sarimlar)).digest('hex');
    } finally {
      veri.anahtar.fill(0);
    }
  }

  async function izOku(): Promise<YedekIzi> {
    let islem: string | null = null;
    try {
      const { cikisKodu, stdout } = await postgres.psql(
        "select 'iz=' || pg_snapshot_xmin(s)::text || ' ' || pg_snapshot_xmax(s)::text from pg_current_snapshot() as s;",
      );
      const es = /^iz=(\d{1,20}) (\d{1,20})$/m.exec(stdout);
      if (cikisKodu === 0 && es !== null && es[1] === es[2]) islem = es[2];
    } catch {
      islem = null;
    }
    return { islem, anahtar: await anahtarOzeti() };
  }

  async function degistiMi(): Promise<boolean> {
    const son = ayar.sonYedek;
    if (son === null || son.iz.islem === null) return true;
    // Son yerel yedek diskte yoksa (elle silinmiş) yedek yok sayılır.
    const dosya = await fs.promises.stat(path.join(yollar.yedeklerDizini, son.ad)).catch(() => null);
    if (dosya === null || !dosya.isFile()) return true;
    const iz = await izOku();
    return iz.islem === null || iz.islem !== son.iz.islem || iz.anahtar !== son.iz.anahtar;
  }

  const bugunYedekVarMi = (): boolean =>
    ayar.sonYedek !== null &&
    ISTANBUL_GUNU.format(new Date(ayar.sonYedek.tarih)) === ISTANBUL_GUNU.format(simdi());

  const kopyaBekliyorMu = (): boolean =>
    ayar.hedef !== null && ayar.sonYedek !== null && ayar.sonKopya?.ad !== ayar.sonYedek.ad;

  function uyari(an: number): YedekUyarisi | null {
    if (ayar.sonHata !== null) return 'yedek-alinamadi';
    const deneme = ayar.kopyaDenemesi;
    if (ayar.hedef !== null && deneme !== null && !deneme.tamam) {
      const taban = Date.parse(ayar.sonKopya?.tarih ?? ayar.secim ?? deneme.tarih);
      if (an - taban > UYARI_KOPYA_GUN * GUN_MS) return 'klasore-yazilamiyor';
    }
    if (ayar.hedef === null && ayar.erteleme !== null && an - Date.parse(ayar.erteleme) >= UYARI_KLASOR_GUN * GUN_MS) {
      return 'klasor-yok';
    }
    return null;
  }

  function korunanlar(): ReadonlySet<string> {
    return new Set(ayar.goc === null ? [] : [ayar.goc.ad]);
  }

  // Son yerel günlük yedeği klasöre kopyalar (G13); klasörde aynı adda, aynı boyda dosya varsa kopya tamamdır.
  async function kopyaYap(iptal: AbortSignal): Promise<YedekHatasi | null> {
    const hedef = ayar.hedef;
    const son = ayar.sonYedek;
    if (hedef === null || son === null) return null;
    const kaynak = path.join(yollar.yedeklerDizini, son.ad);
    const kaynakBilgi = await fs.promises.stat(kaynak).catch(() => null);
    const varolan = await fs.promises.stat(path.join(hedef, son.ad)).catch(() => null);
    let hata: YedekHatasi | null;
    if (kaynakBilgi === null) {
      hata = 'bilinmeyen';
    } else if (varolan !== null && varolan.isFile() && varolan.size === kaynakBilgi.size) {
      hata = null;
    } else {
      const veri = await kilit.yedekVerisi().catch(() => null);
      if (veri === null) {
        hata = 'bilinmeyen';
      } else {
        try {
          hata = await yedegiKopyala({ kaynak, hedef, anahtar: veri.anahtar, iptal });
        } finally {
          veri.anahtar.fill(0);
        }
      }
    }
    if (hata === 'iptal') return hata;
    // Kopya sürerken klasör değiştiyse sonuç eski klasöre aittir: yeni klasörün kaydına yazılmaz, eski klasörde saklama
    // koşmaz. Yeni klasörün kopyası klasör seçilirken sıraya girmiştir.
    if (ayar.hedef !== hedef) {
      gunluk.bilgi('yedek-kopyasi', { durum: 'klasor-degisti' });
      return 'bilinmeyen';
    }
    const tarih = simdi().toISOString();
    ayar = {
      ...ayar,
      kopyaDenemesi: { tarih, tamam: hata === null },
      sonKopya: hata === null ? { ad: son.ad, tarih } : ayar.sonKopya,
    };
    if (hata === null) gunluk.bilgi('yedek-kopyasi', { durum: 'tamam' });
    else gunluk.uyari('yedek-kopyasi', { durum: 'olmadi', hata: almaHatasi(hata) });
    if (hata === null) {
      await sakla({ dizin: hedef, yer: 'klasor', kurulumlar: ayar.kurulumlar, simdi: simdi(), korunan: korunanlar(), gunluk });
    }
    return hata;
  }

  // Süren işin iptal düğmesi ve adımı; iş bitince temizlenir.
  async function surerken<T>(ilkAdim: YedekAdimi, is: (iptal: AbortSignal) => Promise<T>): Promise<T> {
    const denetleyici = new AbortController();
    surdurucu = denetleyici;
    suren = ilkAdim;
    try {
      return await is(denetleyici.signal);
    } finally {
      suren = null;
      surdurucu = null;
    }
  }

  const kopyaIs = (): Promise<YedekHatasi | null> =>
    surerken('kopya', async (iptal) => {
      const hata = await kopyaYap(iptal);
      kaydet();
      return hata;
    });

  const yedekIs = (neden: YedekNedeni, koru?: string): Promise<YedekAlmaSonucu> =>
    surerken('dokum', async (iptal) => {
      if (!kullanilabilirMi(kilit) || !NEDENLER.has(neden)) return BILINMEYEN;
      const gunlukMu = gunlukHavuzMu(neden);
      const oncekiIz = gunlukMu ? await izOku() : null;
      await fs.promises.mkdir(yollar.yedeklerDizini, { recursive: true }).catch(() => undefined);
      const tarih = bosAn(yollar.yedeklerDizini, simdi(), neden);
      const sonuc = await yedekAl({
        ...cekirdek,
        neden,
        hedefler: [yollar.yedeklerDizini],
        ilerleme: (o) => {
          if (ADIMLAR.has(o.asama)) suren = o.asama as YedekAdimi;
        },
        simdi: () => tarih,
        iptal,
      });
      if (!sonuc.tamam) {
        // Yedek yalnız yerel `yedekler` klasörüne yazılır: oraya ulaşılamaması seçilen klasörün (`klasor-yok`) hatası değildir.
        const hata = sonuc.hata === 'hedef-yok' ? 'bilinmeyen' : almaHatasi(sonuc.hata);
        if (hata !== 'iptal') {
          ayar = { ...ayar, sonHata: hata };
          kaydet();
        }
        return { tamam: false, hata };
      }

      const ad = path.basename(sonuc.dosya);
      let kopya: KopyaDurumu = 'klasor-secilmedi';
      let iptalEdildi = false;
      ayar = { ...ayar, sonHata: null };
      if (oncekiIz !== null) {
        ayar = { ...ayar, sonYedek: { ad, tarih: tarih.toISOString(), bayt: sonuc.bayt, iz: oncekiIz } };
        if (ayar.hedef !== null) {
          suren = 'kopya';
          const hata = await kopyaYap(iptal);
          kopya = hata === null ? 'tamam' : 'olmadi';
          iptalEdildi = hata === 'iptal';
        }
      }
      const aktor = neden === 'elle' || neden === 'imha' ? girdi.aktor() : null;
      const xid = await kayitDuser('backup.created', aktor, { neden, bayt: sonuc.bayt, kopya });
      // G2: kayıt, yedek öncesi numarayı kullandıysa (arada kimse yazmadı) iz bir artar.
      const son = ayar.sonYedek;
      if (oncekiIz !== null && son !== null && son.ad === ad && oncekiIz.islem !== null && xid === BigInt(oncekiIz.islem)) {
        ayar = { ...ayar, sonYedek: { ...son, iz: { ...son.iz, islem: (xid + 1n).toString() } } };
      }
      kaydet();
      await sakla({
        dizin: yollar.yedeklerDizini,
        yer: 'bilgisayar',
        kurulumlar: ayar.kurulumlar,
        simdi: simdi(),
        korunan: new Set([...korunanlar(), ...(koru === undefined ? [] : [koru])]),
        gunluk,
      });
      return iptalEdildi ? { tamam: false, hata: 'iptal' } : { tamam: true, kopya };
    });

  async function turIs(ilk: boolean): Promise<string> {
    if (!kullanilabilirMi(kilit)) return 'atlandi';
    if ((await degistiMi()) && (ilk || !bugunYedekVarMi())) return (await yedekIs('gunluk')).tamam ? 'yedek' : 'hata';
    if (kopyaBekliyorMu()) return (await kopyaIs()) === null ? 'kopya' : 'kopya-hatasi';
    return 'yok';
  }

  function tur(ilk: boolean): Promise<void> {
    return sirayla(async () => {
      const durum = await turIs(ilk);
      if (ilk || durum !== 'yok') gunluk.bilgi('yedek-turu', { ilk, durum });
    }, undefined);
  }

  // G9, G18: açılış başarılı; göç yedeğinin kaydı yazılır ve yedek `yedek.json`dan düşer.
  async function gocKaydi(): Promise<void> {
    const goc = ayar.goc;
    if (goc === null) return;
    await kayitDuser('backup.created', null, { neden: 'goc', bayt: goc.bayt, kopya: 'klasor-secilmedi' });
    ayar = { ...ayar, goc: null };
    kaydet();
  }

  function zamanla(): void {
    if (durduruldu) return;
    sayac = setTimeout(() => {
      sayac = null;
      void tur(false).then(zamanla);
    }, aralik);
    sayac.unref();
  }

  return {
    durum() {
      const son = ayar.sonYedek;
      return {
        hedef: ayar.hedef,
        sonYedek: son === null ? null : { tarih: son.tarih, bayt: son.bayt },
        sonKopya: ayar.sonKopya?.tarih ?? null,
        kopyaBekliyor: kopyaBekliyorMu(),
        suren,
        uyari: uyari(simdi().getTime()),
        sonHata: ayar.sonHata,
      };
    },

    klasorSorulacakMi: () => ayar.hedef === null && ayar.erteleme === null,

    al: (neden, secenek) => sirayla(() => yedekIs(neden, secenek?.koru), BILINMEYEN),

    sonDegisiklik: () => sonDegisiklikOku(postgres.psql).catch(() => null),

    async kapanistaGerekliMi() {
      try {
        if (!kullanilabilirMi(kilit)) return false;
        if (surdurucu !== null) return true;
        return (await degistiMi()) || kopyaBekliyorMu();
      } catch {
        return true;
      }
    },

    kapanis: () =>
      sirayla<YedekAlmaSonucu>(async () => {
        if (!kullanilabilirMi(kilit)) return BILINMEYEN;
        if (await degistiMi()) return yedekIs('kapanis');
        if (kopyaBekliyorMu()) {
          const hata = await kopyaIs();
          return hata === 'iptal' ? { tamam: false, hata } : { tamam: true, kopya: hata === null ? 'tamam' : 'olmadi' };
        }
        return { tamam: true, kopya: ayar.hedef === null ? 'klasor-secilmedi' : 'tamam' };
      }, BILINMEYEN),

    iptalEt() {
      surdurucu?.abort();
    },

    async klasorSec(yol) {
      try {
        if (typeof yol !== 'string' || yol.length > 4096 || !path.isAbsolute(yol)) return KLASOR_BILINMEYEN;
        const bilgi = await fs.promises.stat(yol).catch(() => null);
        if (bilgi === null || !bilgi.isDirectory()) return KLASOR_BILINMEYEN;
        // Windows'ta yazma izni kaldırılmış klasörde yerel realpath EPERM verir; JS uygulaması lstat ile yürür.
        const gercek = await gercekYol(yol);
        const kok = await gercekYol(yollar.veriKoku).catch(() => yollar.veriKoku);
        if (icindeMi(gercek, kok) || icindeMi(kok, gercek)) return { durum: 'hata', neden: 'uygun-degil' };
        if (!(await denemeYaz(gercek))) return { durum: 'hata', neden: 'yazilamiyor' };
        const yeni: YedekAyari = {
          ...ayar,
          hedef: path.resolve(yol),
          secim: simdi().toISOString(),
          sonKopya: null,
          kopyaDenemesi: null,
        };
        if (!ayarYaz(yollar.yedekAyari, yeni)) return KLASOR_BILINMEYEN;
        ayar = yeni;
        gunluk.bilgi('yedek-klasoru', { durum: 'secildi' });
        await kayitDuser('backup.folder_changed', girdi.aktor(), null);
        if (ayar.sonYedek !== null) void sirayla(kopyaIs, null);
        return { durum: 'secildi' };
      } catch {
        return KLASOR_BILINMEYEN;
      }
    },

    ertele() {
      try {
        if (ayar.hedef !== null) return false;
        const yeni: YedekAyari = { ...ayar, erteleme: simdi().toISOString() };
        if (!ayarYaz(yollar.yedekAyari, yeni)) return false;
        ayar = yeni;
        return true;
      } catch {
        return false;
      }
    },

    async kurtarmaYenilendi() {
      await kayitDuser('backup.recovery_key_renewed', girdi.aktor(), null);
      void sirayla(() => yedekIs('gunluk'), BILINMEYEN);
    },

    baslat(once) {
      const ilk = Promise.resolve(once)
        .then(
          () => undefined,
          () => undefined,
        )
        .then(() => sirayla(gocKaydi, undefined))
        .then(() => tur(true));
      void ilk.then(zamanla);
      return ilk;
    },

    tur: () => tur(false),

    async durdur() {
      durduruldu = true;
      if (sayac !== null) clearTimeout(sayac);
      sayac = null;
      surdurucu?.abort();
      await kuyruk.then(
        () => undefined,
        () => undefined,
      );
    },
  };
}

// G9: bekleyen migration'dan önce `goc` yedeği; başlığa veritabanının son migration'ı (`surum`) yazılır. Parola
// belirlenmemişse ya da kilit bozuksa anahtar yoktur, yedek atlanır. Açılışı bekleyen bir göç yedeği zaten varsa
// (önceki açılışta migration hata verdi) yenisi alınmaz. Yedek alınamazsa `GocYedegiHatasi` fırlar.
export async function gocYedegiAl(g: CekirdekGirdisi & { surum: string }): Promise<void> {
  if (!kullanilabilirMi(g.kilit)) {
    g.gunluk.bilgi('goc-yedegi', { durum: 'atlandi' });
    return;
  }
  const dizin = g.yollar.yedeklerDizini;
  const ayar = kurulumuEkle(ayarOku(g.yollar.yedekAyari, g.gunluk), kurulumKimligi(g.yollar));
  if (ayar.goc !== null && fs.existsSync(path.join(dizin, ayar.goc.ad))) {
    g.gunluk.bilgi('goc-yedegi', { durum: 'var' });
    return;
  }
  await fs.promises.mkdir(dizin, { recursive: true }).catch(() => undefined);
  const simdi = g.simdi ?? (() => new Date());
  const tarih = bosAn(dizin, simdi(), 'goc');
  const sonuc = await yedekAl({
    yollar: g.yollar,
    program: g.program,
    postgres: g.postgres,
    dosyalar: g.dosyalar,
    kilit: g.kilit,
    sirlar: g.sirlar,
    gunluk: g.gunluk,
    neden: 'goc',
    hedefler: [dizin],
    goc: g.surum,
    simdi: () => tarih,
  });
  if (!sonuc.tamam) throw new GocYedegiHatasi(sonuc.hata);
  const ad = path.basename(sonuc.dosya);
  const yeni: YedekAyari = { ...ayar, goc: { ad, surum: g.surum, bayt: sonuc.bayt } };
  if (!ayarYaz(g.yollar.yedekAyari, yeni)) g.gunluk.uyari('yedek-ayari-yazilamadi');
  g.gunluk.bilgi('goc-yedegi', { durum: 'alindi' });
  await sakla({ dizin, yer: 'bilgisayar', kurulumlar: yeni.kurulumlar, simdi: simdi(), korunan: new Set([ad]), gunluk: g.gunluk });
}
