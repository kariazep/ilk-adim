// Disk şifrelemesi test kipi (Y6-7 kartı A1, G4; K-Y6-9'un onaylı istisnası). Geliştirme bilgisayarında şifreleme
// kapalıdır; uçtan uca testler üç durumu da görebilsin diye okuma sonucu yalnız PAKETLENMEMİŞ çalıştırmada bu ortam
// değişkeniyle zorlanabilir. Paketliyken değişken HİÇ okunmaz (ortam nesnesine dokunulmaz). Bu ad `src` ağacında
// yalnız bu dosyada geçer (bekçi: tests/ana-bekcisi.test.ts).
import type { DiskOkuma } from './oku.ts';

export type TestKipiDegeri = 'acik' | 'kapali' | 'okunamiyor';

const DEGISKEN = 'ILKADIM_DISK_SIFRELEME';

export function testKipiDegeri(girdi: { paketli: boolean; ortam: NodeJS.ProcessEnv }): TestKipiDegeri | null {
  if (girdi.paketli !== false) return null;
  const deger = girdi.ortam[DEGISKEN];
  if (deger === undefined) return null;
  return deger === 'acik' || deger === 'kapali' ? deger : 'okunamiyor';
}

const HAM: Readonly<Record<TestKipiDegeri, number | null>> = { acik: 1, kapali: 2, okunamiyor: null };

export function testKipiOkuyucu(deger: TestKipiDegeri): () => Promise<DiskOkuma> {
  const ham = HAM[deger];
  return () => Promise.resolve({ ham, sureMs: 0, hata: null });
}
