// Kurucu ve kaldırıcı bekçisi (Y8-6 kartı KU-4; L2 – L5, M1, M2; Review Focus 1 – 5). Kaldırıcı bu bilgisayarda
// ÇALIŞTIRILMAZ: kurallar kurucu/installer.nsh ve kurucu/lisans.txt metninden statik okunur; gerçek davranışı sanal
// makine turu (K-14 … K-17) ölçer.
//
// installer.nsh satır satır okunur; LogicLib (`${If}` … `${EndIf}`, `${DoWhile}` … `${Loop}`), önişlemci (`!ifdef` …
// `!endif`) ve makro (`!macro` … `!macroend`) blokları yığınla izlenir: bir satırın "içinde" olduğu denetim, o satırda
// açık olan ve `${Else}` / `!else` dalına geçmemiş bloktur.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const MASAUSTU = path.resolve(import.meta.dirname, '..');
const NSH = path.join(MASAUSTU, 'kurucu', 'installer.nsh');
const LISANS = path.join(MASAUSTU, 'kurucu', 'lisans.txt');

const LANGSTRING_ADLARI = [
  'ilkadimProgramAcik',
  'ilkadimVeriSorusu',
  'ilkadimVeriOnayi',
  'ilkadimVeriKaldi',
  'ilkadimVeriSilindi',
  'ilkadimVeriSilinemedi',
] as const;

const M1_BASLIK = ['İLK ADIM — Okul Yönetim Sistemi', 'Kullanım Koşulları'];

// Y8-8b kartı K-YW-53 (kullanıcı onaylı hukuki metin): 1. maddenin satırı birebir bu iki cümledir; eski "dağıtılamaz,
// satılamaz" cümlesi dosyanın hiçbir yerinde geçmez.
const MADDE1_BASLIK = '1. Program';
const MADDE1_SATIRI = [
  'İLK ADIM, tek bir anaokulunun kayıt, kura, devam, aidat ve evrak işlerini tek bilgisayarda yürütmesi için hazırlanmıştır.',
  'Program ücretsizdir ve PolyForm Noncommercial 1.0.0 lisansıyla sunulur: okullar ve ticari amaç gütmeyen herkes kullanabilir, kopyalayabilir ve değiştirebilir; satılamaz ve ticari amaçla kullanılamaz. Lisansın tam metni kurulum klasöründeki LICENSE dosyasındadır.',
].join(' ');
const ESKI_KOSUL = 'dağıtılamaz, satılamaz';

interface Blok {
  acilis: string; // bloğu açan satır (kırpılmış)
  onceki: string; // açılıştan önceki kod satırı (kırpılmış)
  elseDali: boolean;
}

interface Satir {
  metin: string; // kırpılmış
  bloklar: readonly Blok[]; // bu satırda açık bloklar, dıştan içe
}

/** Yorumsuz kod satırları ve her birinde açık bloklar. */
function cozumle(nsh: string): Satir[] {
  const sonuc: Satir[] = [];
  const yigin: Blok[] = [];
  let onceki = '';
  for (const ham of nsh.split(/\r?\n/)) {
    const metin = ham.trim();
    if (metin === '' || metin.startsWith(';') || metin.startsWith('#')) continue;
    sonuc.push({ metin, bloklar: yigin.map((b) => ({ ...b })) });
    if (/^(\$\{(If|IfNot|Unless|DoWhile|DoUntil|Do)\}|!ifdef\s|!ifndef\s|!if\s|!macro\s)/.test(metin)) {
      yigin.push({ acilis: metin, onceki, elseDali: false });
    } else if (/^(\$\{(Else|ElseIf|ElseIfNot)\}|!else\b)/.test(metin)) {
      const ust = yigin.at(-1);
      if (ust) ust.elseDali = true;
    } else if (/^(\$\{(EndIf|EndUnless)\}|\$\{Loop(While|Until)?\}|!endif\b|!macroend\b)/.test(metin)) {
      yigin.pop();
    }
    onceki = metin;
  }
  return sonuc;
}

