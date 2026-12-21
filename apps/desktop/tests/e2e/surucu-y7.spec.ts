// Sanal makine sürücüsünün Y7-10 akışları (Y7-10 kartı P2, G3, G8; kabul P2-2, P2-3): `arac/vm/misafir-surucu.ps1`
// paketlenmemiş uygulamayı boş bir kökten, sanal makinedeki sırayla yürütür; adım dosyaları `arac/vm/adim-uret.ts` ile
// üretilir, her akışın sonucunu Playwright ve diskteki dosyalar doğrular. Tüm veri arayüzden girilir (G3); `sqlKos`
// okur, K-13'te de bilgisayarın saati yerine silinme tarihini ve gece işlerinin koşu kayıtlarını geri alır.
//
// Dosya açma ve kaydetme pencereleri gerçektir (taklit yok): sürücü yolu pencereye yazar, dosya testin geçici
// klasörlerinden okunur ve oraya yazılır. Yalnız `shell.openPath` taklit edilir: "Görüntüle" ve üretilen belge bu
// bilgisayarın varsayılan PDF görüntüleyicisini açmasın (açılan yol kaydedilir, dosyası denetlenir).
//
// K-11 ve K-12 (kura, Sahne Modu, tören, tutanak): gerçek internete çıkılmaz, iki aktarıcı ana süreçte sahtelenir
// (`aktariciKur`); tören saati beklenmez, `sqlKos` ile geri alınır ve sayfa yeniden yüklenir (Kura ekranı saati sorgu
// önbelleğinden okur). Tören saati alanı sürücünün `saat` adımıyla yazılır (onaylı istisna 2026-12-16).
import { test, expect, type ElectronApplication, type Page } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  ADIM_DOSYALARI,
  CIKTI_DOSYALARI,
  KURA,
  OGRENCI,
  OKUL,
  metinleriOku,
  kuraDonemi,
  rastgeleParola,
  uret,
  type IsKlasorleri,
} from '../../arac/vm/adim-uret.ts';
import { SESSIZ_ISLER } from '../../src/cekirdek/zamanlayici/isler.ts';
import { aktariciKur, type AktariciKipi } from './yardimci/aktarici.ts';
import { sqlKos } from './yardimci/sql.ts';
import { MASAUSTU_KOKU, kilitBasligi, kokuTemizle, uygulamayiAc, type AcikUygulama } from './yardimci/uygulama.ts';

const SURUCU = path.join(MASAUSTU_KOKU, 'arac', 'vm', 'misafir-surucu.ps1');
const OGRENCI_KOSULU = `first_name = '${OGRENCI.ad}' and last_name = '${OGRENCI.soyad}'`;
const BUGUN_SQL = "(now() at time zone 'Europe/Istanbul')::date";

type SurucuSonucu = { kod: number | null; cikti: string; son: string };
type AcmaKaydi = { yollar: string[] };
type Akis = ReturnType<typeof akisHazirla>;

let acik: AcikUygulama | undefined;
const silinecekler: string[] = [];

