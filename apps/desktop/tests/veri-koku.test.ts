// Veri kökü izinleri (Y6-5 kartı P1, A1, G11, G12; güvenlik girdisi 2). İki bölüm: saf çözümleyici ve karar tablosu;
// os.tmpdir() altında gerçek klasörlerle veriKokunuHazirla. Gerçek bölüm yalnız kendi yarattığı geçici klasörlerin
// izinlerini değiştirir ve hepsini siler.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import {
  kokKarari,
  sddlCoz,
  veriKokunuHazirla,
  VeriKokuGuvenlikHatasi,
  type GuvenlikTanimi,
} from '../src/cekirdek/veri-koku.ts';

// spawnSync olduğu gibi koşar; yalnız "betik çıktısı" testleri tek çağrılık sahte çıktı verir (betikCiktisi).
vi.mock('node:child_process', async (asliniAl) => {
  const asil = await asliniAl<typeof import('node:child_process')>();
  return { ...asil, spawnSync: vi.fn(asil.spawnSync) };
});

const BA = 'S-1-5-32-544';
const SY = 'S-1-5-18';
const BU = 'S-1-5-32-545';
const KULLANICI = 'S-1-5-21-1111111111-2222222222-3333333333-1001';
const BASKA_KULLANICI = 'S-1-5-21-1111111111-2222222222-3333333333-1002';
// Yerleşik Yönetici (SID sonu 500): Windows bu hesabı o bilgisayarın SDDL'inde LA diye yazar (K-Y8-32).
const YERLESIK = 'S-1-5-21-1111111111-2222222222-3333333333-500';
const LA_HEDEF = 'O:LAD:PAI(A;OICI;FA;;;LA)(A;OICI;FA;;;BA)(A;OICI;FA;;;SY)';

// K4'teki iki biçim: yeni klasörün devralınmış üç satırı ve icacls / hedef biçim sonrası korumalı üç satır.
const DEVRALINMIS = `O:${KULLANICI}G:${KULLANICI}D:AI(A;OICIID;FA;;;SY)(A;OICIID;FA;;;BA)(A;OICIID;FA;;;${KULLANICI})`;
const HEDEF = `O:${KULLANICI}D:PAI(A;OICI;FA;;;SY)(A;OICI;FA;;;BA)(A;OICI;FA;;;${KULLANICI})`;

function karar(sddl: string, bosMu: boolean): ReturnType<typeof kokKarari> {
  return kokKarari({ tanim: sddlCoz(sddl), kullaniciSid: KULLANICI, bosMu });
}

