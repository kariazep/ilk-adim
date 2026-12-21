// components/layout/son-kullanilanlar.ts — G84-A/2 (plan
// docs/superpowers/plans/2026-09-22-g84-komut-kutusu-genisletme.md §0 K4,
// Arayüzler). Komut kutusunun (⌘K/Ctrl+K) "Son kullanılanlar" bölümü —
// kutu boşken en son açılan ≤ 5 satırı gösterir. Kullanıcı kararı
// (2026-09-22 "Sekme oturumu, kişiler dahil"): `sessionStorage` (sekme
// kapanınca silinir, `localStorage` DEĞİL), kişi (veli/personel) satırları
// da dahil. React/JSX İTHAL ETMEZ (saf modül, komut-kutusu-mantik.ts İLE
// AYNI kural). `KomutSatiri` tipi komut-kutusu-mantik.ts'ten yalnız TİP
// olarak alınır (`import type` — döngüsel DEĞER importu yoktur, o modül bu
// dosyayı içe aktarmaz).
//
// `sessionStorage` her tarayıcıda/ortamda garanti DEĞİLDİR (özel pencere,
// depolama kapalı, SSR/test ortamı) — TÜM erişimler try/catch içindedir;
// depo yoksa/atarsa okuma boş dizi döner, ekleme hiçbir şey YAZMAZ ama yine
// de hesapladığı (yazılamamış) listeyi döner (çağıranın davranışı bozulmaz).
import type { KomutSatiri } from './komut-kutusu-mantik';

export const SON_KULLANILAN_TAVANI = 5;

// Kullanıcı+org anahtarlı: aynı sekmede (paylaşılan bilgisayar/oturum
// değişimi) başka bir kullanıcı ya da başka bir okul önceki kullanıcının son
// kullanılanlarını GÖRMEZ.
export function sonKullanilanAnahtari(userId: string, orgId: string): string {
  return `ilkadim.komut.son.${userId}.${orgId}`;
}

export function sonKullanilanlariOku(userId: string, orgId: string): KomutSatiri[] {
  try {
    const depo = globalThis.sessionStorage;
    if (!depo) return [];
    const ham = depo.getItem(sonKullanilanAnahtari(userId, orgId));
    if (!ham) return [];
    const ayristirilmis: unknown = JSON.parse(ham);
    if (!Array.isArray(ayristirilmis)) return [];
    return ayristirilmis as KomutSatiri[];
  } catch {
    return [];
  }
}

// Sözleşme (plan Arayüzler — birebir): `son:` önekli id gelirse özgün id ile
// saklanır (aynı öğe zaten "Son kullanılanlar" bölümünden tekrar seçilmiş
// olabilir); en yeni başa eklenir, aynı özgün id'li önceki kayıt düşer, tavan
// aşılırsa en eski kayıt(lar) düşer. Yazma başarısız olsa da hesaplanan yeni
// liste HER DURUMDA döner (çağıran — komut-kutusu.tsx — ekranı hemen o
// listeyle güncelleyebilir).
export function sonKullanilanEkle(userId: string, orgId: string, satir: KomutSatiri): KomutSatiri[] {
  const mevcutListe = sonKullanilanlariOku(userId, orgId);
  const ozgunId = satir.id.startsWith('son:') ? satir.id.slice(4) : satir.id;
  const mevcut = mevcutListe.find((s) => s.id === ozgunId);
  const kayit: KomutSatiri = {
    ...satir,
    id: ozgunId,
    bolum: satir.bolum === 'son' ? (mevcut?.bolum ?? 'son') : satir.bolum,
  };
  const yeniListe = [kayit, ...mevcutListe.filter((s) => s.id !== ozgunId)].slice(0, SON_KULLANILAN_TAVANI);
  try {
    globalThis.sessionStorage?.setItem(sonKullanilanAnahtari(userId, orgId), JSON.stringify(yeniListe));
  } catch {
    // sessiz no-op — özel pencere/kapalı depolama; yeniListe yine de döner.
  }
  return yeniListe;
}
