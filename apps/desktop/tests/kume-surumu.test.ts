// Küme sürümü denetimi (Y8-5 kartı GN-14; G7, L-10): kümenin PG_VERSION dosyası programın PostgreSQL ana sürümüyle
// aynı olmalıdır; dosya yoksa (yeni kurulum) denetim atlanır. Sabit, pakete giren ikilinin sürümüyle (arac/surumler.json)
// aynıdır.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { KumeSurumuHatasi, kumeSurumunuDenetle, PROGRAM_PG_ANA_SURUMU } from '../src/cekirdek/surec/kume-surumu.ts';

const MASAUSTU = path.resolve(import.meta.dirname, '..');
const kok = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-kume-surumu-'));
afterAll(() => fs.rmSync(kok, { recursive: true, force: true }));

let sira = 0;
function kume(icerik?: string | Buffer): string {
  sira += 1;
  const dizin = path.join(kok, `kume${sira}`);
  fs.mkdirSync(dizin);
  if (icerik !== undefined) fs.writeFileSync(path.join(dizin, 'PG_VERSION'), icerik);
  return dizin;
}

function hatasi(dizin: string): unknown {
  try {
    kumeSurumunuDenetle(dizin);
    return null;
  } catch (hata) {
    return hata;
  }
}

describe('kumeSurumunuDenetle (GN-14)', () => {
  it('GN-14 — sabit arac/surumler.json içindeki PostgreSQL ikilisinin ana sürümüne eşit', () => {
    const surumler = JSON.parse(fs.readFileSync(path.join(MASAUSTU, 'arac', 'surumler.json'), 'utf8')) as {
      indirmeler: Array<{ ad: string; surum: string }>;
    };
    const pg = surumler.indirmeler.find((i) => i.ad.includes('postgresql'));
    expect(pg).toBeDefined();
    expect(PROGRAM_PG_ANA_SURUMU).toBe(Number((pg?.surum ?? '').split('.')[0]));
  });

  it('GN-14 — PG_VERSION 17 (LF, CRLF ya da satır sonsuz) geçer', () => {
    expect(hatasi(kume('17\n'))).toBeNull();
    expect(hatasi(kume('17\r\n'))).toBeNull();
    expect(hatasi(kume('17'))).toBeNull();
  });

  it('GN-14 — dosya yoksa (yeni kurulum ya da küme klasörü yok) geçer', () => {
    expect(hatasi(kume())).toBeNull();
    expect(hatasi(path.join(kok, 'olmayan-kume'))).toBeNull();
  });

  it('GN-14 — 16 ve 18 KumeSurumuHatasi; hata iki sayıyı taşır, iletisi yol taşımaz', () => {
    for (const [icerik, beklenen] of [
      ['16\n', 16],
      ['18\n', 18],
    ] as const) {
      const dizin = kume(icerik);
      const hata = hatasi(dizin);
      expect(hata).toBeInstanceOf(KumeSurumuHatasi);
      expect(hata).toMatchObject({ name: 'KumeSurumuHatasi', kume: beklenen, program: 17 });
      expect((hata as Error).message).not.toContain(kok);
    }
  });

  it('GN-14 — boş, bozuk ve okunamayan içerik KumeSurumuHatasi (kume: null)', () => {
    const bozuklar: Array<string | Buffer> = ['', '\n', 'on yedi', '17.2', '17 16', ' 17', '017', Buffer.from([0xff, 0xfe, 0x00])];
    for (const icerik of bozuklar) {
      expect(hatasi(kume(icerik))).toMatchObject({ name: 'KumeSurumuHatasi', kume: null, program: 17 });
    }
    // Okunamayan: PG_VERSION bir klasör.
    const dizin = kume();
    fs.mkdirSync(path.join(dizin, 'PG_VERSION'));
    expect(hatasi(dizin)).toMatchObject({ name: 'KumeSurumuHatasi', kume: null });
  });

  it('GN-14 — denetim kümeye hiçbir şey yazmaz', () => {
    const dizin = kume('16\n');
    const once = fs.readdirSync(dizin).map((ad) => [ad, fs.readFileSync(path.join(dizin, ad)).toString('hex')]);
    hatasi(dizin);
    const sonra = fs.readdirSync(dizin).map((ad) => [ad, fs.readFileSync(path.join(dizin, ad)).toString('hex')]);
    expect(sonra).toEqual(once);
  });
});
