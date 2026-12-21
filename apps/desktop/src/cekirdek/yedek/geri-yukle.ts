// Geri yükleme (Y8-2 kartı A5, G13 – G16). Arka uç KAPALIYKEN çağrılır.
//
// Açma: parola ya da kurtarma anahtarı yedeğin sarımını, "bu bilgisayar" kilit dosyasındaki Windows kopyasını açar.
// Birinci geçiş diske hiçbir şey yazmaz (G13): girdiler sırayla `bilgi`, `dokum`, sonra tekil `dosya/<kova>/<kimlik>`
// olmalı; tek kötü ad, bozuk `bilgi`, boş ya da PGDMP imzasız döküm bütün dosyayı reddeder. Yedeğin son migration'ı
// programınkinden yeniyse `surum-yeni` (G14). Reddedilen dosya veri kökünde hiçbir şeyi değiştirmez.
// İkinci geçiş `<kök>\geri-yukleme\yeni` altında kurar: küme (goc.ts `dokumdenKur`), dosyalar, parola / kurtarma
// anahtarıyla açıldıysa `sirlar.bin` ve `kilit.json` (yedeğin parola ve emanet kaydı, bu bilgisayarın Windows kopyası,
// sıfır sayaç). Yeni küme olağan açılış yoluyla gerçekten açılır (bekleyen migration'lar uygulanır), durdurulur; her
// dosya diske indirilir; sonra `hazir.json` (geçici adla yazılıp taşınır) takas edilecek öğeleri yazar (G15).
// Takas öğe başına: `yeni\X` varsa `<kök>\X` `eski\X`e taşınır (`eski\X` zaten varsa `<kök>\X` silinir, en eski veri
// korunur), sonra `yeni\X` `<kök>\X`e taşınır. İşaret yazılmadan kesilen geri yükleme eski veride kalır (açılış
// `yeni`yi siler; 15 saniyede silemezse uyarı yazıp sürer, artığı başarılı açılışın sonu ya da sonraki açılış siler);
// yazıldıktan sonra kesilen, açılışta tamamlanır (`yarimKalaniTamamla`, arka ucun ilk adımı).
// İşaret yazıldıktan sonra bu işlevde çıkan hata da sonucu değiştirmez: `{ tamam: true }` döner, açılış tamamlar.
// `eski` ilk başarılı açılışa dek durur; sonra `eskiVeriyiSil` onu siler ya da kenara alır (G16; Y8-4 G9).
//
// Y8-4 kartı A2, G4, G7 – G13:
//   - `yedegiSina` dosyayı ve anahtarı hiçbir şey yazmadan sınar. Boş yer ilk geçişten sonra, yazmadan önce ölçülür.
//   - İşaret (`s: 2`) eski verinin saklanıp saklanmayacağını, yedeğin tarihini ve dönüşü taşır. Okunamayan işaret
//     açılışı durdurmaz: dört öğe de işlenir. Hemen öncesinde `yedek.json` güncellenir (ayar.ts `geriYuklemeSonrasi`).
//   - `oncekiVeriyeDon`: işaret `donus: true` ile yazılır → `eski` `yeni` adını alır → aynı takas → `eski` (beğenilmeyen
//     geri yükleme) silinir → işaret → klasör. Kesilen dönüşü açılış tamamlar. Geri yüklemeden önce kökte olmayan öğe
//     `eski`de boş `<öğe>.yok` dosyasıyla durur; dönüş onu kökten kaldırır.
//   - Eski veri yalnız işaret okunuyor ve `eskiyiSakla: false` diyorsa silinir; yoksa `<kök>\kenara-alinan\<zaman>`
//     klasörüne taşınır ve 30 gün sonra silinir. Takas bitince kapatılmış kopya işareti kalkar (kopya-kapali.ts).
//
// Windows'ta kısa süreli EPERM / EBUSY / EACCES 10 saniye yinelenir (al.ts `yinele`). Yedek anahtarı ve `bilgi` tamponları
// iş bitince sıfırlanır. Günlüğe yol, parola, sır ya da hata iletisi yazılmaz: geri-yukleme-basliyor (tur),
// geri-yukleme-tamam (tur, uygulanan, dosya, bayt, süre), geri-yukleme-ertelendi (tur, aşama, kod, süre),
// geri-yukleme-olmadi (tur, hata, aşama, süre), geri-yukleme-artigi-silindi, geri-yukleme-artigi-silinemedi (kod),
// geri-yukleme-tamamlandi (öğe sayısı), geri-yukleme-isareti-okunamadi, geri-yukleme-donuldu (öğe sayısı), geri-yukleme-eski-silindi,
// geri-yukleme-eski-kenara-alindi, geri-yukleme-eski-silinemedi (kod), geri-yukleme-kenar-temizligi (silinen).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { GuvenliDepo } from '../../ana/guvenli-depo.ts';
import { dokumdenKur, sonGocSurumu, veritabaniniHazirla } from '../goc.ts';
import type { Gunluk } from '../gunluk.ts';
import { bostaDakikaMi } from '../kilit/bosta.ts';
import { kilitDosyasiniOku, kilitDosyasiniYaz, type KilitKaydi } from '../kilit/depo.ts';
import type { YedekVerisi } from '../kilit/yonetici.ts';
import { sayaciSifirla } from '../kilit/sayac.ts';
import { sirlariYaz, sirlariYukleVeyaUret } from '../sirlar.ts';
import { uyku } from '../surec/ortak.ts';
import { postgresDenetcisi } from '../surec/postgres.ts';
import { sirlariDogrula, type VeritabaniSirlari } from '../vt-sirlari.ts';
import type { Yollar } from '../yollar.ts';
import { dosyaGirdisiCoz, yedekDosyaAdi, yinele } from './al.ts';
import { bilgisayaraSar, buBilgisayarinAnahtari } from './anahtar.ts';
import { ayarOku, ayarYaz, geriYuklemeSonrasi } from './ayar.ts';
import { yedegiAc, yedekBasligiOku, YedekDosyasiHatasi, type YedekOkuyucu } from './kapsayici.ts';
import { yedekAdiniCoz } from './saklama.ts';

