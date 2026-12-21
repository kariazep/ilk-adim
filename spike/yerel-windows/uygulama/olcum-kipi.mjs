// Ölçüm kipi (D5a-B): ILKADIM_OLCUM=1 iken uygulama açılış adımlarının sürelerini, bellek kullanımını ve
// kapanış sonucunu ILKADIM_OLCUM_DOSYA yoluna JSON olarak yazar ve kendi kendine kapanır. arac/uygulama-test.mjs
// paketlenmiş uygulamayı bu kipte koşturur. Normal kullanımda (ILKADIM_OLCUM tanımsız) bu modülün işlevleri
// çağrılmaz.
//
// JSON yazımı arac/olcum.mjs ile aynı biçimdedir (derin birleştirme, iki boşluk girinti, sonda satır sonu) ama
// o modül pakete girmediği için burada ayrıca yazılmıştır. Yazma önce geçici dosyaya, sonra yeniden adlandırmayladır
// (yarım yazılmış dosya bırakılmaz).
//
// JSON'a giren dizgilerden gizli değerler, JWT benzeri üç parçalı dizeler, dosya:satır atıfları ve 20 karakter ve
// üzeri jeton benzeri uzun dizeler ayıklanır (temizMetin). İçe aktarmak yan etki üretmez.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ATIF_DESENI = /\.(mjs|cjs|js|ts|tsx|sql|md|json|html|yml)(?::| satır )\d+/g;
const JWT_DESENI = /eyJ[\w-]+\.[\w-]+\.[\w-]*/g;
const UZUN_DIZGI_DESENI = /[A-Za-z0-9+/=_-]{20,}/g;
const POWERSHELL_ZAMAN_ASIMI_MS = 20000;

const yuvarla1 = (sayi) => Math.round(sayi * 10) / 10;

function bomAt(metin) {
  return metin.charCodeAt(0) === 0xfeff ? metin.slice(1) : metin;
}

// Tek satır, gizli değersiz, JWT'siz, satır atıfsız, uzun jetonsuz, en çok sinir karakter.
export function temizMetin(deger, maskele = (metin) => metin, sinir = 300) {
  let metin = maskele(String(deger).replace(/\s+/g, ' ').trim());
  metin = metin.replace(JWT_DESENI, '***').replace(UZUN_DIZGI_DESENI, '***').slice(0, sinir);
  for (;;) {
    const onceki = metin;
    metin = metin.replace(ATIF_DESENI, '.$1');
    if (metin === onceki) return metin;
  }
}

// Yığın izi JSON'a girmesin: iletinin yalnız ilk satırı.
export function hataMetni(hata, maskele) {
  const ileti = String(hata && hata.message ? hata.message : hata).split('\n')[0];
  return temizMetin(ileti, maskele);
}

// Ölçüm kipi ayarları. Kip kapalıysa { acik: false }. Açıksa dosya yolu MUTLAK olmalıdır ve paket kaynağındaki
// olcum-kipi.json (paketHazirla yazar: apps/web dashboard metinlerinden çıkarılan panel başlıkları) okunur.
export function olcumAyarlari(yollar, ortam = process.env) {
  if (ortam.ILKADIM_OLCUM !== '1') return { acik: false };
  const dosya = String(ortam.ILKADIM_OLCUM_DOSYA ?? '').trim();
  if (dosya === '' || !path.isAbsolute(dosya)) throw new Error('ILKADIM_OLCUM_DOSYA mutlak bir yol olmalı');
  const ayar = JSON.parse(bomAt(fs.readFileSync(yollar.olcumKipiDosyasi, 'utf8')));
  if (typeof ayar.panelBasligi !== 'string' || typeof ayar.panelHataBasligi !== 'string') {
    throw new Error('olcum-kipi.json panel başlıklarını içermiyor');
  }
  return { acik: true, dosya, panelBasligi: ayar.panelBasligi, panelHataBasligi: ayar.panelHataBasligi };
}

function duzNesneMi(deger) {
  return deger !== null && typeof deger === 'object' && !Array.isArray(deger);
}

// Düz nesneler özyinelemeli birleşir; dizi, null ve ilkel değerler eskisinin yerine olduğu gibi geçer.
function derinBirlestir(hedef, kaynak) {
  const sonuc = { ...hedef };
  for (const [anahtar, deger] of Object.entries(kaynak)) {
    if (deger === undefined) continue;
    if (duzNesneMi(deger) && duzNesneMi(sonuc[anahtar])) sonuc[anahtar] = derinBirlestir(sonuc[anahtar], deger);
    else sonuc[anahtar] = deger;
  }
  return sonuc;
}

