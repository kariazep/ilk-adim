// Zamanlayıcı ve bekleyen imha pencere testleri (Y7-3 kartı P4, Z-1 – Z-5). Her konu kendi tohumlu kökünde koşar
// (Z-1 ile Z-4 aynı kökü paylaşır); kökler `os.tmpdir()` altında açılır ve dosya sonunda silinir.
//
// G16: bilgisayarın ve programın saati DEĞİŞTİRİLMEZ; veri geriye alınır (koşu kayıtlarının `start_time`ı, öğrencinin
// silinme tarihi, karar kaydı). SQL, `sqlKos` ile uygulama açıkken koşar; etkisi uygulama kapatılıp yeniden açılınca
// ölçülür.
//
// Ağustos dalı: devamsızlık kuralının eşiği 1 güne çekilir ve "Can"a bugünün devamsızlığı eklenir; tarama 1 Eylül –
// 31 Temmuz arasında her gün tam 1 uyarı üretir. Ağustosta (İstanbul ayı 8) ÜRETEMEZ: `egitim_yili` ağustosta yeni
// öğretim yılına geçer, sayım ise o yılın 1 Eylül'ünden bugüne dek yapılır; aralık boştur. Bu yüzden Z-1 ağustosta 0
// uyarı bekler, Z-4 ise uyarı satırını SQL ile kendisi ekler.
//
// Her testin sonunda günlük süzülür (P4-9): zamanlayıcı ve imha satırlarında yalnız iş adı, sayı, süre, adım ve durum
// bulunur. Öğrenci adı, dosya yolu, nesne kimliği ve parola test çıktısına yazılmaz.
import { test, expect, type ElectronApplication, type Page } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { ImhaDurumu, ImhaOnaySonucu, ImhaSayilari } from '../../../../packages/shared/src/masaustu-kopru.js';
import { IMHA_ISLERI } from '../../src/cekirdek/zamanlayici/imha.ts';
import { SESSIZ_ISLER } from '../../src/cekirdek/zamanlayici/isler.ts';
import { pdfOzetle, TURKCE_HARFLER } from '../yardimci/pdf-denetim.ts';
import { sqlKos } from './yardimci/sql.ts';
import {
  dosyaSec,
  kilidiAc,
  kilitBasligi,
  kokuTemizle,
  pdfUret,
  pngUret,
  sablonuKopyala,
  taklitKaydi,
  taklitKur,
  uygulamayiAc,
  type AcikUygulama,
  type DiskSifrelemeKipi,
  type SecilenDosya,
} from './yardimci/uygulama.ts';

const KOKEN = 'app://ilkadim';
const KOK_ONEKI = 'ilkadim-e2e-zaman-';
const ELIF = { ad: 'Elif', soyad: 'Demir' };
const CAN = { ad: 'Can', soyad: 'Yılmaz' };
const ELIF_KOSULU = `first_name = '${ELIF.ad}' and last_name = '${ELIF.soyad}'`;
const CAN_KOSULU = `first_name = '${CAN.ad}' and last_name = '${CAN.soyad}'`;
const ASI_KARTI = 'asi-karti';
const BUGUN_SQL = "(now() at time zone 'Europe/Istanbul')::date";
const BIR_OGRENCI: ImhaSayilari = { ayrilanCocuk: 1, islemKaydi: 0, kuraBasvurusu: 0 };

