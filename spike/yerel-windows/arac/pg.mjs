// Yerel PostgreSQL küme yönetimi komut katmanı (npm run pg:*).
//
//   node arac/pg.mjs init | start | stop | durum | sorgu "<sql>" | duman
//
// Yollar, kısıtlı ortam, küme kurulumu, sunucu başlatma / durdurma ve psql
// çalıştırma arac/pg-ortak.mjs içindedir (goc.mjs de aynı modülü kullanır). Bu dosya
// yalnız komutları çözer. init, start, stop, durum ve sorgu hiçbir ölçüm dosyasına
// YAZMAZ; ölçüm yazan tek komut duman'dır (olcum/d1.json).
import { olcumYaz } from './olcum.mjs';
import {
  KUME,
  klasorBoyutu,
  kumeKur,
  pgCtlDurumu,
  psqlKos,
  sunucuBaslat,
  sunucuDurdur,
} from './pg-ortak.mjs';

// Dev veritabanının (yerel Supabase, ICU) ölçülmüş Türkçe sıralaması.
const DEV_SIRALAMA =
  'Adem,Âdem,ali,Ali,Çağla,Cem,Ceren,Ece,Elif,Ğ-test,Gül,Güneş,Ilgaz,İrem,Irmak,Işık,Işıl,ışık,Oğuz,Ömer,Onur,Oya,Öykü,Selin,Sevgi,Şule,Ufuk,Ülkü,Umut,Zeynep';

const SIRALAMA_SQL =
  "select string_agg(s, ',' order by s) from unnest(array['Çağla','Cem','Ceren','Şule','Selin','Sevgi','Işıl','Irmak','İrem','Ilgaz','Ömer','Oğuz','Onur','Ülkü','Umut','Ufuk','Gül','Güneş','Ğ-test','Zeynep','ali','Ali','Âdem','Adem','Ece','Elif','Öykü','Oya','ışık','Işık']) s";

const YEREL_AYAR_SQL =
  "select datlocprovider::text||'|'||datcollate||'|'||coalesce(datlocale,'-')||'|'||pg_encoding_to_char(encoding)||'|'||coalesce(datcollversion,'-') from pg_database where datname='postgres'";

const SAGLAYICI_ADLARI = { i: 'icu', c: 'libc', b: 'builtin' };

// İlk satır DURUM <kod>; ardından pg_ctl çıktısı. Betik pg_ctl ile aynı kodla çıkar
// (0 çalışıyor, 3 çalışmıyor, 4 veri klasörü yok).
function durumYaz() {
  const sonuc = pgCtlDurumu();
  console.log(`DURUM ${sonuc.status}`);
  if (sonuc.stdout) process.stdout.write(sonuc.stdout.replace(/\r\n/g, '\n'));
  if (sonuc.stderr) process.stderr.write(sonuc.stderr);
  return sonuc.status ?? 1;
}

// SQL psql'e komut satırı yerine STDIN'den verilir (psqlKos, -f -). Bu makinede ANSI
// kod sayfası 1254'tür ve theseus psql.exe'sinde UTF-8 manifesti yoktur; -c ile verilen
// Türkçe SQL CP1254 baytlarına çevrilir ve UTF8 istemci kodlamasında
// 'invalid byte sequence' hatası verir. STDIN baytları UTF-8 olarak aynen gider.
function psqlCalistir(sql) {
  const { status, stdout, stderr } = psqlKos({ sql });
  return { status, stdout, stderr };
}

function sorguYap(sql) {
  const sonuc = psqlCalistir(sql);
  if (sonuc.status !== 0) {
    throw new Error(`Sorgu başarısız (çıkış ${sonuc.status}): ${sonuc.stderr}`);
  }
  return sonuc.stdout;
}