export type GeriYukleAnahtari = { tur: 'parola' | 'kurtarma'; sir: string } | { tur: 'bu-bilgisayar' };
export type GeriYuklemeHatasi = 'anahtar-yanlis' | 'bozuk' | 'surum-yeni' | 'okunamadi' | 'yer-yok' | 'kurulamadi';

const KLASOR = 'geri-yukleme';
const ISARET = 'hazir.json';
const OGELER = ['pg', 'dosyalar', 'sirlar.bin', 'kilit.json'] as const;
type Oge = (typeof OGELER)[number];
const BILGI_EN_COK = 65_536;

class BozukYedek extends Error {
  constructor() {
    super('Yedek içeriği geçersiz');
    this.name = 'BozukYedek';
  }
}

interface Bilgi {
  sirlar: VeritabaniSirlari;
  kilit: YedekVerisi['kilit'];
}

function hataKodu(hata: unknown): unknown {
  return typeof hata === 'object' && hata !== null ? (hata as { code?: unknown }).code : undefined;
}

async function varMi(yol: string): Promise<boolean> {
  return (await fs.promises.lstat(yol).catch(() => null)) !== null;
}

const sil = (yol: string): Promise<void> => yinele(() => fs.promises.rm(yol, { recursive: true, force: true }));

function klasorYollari(yollar: Yollar): { klasor: string; yeni: string; eski: string; isaret: string } {
  const klasor = path.join(yollar.veriKoku, KLASOR);
  return { klasor, yeni: path.join(klasor, 'yeni'), eski: path.join(klasor, 'eski'), isaret: path.join(klasor, ISARET) };
}

// Kurulumun yapıldığı yan kök: `<kök>\geri-yukleme\yeni`; günlük klasörü ve ikililer ana kökünkiyle aynı.
function yanYollar(yollar: Yollar): Yollar {
  const veriKoku = klasorYollari(yollar).yeni;
  const pgKumesi = path.join(veriKoku, 'pg');
  const calismaDizini = path.join(veriKoku, 'calisma');
  return {
    ...yollar,
    veriKoku,
    pgKumesi,
    kurulumIsareti: path.join(pgKumesi, path.basename(yollar.kurulumIsareti)),
    calismaDizini,
    paylasilanKopya: path.join(calismaDizini, path.basename(yollar.paylasilanKopya)),
    sirDosyasi: path.join(veriKoku, 'sirlar.bin'),
    kilitDosyasi: path.join(veriKoku, 'kilit.json'),
    dosyalarDizini: path.join(veriKoku, 'dosyalar'),
    goruntuleDizini: path.join(calismaDizini, path.basename(yollar.goruntuleDizini)),
  };
}

// Yalnız durdurmak için: denetçi sırları psql / pg_dump için ister, durdurma kullanmaz.
function yerTutucuSirlar(): VeritabaniSirlari {
  const rastgele = (n: number): string => crypto.randomBytes(n).toString('base64url');
  return { postgresParolasi: rastgele(24), authenticatorParolasi: rastgele(24), jwtGizlisi: rastgele(36) };
}

async function kumeyiDurdur(yollar: Yollar): Promise<void> {
  if (!(await varMi(path.join(yollar.pgKumesi, 'postmaster.pid')))) return;
  await postgresDenetcisi({ yollar, sirlar: yerTutucuSirlar() }).durdur();
}

// ---- Hazır işareti ----

interface IsaretKaydi {
  ogeler: readonly Oge[];
  eskiyiSakla: boolean; // ilk başarılı açılışta eski veri silinmez, kenara alınır
  yedekTarihi: string; // geri yüklenen yedeğin tarihi (ISO)
  donus: boolean; // önceki veriye dönüş sürüyor
}

type IsaretOkuma = { tur: 'yok' | 'okunamadi' } | { tur: 'tamam'; kayit: IsaretKaydi };

export function hazirIsaretiYolu(yollar: Yollar): string {
  return klasorYollari(yollar).isaret;
}

// Hata fırlatmaz: okunamayan, bozuk ya da tanınmayan biçimli (`s: 1` dahil) işaret `okunamadi`dır.
async function isaretOku(dosya: string): Promise<IsaretOkuma> {
  let kayit: unknown;
  try {
    kayit = JSON.parse(await yinele(() => fs.promises.readFile(dosya, 'utf8')));
  } catch (hata) {
    return { tur: hataKodu(hata) === 'ENOENT' ? 'yok' : 'okunamadi' };
  }
  if (!tamAnahtarlar(kayit, ['donus', 'eskiyiSakla', 'ogeler', 's', 'yedekTarihi'])) return { tur: 'okunamadi' };
  const { s, ogeler, eskiyiSakla, yedekTarihi, donus } = kayit;
  const gecerli =
    s === 2 &&
    Array.isArray(ogeler) &&
    ogeler.length > 0 &&
    new Set(ogeler).size === ogeler.length &&
    ogeler.every((o) => (OGELER as readonly unknown[]).includes(o)) &&
    typeof eskiyiSakla === 'boolean' &&
    typeof yedekTarihi === 'string' &&
    typeof donus === 'boolean';
  if (!gecerli) return { tur: 'okunamadi' };
  return { tur: 'tamam', kayit: { ogeler: ogeler as Oge[], eskiyiSakla, yedekTarihi, donus } };
}