// Metinler apps/web ile birebir: MASAUSTU_METIN.imha (features/masaustu/messages.ts), PRIVACY_METIN.erisimKayitlari,
// AUDIT_ISLEM_ETIKETLERI, DOCUMENTS_METIN, ATTENDANCE_ALERT_METIN (features/<x>/messages.ts).
const M = {
  seritEtiketi: 'Bekleyen imha uyarısı',
  serit: (n: number) => `Saklama süresi dolan ${n} kayıt var. Silinmeleri için onayınız gerekiyor.`,
  incele: 'İncele',
  ertele: '30 gün sonra hatırlat',
  ertelendi: '30 gün sonra yeniden hatırlatılacak.',
  kartBaslik: 'Bekleyen imha',
  bos: 'Süresi dolan kayıt yok.',
  onayaGec: 'Gözden geçir ve onayla',
  pencereBaslik: 'Bekleyen imha — onaylıyor musunuz?',
  onayla: 'Onayla ve sil',
  silindi: (n: number) => `${n} kayıt silindi.`,
  erisimKayitlari: 'İşlem ve Erişim Kayıtları',
  imhaOnaylandi: 'İmha onaylandı',
  sistem: 'Sistem',
  evrakAc: (isim: string) => `${isim} için evrak ayrıntılarını aç`,
  evrakYuklendi: 'Dosya yüklendi.',
  yaziUret: 'Yazıyı üret',
  yaziUretildi: 'Yazı üretildi.',
  yaziIndir: 'Yazıyı indir',
} as const;

type Kopru = {
  imhaDurumu(): Promise<ImhaDurumu>;
  imhaOnayla(beklenen: ImhaSayilari): Promise<ImhaOnaySonucu>;
  imhaErtele(): Promise<boolean>;
};
type Gunluk = { z: string; d: string; o: string; a?: Record<string, unknown> };

const kokler: string[] = [];
let acik: AcikUygulama | undefined;

test.describe.configure({ mode: 'serial' });

test.afterEach(async () => {
  await kapat();
});

test.afterAll(async () => {
  for (const kok of kokler) {
    kokuTemizle(kok);
    await fs.promises.rm(kok, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  }
});

async function kokKur(): Promise<string> {
  const kok = await fs.promises.mkdtemp(path.join(os.tmpdir(), KOK_ONEKI));
  kokler.push(kok);
  await fs.promises.rm(kok, { recursive: true, force: true });
  await sablonuKopyala(kok, 'tohumlu');
  return kok;
}

async function kapat(): Promise<void> {
  if (acik === undefined) return;
  await taklitKur(acik.uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1 }).catch(() => undefined);
  await acik.kapat();
  acik = undefined;
}

/** Açık pencereyi kapatır ve kökü yeniden açar. `kilit: 'birak'` kilit ekranında kalır. */
async function ac(
  kok: string,
  secenek: { kilit?: 'ac' | 'birak'; disk?: DiskSifrelemeKipi } = {},
): Promise<{ uygulama: ElectronApplication; sayfa: Page }> {
  await kapat();
  acik = await uygulamayiAc({ veriKoku: kok, kilit: secenek.kilit, diskSifreleme: secenek.disk });
  const { uygulama, sayfa } = acik;
  if (secenek.kilit === 'birak') await expect(kilitBasligi(sayfa)).toBeVisible({ timeout: 120_000 });
  else await expect(icerik(sayfa).locator('h1').first()).toBeVisible({ timeout: 60_000 });
  await taklitKur(uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1 });
  return { uygulama, sayfa };
}

/** Açık kökte SQL. */
function sql(metin: string): Promise<string> {
  if (acik === undefined) throw new Error('uygulama açık değil');
  return sqlKos(acik.uygulama, acik.veriKoku, metin);
}

const sayi = async (metin: string): Promise<number> => Number(await sql(metin));

function icerik(sayfa: Page) {
  return sayfa.locator('main#icerik');
}

function toast(sayfa: Page, metin: string) {
  return sayfa.locator('[data-sonner-toast]').filter({ hasText: metin });
}

function serit(sayfa: Page) {
  return sayfa.getByRole('status', { name: M.seritEtiketi, exact: true });
}

async function gezin(sayfa: Page, yol: string): Promise<void> {
  await sayfa.goto(`${KOKEN}${yol}`);
  await expect(icerik(sayfa).locator('h1').first()).toBeVisible({ timeout: 30_000 });
}

// --- koşu kayıtları -----------------------------------------------------------------------------------------------

