// Sessiz işlerin koşturulması ve son koşu kaydı (Y7-3 kartı A1, G1, G2, G4).
//
// Kayıt veritabanında zaten var olan `cron.job_run_details` tablosudur; `jobid` ve `command` `cron.job`dan `jobname`
// ile okunur. `cron.job.command` metni yalnız kopyalanır, ÇALIŞTIRILMAZ: koşan işlevin adı SESSIZ_ISLER'den gelir.
// İş ile kaydı TEK SQL ifadesidir: kayıt yazılamazsa işin yaptığı da geri alınır, iş hata verirse kayıt oluşmaz.
// `cron.job`da tanımı olmayan iş hiç koşmaz. Satırdaki iki zaman çağıranın verdiği andır, veritabanının saati değil.
//
// SQL metnine yalnız koddaki sabitler ve doğrulanmış tam sayılar girer. Hata mesajı psql çıktısını taşımaz.
import type { PostgresDenetcisi } from '../surec/postgres.ts';
import { SESSIZ_ISLER, type SessizIs } from './isler.ts';

export interface KosuKaydi {
  kosanlar(gun: string): Promise<ReadonlySet<string>>; // o İstanbul gününde 'succeeded' kaydı olan iş adları
  kos(ad: SessizIs, an: number): Promise<number>; // iş + kayıt tek işlemde; işlevin dönüşü; hata fırlatabilir
}

const GUN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function kosuKaydi(girdi: { psql: PostgresDenetcisi['psql'] }): KosuKaydi {
  const { psql } = girdi;

  return {
    async kosanlar(gun) {
      const parca = GUN.exec(gun);
      if (parca === null) throw new Error('gün YYYY-MM-DD biçiminde değil');
      const [yil, ay, gunSayisi] = parca.slice(1).map(Number);
      const sonuc = await psql(
        'select distinct j.jobname from cron.job_run_details d join cron.job j using (jobid) ' +
          "where d.status = 'succeeded' and (d.start_time at time zone 'Europe/Istanbul')::date = " +
          `make_date(${yil}, ${ay}, ${gunSayisi});`,
      );
      if (sonuc.cikisKodu !== 0) throw new Error(`koşu kaydı okunamadı (psql çıkış kodu ${sonuc.cikisKodu})`);
      return new Set(sonuc.stdout.split(/\r?\n/).filter((satir) => satir !== ''));
    },

    async kos(ad, an) {
      const is = SESSIZ_ISLER.find((i) => i.ad === ad);
      if (is === undefined) throw new Error('iş sessiz iş listesinde yok');
      if (!Number.isSafeInteger(an)) throw new Error('an tam sayı değil');
      const zaman = `timestamptz 'epoch' + ${an} * interval '1 millisecond'`;
      const sonuc = await psql(
        'with kayit as (insert into cron.job_run_details ' +
          '(jobid, database, username, command, status, return_message, start_time, end_time) ' +
          `select j.jobid, j.database, j.username, j.command, 'succeeded', public.${is.islev}()::text, ${zaman}, ${zaman} ` +
          `from cron.job j where j.jobname = '${is.ad}' returning return_message) ` +
          'select return_message from kayit;',
        { tekIslem: true },
      );
      if (sonuc.cikisKodu !== 0) throw new Error(`iş tamamlanamadı (psql çıkış kodu ${sonuc.cikisKodu})`);
      const donus = sonuc.stdout.trim();
      if (!/^\d+$/.test(donus)) throw new Error('iş veritabanında tanımlı değil');
      return Number(donus);
    },
  };
}