async function isaretYaz(dosya: string, kayit: IsaretKaydi): Promise<void> {
  const gecici = `${dosya}.tmp`;
  await fs.promises.writeFile(gecici, `${JSON.stringify({ s: 2, ...kayit })}\n`, { encoding: 'utf8', flush: true });
  await yinele(() => fs.promises.rename(gecici, dosya));
}

// ---- Takas ----

// Kökte hiç olmayan öğenin `eski` altındaki yer tutucusu: önceki veriye dönüş o öğeyi kökten kaldırır.
const yokAdi = (oge: string): string => `${oge}.yok`;

async function takasEt(yollar: Yollar, ogeler: readonly Oge[], adimda: (ad: string) => Promise<void>): Promise<void> {
  const { yeni, eski } = klasorYollari(yollar);
  await fs.promises.mkdir(eski, { recursive: true });
  for (const oge of ogeler) {
    const yeniOge = path.join(yeni, oge);
    const kokOge = path.join(yollar.veriKoku, oge);
    const eskiOge = path.join(eski, oge);
    await adimda(`takas:${oge}:eski`);
    const tasinacak = await varMi(yeniOge);
    if (tasinacak || (await varMi(yokAdi(yeniOge)))) {
      const eskisiAlinmis = (await varMi(eskiOge)) || (await varMi(yokAdi(eskiOge)));
      if (await varMi(kokOge)) {
        if (eskisiAlinmis) await sil(kokOge);
        else await yinele(() => fs.promises.rename(kokOge, eskiOge));
      } else if (!eskisiAlinmis) {
        await fs.promises.writeFile(yokAdi(eskiOge), '', { flush: true });
      }
    }
    await adimda(`takas:${oge}:yeni`);
    if (tasinacak) await yinele(() => fs.promises.rename(yeniOge, kokOge));
    await adimda(`takas:${oge}:bitti`);
  }
  // Y8-4 G13: kökte artık geri yüklenen (ya da geri dönülen) veri var; kopya kapalı değildir.
  await sil(yollar.kopyaKapaliIsareti);
}

const adimsiz = async (): Promise<void> => undefined;

// Öldürülen geri yüklemenin yetim `initdb`si birkaç saniye daha yaşar ve `pg_ctl stop` onun tek kullanıcılı sunucusunu
// durduramaz: iş, başarana ya da süre dolana dek yinelenir.
const YETIM_BEKLEME_MS = 15_000;

async function yetimiBekle(beklemeMs: number, is: () => Promise<void>): Promise<void> {
  const son = Date.now() + beklemeMs;
  for (;;) {
    try {
      return await is();
    } catch (hata) {
      if (Date.now() >= son) throw hata;
      await uyku(500);
    }
  }
}

// `false`: işaretsiz artık durdurulamadı ya da silinemedi; geri yükleme kesinleşmemişti, açılış kökteki veriyle sürer.
// Yetim süreç `yeni`ye hâlâ yazabileceği için yeni geri yükleme ve dönüş bu durumda başlamaz. İşaret varken hata fırlar.
export async function yarimKalaniTamamla(g: {
  yollar: Yollar;
  gunluk: Gunluk;
  beklemeMs?: number; // yalnız sınamada
}): Promise<boolean> {
  const { klasor, yeni, eski, isaret } = klasorYollari(g.yollar);
  if (!(await varMi(klasor))) return true;
  const yan = yanYollar(g.yollar);
  const beklemeMs = g.beklemeMs ?? YETIM_BEKLEME_MS;
  const okuma = await isaretOku(isaret);
  if (okuma.tur === 'yok') {
    try {
      await yetimiBekle(beklemeMs, async () => {
        await kumeyiDurdur(yan);
        await fs.promises.rm((await varMi(eski)) ? yeni : klasor, { recursive: true, force: true });
      });
    } catch (hata) {
      const kod = hataKodu(hata);
      g.gunluk.uyari('geri-yukleme-artigi-silinemedi', { kod: typeof kod === 'string' ? kod : 'bilinmeyen' });
      return false;
    }
    g.gunluk.bilgi('geri-yukleme-artigi-silindi');
    return true;
  }
  // Yan kökte kesilmiş bir açılıştan kalan sunucu klasörü tutar.
  await yetimiBekle(beklemeMs, () => kumeyiDurdur(yan));
  if (okuma.tur === 'tamam' && okuma.kayit.donus) {
    await donusuTamamla(g.yollar, okuma.kayit.ogeler, adimsiz);
    g.gunluk.bilgi('geri-yukleme-donuldu', { ogeSayisi: okuma.kayit.ogeler.length });
    return true;
  }
  // Y8-4 G10: işaret vardı ama okunamıyor; geri yükleme kesinleşmişti. Dört öğe de işlenir (yalnız `yeni`de olan taşınır).
  if (okuma.tur === 'okunamadi') g.gunluk.uyari('geri-yukleme-isareti-okunamadi');
  const ogeler = okuma.tur === 'tamam' ? okuma.kayit.ogeler : OGELER;
  await takasEt(g.yollar, ogeler, adimsiz);
  await sil(yeni);
  g.gunluk.bilgi('geri-yukleme-tamamlandi', { ogeSayisi: ogeler.length });
  return true;
}

