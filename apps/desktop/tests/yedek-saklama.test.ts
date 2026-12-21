// Yedek saklama kuralı (Y8-3 kartı A2, G7, G8; kabul YG-1). Saf işlev: dosya listesi ve saat girdi, silinecek adlar çıktı.
// Tarihler yerel saatle kurulur (dosya adı da yerel saatle yazılır, al.ts `yedekDosyaAdi`).
import { describe, expect, it } from 'vitest';
import { yedekDosyaAdi } from '../src/cekirdek/yedek/al.ts';
import type { YedekNedeni } from '../src/cekirdek/yedek/kapsayici.ts';
import { silinecekler, yedekAdiniCoz } from '../src/cekirdek/yedek/saklama.ts';

interface Dosya {
  ad: string;
  neden: YedekNedeni;
  an: Date;
}

const GUN_MS = 86_400_000;

function an(y: number, a: number, g: number, s = 12, d = 0, sn = 0): Date {
  return new Date(y, a - 1, g, s, d, sn);
}

function dosya(tarih: Date, neden: YedekNedeni = 'gunluk'): Dosya {
  return { ad: yedekDosyaAdi(tarih, neden), neden, an: tarih };
}

// Verilen günden geriye `gun` gün boyunca her gün öğlen bir yedek.
function hergun(son: Date, gun: number, neden: YedekNedeni = 'gunluk'): Dosya[] {
  return Array.from({ length: gun }, (_, i) =>
    dosya(new Date(son.getFullYear(), son.getMonth(), son.getDate() - i, 12), neden),
  );
}

function kalanlar(dosyalar: readonly Dosya[], yer: 'bilgisayar' | 'klasor', simdi: Date): Dosya[] {
  const silinen = new Set(silinecekler({ dosyalar, yer, simdi }));
  return dosyalar.filter((d) => !silinen.has(d.ad));
}

function gunler(dosyalar: readonly Dosya[]): string[] {
  return dosyalar
    .map((d) => `${d.an.getFullYear()}-${d.an.getMonth() + 1}-${d.an.getDate()}`)
    .sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
}

describe('yedekAdiniCoz — yedekDosyaAdi tersi', () => {
  it('YG-1 — ad tarih ve nedene çözülür; kalıba uymayan, bilinmeyen neden ve olmayan tarih null', () => {
    const t = an(2026, 12, 17, 9, 5, 7);
    expect(yedekAdiniCoz(yedekDosyaAdi(t, 'kopya-kapat'))).toEqual({ an: t, neden: 'kopya-kapat' });
    expect(yedekAdiniCoz(yedekDosyaAdi(t, 'geri-yukleme'))).toEqual({ an: t, neden: 'geri-yukleme' });
    for (const ad of [
      'ILKADIM-2026-12-17-090507-gunluk.ilkyedek.yazim',
      'ILKADIM-2026-12-17-090507-baska.ilkyedek',
      'ILKADIM-2026-02-30-090507-gunluk.ilkyedek',
      'ILKADIM-2026-12-17-250507-gunluk.ilkyedek',
      'ilkadim-2026-12-17-090507-gunluk.ilkyedek',
      'not.txt',
      '',
    ]) {
      expect(yedekAdiniCoz(ad), ad).toBeNull();
    }
  });
});

