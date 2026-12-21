// Veri kökünün sahibi ve izin listesi (Y6-5 kartı A1, G11, G12; güvenlik girdisi 2).
//
// Güvenilir kimlikler: geçerli Windows kullanıcısı, Administrators (S-1-5-32-544), SYSTEM (S-1-5-18). Hedef biçim:
// devralma kapalı + tam üç izin satırı (üç kimlik, tam denetim, alt klasör ve dosyalara geçer). Karar tablosu kartın
// A1 bölümündedir; kokKarari onu saf olarak uygular.
//
// Okuma ve yazma tek bir sabit PowerShell betiğiyle yapılır (yerelleştirilmiş grup adlarına bağlı kalmamak için SID
// ve SDDL üzerinden; ölçülen ≈ 0,25 sn). Betik -EncodedCommand ile verilir; klasör yolu ve yazılacak SDDL komut
// METNİNE girmez, çocuk sürecin ortam değişkenleriyle geçer; süreç kabuk üzerinden başlatılmaz. Yazma, izin
// listesinin TAMAMINI hedef SDDL ile değiştirir (yabancı açık satırlar ve ret satırları dahil); Windows devralınabilir
// satırları var olan alt öğelere kendisi yayar. Hata iletileri yol ve kimlik taşımaz.
// Electron ithal edilmez; işlevler eşzamanlıdır (açılışın ilk adımı, günlükten önce).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export interface GuvenlikTanimi {
  sahip: string; // tam SID; BA / SY takma adları tam SID'e çevrilmiş
  devralmaKapali: boolean; // SDDL D: bayraklarında P
  satirlar: Array<{ tur: string; bayraklar: string; haklar: string; kimlik: string }>;
}

export type VeriKokuGuvenlikHataTuru = 'guvenilmez' | 'izin-uygulanamadi' | 'okunamadi';

export class VeriKokuGuvenlikHatasi extends Error {
  readonly tur: VeriKokuGuvenlikHataTuru;

  constructor(tur: VeriKokuGuvenlikHataTuru, ek = '') {
    super(`Veri kökü hazırlanamadı: ${tur}${ek === '' ? '' : ` (${ek})`}`);
    this.name = 'VeriKokuGuvenlikHatasi';
    this.tur = tur;
  }
}

const YONETICILER = 'S-1-5-32-544';
const SISTEM_HESABI = 'S-1-5-18';
const HERKES = 'S-1-1-0';

// SDDL'in sık görülen takma adları. Listede olmayan iki harfli takma ad olduğu gibi kalır: güvenilir üç kimliğin
// hiçbiri takma adla eşleşmez, dolayısıyla yabancı sayılır (güvenli yön). Tek istisna geçerli kullanıcının kendi
// yazılışıdır (sddlCoz'a verilirse): Windows ör. yerleşik Yönetici hesabını LA yazar (K-Y8-32).
const TAKMA_ADLAR: Readonly<Record<string, string>> = Object.freeze({
  BA: YONETICILER,
  SY: SISTEM_HESABI,
  WD: HERKES,
  BU: 'S-1-5-32-545',
  BG: 'S-1-5-32-546',
  PU: 'S-1-5-32-547',
  AU: 'S-1-5-11',
  IU: 'S-1-5-4',
  NU: 'S-1-5-2',
  AN: 'S-1-5-7',
  LS: 'S-1-5-19',
  NS: 'S-1-5-20',
  CO: 'S-1-3-0',
  CG: 'S-1-3-1',
  OW: 'S-1-3-4',
  AC: 'S-1-15-2-1',
});

const TAM_SID = /^S-1-\d+(?:-\d+)+$/i;
const TAKMA_AD = /^[A-Z]{2}$/;

function kimlikCoz(metin: string, kullanici?: { sid: string; yazilis: string }): string {
  if (TAM_SID.test(metin)) return metin.toUpperCase();
  if (TAKMA_AD.test(metin)) {
    if (kullanici !== undefined && metin === kullanici.yazilis) return kullanici.sid.toUpperCase();
    return TAKMA_ADLAR[metin] ?? metin;
  }
  throw new Error('SDDL çözülemedi: geçersiz kimlik');
}

// Parantez derinliği 0 iken `ayrac` karakterinden böler; kapanmamış ya da fazla kapanan parantez hatadır.
function ustDuzeydeBol(metin: string, ayrac: string): string[] {
  const parcalar: string[] = [];
  let derinlik = 0;
  let bas = 0;
  for (let i = 0; i < metin.length; i++) {
    const c = metin[i];
    if (c === '(') derinlik++;
    else if (c === ')') {
      derinlik--;
      if (derinlik < 0) throw new Error('SDDL çözülemedi: parantez');
    } else if (c === ayrac && derinlik === 0) {
      parcalar.push(metin.slice(bas, i));
      bas = i + 1;
    }
  }
  if (derinlik !== 0) throw new Error('SDDL çözülemedi: parantez');
  parcalar.push(metin.slice(bas));
  return parcalar;
}