async function artiksizOlsun(yollar: Yollar, gunluk: Gunluk): Promise<void> {
  if (!(await yarimKalaniTamamla({ yollar, gunluk }))) throw new Error('Geri yükleme artığı silinemedi');
}

// ---- Önceki veriye dönüş (Y8-4 G8) ----

// `donus` işareti yazıldıktan sonraki adımlar; kesilirse açılış aynı yerden sürer. `yeni` işaretten önce SİLİNMEZ: yokluğu
// "henüz adlandırılmadı" demektir.
async function donusuTamamla(
  yollar: Yollar,
  ogeler: readonly Oge[],
  adimda: (ad: string) => Promise<void>,
): Promise<void> {
  const { klasor, yeni, eski, isaret } = klasorYollari(yollar);
  if (!(await varMi(yeni)) && (await varMi(eski))) await yinele(() => fs.promises.rename(eski, yeni));
  await adimda('sonra:adlandir');
  await takasEt(yollar, ogeler, adimda);
  await adimda('sonra:takas');
  await sil(eski);
  await adimda('sonra:eski');
  await sil(isaret);
  await adimda('sonra:isaret-sil');
  await sil(klasor);
}

export async function oncekiVeriVarMi(yollar: Yollar): Promise<boolean> {
  const { eski, isaret } = klasorYollari(yollar);
  if (!(await varMi(path.join(eski, 'pg')))) return false;
  const okuma = await isaretOku(isaret);
  return !(okuma.tur === 'tamam' && okuma.kayit.donus);
}

// Arka uç kapalıyken. Dönülecek veri yoksa false ve hiçbir şey değişmez; yarıda kalan dönüşü açılış tamamlar.
export async function oncekiVeriyeDon(g: {
  yollar: Yollar;
  gunluk: Gunluk;
  adimda?: (ad: string) => Promise<void>;
}): Promise<boolean> {
  if (!(await oncekiVeriVarMi(g.yollar))) return false;
  const { yeni, eski, isaret } = klasorYollari(g.yollar);
  const adimda = g.adimda ?? adimsiz;
  await kumeyiDurdur(g.yollar);
  // Yer değiştirmesi yarım kalmış geri yükleme önce tamamlanır: kökteki her öğe `eski`dekiyle değişecektir.
  await artiksizOlsun(g.yollar, g.gunluk);
  const ogeler: Oge[] = [];
  for (const oge of OGELER) {
    if ((await varMi(path.join(eski, oge))) || (await varMi(yokAdi(path.join(eski, oge))))) ogeler.push(oge);
  }
  await sil(yeni); // `donus` işaretinden önce: sonra `yeni` yalnız önceki veriyi taşır
  await isaretYaz(isaret, { ogeler, eskiyiSakla: false, yedekTarihi: '', donus: true });
  await adimda('sonra:isaret');
  await donusuTamamla(g.yollar, ogeler, adimda);
  g.gunluk.bilgi('geri-yukleme-donuldu', { ogeSayisi: ogeler.length });
  return true;
}

const ISO_TARIH = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

// Y8-4 G12: geri yüklemeden sonraki ilk açılışta yedeğin tarihi; işaret yok, okunamıyor ya da dönüşse null.
export async function geriYuklenenTarih(yollar: Yollar): Promise<string | null> {
  const okuma = await isaretOku(klasorYollari(yollar).isaret);
  if (okuma.tur !== 'tamam' || okuma.kayit.donus) return null;
  const tarih = okuma.kayit.yedekTarihi;
  return ISO_TARIH.test(tarih) && !Number.isNaN(Date.parse(tarih)) ? tarih : null;
}

// ---- Başarılı açılıştan sonra: eski veri (G16; Y8-4 G9) ----

const KENAR_GUN = 30; // K-Y8-22 (a)
const GUN_MS = 86_400_000;

// Kenara alınan klasörün adı yedek dosyasının zaman damgasıdır (yerel saat, `YYYY-AA-GG-SSDDss`).
const ON_EK = 'ILKADIM-';
const SON_EK = '-geri-yukleme.ilkyedek';
const kenarAdi = (an: Date): string => yedekDosyaAdi(an, 'geri-yukleme').slice(ON_EK.length, -SON_EK.length);
const kenarAni = (ad: string): Date | null => yedekAdiniCoz(`${ON_EK}${ad}${SON_EK}`)?.an ?? null;

// İşaret okunuyor ve `eskiyiSakla: false` diyorsa eski veri silinir; her başka durumda kenara alınır.
async function eskiyiKaldir(yollar: Yollar, simdi: Date, gunluk: Gunluk): Promise<void> {
  const { klasor, eski, isaret } = klasorYollari(yollar);
  if (!(await varMi(klasor))) return;
  const okuma = await isaretOku(isaret);
  let doluMu = false;
  for (const oge of OGELER) doluMu ||= await varMi(path.join(eski, oge));
  const kenara = doluMu && !(okuma.tur === 'tamam' && !okuma.kayit.eskiyiSakla);
  if (kenara) {
    await fs.promises.mkdir(yollar.kenaraAlinanDizini, { recursive: true });
    let an = simdi;
    while (await varMi(path.join(yollar.kenaraAlinanDizini, kenarAdi(an)))) an = new Date(an.getTime() + 1000);
    await yinele(() => fs.promises.rename(eski, path.join(yollar.kenaraAlinanDizini, kenarAdi(an))));
  } else if (doluMu) {
    // Önce adı değişir: silme yarıda kesilirse kalan parça sonraki açılışta "eski veri" sanılıp kenara alınmaz.
    const silinecek = path.join(klasor, 'silinecek');
    await sil(silinecek);
    await yinele(() => fs.promises.rename(eski, silinecek));
  }
  await sil(isaret);
  await sil(klasor);
  gunluk.bilgi(kenara ? 'geri-yukleme-eski-kenara-alindi' : 'geri-yukleme-eski-silindi');
}