describe('sddlCoz', () => {
  it('devralınmış biçim: sahip tam SID, devralma açık, üç satır (takma adlar tam SID)', () => {
    const t = sddlCoz(DEVRALINMIS);
    expect(t).toEqual<GuvenlikTanimi>({
      sahip: KULLANICI,
      devralmaKapali: false,
      satirlar: [
        { tur: 'A', bayraklar: 'OICIID', haklar: 'FA', kimlik: SY },
        { tur: 'A', bayraklar: 'OICIID', haklar: 'FA', kimlik: BA },
        { tur: 'A', bayraklar: 'OICIID', haklar: 'FA', kimlik: KULLANICI },
      ],
    });
  });

  it('PAI biçimi: devralma kapalı, üç satır', () => {
    const t = sddlCoz(HEDEF);
    expect(t.devralmaKapali).toBe(true);
    expect(t.satirlar.map((s) => [s.tur, s.bayraklar, s.haklar, s.kimlik])).toEqual([
      ['A', 'OICI', 'FA', SY],
      ['A', 'OICI', 'FA', BA],
      ['A', 'OICI', 'FA', KULLANICI],
    ]);
  });

  it('bayraksız D: bölümü (yeni klasörün okunan hâli) çözülür', () => {
    const t = sddlCoz(`O:${KULLANICI}D:(A;OICIID;FA;;;SY)`);
    expect(t.devralmaKapali).toBe(false);
    expect(t.satirlar).toHaveLength(1);
  });

  it('BA / SY takma adı ile tam SID aynı kimliğe çıkar', () => {
    const takma = sddlCoz('O:BAD:(A;OICI;FA;;;BA)(A;OICI;FA;;;SY)');
    const tam = sddlCoz(`O:${BA}D:(A;OICI;FA;;;${BA})(A;OICI;FA;;;${SY})`);
    expect(takma).toEqual(tam);
    expect(takma.sahip).toBe(BA);
  });

  it('S: bölümü taşıyan metin çözülür; denetim satırları izin listesine girmez', () => {
    const t = sddlCoz(`O:SYG:SYD:PAI(A;OICI;FA;;;SY)S:AI(AU;SAFA;FA;;;WD)`);
    expect(t.sahip).toBe(SY);
    expect(t.devralmaKapali).toBe(true);
    expect(t.satirlar).toEqual([{ tur: 'A', bayraklar: 'OICI', haklar: 'FA', kimlik: SY }]);
  });

  it('nesne ve koşullu satır alanları çözülür', () => {
    const t = sddlCoz(`O:SYD:(XA;;FX;;;${BU};(@User.Bolum == "x;y"))(OA;CI;CR;0e10c968-78fb-11d2-90d4-00c04f79dc55;;AU)`);
    expect(t.satirlar.map((s) => [s.tur, s.kimlik])).toEqual([
      ['XA', BU],
      ['OA', 'S-1-5-11'],
    ]);
  });

  it('boş izin listesi (D:NO_ACCESS_CONTROL) herkese tam izin satırı olarak çözülür', () => {
    const t = sddlCoz('O:SYD:NO_ACCESS_CONTROL');
    expect(t.satirlar).toEqual([{ tur: 'A', bayraklar: '', haklar: 'FA', kimlik: 'S-1-1-0' }]);
  });

  it.each([
    ['boş metin', ''],
    ['düz yazı', 'merhaba'],
    ['sahipsiz', '(A;;FA;;;SY)'],
    ['sahip bölümü yok', 'D:(A;;FA;;;SY)'],
    ['izin bölümü yok', 'O:SY'],
    ['kapanmamış parantez', 'O:SYD:(A;OICI;FA;;;SY'],
    ['eksik alan', 'O:SYD:(A;OICI;FA)'],
    ['satırlar arasında artık metin', 'O:SYD:(A;;FA;;;SY)x(A;;FA;;;BA)'],
    ['bozuk kimlik', 'O:SYD:(A;;FA;;;S-1-x)'],
    ['bozuk sahip', 'O:S-1-D:(A;;FA;;;SY)'],
    ['bilinmeyen bayrak', 'O:SYD:QQ(A;;FA;;;SY)'],
    ['iki kez sahip', 'O:SYO:BAD:(A;;FA;;;SY)'],
  ])('bozuk metin hata fırlatır: %s', (_ad, sddl) => {
    expect(() => sddlCoz(sddl)).toThrow();
  });
});

