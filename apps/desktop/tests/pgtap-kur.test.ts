// pgTAP kurulum aracı (Y8-7 kartı A2, DK-1). Kaynak depodaki `tests/pgtap` klasörüdür; her test kendi geçici hedef
// klasörünü kurar, gerçek `.bin/postgresql/share/extension` klasörüne dokunulmaz.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { pgtapKur } from '../arac/pgtap-kur.ts';

const DEPO_KAYNAGI = path.resolve(import.meta.dirname, 'pgtap');
const SQL = 'pgtap--1.3.3.sql';
const KONTROL = 'pgtap.control';

// Kartın "Kanıt" tablosundaki değerler (satır sonu LF'ye çevrilmiş içerik): araçtaki sabitlerden bağımsız yazılır.
const BEKLENEN_OZET: Record<string, string> = {
  [SQL]: '39271af1e7720279d92d311979f0c2080bc33bb7f0eb9c5d087dc04df180f772',
  [KONTROL]: '5f48bd23600a9a57bc90fb701b99265643aab1a2247ad4c888d05cc049efd681',
};

let kok: string;
let kaynak: string;
let hedef: string;

function lfOzeti(icerik: Buffer): string {
  return crypto
    .createHash('sha256')
    .update(icerik.filter((b) => b !== 0x0d))
    .digest('hex');
}

function kaynagiKopyala(donustur?: (ad: string, icerik: Buffer) => Buffer): void {
  fs.mkdirSync(kaynak, { recursive: true });
  for (const ad of fs.readdirSync(DEPO_KAYNAGI)) {
    const icerik = fs.readFileSync(path.join(DEPO_KAYNAGI, ad));
    fs.writeFileSync(path.join(kaynak, ad), donustur ? donustur(ad, icerik) : icerik);
  }
}

function crlfYap(icerik: Buffer): Buffer {
  return Buffer.from(icerik.toString('latin1').replace(/\r/g, '').replace(/\n/g, '\r\n'), 'latin1');
}

// Hedefin tam görüntüsü: dosya adı → içerik özeti. Reddedilen koşuda hedefin DEĞİŞMEDİĞİNİ ölçmek için.
function goruntu(dizin: string): Record<string, string> {
  const sonuc: Record<string, string> = {};
  for (const ad of fs.readdirSync(dizin).sort()) {
    sonuc[ad] = crypto.createHash('sha256').update(fs.readFileSync(path.join(dizin, ad))).digest('hex');
  }
  return sonuc;
}

function eskiHedefKur(): void {
  fs.mkdirSync(hedef, { recursive: true });
  fs.writeFileSync(path.join(hedef, 'pgtap--1.2.0--1.3.0.sql'), 'eski yükseltme\n');
  fs.writeFileSync(path.join(hedef, 'pgtap--1.3.3.control'), 'eski ikincil kontrol\n');
  fs.writeFileSync(path.join(hedef, KONTROL), "default_version = '1.2.0'\n");
  fs.writeFileSync(path.join(hedef, 'plpgsql.control'), 'başka uzantı\n');
  fs.writeFileSync(path.join(hedef, 'plpgsql--1.0.sql'), 'başka uzantı sql\n');
}

function hataNedeni(is: () => unknown): string {
  try {
    is();
  } catch (hata) {
    return hata instanceof Error ? hata.message : String(hata);
  }
  return 'hata yok';
}

beforeEach(() => {
  kok = fs.mkdtempSync(path.join(os.tmpdir(), 'pgtap-kur-'));
  kaynak = path.join(kok, 'kaynak');
  hedef = path.join(kok, 'hedef');
});

