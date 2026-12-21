// Dev yığınının (supabase_db_anaokulu) auth + storage ve realtime şemalarını pg_dump ile
// okuyup gömülü PostgreSQL için taklit dosyalarını ÜRETİR:
//
//   node arac/taklit-uret.mjs
//
//   taklit/03-auth-storage.sql   pg_dump --schema=auth --schema=storage
//   taklit/03b-realtime.sql      pg_dump --schema=realtime
//
// Realtime neden ayrı dosya: platform duyuru migration'ı realtime.messages üzerinde
// politika kurar ve tetikleyici işlevi realtime.send çağırır; realtime şeması yoksa o
// migration düşer. Realtime dökümünde ayrıca ek tablo ve işlev vardır, bu yüzden 03'e
// katılmaz (03'ün sayımları ve "projeye ait ad geçmez" ölçütü bozulmasın).
//
// Docker yalnız OKUMA için kullanılır (docker exec ... pg_dump). Üretilen dosyalar
// depoda İZLENİR; yeniden üretim Docker ve çalışan dev yığını ister.
import fs from 'node:fs';
import path from 'node:path';
import { KOK, dockerKos } from './pg-ortak.mjs';

const KONTEYNER = 'supabase_db_anaokulu';
const TAKLIT_DIZINI = path.join(KOK, 'taklit');
const DOKUM_ARGUMANLARI = ['--schema-only', '--no-owner', '--no-privileges', '--no-comments'];

// Projenin migration'larından gelen ifadeler: gömülüde migration'lar yeniden kurar,
// dökümde kalırsa nesne iki kez yaratılır ve public şemasına bağımlılık sızar.
const POLITIKA = /^CREATE\s+POLICY\s/i;
const KULLANICI_TETIKLEYICISI = /^CREATE\s+TRIGGER\s+on_auth_user_created\b/i;

const KIMLIK_KARAKTERI = /[A-Za-z0-9_$\u0080-￿]/;
const DOLAR_ETIKETI = /^\$(?:[A-Za-z_\u0080-￿][A-Za-z0-9_\u0080-￿]*)?\$/;