// Adı kalıba uymayan ya da klasör olmayan öğeye dokunulmaz.
async function kenariTemizle(yollar: Yollar, simdi: Date, gunluk: Gunluk): Promise<void> {
  if (!(await varMi(yollar.kenaraAlinanDizini))) return;
  let silinen = 0;
  for (const g of await fs.promises.readdir(yollar.kenaraAlinanDizini, { withFileTypes: true })) {
    const an = g.isDirectory() ? kenarAni(g.name) : null;
    if (an === null || simdi.getTime() - an.getTime() <= KENAR_GUN * GUN_MS) continue;
    await sil(path.join(yollar.kenaraAlinanDizini, g.name));
    silinen += 1;
  }
  if (silinen > 0) gunluk.bilgi('geri-yukleme-kenar-temizligi', { silinen });
}

// Her başarılı açılışta çağrılır; hata fırlatmaz (kalan iş sonraki açılışta yinelenir).
export async function eskiVeriyiSil(g: { yollar: Yollar; gunluk: Gunluk; simdi?: () => Date }): Promise<void> {
  const simdi = g.simdi?.() ?? new Date();
  for (const is of [eskiyiKaldir, kenariTemizle]) {
    try {
      await is(g.yollar, simdi, g.gunluk);
    } catch (hata) {
      const kod = hataKodu(hata);
      g.gunluk.uyari('geri-yukleme-eski-silinemedi', { kod: typeof kod === 'string' ? kod : 'bilinmeyen' });
    }
  }
}

// ---- Sınama (Y8-4 G4) ----

// Bu bilgisayarın sır dosyası çözülüyor mu; `sirlariYukleVeyaUret`ten farklı olarak diske hiç yazmaz.
async function sirlarOkunuyorMu(yollar: Yollar, depo: GuvenliDepo): Promise<boolean> {
  try {
    const { metin } = await depo.coz(await fs.promises.readFile(yollar.sirDosyasi));
    sirlariDogrula(JSON.parse(metin) as VeritabaniSirlari);
    return true;
  } catch {
    return false;
  }
}

// Başlığı ve ilk parçayı doğrular; diske yazmaz, kökte hiçbir şeyi değiştirmez. Sürüm anahtar istenmeden söylenir.
export async function yedegiSina(g: {
  yollar: Yollar;
  depo: GuvenliDepo;
  anahtarKaliciMi: () => boolean;
  dosya: string;
  anahtar: GeriYukleAnahtari;
}): Promise<
  | { tamam: true; baslik: { tarih: string; kurulum: string } }
  | { tamam: false; hata: 'anahtar-yanlis' | 'bozuk' | 'surum-yeni' | 'okunamadi' }
> {
  let bilgisayar: Buffer | null = null;
  let okuyucu: YedekOkuyucu | null = null;
  try {
    const { goc, tarih, kurulum } = await yedekBasligiOku(g.dosya);
    if (goc > sonGocSurumu(g.yollar)) return { tamam: false, hata: 'surum-yeni' };
    if (g.anahtar.tur === 'bu-bilgisayar') {
      if (await sirlarOkunuyorMu(g.yollar, g.depo)) {
        bilgisayar = await buBilgisayarinAnahtari({ kilitDosyasi: g.yollar.kilitDosyasi, depo: g.depo });
      }
      if (bilgisayar !== null) okuyucu = await yedegiAc(g.dosya, { tur: 'bu-bilgisayar', anahtar: bilgisayar });
    } else {
      okuyucu = await yedegiAc(g.dosya, g.anahtar);
    }
    return okuyucu === null ? { tamam: false, hata: 'anahtar-yanlis' } : { tamam: true, baslik: { tarih, kurulum } };
  } catch (hata) {
    return { tamam: false, hata: acmaHatasi(hata) };
  } finally {
    bilgisayar?.fill(0);
    okuyucu?.yedekAnahtari.fill(0);
  }
}

// ---- Birinci geçiş: yalnız okur ----

function nesneMi(deger: unknown): deger is Record<string, unknown> {
  return typeof deger === 'object' && deger !== null && !Array.isArray(deger);
}

function tamAnahtarlar(deger: unknown, anahtarlar: readonly string[]): deger is Record<string, unknown> {
  if (!nesneMi(deger)) return false;
  const mevcut = Object.keys(deger).sort();
  const beklenen = [...anahtarlar].sort();
  return mevcut.length === beklenen.length && mevcut.every((a, i) => a === beklenen[i]);
}

function scryptKaydiMi(deger: unknown, ekler: readonly string[]): boolean {
  if (!tamAnahtarlar(deger, ['N', 'p', 'r', 'tuz', ...ekler])) return false;
  const tamSayi = (n: unknown): boolean => Number.isSafeInteger(n) && (n as number) > 0;
  return (
    typeof deger.tuz === 'string' &&
    tamSayi(deger.N) &&
    tamSayi(deger.r) &&
    tamSayi(deger.p) &&
    ekler.every((e) => typeof deger[e] === 'string')
  );
}