/** Sessiz işlerin bugünkü (İstanbul günü) ve toplam başarılı kayıt sayısı: `ad` → [bugün, toplam]. */
async function kosuSayilari(): Promise<Record<string, [number, number]>> {
  const cikti = await sql(`select json_object_agg(j.jobname, json_build_array(
      (select count(*) from cron.job_run_details d where d.jobid = j.jobid and d.status = 'succeeded'
        and (d.start_time at time zone 'Europe/Istanbul')::date = ${BUGUN_SQL}),
      (select count(*) from cron.job_run_details d where d.jobid = j.jobid and d.status = 'succeeded')))
    from cron.job j where j.jobname in (${SESSIZ_ISLER.map((i) => `'${i.ad}'`).join(', ')});`);
  return JSON.parse(cikti) as Record<string, [number, number]>;
}

const herIs = (deger: [number, number]): Record<string, [number, number]> =>
  Object.fromEntries(SESSIZ_ISLER.map((i) => [i.ad, deger]));

/** Üç sessiz iş bugün koşmuş olana dek bekler. */
async function bugununIsleriniBekle(): Promise<void> {
  await expect
    .poll(async () => Object.values(await kosuSayilari()).map(([bugun]) => bugun), { timeout: 60_000 })
    .toEqual(SESSIZ_ISLER.map(() => 1));
}

/** Bugünün kayıtlarını üç gün geri alır: program üç gündür açılmamış gibi olur. */
const KOSULARI_GERI_AL = `update cron.job_run_details
  set start_time = start_time - interval '3 days', end_time = end_time - interval '3 days';`;

// --- imha ---------------------------------------------------------------------------------------------------------

function koprudenSor(sayfa: Page, beklenen: ImhaSayilari): Promise<[ImhaDurumu, ImhaOnaySonucu, boolean]> {
  return sayfa.evaluate(async (b) => {
    const { ilkadim } = window as unknown as { ilkadim: Kopru };
    return [await ilkadim.imhaDurumu(), await ilkadim.imhaOnayla(b), await ilkadim.imhaErtele()];
  }, beklenen);
}

function imhaDurumu(sayfa: Page): Promise<ImhaDurumu> {
  return sayfa.evaluate(() => (window as unknown as { ilkadim: Kopru }).ilkadim.imhaDurumu());
}

/** "Elif"in evrak satırından dosya yükler; diskteki dosyanın yolunu ve öğrencinin kimliğini döndürür. */
async function belgeYukle(
  sayfa: Page,
  kok: string,
  evrakTuru: string,
  dosya: SecilenDosya,
): Promise<{ cocuk: string; diskYolu: string }> {
  await gezin(sayfa, '/documents');
  await icerik(sayfa)
    .getByRole('button', { name: M.evrakAc(`${ELIF.ad} ${ELIF.soyad}`), exact: true })
    .filter({ visible: true })
    .first()
    .click();
  const alan = icerik(sayfa).getByTestId(`evrak-widget-${evrakTuru}`);
  await expect(alan).toBeVisible({ timeout: 30_000 });
  await dosyaSec(alan.getByRole('button'), dosya);
  await expect(toast(sayfa, M.evrakYuklendi)).toBeVisible({ timeout: 30_000 });
  const [cocuk, nesne] = (
    await sql(`select c.id || '|' || o.id from public.children c
      join public.child_documents d on d.child_id = c.id and d.doc_type = '${evrakTuru}'
      join storage.objects o on o.bucket_id = 'documents' and o.name = d.file_path where c.${ELIF_KOSULU};`)
  ).split('|');
  const diskYolu = path.join(kok, 'dosyalar', 'documents', nesne.slice(0, 2), nesne);
  expect(fs.existsSync(diskYolu), 'yüklenen belge diskte').toBe(true);
  return { cocuk, diskYolu };
}

/** Öğrenciyi 12 aylık saklama süresi 13 ay önce başlamış, silinmiş bir kayda çevirir; koşu kayıtlarını geri alır. */
async function suresiniDoldur(cocuk: string): Promise<void> {
  await sql(`insert into public.retention_policies (organization_id, data_category, retention_months)
      select id, 'ayrilan_cocuk', 12 from public.organizations
      on conflict (organization_id, data_category) do update set retention_months = excluded.retention_months;
    update public.children set deleted_at = now() - interval '13 months' where id = '${cocuk}';
    ${KOSULARI_GERI_AL}`);
}

