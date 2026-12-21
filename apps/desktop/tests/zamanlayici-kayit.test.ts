// Son koşu kaydı gerçek gömülü veritabanında (Y7-3 kartı A1, G2, G3, G4; P1-7, P1-8). Geçici ASCII kök, gerçek migration
// klasörü ve supabase/seed.sql tohumu. Test tohumdaki devamsızlık kuralının eşiğini 1 güne çeker ve "Can"a yalnız bugünün
// devamsızlığını ekler: 1 Eylül – 31 Temmuz arasında tarama her gün tam 1 uyarı üretir. Ağustosta uyarı ÜRETİLEMEZ:
// `egitim_yili` ağustosta yeni öğretim yılına geçer, `devamsizlik_sayisi` ise günleri o yılın 1 Eylül'ünden bugüne dek
// sayar; aralık boştur. P1-7 bu yüzden ağustosta 0 uyarı bekler; ayı işlevle aynı saatten, veritabanından okur.
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { veritabaniniHazirla } from '../src/cekirdek/goc.ts';
import type { PostgresDenetcisi } from '../src/cekirdek/surec/postgres.ts';
import { istanbulGunu, SESSIZ_ISLER, type SessizIs } from '../src/cekirdek/zamanlayici/isler.ts';
import { kosuKaydi, type KosuKaydi } from '../src/cekirdek/zamanlayici/kosu-kaydi.ts';
import { geciciKok, MASAUSTU_KOKU } from './yardimci/gecici-kok.ts';

const UZUN = 900_000;
const GUN = 86_400_000;
const TOHUM = path.resolve(MASAUSTU_KOKU, '..', '..', 'supabase', 'seed.sql');
const BUGUN_SQL = "(now() at time zone 'Europe/Istanbul')::date";
const ADLAR = SESSIZ_ISLER.map((i) => i.ad);