function icinde(satir: Satir, kosul: (b: Blok) => boolean): boolean {
  return satir.bloklar.some((b) => !b.elseDali && kosul(b));
}

const S_DENETIMI = (b: Blok): boolean => /^\$\{If\}\s+\$\{Errors\}$/.test(b.acilis) && /^\$\{GetOptions\}\s+\S+\s+"\/S"\s+\S+$/.test(b.onceki);
const GUNCELLEME_YOK = (b: Blok): boolean => /^\$\{IfNot\}\s+\$\{isUpdated\}$/.test(b.acilis);
const makroIcinde = (ad: string) => (b: Blok): boolean => b.acilis === `!macro ${ad}`;

// Değişkene değer yazan komutlar (hedef ilk argümandır); `${Makro}` çağrılarında hedef son argümandır.
const YAZAN_KOMUT = /^(StrCpy|ReadEnvStr|ReadRegStr|ReadINIStr|Pop|Exch|ExpandEnvStrings|GetFullPathName|IntOp)$/;
const LOGICLIB = /^\$\{(If|IfNot|ElseIf|AndIf|OrIf|DoWhile|DoUntil|Unless)\}$/;

/** `$ilkadimVeriKoku`ya değer yazan satırlar. */
function kokYazanlari(satirlar: readonly Satir[]): string[] {
  return satirlar
    .map((s) => s.metin)
    .filter((metin) => {
      const [komut, ...argumanlar] = metin.split(/\s+/);
      if (LOGICLIB.test(komut)) return false;
      if (komut.startsWith('${')) return argumanlar.at(-1) === '$ilkadimVeriKoku';
      return YAZAN_KOMUT.test(komut) && argumanlar[0] === '$ilkadimVeriKoku';
    });
}