test.afterEach(async () => {
  await acik?.kapat().catch(() => undefined);
  acik = undefined;
  for (const klasor of silinecekler.splice(0)) {
    kokuTemizle(klasor);
    await fs.promises.rm(klasor, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
    expect(fs.existsSync(klasor), 'geçici klasör silindi').toBe(false);
  }
});

function geciciKlasor(onek: string): string {
  const klasor = fs.mkdtempSync(path.join(os.tmpdir(), onek));
  silinecekler.push(klasor);
  return klasor;
}

function surucuyuKos(adimDosyasi: string, surecNo: number, ek: string[] = []): Promise<SurucuSonucu> {
  return new Promise((coz, reddet) => {
    const surec = spawn(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', SURUCU, '-AdimDosyasi', adimDosyasi, '-SurecNo', String(surecNo), ...ek],
      { windowsHide: true },
    );
    let cikti = '';
    surec.stdout.on('data', (parca: Buffer) => void (cikti += parca.toString('utf8')));
    surec.stderr.on('data', (parca: Buffer) => void (cikti += parca.toString('utf8')));
    surec.on('error', reddet);
    surec.on('close', (kod) => {
      const satirlar = cikti.split(/\r?\n/).filter((s) => s.trim() !== '');
      coz({ kod, cikti, son: satirlar.at(-1) ?? '' });
    });
  });
}

function acikUygulama(): AcikUygulama {
  if (acik === undefined) throw new Error('uygulama açık değil');
  return acik;
}

function surecNo(a: AcikUygulama): number {
  const pid = a.uygulama.process().pid;
  if (pid === undefined) throw new Error('Electron süreç numarası yok');
  return pid;
}

/** Ana süreçte yalnız `shell.openPath`i taklit eder; açılan yollar `globalThis` üstündeki test kaydına yazılır. */
async function acmaTaklidi(uygulama: ElectronApplication): Promise<void> {
  await uygulama.evaluate(({ shell }) => {
    const kayit: AcmaKaydi = { yollar: [] };
    (globalThis as unknown as { __ilkadimAcma?: AcmaKaydi }).__ilkadimAcma = kayit;
    (shell as unknown as Record<string, unknown>).openPath = (yol: unknown): Promise<string> => {
      kayit.yollar.push(String(yol));
      return Promise.resolve('');
    };
  });
}

function acilanYollar(): Promise<string[]> {
  return acikUygulama().uygulama.evaluate(
    () => (globalThis as unknown as { __ilkadimAcma?: AcmaKaydi }).__ilkadimAcma?.yollar ?? [],
  );
}

/** Klasördeki (alt klasörler dahil) dosya sayısı; klasör yoksa 0. */
function dosyaSayisi(klasor: string): number {
  if (!fs.existsSync(klasor)) return 0;
  return fs.readdirSync(klasor, { recursive: true, withFileTypes: true }).filter((g) => g.isFile()).length;
}

function pdfMi(dosya: string): boolean {
  const icerik = fs.readFileSync(dosya);
  return icerik.subarray(0, 5).toString('latin1') === '%PDF-' && icerik.subarray(-8).toString('latin1').includes('%%EOF');
}

/** Bir akışın ortak düzeni: boş kök, adım ve çıktı klasörleri, rastgele parola, sürücü koşucusu. */
function akisHazirla(onek: string) {
  const kok = geciciKlasor(`ilkadim-e2e-${onek}-`);
  const girdi = geciciKlasor('ilkadim-e2e-adim-');
  const cikti = geciciKlasor('ilkadim-e2e-cikti-');
  const klasorler: IsKlasorleri = { girdi, cikti };
  const parola = rastgeleParola();
  // Uygulama disk kipi `kapali` ile açılır: şerit adımları o nedenin metnini bekler (sanal makine `etkin-degil`).
  expect(uret(girdi, { parola, seritNedeni: 'kapali', klasorler })).toBe(`ADIM_OK dosya=${Object.keys(ADIM_DOSYALARI).length}`);
  const ciktilar: string[] = [];
  const olcumler: { dosya: string; adim: number; sureMs: number }[] = [];
  const kos = async (anahtar: keyof typeof ADIM_DOSYALARI, ek: string[] = []): Promise<void> => {
    const dosya = ADIM_DOSYALARI[anahtar];
    const adimSayisi = (JSON.parse(fs.readFileSync(path.join(girdi, dosya), 'utf8')) as unknown[]).length;
    const basla = Date.now();
    const sonuc = await surucuyuKos(path.join(girdi, dosya), surecNo(acikUygulama()), ek);
    ciktilar.push(sonuc.cikti);
    olcumler.push({ dosya, adim: adimSayisi, sureMs: Date.now() - basla });
    expect(sonuc.son, `${dosya} (${Date.now() - basla} ms)\n${sonuc.cikti}`).toBe(`SURUCU_OK adim=${adimSayisi}`);
  };
  return { kok, girdi, cikti, parola, ciktilar, olcumler, kos };
}

function sql(metin: string): Promise<string> {
  const a = acikUygulama();
  return sqlKos(a.uygulama, a.veriKoku, metin);
}

const sayi = async (metin: string): Promise<number> => Number(await sql(metin));

/** Boş kökü açar ve ilk açılışı (sihirbaz, parola, kurtarma anahtarı, yedek klasörü "Şimdilik geç") sürücüyle yürütür; panelde biter. */
async function ilkAcilis(a: Akis): Promise<Page> {
  acik = await uygulamayiAc({ veriKoku: a.kok, diskSifreleme: 'kapali' });
  await a.kos('ilkAcilis');
  await expect(acik.sayfa.locator('main#icerik h1').first()).toHaveText(metinleriOku().panelBasligi);
  await acmaTaklidi(acik.uygulama);
  return acik.sayfa;
}

/** Sürücü kaynağında `PostMessage` geçen satırlar: tanımı `IlkAdimSaatAlani`, kullanımı `Saat-Yaz` ve `Kimlikle-Bas` içinde. */
function postMessageSatirlari(kaynak: string): string[] {
  return kaynak.split('\n').filter((satir) => satir.includes('PostMessage'));
}

function testSonu(a: Akis): void {
  // G8: parola yalnız adım dosyalarında; sürücü çıktısında yok. Sürücüde tuş ya da fare benzetimi yok; iki onaylı istisna:
  // saat adımının uygulamanın kendi çizim penceresine gönderdiği WM_CHAR iletileri (2026-12-16) ve kurucunun / kaldırıcının
  // kendi penceresindeki düğmeye gönderilen WM_COMMAND iletisi (2026-12-18; `ileti` ve `kimlik-bas` adımları). İletiler bu
  // bilgisayarın klavyesine ya da faresine gitmez.
  for (const cikti of a.ciktilar) expect(cikti.includes(a.parola)).toBe(false);
  const kaynak = fs.readFileSync(SURUCU, 'utf8');
  expect(kaynak).not.toMatch(/SendInput|SendKeys|mouse_event|SetCursorPos|keybd_event/);
  const saatYaz = /\nfunction Saat-Yaz\([\s\S]*?\n\}\n/.exec(kaynak)?.[0] ?? '';
  const saatSinifi = /public static class IlkAdimSaatAlani \{[\s\S]*?\n\}\n/.exec(kaynak)?.[0] ?? '';
  const kimlikleBas = /\nfunction Kimlikle-Bas\([\s\S]*?\n\}\n/.exec(kaynak)?.[0] ?? '';
  const postMessage = postMessageSatirlari(kaynak);
  expect(postMessage).toHaveLength(3);
  for (const satir of postMessage) {
    expect(saatYaz.includes(satir) || saatSinifi.includes(satir) || kimlikleBas.includes(satir), satir).toBe(true);
  }
  expect(postMessageSatirlari(saatYaz).join('\n')).toContain('0x0102');
  // WM_COMMAND istisnası: Kimlikle-Bas'ta tek PostMessage, ileti türü yalnız $WmCommand (0x0111).
  const komut = postMessageSatirlari(kimlikleBas);
  expect(komut).toHaveLength(1);
  expect(komut[0]).toMatch(/::PostMessage\(\$ust, \$WmCommand, /);
  expect(kaynak).toMatch(/^\$WmCommand = 0x0111$/m);
  // Kimlikle-Bas'ı yalnız `ileti` (Ileti-Yurut) ve `kimlik-bas` adımları çağırır.
  const ileti = /\nfunction Ileti-Yurut\([\s\S]*?\n\}\n/.exec(kaynak)?.[0] ?? '';
  const dalBasi = kaynak.indexOf("'kimlik-bas' {");
  const kimlikBasDali = dalBasi < 0 ? '' : kaynak.slice(dalBasi, kaynak.indexOf('\n            }', dalBasi));
  const cagrilar = kaynak.split('\n').filter((satir) => /Kimlikle-Bas\s+\$/.test(satir) && !satir.trim().startsWith('#'));
  expect(cagrilar).toHaveLength(2);
  expect(cagrilar.filter((satir) => ileti.includes(satir))).toHaveLength(1);
  expect(cagrilar.filter((satir) => kimlikBasDali.includes(satir))).toHaveLength(1);
  console.log(`surucu-y7 olcum: ${JSON.stringify(a.olcumler)}`);
}

/**
 * Tören saatini `dakika` önceye alır ve sayfayı yeniden yükler (Kura ekranı saati sorgu önbelleğinden okur); bilgisayarın
 * saati değişmez.
 */
async function torenSaatiGeriye(dakika: number): Promise<void> {
  await sql(`update public.lotteries set ceremony_at = now() - interval '${dakika} minutes';`);
  const sayfa = acikUygulama().sayfa;
  await sayfa.reload();
  await expect(sayfa.locator('main#icerik h1').first()).toBeVisible({ timeout: 60_000 });
}

/**
 * Açık uygulamayı köprüden kilitler (sanal makinede boşta kilidin karşılığı; süre ayarı ya da test kapısı yok) ve kilidi
 * sürücüyle açar (kilit-ac-yerinde): kilitlenmeden önceki sayfaya dönülür, ikinci pencere kalmaz.
 */
async function kilitleVeYerindeAc(a: Akis): Promise<void> {
  const { sayfa, uygulama } = acikUygulama();
  const onceki = sayfa.url();
  await sayfa.evaluate(() => {
    void (window as unknown as { ilkadim: { kilitle(): Promise<void> } }).ilkadim.kilitle();
  });
  await expect(kilitBasligi(sayfa)).toBeVisible({ timeout: 60_000 });
  await a.kos('kilitAcYerinde');
  await expect(sayfa).toHaveURL(onceki);
  expect(uygulama.windows()).toHaveLength(1);
}

type AnaPencereKaydi = { kucukGoruldu: boolean; zamanlayici?: ReturnType<typeof setInterval> };

/** Ana pencerenin sınırlarını döndürür ve tören boyunca küçültülüp küçültülmediğini ana süreçte kaydetmeye başlar. */
function anaPencereyiIzle(): Promise<{ x: number; y: number; width: number; height: number }> {
  return acikUygulama().uygulama.evaluate(({ BrowserWindow }) => {
    const ana = BrowserWindow.getAllWindows().find((p) => !p.webContents.getURL().includes('/lottery/sahne/'));
    if (ana === undefined) throw new Error('ana pencere yok');
    const kayit: AnaPencereKaydi = { kucukGoruldu: false };
    kayit.zamanlayici = setInterval(() => {
      if (ana.isMinimized()) kayit.kucukGoruldu = true;
    }, 100);
    (globalThis as unknown as { __ilkadimAna?: AnaPencereKaydi }).__ilkadimAna = kayit;
    return ana.getNormalBounds();
  });
}

/** İzlemeyi durdurur; ana pencerenin şimdiki durumunu ve izleme boyunca küçük görülüp görülmediğini döndürür. */
function anaPencereIzlemeSonu(): Promise<{ kucukGoruldu: boolean; kucuk: boolean; sinirlar: { x: number; y: number; width: number; height: number } }> {
  return acikUygulama().uygulama.evaluate(({ BrowserWindow }) => {
    const kayit = (globalThis as unknown as { __ilkadimAna?: AnaPencereKaydi }).__ilkadimAna;
    if (kayit === undefined) throw new Error('izleme yok');
    clearInterval(kayit.zamanlayici);
    const ana = BrowserWindow.getAllWindows().find((p) => !p.webContents.getURL().includes('/lottery/sahne/'));
    if (ana === undefined) throw new Error('ana pencere yok');
    return { kucukGoruldu: kayit.kucukGoruldu, kucuk: ana.isMinimized(), sinirlar: ana.getBounds() };
  });
}

const kuraDurumu = (): Promise<string> => sql("select status || '|' || coalesce(beacon_mode, '') from public.lotteries;");

/** kura-kur: sınıf, başvuru, kura, doğrulama ve kilit arayüzden; tören saati kilitlenme anından en az 10 dk sonra. */
async function kuraKur(a: Akis, kip: AktariciKipi): Promise<{ payiSn: number }> {
  await aktariciKur(acikUygulama().uygulama, kip);
  const donem = kuraDonemi(new Date());
  const yazildi = Date.now();
  await a.kos('kuraKur');
  expect(await sayi(`select count(*) from public.classes where name = '${KURA.sinif}' and academic_year = '${donem}';`)).toBe(1);
  expect(await sql(`select child_first_name || '|' || period from public.applications;`)).toBe(`${KURA.aday}|${donem}`);
  expect(await sql('select title || \'|\' || period || \'|\' || status from public.lotteries;')).toBe(`${KURA.baslik}|${donem}|locked`);
  // Basılan "Grubu Sil" düğmeleri şablonun öbür üç grubununki: yalnız 5 yaş grubu, kuranın sınıfıyla.
  expect(
    await sql(`select string_agg((g->>'key') || ':' || jsonb_array_length(g->'class_ids'), ',')
      from public.lotteries, jsonb_array_elements(criteria->'age_groups') g;`),
  ).toBe('bes_yas:1');
  // Saat alanı adımın koştuğu andan KURA.torenDk dakika sonrası, dakikaya yukarı yuvarlanır.
  const toren = Number(await sql('select extract(epoch from ceremony_at) * 1000 from public.lotteries;'));
  expect(toren - yazildi).toBeGreaterThanOrEqual(KURA.torenDk * 60_000);
  expect(toren - yazildi).toBeLessThanOrEqual((KURA.torenDk + 1) * 60_000 + (Date.now() - yazildi));
  const payiSn = Number(
    await sql(`select round(extract(epoch from l.ceremony_at - e.created_at) - 600) from public.lotteries l
      join public.lottery_events e on e.lottery_id = l.id and e.kind = 'locked';`),
  );
  expect(payiSn, 'kilitleme tören saatinden en az 10 dk önce').toBeGreaterThan(0);
  return { payiSn };
}

test('K-10 — öğrenci, fotoğraf, evrak, görüntüleme, PDF üretme, liste PDF, fotoğraf silme ve tanılama sürücüyle', async () => {
  test.setTimeout(30 * 60_000);
  const a = akisHazirla('k10');
  const sayfa = await ilkAcilis(a);
  const dosyalar = path.join(a.kok, 'dosyalar');
  const belgeKlasoru = path.join(dosyalar, 'documents');
  const fotoKlasoru = path.join(dosyalar, 'child-photos');

  // ogrenci-kur: öğrenci ve velisi arayüzden; kayıt sonrası öğrencinin sayfası.
  await a.kos('ogrenciKur');
  expect(await sayi(`select count(*) from public.children where ${OGRENCI_KOSULU} and deleted_at is null;`)).toBe(1);
  expect(
    await sql(`select c.birth_date || '|' || g.full_name || '|' || cg.is_legal_representative from public.children c
      join public.child_guardians cg on cg.child_id = c.id join public.guardians g on g.id = cg.guardian_id
      where c.${OGRENCI_KOSULU};`),
  ).toBe(`2022-03-15|${OGRENCI.veli}|true`);
  const cocuk = await sql(`select id from public.children where ${OGRENCI_KOSULU};`);
  await expect(sayfa).toHaveURL(new RegExp(`/children/${cocuk}$`));

  // dosya-yukle: gerçek açma penceresi; fotoğraf ve ilk yüklenebilir evrak (ayrıntıdaki ilk "Yükle" düğmesi).
  await a.kos('dosyaYukle');
  const ilkWidget = await sayfa
    .locator('main#icerik [data-testid^="evrak-widget-"]')
    .filter({ visible: true })
    .first()
    .getAttribute('data-testid');
  expect(
    await sql(`select string_agg(doc_type, ',') from public.child_documents where child_id = '${cocuk}' and file_path is not null;`),
    'basılan "Yükle" ayrıntıdaki ilk evrakınki',
  ).toBe(ilkWidget?.replace('evrak-widget-', ''));
  expect(await sayi(`select count(*) from public.children where id = '${cocuk}' and photo_url is not null;`)).toBe(1);
  expect(dosyaSayisi(belgeKlasoru)).toBe(1);
  expect(dosyaSayisi(fotoKlasoru)).toBe(1);

  // dosya-ac: "Görüntüle" yüklenen kopyayı açar (shell.openPath taklitli).
  await a.kos('dosyaAc');
  await expect.poll(async () => (await acilanYollar()).length, { timeout: 30_000 }).toBe(1);
  const [goruntulenen] = await acilanYollar();
  expect(fs.readFileSync(goruntulenen).subarray(0, 5).toString('latin1')).toBe('%PDF-');

  // pdf-uret: Evraklar sekmesinde ilk form PDF olarak üretilir; Üretilen Belgeler listesinden açılır.
  const uretimOncesi = dosyaSayisi(dosyalar);
  await a.kos('pdfUret');
  expect(await sayi(`select count(*) from public.generated_documents where child_id = '${cocuk}';`)).toBe(1);
  await expect(sayfa.getByRole('dialog')).toHaveCount(0);
  expect(dosyaSayisi(dosyalar), 'üretilen belge diskte').toBe(uretimOncesi + 1);
  await expect.poll(async () => (await acilanYollar()).length, { timeout: 30_000 }).toBe(2);
  expect(pdfMi((await acilanYollar())[1]), 'üretilen belge PDF').toBe(true);

  // pdf-kaydet: gerçek kaydetme penceresi; liste.pdf çıktı klasöründe. -TurSayim kayda metinSayisi ekler.
  const sayimKaydi = path.join(a.cikti, 'tur-sayim.json');
  await a.kos('pdfKaydet', ['-TurCikti', sayimKaydi, '-TurSayim']);
  expect(pdfMi(path.join(a.cikti, CIKTI_DOSYALARI.liste)), 'liste.pdf').toBe(true);
  const sayimli = JSON.parse(fs.readFileSync(sayimKaydi, 'utf8')) as Record<string, unknown>[];
  expect(sayimli.map((k) => Object.keys(k).sort())).toEqual([['adres', 'baslik', 'hataDurumu', 'metinSayisi']]);
  expect(sayimli[0]).toMatchObject({ adres: '/children', hataDurumu: false });
  expect(Number.isInteger(sayimli[0].metinSayisi) && (sayimli[0].metinSayisi as number) > 0).toBe(true);

  // dosya-sil: fotoğraf kaldırılır, düğme ekrandan kalkar (adım dosyası); fotoğrafın dosyası diskten gider, öbür
  // dosyalar değişmez (kart K-10, onaylı 2026-12-16).
  const silmeOncesi = dosyaSayisi(dosyalar);
  const belgelerSilmeOncesi = dosyaSayisi(belgeKlasoru);
  await a.kos('dosyaSil');
  expect(await sayi(`select count(*) from public.children where id = '${cocuk}' and photo_url is null;`)).toBe(1);
  expect(dosyaSayisi(fotoKlasoru), 'kaldırılan fotoğrafın dosyası diskte değil').toBe(0);
  expect(dosyaSayisi(belgeKlasoru), 'evrak dosyaları değişmedi').toBe(belgelerSilmeOncesi);
  expect(dosyaSayisi(dosyalar), 'toplamda tam bir dosya eksildi').toBe(silmeOncesi - 1);

  // tanilama: Profilim'den gerçek kaydetme penceresi; -TurSayim olmadan tur kaydı üç alandır.
  const turKaydi = path.join(a.cikti, 'tur.json');
  await a.kos('tanilama', ['-TurCikti', turKaydi]);
  const tanilama = fs.readFileSync(path.join(a.cikti, CIKTI_DOSYALARI.tanilama), 'utf8');
  expect(tanilama.length).toBeGreaterThan(0);
  for (const kisisel of [a.parola, OKUL.ad, OGRENCI.ad, OGRENCI.veli, OGRENCI.telefon]) expect(tanilama.includes(kisisel)).toBe(false);
  const turlar = JSON.parse(fs.readFileSync(turKaydi, 'utf8')) as Record<string, unknown>[];
  expect(turlar.map((k) => Object.keys(k).sort())).toEqual([
    ['adres', 'baslik', 'hataDurumu'],
    ['adres', 'baslik', 'hataDurumu'],
  ]);
  testSonu(a);
});

test('K-13 — en kısa saklama süresi, arşiv, süre dolunca açılışta bekleyen imha ve ekrandan onay sürücüyle', async () => {
  test.setTimeout(30 * 60_000);
  const a = akisHazirla('k13');
  await ilkAcilis(a);
  const belgeKlasoru = path.join(a.kok, 'dosyalar', 'documents');
  const fotoKlasoru = path.join(a.kok, 'dosyalar', 'child-photos');

  await a.kos('ogrenciKur');
  await a.kos('dosyaYukle');
  const cocuk = await sql(`select id from public.children where ${OGRENCI_KOSULU};`);
  await a.kos('saklamaKur');
  // Basılan "Kaydet" saklama süresininki: süre 1 ay; öğrenci arşivde.
  expect(await sql("select retention_months from public.retention_policies where data_category = 'ayrilan_cocuk';")).toBe('1');
  expect(await sayi(`select count(*) from public.children where id = '${cocuk}' and deleted_at is not null;`)).toBe(1);

  // Bugünün gece işleri koşmuş olana dek beklenir; sonra silinme tarihi süre + 1 ay geri, koşu kayıtları üç gün geri
  // alınır (bilgisayarın saati değişmez). Program sürücüyle kapatılır ve kilit ekranında yeniden açılır.
  const bugunku = (): Promise<number[]> =>
    sql(`select json_agg((select count(*) from cron.job_run_details d where d.jobid = j.jobid and d.status = 'succeeded'
      and (d.start_time at time zone 'Europe/Istanbul')::date = ${BUGUN_SQL}) order by j.jobname)
      from cron.job j where j.jobname in (${SESSIZ_ISLER.map((s) => `'${s.ad}'`).join(', ')});`).then(
      (s) => JSON.parse(s) as number[],
    );
  await expect.poll(bugunku, { timeout: 60_000 }).toEqual(SESSIZ_ISLER.map(() => 1));
  await sql(`update public.children set deleted_at = now() - interval '2 months' where id = '${cocuk}';
    update cron.job_run_details set start_time = start_time - interval '3 days', end_time = end_time - interval '3 days';`);
  const ilkSurec = acikUygulama().uygulama.process();
  await a.kos('kapat');
  await expect.poll(() => ilkSurec.exitCode !== null, { timeout: 60_000 }).toBe(true);
  await acikUygulama().kapat();
  acik = undefined;

  acik = await uygulamayiAc({ veriKoku: a.kok, kilit: 'birak', diskSifreleme: 'kapali' });
  await expect(kilitBasligi(acik.sayfa)).toBeVisible({ timeout: 180_000 });
  await a.kos('kilitAc');
  expect(dosyaSayisi(belgeKlasoru), 'onaydan önce evrak diskte').toBe(1);
  expect(dosyaSayisi(fotoKlasoru), 'onaydan önce fotoğraf diskte').toBe(1);

  await a.kos('imhaOnay');
  expect(await sayi(`select count(*) from public.children where id = '${cocuk}';`)).toBe(0);
  expect(dosyaSayisi(belgeKlasoru), 'onaydan sonra evrak diskte değil').toBe(0);
  expect(dosyaSayisi(fotoKlasoru), 'onaydan sonra fotoğraf diskte değil').toBe(0);
  testSonu(a);
});

test('K-11 — kura, Sahne Modu ikinci pencerede, dış rastgelelikle tören, Sahne sonucu ve tutanak sürücüyle', async () => {
  test.setTimeout(30 * 60_000);
  const a = akisHazirla('k11');
  await ilkAcilis(a);
  const { payiSn } = await kuraKur(a, 'tutarli');
  // Sanal makinede tören beklenirken boşta kilit gelir; Sahne kilit açıldıktan sonra açılır.
  await kilitleVeYerindeAc(a);

  await a.kos('sahneAc');
  const { uygulama } = acikUygulama();
  expect(uygulama.windows()).toHaveLength(2);
  const kuraKimligi = await sql('select id from public.lotteries;');
  const sahne = uygulama.windows().find((p) => new URL(p.url()).pathname === `/lottery/sahne/${kuraKimligi}`);
  expect(sahne, 'Sahne ikinci pencerede kuranın adresinde').toBeDefined();

  await torenSaatiGeriye(1);
  // Tören boyunca ana pencere küçültülür (`kucult`), Sahne'nin adımları geçer; `geri` ana pencereyi eski sınırlarına
  // getirir, kalan adımlar ana pencerede sürer. Örtülü Sahne burada ölçülemez (Playwright örtülmeyi kapatan anahtarlarla
  // açar); o durum yalnız sanal makinede ölçülür.
  const anaSinirlar = await anaPencereyiIzle();
  await a.kos('torenCevrimici');
  const anaSon = await anaPencereIzlemeSonu();
  expect(anaSon.kucukGoruldu, 'tören boyunca ana pencere küçüktü').toBe(true);
  expect(anaSon.kucuk, 'ana pencere geri geldi').toBe(false);
  expect(anaSon.sinirlar).toEqual(anaSinirlar);
  expect(await kuraDurumu()).toBe('drawn|drand');
  await expect(sahne!.getByRole('heading', { level: 2, name: 'Sonuçlar', exact: true })).toBeVisible();

  await a.kos('tutanak');
  expect(pdfMi(path.join(a.cikti, CIKTI_DOSYALARI.tutanak)), 'tutanak.pdf').toBe(true);
  expect(await kuraDurumu()).toBe('approved|drand');
  console.log(`surucu-y7 kura payi: kilitleme tören saatinden ${payiSn} sn fazla önce (alt sınır 10 dk)`);
  testSonu(a);
});

test('K-12 — dış kaynak yokken tören "ulaşılamadı" der ve kura kilitli kalır; 10 dk sonra salon girişiyle çekim ve tutanak', async () => {
  test.setTimeout(30 * 60_000);
  const a = akisHazirla('k12');
  await ilkAcilis(a);
  const { payiSn } = await kuraKur(a, 'dusuk');

  await torenSaatiGeriye(1);
  await a.kos('torenCevrimdisi');
  expect(await kuraDurumu()).toBe('locked|');

  await torenSaatiGeriye(11);
  // Sanal makinede misafirin saati ileri alınınca boşta kilit gelir; kilitli kura ve salon yolu kilitten sonra ölçülür.
  await kilitleVeYerindeAc(a);
  await a.kos('torenSalon');
  expect(await kuraDurumu()).toBe('drawn|salon');
  expect(await sql('select salon_entropy from public.lotteries;')).toBe(KURA.salonSayisi);

  await a.kos('tutanak');
  expect(pdfMi(path.join(a.cikti, CIKTI_DOSYALARI.tutanak)), 'tutanak.pdf').toBe(true);
  expect(await kuraDurumu()).toBe('approved|salon');
  console.log(`surucu-y7 kura payi: kilitleme tören saatinden ${payiSn} sn fazla önce (alt sınır 10 dk)`);
  testSonu(a);
});