const cocukSayisi = (cocuk: string): Promise<number> =>
  sayi(`select count(*) from public.children where id = '${cocuk}';`);

/** Ekranda şerit → "İncele" → kart → pencere → "Onayla ve sil"; sonunda şerit ve kartın sayıları kalkar. */
async function ekrandanOnayla(sayfa: Page): Promise<void> {
  await expect(serit(sayfa)).toContainText(M.serit(1), { timeout: 30_000 });
  await serit(sayfa).getByRole('link', { name: M.incele, exact: true }).click();
  const kart = icerik(sayfa).getByRole('region', { name: M.kartBaslik, exact: true });
  await kart.getByRole('button', { name: M.onayaGec, exact: true }).click();
  const pencere = sayfa.getByRole('dialog', { name: M.pencereBaslik, exact: true });
  await expect(pencere.locator('dd')).toHaveText(['1', '0', '0']);
  await pencere.getByRole('button', { name: M.onayla, exact: true }).click();
  await expect(toast(sayfa, M.silindi(1))).toBeVisible({ timeout: 60_000 });
  await expect(pencere).toBeHidden();
  await expect(serit(sayfa)).toHaveCount(0);
  await expect(kart.getByText(M.bos, { exact: true })).toBeVisible();
}

const sahipliKarar = (eylem: string): Promise<number> =>
  sayi(`select count(*) from public.audit_log a join public.organization_members m
    on m.role = 'owner' and m.user_id = a.actor_id where a.action = '${eylem}';`);

// --- günlük (P4-9) ------------------------------------------------------------------------------------------------

const IS_ADLARI: readonly unknown[] = SESSIZ_ISLER.map((i) => i.ad);
const SAYI_ALANLARI = IMHA_ISLERI.map((i) => i.alan);

/** Satırdaki her alan beklenen türde mi: yalnız iş adı, sayı, süre, adım ve durum; serbest metin yok. */
function satirTemizMi({ o, a = {} }: Gunluk): boolean {
  const alanlar = Object.keys(a).sort().join(',');
  const sayiMi = (d: unknown): boolean => Number.isSafeInteger(d) && (d as number) >= 0;
  if (o === 'zamanlayici') return alanlar === 'is,sonuc,sureMs' && IS_ADLARI.includes(a.is) && sayiMi(a.sonuc) && sayiMi(a.sureMs);
  if (o === 'imha-onay' || o === 'imha-erteleme') return alanlar === [...SAYI_ALANLARI].sort().join(',') && Object.values(a).every(sayiMi);
  // Öbür olaylar (`zamanlayici-hata`, `imha-hata`, köprünün `…-kopru` satırları) bu akışların hiçbirinde beklenmez.
  return false;
}

/** Kökün günlüğündeki zamanlayıcı ve imha satırlarını süzer; olay adı → satır sayısı döndürür. */
function gunlukDenetle(kok: string): Record<string, number> {
  const metin = fs.readFileSync(path.join(kok, 'gunluk', 'ilkadim.log'), 'utf8');
  const satirlar = metin
    .split('\n')
    .filter((s) => s !== '')
    .map((s) => JSON.parse(s) as Gunluk)
    .filter((s) => s.o.startsWith('zamanlayici') || s.o.startsWith('imha-'));
  expect(satirlar.filter((s) => !satirTemizMi(s)).map((s) => s.o)).toEqual([]);
  for (const s of satirlar) expect(Object.keys(s).filter((k) => !['z', 'd', 'o', 'a'].includes(k))).toEqual([]);
  const sayilar: Record<string, number> = {};
  for (const { o } of satirlar) sayilar[o] = (sayilar[o] ?? 0) + 1;
  return sayilar;
}

// --- testler ------------------------------------------------------------------------------------------------------

let telafiKoku = '';

