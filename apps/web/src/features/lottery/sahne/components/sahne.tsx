// features/lottery/sahne/components/sahne.tsx — G41 Görev 18, Faz B (§6.2
// "Sahneler" dizisi + klavye + reduced-motion + GRACE + sahne modu). Bu
// bileşen SAF GÖRÜNTÜLEME — çekilişi/zamanlamayı ÜRETMEZ: `timeline`
// (`@shared/lottery-ceremony#buildCeremonyTimeline`in çıktısı) ve
// `initialElapsedMs` (geç giren için başlangıç konumu, `serverNow − drawn_at`
// — B1 düzeltme turu, çağıran sunucu-saatiyle hesaplar) dışarıdan gelir.
//
// Reduced-motion İKİ AYRI davranış (§6.2 AYNEN):
//   - normal mod (`sahneModu=false`) + reduced-motion → OTOMATİK OYNATMA
//     YOK, kullanıcı "Sonraki" düğmesiyle adım adım ilerler.
//   - sahne modu (`sahneModu=true`, Sahne sayfası) + reduced-motion → yine
//     ZAMANA BAĞLI otomatik ilerler (projeksiyon kimsesiz kalabilir), yalnız
//     giriş animasyonları (kart-ac/bilet-cek/muhur-bas/akis) UYGULANMAZ —
//     kart DEĞİŞİMİ anında (animasyonsuz).
// ≤50ms süreli adımlar (ikinci-kademe oransal kısma sonucu) HER ZAMAN
// animasyonsuz + anında geçer (kontrolör eki "devir 2") — atlanmaz, render
// edilir ama giriş animasyonu koşmaz (süre zaten animasyondan kısa kalırdı).
//
// Düzeltme turu 1 (B2/B3, kontrolör kararı) — OYNATMA MEKANİZMASI: eski
// tasarım 250ms'lik SABİT bir `setInterval` ile `elapsedMs += 250` biriktirip
// her tik'te `adimKonumu`yu YENİDEN hesaplıyordu — iki bağımsız kusur: (a)
// arka-plan sekme kısılması (throttling) tik'leri geciktirdiğinde sayaç GERÇEK
// zamandan SAPARDI (250 sabit artış, geçen GERÇEK süreyle İLGİSİZ); (b) 250ms
// tik aralığından KISA süren adımlar (kısılmış tier_intro/karistirma, hatta
// ≤50ms) iki tik ARASINDA "atlanabilir" — hiç RENDER edilmeden geçilirdi.
// YENİ tasarım: `stepIndex` durumu, HER adım için TEK bir `setTimeout`
// (adımın KALAN süresi kadar) zincirler — bu hem (a)'yı çözer (her zamanlayıcı
// süresi PLANLANDIĞI ANDA `Date.now()`den TAZE hesaplanır, biriken sapma YOK)
// hem (b)'yi (her adım geçişi AYRI bir state-transition'dır, React ARADAKİ
// HİÇBİR adımı atlamadan commit eder — 0ms'lik bir `setTimeout` bile bir
// sonraki makrogörev turunda ateşlenir, yani adımın KENDİSİ mutlaka en az bir
// render alır). `wallAnchorRef` — geçerli `elapsedMs` değerinin KARŞILIK
// GELDİĞİ duvar-saati anı; duraklatma/sürdürme/manuel atlama (baştan/
// sonraki/sonuca-atla/R/S/→) HEPSİ bu çapayı KAYDIRIR (B2: "duraklatma çapayı
// kaydırarak korunur") — asla NAİF bir sayaca eklenmez.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { adimKonumu, type CeremonyStep, type CeremonyTimeline } from '@shared/lottery-ceremony';
import { Badge } from '../../../../components/ui/badge';
import { Button } from '../../../../components/ui/button';
import { Card, CardContent } from '../../../../components/ui/card';
import { cn } from '../../../../lib/cn';
import { masaustuKoprusu } from '../../../../lib/masaustu';
import { KURA_PUBLIC_METIN } from '../messages';

const ANIMASYONSUZ_ESIK_MS = 50;
const KLAVYE_IPUCU_SURESI_MS = 5_000;
// Y7-4 (A3) — masaüstü programı bu olayı kullanıcı etkinliği sayar; tören
// sürerken boşta kalma kilidi devreye girmez.
const ETKINLIK_OLAYI = 'ilkadim-etkinlik';
const ETKINLIK_ARALIGI_MS = 30_000;