// "O:…G:…D:…S:…" bölümleri (sıra serbest, her biri en çok bir kez). Bölüm başı yalnız parantez dışında aranır.
function bolumler(sddl: string): Map<string, string> {
  const baslar: Array<{ harf: string; konum: number }> = [];
  let derinlik = 0;
  for (let i = 0; i < sddl.length; i++) {
    const c = sddl[i];
    if (c === '(') derinlik++;
    else if (c === ')') derinlik--;
    else if (derinlik === 0 && 'OGDS'.includes(c) && sddl[i + 1] === ':') baslar.push({ harf: c, konum: i });
    if (derinlik < 0) throw new Error('SDDL çözülemedi: parantez');
  }
  if (derinlik !== 0) throw new Error('SDDL çözülemedi: parantez');
  if (baslar.length === 0 || baslar[0].konum !== 0) throw new Error('SDDL çözülemedi: bölüm');
  const sonuc = new Map<string, string>();
  for (const [sira, { harf, konum }] of baslar.entries()) {
    if (sonuc.has(harf)) throw new Error('SDDL çözülemedi: yinelenen bölüm');
    const son = sira + 1 < baslar.length ? baslar[sira + 1].konum : sddl.length;
    sonuc.set(harf, sddl.slice(konum + 2, son));
  }
  return sonuc;
}

// Bayrak öbeği ve ardışık "(…)" satırları; satırlar arasında ya da sonda artık metin hatadır.
function satirMetinleri(govde: string): { bayrak: string; satirlar: string[] } {
  const ilk = govde.indexOf('(');
  const bayrak = ilk === -1 ? govde : govde.slice(0, ilk);
  const satirlar: string[] = [];
  let i = ilk === -1 ? govde.length : ilk;
  while (i < govde.length) {
    if (govde[i] !== '(') throw new Error('SDDL çözülemedi: satır');
    let derinlik = 0;
    let j = i;
    for (; j < govde.length; j++) {
      if (govde[j] === '(') derinlik++;
      else if (govde[j] === ')' && --derinlik === 0) break;
    }
    if (j >= govde.length) throw new Error('SDDL çözülemedi: parantez');
    satirlar.push(govde.slice(i + 1, j));
    i = j + 1;
  }
  return { bayrak, satirlar };
}

/**
 * SDDL metnini sahip + izin listesi tanımına çevirir (saf). Çözülemeyen metin hata fırlatır. `kullanici` verilmişse ve
 * yazılışı iki harfli takma adsa, SDDL'deki o takma ad kullanıcının SID'ine çevrilir; başka takma ad etkilenmez.
 */
export function sddlCoz(sddl: string, kullanici?: { sid: string; yazilis: string }): GuvenlikTanimi {
  const metin = sddl.trim();
  const b = bolumler(metin);
  const sahipMetni = b.get('O');
  const dacl = b.get('D');
  if (sahipMetni === undefined || dacl === undefined) throw new Error('SDDL çözülemedi: sahip ya da izin bölümü yok');
  const sahip = kimlikCoz(sahipMetni, kullanici);

  const { bayrak, satirlar: metinler } = satirMetinleri(dacl);
  const bayraklar: string[] = bayrak.match(/NO_ACCESS_CONTROL|AR|AI|P/g) ?? [];
  if (bayraklar.join('') !== bayrak) throw new Error('SDDL çözülemedi: izin listesi bayrağı');

  const satirlar: GuvenlikTanimi['satirlar'] = [];
  // Boş (NULL) izin listesi herkese tam erişim demektir; öyle gösterilir ki karar tablosu onu yabancı satır saysın.
  if (bayraklar.includes('NO_ACCESS_CONTROL')) {
    if (metinler.length > 0) throw new Error('SDDL çözülemedi: satır');
    satirlar.push({ tur: 'A', bayraklar: '', haklar: 'FA', kimlik: HERKES });
  }
  for (const satir of metinler) {
    const alanlar = ustDuzeydeBol(satir, ';');
    if (alanlar.length < 6 || alanlar.length > 7) throw new Error('SDDL çözülemedi: satır alanları');
    const [tur, satirBayragi, haklar, , , kimlik] = alanlar;
    if (!/^[A-Z]+$/.test(tur)) throw new Error('SDDL çözülemedi: satır türü');
    if (!/^(?:[A-Z]{2})*$/.test(satirBayragi)) throw new Error('SDDL çözülemedi: satır bayrağı');
    if (!/^(?:0x[0-9a-fA-F]+|(?:[A-Z]{2})+)$/.test(haklar)) throw new Error('SDDL çözülemedi: haklar');
    satirlar.push({ tur, bayraklar: satirBayragi, haklar, kimlik: kimlikCoz(kimlik, kullanici) });
  }
  return { sahip, devralmaKapali: bayraklar.includes('P'), satirlar };
}