describe('kokKarari (A1 tablosu)', () => {
  it('klasör yok — yeni yaratılmış kök (boş, devralınmış üç güvenilir satır) → uygula', () => {
    expect(karar(DEVRALINMIS, true)).toEqual({ karar: 'uygula' });
  });

  it('boş kök, güvenilir sahip, yabancı satırlı → uygula', () => {
    expect(karar(`${DEVRALINMIS}(A;OICI;0x1200a9;;;${BU})(A;;FA;;;${BASKA_KULLANICI})`, true)).toEqual({ karar: 'uygula' });
  });

  it('dolu kök, bütün satırlar güvenilir izin, hedef biçimde → uygun', () => {
    expect(karar(HEDEF, false)).toEqual({ karar: 'uygun' });
  });

  it('dolu kök, bütün satırlar güvenilir izin, hedef biçimde değil → uygula', () => {
    expect(karar(DEVRALINMIS, false)).toEqual({ karar: 'uygula' });
  });

  it('güvenilmeyen sahip: boş da dolu da → reddet (sahip)', () => {
    const yabanci = HEDEF.replace(`O:${KULLANICI}`, `O:${BASKA_KULLANICI}`);
    expect(karar(yabanci, true)).toEqual({ karar: 'reddet', neden: 'sahip' });
    expect(karar(yabanci, false)).toEqual({ karar: 'reddet', neden: 'sahip' });
  });

  it('dolu kök, yabancı kimlik satırı → reddet (izin)', () => {
    expect(karar(`${HEDEF}(A;OICI;FA;;;${BASKA_KULLANICI})`, false)).toEqual({ karar: 'reddet', neden: 'izin' });
  });

  it('dolu ve ret türünde (D) satır → reddet (izin), kimlik güvenilir olsa da', () => {
    expect(karar(`O:${KULLANICI}D:PAI(D;OICI;FA;;;SY)(A;OICI;FA;;;BA)(A;OICI;FA;;;${KULLANICI})`, false)).toEqual({
      karar: 'reddet',
      neden: 'izin',
    });
  });

  it('sahibi Administrators ya da SYSTEM → güvenilir', () => {
    expect(karar(HEDEF.replace(`O:${KULLANICI}`, 'O:BA'), false)).toEqual({ karar: 'uygun' });
    expect(karar(HEDEF.replace(`O:${KULLANICI}`, 'O:SY'), false)).toEqual({ karar: 'uygun' });
  });

  it('Users satırı taşıyan dolu kök → reddet (izin); aynı satırla boş kök → uygula', () => {
    const users = `${HEDEF}(A;OICI;0x1200a9;;;BU)`;
    expect(karar(users, false)).toEqual({ karar: 'reddet', neden: 'izin' });
    expect(karar(users, true)).toEqual({ karar: 'uygula' });
  });

  it('boş ve zaten hedef biçimde → uygun (yazma yok)', () => {
    expect(karar(HEDEF, true)).toEqual({ karar: 'uygun' });
  });

  it('hedef biçim tam üç satırdır: güvenilir kimliğin eksik ya da kısıtlı satırı → uygula', () => {
    expect(karar(`O:${KULLANICI}D:PAI(A;OICI;FA;;;SY)(A;OICI;FA;;;${KULLANICI})`, false)).toEqual({ karar: 'uygula' });
    expect(karar(`O:${KULLANICI}D:PAI(A;OICI;FA;;;SY)(A;OICI;FA;;;BA)(A;OICI;0x1200a9;;;${KULLANICI})`, false)).toEqual({
      karar: 'uygula',
    });
    expect(karar(`O:${KULLANICI}D:PAI(A;OI;FA;;;SY)(A;OICI;FA;;;BA)(A;OICI;FA;;;${KULLANICI})`, false)).toEqual({
      karar: 'uygula',
    });
    expect(karar(`${HEDEF}(A;OICI;FA;;;SY)`, false)).toEqual({ karar: 'uygula' });
  });

  it('tam denetim onaltılı yazımı (0x1f01ff) FA ile aynı sayılır', () => {
    expect(karar(HEDEF.replaceAll(';FA;', ';0x1f01ff;'), false)).toEqual({ karar: 'uygun' });
  });
});