function bilgiCoz(metin: Buffer): Bilgi {
  let kayit: unknown;
  try {
    kayit = JSON.parse(metin.toString('utf8'));
  } catch {
    throw new BozukYedek();
  }
  if (!tamAnahtarlar(kayit, ['kilit', 's', 'sirlar']) || kayit.s !== 1) throw new BozukYedek();
  const { sirlar, kilit } = kayit;
  if (!tamAnahtarlar(sirlar, ['authenticatorParolasi', 'jwtGizlisi', 'postgresParolasi'])) throw new BozukYedek();
  try {
    sirlariDogrula(sirlar as unknown as VeritabaniSirlari);
  } catch {
    throw new BozukYedek();
  }
  if (
    !tamAnahtarlar(kilit, ['bostaDakika', 'emanet', 'parola']) ||
    !bostaDakikaMi(kilit.bostaDakika) ||
    !scryptKaydiMi(kilit.parola, ['ozet']) ||
    !scryptKaydiMi(kilit.emanet, ['etiket', 'iv', 'veri'])
  ) {
    throw new BozukYedek();
  }
  return { sirlar: sirlar as unknown as VeritabaniSirlari, kilit: kilit as unknown as Bilgi['kilit'] };
}

// `bayt` dosyaların ve dökümün, `dokum` yalnız dökümün boyutudur.
async function ilkGecis(okuyucu: YedekOkuyucu): Promise<{ bilgi: Bilgi; dosya: number; bayt: number; dokum: number }> {
  const adlar = new Set<string>();
  let ad = '';
  const bilgiParcalari: Buffer[] = [];
  let bilgiBoyu = 0;
  let dokumBasi = Buffer.alloc(0);
  let dokumBoyu = 0;
  let bayt = 0;
  try {
    for await (const olay of okuyucu.oku()) {
      if (olay.tur === 'basla') {
        ad = olay.ad;
        const sira = adlar.size;
        const yerinde = sira === 0 ? ad === 'bilgi' : sira === 1 ? ad === 'dokum' : dosyaGirdisiCoz(ad) !== null;
        if (!yerinde || adlar.has(ad)) throw new BozukYedek();
        adlar.add(ad);
      } else if (olay.tur === 'parca') {
        if (ad === 'bilgi') {
          bilgiBoyu += olay.veri.length;
          if (bilgiBoyu > BILGI_EN_COK) throw new BozukYedek();
          bilgiParcalari.push(Buffer.from(olay.veri));
        } else if (ad === 'dokum') {
          if (dokumBasi.length < 5) dokumBasi = Buffer.concat([dokumBasi, olay.veri.subarray(0, 5 - dokumBasi.length)]);
          dokumBoyu += olay.veri.length;
        } else {
          bayt += olay.veri.length;
        }
      }
    }
    if (adlar.size < 2 || dokumBoyu === 0 || dokumBasi.toString('latin1') !== 'PGDMP') throw new BozukYedek();
    const metin = Buffer.concat(bilgiParcalari);
    try {
      return { bilgi: bilgiCoz(metin), dosya: adlar.size - 2, bayt: bayt + dokumBoyu, dokum: dokumBoyu };
    } finally {
      metin.fill(0);
    }
  } finally {
    for (const p of bilgiParcalari) p.fill(0);
  }
}

// ---- İkinci geçiş ----

async function kumeKur(okuyucu: YedekOkuyucu, yan: Yollar, sirlar: VeritabaniSirlari): Promise<void> {
  async function* dokum(): AsyncGenerator<Uint8Array> {
    let icinde = false;
    for await (const olay of okuyucu.oku()) {
      if (olay.tur === 'basla') {
        icinde = olay.ad === 'dokum';
      } else if (icinde && olay.tur === 'parca') {
        yield Buffer.from(olay.veri); // okuyucunun tamponu yeniden kullanılır
      } else if (icinde) {
        return;
      }
    }
  }
  // Dosyalar ayrı bir okumayla yazılır (`oku()` her çağrıda baştan okur): pg_restore dökümün sonunu okumadan bitse
  // de dosya girdileri kaçmaz.
  await dokumdenKur({ yollar: yan, sirlar, dokum: dokum() });
}

async function tamYaz(dosya: fs.promises.FileHandle, veri: Buffer): Promise<void> {
  let yazilan = 0;
  while (yazilan < veri.length) yazilan += (await dosya.write(veri, yazilan, veri.length - yazilan)).bytesWritten;
}

async function dosyalariYaz(okuyucu: YedekOkuyucu, dizin: string, ilerle: (bayt: number) => void): Promise<void> {
  await fs.promises.mkdir(dizin, { recursive: true });
  let acik: fs.promises.FileHandle | null = null;
  let toplam = 0;
  try {
    for await (const olay of okuyucu.oku()) {
      if (olay.tur === 'basla') {
        const girdi = dosyaGirdisiCoz(olay.ad);
        if (girdi === null) continue;
        const yol = path.join(dizin, girdi.kova, girdi.kimlik.slice(0, 2), girdi.kimlik);
        await fs.promises.mkdir(path.dirname(yol), { recursive: true });
        acik = await fs.promises.open(yol, 'wx');
      } else if (olay.tur === 'parca') {
        if (acik === null) continue;
        await tamYaz(acik, olay.veri);
        toplam += olay.veri.length;
      } else if (acik !== null) {
        const dosya = acik;
        acik = null;
        await dosya.sync();
        await dosya.close();
        ilerle(toplam);
      }
    }
  } finally {
    await acik?.close().catch(() => undefined);
  }
}