afterEach(() => {
  fs.rmSync(kok, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});

describe('pgtapKur', () => {
  it('PK-1 iki dosyayı hedefe birebir kopyalar ve { dosya: 2, surum: 1.3.3 } döner', () => {
    fs.mkdirSync(hedef);
    expect(pgtapKur(DEPO_KAYNAGI, hedef)).toEqual({ dosya: 2, surum: '1.3.3' });
    expect(fs.readdirSync(hedef).sort()).toEqual([SQL, KONTROL].sort());
    for (const ad of [SQL, KONTROL]) {
      expect(fs.readFileSync(path.join(hedef, ad)).equals(fs.readFileSync(path.join(DEPO_KAYNAGI, ad)))).toBe(true);
    }
  });

  it('PK-2 hedefteki eski pgtap dosyalarını siler, başka dosyaya dokunmaz', () => {
    eskiHedefKur();
    const oncekiBaska = goruntu(hedef);
    pgtapKur(DEPO_KAYNAGI, hedef);
    const sonra = goruntu(hedef);
    expect(Object.keys(sonra).sort()).toEqual(['plpgsql--1.0.sql', 'plpgsql.control', SQL, KONTROL].sort());
    expect(sonra['plpgsql.control']).toBe(oncekiBaska['plpgsql.control']);
    expect(sonra['plpgsql--1.0.sql']).toBe(oncekiBaska['plpgsql--1.0.sql']);
    expect(fs.readFileSync(path.join(hedef, KONTROL), 'utf8')).toContain("default_version = '1.3.3'");
  });

  it.each([SQL, KONTROL])('PK-3 bir baytı değişen kaynak (%s) özet uyuşmazlığıyla reddedilir, hedef değişmez', (bozuk) => {
    kaynagiKopyala((ad, icerik) => {
      if (ad !== bozuk) return icerik;
      const kopya = Buffer.from(icerik);
      // Sürüm satırına dokunmadan son anlamlı bayt değiştirilir (satır sonu değil).
      let i = kopya.length - 1;
      while (kopya[i] === 0x0a || kopya[i] === 0x0d) i -= 1;
      kopya[i] = kopya[i] === 0x41 ? 0x42 : 0x41;
      return kopya;
    });
    eskiHedefKur();
    const once = goruntu(hedef);
    expect(hataNedeni(() => pgtapKur(kaynak, hedef))).toBe(`ozet-uyusmuyor ${bozuk}`);
    expect(goruntu(hedef)).toEqual(once);
  });

  it('PK-4 satır sonu CRLF olan kaynak kabul edilir', () => {
    kaynagiKopyala((ad, icerik) => (ad === 'LISANS.txt' ? icerik : crlfYap(icerik)));
    expect(fs.readFileSync(path.join(kaynak, SQL)).includes(Buffer.from('\r\n'))).toBe(true);
    fs.mkdirSync(hedef);
    expect(pgtapKur(kaynak, hedef)).toEqual({ dosya: 2, surum: '1.3.3' });
  });

  it('PK-5 default_version farklıysa sürüm uyuşmazlığıyla reddedilir, hedef değişmez', () => {
    kaynagiKopyala((ad, icerik) =>
      ad === KONTROL ? Buffer.from(icerik.toString('utf8').replace("'1.3.3'", "'1.3.2'"), 'utf8') : icerik,
    );
    eskiHedefKur();
    const once = goruntu(hedef);
    expect(hataNedeni(() => pgtapKur(kaynak, hedef))).toBe('surum-uyusmuyor');
    expect(goruntu(hedef)).toEqual(once);
  });

  it('PK-6 kaynak klasörü ya da kaynak dosyalarından biri yoksa kaynak-yok', () => {
    fs.mkdirSync(hedef);
    expect(hataNedeni(() => pgtapKur(path.join(kok, 'olmayan'), hedef))).toBe('kaynak-yok');
    kaynagiKopyala();
    fs.rmSync(path.join(kaynak, SQL));
    expect(hataNedeni(() => pgtapKur(kaynak, hedef))).toBe('kaynak-yok');
    expect(fs.readdirSync(hedef)).toEqual([]);
  });

  it('PK-7 hedef klasör yoksa hedef-yok ve hiçbir klasör yaratılmaz', () => {
    expect(hataNedeni(() => pgtapKur(DEPO_KAYNAGI, hedef))).toBe('hedef-yok');
    expect(fs.existsSync(hedef)).toBe(false);
  });

  it('PK-8 depodaki iki dosyanın LF özeti kartın sabitlerine eşittir', () => {
    for (const ad of [SQL, KONTROL]) {
      expect(lfOzeti(fs.readFileSync(path.join(DEPO_KAYNAGI, ad)))).toBe(BEKLENEN_OZET[ad]);
    }
  });

  it('PK-9 LISANS.txt telif satırını ve üç paragrafı taşır', () => {
    const metin = fs.readFileSync(path.join(DEPO_KAYNAGI, 'LISANS.txt'), 'utf8').replace(/\r/g, '');
    expect(metin).toContain('Copyright (c) 2008-2023 David E. Wheeler. Some rights reserved.');
    expect(metin).toContain('Permission to use, copy, modify, and distribute this software and its');
    expect(metin).toContain('IN NO EVENT SHALL DAVID E. WHEELER BE LIABLE TO ANY PARTY FOR DIRECT,');
    expect(metin).toContain('DAVID E. WHEELER SPECIFICALLY DISCLAIMS ANY WARRANTIES, INCLUDING, BUT NOT');
    const paragraflar = metin.split(/\n\s*\n/).filter((p) => p.trim() !== '');
    expect(paragraflar).toHaveLength(5);
  });

  it('PK-10 LISANS.txt hedefe kopyalanmaz', () => {
    fs.mkdirSync(hedef);
    pgtapKur(DEPO_KAYNAGI, hedef);
    expect(fs.existsSync(path.join(hedef, 'LISANS.txt'))).toBe(false);
  });
});
