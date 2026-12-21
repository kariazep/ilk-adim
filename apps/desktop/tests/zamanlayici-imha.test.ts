// Bekleyen imha yöneticisi gerçek gömülü veritabanında (Y7-3 kartı A2, P2-1 … P2-6; G8 – G11, G14). Geçici ASCII kök,
// gerçek migration klasörü ve supabase/seed.sql tohumu; küme bir kez kurulur, deneme verisi her testten önce yeniden
// yazılır: süresi dolmuş 1 öğrenci (belgesi, faturası ve ödemesi var), 40 eski işlem kaydı, 100 kura başvurusu.
// Yanlarında silinmemesi gereken ikizleri durur (tohumdaki öğrenciler, yeni işlem kayıtları, yeni dönem başvurusu).
// Kayıt adı ve dosya yolu test çıktısına yazılmaz; iddialar yalnız sayı taşır.
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { sahibiOku } from '../src/cekirdek/gecit/oturum.ts';
import { veritabaniniHazirla } from '../src/cekirdek/goc.ts';
import type { Gunluk } from '../src/cekirdek/gunluk.ts';
import type { PostgresDenetcisi } from '../src/cekirdek/surec/postgres.ts';
import { HATIRLATMA_GUN, IMHA_ISLERI, imhaYoneticisi, type ImhaYoneticisi } from '../src/cekirdek/zamanlayici/imha.ts';
import { geciciKok, MASAUSTU_KOKU } from './yardimci/gecici-kok.ts';

const UZUN = 900_000;
const GUN_MS = 86_400_000;
const TOHUM = path.resolve(MASAUSTU_KOKU, '..', '..', 'supabase', 'seed.sql');

const COCUK = '90000000-9999-0000-0000-00000000d001';
const FATURA = '90000000-9999-0000-0000-00000000d002';
const BELGE_YOLU = 'deneme/belge.pdf';
const DOLU = { ayrilanCocuk: 1, islemKaydi: 40, kuraBasvurusu: 100 } as const;
const BOS = { ayrilanCocuk: 0, islemKaydi: 0, kuraBasvurusu: 0 } as const;

const TEMIZLE_SQL = `
delete from cron.job_run_details;
delete from public.purge_queue;
delete from public.invoices where id = '${FATURA}';
delete from public.children where id = '${COCUK}';
delete from public.applications where period in ('2020-2021', '2090-2091');
delete from public.retention_policies;
delete from public.audit_log;`;

// Okul, sahip ve belge türü tohumdan alt sorguyla bulunur.
const DENEME_SQL = `
insert into public.retention_policies (organization_id, data_category, retention_months)
select o.id, k.ad, 12 from public.organizations o cross join (values ('ayrilan_cocuk'), ('islem_kaydi')) as k(ad);
insert into public.children (id, organization_id, first_name, last_name, birth_date, deleted_at)
select '${COCUK}', id, 'Deneme', 'Kayıt', date '2020-01-01', now() - interval '13 months' from public.organizations;
insert into public.child_documents (organization_id, child_id, doc_type, file_path)
select organization_id, '${COCUK}', doc_type, '${BELGE_YOLU}' from public.document_catalog order by doc_type limit 1;
insert into public.invoices (id, organization_id, child_id, due_date, amount, status)
select '${FATURA}', id, '${COCUK}', date '2025-01-05', 100, 'paid' from public.organizations;
insert into public.payments (organization_id, invoice_id, amount, paid_at, received_by)
select m.organization_id, '${FATURA}', 100, date '2025-01-05', m.user_id
from public.organization_members m where m.role = 'owner';
insert into public.applications
  (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, status)
select o.id, case when n <= 100 then '2020-2021' else '2090-2091' end, 'Deneme' || n, 'Kayıt', date '2016-01-01',
       'Deneme', '0555 000 00 00', 'waitlisted'
from public.organizations o cross join generate_series(1, 101) as n;
delete from public.audit_log;
insert into public.audit_log (organization_id, action, entity_type, created_at)
select o.id, 'child.created', 'children', now() - case when n <= 40 then interval '13 months' else interval '1 day' end
from public.organizations o cross join generate_series(1, 45) as n;`;

