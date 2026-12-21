import { useEffect, useRef, useState } from 'react';
import { format } from 'date-fns';
import { workbookIndir } from '../../lib/excel';
import { toast } from '../../components/ui/toast';
import { logOrganizationExport, fetchOrganizationPii, okuTablo, okuSaglikRoster } from './api';
import { okulPaketiUret, dosyaAdiSlugla } from './uret';
import { PAKETLER, PAKET_KIMLIKLERI, SAGLIK_SAYFALARI } from './paketler';
import { DATA_EXPORT_METIN, mapDataExportError } from './messages';
import { useSaglikKilidi } from '../masaustu/saglik-kilidi';
import type { IlerlemeOlayi, KapakBilgisi, OkulPaketiSecimi, PaketVerisi, PiiVerisi, SayfaVerisi } from './tipler';

// features/data-export/use-okul-paketi.ts — G69-C Görev 1 (Sonnet-A; spec
// docs/superpowers/specs/2026-09-18-g69-veri-disa-aktarma-design.md §1 (K3, K4
// fail-closed sıra), §3). `/settings/kayit/kvkk` "Okul Veri Paketi"
// bölümünün DURUM MAKİNESİ — seçim + hassas onay + fail-closed indirme sırası +
// ilerleme/iptal/beforeunload.
//
// Görev kartı arayüzler bölümü BİREBİR: bu dosyanın dışa aktardığı sözleşme
// (`UseOkulPaketiSonuc`, `useOkulPaketi`) `okul-veri-paketi-bolumu.tsx`nün
// (Görev 6) TEK girdisi. `PAKETLER`/`PAKET_KIMLIKLERI`/`SAGLIK_SAYFALARI`
// (Sonnet-B `paketler.ts`) ve `okulPaketiUret` (Sonnet-B `uret.ts`) İMZA VE
// ANLAM OLARAK DEĞİŞTİRİLMEZ (görev kartı arayüzler notu).

export interface UseOkulPaketiSonuc {
  secim: OkulPaketiSecimi;
  secimGuncelle: (yeni: OkulPaketiSecimi) => void;
  hassasOnay: boolean;
  hassasOnayGuncelle: (deger: boolean) => void;
  hassasAcik: boolean;
  indirebilir: boolean;
  ilerleme: IlerlemeOlayi | null;
  indiriliyor: boolean;
  indir: () => void;
  iptal: () => void;
  // Y6-7 envanter 8 — disk şifrelemesi açık değilken `true`: "Sağlık" seçeneği işaretlenemez. İsteğe bağlı:
  // kancayı taklit eden vitrin durumları alanı vermezse `false` sayılır.
  saglikKilitli?: boolean;
}

function varsayilanSecim(): OkulPaketiSecimi {
  return {
    paketler: [...PAKET_KIMLIKLERI],
    hassas: { tckn: false, saglik: false },
  };
}

// Abort denetimi (görev kartı adım 4 AYNEN) — tarayıcıda fetch/undici bir
// AbortController.abort()'a `DOMException('AbortError')` (tarayıcı) ya da
// `Error` (adı 'AbortError' olan, bazı Node fetch uygulamaları) ile
// reddeder; supabase-js bu reddi SARMALAMADAN (okuTablo'nun kendi `throw new
// Error(error.message)` dalına HİÇ girmeden) doğrudan çağırana fırlatır —
// bu yüzden iki biçimi de (DOMException adı/Error adı) kontrol ederiz.
// G69 Dalga D-1 (C düşükleri) — ÜÇÜNCÜ dal (`err.message.includes
// ('AbortError')`) KALDIRILDI: gerçek AbortError HER ZAMAN `name==='AbortError'`
// taşır (DOMException ya da Error olarak), mesaj-içeriği kontrolü bu ikisini
// KAPSAMAZ, yalnız Error mesajı TESADÜFEN 'AbortError' dizesini içeren
// (gerçek bir iptal OLMAYAN) bir hatayı da YANLIŞ POZİTİF sessiz yutardı.
function abortHatasiMi(err: unknown): boolean {
  if (typeof DOMException !== 'undefined' && err instanceof DOMException && err.name === 'AbortError') return true;
  if (err instanceof Error && err.name === 'AbortError') return true;
  return false;
}