// SQL metnini ifadelere böler. Dört durumu izler: tek tırnak ('...', '' kaçışı; E'...'
// dizesinde ters bölü de kaçıştır), çift tırnaklı tanımlayıcı ("..."), dolar tırnak
// ($etiket$...$etiket$; yalnız AÇAN etiket kapatır, $1 parametredir) ve yorumlar
// (-- satır yorumu, iç içe /* */). ';' yalnız bunların dışındayken ifade sonudur.
// Tırnak dışı yorumlar atılır; dolar tırnak içindekiler KALIR. Tırnak dışında satır
// başındaki '\' ile başlayan psql meta komutları (pg_dump 17.11 \restrict /
// \unrestrict yazar) atılır ve sayılır.
export function ifadelereBol(metin) {
  const ifadeler = [];
  let atilanMeta = 0;
  let tampon = '';
  let satirBasi = true;
  let i = 0;
  const n = metin.length;

  const tamamla = () => {
    const kirpilmis = tampon.trim();
    if (kirpilmis !== '') ifadeler.push(kirpilmis);
    tampon = '';
  };

  while (i < n) {
    const c = metin[i];
    const c2 = metin[i + 1];

    if (satirBasi && c === '\\') {
      const son = metin.indexOf('\n', i);
      i = son === -1 ? n : son;
      atilanMeta += 1;
      satirBasi = false;
      continue;
    }

    if (c === '-' && c2 === '-') {
      const son = metin.indexOf('\n', i);
      i = son === -1 ? n : son;
      continue;
    }

    if (c === '/' && c2 === '*') {
      let derinlik = 1;
      i += 2;
      while (i < n && derinlik > 0) {
        if (metin[i] === '/' && metin[i + 1] === '*') {
          derinlik += 1;
          i += 2;
        } else if (metin[i] === '*' && metin[i + 1] === '/') {
          derinlik -= 1;
          i += 2;
        } else {
          i += 1;
        }
      }
      if (derinlik > 0) throw new Error('Kapanmayan blok yorumu');
      tampon += ' ';
      continue;
    }

    if (c === "'") {
      const onceki = metin[i - 1];
      const ondanOnceki = metin[i - 2];
      const eDizesi =
        (onceki === 'E' || onceki === 'e') && !(ondanOnceki !== undefined && KIMLIK_KARAKTERI.test(ondanOnceki));
      let j = i + 1;
      for (;;) {
        if (j >= n) throw new Error('Kapanmayan tek tırnaklı dize');
        const k = metin[j];
        if (eDizesi && k === '\\') {
          j += 2;
        } else if (k === "'") {
          if (metin[j + 1] === "'") {
            j += 2;
          } else {
            j += 1;
            break;
          }
        } else {
          j += 1;
        }
      }
      tampon += metin.slice(i, j);
      i = j;
      satirBasi = false;
      continue;
    }

    if (c === '"') {
      let j = i + 1;
      for (;;) {
        if (j >= n) throw new Error('Kapanmayan çift tırnaklı tanımlayıcı');
        if (metin[j] === '"') {
          if (metin[j + 1] === '"') {
            j += 2;
          } else {
            j += 1;
            break;
          }
        } else {
          j += 1;
        }
      }
      tampon += metin.slice(i, j);
      i = j;
      satirBasi = false;
      continue;
    }

    if (c === '$' && (i === 0 || !KIMLIK_KARAKTERI.test(metin[i - 1]))) {
      const eslesme = DOLAR_ETIKETI.exec(metin.slice(i, i + 80));
      if (eslesme) {
        const etiket = eslesme[0];
        const kapanis = metin.indexOf(etiket, i + etiket.length);
        if (kapanis === -1) throw new Error(`Kapanmayan dolar tırnak: ${etiket}`);
        const bitis = kapanis + etiket.length;
        tampon += metin.slice(i, bitis);
        i = bitis;
        satirBasi = false;
        continue;
      }
    }

    if (c === ';') {
      tamamla();
      i += 1;
      satirBasi = false;
      continue;
    }

    tampon += c;
    if (c === '\n') satirBasi = true;
    else if (c !== ' ' && c !== '\t' && c !== '\r') satirBasi = false;
    i += 1;
  }

  if (tampon.trim() !== '') throw new Error('Döküm noktalı virgülsüz bir ifadeyle bitiyor');
  for (const ifade of ifadeler) {
    if (/\bBEGIN\s+ATOMIC\b/i.test(ifade)) {
      throw new Error('BEGIN ATOMIC gövdeli işlev bu bölücü tarafından desteklenmiyor');
    }
  }
  return { ifadeler, atilanMeta };
}

function dokumAl(sema) {
  const argumanlar = [
    'exec',
    KONTEYNER,
    'pg_dump',
    '-U',
    'postgres',
    ...DOKUM_ARGUMANLARI,
    ...sema.map((ad) => `--schema=${ad}`),
  ];
  const sonuc = dockerKos(argumanlar, { zamanAsimiMs: 120000 });
  if (sonuc.status !== 0) {
    throw new Error(`pg_dump başarısız (çıkış ${sonuc.status}): ${sonuc.stderr.trim()}`);
  }
  return {
    metin: sonuc.stdout.replace(/\r\n/g, '\n'),
    komut: `docker exec ${KONTEYNER} pg_dump -U postgres ${DOKUM_ARGUMANLARI.join(' ')} ${sema.map((ad) => `--schema=${ad}`).join(' ')}`,
  };
}

function satirSay(metin) {
  return metin.split('\n').length - 1;
}