test('Z-1 — telafi: üç gün açılmamış kök kilit ekranındayken işleri birer kez koşar; aynı gün yeniden açılışta koşmaz', async () => {
  test.setTimeout(400_000);
  telafiKoku = await kokKur();
  await ac(telafiKoku, { kilit: 'birak' });
  await bugununIsleriniBekle();
  const agustos = (await sql(`select extract(month from ${BUGUN_SQL});`)) === '8';
  const fatura = await sql(`insert into public.invoices (organization_id, child_id, due_date, amount, status)
    select organization_id, id, ${BUGUN_SQL} - 5, 100, 'pending' from public.children where ${CAN_KOSULU} returning id;`);
  await sql(`update public.attendance_alert_rules set esik_gun_sayisi = 1;
    insert into public.attendance (organization_id, child_id, class_id, date, status, recorded_by)
    select c.organization_id, c.id, c.class_id, ${BUGUN_SQL}, 'absent', m.user_id
    from public.children c join public.organization_members m on m.organization_id = c.organization_id and m.role = 'owner'
    where c.${CAN_KOSULU};
    ${KOSULARI_GERI_AL}`);
  expect(await sayi('select count(*) from public.attendance_alerts;')).toBe(0);
  const once = await kosuSayilari();
  expect(once).toEqual(herIs([0, 1]));

  const { sayfa } = await ac(telafiKoku, { kilit: 'birak' });
  await bugununIsleriniBekle();
  expect(await kosuSayilari()).toEqual(herIs([1, 2]));
  expect(await sql(`select status from public.invoices where id = '${fatura}';`)).toBe('overdue');
  // Ağustosta tarama uyarı üretemez (dosya başındaki not).
  expect(await sayi('select count(*) from public.attendance_alerts;')).toBe(agustos ? 0 : 1);
  await expect(kilitBasligi(sayfa)).toBeVisible();

  await ac(telafiKoku, { kilit: 'birak' });
  await new Promise((coz) => setTimeout(coz, 2_000));
  await kapat(); // kapanış süren turu bekler; kayıt sonraki açılışta okunur
  await ac(telafiKoku, { kilit: 'birak' });
  expect(await kosuSayilari()).toEqual(herIs([1, 2]));
  // Şablonun günlüğü silinerek kopyalanır: satırların hepsi bu kökün açılışlarındandır; telafi üç satır yazar.
  expect(gunlukDenetle(telafiKoku).zamanlayici).toBeGreaterThanOrEqual(SESSIZ_ISLER.length);
});

test('Z-4 — devamsızlık yazısı: taramanın ürettiği uyarıdan yazı üretilir ve kayıt penceresinde seçilen yola PDF yazılır', async () => {
  test.setTimeout(400_000);
  const { uygulama, sayfa } = await ac(telafiKoku);
  if ((await sql(`select extract(month from ${BUGUN_SQL});`)) === '8') {
    // Ağustosta tarama uyarı üretemez (dosya başındaki not): satır doğrudan eklenir.
    await sql(`insert into public.attendance_alerts
        (organization_id, child_id, rule_id, donem, tetiklenme_tarihi, devamsizlik_gun_sayisi, alici_guardian_id, kanal)
      select c.organization_id, c.id, r.id, public.egitim_yili(${BUGUN_SQL}), ${BUGUN_SQL}, 1,
        (select cg.guardian_id from public.child_guardians cg where cg.child_id = c.id limit 1), 'resmi_yazi'
      from public.children c join public.attendance_alert_rules r
        on r.organization_id = c.organization_id and r.bildirim_tipi = 'resmi_yazi' and r.aktif
      where c.${CAN_KOSULU} limit 1;`);
  }
  await gezin(sayfa, '/attendance/alerts');
  const satir = icerik(sayfa).getByRole('listitem').filter({ has: sayfa.getByRole('link', { name: `${CAN.ad} ${CAN.soyad}`, exact: true }) });
  await satir.getByRole('button', { name: M.yaziUret, exact: true }).click();
  await sayfa.getByRole('dialog').getByRole('button', { name: M.yaziUret, exact: true }).click();
  await expect(toast(sayfa, M.yaziUretildi)).toBeVisible({ timeout: 60_000 });

  await gezin(sayfa, '/attendance/alerts?sekme=gonderilen');
  // Yazının adresi `download` parametrelidir: kayıt penceresinden geçer, seçilen yola yazılır.
  const yol = path.join(telafiKoku, 'yazi.pdf');
  await taklitKur(uygulama, { kaydetYolu: yol, mesajKutusuSecimi: 1 });
  await satir.getByRole('button', { name: M.yaziIndir, exact: true }).click();
  const tamMi = (): boolean => fs.existsSync(yol) && fs.readFileSync(yol).subarray(-32).includes('%%EOF');
  await expect.poll(tamMi, { timeout: 30_000 }).toBe(true);
  expect((await taklitKaydi(uygulama)).kaydetPencereleri.map((p) => path.extname(p.defaultPath))).toEqual(['.pdf']);
  const ozet = await pdfOzetle(fs.readFileSync(yol));
  expect(ozet.sayfa).toBeGreaterThanOrEqual(1);
  expect(ozet.turkce).toEqual(Object.fromEntries(TURKCE_HARFLER.map((harf) => [harf, 'var'])));
  gunlukDenetle(telafiKoku);
});

