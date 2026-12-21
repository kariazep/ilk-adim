// Açık uygulamanın veritabanında doğrudan SQL (Y7-3 kartı P4, G16): zamanlayıcı ve imha testleri bilgisayarın saatini
// değiştirmez, veriyi geriye alır. Betik testin kendi `uygulama.evaluate` çağrısında, ana süreçte koşar; ürün kodunda
// bunun için bir yüzey yoktur.
//   - `sirlar.bin` yalnız ana süreçte çözülür; parola psql'e yalnız çocuk sürecin ortamıyla verilir ve teste dönmez;
//   - SQL metni standart girdiden gider; kapı kökün `postmaster.pid` dosyasından okunur (uygulama açık olmalı);
//   - hata mesajı yalnız adım adını, çıkış kodunu ve SQLSTATE kodlarını taşır: sunucunun ve ayrıştırıcının metni
//     parola ya da kişisel değer taşıyabileceği için yazılmaz.
import type { ElectronApplication } from '@playwright/test';
import path from 'node:path';
import { MASAUSTU_KOKU } from './uygulama.ts';

const PSQL = path.join(MASAUSTU_KOKU, '.bin', 'postgresql', 'bin', 'psql.exe');

type Sonuc = { tamam: true; cikti: string } | { tamam: false; adim: string; cikisKodu: number | null; kodlar: string[] };

/** SQL'i tek işlemde koşar ve çıktısını (`-At`, baştaki ve sondaki boşluk olmadan) döndürür. */
export async function sqlKos(uygulama: ElectronApplication, veriKoku: string, sql: string): Promise<string> {
  const sonuc = await uygulama.evaluate(
    async ({ safeStorage }, g): Promise<Sonuc> => {
      const dosyaSistemi = process.getBuiltinModule('node:fs');
      const { spawn } = process.getBuiltinModule('node:child_process');
      const hata = (adim: string): Sonuc => ({ tamam: false, adim, cikisKodu: null, kodlar: [] });

      let parola: unknown;
      try {
        const { result } = await safeStorage.decryptStringAsync(dosyaSistemi.readFileSync(g.sirDosyasi));
        parola = (JSON.parse(result) as { postgresParolasi?: unknown }).postgresParolasi;
      } catch {
        return hata('sir-dosyasi');
      }
      if (typeof parola !== 'string' || parola === '') return hata('sir-dosyasi');

      let kapi: number;
      try {
        kapi = Number(dosyaSistemi.readFileSync(g.pidDosyasi, 'utf8').split(/\r?\n/)[3]?.trim());
      } catch {
        return hata('postmaster-pid');
      }
      if (!Number.isInteger(kapi) || kapi <= 0) return hata('postmaster-pid');

      const ortam = {
        SystemRoot: g.sistem,
        PATH: `${g.sistem}\\System32`,
        PGPASSWORD: parola,
        PGCLIENTENCODING: 'UTF8',
        PGCONNECT_TIMEOUT: '15',
      };
      const argumanlar = ['-h', '127.0.0.1', '-p', String(kapi), '-U', 'postgres', '-d', 'postgres', '-X', '-qAt'];
      argumanlar.push('-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=sqlstate', '--single-transaction', '-f', '-');
      return new Promise<Sonuc>((coz) => {
        const cocuk = spawn(g.psql, argumanlar, { env: ortam, windowsHide: true, timeout: 60_000 });
        let cikti = '';
        let hataCiktisi = '';
        cocuk.stdout.setEncoding('utf8').on('data', (parca: string) => (cikti += parca));
        cocuk.stderr.setEncoding('utf8').on('data', (parca: string) => (hataCiktisi += parca));
        cocuk.stdin.on('error', () => undefined); // psql erken kapanırsa sonuç `close` olayından okunur
        cocuk.once('error', () => coz(hata('psql-baslatma')));
        cocuk.once('close', (cikisKodu) => {
          if (cikisKodu === 0) coz({ tamam: true, cikti: cikti.trim() });
          else coz({ tamam: false, adim: 'psql', cikisKodu, kodlar: hataCiktisi.match(/\b[0-9A-Z]{5}\b(?=\s*$)/gm) ?? [] });
        });
        cocuk.stdin.end(`${g.sql}\n`, 'utf8');
      });
    },
    {
      sirDosyasi: path.join(veriKoku, 'sirlar.bin'),
      pidDosyasi: path.join(veriKoku, 'pg', 'postmaster.pid'),
      psql: PSQL,
      sistem: process.env.SystemRoot ?? 'C:\\Windows',
      sql,
    },
  );
  if (!sonuc.tamam) {
    throw new Error(`SQL koşulamadı (adım ${sonuc.adim}, çıkış ${sonuc.cikisKodu ?? '-'}, kod ${sonuc.kodlar.join(' ') || '-'})`);
  }
  return sonuc.cikti;
}
