// Dosya açıcı (Y7-1 kartı A5, G15, P3-3 / P3-4 / P3-7). `electron`ın `shell` ve `dialog` nesneleri taklit edilir;
// `fetch` sahtedir; yazılan her dosya bu testin `os.tmpdir()` altında yarattığı geçici klasöre düşer. Gerçek program
// açılmaz.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Gunluk } from '../src/cekirdek/gunluk.ts';

const openPath = vi.fn<(yol: string) => Promise<string>>();
const showMessageBox = vi.fn<(...argumanlar: unknown[]) => Promise<{ response: number }>>();

vi.mock('electron', () => ({
  shell: { openPath: (yol: string) => openPath(yol) },
  dialog: { showMessageBox: (...argumanlar: unknown[]) => showMessageBox(...argumanlar) },
}));

const { dosyaAcici, TUR_UZANTILARI } = await import('../src/ana/kopruler/dosya-ac.ts');
const { ANA_MESAJLAR } = await import('../src/mesajlar/ana.ts');

// Adreste geçen her bölüm: dosya adına, günlüğe ve hata kutusuna girmemeli.
const NESNE = 'okul-7/children/cocuk-9/kimlik-fotokopisi/Ozel Ad';
const BELIRTEC = 'gizli-belirtec-abc123';
const ADRES = `http://127.0.0.1:54491/storage/v1/object/sign/documents/${encodeURI(NESNE)}?token=${BELIRTEC}`;
const ADRES_BOLUMLERI = ['127.0.0.1', '54491', 'storage', 'sign', 'documents', 'okul-7', 'children', 'cocuk-9', 'kimlik-fotokopisi', 'Ozel', BELIRTEC, 'token'];

function sahteGunluk(): Gunluk & { satirlar: string[] } {
  const satirlar: string[] = [];
  const yaz = (duzey: string, olay: string, ayrinti?: unknown): void => void satirlar.push(JSON.stringify([duzey, olay, ayrinti]));
  return {
    satirlar,
    bilgi: (o, a) => yaz('bilgi', o, a),
    uyari: (o, a) => yaz('uyari', o, a),
    hata: (o, h, a) => yaz('hata', o, { hata: String(h), a }),
  };
}

function yanit(durum: number, tur: string | null, bayt = new Uint8Array([1, 2, 3, 4])): Response {
  const basliklar = new Headers();
  if (tur !== null) basliklar.set('content-type', tur);
  return new Response(bayt, { status: durum, headers: basliklar });
}

/** Klasör altındaki bütün dosyalar (özyinelemeli, mutlak yol). */
function dosyalar(klasor: string): string[] {
  if (!fs.existsSync(klasor)) return [];
  return fs
    .readdirSync(klasor, { recursive: true, withFileTypes: true })
    .filter((g) => g.isFile())
    .map((g) => path.join(g.parentPath, g.name));
}

let kok: string;
let goruntuleDizini: string;
let gunluk: ReturnType<typeof sahteGunluk>;
let fetchSahte: ReturnType<typeof vi.fn<(adres: string) => Promise<Response>>>;

beforeEach(() => {
  kok = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-dosya-ac-'));
  goruntuleDizini = path.join(kok, 'calisma', 'goruntule');
  gunluk = sahteGunluk();
  openPath.mockReset().mockResolvedValue('');
  showMessageBox.mockReset().mockResolvedValue({ response: 0 });
  fetchSahte = vi.fn<(adres: string) => Promise<Response>>();
  vi.stubGlobal('fetch', fetchSahte);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  fs.rmSync(kok, { recursive: true, force: true });
});

function acici(): ReturnType<typeof dosyaAcici> {
  return dosyaAcici({ goruntuleDizini, gunluk });
}

/** Hata kutusu gösterilmedi, dosya yazıldı ve tam bir kez açıldı; açılan yol döner. */
function acildi(): string {
  expect(showMessageBox).not.toHaveBeenCalled();
  expect(openPath).toHaveBeenCalledTimes(1);
  const yol = openPath.mock.calls[0][0];
  expect(dosyalar(goruntuleDizini)).toEqual([yol]);
  return yol;
}

/** Dosya yazılmadı, program açılmadı, verilen ayrıntıyla tek hata kutusu çıktı. */
function acilmadi(ayrinti: string): void {
  expect(openPath).not.toHaveBeenCalled();
  expect(dosyalar(goruntuleDizini)).toEqual([]);
  expect(showMessageBox).toHaveBeenCalledTimes(1);
  const secenekler = showMessageBox.mock.calls[0].at(-1) as { type: string; message: string; detail: string };
  expect(secenekler.type).toBe('error');
  expect(secenekler.message).toBe(ANA_MESAJLAR.dosyaAc.basarisiz);
  expect(secenekler.detail).toBe(ayrinti);
}