// Parçayı dosyadaki ölçümlerle birleştirip yazar. Dosya yoksa boş nesneyle başlar; var ama bozuksa hata verir
// (sessizce sıfırlamak daha önce yazılmış ölçümleri yok ederdi).
export function jsonBirlestirYaz(dosya, parca) {
  let mevcut = {};
  if (fs.existsSync(dosya)) mevcut = JSON.parse(bomAt(fs.readFileSync(dosya, 'utf8')));
  const birlesmis = derinBirlestir(mevcut, parca);
  fs.mkdirSync(path.dirname(dosya), { recursive: true });
  const gecici = `${dosya}.${process.pid}.tmp`;
  fs.writeFileSync(gecici, `${JSON.stringify(birlesmis, null, 2)}\n`, 'utf8');
  fs.renameSync(gecici, dosya);
}

// PowerShell çıktısı UTF-8 değildir; burada yalnız ASCII alanlar (sayılar ve .exe adları) okunur ve yol
// karşılaştırması YAPILMAZ.
function powershellJson(komut) {
  const sistemKoku = process.env.SystemRoot ?? 'C:\\Windows';
  return new Promise((coz) => {
    execFile(
      path.join(sistemKoku, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
      ['-NoProfile', '-NonInteractive', '-Command', komut],
      { timeout: POWERSHELL_ZAMAN_ASIMI_MS, windowsHide: true, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 },
      (hata, cikti) => {
        if (hata) {
          coz(null);
          return;
        }
        const metin = String(cikti).trim();
        if (metin === '') {
          coz([]);
          return;
        }
        try {
          const ayristirilan = JSON.parse(metin);
          coz(Array.isArray(ayristirilan) ? ayristirilan : [ayristirilan]);
        } catch {
          coz(null);
        }
      },
    );
  });
}

// Bellek (MB, bir ondalık): Electron süreçleri app.getAppMetrics() workingSetSize toplamı (KB), PostgreSQL ve
// PostgREST Win32_Process WorkingSetSize (postmaster ve doğrudan çocukları; PostgREST tek süreç). WorkingSet paylaşılan
// sayfaları süreç başına tekrar sayar: toplam gerçek RAM yükünün üst sınırıdır. Ölçülemeyen bileşen null kalır ve
// eksik listesine adıyla yazılır; değer uydurulmaz.
export async function bellekOlc({ app, postmasterPid, postgrestPid }) {
  const metrikler = app.getAppMetrics();
  const electronKB = metrikler.reduce((toplam, m) => toplam + (m.memory?.workingSetSize ?? 0), 0);
  const sonuc = { electronMB: yuvarla1(electronKB / 1024), postgresMB: null, postgrestMB: null, toplamMB: null, eksik: [] };

  const filtreler = [];
  if (Number.isInteger(postmasterPid)) filtreler.push(`ProcessId=${postmasterPid} or ParentProcessId=${postmasterPid}`);
  if (Number.isInteger(postgrestPid)) filtreler.push(`ProcessId=${postgrestPid}`);
  const satirlar =
    filtreler.length === 0
      ? []
      : await powershellJson(
          `Get-CimInstance Win32_Process -Filter '${filtreler.join(' or ')}' | Select-Object ProcessId,ParentProcessId,Name,WorkingSetSize | ConvertTo-Json -Compress`,
        );
  const adiVeBellek = (satir) => ({ ad: String(satir.Name).toLowerCase(), bayt: Number(satir.WorkingSetSize ?? 0) });

  if (satirlar === null) {
    sonuc.eksik.push('postgres', 'postgrest');
  } else {
    const pgSatirlari = satirlar.filter(
      (s) => adiVeBellek(s).ad === 'postgres.exe' && (s.ProcessId === postmasterPid || s.ParentProcessId === postmasterPid),
    );
    if (pgSatirlari.length > 0) {
      sonuc.postgresMB = yuvarla1(pgSatirlari.reduce((t, s) => t + adiVeBellek(s).bayt, 0) / 1048576);
    } else {
      sonuc.eksik.push('postgres');
    }
    const restSatiri = satirlar.find((s) => adiVeBellek(s).ad === 'postgrest.exe' && s.ProcessId === postgrestPid);
    if (restSatiri) sonuc.postgrestMB = yuvarla1(adiVeBellek(restSatiri).bayt / 1048576);
    else sonuc.eksik.push('postgrest');
  }
  sonuc.toplamMB = yuvarla1(sonuc.electronMB + (sonuc.postgresMB ?? 0) + (sonuc.postgrestMB ?? 0));
  return sonuc;
}
