import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { maskele, sirlariDogrula, type VeritabaniSirlari } from '../src/cekirdek/vt-sirlari.ts';

// Her koşuda tek kullanımlık rastgele değerler; hiçbir yere yazılmaz.
function gecerliSirlar(): VeritabaniSirlari {
  return {
    postgresParolasi: crypto.randomBytes(24).toString('base64url'),
    authenticatorParolasi: crypto.randomBytes(24).toString('base64url'),
    jwtGizlisi: crypto.randomBytes(36).toString('base64url'),
  };
}

function hataMesaji(is: () => void): string {
  try {
    is();
  } catch (hata) {
    return (hata as Error).message;
  }
  throw new Error('hata bekleniyordu');
}

describe('sirlariDogrula', () => {
  it('geçerli sırlar geçer', () => {
    expect(() => sirlariDogrula(gecerliSirlar())).not.toThrow();
  });

  it('kısa postgres parolası reddedilir; mesajda alan adı var, değer yok', () => {
    const sirlar = { ...gecerliSirlar(), postgresParolasi: crypto.randomBytes(12).toString('hex').slice(0, 23) };
    const mesaj = hataMesaji(() => sirlariDogrula(sirlar));
    expect(mesaj).toContain('postgresParolasi');
    expect(mesaj).not.toContain(sirlar.postgresParolasi);
  });

  it('kısa authenticator parolası reddedilir; mesajda değer yok', () => {
    const sirlar = { ...gecerliSirlar(), authenticatorParolasi: crypto.randomBytes(12).toString('hex').slice(0, 23) };
    const mesaj = hataMesaji(() => sirlariDogrula(sirlar));
    expect(mesaj).toContain('authenticatorParolasi');
    expect(mesaj).not.toContain(sirlar.authenticatorParolasi);
  });

  it('kısa JWT gizlisi reddedilir; mesajda değer yok', () => {
    const sirlar = { ...gecerliSirlar(), jwtGizlisi: crypto.randomBytes(16).toString('hex').slice(0, 31) };
    const mesaj = hataMesaji(() => sirlariDogrula(sirlar));
    expect(mesaj).toContain('jwtGizlisi');
    expect(mesaj).not.toContain(sirlar.jwtGizlisi);
  });

  it.each([["'"], ['"'], [' '], ['ş'], ['$'], ['\\'], [';']])('alfabe dışı karakter (%s) reddedilir; mesajda değer yok', (karakter) => {
    const temel = gecerliSirlar();
    const sirlar = { ...temel, authenticatorParolasi: `${temel.authenticatorParolasi}${karakter}x` };
    const mesaj = hataMesaji(() => sirlariDogrula(sirlar));
    expect(mesaj).toContain('authenticatorParolasi');
    expect(mesaj).not.toContain(sirlar.authenticatorParolasi);
    expect(mesaj).not.toContain(temel.authenticatorParolasi);
  });
});

describe('maskele', () => {
  it('üç değerin her geçişi *** olur', () => {
    const s = gecerliSirlar();
    const metin = `a=${s.postgresParolasi} b=${s.authenticatorParolasi}/${s.jwtGizlisi} yine ${s.postgresParolasi}${s.jwtGizlisi}`;
    expect(maskele(metin, s)).toBe('a=*** b=***/*** yine ******');
  });

  it('sır geçmeyen metne dokunmaz', () => {
    expect(maskele('ERROR: syntax error at or near "selec"', gecerliSirlar())).toBe(
      'ERROR: syntax error at or near "selec"',
    );
  });
});
