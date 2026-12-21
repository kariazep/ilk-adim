// components/layout/sekme-katalogu.ts — G113 Dalga 1 · T6 (plan docs/superpowers/plans/2026-10-20-g113-dalga1-temel.md,
// Task 6). Menüde TEK öğe olarak görünen grup sayfalarının (Yoklama, Aidatlar, Personel, Kayıt ve Kura, Raporlar)
// sekme kataloğu: hangi sekme hangi adreste görünür.
//
// TEK kaynak. Menü öğesinin `to`su (grubun ilk sekmesi), komut kutusunun "Sayfalar" bölümü
// (`tumSekmeHedefleri`), Yardım Merkezi'nin geçerli yollar bekçisi ve grup sayfasının sekme satırı bu katalogdan
// beslenir; elle ikinci bir sekme listesi YAZILMAZ.
//
// SAF modül (React/JSX yok; hizli-eylemler-katalog.ts ile aynı kural). `NavItem` yalnız TİP olarak ithal edilir:
// nav-items.ts bu modülü ileride DEĞER olarak ithal edecek, çalışma zamanında döngü olmasın diye.
//
// Rota adresleri DEĞİŞMEZ: her `to` bugünkü router yoludur (tests/components/sekme-katalogu.test.ts router
// kaynağında `path` olarak arar). Özellik süzmesi yoktur (Y2: paket/özellik katmanı söküldü, tüm modüller açık).
//
// Y5-5b (2026-12-08): rol ve izin süzmesi de yoktur — sekmelerdeki `izin` alanı ve `grupSekmeleri`in üç
// parametreli çağrı biçimi kalktı.
import { BarChart3, ClipboardCheck, Inbox, UserCog, Wallet, type LucideIcon } from 'lucide-react';
import { NAV_METIN } from './messages';
import type { NavItem } from './nav-items';

export type SekmeGrubu = 'yoklama' | 'aidatlar' | 'personel' | 'kayitKura' | 'raporlar';

export interface SekmeTanimi {
  /** `NAV_METIN.sekme` anahtar adı; grup içinde benzersizdir. */
  id: string;
  etiket: string;
  to: string;
  /** Yalnız iki grup kökünde (`/attendance`, `/fees`) true: alt yollar bu sekmeyi aktif saymaz. Verilmeyen = false. */
  end?: boolean;
}

const SEKME = NAV_METIN.sekme;

export const SEKME_GRUPLARI: Record<SekmeGrubu, { grupEtiket: string; sekmeler: readonly SekmeTanimi[] }> = {
  yoklama: {
    grupEtiket: NAV_METIN.oge.yoklama,
    sekmeler: [
      { id: 'bugun', etiket: SEKME.bugun, to: '/attendance', end: true },
      { id: 'gecmis', etiket: SEKME.gecmis, to: '/attendance/history' },
      {
        id: 'devamsizlikUyarilari',
        etiket: SEKME.devamsizlikUyarilari,
        to: '/attendance/alerts',
      },
      // Y4-3 — Mazeret Kayıtları (kurucu + yönetici).
      { id: 'mazeretKayitlari', etiket: SEKME.mazeretKayitlari, to: '/attendance/excuses' },
    ],
  },
  aidatlar: {
    grupEtiket: NAV_METIN.oge.aidatlar,
    sekmeler: [
      { id: 'faturalar', etiket: SEKME.faturalar, to: '/fees', end: true },
      { id: 'planlar', etiket: SEKME.planlar, to: '/fees/plans' },
      { id: 'hatirlatmalar', etiket: SEKME.hatirlatmalar, to: '/reminders/manual' },
    ],
  },
  personel: {
    grupEtiket: NAV_METIN.oge.personel,
    sekmeler: [
      { id: 'personel', etiket: SEKME.personel, to: '/staff' },
      { id: 'izinler', etiket: SEKME.izinler, to: '/leave' },
    ],
  },
  kayitKura: {
    grupEtiket: NAV_METIN.oge.kayitVeKura,
    sekmeler: [
      { id: 'basvurular', etiket: SEKME.basvurular, to: '/lottery/applications' },
      { id: 'kura', etiket: SEKME.kura, to: '/lottery/draw' },
      { id: 'sonuclar', etiket: SEKME.sonuclar, to: '/lottery/results' },
      { id: 'subeDagitimi', etiket: SEKME.subeDagitimi, to: '/branches' },
    ],
  },
  raporlar: {
    grupEtiket: NAV_METIN.oge.raporlar,
    sekmeler: [
      { id: 'analitik', etiket: SEKME.analitik, to: '/reports/analytics' },
      { id: 'ogretmenOzeti', etiket: SEKME.ogretmenOzeti, to: '/ozet/ogretmen' },
      { id: 'veliOzeti', etiket: SEKME.veliOzeti, to: '/ozet/veli' },
    ],
  },
};

// Komut kutusu hedeflerinin grup sırası ve grup ikonları.
const GRUP_SIRASI: readonly SekmeGrubu[] = ['yoklama', 'aidatlar', 'personel', 'kayitKura', 'raporlar'];
const GRUP_IKONU: Record<SekmeGrubu, LucideIcon> = {
  yoklama: ClipboardCheck,
  aidatlar: Wallet,
  personel: UserCog,
  kayitKura: Inbox,
  raporlar: BarChart3,
};

/**
 * Bir grubun BÜTÜN sekmeleri, katalog sırasıyla; her çağrı yeni bir dizi döndürür, katalog dizisi değişmez.
 */
export function grupSekmeleri(grup: SekmeGrubu): SekmeTanimi[] {
  return [...SEKME_GRUPLARI[grup].sekmeler];
}

/**
 * Komut kutusu ve yardım bekçisi için düz hedef listesi: grup sırasıyla her sekme, etiket "{grup} · {sekme}"
 * (ayraç: boşluk, orta nokta, boşluk), ikon grubun ikonu. `end` tanımsızsa false olur (SekmeTanimi'nin varsayılanı
 * önek eşleşmesidir, NavItem'ın varsayılanı tam eşleşme: normalizasyon olmasa tanımsız `end` menüde sessizce tam
 * eşleşme sayılırdı).
 */
export function tumSekmeHedefleri(): NavItem[] {
  return GRUP_SIRASI.flatMap((grup) =>
    grupSekmeleri(grup).map((sekme) => ({
      label: `${SEKME_GRUPLARI[grup].grupEtiket} · ${sekme.etiket}`,
      to: sekme.to,
      icon: GRUP_IKONU[grup],
      end: sekme.end ?? false,
    })),
  );
}