function usePrefersReducedMotion(): boolean {
  const [azaltilmis, setAzaltilmis] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const dinle = () => setAzaltilmis(mq.matches);
    mq.addEventListener('change', dinle);
    return () => mq.removeEventListener('change', dinle);
  }, []);
  return azaltilmis;
}

export interface SahneProps {
  timeline: CeremonyTimeline;
  /** Sayfa yüklendiğinde nerede başlanacağı (`drawn_at + GRACE`e göre geçen
   * ms) — geç giren kaldığı adımdan başlar. */
  initialElapsedMs: number;
  grupEtiketleri: ReadonlyMap<string, string>;
  sinifAdlari: ReadonlyMap<string, string>;
  /** Grup başına DOĞRUDAN yerleşen aday no'ları (ceremony devri, kontrolör
   * eki: "direct_block aday listesi results.kind='dogrudan'dan türetilir")
   * — `direct_block` adımının KENDİSİ bir `ticket` alanı TAŞIMAZ
   * (buildCeremonyTimeline taslağı), liste bu haritadan okunur. */
  dogrudanAdaylarByGrup: ReadonlyMap<string, readonly number[]>;
  sahneModu: boolean;
  onSonuclaraGit?: () => void;
  /** Y7-4 (G3 açıklaması) — törenin sürüp sürmediğini bildirir: son adıma
   * gelince `false`, baştan oynatılınca yeniden `true`; duraklatma bitmiş
   * SAYILMAZ. Bileşen kalkarsa ya da çökerse `false` bildirilir. */
  onSurmeDegisti?: (suruyor: boolean) => void;
}

