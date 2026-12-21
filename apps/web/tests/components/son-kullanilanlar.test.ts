// apps/web/tests/components/son-kullanilanlar.test.ts — G84-A/2. SAF
// `son-kullanilanlar.ts` modülünün (React içermez) birim testleri.
//
// ÇALIŞMA ORTAMI UYARISI (apps/web/vite.config.ts `DOM_TS`): bu dosya
// `.test.ts` uzantılı ve `DOM_TS` listesinde DEĞİL, bu yüzden vitest'in
// `node` projesinde (jsdom DEĞİL) koşar — `globalThis.sessionStorage`
// gerçek bir Web Storage API'si DEĞİLDİR (tanımsızdır). Bu yüzden
// `beforeEach`'te bellek-içi sahte bir `Storage` kurulur (`getItem`/
// `setItem`/`removeItem`/`clear`/`key`/`length`), `afterEach`'te kaldırılır
// — plandaki "jsdom sessionStorage gerçek" varsayımı bu dosya için
// GEÇERSİZDİR (Sonnet-A raporu §7 sapma notu).
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  SON_KULLANILAN_TAVANI,
  sonKullanilanAnahtari,
  sonKullanilanlariOku,
  sonKullanilanEkle,
} from '../../src/components/layout/son-kullanilanlar';
import type { KomutSatiri } from '../../src/components/layout/komut-kutusu-mantik';

class SahteStorage implements Storage {
  private depo = new Map<string, string>();
  get length(): number {
    return this.depo.size;
  }
  clear(): void {
    this.depo.clear();
  }
  getItem(anahtar: string): string | null {
    return this.depo.has(anahtar) ? (this.depo.get(anahtar) ?? null) : null;
  }
  key(index: number): string | null {
    return Array.from(this.depo.keys())[index] ?? null;
  }
  removeItem(anahtar: string): void {
    this.depo.delete(anahtar);
  }
  setItem(anahtar: string, deger: string): void {
    this.depo.set(anahtar, deger);
  }
}

function satir(overrides: Partial<KomutSatiri> = {}): KomutSatiri {
  return { id: 'g1', bolum: 'veli', etiket: 'Elif Demir', hedef: '/guardians?veli=g1', ...overrides };
}

const USER_ID = 'u1';
const ORG_ID = 'o1';

describe('sessionStorage (bellek-içi sahte depo)', () => {
  let sahte: SahteStorage;

  beforeEach(() => {
    sahte = new SahteStorage();
    vi.stubGlobal('sessionStorage', sahte);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('sonKullanilanAnahtari', () => {
    it('kullanıcı+org anahtarlı biçim üretir', () => {
      expect(sonKullanilanAnahtari(USER_ID, ORG_ID)).toBe('ilkadim.komut.son.u1.o1');
    });
  });

  it('(a) boş depoda oku → []', () => {
    expect(sonKullanilanlariOku(USER_ID, ORG_ID)).toEqual([]);
  });

  it('(b) ekle → satır başta ve depoda kalıcı', () => {
    const sonuc = sonKullanilanEkle(USER_ID, ORG_ID, satir());
    expect(sonuc[0]).toMatchObject({ id: 'g1', bolum: 'veli' });
    expect(sonKullanilanlariOku(USER_ID, ORG_ID)).toEqual(sonuc);
  });

  it('(c) aynı id ikinci kez eklenince tek kayıt kalır ve başta olur', () => {
    sonKullanilanEkle(USER_ID, ORG_ID, satir({ id: 'g1', etiket: 'Elif Demir' }));
    sonKullanilanEkle(USER_ID, ORG_ID, satir({ id: 'g2', etiket: 'Ahmet Yıldız' }));
    const sonuc = sonKullanilanEkle(USER_ID, ORG_ID, satir({ id: 'g1', etiket: 'Elif Demir (güncel)' }));
    expect(sonuc.filter((s) => s.id === 'g1')).toHaveLength(1);
    expect(sonuc[0]?.id).toBe('g1');
    expect(sonuc[0]?.etiket).toBe('Elif Demir (güncel)');
    expect(sonuc).toHaveLength(2);
  });

  it('(d) 6. ekleme → 5 kalır, en eski düşer', () => {
    for (let i = 0; i < 6; i += 1) {
      sonKullanilanEkle(USER_ID, ORG_ID, satir({ id: `g${i}`, etiket: `Veli ${i}` }));
    }
    const sonuc = sonKullanilanlariOku(USER_ID, ORG_ID);
    expect(sonuc).toHaveLength(SON_KULLANILAN_TAVANI);
    expect(sonuc.map((s) => s.id)).toEqual(['g5', 'g4', 'g3', 'g2', 'g1']);
    expect(sonuc.find((s) => s.id === 'g0')).toBeUndefined();
  });

  it('(e) bozuk JSON → oku [] döner, ekle üzerine yazar', () => {
    sahte.setItem(sonKullanilanAnahtari(USER_ID, ORG_ID), '{bozuk-json');
    expect(sonKullanilanlariOku(USER_ID, ORG_ID)).toEqual([]);
    const sonuc = sonKullanilanEkle(USER_ID, ORG_ID, satir({ id: 'g1' }));
    expect(sonuc).toHaveLength(1);
    expect(sonKullanilanlariOku(USER_ID, ORG_ID)).toEqual(sonuc);
  });

  it("(f) 'son:' önekli id ile eklenince özgün id ile saklanır", () => {
    const sonuc = sonKullanilanEkle(USER_ID, ORG_ID, satir({ id: 'son:g1', bolum: 'son' }));
    expect(sonuc[0]?.id).toBe('g1');
  });
});

describe('sessionStorage erişimi başarısız/yok', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('(f) globalThis.sessionStorage tanımsızken oku → [] ve ekle patlamaz', () => {
    vi.stubGlobal('sessionStorage', undefined);
    expect(sonKullanilanlariOku(USER_ID, ORG_ID)).toEqual([]);
    expect(() => sonKullanilanEkle(USER_ID, ORG_ID, satir())).not.toThrow();
    const sonuc = sonKullanilanEkle(USER_ID, ORG_ID, satir());
    expect(sonuc).toHaveLength(1);
  });

  it('(f) getItem/setItem throw eden sahte depoda oku → [] ve ekle patlamaz', () => {
    const patlayanDepo: Storage = {
      length: 0,
      clear: () => {},
      getItem: () => {
        throw new Error('depolama kapalı');
      },
      key: () => null,
      removeItem: () => {},
      setItem: () => {
        throw new Error('depolama kapalı');
      },
    };
    vi.stubGlobal('sessionStorage', patlayanDepo);
    expect(sonKullanilanlariOku(USER_ID, ORG_ID)).toEqual([]);
    expect(() => sonKullanilanEkle(USER_ID, ORG_ID, satir())).not.toThrow();
  });
});