export function useOkulPaketi(
  organizationId: string,
  okulAdi: string,
  indirenAd: string,
): UseOkulPaketiSonuc {
  const [secimHam, setSecim] = useState<OkulPaketiSecimi>(varsayilanSecim);
  const [hassasOnay, setHassasOnay] = useState(false);
  const [ilerleme, setIlerleme] = useState<IlerlemeOlayi | null>(null);
  const [indiriliyor, setIndiriliyor] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  // Y6-7 envanter 8 (G8) — disk şifrelemesi açık değilken (ve köprü yanıtı gelene dek) "Sağlık" seçeneği
  // işaretlenemez: geçerli seçimde `hassas.saglik` her zaman `false`tır, sağlık sayfaları HİÇ okunmaz ve paketin geri
  // kalanı iner. Kilit kalkınca seçenek yeniden işaretlenebilir.
  const saglikKilidi = useSaglikKilidi();
  const saglikKilitli = saglikKilidi.yukleniyor || saglikKilidi.kilitli;
  const secim: OkulPaketiSecimi =
    saglikKilitli && secimHam.hassas.saglik ? { ...secimHam, hassas: { ...secimHam.hassas, saglik: false } } : secimHam;

  const hassasAcik = secim.hassas.tckn || secim.hassas.saglik;

  function secimGuncelle(yeni: OkulPaketiSecimi): void {
    setSecim(yeni);
    // Kullanıcı hassas kutuları KAPATIP onayı kilitli bırakamaz — kutular
    // kapanınca onay otomatik sıfırlanır (görev kartı adım 5).
    if (!yeni.hassas.tckn && !yeni.hassas.saglik) setHassasOnay(false);
  }

  function hassasOnayGuncelle(deger: boolean): void {
    setHassasOnay(deger);
  }

  const indirebilir = secim.paketler.length > 0 && (!hassasAcik || hassasOnay) && !indiriliyor;

  // Sekme kapatma/yenileme uyarısı — kaydedilmemis-uyari.tsx İLE AYNI kalıp,
  // yalnız indirme SÜRERKEN kurulur/kaldırılır (görev kartı adım 4).
  useEffect(() => {
    if (!indiriliyor) return;
    const uyar = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', uyar);
    return () => window.removeEventListener('beforeunload', uyar);
  }, [indiriliyor]);

  function iptal(): void {
    controllerRef.current?.abort();
  }

  function indir(): void {
    // FAIL-CLOSED SIRA (görev kartı adım 3, sapma YASAK):
    // (a) paket seçilmemişse hiçbir RPC/okuma ATILMADAN dur.
    if (secim.paketler.length === 0) {
      toast.error(DATA_EXPORT_METIN.okulPaketi.hicPaketSecilmedi);
      return;
    }
    // (b) hassas açıkken onay yoksa sessiz no-op — düğme zaten
    // `indirebilir=false` ile kapalı, burası ikinci bir sigorta.
    if (hassasAcik && !hassasOnay) return;

    const controller = new AbortController();
    controllerRef.current = controller;
    setIndiriliyor(true);
    setIlerleme(null);

    void (async () => {
      try {
        // (d) log_organization_export ÖNCE — hata → hiçbir okuma/üretim/
        // indirme ÇAĞRILMAZ (görev kartı kabul ölçütü).
        await logOrganizationExport({ organizationId, paketler: secim.paketler, hassas: secim.hassas });

        const secilenPaketler = PAKETLER.filter((p) => secim.paketler.includes(p.kimlik));
        const toplamSayfa =
          secilenPaketler.reduce((n, p) => n + p.sayfalar.length, 0) +
          (secim.hassas.saglik ? SAGLIK_SAYFALARI.length : 0) +
          (secim.hassas.tckn ? 1 : 0);
        let tamamlananSayfa = 0;
        const yuzdeHesapla = () => (toplamSayfa > 0 ? Math.round((tamamlananSayfa / toplamSayfa) * 100) : 100);

        // (e) okumalar — PAKETLER katalog sırasında (kullanıcının seçim
        // sırası DEĞİL, determinizm — uret.ts İLE AYNI ilke).
        const veri: PaketVerisi = {};
        const satirSayilari: Record<string, number> = {};

        for (const p of secilenPaketler) {
          const sayfalar: SayfaVerisi[] = [];
          for (const s of p.sayfalar) {
            const satirlar = await okuTablo({
              orgId: organizationId,
              tablo: s.tablo,
              select: s.select,
              sira: s.sira,
              // G69 Dalga D-1 (F-3) — soft-silinmiş satırlar (deleted_at
              // DOLU) pakete girmesin; sayfa bu kolonu TAŞIMIYORSA (çoğu
              // sayfa) `s.silinmisSutunu` `undefined`dır, `okuTablo` filtreyi
              // hiç eklemez.
              silinmisSutunu: s.silinmisSutunu,
              signal: controller.signal,
              onDilim: () => {
                setIlerleme({ adim: p.kimlik, sayfaId: s.id, yuzde: yuzdeHesapla() });
              },
            });
            sayfalar.push({ sayfaId: s.id, satirlar });
            satirSayilari[s.id] = satirlar.length;
            tamamlananSayfa += 1;
            setIlerleme({ adim: p.kimlik, sayfaId: s.id, yuzde: yuzdeHesapla() });
          }
          veri[p.kimlik] = sayfalar;
        }

        if (secim.hassas.saglik) {
          const [rosterTanim, medTanim] = SAGLIK_SAYFALARI;
          // G69 Dalga F-1 (rapor 70 §5 #2) — roster okuması artık
          // `controller.signal` taşır, aşağıdaki `okuTablo` çağrılarıyla AYNI
          // iptal edilebilirlik (iptal → mevcut sessiz `abortHatasiMi` yolu).
          const rosterSatirlari = await okuSaglikRoster(organizationId, controller.signal);
          tamamlananSayfa += 1;
          satirSayilari[rosterTanim!.id] = rosterSatirlari.length;
          setIlerleme({ adim: 'saglik', sayfaId: rosterTanim!.id, yuzde: yuzdeHesapla() });

          const medSatirlari = await okuTablo({
            orgId: organizationId,
            tablo: medTanim!.tablo,
            select: medTanim!.select,
            sira: medTanim!.sira,
            silinmisSutunu: medTanim!.silinmisSutunu,
            signal: controller.signal,
            onDilim: () => {
              setIlerleme({ adim: 'saglik', sayfaId: medTanim!.id, yuzde: yuzdeHesapla() });
            },
          });
          tamamlananSayfa += 1;
          satirSayilari[medTanim!.id] = medSatirlari.length;
          setIlerleme({ adim: 'saglik', sayfaId: medTanim!.id, yuzde: yuzdeHesapla() });

          veri.saglik = [
            { sayfaId: rosterTanim!.id, satirlar: rosterSatirlari },
            { sayfaId: medTanim!.id, satirlar: medSatirlari },
          ];
        }

        let pii: PiiVerisi | null = null;
        if (secim.hassas.tckn) {
          pii = await fetchOrganizationPii(organizationId);
          tamamlananSayfa += 1;
          setIlerleme({ adim: 'tckn', yuzde: yuzdeHesapla() });
        }

        const kapak: KapakBilgisi = {
          okulAdi,
          indiren: indirenAd,
          // G69 Dalga D-1 (F-2) — ham ISO DEĞİL, Türkçe okunur biçim
          // (children/messages.ts + date-picker.tsx İLE AYNI `date-fns`
          // kullanımı — yeni bağımlılık YOK).
          tarih: format(new Date(), 'dd.MM.yyyy HH:mm'),
          secim,
          satirSayilari,
        };

        // (f)/(g) üretim + indirme.
        const workbook = await okulPaketiUret(secim, veri, pii, kapak);
        // G69 Dalga D-1 (F-4) — indirilen dosya adı artık Türkçe karakter/
        // boşluk TAŞIMAZ (`dosyaAdiSlugla`, uret.ts).
        await workbookIndir(workbook, DATA_EXPORT_METIN.okulPaketi.dosyaAdi(dosyaAdiSlugla(okulAdi)));
        // (h) başarı.
        toast.success(DATA_EXPORT_METIN.okulPaketi.basari);
      } catch (err) {
        // İptal SESSİZDİR — toast YOK (görev kartı adım 4).
        if (!abortHatasiMi(err)) {
          toast.error(mapDataExportError(err));
        }
      } finally {
        setIndiriliyor(false);
        setIlerleme(null);
        controllerRef.current = null;
      }
    })();
  }

  return {
    secim,
    secimGuncelle,
    hassasOnay,
    hassasOnayGuncelle,
    hassasAcik,
    indirebilir,
    ilerleme,
    indiriliyor,
    indir,
    iptal,
    saglikKilitli,
  };
}
