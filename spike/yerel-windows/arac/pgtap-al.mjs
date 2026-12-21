// pgTAP 1.3.3 dosyalarını dev yığınının konteynerinden (supabase_db_anaokulu) alır.
//
//   node arac/pgtap-al.mjs        (ya da: npm run pgtap:al)
//
// theseus paketinde pgtap yoktur. pgTAP saf SQL / PLpgSQL'dir (paylaşılan kitaplığı,
// DLL'i yok), bu yüzden dosyaları kopyalamak yeter. Önce konteynerin GERÇEK nix dizini
// .bin/pgtap/ içine açılır (postgresql-and-plugins altındaki yollar sembolik bağdır,
// docker cp onlardan kopyalayamaz); sonra pgtap*.sql ve pgtap*.control dosyaları
// .bin/postgresql/share/extension/ içine konur ve sunucu CREATE EXTENSION ile okur.
// Docker yalnız OKUMA için kullanılır (docker cp konteynerden dışarı); konteyner
// çalışmıyorsa açık hata verilir, Docker ya da Supabase BAŞLATILMAZ.
import fs from 'node:fs';
import path from 'node:path';
import { KOK, dockerKos } from './pg-ortak.mjs';

const KONTEYNER = 'supabase_db_anaokulu';
const KONTEYNER_DIZINI =
  '/nix/store/0bkxy39yakr6flmjpdh9kh70wlkyq5dy-pgtap-1.3.3/share/postgresql/extension/.';
const PGTAP_DIZINI = path.join(KOK, '.bin', 'pgtap');
const UZANTI_DIZINI = path.join(KOK, '.bin', 'postgresql', 'share', 'extension');

// Konteynerdeki dosyalar salt okunurdur (0444); ikinci koşuda üzerine yazma
// reddedilmesin diye kopyalanan her dosyaya yazma izni verilir.
function yazilabilirYap(dosya) {
  fs.chmodSync(dosya, 0o644);
}

export function pgtapAl() {
  // Önce konteynerin çalıştığını sor; çalışmıyorsa hiçbir şey silinmez.
  const calisiyor = dockerKos(['inspect', '--format', '{{.State.Running}}', KONTEYNER], { zamanAsimiMs: 30000 });
  if (calisiyor.status !== 0 || calisiyor.stdout.trim() !== 'true') {
    throw new Error(
      `${KONTEYNER} konteyneri çalışmıyor (docker inspect çıkış ${calisiyor.status}); ` +
        'Docker ve yerel Supabase yığını bu araç tarafından BAŞLATILMAZ',
    );
  }

  fs.rmSync(PGTAP_DIZINI, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  fs.mkdirSync(PGTAP_DIZINI, { recursive: true });
  const kopya = dockerKos(['cp', `${KONTEYNER}:${KONTEYNER_DIZINI}`, PGTAP_DIZINI], { zamanAsimiMs: 120000 });
  if (kopya.status !== 0) {
    throw new Error(`docker cp başarısız (çıkış ${kopya.status}): ${kopya.stderr.trim()}`);
  }

  const kopyalananlar = fs.readdirSync(PGTAP_DIZINI).filter((ad) => /^pgtap.*\.(sql|control)$/.test(ad));
  if (kopyalananlar.length === 0) {
    throw new Error('Konteynerden pgtap dosyası alınamadı (pgtap*.sql ve pgtap*.control bulunamadı)');
  }
  for (const ad of fs.readdirSync(PGTAP_DIZINI)) yazilabilirYap(path.join(PGTAP_DIZINI, ad));

  fs.mkdirSync(UZANTI_DIZINI, { recursive: true });
  for (const ad of kopyalananlar) {
    const hedef = path.join(UZANTI_DIZINI, ad);
    fs.copyFileSync(path.join(PGTAP_DIZINI, ad), hedef);
    yazilabilirYap(hedef);
  }

  const kontrol = fs.readFileSync(path.join(PGTAP_DIZINI, 'pgtap.control'), 'utf8');
  const surum = /default_version\s*=\s*'([^']+)'/.exec(kontrol)?.[1];
  if (!surum) throw new Error('pgtap.control içinde default_version bulunamadı');
  return { dosyaSayisi: kopyalananlar.length, surum };
}

if (import.meta.main) {
  try {
    const sonuc = pgtapAl();
    console.log(`pgTAP ${sonuc.surum}: ${sonuc.dosyaSayisi} dosya .bin/postgresql/share/extension/ içine kopyalandı.`);
  } catch (hata) {
    console.error(`HATA: ${hata.message}`);
    process.exitCode = 1;
  }
}