/** Bozulan kuralların kimlikleri. */
function denetle(nsh: string, lisans: Buffer): string[] {
  const bulgular = new Set<string>();
  const satirlar = cozumle(nsh);

  // M1 / L2: lisans sayfası UTF-8 BOM ile başlar (NSIS Türkçe harfleri BOM'suz dosyada bozar) ve M1 başlığını taşır.
  const bom = lisans.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf]));
  const ilkSatirlar = lisans.subarray(3).toString('utf8').split(/\r?\n/).slice(0, 2);
  if (!bom || ilkSatirlar.join('\n') !== M1_BASLIK.join('\n')) bulgular.add('lisans-bom-baslik');

  // K-YW-53: 1. madde onaylı metindir; eski dağıtım yasağı kalmaz.
  const lisansSatirlari = lisans.toString('utf8').split(/\r?\n/);
  const madde1 = lisansSatirlari.indexOf(MADDE1_BASLIK);
  if (madde1 === -1 || lisansSatirlari[madde1 + 1] !== MADDE1_SATIRI || lisans.toString('utf8').includes(ESKI_KOSUL)) {
    bulgular.add('lisans-kosul');
  }

  // L5: altı LangString, yalnız Türkçe (1055), her biri bir kez.
  const langStringler = satirlar.map((s) => /^LangString\s+(\S+)\s+(\S+)\s/.exec(s.metin)).filter((m) => m !== null);
  const adlar = langStringler.map((m) => m[1]).sort();
  if (adlar.join(',') !== [...LANGSTRING_ADLARI].sort().join(',') || langStringler.some((m) => m[2] !== '1055')) {
    bulgular.add('langstring');
  }

  // L3.2: "veri silinecek" işareti tek yerde kurulur; o yer `/S` ve `--updated` denetimlerinin içindedir.
  const isaretler = satirlar.filter((s) => /^StrCpy\s+\$ilkadimVeriSil\s+"1"$/.test(s.metin));
  const isaretYazanlar = satirlar.filter((s) => /^\S+\s+\$ilkadimVeriSil\b/.test(s.metin) && !s.metin.startsWith('${'));
  if (
    isaretler.length !== 1 ||
    isaretYazanlar.length !== 1 ||
    !icinde(isaretler[0], S_DENETIMI) ||
    !icinde(isaretler[0], GUNCELLEME_YOK) ||
    !icinde(isaretler[0], makroIcinde('customUnInit'))
  ) {
    bulgular.add('isaret');
  }

  // L3.3: önbellek silme `--updated` denetiminin içindedir.
  const onbellek = satirlar.filter((s) => /\$\{ILKADIM_ONBELLEK\}/.test(s.metin) && !s.metin.startsWith('!define'));
  if (onbellek.length === 0 || onbellek.some((s) => !icinde(s, GUNCELLEME_YOK))) bulgular.add('onbellek');

  // L4: veri kökü yalnız `ProgramData` ortam değişkeninden okunur.
  if (kokYazanlari(satirlar).join('\n') !== ['ReadEnvStr $ilkadimVeriKoku "ProgramData"', 'StrCpy $ilkadimVeriKoku "$ilkadimVeriKoku\\IlkAdim"'].join('\n')) {
    bulgular.add('veri-koku');
  }

  // L4: silme yalnız ilkadimVeriyiSil makrosunda; boş değişken ve bağlantı (reparse) denetimi silmeden önce gelir;
  // silme `cmd.exe /c rd /s /q` (dosya için `del`) ile; korunan klasör atlanır.
  const silenler = satirlar.filter((s) => /cmd\.exe"?\s+\/c\s+(rd|rmdir|del|erase)\b/i.test(s.metin));
  const silmeMakrosu = satirlar.filter((s) => icinde(s, makroIcinde('ilkadimVeriyiSil'))).map((s) => s.metin);
  const ilkSilme = silmeMakrosu.findIndex((m) => /cmd\.exe"?\s+\/c\s+rd\s+\/s\s+\/q\s/.test(m));
  const bosDenetimi = silmeMakrosu.findIndex((m) => /^\$\{If\}\s+\$ilkadimVeriKoku\s+==\s+""$/.test(m));
  const baglantiDenetimi = silmeMakrosu.findIndex((m) => /^IntOp\s+(\$\S+)\s+\$\S+\s+&\s+0x400$/.test(m));
  const korunanAtlama = silmeMakrosu.findIndex((m) => /^\$\{AndIf\}\s+\$\S+\s+!=\s+"\$\{ILKADIM_KORUNAN\}"$/.test(m));
  if (
    silenler.length === 0 ||
    silenler.some((s) => !icinde(s, makroIcinde('ilkadimVeriyiSil'))) ||
    ilkSilme === -1 ||
    bosDenetimi === -1 ||
    baglantiDenetimi === -1 ||
    bosDenetimi > ilkSilme ||
    baglantiDenetimi > ilkSilme
  ) {
    bulgular.add('silme-oncesi-denetim');
  }

  // L4: NSIS'in özyinelemeli silmesi yalnız indirme önbelleğine uygulanır; veri kökü değişkenine asla.
  const rmdirler = satirlar.filter((s) => /^RMDir\b/i.test(s.metin));
  if (rmdirler.some((s) => s.metin !== 'RMDir /r "$LOCALAPPDATA\\${ILKADIM_ONBELLEK}"')) bulgular.add('rmdir');

  // L4 / K-Y8-26: korunan ad `yedekler` ve silme döngüsü onu atlar.
  const korunan = satirlar.filter((s) => /^!define\s+ILKADIM_KORUNAN\s/.test(s.metin)).map((s) => s.metin);
  if (korunan.join() !== '!define ILKADIM_KORUNAN "yedekler"' || korunanAtlama === -1 || korunanAtlama > ilkSilme) {
    bulgular.add('korunan');
  }

  // L3.1: kurucuda (kaldırıcı dışı dal) ve güncellemede şablonun _CHECK_APP_RUNNING makrosu aynen çağrılır.
  const sablonCagrilari = satirlar.filter((s) => s.metin === '!insertmacro _CHECK_APP_RUNNING' && icinde(s, makroIcinde('customCheckAppRunning')));
  const kaldiriciDisi = sablonCagrilari.some((s) =>
    s.bloklar.some((b) => b.acilis === '!ifdef BUILD_UNINSTALLER' && b.elseDali),
  );
  const guncellemede = sablonCagrilari.some(
    (s) => icinde(s, (b) => b.acilis === '!ifdef BUILD_UNINSTALLER') && icinde(s, (b) => /^\$\{If\}\s+\$\{isUpdated\}$/.test(b.acilis)),
  );
  if (!kaldiriciDisi || !guncellemede) bulgular.add('sablon-denetimi');

  // L3.1 / A1: program açıkken çıkış kodu 2; ileti yalnız `/S` yokken.
  const acik = satirlar.filter((s) => icinde(s, makroIcinde('ilkadimAcikMiDenetle'))).map((s) => s.metin);
  const seviye = acik.indexOf('SetErrorLevel 2');
  const iletiSatiri = satirlar.find((s) => /"\$\(ilkadimProgramAcik\)"/.test(s.metin));
  if (seviye === -1 || acik[seviye + 1] !== 'Quit' || !iletiSatiri || !icinde(iletiSatiri, S_DENETIMI)) bulgular.add('program-acik');

  // L3 son paragraf: ileti kutularına `/SD` verilmez; iki veri sorusunda varsayılan düğme Hayır.
  if (satirlar.some((s) => /^MessageBox\b.*\s\/SD\s/i.test(s.metin))) bulgular.add('sd');
  for (const ad of ['ilkadimVeriSorusu', 'ilkadimVeriOnayi']) {
    const soru = satirlar.find((s) => s.metin.startsWith('MessageBox') && s.metin.includes(`"$(${ad})"`));
    if (!soru || !/^MessageBox\s+MB_YESNO\|\S*MB_DEFBUTTON2\s/.test(soru.metin) || !/\sIDNO\s+\S+$/.test(soru.metin)) {
      bulgular.add('varsayilan-hayir');
    }
  }
  return [...bulgular].sort();
}

const NSH_METNI = fs.readFileSync(NSH, 'utf8');
const LISANS_BAYTLARI = fs.readFileSync(LISANS);

/** Metinde tam bir kez geçen parçayı değiştirir (örnek bozulmazsa test düşer). */
function boz(metin: string, eski: string | RegExp, yeni: string): string {
  const sonuc = metin.replace(eski, yeni);
  expect(sonuc, String(eski)).not.toBe(metin);
  return sonuc;
}

function bulgu(nsh: string, lisans: Buffer = LISANS_BAYTLARI): string[] {
  return denetle(nsh, lisans);
}

describe('kurucu-betik-bekcisi (kurucu/installer.nsh, kurucu/lisans.txt)', () => {
  it('KU-4: gerçek dosyalar bütün kurallara uyar', () => {
    expect(bulgu(NSH_METNI)).toEqual([]);
  });
});

describe('kurucu-betik-bekcisi (kural örnekleri: bozulan her örnek kırmızı)', () => {
  it('KU-4a: BOM\'suz ya da başlığı değişmiş lisans metni', () => {
    expect(bulgu(NSH_METNI, LISANS_BAYTLARI.subarray(3))).toEqual(['lisans-bom-baslik']);
    const baslik = Buffer.from(LISANS_BAYTLARI.toString('utf8').replace('Kullanım Koşulları', 'Lisans'), 'utf8');
    expect(bulgu(NSH_METNI, baslik)).toEqual(['lisans-bom-baslik']);
  });

  it('KU-4l (K-YW-53): 1. madde onaylı metinden ayrılırsa ya da eski dağıtım yasağı geri gelirse', () => {
    const metin = LISANS_BAYTLARI.toString('utf8');
    const eski = Buffer.from(boz(metin, /Program ücretsizdir .*LICENSE dosyasındadır\./, 'Program bu okulun kullanımına verilmiştir; başka kişi ya da kurumlara dağıtılamaz, satılamaz.'), 'utf8');
    expect(bulgu(NSH_METNI, eski)).toEqual(['lisans-kosul']);
    const harf = Buffer.from(boz(metin, 'ticari amaçla kullanılamaz', 'ticari amaçla kullanılmaz'), 'utf8');
    expect(bulgu(NSH_METNI, harf)).toEqual(['lisans-kosul']);
    const ekli = Buffer.from(boz(metin, /(8\. Başkalarına ait yazılımlar)/, `Program ${ESKI_KOSUL}.\r\n\r\n$1`), 'utf8');
    expect(bulgu(NSH_METNI, ekli)).toEqual(['lisans-kosul']);
  });

  it('KU-4b: eksik LangString ya da başka dil', () => {
    expect(bulgu(boz(NSH_METNI, /^\s*LangString ilkadimVeriSilinemedi .*\r?\n/m, ''))).toContain('langstring');
    expect(bulgu(boz(NSH_METNI, 'LangString ilkadimVeriKaldi 1055', 'LangString ilkadimVeriKaldi 1033'))).toEqual(['langstring']);
  });

  it('KU-4c: veri işareti sessiz kipte, güncellemede ya da ikinci yerde kurulabilirse', () => {
    // `/S` denetiminin dışına taşınmış işaret
    const sDisi = boz(NSH_METNI, /(\$\{GetOptions\} \$R0 "\/S" \$R1\r?\n\s*)\$\{If\} \$\{Errors\}/, '$1${If} 1 == 1');
    expect(bulgu(sDisi)).toContain('isaret');
    // `--updated` denetimi kaldırılmış
    const guncellemede = boz(NSH_METNI, /^(\s*)\$\{IfNot\} \$\{isUpdated\}(\r?\n\s*StrCpy \$ilkadimEtkilesimli)/m, '$1${If} 1 == 1$2');
    expect(bulgu(guncellemede)).toEqual(['isaret']);
    // ikinci yerde kurulan işaret
    const ikinci = boz(NSH_METNI, /^(\s*)(RMDir \/r .*)$/m, '$1$2\r\n$1StrCpy $ilkadimVeriSil "1"');
    expect(bulgu(ikinci)).toEqual(['isaret']);
  });

  it('KU-4d: önbellek silme güncellemede de çalışırsa', () => {
    const disarida = boz(NSH_METNI, /^(\s*)(RMDir \/r "\$LOCALAPPDATA\\\$\{ILKADIM_ONBELLEK\}")\r?\n/m, '');
    const tasinmis = boz(disarida, /^(!macro customUnInstall\r?\n)/m, '$1  RMDir /r "$LOCALAPPDATA\\${ILKADIM_ONBELLEK}"\r\n');
    expect(bulgu(tasinmis)).toEqual(['onbellek']);
  });

  it('KU-4e: veri kökü başka bir girdiden türetilirse', () => {
    const kayit = boz(NSH_METNI, 'ReadEnvStr $ilkadimVeriKoku "ProgramData"', 'ReadRegStr $ilkadimVeriKoku HKCU "Software\\IlkAdim" Veri');
    expect(bulgu(kayit)).toEqual(['veri-koku']);
    const parametre = boz(NSH_METNI, /^(\s*)(ReadEnvStr \$ilkadimVeriKoku "ProgramData")$/m, '$1$2\r\n$1${GetOptions} $R0 "/veri=" $ilkadimVeriKoku');
    expect(bulgu(parametre)).toEqual(['veri-koku']);
    const kurulum = boz(NSH_METNI, 'StrCpy $ilkadimVeriKoku "$ilkadimVeriKoku\\IlkAdim"', 'StrCpy $ilkadimVeriKoku "$INSTDIR\\IlkAdim"');
    expect(bulgu(kurulum)).toEqual(['veri-koku']);
  });

  it('KU-4f: boş değişken ya da bağlantı denetimi silmeden önce değilse', () => {
    const bossuz = boz(NSH_METNI, /^\s*\$\{If\} \$ilkadimVeriKoku == ""\r?\n\s*Goto ilkadimSilmeBitti\r?\n\s*\$\{EndIf\}\r?\n/m, '');
    expect(bulgu(bossuz)).toEqual(['silme-oncesi-denetim']);
    const baglantisiz = boz(NSH_METNI, /^\s*IntOp \$R1 \$R0 & 0x400\r?\n/m, '');
    expect(bulgu(baglantisiz)).toEqual(['silme-oncesi-denetim']);
    const disarida = boz(NSH_METNI, /^(!macro customUnInstall\r?\n)/m, '$1  nsExec::Exec `"$SYSDIR\\cmd.exe" /c rd /s /q "$ilkadimVeriKoku"`\r\n');
    expect(bulgu(disarida)).toEqual(['silme-oncesi-denetim']);
  });

  it('KU-4g: veri köküne NSIS özyinelemeli silmesi uygulanırsa', () => {
    const rmdir = boz(NSH_METNI, /^(\s*)(FindClose \$R3)$/m, '$1$2\r\n$1RMDir /r "$ilkadimVeriKoku"');
    expect(bulgu(rmdir)).toEqual(['rmdir']);
  });

  it('KU-4h: korunan ad değişir ya da silme döngüsü onu atlamazsa', () => {
    expect(bulgu(boz(NSH_METNI, '!define ILKADIM_KORUNAN "yedekler"', '!define ILKADIM_KORUNAN "yedek"'))).toEqual(['korunan']);
    const atlamasiz = boz(NSH_METNI, /^\s*\$\{AndIf\} \$R4 != "\$\{ILKADIM_KORUNAN\}"\r?\n(\s*System::Call)/m, '$1');
    expect(bulgu(atlamasiz)).toEqual(['korunan']);
  });

  it('KU-4i: kurucuda ya da güncellemede şablonun denetimi çağrılmazsa', () => {
    const kurucuda = boz(NSH_METNI, /(!else\r?\n)(\s*)!insertmacro _CHECK_APP_RUNNING/, '$1$2!insertmacro ilkadimAcikMiDenetle');
    expect(bulgu(kurucuda)).toEqual(['sablon-denetimi']);
    const guncellemede = boz(NSH_METNI, /(\$\{If\} \$\{isUpdated\}\r?\n)(\s*)!insertmacro _CHECK_APP_RUNNING/, '$1$2!insertmacro ilkadimAcikMiDenetle');
    expect(bulgu(guncellemede)).toEqual(['sablon-denetimi']);
  });

  it('KU-4j: program açıkken çıkış kodu 2 değilse ya da ileti sessiz kipte de çıkarsa', () => {
    expect(bulgu(boz(NSH_METNI, 'SetErrorLevel 2', 'SetErrorLevel 0'))).toEqual(['program-acik']);
    const sessizde = boz(NSH_METNI, /(\$\{GetOptions\} \$R1 "\/S" \$R2\r?\n\s*)\$\{If\} \$\{Errors\}/, '$1${If} 1 == 1');
    expect(bulgu(sessizde)).toEqual(['program-acik']);
  });

  it('KU-4k: ileti kutusuna `/SD` verilirse ya da veri sorusunun varsayılanı Evet olursa', () => {
    expect(bulgu(boz(NSH_METNI, '"$(ilkadimVeriKaldi)"', '"$(ilkadimVeriKaldi)" /SD IDOK'))).toEqual(['sd']);
    expect(bulgu(boz(NSH_METNI, 'MB_YESNO|MB_ICONEXCLAMATION|MB_DEFBUTTON2', 'MB_YESNO|MB_ICONEXCLAMATION'))).toEqual(['varsayilan-hayir']);
  });
});