function guvenilirler(kullaniciSid: string): Set<string> {
  return new Set([kullaniciSid.toUpperCase(), YONETICILER, SISTEM_HESABI]);
}

function tamDenetimMi(haklar: string): boolean {
  return haklar === 'FA' || haklar.toLowerCase() === '0x1f01ff';
}

function hedefBicimdeMi(tanim: GuvenlikTanimi, kullaniciSid: string): boolean {
  if (!tanim.devralmaKapali || tanim.satirlar.length !== 3) return false;
  const beklenen = guvenilirler(kullaniciSid);
  const gorulen = new Set<string>();
  for (const s of tanim.satirlar) {
    const bayrak = (s.bayraklar.match(/../g) ?? []).sort().join('');
    if (s.tur !== 'A' || bayrak !== 'CIOI' || !tamDenetimMi(s.haklar) || !beklenen.has(s.kimlik)) return false;
    gorulen.add(s.kimlik);
  }
  return gorulen.size === 3;
}

/** A1 karar tablosu (saf). "Klasör yok" satırı veriKokunuHazirla'dadır: yaratılan klasör boş köktür. */
export function kokKarari(girdi: { tanim: GuvenlikTanimi; kullaniciSid: string; bosMu: boolean }): {
  karar: 'uygun' | 'uygula' | 'reddet';
  neden?: 'sahip' | 'izin';
} {
  const { tanim, kullaniciSid, bosMu } = girdi;
  const guvenilir = guvenilirler(kullaniciSid);
  if (!guvenilir.has(tanim.sahip)) return { karar: 'reddet', neden: 'sahip' };
  if (!bosMu && !tanim.satirlar.every((s) => s.tur === 'A' && guvenilir.has(s.kimlik))) {
    return { karar: 'reddet', neden: 'izin' };
  }
  return hedefBicimdeMi(tanim, kullaniciSid) ? { karar: 'uygun' } : { karar: 'uygula' };
}

// ---------------------------------------------------------------------------------------------------------------
// Windows okuması ve yazması

const SURE_SINIRI_MS = 30_000;
const YOL_DEGISKENI = 'VERI_KOKU_YOLU';
const SDDL_DEGISKENI = 'VERI_KOKU_SDDL';

// Çıktı (satır sonuyla ayrılmış üç satır): geçerli kullanıcının SID'i, o SID'in Windows'un SDDL'de yazdığı biçimi
// (tam SID ya da ör. LA), sahip + izin listesinin SDDL'i. SDDL değişkeni doluysa önce izin listesinin tamamı onunla
// değiştirilir (sahip değişmez), sonra yeniden okunur.
const BETIK = [
  "$ErrorActionPreference = 'Stop'",
  "$ProgressPreference = 'SilentlyContinue'",
  `$d = New-Object System.IO.DirectoryInfo -ArgumentList $env:${YOL_DEGISKENI}`,
  "$b = [System.Security.AccessControl.AccessControlSections]'Owner, Access'",
  `if ($env:${SDDL_DEGISKENI}) {`,
  '  $g = New-Object System.Security.AccessControl.DirectorySecurity',
  `  $g.SetSecurityDescriptorSddlForm($env:${SDDL_DEGISKENI}, [System.Security.AccessControl.AccessControlSections]::Access)`,
  '  $d.SetAccessControl($g)',
  '}',
  '$k = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value',
  "$y = (New-Object System.Security.AccessControl.RawSecurityDescriptor -ArgumentList ('O:' + $k)).GetSddlForm([System.Security.AccessControl.AccessControlSections]::Owner).Substring(2)",
  '[Console]::Out.Write($k + [char]10 + $y + [char]10 + $d.GetAccessControl($b).GetSecurityDescriptorSddlForm($b))',
].join('\n');
const KODLU_BETIK = Buffer.from(BETIK, 'utf16le').toString('base64');

function powershellYolu(): string {
  return path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
}