describe('silinecekler — bilgisayar', () => {
  it('YG-1 — 60 günlük geçmiş: son 7 farklı günün son yedeği ve son 3 işlem öncesi yedek kalır', () => {
    const simdi = an(2026, 12, 17, 18);
    const gunluk = hergun(an(2026, 12, 17), 60);
    const oncesi = [
      dosya(an(2026, 12, 1, 9), 'goc'),
      dosya(an(2026, 12, 5, 9), 'imha'),
      dosya(an(2026, 12, 10, 9), 'guncelleme'),
      dosya(an(2026, 12, 15, 9), 'geri-yukleme'),
    ];
    const kalan = kalanlar([...gunluk, ...oncesi], 'bilgisayar', simdi);
    expect(kalan.filter((d) => d.neden === 'gunluk')).toEqual(gunluk.slice(0, 7));
    expect(kalan.filter((d) => d.neden !== 'gunluk').map((d) => d.neden)).toEqual(['imha', 'guncelleme', 'geri-yukleme']);
    expect(kalan).toHaveLength(10);
  });

  it('YG-1 — bir gün içinde üç yedekten yalnız sonuncu kalır; günlük havuzun dört nedeni birlikte sayılır', () => {
    const simdi = an(2026, 12, 17, 20);
    const bugun = [dosya(an(2026, 12, 17, 9), 'gunluk'), dosya(an(2026, 12, 17, 13), 'elle'), dosya(an(2026, 12, 17, 18), 'kapanis')];
    const dun = [dosya(an(2026, 12, 16, 10), 'kopya-kapat'), dosya(an(2026, 12, 16, 17), 'gunluk')];
    const kalan = kalanlar([...bugun, ...dun], 'bilgisayar', simdi);
    expect(kalan).toEqual([bugun[2], dun[1]]);
  });

  it('YG-1 — 35 günden eski işlem öncesi yedek silinir; en yeni yedek hiçbir durumda silinmez', () => {
    const simdi = an(2026, 12, 17, 18);
    const eskiGoc = dosya(an(2026, 11, 1, 9), 'goc');
    const kalan = kalanlar([...hergun(an(2026, 12, 17), 3), eskiGoc], 'bilgisayar', simdi);
    expect(kalan).not.toContainEqual(eskiGoc);
    expect(kalan).toHaveLength(3);
  });

  it('YG-1 — iki aylık tatilden sonra yalnız en yeni yedek kalır', () => {
    const simdi = an(2026, 12, 17, 8);
    const once = hergun(an(2026, 10, 15), 10);
    const oncesi = [dosya(an(2026, 10, 10, 9), 'imha')];
    const kalan = kalanlar([...once, ...oncesi], 'bilgisayar', simdi);
    expect(kalan).toEqual([once[0]]);
  });

  it('YG-1 — ileri tarihli yedek kalır ve saymaya girmez', () => {
    const simdi = an(2026, 12, 17, 12);
    const ileri = [dosya(an(2026, 12, 20, 9)), dosya(an(2026, 12, 17, 15))];
    const gunluk = hergun(an(2026, 12, 17, 10), 10);
    const kalan = kalanlar([...gunluk, ...ileri], 'bilgisayar', simdi);
    expect(kalan).toEqual([...gunluk.slice(0, 7), ...ileri]);
  });

  it('YG-1 — aynı gün ikinci koşu hiçbir şey silmez', () => {
    const simdi = an(2026, 12, 17, 18);
    const ilk = kalanlar([...hergun(an(2026, 12, 17), 40), dosya(an(2026, 12, 2), 'goc')], 'bilgisayar', simdi);
    expect(silinecekler({ dosyalar: ilk, yer: 'bilgisayar', simdi: an(2026, 12, 17, 22) })).toEqual([]);
  });
});

