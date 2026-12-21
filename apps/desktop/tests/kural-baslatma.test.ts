// Açılış kuralları (Y6-4 kartı A10, G5, G12): tohum kararı ve "şifreleme anahtarı diske yazıldı mı" okuması.
import { describe, expect, it } from 'vitest';
import path from 'node:path';
import { tohumKarari, yasakAnahtarVarMi, yerelDurumdaAnahtarVarMi } from '../src/ana/kurallar/baslatma.ts';

const DEPO = 'C:\\depo';
const TOHUM = path.join(DEPO, 'supabase', 'seed.sql');
const herDosyaVar = (): boolean => true;

describe('tohumKarari', () => {
  it('paketsiz + --tohum + dosya var → depodaki supabase/seed.sql', () => {
    const sorulan: string[] = [];
    const karar = tohumKarari({
      paketli: false,
      argumanlar: ['--tohum'],
      depoKoku: DEPO,
      dosyaVarMi: (yol) => {
        sorulan.push(yol);
        return true;
      },
    });
    expect(karar).toBe(TOHUM);
    expect(sorulan).toEqual([TOHUM]);
  });

  it('paketli kipte --tohum yok sayılır', () => {
    expect(tohumKarari({ paketli: true, argumanlar: ['--tohum'], depoKoku: DEPO, dosyaVarMi: herDosyaVar })).toBeNull();
  });

  it('argüman yoksa null', () => {
    expect(tohumKarari({ paketli: false, argumanlar: [], depoKoku: DEPO, dosyaVarMi: herDosyaVar })).toBeNull();
    expect(tohumKarari({ paketli: false, argumanlar: ['--duman'], depoKoku: DEPO, dosyaVarMi: herDosyaVar })).toBeNull();
  });

  it('benzer ama farklı argüman tohum açmaz', () => {
    for (const arguman of ['--tohum=1', '-tohum', '--TOHUM', 'tohum']) {
      expect(tohumKarari({ paketli: false, argumanlar: [arguman], depoKoku: DEPO, dosyaVarMi: herDosyaVar }), arguman).toBeNull();
    }
  });

  it('dosya yoksa null', () => {
    expect(tohumKarari({ paketli: false, argumanlar: ['--tohum'], depoKoku: DEPO, dosyaVarMi: () => false })).toBeNull();
  });
});

// Y6-8 kartı A3, K-Y6-24 (a): paketli program uzaktan hata ayıklama anahtarıyla başlatılmaz.
describe('yasakAnahtarVarMi', () => {
  const EXE = 'C:\\Users\\x\\AppData\\Local\\Programs\\IlkAdim\\IlkAdim.exe';

  it('Y-1: paketli + --remote-debugging-port=9222 → true', () => {
    expect(yasakAnahtarVarMi({ paketli: true, argumanlar: [EXE, '--remote-debugging-port=9222'] })).toBe(true);
  });

  it('Y-2: paketli + --remote-debugging-pipe → true', () => {
    expect(yasakAnahtarVarMi({ paketli: true, argumanlar: [EXE, '--remote-debugging-pipe'] })).toBe(true);
  });

  it('Y-3: paketsiz kipte aynı argümanlar → false (Playwright başlatması kesilmez)', () => {
    for (const arguman of ['--remote-debugging-port=9222', '--remote-debugging-port=0', '--remote-debugging-pipe']) {
      expect(yasakAnahtarVarMi({ paketli: false, argumanlar: [EXE, arguman] }), arguman).toBe(false);
    }
  });

  it('Y-4: paketli + --tohum ya da argümansız → false', () => {
    expect(yasakAnahtarVarMi({ paketli: true, argumanlar: [EXE, '--tohum'] })).toBe(false);
    expect(yasakAnahtarVarMi({ paketli: true, argumanlar: [EXE] })).toBe(false);
    expect(yasakAnahtarVarMi({ paketli: true, argumanlar: [] })).toBe(false);
  });

  it('Y-5: Chromium Windows anahtar biçimleri (tek tire, eğik çizgi, büyük harf) de yakalanır', () => {
    for (const arguman of [
      '-remote-debugging-port=9333',
      '/remote-debugging-port=9333',
      '--REMOTE-DEBUGGING-PORT=9333',
      '--Remote-Debugging-Pipe',
    ]) {
      expect(yasakAnahtarVarMi({ paketli: true, argumanlar: [EXE, arguman] }), arguman).toBe(true);
    }
  });

  it('Y-6: adı yalnız benzeyen argüman yakalanmaz', () => {
    for (const arguman of ['--remote-debugging', 'remote-debugging-port=1', '--uzak-remote-debugging-port=1', '--x=--remote-debugging-port']) {
      expect(yasakAnahtarVarMi({ paketli: true, argumanlar: [EXE, arguman] }), arguman).toBe(false);
    }
  });
});

describe('yerelDurumdaAnahtarVarMi', () => {
  it('null, boş metin ve bozuk JSON → false', () => {
    expect(yerelDurumdaAnahtarVarMi(null)).toBe(false);
    expect(yerelDurumdaAnahtarVarMi('')).toBe(false);
    expect(yerelDurumdaAnahtarVarMi('{"os_crypt":')).toBe(false);
  });

  it('os_crypt yok ya da nesne değil → false', () => {
    expect(yerelDurumdaAnahtarVarMi('{}')).toBe(false);
    expect(yerelDurumdaAnahtarVarMi('{"os_crypt":null}')).toBe(false);
    expect(yerelDurumdaAnahtarVarMi('{"os_crypt":"x"}')).toBe(false);
    expect(yerelDurumdaAnahtarVarMi('[1,2]')).toBe(false);
    expect(yerelDurumdaAnahtarVarMi('null')).toBe(false);
  });

  it('boş ya da metin olmayan anahtar → false', () => {
    expect(yerelDurumdaAnahtarVarMi('{"os_crypt":{}}')).toBe(false);
    expect(yerelDurumdaAnahtarVarMi('{"os_crypt":{"encrypted_key":""}}')).toBe(false);
    expect(yerelDurumdaAnahtarVarMi('{"os_crypt":{"encrypted_key":12}}')).toBe(false);
  });

  it('dolu anahtar → true', () => {
    expect(yerelDurumdaAnahtarVarMi('{"os_crypt":{"encrypted_key":"RFBBUEkBAAAA"},"browser":{}}')).toBe(true);
  });
});
