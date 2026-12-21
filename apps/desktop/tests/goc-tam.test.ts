// Göç koşucusu — gerçek migration klasörüyle boş kökten tam kurulum (Y6-2 kartı A8, G8, G9, G10, G12).
// Gerçek ikililer, gerçek taklit, supabase/migrations altındaki bütün dosyalar. Standart çıktıya tek satır ölçüm yazar:
// GOC_TAM migration=<uygulanan>/<dosya sayısı> sureMs=<süre>
import fs from 'node:fs';
import { expect, it } from 'vitest';
import { veritabaniniHazirla } from '../src/cekirdek/goc.ts';
import { postgresDenetcisi, type PostgresDenetcisi } from '../src/cekirdek/surec/postgres.ts';
import { geciciKok } from './yardimci/gecici-kok.ts';

const SURE_SINIRI = 900_000;

it('gerçek migration klasörü boş kökten kurulur: hepsi uygulanır, roller ve uzantılar yerinde, pgtap yok, realtime yalnız yer tutucu', async () => {
  const kok = await geciciKok();
  let postgres: PostgresDenetcisi | null = null;
  try {
    const dosyaSayisi = fs.readdirSync(kok.yollar.gocDizini).filter((ad) => /^\d{14}_.+\.sql$/.test(ad)).length;
    const hazir = await veritabaniniHazirla({ yollar: kok.yollar, sirlar: kok.sirlar });
    postgres = hazir.postgres;
    const { sonuc } = hazir;
    // console.log DEĞİL: vitest ajan ortamında (AI_AGENT) geçen testlerin konsol çıktısını gizler; doğrudan yazılan
    // satır her ortamda görünür.
    process.stdout.write(`GOC_TAM migration=${sonuc.uygulanan}/${dosyaSayisi} sureMs=${sonuc.sureMs}\n`);

    expect(sonuc.kurulum).toBe('yeni');
    expect(sonuc.uygulanan).toBe(dosyaSayisi);
    expect(sonuc.uygulanan).toBeGreaterThanOrEqual(291);
    expect(sonuc.toplam).toBe(dosyaSayisi);

    const sorgu = async (sql: string): Promise<string> => {
      const cikti = await hazir.postgres.psql(sql);
      expect(cikti.cikisKodu, cikti.stderr).toBe(0);
      return cikti.stdout.trim();
    };
    expect(await sorgu('select count(*) from supabase_migrations.schema_migrations')).toBe(String(dosyaSayisi));
    expect(
      await sorgu(
        "select string_agg(rolname, ',' order by rolname) from pg_roles " +
          "where rolname in ('authenticator', 'anon', 'authenticated', 'service_role')",
      ),
    ).toBe('anon,authenticated,authenticator,service_role');
    expect(
      await sorgu(
        "select string_agg(extname, ',' order by extname) from pg_extension where extname in ('pg_cron', 'pgcrypto', 'pgtap')",
      ),
    ).toBe('pg_cron,pgcrypto');
    // Y7-8 kartı A1: realtime şemasında yalnız yer tutucu kalır (tek tablo, tek işlev, politika yok); servisin rolü yok.
    expect(
      await sorgu(
        "select (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace " +
          "where n.nspname = 'realtime' and c.relkind in ('r', 'p')) || '/' || " +
          "(select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'realtime') || '/' || " +
          "(select count(*) from pg_policies where schemaname = 'realtime')",
      ),
    ).toBe('1/1/0');
    expect(await sorgu("select count(*) from pg_roles where rolname = 'supabase_realtime_admin'")).toBe('0');
    expect(fs.existsSync(kok.yollar.kurulumIsareti)).toBe(true);
  } finally {
    await (postgres ?? postgresDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar })).durdur();
    await kok.temizle();
  }
}, SURE_SINIRI);