function dumanSorgulari() {
  const surum = sorguYap('select version()').trim();
  console.log(`SÜRÜM: ${surum}`);

  const yerel = sorguYap(YEREL_AYAR_SQL).trim();
  console.log(`YEREL AYAR: ${yerel}`);
  const [saglayici, datcollate, datlocale, encoding, collversion] = yerel.split('|');
  const bosIse = (deger) => (deger === '-' ? null : deger);

  const timezone = sorguYap('show timezone').trim();
  console.log(`ZAMAN DİLİMİ: ${timezone}`);

  const gomulu = sorguYap(SIRALAMA_SQL).replace(/\n+$/, '');
  const gomuluDizi = gomulu.split(',');
  const devDizi = DEV_SIRALAMA.split(',');
  const esit = gomulu === DEV_SIRALAMA;
  let fark = null;
  if (!esit) {
    let ilkKonum = 0;
    const kisa = Math.min(gomuluDizi.length, devDizi.length);
    while (ilkKonum < kisa && gomuluDizi[ilkKonum] === devDizi[ilkKonum]) ilkKonum += 1;
    fark = { ilkKonum, gomulu: gomuluDizi, dev: devDizi };
  }
  console.log(`SIRALAMA (gömülü): ${gomulu}`);
  console.log(`SIRALAMA (dev)   : ${DEV_SIRALAMA}`);
  if (esit) {
    console.log('SIRALAMA EŞİT: true');
  } else {
    console.log(
      `SIRALAMA EŞİT: false (ilk fark konumu ${fark.ilkKonum}: gömülü=${gomuluDizi[fark.ilkKonum]}, dev=${devDizi[fark.ilkKonum]})`,
    );
  }

  return {
    surum,
    locale: {
      saglayici: SAGLAYICI_ADLARI[saglayici] ?? saglayici,
      datcollate,
      datlocale: bosIse(datlocale),
      encoding,
      collversion: bosIse(collversion),
    },
    timezone,
    siralama: { gomulu, dev: DEV_SIRALAMA, esit, fark },
  };
}

// init (gerekirse) -> start -> sorgular -> stop. Durdurma hata olsa da denenir.
function dumanKos() {
  const kurulum = kumeKur();
  const baslatma = sunucuBaslat();
  let sorgular = null;
  let anaHata = null;
  try {
    sorgular = dumanSorgulari();
  } catch (hata) {
    anaHata = hata;
  }
  let durdurma = null;
  let durdurmaHatasi = null;
  try {
    durdurma = sunucuDurdur();
  } catch (hata) {
    durdurmaHatasi = hata;
  }
  if (anaHata) {
    if (durdurmaHatasi) console.error(`Ayrıca durdurma hatası: ${durdurmaHatasi.message}`);
    throw anaHata;
  }
  if (durdurmaHatasi) throw durdurmaHatasi;

  // Ölçüm dosyasına yazan TEK komut: init, start ve stop yazmaz, süreleri bu çağrı toplar.
  const kumeBoyutBayt = klasorBoyutu(KUME);
  olcumYaz(
    {
      postgresql: {
        ...sorgular,
        initdbMs: kurulum.ms,
        asciiPaylasilanDizinKullanildi: kurulum.asciiPaylasilanDizinKullanildi,
        baslatMs: baslatma.ms,
        durdurMs: durdurma.ms,
        kumeBoyutBayt,
      },
    },
    'd1.json',
  );
  console.log(`KÜME BOYUTU: ${kumeBoyutBayt} bayt`);
  console.log('Ölçümler olcum/d1.json dosyasına yazıldı.');
}

function kullanimYaz() {
  console.error('Kullanım: node arac/pg.mjs init | start | stop | durum | sorgu "<sql>" | duman');
}

// Çıkış kodunu döndürür.
function main(argumanlar) {
  const [komut, ...geri] = argumanlar;
  switch (komut) {
    case 'init':
      kumeKur();
      return 0;
    case 'start':
      sunucuBaslat();
      return 0;
    case 'stop':
      sunucuDurdur();
      return 0;
    case 'durum':
      return durumYaz();
    case 'sorgu': {
      const sql = geri.join(' ').trim();
      if (sql === '') {
        kullanimYaz();
        return 2;
      }
      const sonuc = psqlCalistir(sql);
      process.stdout.write(sonuc.stdout);
      process.stderr.write(sonuc.stderr);
      return sonuc.status ?? 1;
    }
    case 'duman':
      dumanKos();
      return 0;
    default:
      kullanimYaz();
      return 2;
  }
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (hata) {
  console.error(`HATA: ${hata.message}`);
  process.exitCode = 1;
}