// P2-1'deki sayaçların hepsi tek satırda; "hiçbir şey değişmedi" iddiası bu metnin eşitliğidir.
const SAYAC_SQL = `select json_build_object(
  'cocuk', (select count(*) from public.children),
  'islem', (select count(*) from public.audit_log),
  'kuyruk', (select count(*) from public.purge_queue),
  'kisitliFatura', (select count(*) from public.invoices where restricted_at is not null),
  'kisitliOdeme', (select count(*) from public.payments where restricted_at is not null),
  'basvuru', (select count(*) from public.applications),
  'anonim', (select count(*) from public.applications where child_first_name = 'ANONİM'),
  'kosu', (select count(*) from cron.job_run_details))::text;`;

function sahteGunluk(): Gunluk & { satirlar: Array<[string, string, unknown, unknown]> } {
  const satirlar: Array<[string, string, unknown, unknown]> = [];
  return {
    satirlar,
    bilgi: (o, a) => void satirlar.push(['bilgi', o, undefined, a]),
    uyari: (o, a) => void satirlar.push(['uyari', o, undefined, a]),
    hata: (o, h, a) => void satirlar.push(['hata', o, h, a]),
  };
}

describe('imha yöneticisi — gerçek veritabanı', () => {
  let kok: Awaited<ReturnType<typeof geciciKok>>;
  let pg: PostgresDenetcisi | null = null;
  let sahip: string;
  let saat: number;
  let aktor: string | null;
  let gunluk: ReturnType<typeof sahteGunluk>;
  let psql: ReturnType<typeof vi.fn<PostgresDenetcisi['psql']>>;
  let imha: ImhaYoneticisi;

  async function sql(metin: string): Promise<string> {
    if (pg === null) throw new Error('veritabanı kurulmadı');
    const s = await pg.psql(metin, { tekIslem: true });
    expect(s.cikisKodu, s.stderr).toBe(0);
    return s.stdout.trim();
  }
  const sayaclar = (): Promise<string> => sql(SAYAC_SQL);
  const json = async (metin: string): Promise<unknown> => JSON.parse(await sql(metin));

  // Koşu kayıtları: iş adı, durum, dönüş sayısı, komut ve zaman (ms); üç işin sırasıyla.
  const kosular = (): Promise<unknown> =>
    json(`select coalesce(json_agg(json_build_array(j.jobname, d.status, d.return_message, d.command = j.command,
        (extract(epoch from d.start_time) * 1000)::bigint, (extract(epoch from d.end_time) * 1000)::bigint)
        order by d.runid), '[]'::json)
      from cron.job_run_details d join cron.job j on j.jobid = d.jobid;`);
  const kararlar = (): Promise<unknown> =>
    json(`select coalesce(json_agg(json_build_array(action, actor_id, entity_type, entity_id, diff,
        organization_id = (select id from public.organizations)) order by id), '[]'::json)
      from public.audit_log where action like 'retention.%';`);
  const beklenenKosular = (durum: string, sayilar: { ayrilanCocuk: number; islemKaydi: number; kuraBasvurusu: number }) =>
    IMHA_ISLERI.map((is) => [is.ad, durum, String(sayilar[is.alan]), true, saat, saat]);

  beforeAll(async () => {
    kok = await geciciKok();
    const hazir = await veritabaniniHazirla({ yollar: kok.yollar, sirlar: kok.sirlar, tohumDosyasi: TOHUM });
    pg = hazir.postgres;
    const okunan = await sahibiOku(pg.psql);
    if (okunan === null) throw new Error('tohumda sahip üyeliği yok');
    sahip = okunan.id;
  }, UZUN);

  afterAll(async () => {
    await pg?.durdur();
    await kok?.temizle();
  }, UZUN);

  beforeEach(async () => {
    await sql(TEMIZLE_SQL + DENEME_SQL);
    const kume = pg as PostgresDenetcisi;
    saat = Date.now();
    aktor = sahip;
    gunluk = sahteGunluk();
    psql = vi.fn<PostgresDenetcisi['psql']>((metin, secenek) => kume.psql(metin, secenek));
    imha = imhaYoneticisi({ psql, aktor: () => aktor, gunluk, simdi: () => saat });
  });

  it('M-1 (P2-1): durum üç sayıyı ve hatırlatmayı verir; üç çağrı hiçbir iz bırakmaz', async () => {
    const once = await sayaclar();
    for (let i = 0; i < 3; i++) expect(await imha.durum()).toStrictEqual({ tamam: true, sayilar: DOLU, hatirlat: true });
    expect(await sayaclar()).toBe(once);
    expect(psql).toHaveBeenCalledTimes(3);
    expect(gunluk.satirlar).toEqual([]);
  });

  it('M-2 (P2-2): doğru sayıyla onay üç işi birlikte yapar, kararı ve koşuları yazar', async () => {
    expect(await imha.onayla({ ...DOLU })).toStrictEqual({ tamam: true, silinen: DOLU });

    expect(
      await json(`select json_build_object(
        'cocuk', (select count(*) from public.children where id = '${COCUK}'),
        'oburCocuk', (select count(*) > 0 from public.children),
        'fatura', (select count(*) from public.invoices where id = '${FATURA}' and restricted_at is not null),
        'odeme', (select count(*) from public.payments where invoice_id = '${FATURA}' and restricted_at is not null),
        'kuyruk', (select count(*) from public.purge_queue where bucket = 'documents' and object_path = '${BELGE_YOLU}'),
        'eskiIslem', (select count(*) from public.audit_log where created_at < now() - interval '12 months'),
        'yeniIslem', (select count(*) from public.audit_log where action = 'child.created'),
        'anonim', (select count(*) from public.applications where period = '2020-2021' and child_first_name = 'ANONİM'),
        'yeniDonem', (select count(*) from public.applications where period = '2090-2091' and child_first_name <> 'ANONİM'));`),
    ).toEqual({
      cocuk: 0, oburCocuk: true, fatura: 1, odeme: 1, kuyruk: 1, eskiIslem: 0, yeniIslem: 5, anonim: 100, yeniDonem: 1,
    });

    expect(await kararlar()).toEqual([['retention.purge_approved', sahip, 'retention_policy', null, DOLU, true]]);
    expect(await kosular()).toEqual(beklenenKosular('succeeded', DOLU));
    expect(await imha.durum()).toStrictEqual({ tamam: true, sayilar: BOS, hatirlat: false });
    expect(gunluk.satirlar).toEqual([['bilgi', 'imha-onay', undefined, DOLU]]);
  });

  it('M-3 (P2-3): sayı tutmazsa degisti döner ve hiçbir şey silinmez', async () => {
    const once = await sayaclar();
    for (const beklenen of [
      { ...DOLU, ayrilanCocuk: 0 },
      { ...DOLU, ayrilanCocuk: 2 },
      { ...DOLU, kuraBasvurusu: 99 },
      { ...DOLU, kuraBasvurusu: 101 },
      { ...DOLU, islemKaydi: 41 }, // işlem kaydı görülenden az
    ]) {
      expect(await imha.onayla(beklenen)).toStrictEqual({ tamam: false, hata: 'degisti' });
      expect(await sayaclar()).toBe(once);
    }
    expect(gunluk.satirlar).toEqual([]);
  });

  it('M-4 (P2-3): işlem kaydı görülenden çoksa onay geçer; dönüş gerçekte silinen sayıdır', async () => {
    expect(await imha.onayla({ ...DOLU, islemKaydi: 38 })).toStrictEqual({ tamam: true, silinen: DOLU });
    expect(await kararlar()).toEqual([['retention.purge_approved', sahip, 'retention_policy', null, DOLU, true]]);
  });

  it('M-5 (G10): işlem kaydı satırı yazılamazsa hiçbir şey silinmez ve bilinmeyen döner', async () => {
    const once = await sayaclar();
    await sql("alter table public.audit_log add constraint deneme_engel check (action not like 'retention.%') not valid;");
    try {
      expect(await imha.onayla({ ...DOLU })).toStrictEqual({ tamam: false, hata: 'bilinmeyen' });
      expect(await imha.ertele()).toBe(false);
    } finally {
      await sql('alter table public.audit_log drop constraint deneme_engel;');
    }
    expect(await sayaclar()).toBe(once);
    expect(gunluk.satirlar).toEqual([
      ['hata', 'imha-hata', undefined, { adim: 'onay' }],
      ['hata', 'imha-hata', undefined, { adim: 'erteleme' }],
    ]);
    expect(await imha.onayla({ ...DOLU })).toStrictEqual({ tamam: true, silinen: DOLU });
  });

  it('M-6 (P2-4): erteleme hiçbir şey silmez, kararı yazar; hatırlatma 30. gün dolunca döner', async () => {
    const once = JSON.parse(await sayaclar()) as Record<string, number>;
    expect(await imha.ertele()).toBe(true);
    expect(JSON.parse(await sayaclar())).toEqual({ ...once, islem: once.islem + 1, kosu: 3 });
    expect(await kosular()).toEqual(beklenenKosular('ertelendi', DOLU));
    expect(await kararlar()).toEqual([['retention.purge_postponed', sahip, 'retention_policy', null, DOLU, true]]);
    expect(gunluk.satirlar).toEqual([['bilgi', 'imha-erteleme', undefined, DOLU]]);

    expect(HATIRLATMA_GUN).toBe(30);
    const karar = saat;
    for (const [gecen, hatirlat] of [
      [0, false],
      [29 * GUN_MS, false],
      [30 * GUN_MS - 1, false],
      [30 * GUN_MS, true],
    ] as const) {
      saat = karar + gecen;
      expect(await imha.durum(), `${gecen} ms`).toStrictEqual({ tamam: true, sayilar: DOLU, hatirlat });
    }
  });

  it('M-7 (P2-5): gelecek tarihli karar yok sayılır', async () => {
    expect(await imha.ertele()).toBe(true);
    saat -= GUN_MS;
    expect(await imha.durum()).toStrictEqual({ tamam: true, sayilar: DOLU, hatirlat: true });
  });

  it('M-8 (P2-5): süre ayarları boşken yalnız kura sayısı dolu olur', async () => {
    const yalnizKura = { ...BOS, kuraBasvurusu: 100 };
    await sql('update public.retention_policies set retention_months = null;');
    expect(await imha.durum()).toStrictEqual({ tamam: true, sayilar: yalnizKura, hatirlat: true });
    await sql('delete from public.retention_policies;');
    expect(await imha.durum()).toStrictEqual({ tamam: true, sayilar: yalnizKura, hatirlat: true });
    expect(await imha.onayla(yalnizKura)).toStrictEqual({ tamam: true, silinen: yalnizKura });
    expect(await sql(`select count(*) from public.children where id = '${COCUK}';`)).toBe('1');
  });

  it('M-9 (P2-6): kötü beklenen bilinmeyen, toplam 0 degisti; veritabanına hiç gidilmez', async () => {
    const once = await sayaclar();
    const eksik = { ayrilanCocuk: DOLU.ayrilanCocuk, islemKaydi: DOLU.islemKaydi };
    for (const beklenen of [
      undefined,
      null,
      'metin',
      7,
      [1, 40, 100],
      {},
      eksik,
      { ...DOLU, ayrilanCocuk: -1 },
      { ...DOLU, islemKaydi: 40.5 },
      { ...DOLU, kuraBasvurusu: '100' },
      { ...DOLU, kuraBasvurusu: '100; select 1' },
      { ...DOLU, kuraBasvurusu: null },
      { ...DOLU, kuraBasvurusu: Number.NaN },
      { ...DOLU, kuraBasvurusu: Number.POSITIVE_INFINITY },
      { ...DOLU, kuraBasvurusu: Number.MAX_SAFE_INTEGER + 1 },
    ]) {
      expect(await imha.onayla(beklenen), JSON.stringify(beklenen)).toStrictEqual({ tamam: false, hata: 'bilinmeyen' });
    }
    expect(await imha.onayla({ ...BOS })).toStrictEqual({ tamam: false, hata: 'degisti' });
    expect(psql).not.toHaveBeenCalled();
    expect(await sayaclar()).toBe(once);
  });

  it('M-10 (P2-6): aktör yoksa ya da uuid değilse onay ve erteleme başarısız; veritabanına hiç gidilmez', async () => {
    const once = await sayaclar();
    for (const kotu of [null, '', 'sahip', `${sahip}'; select 1; --`, `${sahip}\n`]) {
      aktor = kotu;
      expect(await imha.onayla({ ...DOLU })).toStrictEqual({ tamam: false, hata: 'bilinmeyen' });
      expect(await imha.ertele()).toBe(false);
    }
    expect(psql).not.toHaveBeenCalled();
    expect(await sayaclar()).toBe(once);
  });

  it('M-11: aynı anda verilen çağrılar birbirini bekler; bekle süren çağrının bitmesini bekler', async () => {
    const kume = pg as PostgresDenetcisi;
    let suren = 0;
    let enCok = 0;
    psql.mockImplementation(async (metin, secenek) => {
      enCok = Math.max(enCok, ++suren);
      try {
        return await kume.psql(metin, secenek);
      } finally {
        suren -= 1;
      }
    });
    let bitti = false;
    const ilk = imha.durum();
    const onay = imha.onayla({ ...DOLU });
    const ikinci = imha.onayla({ ...DOLU }); // çift tıklama: ilk onaydan sonra sayılar 0'dır
    void ikinci.then(() => (bitti = true));
    await imha.bekle();
    expect(bitti).toBe(true);
    expect(enCok).toBe(1);
    expect(await ilk).toStrictEqual({ tamam: true, sayilar: DOLU, hatirlat: true });
    expect(await onay).toStrictEqual({ tamam: true, silinen: DOLU });
    expect(await ikinci).toStrictEqual({ tamam: false, hata: 'degisti' });
    expect(await kararlar()).toHaveLength(1);
  });

  it('M-12: psql fırlatırsa, hata koduyla ya da okunamayan çıktıyla dönerse çağrılar fırlatmaz; günlükte yalnız adım', async () => {
    for (const kotu of [
      async () => { throw new Error('C:\\gizli\\yol'); },
      async () => ({ cikisKodu: 3, stdout: '', stderr: 'ERROR:  gizli' }),
      async () => ({ cikisKodu: 0, stdout: 'gizli', stderr: '' }),
    ]) {
      gunluk.satirlar.length = 0;
      psql.mockImplementation(kotu);
      expect(await imha.durum()).toStrictEqual({ tamam: false });
      expect(await imha.onayla({ ...DOLU })).toStrictEqual({ tamam: false, hata: 'bilinmeyen' });
      expect(await imha.ertele()).toBe(false);
      await imha.bekle();
      expect(gunluk.satirlar).toEqual(
        ['durum', 'onay', 'erteleme'].map((adim) => ['hata', 'imha-hata', undefined, { adim }]),
      );
    }
  });
});