/** Dosya yüklenebilen, sağlık dışı ilk evrak türü. */
const yuklenebilirTur = (): Promise<string> =>
  sql(`select doc_type from public.document_catalog
    where aktif and dosya_izinli and doc_type not in ('${ASI_KARTI}', 'ram-heyet-raporu') order by sira limit 1;`);

const pdfDosyasi = (): SecilenDosya => ({ name: 'evrak.pdf', mimeType: 'application/pdf', buffer: pdfUret() });

test('Z-2 — onay: süresi dolan öğrenci ve belgesi açılışta durur, yalnız ekrandan verilen onayla silinir', async () => {
  test.setTimeout(400_000);
  const kok = await kokKur();
  let { sayfa } = await ac(kok);
  await bugununIsleriniBekle();
  await expect(serit(sayfa)).toHaveCount(0);
  const { cocuk, diskYolu } = await belgeYukle(sayfa, kok, await yuklenebilirTur(), pdfDosyasi());
  await suresiniDoldur(cocuk);

  ({ sayfa } = await ac(kok));
  await bugununIsleriniBekle();
  await expect(serit(sayfa)).toBeVisible({ timeout: 30_000 });
  expect(await imhaDurumu(sayfa)).toEqual({ tamam: true, sayilar: BIR_OGRENCI, hatirlat: true });
  expect(await cocukSayisi(cocuk)).toBe(1);
  expect(fs.existsSync(diskYolu), 'onaydan önce belge diskte').toBe(true);

  await ekrandanOnayla(sayfa);
  expect(await cocukSayisi(cocuk)).toBe(0);
  expect(fs.existsSync(diskYolu), 'onaydan sonra belge diskte değil').toBe(false);
  expect(await sayi('select count(*) from public.purge_queue where processed_at is null;')).toBe(0);
  expect(await sahipliKarar('retention.purge_approved')).toBe(1);

  // Onay bu sayfada verildi: yalnız bölüm değişir, sayfa yeniden yüklenmez (pencereye konan işaret durur).
  await sayfa.evaluate(() => Object.assign(window, { yenilenmedi: true }));
  await gezin(sayfa, '/settings/kayit/kvkk#ayar-erisim-kayitlari');
  const karar = icerik(sayfa)
    .getByRole('table', { name: M.erisimKayitlari, exact: true })
    .getByRole('row')
    .filter({ has: sayfa.getByRole('cell', { name: M.imhaOnaylandi, exact: true }) });
  await expect(karar).toHaveCount(1, { timeout: 30_000 });
  expect(await sayfa.evaluate(() => 'yenilenmedi' in window)).toBe(true);
  await expect(karar.getByRole('cell', { name: M.sistem, exact: true })).toHaveCount(0);
  expect(gunlukDenetle(kok)).toMatchObject({ 'imha-onay': 1 });
});

