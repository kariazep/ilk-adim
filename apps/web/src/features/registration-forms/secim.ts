import type { KayitFormuCocuk, KayitFormuVeli } from './api';
import { yakinlikEtiketi } from './messages';

// features/registration-forms/secim.ts — G46 Dalga B Görev B1 Adım 4.
// Saf TS (React'siz) seçim yardımcıları — EK-1/EK-2 alan eşlemesi
// (2026-09-12-g46-mevzuat-ekleri.md §EK-1) burada uygulanır.

export interface Ek1Ucuncu {
  ad: string;
  yakinlik: string;
  telefon: string;
  adres: string | null;
}

export function anneBabaSec(veliler: KayitFormuVeli[]): { anne: KayitFormuVeli | null; baba: KayitFormuVeli | null } {
  return {
    anne: veliler.find((v) => v.yakinlik === 'anne') ?? null,
    baba: veliler.find((v) => v.yakinlik === 'baba') ?? null,
  };
}

// Mevzuat ekleri dosyası §EK-1 eşlemesi: anne/baba dışı yasal temsilci → acil kişi (küçük sıra önce)
// → ilk onaylı teslim yetkilisi (RPC can_pickup önce sıralar) → yok.
export function ucuncuSahisSec(cocuk: KayitFormuCocuk): Ek1Ucuncu | null {
  const digerler = cocuk.veliler.filter((v) => v.yakinlik !== 'anne' && v.yakinlik !== 'baba');
  const yasal = digerler.find((v) => v.yasalTemsilci);
  const acil = [...digerler.filter((v) => v.acilSira !== null)].sort((a, b) => (a.acilSira ?? 0) - (b.acilSira ?? 0))[0];
  const veli = yasal ?? acil ?? null;
  if (veli) return { ad: veli.adSoyad, yakinlik: yakinlikEtiketi(veli.yakinlik), telefon: veli.telefon, adres: veli.adres };
  const kisi = cocuk.teslimYetkilileri[0];
  return kisi ? { ad: kisi.ad, yakinlik: kisi.yakinlik, telefon: kisi.telefon, adres: null } : null;
}

export function imzaSahibiSec(veliler: KayitFormuVeli[]): KayitFormuVeli | null {
  return veliler.find((v) => v.birincil) ?? veliler.find((v) => v.yasalTemsilci) ?? veliler[0] ?? null;
}