async function diskeIndir(yol: string): Promise<void> {
  const bilgi = await fs.promises.lstat(yol).catch(() => null);
  if (bilgi === null) return;
  const dosyalar = bilgi.isDirectory()
    ? (await fs.promises.readdir(yol, { recursive: true, withFileTypes: true }))
        .filter((g) => g.isFile())
        .map((g) => path.join(g.parentPath, g.name))
    : [yol];
  for (const dosya of dosyalar) {
    const tutamak = await fs.promises.open(dosya, 'r+');
    try {
      await tutamak.sync();
    } finally {
      await tutamak.close();
    }
  }
}

function ikinciGecisHatasi(hata: unknown): GeriYuklemeHatasi {
  if (hata instanceof BozukYedek) return 'bozuk';
  if (hata instanceof YedekDosyasiHatasi) return acmaHatasi(hata);
  return hataKodu(hata) === 'ENOSPC' ? 'yer-yok' : 'kurulamadi';
}

function acmaHatasi(hata: unknown): 'bozuk' | 'surum-yeni' | 'okunamadi' {
  if (hata instanceof YedekDosyasiHatasi) {
    if (hata.tur === 'bozuk') return 'bozuk';
    if (hata.tur === 'bicim-yeni') return 'surum-yeni';
  }
  return 'okunamadi';
}

// Y8-4 G7: kurulacak verinin tahmini yeri. Döküm sıkıştırılmıştır; açılmış küme (dizinler dahil) onun katlarıdır.
const DOKUM_KATI = 40;
const YER_PAYI = 1024 ** 3;

async function diskBosYeri(dizin: string): Promise<number> {
  const { bavail, bsize } = await fs.promises.statfs(dizin);
  return bavail * bsize;
}

