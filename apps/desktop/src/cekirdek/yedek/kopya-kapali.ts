// Kapatılmış kopya işareti: `<veri kökü>\kopya-kapali.json` (Y8-4 kartı A2, G13). Electron ithal ETMEZ.
//
// Verisi seçilen klasöre yedeklenip kapatılan kopyada durur; işaret varken arka uç başlatılmaz. Okunamayan ya da bozuk
// işaret de kapalı sayılır (tarihi bilinmez): kopyanın yanlışlıkla açılması iki ayrı veri doğurur. Yanında geri
// yüklemenin `hazir.json` işareti varsa kopya kapalı SAYILMAZ: geri yükleme kesinleşmiş, kapalı işaretini silmeden
// kesilmiştir; açılış takası tamamlar ve işareti siler (geri-yukle.ts). Yazım: geçici ad → diske indirme → taşıma;
// yazılamazsa hata fırlar, geçici dosya kalmaz. İşaret yalnız tarih taşır.
import crypto from 'node:crypto';
import fs from 'node:fs';
import type { Yollar } from '../yollar.ts';
import { hazirIsaretiYolu } from './geri-yukle.ts';

const TARIH = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

export function kopyaKapaliMi(yollar: Yollar): { tarih: string | null } | null {
  let metin: string;
  try {
    metin = fs.readFileSync(yollar.kopyaKapaliIsareti, 'utf8');
  } catch (hata) {
    if ((hata as { code?: unknown }).code === 'ENOENT') return null;
    metin = '';
  }
  if (fs.existsSync(hazirIsaretiYolu(yollar))) return null;
  try {
    const kayit = JSON.parse(metin) as { s?: unknown; tarih?: unknown } | null;
    const tarih = kayit?.s === 1 ? kayit.tarih : null;
    if (typeof tarih === 'string' && TARIH.test(tarih) && !Number.isNaN(Date.parse(tarih))) return { tarih };
  } catch {
    // bozuk işaret de kapalı sayılır
  }
  return { tarih: null };
}

export function kopyayiKapaliYaz(yollar: Yollar, tarih: Date): void {
  const gecici = `${yollar.kopyaKapaliIsareti}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  try {
    const metin = `${JSON.stringify({ s: 1, tarih: tarih.toISOString() })}\n`;
    fs.writeFileSync(gecici, metin, { encoding: 'utf8', flag: 'wx', flush: true });
    fs.renameSync(gecici, yollar.kopyaKapaliIsareti);
  } catch (hata) {
    fs.rmSync(gecici, { force: true });
    throw hata;
  }
}
