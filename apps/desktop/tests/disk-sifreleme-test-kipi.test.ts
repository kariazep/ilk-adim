// Disk şifrelemesi test kipi (Y6-7 kartı A1, G4; K-Y6-9): değişken yalnız paketlenmemiş çalıştırmada okunur.
import { describe, expect, it } from 'vitest';
import { diskDurumu } from '../src/cekirdek/disk-sifreleme/esle.ts';
import { testKipiDegeri, testKipiOkuyucu } from '../src/cekirdek/disk-sifreleme/test-kipi.ts';

const AD = 'ILKADIM_DISK_SIFRELEME';

describe('testKipiDegeri (G4)', () => {
  it('paketli değilken üç değer aynen okunur', () => {
    expect(testKipiDegeri({ paketli: false, ortam: { [AD]: 'acik' } })).toBe('acik');
    expect(testKipiDegeri({ paketli: false, ortam: { [AD]: 'kapali' } })).toBe('kapali');
    expect(testKipiDegeri({ paketli: false, ortam: { [AD]: 'okunamiyor' } })).toBe('okunamiyor');
  });

  it('paketli değilken tanınmayan değer okunamiyor sayılır (boş dize ve büyük harf dahil)', () => {
    for (const deger of ['', 'ACIK', 'açık', 'evet', '1', ' acik']) {
      expect(testKipiDegeri({ paketli: false, ortam: { [AD]: deger } }), JSON.stringify(deger)).toBe('okunamiyor');
    }
  });

  it('paketli değilken değişken yoksa null', () => {
    expect(testKipiDegeri({ paketli: false, ortam: {} })).toBeNull();
    expect(testKipiDegeri({ paketli: false, ortam: { ILKADIM_VERI: 'C:\\x' } })).toBeNull();
  });

  it('paketliyken her girdide null ve ortam HİÇ okunmaz', () => {
    for (const deger of ['acik', 'kapali', 'okunamiyor', 'baska', '']) {
      expect(testKipiDegeri({ paketli: true, ortam: { [AD]: deger } }), deger).toBeNull();
    }
    expect(testKipiDegeri({ paketli: true, ortam: {} })).toBeNull();
    const okunanlar: Array<string | symbol> = [];
    const izleyen = new Proxy<NodeJS.ProcessEnv>(
      { [AD]: 'acik' },
      {
        get(hedef, ad) {
          okunanlar.push(ad);
          return Reflect.get(hedef, ad);
        },
        has(hedef, ad) {
          okunanlar.push(ad);
          return Reflect.has(hedef, ad);
        },
      },
    );
    expect(testKipiDegeri({ paketli: true, ortam: izleyen })).toBeNull();
    expect(okunanlar).toEqual([]);
  });
});

describe('testKipiOkuyucu (G4)', () => {
  it('acik → ham 1, kapali → ham 2, okunamiyor → ham null; eşleme sırasıyla açık / kapali / okunamadi', async () => {
    const acik = await testKipiOkuyucu('acik')();
    const kapali = await testKipiOkuyucu('kapali')();
    const okunamiyor = await testKipiOkuyucu('okunamiyor')();
    expect(acik).toEqual({ ham: 1, sureMs: 0, hata: null });
    expect(kapali).toEqual({ ham: 2, sureMs: 0, hata: null });
    expect(okunamiyor).toEqual({ ham: null, sureMs: 0, hata: null });
    expect(diskDurumu(acik.ham)).toEqual({ durum: 'acik' });
    expect(diskDurumu(kapali.ham)).toEqual({ durum: 'kilitli', neden: 'kapali' });
    expect(diskDurumu(okunamiyor.ham)).toEqual({ durum: 'kilitli', neden: 'okunamadi' });
  });
});