describe('kullanıcının SDDL yazılışı (K-Y8-32)', () => {
  const yerlesik = { sid: YERLESIK, yazilis: 'LA' };

  it("kullanıcı SDDL'de LA diye yazılmışken hedef biçim uygun sayılır", () => {
    const tanim = sddlCoz(LA_HEDEF, yerlesik);
    expect(tanim.satirlar.map((s) => s.kimlik)).toEqual([YERLESIK, BA, SY]);
    expect(kokKarari({ tanim, kullaniciSid: YERLESIK, bosMu: false })).toEqual({ karar: 'uygun' });
    expect(kokKarari({ tanim, kullaniciSid: YERLESIK, bosMu: true })).toEqual({ karar: 'uygun' });
  });

  it("sahip LA ve yazılış LA → sahip güvenilir (kullanıcının SID'i)", () => {
    const tanim = sddlCoz(LA_HEDEF, yerlesik);
    expect(tanim.sahip).toBe(YERLESIK);
    expect(kokKarari({ tanim, kullaniciSid: YERLESIK, bosMu: false }).neden).toBeUndefined();
  });

  it('yazılış tam SID iken izin listesindeki LA yabancıdır: dolu kök reddet (izin), boş kök uygula', () => {
    const tanim = sddlCoz(`${HEDEF}(A;OICI;FA;;;LA)`, { sid: KULLANICI, yazilis: KULLANICI });
    expect(tanim.satirlar.at(-1)?.kimlik).toBe('LA');
    expect(kokKarari({ tanim, kullaniciSid: KULLANICI, bosMu: false })).toEqual({ karar: 'reddet', neden: 'izin' });
    expect(kokKarari({ tanim, kullaniciSid: KULLANICI, bosMu: true })).toEqual({ karar: 'uygula' });
  });

  it('yazılış tam SID iken sahip LA yabancıdır → reddet (sahip)', () => {
    const tanim = sddlCoz(HEDEF.replace(`O:${KULLANICI}`, 'O:LA'), { sid: KULLANICI, yazilis: KULLANICI });
    expect(kokKarari({ tanim, kullaniciSid: KULLANICI, bosMu: true })).toEqual({ karar: 'reddet', neden: 'sahip' });
  });

  it('yazılış LA iken tabloda olmayan başka takma ad yabancı kalır → dolu kök reddet (izin)', () => {
    const tanim = sddlCoz(`${LA_HEDEF}(A;OICI;FA;;;LG)`, yerlesik);
    expect(tanim.satirlar.at(-1)?.kimlik).toBe('LG');
    expect(kokKarari({ tanim, kullaniciSid: YERLESIK, bosMu: false })).toEqual({ karar: 'reddet', neden: 'izin' });
  });

  it('kullanıcı verilmezse LA olduğu gibi kalır (önceki davranış)', () => {
    const tanim = sddlCoz(LA_HEDEF);
    expect(tanim.sahip).toBe('LA');
    expect(tanim.satirlar.map((s) => s.kimlik)).toEqual(['LA', BA, SY]);
    expect(kokKarari({ tanim, kullaniciSid: YERLESIK, bosMu: false })).toEqual({ karar: 'reddet', neden: 'sahip' });
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Gerçek klasörler (os.tmpdir() altında)

const SISTEM = process.env.SystemRoot ?? 'C:\\Windows';
const POWERSHELL = path.join(SISTEM, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
const ICACLS = path.join(SISTEM, 'System32', 'icacls.exe');
const SURE = 60_000;

const acilanlar: string[] = [];
afterAll(() => {
  for (const yol of acilanlar) fs.rmSync(yol, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

function geciciKlasor(ad = 'ilkadim-p1-'): string {
  const yol = fs.mkdtempSync(path.join(os.tmpdir(), ad));
  acilanlar.push(yol);
  return yol;
}

// Testin kendi okuması (ürün kodundan bağımsız): geçerli kullanıcının SID'i, o SID'in SDDL yazılışı ve sahip + izin
// listesi SDDL'i.
function izinOku(yol: string): { kullanici: string; yazilis: string; sddl: string } {
  const betik =
    "$ErrorActionPreference = 'Stop'; $b = [System.Security.AccessControl.AccessControlSections]'Owner, Access'; " +
    '$k = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value; ' +
    "$y = (New-Object System.Security.AccessControl.RawSecurityDescriptor -ArgumentList ('O:' + $k)).GetSddlForm([System.Security.AccessControl.AccessControlSections]::Owner).Substring(2); " +
    '$s = (New-Object System.IO.DirectoryInfo -ArgumentList $env:TEST_YOLU).GetAccessControl($b).GetSecurityDescriptorSddlForm($b); ' +
    '[Console]::Out.Write($k + [char]10 + $y + [char]10 + $s)';
  const r = spawnSync(POWERSHELL, ['-NoProfile', '-NonInteractive', '-Command', betik], {
    env: { ...process.env, TEST_YOLU: yol },
    encoding: 'utf8',
    windowsHide: true,
    timeout: 30_000,
  });
  expect(r.status, r.stderr).toBe(0);
  const [kullanici, yazilis, sddl] = r.stdout.trim().split('\n');
  return { kullanici: kullanici.trim(), yazilis: yazilis.trim(), sddl: sddl.trim() };
}

function izinCoz(yol: string): { kullanici: string; tanim: GuvenlikTanimi } {
  const { kullanici, yazilis, sddl } = izinOku(yol);
  return { kullanici, tanim: sddlCoz(sddl, { sid: kullanici, yazilis }) };
}

function icacls(...argumanlar: string[]): void {
  const r = spawnSync(ICACLS, argumanlar, { encoding: 'latin1', windowsHide: true, timeout: 30_000 });
  expect(r.status, r.stdout + r.stderr).toBe(0);
}

function hedefBicimdeMi(yol: string): void {
  const { kullanici, tanim: t } = izinCoz(yol);
  expect(t.devralmaKapali).toBe(true);
  expect(t.satirlar).toHaveLength(3);
  expect(new Set(t.satirlar.map((s) => s.kimlik))).toEqual(new Set([kullanici, BA, SY]));
  for (const s of t.satirlar) {
    expect(s.tur).toBe('A');
    expect(s.bayraklar).toBe('OICI');
    expect(s.haklar).toBe('FA');
  }
}

function hataYakala(is: () => unknown): unknown {
  try {
    is();
  } catch (hata) {
    return hata;
  }
  return null;
}

describe('veriKokunuHazirla (gerçek klasör)', () => {
  it('olmayan yol: yaratılır, hedef biçim uygulanır', () => {
    const kok = path.join(geciciKlasor(), 'veri');
    expect(veriKokunuHazirla(kok)).toEqual({ olusturuldu: true, izinUygulandi: true });
    expect(fs.readdirSync(kok)).toEqual([]);
    hedefBicimdeMi(kok);
  }, SURE);

  it('var olan dolu ve devralınmış kök hedef biçime getirilir, içindeki dosya durur; ikinci çağrı yazmaz', () => {
    const kok = geciciKlasor();
    fs.writeFileSync(path.join(kok, 'icerik.txt'), 'duruyor');
    const once = sddlCoz(izinOku(kok).sddl);
    expect(once.devralmaKapali).toBe(false);
    expect(veriKokunuHazirla(kok)).toEqual({ olusturuldu: false, izinUygulandi: true });
    hedefBicimdeMi(kok);
    expect(fs.readFileSync(path.join(kok, 'icerik.txt'), 'utf8')).toBe('duruyor');
    expect(veriKokunuHazirla(kok)).toEqual({ olusturuldu: false, izinUygulandi: false });
  }, SURE);

  it('boş köke Users için açık okuma izni eklenmişken: satır kalkar', () => {
    const kok = geciciKlasor();
    icacls(kok, '/grant', `*${BU}:(OI)(CI)R`);
    expect(sddlCoz(izinOku(kok).sddl).satirlar.some((s) => s.kimlik === BU)).toBe(true);
    expect(veriKokunuHazirla(kok)).toEqual({ olusturuldu: false, izinUygulandi: true });
    hedefBicimdeMi(kok);
    expect(sddlCoz(izinOku(kok).sddl).satirlar.some((s) => s.kimlik === BU)).toBe(false);
  }, SURE);

  it('dolu köke Users izni eklenmişken: guvenilmez, izin listesi değişmez, iletide yol ve kimlik yok', () => {
    const kok = geciciKlasor();
    fs.writeFileSync(path.join(kok, 'icerik.txt'), 'x');
    icacls(kok, '/grant', `*${BU}:(OI)(CI)R`);
    const once = izinOku(kok);
    const hata = hataYakala(() => veriKokunuHazirla(kok));
    expect(hata).toBeInstanceOf(VeriKokuGuvenlikHatasi);
    expect((hata as VeriKokuGuvenlikHatasi).tur).toBe('guvenilmez');
    expect(izinOku(kok).sddl).toBe(once.sddl);
    const ileti = `${(hata as Error).message}\n${String((hata as Error).stack)}`;
    expect(ileti).not.toContain(kok);
    expect(ileti).not.toContain(path.basename(kok));
    expect(ileti).not.toContain(once.kullanici);
  }, SURE);

  it('hazırlanan kökte sonradan yaratılan calisma klasörü ve dosyası yalnız üç güvenilir satırı taşır (G12)', () => {
    const kok = path.join(geciciKlasor(), 'veri');
    veriKokunuHazirla(kok);
    const calisma = path.join(kok, 'calisma');
    fs.mkdirSync(calisma);
    const dosya = path.join(calisma, 'initdb-deneme.tmp');
    fs.writeFileSync(dosya, 'x', { flag: 'wx' });
    const { kullanici, tanim } = izinCoz(calisma);
    expect(new Set(tanim.satirlar.map((s) => s.kimlik))).toEqual(new Set([kullanici, BA, SY]));
    const r = spawnSync(ICACLS, [dosya], { encoding: 'latin1', windowsHide: true, timeout: 30_000 });
    expect(r.status).toBe(0);
    // Dosya satırı: yol + kimlik:(I)(F) satırları + boş satır + özet; kimlik satırı tam üç.
    expect(r.stdout.split(/\r?\n/).filter((s) => /:\(I\)/.test(s))).toHaveLength(3);
  }, SURE);

  it("boşluk ve kesme işareti içeren klasör adı çalışır", () => {
    const kok = path.join(geciciKlasor(), "okul o'nun verisi");
    expect(veriKokunuHazirla(kok)).toEqual({ olusturuldu: true, izinUygulandi: true });
    hedefBicimdeMi(kok);
  }, SURE);

  it('bağlantı (junction) olan kök reddedilir, hedefin izinleri değişmez', () => {
    const ust = geciciKlasor();
    const hedef = path.join(ust, 'hedef');
    fs.mkdirSync(hedef);
    const once = izinOku(hedef).sddl;
    const kok = path.join(ust, 'kok');
    fs.symlinkSync(hedef, kok, 'junction');
    const hata = hataYakala(() => veriKokunuHazirla(kok));
    expect(hata).toBeInstanceOf(VeriKokuGuvenlikHatasi);
    expect((hata as VeriKokuGuvenlikHatasi).tur).toBe('guvenilmez');
    expect(izinOku(hedef).sddl).toBe(once);
  }, SURE);

  it('kök yerinde dosya varsa guvenilmez', () => {
    const kok = path.join(geciciKlasor(), 'dosya');
    fs.writeFileSync(kok, 'x');
    const hata = hataYakala(() => veriKokunuHazirla(kok));
    expect(hata).toBeInstanceOf(VeriKokuGuvenlikHatasi);
    expect((hata as VeriKokuGuvenlikHatasi).tur).toBe('guvenilmez');
  }, SURE);
});

// Betiğin bir sonraki çağrısı yerine verilen sahte çıktı (kullanıcı SID'i, yazılış, SDDL satırları).
function betikCiktisi(stdout: string): void {
  vi.mocked(spawnSync).mockReturnValueOnce({ pid: 0, output: [], stdout, stderr: '', status: 0, signal: null } as never);
}

describe('veriKokunuHazirla (betik çıktısında kullanıcının yazılışı, K-Y8-32)', () => {
  it('yazılış LA, kök LA + BA + SY hedef biçiminde → uygun, yazma yok', () => {
    const kok = geciciKlasor();
    const cagriOnce = vi.mocked(spawnSync).mock.calls.length;
    betikCiktisi(`${YERLESIK}\nLA\n${LA_HEDEF}`);
    expect(veriKokunuHazirla(kok)).toEqual({ olusturuldu: false, izinUygulandi: false });
    expect(vi.mocked(spawnSync).mock.calls.length - cagriOnce).toBe(1);
  });

  it.each([
    ['yazılış boş', `${KULLANICI}\n\n${HEDEF}`],
    ['yazılış tek harf', `${KULLANICI}\nL\n${HEDEF}`],
    ['yazılış küçük harfli takma ad', `${KULLANICI}\nla\n${HEDEF}`],
    ['yazılış başka bir SID', `${KULLANICI}\n${BASKA_KULLANICI}\n${HEDEF}`],
    ['yazılış satırı yok (iki satırlık çıktı)', `${KULLANICI}\n${HEDEF}`],
  ])('yazılış okunamaz ya da biçimsiz → okunamadi: %s', (_ad, stdout) => {
    const kok = geciciKlasor();
    betikCiktisi(stdout);
    const hata = hataYakala(() => veriKokunuHazirla(kok));
    expect(hata).toBeInstanceOf(VeriKokuGuvenlikHatasi);
    expect((hata as VeriKokuGuvenlikHatasi).tur).toBe('okunamadi');
  });
});
