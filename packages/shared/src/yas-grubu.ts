// G66 Dalga A — yaş grubu deseni + ayrıştırıcı (saf, yaprak modül).
//
// Neden AYRI bir dosya (class-distribution.ts'in İÇİNDE değil): bu desen
// SQL↔TS parite bekçisinin (apps/web/tests/yas-grubu-sql-paritesi.test.ts)
// TEK TS kaynağıdır — migration'daki `substring(age_group from E'…')`
// literalinin (spec §1 F2, §3 son madde) elle senkron tutulan aynasıdır.
// Dalga B'nin `class-distribution.ts`'i (öneri algoritması) bu modülü
// tüketecek; parite testinin import yüzeyini class-distribution.ts'in geri
// kalanından (lotteryShuffle, sha256 vb.) İZOLE tutmak için modül küçük ve
// SAF kalır — HİÇBİR import satırı yok, zaman/rastgelelik yardımcı fonksiyonu
// (küresel saat okuma ya da sözde-rastgele üretim) HİÇ KULLANILMAZ.
//
// Desen (spec §1 F2, büyük/küçük harf duyarsız): `^\s*(\d{1,2})\s*-\s*(\d{1,2})\s*ya[sş]\s*$`
// → kapalı aralık `[min, max]`; min > max ise (ör. "5-3 yaş") GEÇERSİZ kabul
// edilir (kapalı aralık ters dönemez) ve null döner — desen tutsa bile.
export const YAS_GRUBU_DESENI = /^\s*(\d{1,2})\s*-\s*(\d{1,2})\s*ya[sş]\s*$/i;

export function yasGrubuAyristir(s: string | null | undefined): [number, number] | null {
  if (!s) return null;
  const eslesme = YAS_GRUBU_DESENI.exec(s);
  if (!eslesme) return null;
  const min = Number(eslesme[1]);
  const max = Number(eslesme[2]);
  if (min > max) return null;
  return [min, max];
}
