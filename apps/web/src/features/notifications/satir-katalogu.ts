import type { PendingCounts } from './api';
import { LAYOUT_METIN } from '../../components/layout/messages';
import { sayfaRotasi } from '../settings/ayar-rotalari';

// features/notifications/satir-katalogu.ts — G113 Dalga 1 · T10 (D17). Topbar bildirim zilinin
// (components/layout/notification-bell.tsx) SATIR KATALOĞU: hangi sayaç anahtarı hangi etiket, hedef
// ve TÜRle listelenir. Önceden zil dosyasının içindeydi (G30 Faz 2 Görev 2); zil bu
// kataloğu saf (React'siz) bir modülden okusun ve "zil toplamı yalnız eylem" kuralı DOM kurmadan
// sınanabilsin diye buraya taşındı.
//
// TÜR (D17):
//  - `eylem`: kullanıcıdan hemen bir iş bekleyen, taze satır (onay bekleyen mazeret, izin talebi,
//    takip bekleyen görüşme ...). Zil YALNIZ bunları listeler; rozet
//    yalnız bunların toplamıdır.
//  - `suregelen`: haftalardır süren ya da okul genelinde sürekli büyüyen durum (geciken fatura,
//    eksik evrak, bayat rıza kaydı). Zilde ÇİZİLMEZ, rozete GİRMEZ:
//    aksi halde zil hiç sönmez ve yeni işi gizler (KT-40: Kurucu zili 43 idi = süregelen 40 + eylem
//    3). Pano "Dikkat Gerektirenler" kartı (features/dashboard) süregelen satırları göstermeye
//    devam eder; o kartın satır tanımları bu dosyadan AYRIDIR ve bu görevde değişmedi.
//
// Satır → derin bağlantı eşlemesi (kart §5.1): mazeret → /attendance ("Bekleyen Mazeretler" paneli,
// absence.resolve izniyle aynı sayfada); izin → /leave; uyari → `/attendance/alerts`;
// geciken_fatura → /fees; bayat_riza → /settings/kayit/kvkk;
// eksik_evrak (G45 Faz 3 Görev 6, spec §8) → `/documents?durum=eksik`
// (features/documents/filtreler.ts'teki filtreleriYaz sözleşmesi). Y4-9a (F2) — veli dalı (okunmamış
// mesaj / bülten, bekleyen onay, eksik evrak → veli portalı alt rotaları) veli portalıyla birlikte
// kalktı. Y4-9b (F3) — öğretmen ve muhasebe dalları kalktı; Y5-5 — katalog rol sormaz.

export type BildirimTuru = 'eylem' | 'suregelen';

export interface BildirimSatiriTanimi {
  anahtar: keyof PendingCounts;
  etiket: string;
  href: string;
  tur: BildirimTuru;
}

// Sıra ve hedefler zilin taşınmadan önceki hâliyle AYNIDIR; yalnız her satıra `tur` eklendi.
export function satirTanimlariniOlustur(): BildirimSatiriTanimi[] {
  const s = LAYOUT_METIN.bildirim.satir;
  return [
    { anahtar: 'mazeret', etiket: s.mazeret, href: '/attendance', tur: 'eylem' },
    { anahtar: 'izin', etiket: s.izin, href: '/leave', tur: 'eylem' },
    { anahtar: 'uyari', etiket: s.uyari, href: '/attendance/alerts', tur: 'eylem' },
    { anahtar: 'geciken_fatura', etiket: s.gecikenFatura, href: '/fees', tur: 'suregelen' },
    { anahtar: 'bayat_riza', etiket: s.bayatRiza, href: sayfaRotasi('kayit/kvkk').rota, tur: 'suregelen' },
    // Y4-2 (kart F3) — gorusme_takip (owner/admin dalı): takip günü gelmiş, "Takip tamamlandı"
    // işaretlenmemiş görüşme notları. Kullanıcıdan hemen iş bekler (işaretlenince kapanır): `eylem` —
    // zilde çizilir, rozete girer; pano kartında da görünür. Hedef Görüşme Notları ekranının "takip
    // bekleyenler" süzgeci (`?takip=bekleyen`, ekranın kendi parametresi).
    { anahtar: 'gorusme_takip', etiket: s.gorusmeTakip, href: '/meeting-notes?takip=bekleyen', tur: 'eylem' },
    // G45 Faz 3 Görev 6 (spec §8, E28) — eksik_evrak (owner/admin dalı,
    // 20260903180000_g45_sayac_ve_kayit.sql:216). Filtre sözleşmesi: features/documents/filtreler
    // dosyasındaki filtreleriYaz'ın ürettiği '?durum=eksik' AYNEN (elle yazılan bir path parçası
    // DEĞİL, o dosyanın DURUMLAR listesindeki 'eksik' değeri).
    { anahtar: 'eksik_evrak', etiket: s.eksikEvrak, href: '/documents?durum=eksik', tur: 'suregelen' },
  ];
}

export interface ZilSatiri extends BildirimSatiriTanimi {
  sayi: number;
}

/**
 * Zilin listelediği satırlar: yalnız `tur === 'eylem'` ve sayacı sıfırdan büyük olanlar, katalog
 * sırasıyla. Süregelen anahtarlar (geciken fatura, eksik evrak, bayat rıza) burada ELENİR.
 */
export function zilSatirlari(veri: PendingCounts): ZilSatiri[] {
  return satirTanimlariniOlustur()
    .filter((t) => t.tur === 'eylem')
    .map((t) => ({ ...t, sayi: veri[t.anahtar] ?? 0 }))
    .filter((satir) => satir.sayi > 0);
}

/** Zil rozeti: `zilSatirlari`nın sayılarının toplamı (süregelen sayaçlar zaten elenmiştir). */
export function zilToplami(satirlar: readonly ZilSatiri[]): number {
  return satirlar.reduce((toplam, satir) => toplam + satir.sayi, 0);
}