export async function geriYukle(g: {
  yollar: Yollar;
  depo: GuvenliDepo;
  anahtarKaliciMi: () => boolean;
  gunluk: Gunluk;
  dosya: string;
  anahtar: GeriYukleAnahtari;
  eskiyiSakla: boolean; // G9: yerine konan veri ilk başarılı açılışta silinmez, kenara alınır
  bosYer?: () => Promise<number | null>; // G7: veri kökündeki boş bayt; null = okunamadı, denetim atlanır
  ilerleme?: (o: { asama: string; bayt: number }) => void;
  adimda?: (ad: string) => Promise<void>;
}): Promise<{ tamam: true } | { tamam: false; hata: GeriYuklemeHatasi }> {
  const baslangic = performance.now();
  const sure = (): number => Math.round(performance.now() - baslangic);
  const tur = g.anahtar.tur;
  const adimda = g.adimda ?? (async () => undefined);
  let asama = 'acma';
  const ilerle = (bayt: number): void => {
    try {
      g.ilerleme?.({ asama, bayt });
    } catch {
      // ilerleme bildirimi geri yüklemeyi bozmaz
    }
  };
  const olmadi = (hata: GeriYuklemeHatasi): { tamam: false; hata: GeriYuklemeHatasi } => {
    g.gunluk.uyari('geri-yukleme-olmadi', { tur, hata, asama, sureMs: sure() });
    return { tamam: false, hata };
  };
  g.gunluk.bilgi('geri-yukleme-basliyor', { tur });

  let okuyucu: YedekOkuyucu | null;
  try {
    if (g.anahtar.tur === 'bu-bilgisayar') {
      const anahtar = await buBilgisayarinAnahtari({ kilitDosyasi: g.yollar.kilitDosyasi, depo: g.depo });
      if (anahtar === null) return olmadi('anahtar-yanlis');
      try {
        okuyucu = await yedegiAc(g.dosya, { tur: 'bu-bilgisayar', anahtar });
      } finally {
        anahtar.fill(0);
      }
    } else {
      okuyucu = await yedegiAc(g.dosya, { tur: g.anahtar.tur, sir: g.anahtar.sir });
    }
  } catch (hata) {
    return olmadi(acmaHatasi(hata));
  }
  if (okuyucu === null) return olmadi('anahtar-yanlis');

  try {
    asama = 'denetim';
    ilerle(0);
    let ozet: Awaited<ReturnType<typeof ilkGecis>>;
    try {
      ozet = await ilkGecis(okuyucu);
    } catch (hata) {
      return olmadi(hata instanceof BozukYedek ? 'bozuk' : acmaHatasi(hata));
    }
    asama = 'surum';
    try {
      if (okuyucu.baslik.goc > sonGocSurumu(g.yollar)) return olmadi('surum-yeni');
    } catch {
      return olmadi('kurulamadi');
    }
    asama = 'yer';
    const bosYer = await (g.bosYer ?? (() => diskBosYeri(g.yollar.veriKoku)))().catch(() => null);
    const gereken = ozet.bayt - ozet.dokum + ozet.dokum * DOKUM_KATI + YER_PAYI;
    if (bosYer !== null && bosYer < gereken) return olmadi('yer-yok');

    const ogeler: readonly Oge[] = tur === 'bu-bilgisayar' ? ['pg', 'dosyalar'] : OGELER;
    let sirlar: VeritabaniSirlari;
    if (tur === 'bu-bilgisayar') {
      try {
        ({ sirlar } = await sirlariYukleVeyaUret({
          dosya: g.yollar.sirDosyasi,
          depo: g.depo,
          kurulumTamamMi: true,
          anahtarKaliciMi: g.anahtarKaliciMi,
        }));
      } catch {
        return olmadi('kurulamadi');
      }
    } else {
      sirlar = ozet.bilgi.sirlar;
    }

    const { klasor, yeni, eski, isaret } = klasorYollari(g.yollar);
    const yan = yanYollar(g.yollar);
    let eskiyiSakla = g.eskiyiSakla;
    let hazir = false;
    let uygulanan = 0;
    try {
      asama = 'hazirlik';
      await adimda('once:hazirlik');
      await kumeyiDurdur(g.yollar);
      await artiksizOlsun(g.yollar, g.gunluk);
      // Önceki bir geri yüklemenin `eski`si duruyorsa asıl eski veri odur; onu saklama kararı bu geri yüklemeyle kalkmaz.
      const onceki = await isaretOku(isaret);
      if ((await varMi(eski)) && !(onceki.tur === 'tamam' && !onceki.kayit.eskiyiSakla)) eskiyiSakla = true;
      await sil(isaret);
      await sil(yeni);
      await fs.promises.mkdir(yeni, { recursive: true });
      await adimda('sonra:hazirlik');

      asama = 'kume';
      await adimda('once:kume');
      ilerle(0);
      await kumeKur(okuyucu, yan, sirlar);
      await adimda('sonra:kume');

      asama = 'dosyalar';
      await adimda('once:dosyalar');
      await dosyalariYaz(okuyucu, yan.dosyalarDizini, ilerle);
      await adimda('sonra:dosyalar');

      asama = 'sirlar';
      await adimda('once:sirlar');
      if (ogeler.includes('sirlar.bin')) {
        await sirlariYaz({ dosya: yan.sirDosyasi, depo: g.depo, sirlar, kilitKuruldu: true, anahtarKaliciMi: g.anahtarKaliciMi });
      }
      await adimda('sonra:sirlar');

      asama = 'kilit';
      await adimda('once:kilit');
      if (ogeler.includes('kilit.json')) {
        const kayit: KilitKaydi = {
          s: 2,
          parola: ozet.bilgi.kilit.parola,
          emanet: ozet.bilgi.kilit.emanet,
          yedek: {
            bilgisayar: await bilgisayaraSar(g.depo, okuyucu.yedekAnahtari),
            parola: okuyucu.sarimlar.parola,
            kurtarma: okuyucu.sarimlar.kurtarma,
          },
          sayac: sayaciSifirla(Date.now()),
          bostaDakika: ozet.bilgi.kilit.bostaDakika,
        };
        kilitDosyasiniYaz(yan.kilitDosyasi, kayit);
        if (kilitDosyasiniOku(yan.kilitDosyasi).tur !== 'tamam') throw new BozukYedek();
      }
      await adimda('sonra:kilit');

      asama = 'acilis';
      await adimda('once:acilis');
      const { sonuc, postgres } = await veritabaniniHazirla({ yollar: yan, sirlar });
      try {
        uygulanan = sonuc.uygulanan;
        await adimda('acilis:acik');
      } finally {
        await postgres.durdur();
      }
      await adimda('sonra:acilis');

      asama = 'indir';
      await adimda('once:indir');
      for (const oge of ogeler) await diskeIndir(path.join(yeni, oge));
      await adimda('sonra:indir');

      asama = 'hazir';
      await adimda('once:hazir');
      // Y8-4 G11: yazılamazsa geri yükleme sürer (yedek ayarı veriden önemsizdir).
      const ayar = geriYuklemeSonrasi(ayarOku(g.yollar.yedekAyari, g.gunluk), okuyucu.baslik.kurulum);
      if (!ayarYaz(g.yollar.yedekAyari, ayar)) g.gunluk.uyari('yedek-ayari-yazilamadi');
      await isaretYaz(isaret, { ogeler, eskiyiSakla, yedekTarihi: okuyucu.baslik.tarih, donus: false });
      hazir = true;
      await adimda('sonra:hazir');

      asama = 'takas';
      await takasEt(g.yollar, ogeler, adimda);
      await sil(yeni);
      await adimda('bitti');
    } catch (hata) {
      // İşaret yazıldıysa geri yükleme kesinleşmiştir: kalan yer değiştirmeyi sonraki açılış tamamlar (sonuç tamam,
      // günlükte uyarı). Yazılmadıysa yan kök bütünüyle kaldırılır.
      if (hazir) {
        const kod = hataKodu(hata);
        g.gunluk.uyari('geri-yukleme-ertelendi', {
          tur,
          asama,
          kod: typeof kod === 'string' ? kod : 'bilinmeyen',
          sureMs: sure(),
        });
        return { tamam: true };
      }
      await kumeyiDurdur(yan).catch(() => undefined);
      await sil(yeni).catch(() => undefined);
      const kalan = await fs.promises.readdir(klasor).catch(() => null);
      if (kalan !== null && kalan.length === 0) await sil(klasor).catch(() => undefined);
      return olmadi(ikinciGecisHatasi(hata));
    }

    g.gunluk.bilgi('geri-yukleme-tamam', { tur, uygulanan, dosya: ozet.dosya, bayt: ozet.bayt, sureMs: sure() });
    return { tamam: true };
  } finally {
    okuyucu.yedekAnahtari.fill(0);
  }
}