function guvenlikKos(veriKoku: string, yazilacakSddl?: string): { kullaniciSid: string; tanim: GuvenlikTanimi } {
  const ortam: NodeJS.ProcessEnv = { ...process.env, [YOL_DEGISKENI]: veriKoku };
  delete ortam[SDDL_DEGISKENI];
  if (yazilacakSddl !== undefined) ortam[SDDL_DEGISKENI] = yazilacakSddl;
  const sonuc = spawnSync(powershellYolu(), ['-NoProfile', '-NonInteractive', '-EncodedCommand', KODLU_BETIK], {
    env: ortam,
    encoding: 'utf8',
    windowsHide: true,
    timeout: SURE_SINIRI_MS,
  });
  const hataTuru: VeriKokuGuvenlikHataTuru = yazilacakSddl === undefined ? 'okunamadi' : 'izin-uygulanamadi';
  if (sonuc.error || sonuc.status !== 0) throw new VeriKokuGuvenlikHatasi(hataTuru);
  const [kullanici = '', yazilisMetni = '', sddl = ''] = sonuc.stdout.split('\n');
  const kullaniciSid = kullanici.trim().toUpperCase();
  if (!TAM_SID.test(kullaniciSid)) throw new VeriKokuGuvenlikHatasi(hataTuru);
  // Yazılış ya kullanıcının kendi SID'idir ya da iki büyük harfli takma ad; başka her şey okunamamış sayılır.
  const yazilis = yazilisMetni.trim();
  if (!TAKMA_AD.test(yazilis) && yazilis.toUpperCase() !== kullaniciSid) throw new VeriKokuGuvenlikHatasi(hataTuru);
  try {
    return { kullaniciSid, tanim: sddlCoz(sddl, { sid: kullaniciSid, yazilis }) };
  } catch {
    throw new VeriKokuGuvenlikHatasi(hataTuru);
  }
}

function hedefSddl(kullaniciSid: string): string {
  return `D:PAI(A;OICI;FA;;;${kullaniciSid})(A;OICI;FA;;;BA)(A;OICI;FA;;;SY)`;
}

// Yol bir klasör olmalı; bağlantı (junction / sembolik bağ) ya da dosya güvenilmez. Yol yoksa 'yok'.
function klasorDurumu(veriKoku: string): 'yok' | 'klasor' {
  let bilgi: fs.Stats;
  try {
    bilgi = fs.lstatSync(veriKoku);
  } catch (hata) {
    if ((hata as NodeJS.ErrnoException).code === 'ENOENT') return 'yok';
    throw new VeriKokuGuvenlikHatasi('okunamadi');
  }
  if (bilgi.isSymbolicLink() || !bilgi.isDirectory()) throw new VeriKokuGuvenlikHatasi('guvenilmez', 'tur');
  return 'klasor';
}

function bosMu(veriKoku: string): boolean {
  try {
    return fs.readdirSync(veriKoku).length === 0;
  } catch {
    throw new VeriKokuGuvenlikHatasi('okunamadi');
  }
}

/**
 * Veri kökünü A1 tablosuna göre hazırlar: gerekirse yaratır, hedef izin biçimini uygular ve yeniden okuyup doğrular.
 * Güvenilmeyen kökte hiçbir şey yazmaz ve VeriKokuGuvenlikHatasi fırlatır.
 */
export function veriKokunuHazirla(veriKoku: string): { olusturuldu: boolean; izinUygulandi: boolean } {
  let olusturuldu = false;
  if (klasorDurumu(veriKoku) === 'yok') {
    try {
      // Yarış: klasör bu arada başkasınca yaratıldıysa mkdirSync undefined döner ve var olan kök yolu izlenir.
      olusturuldu = fs.mkdirSync(veriKoku, { recursive: true }) !== undefined;
    } catch {
      throw new VeriKokuGuvenlikHatasi('okunamadi');
    }
    klasorDurumu(veriKoku);
  }

  const once = guvenlikKos(veriKoku);
  const bastaBos = bosMu(veriKoku);
  const karar = kokKarari({ tanim: once.tanim, kullaniciSid: once.kullaniciSid, bosMu: bastaBos });
  if (karar.karar === 'reddet') throw new VeriKokuGuvenlikHatasi('guvenilmez', karar.neden);
  if (karar.karar === 'uygun') return { olusturuldu, izinUygulandi: false };

  const sonra = guvenlikKos(veriKoku, hedefSddl(once.kullaniciSid));
  const dogrulama = kokKarari({ tanim: sonra.tanim, kullaniciSid: sonra.kullaniciSid, bosMu: bastaBos });
  if (dogrulama.karar === 'reddet') throw new VeriKokuGuvenlikHatasi('guvenilmez', dogrulama.neden);
  if (dogrulama.karar !== 'uygun') throw new VeriKokuGuvenlikHatasi('izin-uygulanamadi');
  // Boş başlayan kök, izinler sıkılaşmadan önce doldurulmuş olabilir (yarış): o içerik güvenilmez.
  if (bastaBos && !bosMu(veriKoku)) throw new VeriKokuGuvenlikHatasi('guvenilmez', 'icerik');
  return { olusturuldu, izinUygulandi: true };
}