// Dökümü ifadelere bölüp süzer, başlıkla birlikte hedef dosyaya yazar.
function dosyaUret({ sema, hedefAd, baslik, beklenenAtilan, atilanAciklamasi, yenidenUretimNotu }) {
  const { metin, komut } = dokumAl(sema);
  const { ifadeler, atilanMeta } = ifadelereBol(metin);
  const yazilacak = [];
  let atilan = 0;
  for (const ifade of ifadeler) {
    if (POLITIKA.test(ifade) || KULLANICI_TETIKLEYICISI.test(ifade)) atilan += 1;
    else yazilacak.push(ifade);
  }
  if (atilan !== beklenenAtilan) {
    throw new Error(
      `${hedefAd}: ${beklenenAtilan} ifade atılması beklenirdi, ${atilan} atıldı; ` +
        'dev yığınının migration durumu değişmiş olabilir, dökümü elle incele',
    );
  }
  const baslikSatirlari = [
    `-- ${baslik} — TAKLİT KATMANI: dev yığınının dökümünden ÜRETİLİR, elle düzenlenmez.`,
    `-- Üretim: ${new Date().toISOString()}`,
    `-- Kaynak komut: ${komut}`,
    `-- Dökümdeki ifade: ${ifadeler.length} · yazılan: ${yazilacak.length} · atılan: ${atilan}`,
    `-- Atılan ifadeler: ${atilanAciklamasi}`,
    `-- Atılan psql meta komutu: ${atilanMeta} (pg_dump 17.11 restrict / unrestrict satırları)`,
    `-- ${yenidenUretimNotu}`,
  ];
  const icerik = `${baslikSatirlari.join('\n')}\n\n${yazilacak.join(';\n\n')};\n`;
  fs.mkdirSync(TAKLIT_DIZINI, { recursive: true });
  fs.writeFileSync(path.join(TAKLIT_DIZINI, hedefAd), icerik, 'utf8');
  return { icerik, toplamIfade: ifadeler.length, atilanIfade: atilan };
}

// Dev dökümünden iki taklit dosyasını üretir. Dönüş değeri goc.mjs'in ölçüm
// dosyasına yazdığı sayılardır.
export function taklitUret() {
  const authStorage = dosyaUret({
    sema: ['auth', 'storage'],
    hedefAd: '03-auth-storage.sql',
    baslik: 'Supabase auth + storage şemaları',
    beklenenAtilan: 20,
    atilanAciklamasi:
      "projenin migration'larından gelen 19 CREATE POLICY (storage nesneleri üzerinde) ve " +
      "1 CREATE TRIGGER (auth kullanıcı tablosundaki profil tetikleyicisi); migration'lar yeniden kurar",
    yenidenUretimNotu: 'Yeniden üretim: node arac/taklit-uret.mjs (Docker ve çalışan dev yığını ister)',
  });
  const publicAnma = authStorage.icerik.split('\n').filter((satir) => satir.includes('public.')).length;
  if (publicAnma > 0) {
    throw new Error(`03-auth-storage.sql içinde ${publicAnma} satır projenin ortak şemasına atıf yapıyor; üretim durduruldu`);
  }
  const realtime = dosyaUret({
    sema: ['realtime'],
    hedefAd: '03b-realtime.sql',
    baslik: 'Supabase realtime şeması',
    beklenenAtilan: 1,
    atilanAciklamasi:
      "projenin platform duyuru migration'ından gelen 1 CREATE POLICY (realtime.messages üzerinde); migration yeniden kurar",
    yenidenUretimNotu:
      'Yeniden üretim: node arac/taklit-uret.mjs. Günlük realtime.messages bölümlerinin tarihleri üretim gününe aittir.',
  });
  return {
    authStorage: {
      satir: satirSay(authStorage.icerik),
      toplamIfade: authStorage.toplamIfade,
      atilanIfade: authStorage.atilanIfade,
      publicAnma,
    },
    realtime: {
      satir: satirSay(realtime.icerik),
      toplamIfade: realtime.toplamIfade,
      atilanIfade: realtime.atilanIfade,
    },
  };
}

if (import.meta.main) {
  try {
    console.log(JSON.stringify(taklitUret(), null, 2));
  } catch (hata) {
    console.error(`HATA: ${hata.message}`);
    process.exitCode = 1;
  }
}