describe('kosuKaydi — gerçek veritabanı', () => {
  let kok: Awaited<ReturnType<typeof geciciKok>>;
  let pg: PostgresDenetcisi | null = null;
  let kayit: KosuKaydi;

  async function sorgu(sql: string): Promise<string> {
    const sonuc = await pg?.psql(sql);
    expect(sonuc?.cikisKodu, sonuc?.stderr).toBe(0);
    return sonuc?.stdout.trim() ?? '';
  }

  // Vadesi geçmiş, ödenmemiş `adet` fatura ekler; kimlikleri döner.
  async function gecikenFatura(adet: number): Promise<string> {
    const cikti = await sorgu(
      'with yeni as (insert into public.invoices (organization_id, child_id, due_date, amount, status) ' +
        `select c.organization_id, c.id, ${BUGUN_SQL} - 5, 100, 'pending' ` +
        `from public.children c, generate_series(1, ${adet}) where c.first_name = 'Can' returning id) ` +
        "select string_agg(quote_literal(id), ',') from yeni;",
    );
    expect(cikti.split(',')).toHaveLength(adet);
    return cikti;
  }
  const faturaDurumlari = (kimlikler: string): Promise<string> =>
    sorgu(`select string_agg(distinct status, ',') from public.invoices where id in (${kimlikler});`);
  const kayitSayisi = async (): Promise<number> => Number(await sorgu('select count(*) from cron.job_run_details;'));

  beforeAll(async () => {
    kok = await geciciKok();
    const hazir = await veritabaniniHazirla({ yollar: kok.yollar, sirlar: kok.sirlar, tohumDosyasi: TOHUM });
    pg = hazir.postgres;
    kayit = kosuKaydi({ psql: pg.psql });
  }, UZUN);

  afterAll(async () => {
    await pg?.durdur();
    await kok?.temizle();
  }, UZUN);

  it('P1-7: üç iş koşar; etki, dönüş sayısı ve koşu satırları doğru; kosanlar yalnız o gün üç adı verir', async () => {
    const faturalar = await gecikenFatura(2);
    await sorgu('update public.attendance_alert_rules set esik_gun_sayisi = 1;');
    await sorgu(
      'insert into public.attendance (organization_id, child_id, class_id, date, status, recorded_by) ' +
        `select c.organization_id, c.id, c.class_id, ${BUGUN_SQL}, 'absent', m.user_id ` +
        'from public.children c join public.organization_members m on m.organization_id = c.organization_id ' +
        "and m.role = 'owner' where c.first_name = 'Can';",
    );
    const agustos = (await sorgu(`select extract(month from ${BUGUN_SQL});`)) === '8';
    expect(await kayitSayisi()).toBe(0);

    const an = Date.now() - 1_234; // veritabanının now() değerinden ayırt edilir
    const donusler: number[] = [];
    for (const ad of ADLAR) donusler.push(await kayit.kos(ad, an));
    expect(donusler).toEqual([2, 0, agustos ? 0 : 1]);

    expect(await faturaDurumlari(faturalar)).toBe('overdue');
    // concat_ws boş değeri atlar: uyarı yoksa çıktı yalnız '0' olur.
    expect(await sorgu("select concat_ws('/', count(*), min(kanal), min(durum)) from public.attendance_alerts;")).toBe(
      agustos ? '0' : '1/resmi_yazi/bekliyor',
    );
    const satirlar = JSON.parse(
      await sorgu(
        "select json_agg(json_build_array(j.jobname, d.command = j.command, d.command, d.status, d.return_message, " +
          "round(extract(epoch from d.start_time) * 1000), round(extract(epoch from d.end_time) * 1000)) order by d.runid) " +
          'from cron.job_run_details d join cron.job j using (jobid);',
      ),
    ) as unknown[];
    expect(satirlar).toEqual(
      SESSIZ_ISLER.map((i, sira) => [i.ad, true, `select public.${i.islev}()`, 'succeeded', String(donusler[sira]), an, an]),
    );

    expect([...(await kayit.kosanlar(istanbulGunu(an)))].sort()).toEqual([...ADLAR].sort());
    expect((await kayit.kosanlar(istanbulGunu(an - GUN))).size).toBe(0);
    expect((await kayit.kosanlar(istanbulGunu(an + GUN))).size).toBe(0);
  }, UZUN);

  it('P1-7: kayıt İstanbul gününe yazılır (UTC 21:00 sınırı); başarılı olmayan satır sayılmaz', async () => {
    await kayit.kos('cleanup-idempotency-keys', Date.parse('2026-01-10T20:59:59.999Z'));
    await kayit.kos('mark-overdue-invoices', Date.parse('2026-01-10T21:00:00.000Z'));
    await sorgu(
      "insert into cron.job_run_details (jobid, status, start_time) select jobid, 'ertelendi', '2026-01-10T12:00:00Z' " +
        "from cron.job where jobname = 'scan-attendance-alerts';",
    );
    expect([...(await kayit.kosanlar('2026-01-10'))]).toEqual(['cleanup-idempotency-keys']);
    expect([...(await kayit.kosanlar('2026-01-11'))]).toEqual(['mark-overdue-invoices']);
  }, UZUN);

  it('P1-8: koşu kaydı yazılamazsa iş de geri alınır; engel kalkınca aynı çağrı ikisini de yazar', async () => {
    const fatura = await gecikenFatura(1);
    const once = await kayitSayisi();
    const an = Date.now();
    await sorgu("alter table cron.job_run_details add constraint deneme_engeli check (status <> 'succeeded') not valid;");
    try {
      await expect(kayit.kos('mark-overdue-invoices', an)).rejects.toThrow();
      expect(await faturaDurumlari(fatura)).toBe('pending');
      expect(await kayitSayisi()).toBe(once);
    } finally {
      await sorgu('alter table cron.job_run_details drop constraint deneme_engeli;');
    }
    expect(await kayit.kos('mark-overdue-invoices', an)).toBe(1);
    expect(await faturaDurumlari(fatura)).toBe('overdue');
    expect(await kayitSayisi()).toBe(once + 1);
  }, UZUN);

  it('geçersiz girdi hata fırlatır ve iz bırakmaz: listede olmayan iş, tam sayı olmayan an, bozuk gün', async () => {
    const once = await kayitSayisi();
    await expect(kayit.kos('purge-audit-log' as SessizIs, Date.now())).rejects.toThrow();
    await expect(kayit.kos('mark-overdue-invoices', Number.NaN)).rejects.toThrow();
    await expect(kayit.kosanlar("2026-01-10'")).rejects.toThrow();
    expect(await kayitSayisi()).toBe(once);
  }, UZUN);

  it('veritabanında tanımı olmayan iş koşmaz: hata fırlar, fatura değişmez', async () => {
    const fatura = await gecikenFatura(1);
    await sorgu("update cron.job set jobname = 'gecici-ad' where jobname = 'mark-overdue-invoices';");
    try {
      await expect(kayit.kos('mark-overdue-invoices', Date.now())).rejects.toThrow();
      expect(await faturaDurumlari(fatura)).toBe('pending');
    } finally {
      await sorgu("update cron.job set jobname = 'mark-overdue-invoices' where jobname = 'gecici-ad';");
    }
  }, UZUN);
});