function gunlukTemiz(): void {
  for (const satir of gunluk.satirlar) {
    for (const bolum of ADRES_BOLUMLERI) expect(satir, bolum).not.toContain(bolum);
    expect(satir).not.toContain('belge-');
    expect(satir).not.toContain(kok);
  }
}

describe('TUR_UZANTILARI', () => {
  it('A-1: G15 eşlemesi birebir (altı satır)', () => {
    expect(TUR_UZANTILARI).toStrictEqual({
      'application/pdf': 'pdf',
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'video/mp4': 'mp4',
      'video/webm': 'webm',
    });
    expect(Object.isFrozen(TUR_UZANTILARI)).toBe(true);
  });
});

describe('dosyaAcici.ac', () => {
  for (const [tur, uzanti] of Object.entries({
    'application/pdf': 'pdf',
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
  })) {
    it(`A-2: ${tur} → .${uzanti} yazılır, baytlar eşit ve openPath o yolla çağrılır`, async () => {
      const bayt = new Uint8Array([37, 80, 68, 70, 0, 255]);
      fetchSahte.mockResolvedValue(yanit(200, tur, bayt));
      await acici().ac(ADRES, null);
      expect(fetchSahte).toHaveBeenCalledTimes(1);
      expect(fetchSahte.mock.calls[0][0]).toBe(ADRES);
      const yol = acildi();
      expect(path.extname(yol)).toBe(`.${uzanti}`);
      expect(new Uint8Array(fs.readFileSync(yol))).toEqual(bayt);
      gunlukTemiz();
    });
  }

  it('A-3: yazılan yol goruntuleDizini altında, <rastgele>\\belge-<rastgele>.<uzantı> biçiminde; adresin hiçbir bölümü adda yok', async () => {
    fetchSahte.mockResolvedValue(yanit(200, 'application/pdf'));
    await acici().ac(ADRES, null);
    const yol = acildi();
    const goreli = path.relative(goruntuleDizini, yol);
    expect(path.isAbsolute(goreli)).toBe(false);
    expect(goreli.startsWith('..')).toBe(false);
    const bolumler = goreli.split(path.sep);
    expect(bolumler).toHaveLength(2);
    expect(bolumler[0]).toMatch(/^[0-9a-f]{16,}$/);
    expect(bolumler[1]).toMatch(/^belge-[0-9a-f]{16,}\.pdf$/);
    for (const bolum of ADRES_BOLUMLERI) expect(goreli, bolum).not.toContain(bolum);
  });

  it('A-4: iki açılış iki ayrı klasör ve ad üretir', async () => {
    fetchSahte.mockImplementation(async () => yanit(200, 'image/png'));
    const a = acici();
    await a.ac(ADRES, null);
    await a.ac(ADRES, null);
    const [bir, iki] = openPath.mock.calls.map((c) => c[0]);
    expect(path.dirname(bir)).not.toBe(path.dirname(iki));
    expect(path.basename(bir)).not.toBe(path.basename(iki));
  });

  it('A-5: tür başlığındaki parametre ve büyük harf yok sayılır', async () => {
    fetchSahte.mockResolvedValue(yanit(200, 'Application/PDF; charset=binary'));
    await acici().ac(ADRES, null);
    expect(path.extname(acildi())).toBe('.pdf');
  });

  for (const tur of ['text/html', 'application/x-msdownload', 'application/octet-stream', 'image/svg+xml', 'constructor', 'toString', '']) {
    it(`A-6: eşlemede olmayan tür ${JSON.stringify(tur)} → dosya yazılmaz, açılmaz, hata kutusu`, async () => {
      fetchSahte.mockResolvedValue(yanit(200, tur));
      await acici().ac(ADRES, null);
      acilmadi(ANA_MESAJLAR.dosyaAc.turDesteklenmiyor);
      gunlukTemiz();
    });
  }

  it('A-7: tür başlığı olmayan yanıt → dosya yazılmaz, açılmaz, hata kutusu', async () => {
    fetchSahte.mockResolvedValue(yanit(200, null));
    await acici().ac(ADRES, null);
    acilmadi(ANA_MESAJLAR.dosyaAc.turDesteklenmiyor);
  });

  for (const durum of [401, 403, 404, 416, 500]) {
    it(`A-8: ${durum} yanıtı (türü pdf olsa da) → dosya yazılmaz, açılmaz, hata kutusu`, async () => {
      fetchSahte.mockResolvedValue(yanit(durum, 'application/pdf'));
      await acici().ac(ADRES, null);
      acilmadi(ANA_MESAJLAR.dosyaAc.okunamadi);
      expect(gunluk.satirlar.join('\n')).toContain(String(durum));
      gunlukTemiz();
    });
  }

  it('A-9: fetch hata fırlatırsa ac fırlatmaz; dosya yazılmaz, hata kutusu', async () => {
    fetchSahte.mockRejectedValue(new TypeError(`fetch failed ${ADRES}`));
    await expect(acici().ac(ADRES, null)).resolves.toBeUndefined();
    acilmadi(ANA_MESAJLAR.dosyaAc.okunamadi);
    gunlukTemiz();
  });

  it('A-10: openPath hata metni dönerse hata kutusu çıkar ve yazılan dosya silinir', async () => {
    fetchSahte.mockResolvedValue(yanit(200, 'application/pdf'));
    openPath.mockResolvedValue('No application is associated with the specified file');
    await acici().ac(ADRES, null);
    expect(openPath).toHaveBeenCalledTimes(1);
    expect(dosyalar(goruntuleDizini)).toEqual([]);
    expect(showMessageBox).toHaveBeenCalledTimes(1);
    const secenekler = showMessageBox.mock.calls[0].at(-1) as { detail: string };
    expect(secenekler.detail).toBe(ANA_MESAJLAR.dosyaAc.programYok);
    gunlukTemiz();
    expect(gunluk.satirlar.join('\n')).not.toContain('No application');
  });

  it('A-11: openPath hata fırlatırsa ac fırlatmaz; hata kutusu çıkar', async () => {
    fetchSahte.mockResolvedValue(yanit(200, 'application/pdf'));
    openPath.mockRejectedValue(new Error('beklenmeyen'));
    await expect(acici().ac(ADRES, null)).resolves.toBeUndefined();
    expect(showMessageBox).toHaveBeenCalledTimes(1);
    expect(dosyalar(goruntuleDizini)).toEqual([]);
  });

  it('A-12: hata kutusu canlı pencereye bağlanır; yok edilmiş pencerede bağımsız açılır', async () => {
    fetchSahte.mockImplementation(async () => yanit(404, null));
    const canli = { isDestroyed: () => false };
    await acici().ac(ADRES, canli as never);
    expect(showMessageBox.mock.calls[0]).toHaveLength(2);
    expect(showMessageBox.mock.calls[0][0]).toBe(canli);
    await acici().ac(ADRES, { isDestroyed: () => true } as never);
    expect(showMessageBox.mock.calls[1]).toHaveLength(1);
  });

  it('A-13: hata kutusu gösterilemezse ac yine fırlatmaz', async () => {
    fetchSahte.mockResolvedValue(yanit(404, null));
    showMessageBox.mockRejectedValue(new Error('kutu yok'));
    await expect(acici().ac(ADRES, null)).resolves.toBeUndefined();
  });

  it('A-14 (P3-7): başarılı açılışta günlük yalnız uzantı, bayt ve durum taşır', async () => {
    fetchSahte.mockResolvedValue(yanit(200, 'image/jpeg', new Uint8Array(10)));
    await acici().ac(ADRES, null);
    expect(gunluk.satirlar).toEqual([JSON.stringify(['bilgi', 'dosya-ac', { uzanti: 'jpg', bayt: 10, durum: 'acildi' }])]);
  });
});

