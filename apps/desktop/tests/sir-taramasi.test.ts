// Sır taraması (Y6-5 kartı P1, G13, güvenlik girdisi 1): bilinen sırlarla gerçek kurulum → PostgREST başlat → durdur →
// veri kökünün TAMAMINDA (pg kümesi dahil) üç sırrın düz metin araması. JWT gizlisi veritabanı ayarı olarak kümeye
// yazıldığı sürece bu test kırmızıdır; ayar `taklit/01-semalar.sql`den kalkınca yeşildir.
import fs from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { veritabaniniHazirla } from '../src/cekirdek/goc.ts';
import { postgresDenetcisi, type PostgresDenetcisi } from '../src/cekirdek/surec/postgres.ts';
import { postgrestDenetcisi } from '../src/cekirdek/surec/postgrest.ts';
import { geciciKok, metinGecenDosyalar, portAcikMi } from './yardimci/gecici-kok.ts';

const SURE_SINIRI = 900_000;

function dosyaSayisi(klasor: string): number {
  return fs.readdirSync(klasor, { recursive: true, withFileTypes: true }).filter((g) => g.isFile()).length;
}

it('kurulum ve PostgREST koşusundan sonra veri kökünde hiçbir dosya sır değeri taşımaz', async () => {
  const kok = await geciciKok();
  let postgres: PostgresDenetcisi | null = null;
  const rest = postgrestDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar });
  let restPortu: number;
  try {
    const hazir = await veritabaniniHazirla({ yollar: kok.yollar, sirlar: kok.sirlar });
    postgres = hazir.postgres;
    restPortu = await rest.baslat(hazir.sonuc.port);
    expect(await rest.calisiyorMu()).toBe(true);
  } finally {
    await rest.durdur();
    await (postgres ?? postgresDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar })).durdur();
  }
  try {
    // Süreçler durmuş: PostgREST yanıt vermiyor, portu kapalı, küme "durmus", postmaster.pid yok.
    expect(await rest.calisiyorMu()).toBe(false);
    expect(await portAcikMi(restPortu)).toBe(false);
    expect(await postgresDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar }).durum()).toBe('durmus');
    expect(fs.existsSync(path.join(kok.yollar.pgKumesi, 'postmaster.pid'))).toBe(false);

    // Kör tarama sigortası: taranan ağaçta dosya var (küme, günlük).
    const taranan = dosyaSayisi(kok.yollar.veriKoku);
    process.stdout.write(`SIR_TARAMASI taranan=${taranan}\n`);
    expect(taranan).toBeGreaterThan(0);

    const sirlar = [kok.sirlar.postgresParolasi, kok.sirlar.authenticatorParolasi, kok.sirlar.jwtGizlisi];
    const adlar = ['postgresParolasi', 'authenticatorParolasi', 'jwtGizlisi'];
    // Her sır ayrı aranır ki kırmızı çıktı hangi sırrın hangi dosyada geçtiğini (değeri değil, adını) söylesin.
    const bulgular = Object.fromEntries(
      sirlar.map((s, i) => [adlar[i], metinGecenDosyalar(kok.yollar.veriKoku, [s])] as const),
    );
    expect(bulgular).toEqual({ postgresParolasi: [], authenticatorParolasi: [], jwtGizlisi: [] });
  } finally {
    await kok.temizle();
  }
}, SURE_SINIRI);