export function Sahne({
  timeline,
  initialElapsedMs,
  grupEtiketleri,
  sinifAdlari,
  dogrudanAdaylarByGrup,
  sahneModu,
  onSonuclaraGit,
  onSurmeDegisti,
}: SahneProps) {
  const t = KURA_PUBLIC_METIN.toren;
  const azaltilmisHareket = usePrefersReducedMotion();
  // Normal modda reduced-motion → OTOMATİK OYNATMA KAPALI (düğmeyle ilerler);
  // sahne modunda reduced-motion olsa BİLE zamana bağlı akış SÜRER.
  const otomatikOynatilabilir = sahneModu || !azaltilmisHareket;

  const baslangicElapsedMs = Math.max(0, initialElapsedMs);
  const [elapsedMs, setElapsedMs] = useState(baslangicElapsedMs);
  const [stepIndex, setStepIndex] = useState(() => adimKonumu(timeline.steps, baslangicElapsedMs, 0).index);
  const [oynatiliyor, setOynatiliyor] = useState(otomatikOynatilabilir);
  const [ipucuGorunur, setIpucuGorunur] = useState(sahneModu);

  // `wallAnchorRef` — `elapsedMs`in KARŞILIK GELDİĞİ duvar-saati anı (B2).
  // Yalnız YENİ bir `timeline` (yeni bir sayfa/veri) geldiğinde SIFIRLANIR;
  // duraklatma/sürdürme/manuel atlama KENDİ noktalarında AYRICA günceller.
  const wallAnchorRef = useRef({ wallMs: Date.now(), elapsedMs: baslangicElapsedMs });
  // Düzeltme turu 3 (madde 3, kontrolör kararı) — `timelineRef`: `timeline`
  // prop'unun HER render'da TAZELENEN tek ref-kaynağı. `konumaAtla` BUNU
  // okur (kendi tanımlandığı render'ın BAYAT `timeline` kapanışını DEĞİL) —
  // böylece klavye →/S/R (Boşluk İLE AYNI ilke, `guncelDurum` ref'i) dahil
  // HİÇBİR çağıran, `sahneModu` değişmeden `timeline` kimliği değiştiğinde
  // ESKİ bir timeline'a göre kırpma/adım-arama YAPMAZ.
  const timelineRef = useRef(timeline);
  timelineRef.current = timeline;

  // `timeline` KİMLİĞİ değişirse (React'ın resmi "prop değişince state'i
  // render-SIRASINDA ayarla" deseni — https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes).
  // Düzeltme turu 2 (Y2, kontrolör kararı) — BAŞLANGIÇ noktasına (`baslangicElapsedMs`,
  // yalnız İLK mount'un girdisi) SIFIRLANMAZ: bu, kimliği DEĞİŞEN ama
  // FONKSİYONEL OLARAK eşdeğer bir timeline geldiğinde (ör. `dogrulamaQuery`
  // pencere-odağı/reconnect sonrası YENİDEN çalışıp AYNI sonucu üreten YENİ
  // bir nesne referansı döndürdüğünde, routes/lottery/sahne.tsx'teki `useMemo`
  // bağımlılıkları TAZELENDİĞİNDEN) izleyiciyi TÖRENİN BAŞINA GERİ SARARDI.
  // Bunun yerine GERÇEK anlık konum korunur, yalnız YENİ timeline'ın
  // sınırlarına KIRPILIR (daha KISA bir timeline geldiyse — teorik,
  // pratikte olmaz — konum onun sonuna sığar).
  // Düzeltme turu 3 (madde 2, kontrolör kararı — "duraklatılmışken ileri
  // zıplama") — "GERÇEK anlık konum" DURAKLATILMIŞKEN çapadan (`wallAnchorRef`)
  // YENİDEN TÜRETİLMEZ: `wallAnchorRef.current.wallMs` duraklama ANINDA
  // donmuştu, `Date.now() - wallMs` BURADA hesaplansaydı duraklama SÜRESİNİ
  // (belki dakikalarca) konuma EKLERDİ — "duraklatma konumu DONDURUR" (B2)
  // ilkesini timeline-değişimi senaryosunda YALANLARDI. `oynatiliyor` İSE
  // (playing) çapadan türetim AYNEN doğru kalır (bu formül zaten `mevcutGercekElapsedMs`
  // İLE AYNI, yalnız BURADA `oynatiliyor` dalına göre KOŞULLANIR).
  const oncekiTimelineRef = useRef(timeline);
  if (oncekiTimelineRef.current !== timeline) {
    oncekiTimelineRef.current = timeline;
    const korunanElapsed = oynatiliyor
      ? wallAnchorRef.current.elapsedMs + (Date.now() - wallAnchorRef.current.wallMs)
      : elapsedMs;
    const kirpilmisElapsed = Math.max(0, Math.min(korunanElapsed, timeline.toplamMs));
    wallAnchorRef.current = { wallMs: Date.now(), elapsedMs: kirpilmisElapsed };
    setElapsedMs(kirpilmisElapsed);
    setStepIndex(adimKonumu(timeline.steps, kirpilmisElapsed, 0).index);
  }

  /** TEK giriş noktası — `elapsedMs`/`stepIndex`i BİRLİKTE, çapayı KAYDIRARAK
   * ayarlar (B2: "duraklatma/atlama çapayı kaydırarak korunur" — asla naif
   * bir sayaca eklenmez). Duraklat/sürdür/baştan/sonraki/sonuca-atla/R/S/→
   * hepsi BURADAN geçer. Düzeltme turu 3 (madde 3) — `timeline` DOĞRUDAN
   * render kapanışından DEĞİL, `timelineRef.current`ten okunur (bkz. yukarı
   * yorum) — bu fonksiyonun KENDİSİ bayat bir kapanışta (klavye dinleyicisi
   * gibi) yaşasa bile İÇİ HER ZAMAN güncel timeline'a göre hesaplar. */
  function konumaAtla(yeniElapsedMsHam: number) {
    const tl = timelineRef.current;
    const yeniElapsedMs = Math.max(0, Math.min(yeniElapsedMsHam, tl.toplamMs));
    wallAnchorRef.current = { wallMs: Date.now(), elapsedMs: yeniElapsedMs };
    setElapsedMs(yeniElapsedMs);
    setStepIndex(adimKonumu(tl.steps, yeniElapsedMs, 0).index);
  }

  /** Düzeltme turu 1 (bulgu — klavye testi yazılırken yakalandı) — `elapsedMs`
   * DURUMU yalnız adım SINIRLARINDA (bir zamanlayıcı ateşlendiğinde)
   * güncellenir; bir adımın ORTASINDA duraklatılırsa bu durum HÂLÂ son
   * sınırın değerini taşır, GERÇEK anlık konumu DEĞİL. Bu yardımcı, çapadan
   * (`wallAnchorRef`) GEÇEN GERÇEK süreyi ekleyerek TAM DOĞRU anlık konumu
   * verir — duraklatma bunu KULLANMALI (aksi hâlde sürdürme adımın
   * BAŞINDAN yeniden başlardı, "duraklatma çapayı kaydırarak korunur" (B2)
   * yalanlanırdı). */
  function mevcutGercekElapsedMs(): number {
    return wallAnchorRef.current.elapsedMs + (Date.now() - wallAnchorRef.current.wallMs);
  }

  useEffect(() => {
    if (!sahneModu) return;
    const id = window.setTimeout(() => setIpucuGorunur(false), KLAVYE_IPUCU_SURESI_MS);
    return () => window.clearTimeout(id);
  }, [sahneModu]);

  // Düzeltme turu 1 (B2/B3) — adım-bazlı zamanlayıcı zinciri. Oynatılırken
  // (yalnız) GEÇERLİ adımın KALAN süresi kadar TEK bir `setTimeout` kurulur;
  // ateşlendiğinde TAM OLARAK bir adım ilerlenir (B3: "tik başına en fazla
  // bir adım" — throttling sonrası GERİDE kalınsa bile her adım en az bir
  // render/commit alır, hiçbiri ATLANMAZ) ve süre bir sonraki adım için
  // `Date.now()`den TAZE yeniden hesaplanır (B2: biriken sapma YOK). Adımın
  // KENDİSİ `sureMs===0` (yalnız `final_ozet`) İSE kalıcıdır — zamanlayıcı
  // KURULMAZ (Orta/Düşük #11: tören bitince zamanlayıcı durur).
  useEffect(() => {
    if (!oynatiliyor) return;
    const adim = timeline.steps[stepIndex];
    if (!adim || adim.sureMs === 0) return;

    const suanElapsed = wallAnchorRef.current.elapsedMs + (Date.now() - wallAnchorRef.current.wallMs);
    const adimBitisMs = adim.baslangicMs + adim.sureMs;
    const kalanMs = Math.max(0, adimBitisMs - suanElapsed);

    const id = window.setTimeout(() => {
      const sonrakiIndex = Math.min(stepIndex + 1, timeline.steps.length - 1);
      const sonrakiAdim = timeline.steps[sonrakiIndex];
      // Düzeltme turu 3 (madde 1, kontrolör kararı — B2 artığı) — sekme
      // HÂLÂ gizliyken (`visibilitychange` henüz ateşlenmeden, tarayıcı
      // zamanlayıcıyı TAM durdurmayıp yalnız KISITLIYORSA) bu zamanlayıcı
      // ateşlenebilir: bu durumda `yeniElapsed` adım-SINIRINA (`sonrakiAdim.
      // baslangicMs`) DEĞİL, çapadan türeyen GERÇEK konuma kilitlenir —
      // biriken gecikme ATILMAZ (aksi hâlde her ateşlenişte yalnız BİR
      // adımlık ilerleme sayılır, gizli geçen GERÇEK süre KAYBOLURDU).
      // Sekme GÖRÜNÜRKEN davranış AYNEN korunur — adım SINIRINA kilitlenir
      // (B3'ün "her adım en az bir render alır" garantisi: bu sınır-değeri
      // sonraki zamanlayıcının KALAN süresini SIFIRA yakın tutar, kısa
      // adımlar arka arkaya ama HİÇBİRİ atlanmadan işlenir).
      const sekmeGizli = typeof document !== 'undefined' && document.visibilityState !== 'visible';
      const yeniElapsed = sekmeGizli
        ? Math.max(adimBitisMs, wallAnchorRef.current.elapsedMs + (Date.now() - wallAnchorRef.current.wallMs))
        : Math.max(adimBitisMs, sonrakiAdim.baslangicMs);
      wallAnchorRef.current = { wallMs: Date.now(), elapsedMs: yeniElapsed };
      setElapsedMs(yeniElapsed);
      setStepIndex(sonrakiIndex);
    }, kalanMs);
    return () => window.clearTimeout(id);
  }, [oynatiliyor, stepIndex, timeline]);

  function sonrakiAdimaGec() {
    const sonraki = timeline.steps[stepIndex + 1];
    konumaAtla(sonraki ? sonraki.baslangicMs : timeline.toplamMs);
  }
  function baastanBasla() {
    konumaAtla(0);
    setOynatiliyor(otomatikOynatilabilir);
  }
  function sonucaAtla() {
    konumaAtla(timeline.toplamMs);
    setOynatiliyor(false);
  }
  // Düzeltme turu 2 (Orta/Düşük — StrictMode saf-güncelleyici) — bu
  // fonksiyon ARTIK `setOynatiliyor`u bir FONKSİYONEL güncelleyiciyle
  // ÇAĞIRMAZ: React'ın state güncelleyicileri SAF olmalıdır (yan etkisiz);
  // eskiden `wallAnchorRef.current` mutasyonu + `setElapsedMs` çağrısı
  // güncelleyicinin GÖVDESİNDE yaşıyordu — StrictMode geliştirmede
  // güncelleyicileri saflık denetimi için İKİ KEZ çağırır, bu yan etkilerin
  // İKİ KEZ uygulanmasına (yanlış `Date.now()` damgası + çift `setElapsedMs`)
  // yol açardı. `oynatiliyor` DOĞRUDAN (render kapanışından) okunur — bu
  // fonksiyon yalnız düğmenin `onClick`inden çağrıldığından (her render'da
  // TAZE kapanışla yeniden bağlanır) BAYATLAMA riski YOK.
  function oynatDuraklat() {
    const yeni = !oynatiliyor;
    if (!yeni) {
      // Duraklatılıyor — GERÇEK anlık konum (adımın ORTASI olabilir)
      // dondurulur; yalnız son adım-sınırı DEĞİL (bkz. mevcutGercekElapsedMs
      // başlığı — bu düzeltme OLMASAYDI sürdürme adımın BAŞINDAN
      // başlardı).
      const guncelElapsed = mevcutGercekElapsedMs();
      wallAnchorRef.current = { wallMs: Date.now(), elapsedMs: guncelElapsed };
      setElapsedMs(guncelElapsed);
    } else {
      // Sürdürme — çapa ŞİMDİye, DONMUŞ (ve artık DOĞRU) elapsedMs'e
      // kaydırılır (B2: "duraklatma çapayı kaydırarak korunur" —
      // duraklama SÜRESİ asla konumu ileri SÜRÜKLEMEZ).
      wallAnchorRef.current = { wallMs: Date.now(), elapsedMs };
    }
    setOynatiliyor(yeni);
  }

  const adim = timeline.steps[stepIndex];
  // Son adımda (`sureMs===0`) `oynatiliyor` true kalabilir — "bitti" ayrıca ölçülür.
  const suruyor = adim.sureMs !== 0;

  useEffect(() => {
    if (!oynatiliyor || !suruyor) return;
    const yolla = () => window.dispatchEvent(new Event(ETKINLIK_OLAYI));
    yolla();
    const id = window.setInterval(yolla, ETKINLIK_ARALIGI_MS);
    return () => window.clearInterval(id);
  }, [oynatiliyor, suruyor]);

  // Layout effect: çağıran, sonuçları ekrana hiç boyamadan gizleyebilsin.
  useLayoutEffect(() => {
    onSurmeDegisti?.(suruyor);
    return () => onSurmeDegisti?.(false);
  }, [suruyor, onSurmeDegisti]);

  // Klavye/görünürlük dinleyicileri — `guncelDurum` ref'i TEK kaynak: her
  // render'da TAZELENİR (adım geçişinde effect'leri YENİDEN kurmak
  // İSTENMEZ — dinleyiciler yalnız `sahneModu`/`oynatiliyor` değişince
  // yeniden bağlanır, ateşlendiklerinde ref'ten GÜNCEL değerleri okurlar;
  // `oynatiliyor` de BURAYA eklendi — Space tuşu artık `setOynatiliyor`un
  // FONKSİYONEL biçimine değil bu ref'e güvenir, aynı "saf güncelleyici"
  // gerekçesiyle).
  const guncelDurum = useRef({ stepIndex, timeline, otomatikOynatilabilir, elapsedMs, oynatiliyor });
  guncelDurum.current = { stepIndex, timeline, otomatikOynatilabilir, elapsedMs, oynatiliyor };

  useEffect(() => {
    if (!sahneModu) return;
    function onKeyDown(e: KeyboardEvent) {
      // Y7-4 — tören bitince sahnenin altında sonuç süzgeci ve grup düğmeleri
      // görünür: kutuya yazılan harf ve düğmeye basılan boşluk töreni yönetmez.
      const hedef = e.target instanceof Element ? e.target : null;
      if (hedef?.closest('input') || (e.key === ' ' && hedef?.closest('button, a, summary'))) return;
      const {
        stepIndex: si,
        timeline: tl,
        otomatikOynatilabilir: oo,
        elapsedMs: guncelElapsedMs,
        oynatiliyor: guncelOynatiliyor,
      } = guncelDurum.current;
      if (e.key === ' ') {
        e.preventDefault();
        // Düzeltme turu 1 (bulgu — klavye testi yazılırken yakalandı):
        // `oynatDuraklat()` DOĞRUDAN çağrılMAZ — o fonksiyon her render'da
        // YENİDEN tanımlanır ve `elapsedMs` DURUMUNU KENDİ ANLIK render'ının
        // kapanışından okur; bu `useEffect` YALNIZ `sahneModu` değişince
        // yeniden kurulduğundan (adım geçişlerinde DEĞİL) onun `onKeyDown`
        // kapanışı İLK render'daki BAYAT `oynatDuraklat`ı TUTARDI —
        // sürdürmede konum HER ZAMAN başlangıca sıçrardı. Aynı mantık
        // BURADA inline edilir. Düzeltme turu 2 — ARTIK `setOynatiliyor`un
        // FONKSİYONEL biçimi (yan etkili, StrictMode-güvensiz güncelleyici)
        // DEĞİL, `guncelDurum.current.oynatiliyor` (ref-tabanlı, HİÇBİR
        // ZAMAN bayatlamaz) kullanılır — saf `setOynatiliyor(yeni)` çağrısı.
        const yeni = !guncelOynatiliyor;
        if (!yeni) {
          const guncelElapsed = mevcutGercekElapsedMs();
          wallAnchorRef.current = { wallMs: Date.now(), elapsedMs: guncelElapsed };
          setElapsedMs(guncelElapsed);
        } else {
          wallAnchorRef.current = { wallMs: Date.now(), elapsedMs: guncelElapsedMs };
        }
        setOynatiliyor(yeni);
      } else if (e.key === 'ArrowRight') {
        const sonraki = tl.steps[si + 1];
        konumaAtla(sonraki ? sonraki.baslangicMs : tl.toplamMs);
      } else if (e.key === 's' || e.key === 'S') {
        konumaAtla(tl.toplamMs);
        setOynatiliyor(false);
      } else if (e.key === 'r' || e.key === 'R') {
        konumaAtla(0);
        setOynatiliyor(oo);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sahneModu]);

  // Düzeltme turu 2 (B2 artığı, kontrolör kararı) — GÖRÜNÜRLÜK/duvar-saati
  // sadakati: sekme GİZLENİP tekrar GÖRÜNÜR olduğunda (`visibilitychange`),
  // duvar saatinden YENİDEN hizalanır — biriken gecikme ATILMAZ, GERÇEK
  // konum (`Date.now()` − çapa) hesaplanır ve konuma DOĞRUDAN atlanır. Bu,
  // ARADAKİ adımları ATLAYABİLİR (B3'ün "tik başına en fazla bir adım"
  // ilkesinin BİLİNÇLİ istisnası) — kabul edilir, çünkü izleyici o adımları
  // zaten GÖRMÜYORDU (sekme gizliydi). Sekme GÖRÜNÜRKEN adım-bazlı
  // ilerleme (B3 — her adım en az bir render alır) AYNEN korunur, bu
  // dinleyici yalnız görünürlük DEĞİŞİMİNDE (gizli→görünür) tetiklenir.
  useEffect(() => {
    if (!oynatiliyor) return;
    function onVisibilityChange() {
      if (document.visibilityState !== 'visible') return;
      const { timeline: tl } = guncelDurum.current;
      const guncelElapsed = wallAnchorRef.current.elapsedMs + (Date.now() - wallAnchorRef.current.wallMs);
      const kirpilmis = Math.max(0, Math.min(guncelElapsed, tl.toplamMs));
      wallAnchorRef.current = { wallMs: Date.now(), elapsedMs: kirpilmis };
      setElapsedMs(kirpilmis);
      setStepIndex(adimKonumu(tl.steps, kirpilmis, 0).index);
    }
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [oynatiliyor]);

  // ≤50ms adımlar VEYA reduced-motion(sahne) → animasyon uygulanmaz.
  const animasyonlu = !azaltilmisHareket && adim.sureMs > ANIMASYONSUZ_ESIK_MS;

  // Tam ekran kısayolunu masaüstü programı tanır; tarayıcıda ipucu gösterilmez.
  const ipuclari =
    sahneModu && ipucuGorunur ? (
      <>
        <p>{t.klavyeIpucu}</p>
        {masaustuKoprusu() !== null ? <p>{t.tamEkranIpucu}</p> : null}
      </>
    ) : null;

  return (
    <div className="flex flex-col gap-4">
      <div aria-live="polite" className="sr-only">
        {ipuclari}
      </div>
      {ipuclari ? (
        <div className="pointer-events-none fixed right-4 top-4 z-50 rounded-lg border border-natural-border bg-natural-surface-raised px-3 py-2 text-caption text-natural-text-secondary shadow-popover">
          {ipuclari}
        </div>
      ) : null}

      <AdimIcerik
        key={stepIndex}
        adim={adim}
        animasyonlu={animasyonlu}
        grupEtiketleri={grupEtiketleri}
        sinifAdlari={sinifAdlari}
        dogrudanAdaylarByGrup={dogrudanAdaylarByGrup}
        sahneModu={sahneModu}
        onSonuclaraGit={onSonuclaraGit}
      />

      {!sahneModu ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" onClick={oynatDuraklat}>
            {oynatiliyor ? t.duraklat : t.surdur}
          </Button>
          <Button type="button" variant="ghost" onClick={baastanBasla}>
            {t.bastan}
          </Button>
          <Button type="button" variant="ghost" onClick={sonucaAtla}>
            {t.sonucaAtla}
          </Button>
          {!otomatikOynatilabilir ? (
            <Button type="button" onClick={sonrakiAdimaGec}>
              {t.sonrakiAdim}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

// Showcase (dev/showcase/toren-section.tsx) STATİK örnekler İÇİN dışa
// aktarılır — animasyon/klavye/saat mantığı OLMADAN adım kartlarını tek
// başına sergiler (kod tekrarı YOK, tek kaynak).
export interface AdimIcerikProps {
  adim: CeremonyStep;
  animasyonlu: boolean;
  grupEtiketleri: ReadonlyMap<string, string>;
  sinifAdlari: ReadonlyMap<string, string>;
  dogrudanAdaylarByGrup: ReadonlyMap<string, readonly number[]>;
  sahneModu: boolean;
  onSonuclaraGit?: () => void;
}

function grupAdi(grupEtiketleri: ReadonlyMap<string, string>, key: string | undefined): string {
  if (!key) return '';
  return grupEtiketleri.get(key) ?? key;
}

export function AdimIcerik({
  adim,
  animasyonlu,
  grupEtiketleri,
  sinifAdlari,
  dogrudanAdaylarByGrup,
  sahneModu,
  onSonuclaraGit,
}: AdimIcerikProps) {
  const t = KURA_PUBLIC_METIN.toren;
  const baslikSinif = sahneModu ? 'text-sahne-48 font-display font-bold text-natural-text' : 'text-title font-display font-bold text-natural-text';
  const govdeSinif = sahneModu ? 'text-sahne-48 text-natural-text-secondary' : 'text-body text-natural-text-secondary';

  const kartAnim = animasyonlu ? 'animate-kart-ac' : '';
  const biletAnim = animasyonlu ? 'animate-bilet-cek' : '';
  const muhurAnim = animasyonlu ? 'animate-muhur-bas' : '';
  const akisAnim = animasyonlu ? 'animate-akis' : '';

  switch (adim.kind) {
    case 'giris':
      return (
        <Card className={kartAnim}>
          <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
            <p className={baslikSinif}>{t.graceBaslik}</p>
          </CardContent>
        </Card>
      );
    case 'kilit_kaniti':
      return (
        <Card className={kartAnim}>
          <CardContent className="flex flex-col gap-2 py-8">
            <p className={baslikSinif}>{t.kilitKaniti.baslik}</p>
            <p className={govdeSinif}>{t.kilitKaniti.aciklama}</p>
          </CardContent>
        </Card>
      );
    case 'beacon':
      return (
        <Card className={kartAnim}>
          <CardContent className="flex flex-col gap-2 py-8">
            <p className={baslikSinif}>{t.beacon.baslik}</p>
            <p className={govdeSinif}>{t.beacon.aciklama}</p>
          </CardContent>
        </Card>
      );
    case 'tohum':
      return (
        <Card className={kartAnim}>
          <CardContent className="flex flex-col gap-2 py-8">
            <p className={baslikSinif}>{t.tohum.baslik}</p>
            <p className={govdeSinif}>{t.tohum.aciklama}</p>
          </CardContent>
        </Card>
      );
    case 'grup_giris':
      return (
        <Card className={kartAnim}>
          <CardContent className="flex flex-col gap-2 py-8">
            <p className={baslikSinif}>{grupAdi(grupEtiketleri, adim.groupKey)}</p>
          </CardContent>
        </Card>
      );
    case 'direct_block': {
      const dogrudanAdaylar = dogrudanAdaylarByGrup.get(adim.groupKey ?? '') ?? [];
      return (
        <Card className={kartAnim}>
          <CardContent className="flex flex-col gap-3 py-8">
            <p className={baslikSinif}>{grupAdi(grupEtiketleri, adim.groupKey)}</p>
            <Badge tone="info">{t.dogrudanBlok(dogrudanAdaylar.length)}</Badge>
            <div className="flex flex-wrap gap-2">
              {dogrudanAdaylar.map((no) => (
                <span
                  key={no}
                  className="tabular-mono inline-flex h-9 min-w-9 items-center justify-center rounded-lg bg-semantic-info-bg px-2 text-body text-semantic-info-text"
                >
                  {no}
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      );
    }
    case 'tier_intro':
      return (
        <Card className={kartAnim}>
          <CardContent className="flex flex-col gap-2 py-8">
            <p className="text-caption text-natural-text-muted">{grupAdi(grupEtiketleri, adim.groupKey)}</p>
            <p className={baslikSinif}>{t.katmanBasligi(adim.tierIndex ?? 0)}</p>
          </CardContent>
        </Card>
      );
    case 'karistirma':
      return (
        <Card>
          <CardContent className="flex flex-col gap-4 py-8">
            <p className={baslikSinif}>{t.karistirma}</p>
            <div aria-hidden className={cn('h-3 w-full rounded-full akis-gradyan', akisAnim)} />
          </CardContent>
        </Card>
      );
    case 'ticket':
    case 'ticket_skipped': {
      const ticket = adim.ticket;
      return (
        <Card className={biletAnim}>
          <CardContent className="flex flex-col gap-2 py-8">
            <div className="flex flex-wrap gap-2">
              {(ticket?.candidateNos ?? []).map((no) => (
                <span
                  key={no}
                  className="tabular-mono inline-flex h-11 min-w-11 items-center justify-center rounded-xl border border-natural-border bg-natural-surface-raised px-3 text-title font-semibold text-natural-text"
                >
                  {no}
                </span>
              ))}
            </div>
            {ticket?.aile ? (
              <p className="text-body text-natural-text-secondary">{t.aileBileti(ticket.boyut, ticket.kalanYer)}</p>
            ) : null}
            <Badge tone={ticket?.outcome === 'placed' ? 'success' : 'neutral'}>
              {ticket?.outcome === 'placed' ? t.biletAsil : t.biletYedek}
            </Badge>
          </CardContent>
        </Card>
      );
    }
    case 'kalan_ozet':
      return (
        <Card className={kartAnim}>
          <CardContent className="flex flex-col gap-2 py-8">
            <p className={govdeSinif}>{t.kalanOzet(adim.kalanSayisi ?? 0)}</p>
          </CardContent>
        </Card>
      );
    case 'assign_sayfa':
      return (
        <Card className={muhurAnim}>
          <CardContent className="flex flex-col gap-3 py-8">
            <p className={baslikSinif}>{sinifAdlari.get(adim.sayfa?.classId ?? '') ?? '—'}</p>
            <p className="text-caption text-natural-text-muted">
              {t.sinifSayfasi(adim.sayfa?.sayfaNo ?? 1, adim.sayfa?.toplamSayfa ?? 1)}
            </p>
            <div className="flex flex-wrap gap-2">
              {(adim.sayfa?.adaylar ?? []).map((no) => (
                <span
                  key={no}
                  className="tabular-mono inline-flex h-9 min-w-9 items-center justify-center rounded-lg bg-natural-hover px-2 text-body text-natural-text"
                >
                  {no}
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      );
    case 'grup_ozet':
      return (
        <Card className={kartAnim}>
          <CardContent className="flex flex-col gap-2 py-8">
            <p className={baslikSinif}>{grupAdi(grupEtiketleri, adim.groupKey)}</p>
            <Badge tone="success">{t.grupOzeti}</Badge>
          </CardContent>
        </Card>
      );
    case 'final_ozet':
    default:
      return (
        <Card className={muhurAnim}>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <p className={baslikSinif}>{t.finalOzet.baslik}</p>
            <p className={govdeSinif}>{t.finalOzet.aciklama}</p>
            {!sahneModu && onSonuclaraGit ? (
              <Button type="button" onClick={onSonuclaraGit}>
                {t.finalOzet.sonuclaraGit}
              </Button>
            ) : null}
          </CardContent>
        </Card>
      );
  }
}