describe('dosyaAcici.bosalt', () => {
  it('B-1: goruntule klasörünün içeriği silinir', async () => {
    fetchSahte.mockImplementation(async () => yanit(200, 'application/pdf'));
    const a = acici();
    await a.ac(ADRES, null);
    await a.ac(ADRES, null);
    expect(dosyalar(goruntuleDizini)).toHaveLength(2);
    a.bosalt();
    expect(dosyalar(goruntuleDizini)).toEqual([]);
    expect(fs.existsSync(kok)).toBe(true);
  });

  it('B-2: klasör yokken fırlatmaz', () => {
    expect(fs.existsSync(goruntuleDizini)).toBe(false);
    expect(() => acici().bosalt()).not.toThrow();
  });

  it('B-3: silinemeyen (kilitli) dosya varken fırlatmaz; öbürleri silinir, günlükte yalnız sayı', () => {
    const kilitli = path.join(goruntuleDizini, 'aaaa', 'belge-1.pdf');
    const serbest = path.join(goruntuleDizini, 'bbbb', 'belge-2.pdf');
    for (const dosya of [kilitli, serbest]) {
      fs.mkdirSync(path.dirname(dosya), { recursive: true });
      fs.writeFileSync(dosya, 'x');
    }
    const gercek = fs.rmSync;
    vi.spyOn(fs, 'rmSync').mockImplementation((hedef, secenek) => {
      if (String(hedef).includes('aaaa')) throw Object.assign(new Error('EBUSY'), { code: 'EBUSY' });
      gercek(hedef, secenek);
    });
    expect(() => acici().bosalt()).not.toThrow();
    expect(dosyalar(goruntuleDizini)).toEqual([kilitli]);
    expect(gunluk.satirlar).toEqual([JSON.stringify(['uyari', 'goruntule-bosalt', { kalan: 1 }])]);
  });
});
