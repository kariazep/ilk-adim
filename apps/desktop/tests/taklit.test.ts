import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { TAKLIT_DOSYALARI, UZANTI_DOSYALARI, yerTutuculariDoldur } from '../src/cekirdek/taklit.ts';

const TAKLIT_DIZINI = path.resolve(import.meta.dirname, '..', 'taklit');

// Her koşuda tek kullanımlık, G3 karakter kümesine uyan rastgele değer (hiçbir yere yazılmaz).
function rastgeleDeger(): string {
  return randomBytes(32).toString('base64url');
}

function butunDosyalar(dizin: string): string[] {
  return fs.readdirSync(dizin, { recursive: true, encoding: 'utf8' })
    .map((ad) => path.join(dizin, ad))
    .filter((yol) => fs.statSync(yol).isFile());
}

describe('taklit dosya listeleri', () => {
  it('TAKLIT_DOSYALARI tam olarak beş ad ve uygulama sırası', () => {
    expect([...TAKLIT_DOSYALARI]).toEqual([
      '00-roller.sql',
      '01-semalar.sql',
      '03-auth-storage.sql',
      '04-sahiplik.sql',
      '05-acl.sql',
    ]);
  });

  it('UZANTI_DOSYALARI pg_cron taklidinin iki dosyası', () => {
    expect([...UZANTI_DOSYALARI]).toEqual(['02-pg_cron/pg_cron.control', '02-pg_cron/pg_cron--1.6.4.sql']);
  });

  it('listelerdeki her dosya diskte var', () => {
    for (const ad of [...TAKLIT_DOSYALARI, ...UZANTI_DOSYALARI]) {
      expect(fs.statSync(path.join(TAKLIT_DIZINI, ad)).isFile(), ad).toBe(true);
    }
  });
});

describe('yerTutuculariDoldur', () => {
  it('yer tutucuyu doldurur', () => {
    const parola = rastgeleDeger();
    const sonuc = yerTutuculariDoldur("a '${AUTHENTICATOR_PAROLA}' b", { AUTHENTICATOR_PAROLA: parola });
    expect(sonuc).toBe(`a '${parola}' b`);
  });

  it('doldurmadan sonra bilinmeyen yer tutucu kalırsa fırlatır', () => {
    expect(() =>
      yerTutuculariDoldur('x ${BILINMEYEN_AD} y', { AUTHENTICATOR_PAROLA: rastgeleDeger() }),
    ).toThrow(/BILINMEYEN_AD/);
  });

  it('kaldırılan JWT_GIZLI yer tutucusu artık doldurulmaz: kalırsa fırlatır (G13)', () => {
    expect(() => yerTutuculariDoldur("'${JWT_GIZLI}'", { AUTHENTICATOR_PAROLA: rastgeleDeger() })).toThrow(/JWT_GIZLI/);
  });

  it('güvenli kümenin dışındaki değeri reddeder, hata mesajı değeri taşımaz', () => {
    const kotu = `x'${rastgeleDeger()}`;
    let mesaj = '';
    try {
      yerTutuculariDoldur('${AUTHENTICATOR_PAROLA}', { AUTHENTICATOR_PAROLA: kotu });
    } catch (hata) {
      mesaj = hata instanceof Error ? hata.message : String(hata);
    }
    expect(mesaj).toMatch(/AUTHENTICATOR_PAROLA/);
    expect(mesaj).not.toContain(kotu);
  });

  it('taklit dosyalarının hepsi doldurulunca yer tutucu kalmaz', () => {
    const degerler = { AUTHENTICATOR_PAROLA: rastgeleDeger() };
    for (const ad of TAKLIT_DOSYALARI) {
      const metin = fs.readFileSync(path.join(TAKLIT_DIZINI, ad), 'utf8');
      expect(() => yerTutuculariDoldur(metin, degerler), ad).not.toThrow();
    }
  });

  it('doldurulmuş 01-semalar.sql metninde jwt_secret geçmez ve yer tutucu kalmaz; jwt_exp durur (G13)', () => {
    const metin = fs.readFileSync(path.join(TAKLIT_DIZINI, '01-semalar.sql'), 'utf8');
    const dolu = yerTutuculariDoldur(metin, { AUTHENTICATOR_PAROLA: rastgeleDeger() });
    expect(dolu).not.toContain('jwt_secret');
    expect(dolu).not.toMatch(/\$\{[A-Za-z_]*\}/);
    expect(dolu).toContain("alter database postgres set app.settings.jwt_exp = '3600';");
  });
});

describe('taklit klasörü içeriği', () => {
  it('yer tutucu yalnız bilinen adla ve bir kez geçer', () => {
    const sayim: Record<string, number> = {};
    for (const yol of butunDosyalar(TAKLIT_DIZINI)) {
      for (const eslesme of fs.readFileSync(yol, 'utf8').matchAll(/\$\{([A-Z_]*)\}/g)) {
        sayim[eslesme[1]] = (sayim[eslesme[1]] ?? 0) + 1;
      }
    }
    expect(sayim).toEqual({ AUTHENTICATOR_PAROLA: 1 });
  });

  it("03'te CREATE POLICY ile başlayan satır yok, public. yok", () => {
    const authStorage = fs.readFileSync(path.join(TAKLIT_DIZINI, '03-auth-storage.sql'), 'utf8');
    expect(authStorage).not.toMatch(/^CREATE POLICY/m);
    expect(authStorage).not.toContain('public.');
  });
});

// Y7-8 kartı G1 ve A1: realtime servisi gömülüde yoktur; geçmiş migration'lar için yalnız yer tutucu kalır.
describe('realtime yer tutucusu (Y7-8 A1)', () => {
  const A1 = [
    '-- Anlık ileti (realtime) servisi gömülüde YOKTUR. Bu küçük yer tutucu yalnız 20260924100000 migration\'ının',
    '-- `realtime.messages` üzerinde politika kurabilmesi içindir; politikayı Y3 migration\'ı düşürür, tablo boş kalır.',
    'create schema realtime;',
    'create table realtime.messages (topic text not null, extension text not null, payload jsonb, event text, private boolean);',
    'create function realtime.topic() returns text language sql stable as $$ select null::text $$;',
  ].join('\n');

  it('03b-realtime.sql diskte yok', () => {
    expect(fs.existsSync(path.join(TAKLIT_DIZINI, '03b-realtime.sql'))).toBe(false);
  });

  it('01-semalar.sql A1 metnini yayın bloğunun hemen ardında bir kez taşır', () => {
    const metin = fs.readFileSync(path.join(TAKLIT_DIZINI, '01-semalar.sql'), 'utf8').replace(/\r\n/g, '\n');
    expect(metin.split(A1)).toHaveLength(2);
    expect(metin).toContain(`    create publication supabase_realtime;\n  end if;\nend $$;\n\n${A1}\n`);
  });

  it('00, 04 ve 05 dosyalarında realtime geçmez', () => {
    for (const ad of ['00-roller.sql', '04-sahiplik.sql', '05-acl.sql']) {
      const metin = fs.readFileSync(path.join(TAKLIT_DIZINI, ad), 'utf8');
      expect(metin.match(/realtime/gi) ?? [], ad).toEqual([]);
    }
  });
});