test('Z-3 — erteleme: hiçbir şey silinmez, uyarı 30 gün susar, 31 gün sonra geri gelir', async () => {
  test.setTimeout(400_000);
  const kok = await kokKur();
  let { sayfa } = await ac(kok);
  await bugununIsleriniBekle();
  const { cocuk, diskYolu } = await belgeYukle(sayfa, kok, await yuklenebilirTur(), pdfDosyasi());
  await suresiniDoldur(cocuk);
  const yerindeMi = async (): Promise<void> => {
    expect(await cocukSayisi(cocuk)).toBe(1);
    expect(fs.existsSync(diskYolu), 'belge diskte').toBe(true);
  };

  ({ sayfa } = await ac(kok));
  await serit(sayfa).getByRole('button', { name: M.ertele, exact: true }).click({ timeout: 30_000 });
  await expect(toast(sayfa, M.ertelendi)).toBeVisible({ timeout: 30_000 });
  await expect(serit(sayfa)).toHaveCount(0);
  await yerindeMi();
  expect(await sahipliKarar('retention.purge_postponed')).toBe(1);

  ({ sayfa } = await ac(kok));
  // Köprünün yanıtı geldikten sonra şeridin çizilmediği ölçülür.
  expect(await imhaDurumu(sayfa)).toEqual({ tamam: true, sayilar: BIR_OGRENCI, hatirlat: false });
  await gezin(sayfa, '/settings/kayit/kvkk#ayar-saklama');
  const kart = icerik(sayfa).getByRole('region', { name: M.kartBaslik, exact: true });
  await expect(kart.getByRole('button', { name: M.onayaGec, exact: true })).toBeVisible({ timeout: 30_000 });
  await expect(serit(sayfa)).toHaveCount(0);
  await yerindeMi();

  await sql(`update cron.job_run_details
    set start_time = start_time - interval '31 days', end_time = end_time - interval '31 days' where status = 'ertelendi';`);
  ({ sayfa } = await ac(kok));
  await expect(serit(sayfa)).toContainText(M.serit(1), { timeout: 30_000 });
  await yerindeMi();
  expect(gunlukDenetle(kok)).toMatchObject({ 'imha-erteleme': 1 });
});

test('Z-5 — kilit: kilitliyken köprü kapalı devre; disk şifrelemesi kapalıyken onay aşı kartını da siler', async () => {
  test.setTimeout(400_000);
  const kok = await kokKur();
  let { sayfa } = await ac(kok, { disk: 'acik' });
  await bugununIsleriniBekle();
  // Varsayılan katalogda aşı kartına dosya yüklenmez; Ayarlar'daki evrak türü seçeneğinin karşılığı.
  await sql(`update public.document_catalog set dosya_izinli = true where doc_type = '${ASI_KARTI}';`);
  const { cocuk, diskYolu } = await belgeYukle(sayfa, kok, ASI_KARTI, {
    name: 'asi.png',
    mimeType: 'image/png',
    buffer: pngUret(24, 24, [200, 40, 40]),
  });
  await suresiniDoldur(cocuk);

  ({ sayfa } = await ac(kok, { kilit: 'birak', disk: 'kapali' }));
  // G1: sessiz işler uygulama kilitliyken ve disk şifrelemesi kapalıyken de koşar.
  await bugununIsleriniBekle();
  // Verilen sayılar doğrudur: onay yalnız kilit yüzünden işlemez.
  expect(await koprudenSor(sayfa, BIR_OGRENCI)).toEqual([{ tamam: false }, { tamam: false, hata: 'bilinmeyen' }, false]);
  expect(await cocukSayisi(cocuk)).toBe(1);
  expect(await sayi("select count(*) from public.audit_log where action like 'retention.%';")).toBe(0);

  await kilidiAc(sayfa);
  await ekrandanOnayla(sayfa);
  expect(await cocukSayisi(cocuk)).toBe(0);
  expect(fs.existsSync(diskYolu), 'onaydan sonra aşı kartı diskte değil').toBe(false);
  expect(await sahipliKarar('retention.purge_approved')).toBe(1);
  expect(gunlukDenetle(kok)).toMatchObject({ 'imha-onay': 1 });
});
