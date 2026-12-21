// apps/web/src/features/settings/ayar-gruplari.ts — G55 Dalga 0
// ayar-rotalari.ts sözleşmesi + messages.ts metinlerinin birleşimi. Kabuk,
// şeritler, hub ve arama dizini BURADAN okur (lazy — settings chunk'ında).
// router.tsx/guards.tsx bu dosyayı İTHAL ETMEZ (bkz. ayar-rotalari.ts başlığı).
import { SETTINGS_METIN } from './messages';
import {
  AYAR_ROTALARI,
  GRUP_SLUGLARI,
  grupRotasi,
  listelenirMi,
  sayfaKimligi,
  type AyarRotasi,
  type GrupSlug,
  type SayfaKimligi,
} from './ayar-rotalari';

export interface AyarSayfasi extends AyarRotasi {
  kimlik: SayfaKimligi;
  ad: string;
  aciklama: string;
}
export interface AyarGrubu {
  slug: GrupSlug;
  rota: string;
  ad: string;
  aciklama: string;
  sayfalar: AyarSayfasi[];
}

interface SayfaMetni {
  ad: string;
  aciklama: string;
}
function sayfaMetni(r: AyarRotasi): SayfaMetni {
  const metin = (SETTINGS_METIN.gruplar[r.grup].sayfalar as Record<string, SayfaMetni>)[r.sayfa];
  if (!metin) throw new Error(`ayar-gruplari: '${r.grup}/${r.sayfa}' için messages.ts gruplar metni yok`);
  return metin;
}

export const AYAR_GRUPLARI: readonly AyarGrubu[] = GRUP_SLUGLARI.map((slug) => ({
  slug,
  rota: grupRotasi(slug),
  ad: SETTINGS_METIN.gruplar[slug].ad,
  aciklama: SETTINGS_METIN.gruplar[slug].aciklama,
  sayfalar: AYAR_ROTALARI.filter((r) => r.grup === slug).map((r) => ({ ...r, kimlik: sayfaKimligi(r), ...sayfaMetni(r) })),
}));

export function grupBul(slug: GrupSlug): AyarGrubu {
  return AYAR_GRUPLARI.find((g) => g.slug === slug) as AyarGrubu;
}
/** Kampüs sayısıyla (Y4-8 F10 — `listelenirMi`) süzülmüş gruplar; görünür sayfası kalmayan
 * grup LİSTEDE YOK (spec §5.1 "ölü sekme kalmaz"). */
export function gorunurGruplar(kampusSayisi: number): AyarGrubu[] {
  return AYAR_GRUPLARI.map((g) => ({
    ...g,
    sayfalar: g.sayfalar.filter((s) => listelenirMi(s, kampusSayisi)),
  })).filter((g) => g.sayfalar.length > 0);
}
export function sayfaBul(kimlik: SayfaKimligi): AyarSayfasi {
  return AYAR_GRUPLARI.flatMap((g) => g.sayfalar).find((s) => s.kimlik === kimlik) as AyarSayfasi;
}
/** Arama sonucu satırı: "Okul › Kampüsler" (spec §7.1). */
export function sayfaKonumMetni(kimlik: SayfaKimligi): string {
  const sayfa = sayfaBul(kimlik);
  return `${grupBul(sayfa.grup).ad} ${SETTINGS_METIN.arama.konumAyraci} ${sayfa.ad}`;
}
