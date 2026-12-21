// Ölçüm yardımcısı: olcum/<dosya>.json dosyasını okur, verilen parçayı derin
// birleştirerek yazar. Dosya adı verilmezse olcum/d1.json kullanılır (D1 betikleri
// değişmeden çalışır); D2 veritabanı ölçümleri olcum/d2-veritabani.json dosyasına
// gider. Dosya yoksa tarih ve makine bilgisiyle başlatır. indir.mjs, pg.mjs,
// pg-ortak.mjs, goc.mjs ve electron/main.mjs bu modülü içe aktarır; içe aktarmak
// hiçbir yan etki üretmez.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const KOK = path.join(import.meta.dirname, '..');
const OLCUM_DIZINI = path.join(KOK, 'olcum');
const VARSAYILAN_DOSYA = 'd1.json';

export const OLCUM_DOSYASI = path.join(OLCUM_DIZINI, VARSAYILAN_DOSYA);

const GIB = 1024 ** 3;

// Yalnız olcum/ klasöründeki düz .json dosya adlarına izin verilir; yol ayırıcı
// içeren bir ad klasör dışına yazmaya yol açardı.
function olcumYolu(dosyaAdi) {
  if (
    typeof dosyaAdi !== 'string' ||
    !dosyaAdi.endsWith('.json') ||
    path.basename(dosyaAdi) !== dosyaAdi
  ) {
    throw new Error(`Geçersiz ölçüm dosya adı: ${String(dosyaAdi)}`);
  }
  return path.join(OLCUM_DIZINI, dosyaAdi);
}

function duzNesneMi(deger) {
  return deger !== null && typeof deger === 'object' && !Array.isArray(deger);
}

// Windows ANSI kod sayfasını (ACP) kayıt defterinden okur; yazma yapmaz.
// Okunamazsa null döner. pg-ortak.mjs, pg_ctl ve initdb çıktısını bu kod
// sayfasıyla çözmek için de kullanır.
export function ansiKodSayfasiniOku() {
  const sistemKoku = process.env.SystemRoot;
  if (!sistemKoku) return null;
  const sonuc = spawnSync(
    path.join(sistemKoku, 'System32', 'reg.exe'),
    ['query', 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\Nls\\CodePage', '/v', 'ACP'],
    { encoding: 'utf8', timeout: 10000, windowsHide: true },
  );
  if (sonuc.error || sonuc.status !== 0) return null;
  const eslesme = /ACP\s+REG_SZ\s+(\d+)/.exec(sonuc.stdout ?? '');
  return eslesme ? eslesme[1] : null;
}

function makineBilgisi() {
  return {
    os: os.version(),
    surum: os.release(),
    cpu: os.cpus()[0]?.model.trim() ?? null,
    ramGb: Math.round((os.totalmem() / GIB) * 10) / 10,
    ansiKodSayfasi: ansiKodSayfasiniOku(),
  };
}

// Dosya yoksa null döner. Dosya var ama bozuksa hata verir: sessizce
// sıfırlamak daha önce yazılmış ölçümleri yok ederdi.
export function olcumOku(dosyaAdi = VARSAYILAN_DOSYA) {
  const yol = olcumYolu(dosyaAdi);
  if (!fs.existsSync(yol)) return null;
  const metin = fs.readFileSync(yol, 'utf8').replace(/^﻿/, '');
  return JSON.parse(metin);
}

// Düz nesneler özyinelemeli birleşir; dizi, null ve ilkel değerler eskisinin
// yerine olduğu gibi geçer. Böylece tekrar koşuda diziler çoğalmaz.
function derinBirlestir(hedef, kaynak) {
  const sonuc = { ...hedef };
  for (const [anahtar, deger] of Object.entries(kaynak)) {
    if (deger === undefined) continue;
    if (duzNesneMi(deger) && duzNesneMi(sonuc[anahtar])) {
      sonuc[anahtar] = derinBirlestir(sonuc[anahtar], deger);
    } else {
      sonuc[anahtar] = deger;
    }
  }
  return sonuc;
}

// Parçayı dosyadaki ölçümlerle birleştirip yazar; birleşmiş nesneyi döndürür.
export function olcumYaz(parca, dosyaAdi = VARSAYILAN_DOSYA) {
  const yol = olcumYolu(dosyaAdi);
  const mevcut = olcumOku(dosyaAdi) ?? { tarih: new Date().toISOString(), makine: makineBilgisi() };
  const birlesmis = derinBirlestir(mevcut, parca);
  fs.mkdirSync(path.dirname(yol), { recursive: true });
  fs.writeFileSync(yol, `${JSON.stringify(birlesmis, null, 2)}\n`, 'utf8');
  return birlesmis;
}