describe('silinecekler — klasör', () => {
  it('YG-1 — 60 günlük geçmiş: son 3 gün + önceki 4 haftanın son yedeği, en çok 7 dosya', () => {
    // 2026-12-17 perşembedir; bu hafta 2026-12-14 pazartesi başlar.
    const simdi = an(2026, 12, 17, 18);
    const kalan = kalanlar(hergun(an(2026, 12, 17), 60), 'klasor', simdi);
    expect(gunler(kalan)).toEqual(['2026-11-22', '2026-11-29', '2026-12-6', '2026-12-13', '2026-12-15', '2026-12-16', '2026-12-17'].sort());
    expect(kalan).toHaveLength(7);
  });

  it('YG-1 — yıl ve hafta geçişi: son 3 gün haftanın son gününü kapsar, hafta yinelenmez', () => {
    // 2027-01-05 salıdır; bu hafta 2027-01-04 pazartesi başlar, önceki hafta 2027-01-03 pazar biter.
    const simdi = an(2027, 1, 5, 12);
    const kalan = kalanlar(hergun(an(2027, 1, 5, 11), 50), 'klasor', simdi);
    expect(gunler(kalan)).toEqual(['2026-12-13', '2026-12-20', '2026-12-27', '2027-1-3', '2027-1-4', '2027-1-5'].sort());
  });

  it('YG-1 — bir gün içinde üç yedekten yalnız sonuncu; işlem öncesi yedek klasörde dokunulmadan kalır', () => {
    const simdi = an(2026, 12, 17, 20);
    const bugun = [dosya(an(2026, 12, 17, 9)), dosya(an(2026, 12, 17, 13), 'elle'), dosya(an(2026, 12, 17, 18), 'kapanis')];
    const yabanci = dosya(an(2026, 10, 1), 'imha');
    expect(kalanlar([...bugun, yabanci], 'klasor', simdi)).toEqual([bugun[2], yabanci]);
  });

  it('YG-1 — 35 günden eski yedek silinir; iki aylık tatilden sonra en yeni kalır; ileri tarihli kalır', () => {
    const simdi = an(2026, 12, 17, 8);
    const once = hergun(an(2026, 10, 15), 20);
    const ileri = dosya(an(2027, 3, 1));
    expect(kalanlar([...once, ileri], 'klasor', simdi)).toEqual([once[0], ileri]);
  });

  it('YG-1 — aynı gün ikinci koşu hiçbir şey silmez', () => {
    const simdi = an(2026, 12, 17, 18);
    const ilk = kalanlar(hergun(an(2026, 12, 17), 45), 'klasor', simdi);
    expect(silinecekler({ dosyalar: ilk, yer: 'klasor', simdi: an(2026, 12, 17, 23) })).toEqual([]);
  });

  it('YG-1 — 60 gün her gün koşulan benzetim: klasör 7 dosyayı aşmaz, her haftanın son yedeği 4 hafta yaşar', () => {
    let klasor: Dosya[] = [];
    let bilgisayar: Dosya[] = [];
    const ilkGun = an(2026, 11, 2, 0); // pazartesi
    const haftaninSonu = new Map<number, string>(); // hafta numarası → o haftanın son yedeğinin adı
    const sonGorulme = new Map<string, number>(); // ad → klasörde görüldüğü son gün
    for (let gun = 0; gun < 60; gun += 1) {
      const sayi = 1 + (gun % 3); // günde 1 – 3 yedek
      for (let k = 0; k < sayi; k += 1) {
        const yeni = dosya(new Date(ilkGun.getFullYear(), ilkGun.getMonth(), ilkGun.getDate() + gun, 9 + k * 4), k === 0 ? 'gunluk' : 'elle');
        klasor.push(yeni);
        bilgisayar.push(yeni);
        haftaninSonu.set(Math.floor(gun / 7), yeni.ad);
        const simdi = new Date(yeni.an.getTime() + 60_000);
        klasor = kalanlar(klasor, 'klasor', simdi);
        bilgisayar = kalanlar(bilgisayar, 'bilgisayar', simdi);
        expect(klasor.length).toBeLessThanOrEqual(7);
        expect(bilgisayar.length).toBeLessThanOrEqual(7);
      }
      for (const d of klasor) sonGorulme.set(d.ad, gun);
    }
    // Hafta h'nin son yedeği h+4. haftanın son gününe dek (28 gün) klasörde durur; sonra silinir.
    for (const [hafta, ad] of haftaninSonu) {
      const sonGun = hafta * 7 + 6;
      const beklenen = Math.min(59, sonGun + 28);
      expect(sonGorulme.get(ad), `hafta ${hafta}`).toBe(beklenen);
    }
    expect(Math.max(...klasor.map((d) => d.an.getTime())) - Math.min(...klasor.map((d) => d.an.getTime()))).toBeLessThan(35 * GUN_MS);
  });
});
