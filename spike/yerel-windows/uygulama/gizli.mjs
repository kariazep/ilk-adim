// Gizli değerler (D5a-B): PostgreSQL süper kullanıcı parolası, authenticator rolü parolası ve JWT gizli anahtarı.
// İlk çalıştırmada 32 baytlık rastgele değerler (onaltılık, 64 karakter) üretilir ve veri kökündeki
// gizli/ klasörüne yazılır. Değerler yalnız bellekte tutulur: günlüğe, ölçüm JSON'una, yapılandırma
// dosyasına ya da hata iletisine girmez (maskele ile ***'a çevrilir).
//
// Klasör erişimi icacls ile daraltılır: kalıtım kesilir, yalnız SYSTEM (S-1-5-18), Administrators (S-1-5-32-544)
// ve MEVCUT kullanıcı tam yetki alır. Mevcut kullanıcı MUTLAKA dahildir: UAC'nin süzdüğü jetonda
// Administrators yalnız "deny-only" çalışır, kullanıcı kendi SID'siyle yetkili olmazsa kendi dosyasını
// okuyamaz. icacls çıktısı yerel dildedir (Türkçe Windows'ta Türkçe), bu yüzden yalnız çıkış kodu okunur.
// Hesap adı yerine SID kullanılır: ad Türkçe karakter içerebilir (ör. "Çağlar Şimşek").
//
// İçe aktarmak yan etki üretmez.
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { maskeleyiciYap } from './surec.mjs';

export const GIZLI_DOSYALARI = Object.freeze({
  postgres: 'postgres-parola',
  authenticator: 'authenticator-parola',
  jwt: 'jwt-gizli',
});

const SYSTEM_SID = 'S-1-5-18';
const ADMINISTRATORS_SID = 'S-1-5-32-544';

function basitCalistir(exe, argumanlar, zamanAsimiMs = 20000) {
  return new Promise((coz) => {
    execFile(exe, argumanlar, { windowsHide: true, timeout: zamanAsimiMs, encoding: 'buffer' }, (hata, stdout) => {
      let durum = 0;
      if (hata) durum = typeof hata.code === 'number' ? hata.code : -1;
      coz({ status: durum, stdout: stdout ? stdout.toString('latin1') : '' });
    });
  });
}

// Klasörün erişimini SYSTEM + Administrators + mevcut kullanıcıyla sınırlar. Başarılıysa true.
async function aclUygula(dizin) {
  const sistemKoku = process.env.SystemRoot ?? 'C:\\Windows';
  const kim = await basitCalistir(path.join(sistemKoku, 'System32', 'whoami.exe'), ['/user', '/fo', 'csv', '/nh']);
  const sid = /"(S-1-[\d-]+)"/.exec(kim.stdout)?.[1];
  if (kim.status !== 0 || !sid) return false;
  const sidler = [...new Set([SYSTEM_SID, ADMINISTRATORS_SID, sid])];
  const sonuc = await basitCalistir(path.join(sistemKoku, 'System32', 'icacls.exe'), [
    dizin,
    '/inheritance:r',
    '/grant:r',
    ...sidler.map((s) => `*${s}:(OI)(CI)F`),
  ]);
  return sonuc.status === 0;
}

function rastgele() {
  return crypto.randomBytes(32).toString('hex');
}

// Dönen nesne: { postgresParola, authenticatorParola, jwtGizli, dosyalar, dosyaSayisi, acl, yeni, maskele }.
// Üç dosya da varsa okunur; eksikse ve kurulum işareti de varsa veri kökü bozuktur (hata); eksikse ve işaret
// yoksa tazeden üretilir (yarım kalmış bir ilk kurulumun kümesi veritabani.mjs tarafından silinir).
export async function gizliHazirla(yollar, { isaretVar }) {
  const dizin = yollar.gizliDizini;
  const dosyalar = Object.fromEntries(Object.entries(GIZLI_DOSYALARI).map(([ad, dosya]) => [ad, path.join(dizin, dosya)]));
  const hepsiVar = Object.values(dosyalar).every((yol) => fs.existsSync(yol));

  let degerler;
  let yeni = false;
  let acl;
  if (hepsiVar) {
    const oku = (yol) => fs.readFileSync(yol, 'utf8').trim();
    degerler = { postgres: oku(dosyalar.postgres), authenticator: oku(dosyalar.authenticator), jwt: oku(dosyalar.jwt) };
    acl = await aclUygula(dizin);
  } else {
    if (isaretVar) throw new Error('Gizli dosyalar eksik ama kurulum işareti var; veri kökü bozuk, elle incelenmeli');
    fs.rmSync(dizin, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    fs.mkdirSync(dizin, { recursive: true });
    // Önce klasör kısıtlanır, sonra dosyalar yazılır: dosyalar kısıtlı ACL'yi kalıtır.
    acl = await aclUygula(dizin);
    degerler = { postgres: rastgele(), authenticator: rastgele(), jwt: rastgele() };
    for (const ad of Object.keys(dosyalar)) {
      fs.writeFileSync(dosyalar[ad], degerler[ad], { encoding: 'utf8', flag: 'wx' });
    }
    yeni = true;
  }

  return {
    postgresParola: degerler.postgres,
    authenticatorParola: degerler.authenticator,
    jwtGizli: degerler.jwt,
    dosyalar,
    dosyaSayisi: fs.readdirSync(dizin).length,
    acl,
    yeni,
    maskele: maskeleyiciYap([degerler.postgres, degerler.authenticator, degerler.jwt]),
  };
}
