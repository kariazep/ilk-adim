// apps/web/src/components/ui/disa-aktar-menusu.tsx — G109 T5. Her listenin başlığındaki tek
// "Dışa aktar" menüsü: Excel, CSV ve PDF raporu AYNI `DisaAktarimTanimi`den türer (tek tanım,
// üç çıktı). Ekran tanımı kurar (kolonlar, satır kaynağı, başlık bilgileri); menü üretimi,
// kilidi, hata bildirimini ve yazdırma alanını yönetir. `features/` İTHAL ETMEZ (§9.4 md.3).
//
// Akış (`calistir`): `oncesi` (ör. dışa aktarma kaydı; fırlatırsa üretim başlamaz) → Excel için
// ekranın kendi üreticisi (`excelIndir`) varsa yalnız o çalışır, `satirlariGetir` çağrılmaz →
// `satirlariGetir` → `kirpildi` ise ya da sonuç boşsa bilgi bildirimi → Excel / CSV indirilir,
// PDF için yazdırma alanı kurulur. Üretim sürerken tetik kilitli (`loading`) ve eşzamanlı ikinci çağrı
// kilitle (`useRef`) reddedilir. PDF'te özet ve hücre değerleri de aynı `try` bloğunda ÖNCEDEN
// hesaplanır (doğrulama geçişi): `ozetOlustur` ya da bir kolonun `deger()`i fırlatırsa hata
// bildirimi çıkar ve yazdırma alanı hiç kurulmaz — aynı fırlatma render sırasında olsaydı
// bütün ağaç sökülürdü. (Bu bir React ErrorBoundary değildir; hesap render'dan öne alınır.)
//
// Tetik `disabled`'ı Radix tetiğinin KENDİ prop'undan okur (çocuk Button'ın prop'u onu ezmez):
// bu yüzden kilit `DropdownMenuTrigger`a verilir, Button'a ayrıca `disabled` verilmez. Button'ın
// kapalı hâli fare olaylarını almadığından neden metni (`title`) sarmalayıcı span'de de durur.
//
// Odak iadesi (WCAG 2.4.3 — odak sırası): bir öğe seçilince menü kapanır ve Radix kapanış
// odağını tetiğe vermeye çalışır; ama işlem sürerken tetik kilitli (`disabled`) olduğundan odak
// verilemiyor, sayfa gövdesine düşüyordu (klavye kullanıcısı yerini kaybeder). Tetik kilitliyken
// menünün kapanış odak olayı engellenir (ertelenir); işlem bitip tetik yeniden etkinleşince
// odak ona iade edilir — yalnız odak hâlâ gövdede (ya da hiçbir yerde) ise; kullanıcı bu arada
// başka bir alana geçtiyse odak ondan ÇALINMAZ. İşlem mikro görevlerde biterse kapanış anında
// kilit çoktan açılmış olur ama tetik DOM'da hâlâ kapalıdır (yeniden çizim sürmemiştir); bu
// yüzden tetiğin canlı kapalı durumu da beklemeye alınır. Kilit yokken ve tetik açıkken
// (Escape, ek öğe) olay engellenmez: Radix'in varsayılanı odağı zaten tetiğe döndürür.
//
// PDF raporu: yazdırma alanı YALNIZ yazdırma anında, uygulamanın kök kapsayıcısının DIŞINDA,
// body'nin çocuğu olarak portal edilir (dialog.tsx'teki "yazdırma alanı Dialog'un dışında"
// kalıbı). Gerekçe: portal alanı kökün dışında olduğu için ekran içeriği (ana içerik alanı)
// `data-print-govde` taşımaz ve print.css onu gizlemez — "PDF raporu" ekranla rapor birlikte
// basılırdı. Çözüm: yazdırma anında alan dışındaki body çocuklarına GEÇİCİ `data-print-govde`
// verilir; print.css'teki MEVCUT kural (`body:has([data-print-area]) [data-print-govde]`)
// uygulamanın geri kalanını gizler. Yazdırma bitince YALNIZ menünün eklediği işaretler kalkar
// (başkasının koyduğu işarete dokunulmaz). print.css DEĞİŞMEZ.
//
// Masaüstü (köprü varken; Y7-2 kartı K-Y7-15): PDF öğesi yazdırma penceresi yerine `belgeyiPdfKaydet` ile dosyaya
// kaydeder. Kayıt eşzamansızdır: alan, gövde işaretleri ve kilit kayıt çözülene dek durur; belge adı bu yüzden
// tıklama anında `yazdirilacak`a alınır (ekran bu arada yeniden çizilse de ikinci kayıt başlamaz).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Download, FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { Button } from './button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './dropdown-menu';
import { toast } from './toast';
import { UI_METIN } from './messages';
import { YazdirmaTablosu } from './yazdirma-tablosu';
import { xlsxIndir } from '../../lib/excel';
import { csvIndir } from '../../lib/csv';
import { masaustuMu } from '../../lib/masaustu';
import { belgeAdiylaYazdir, belgeyiPdfKaydet } from '../../lib/print';
import {
  bugunGgAaYyyy,
  sayfaAdiTemizle,
  type DisaAktarimOzetSatiri,
  type DisaAktarimTanimi,
} from '../../lib/disa-aktarim';

type Islem = 'excel' | 'csv' | 'pdf';

export interface DisaAktarEkOge {
  id: string;
  etiket: string;
  ikon?: ReactNode;
  onSelect: () => void;
  disabled?: boolean;
}

export interface DisaAktarMenusuProps<T> {
  tanim: DisaAktarimTanimi<T>;
  disabled?: boolean;
  disabledNedeni?: string; // yalnız `disabled` iken tetiğin `title`'ı
  ekOgeler?: DisaAktarEkOge[]; // standart öğelerden sonra, ayraçla ayrılmış ekranın kendi eylemleri
  secenekler?: { excel?: boolean; csv?: boolean; pdf?: boolean }; // varsayılan hepsi açık
  'data-testid'?: string; // tetik düğmesinde; varsayılan 'disa-aktar'
}

// Excel başlık satırları (tablonun üstüne yazılır): belge adı · okul (+ kampüs) · filtre özeti · tarih.
export function baslikSatirlariUret<T>(tanim: DisaAktarimTanimi<T>, tarih?: string): string[] {
  return [
    tanim.belgeAdi,
    tanim.okulAdi + (tanim.kampusEtiketi ? ` — ${tanim.kampusEtiketi}` : ''),
    tanim.filtreOzeti === null ? UI_METIN.yazdirma.filtreYok : `${UI_METIN.yazdirma.filtre}: ${tanim.filtreOzeti}`,
    `${UI_METIN.yazdirma.tarih}: ${tarih ?? bugunGgAaYyyy()}`,
  ];
}

export function DisaAktarMenusu<T>({
  tanim,
  disabled = false,
  disabledNedeni,
  ekOgeler,
  secenekler,
  'data-testid': testId = 'disa-aktar',
}: DisaAktarMenusuProps<T>) {
  const [calisan, setCalisan] = useState<Islem | null>(null);
  const [yazdirilacak, setYazdirilacak] = useState<{
    belgeAdi: string;
    satirlar: T[];
    ozet?: DisaAktarimOzetSatiri[];
  } | null>(null);
  const kilit = useRef(false);
  const alanRef = useRef<HTMLDivElement>(null);
  const tetikRef = useRef<HTMLButtonElement>(null);
  const odakBekliyor = useRef(false);

  const excelAcik = secenekler?.excel !== false;
  const csvAcik = secenekler?.csv !== false;
  const pdfAcik = secenekler?.pdf !== false;
  const standartOgeVar = excelAcik || csvAcik || pdfAcik;
  const neden = disabled ? disabledNedeni : undefined;

  async function calistir(islem: Islem) {
    if (kilit.current) return;
    kilit.current = true;
    setCalisan(islem);
    try {
      await tanim.oncesi?.();
      if (islem === 'excel' && tanim.excelIndir) {
        await tanim.excelIndir();
        return;
      }
      const sonuc = await tanim.satirlariGetir();
      if (sonuc.kirpildi) toast.info(UI_METIN.disaAktar.tavan(sonuc.satirlar.length));
      // Koşu E-1 T5e — tetik açıkken kaynak boş dönebilir (ör. Veliler'de süzgeç hiçbir sayfada
      // eşleşmez ama ilk ham sayfa imleç taşıdığından tetik açıktır). Başarı bildirimi olmadığından
      // (D8) kullanıcı sessiz boş dosyayla kalmasın diye bilgi bildirimi verilir; dosya yine iner (D9).
      if (sonuc.satirlar.length === 0) toast.info(UI_METIN.disaAktar.kayitYok);
      if (islem === 'excel') {
        await xlsxIndir({
          dosyaAdiGovdesi: tanim.dosyaAdiGovdesi,
          sayfaAdi: sayfaAdiTemizle(tanim.belgeAdi),
          baslikSatirlari: baslikSatirlariUret(tanim),
          kolonlar: tanim.kolonlar,
          satirlar: sonuc.satirlar,
        });
      } else if (islem === 'csv') {
        csvIndir({ dosyaAdiGovdesi: tanim.dosyaAdiGovdesi, kolonlar: tanim.kolonlar, satirlar: sonuc.satirlar });
      } else {
        // PDF doğrulama geçişi: özet ve her hücre değeri BURADA hesaplanır; fırlatırsa aşağıdaki
        // catch'e düşer (hata bildirimi, kilit açılır) ve yazdırma alanı hiç kurulmaz.
        const ozet = tanim.ozetOlustur?.(sonuc.satirlar);
        for (const satir of sonuc.satirlar) for (const kolon of tanim.kolonlar) kolon.deger(satir);
        // PDF: kilit ve `calisan` yazdırma etkisi bitene kadar KALIR (aşağıdaki useEffect sıfırlar).
        setYazdirilacak({ belgeAdi: tanim.belgeAdi, satirlar: sonuc.satirlar, ozet });
      }
    } catch (hata) {
      toast.error(tanim.hataMetni?.(hata) ?? UI_METIN.disaAktar.hata);
      kilit.current = false;
      setCalisan(null);
    } finally {
      if (islem !== 'pdf') {
        kilit.current = false;
        setCalisan(null);
      }
    }
  }

  useEffect(() => {
    if (yazdirilacak === null) return;
    const alan = alanRef.current;
    const eklenenler: Element[] = [];
    for (const oge of Array.from(document.body.children)) {
      if (oge === alan || oge.hasAttribute('data-print-govde')) continue;
      oge.setAttribute('data-print-govde', '');
      eklenenler.push(oge);
    }
    const bitir = () => {
      for (const oge of eklenenler) oge.removeAttribute('data-print-govde');
      setYazdirilacak(null);
      kilit.current = false;
      setCalisan(null);
    };
    // Yazdırma penceresi açılamadı ya da PDF kaydedilemedi: ekranın veri hatası eşlemesi (`hataMetni`)
    // burada anlamsız, genel hata metni yeter.
    const hataBildir = () => toast.error(UI_METIN.disaAktar.hata);
    if (masaustuMu()) {
      void belgeyiPdfKaydet(yazdirilacak.belgeAdi)
        .then((sonuc) => {
          if (sonuc.durum === 'kaydedildi') toast.success(UI_METIN.disaAktar.pdfKaydedildi);
          else if (sonuc.durum === 'hata') hataBildir();
        }, hataBildir)
        .finally(bitir);
      return;
    }
    try {
      belgeAdiylaYazdir(yazdirilacak.belgeAdi);
    } catch {
      hataBildir();
    } finally {
      bitir();
    }
  }, [yazdirilacak]);

  // Ertelenen odak iadesi: işlem bitti (`calisan` null → tetik yeniden etkin). Odak, sökülen menü
  // öğesinden gövdeye düşmüştür (HTML "focus fixup" kuralı; jsdom 30.0.0'da `document.body`
  // olarak ölçüldü); `!aktif` dalı `activeElement`in DOM tipindeki (`Element | null`) null
  // durumunu da aynı yola bağlar.
  useEffect(() => {
    if (calisan !== null || !odakBekliyor.current) return;
    odakBekliyor.current = false;
    const aktif = document.activeElement;
    if (!aktif || aktif === document.body) tetikRef.current?.focus();
  }, [calisan]);

  return (
    <>
      <span className="inline-flex" title={neden}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild disabled={disabled || calisan !== null}>
            <Button
              ref={tetikRef}
              variant="secondary"
              className="whitespace-nowrap"
              loading={calisan !== null}
              title={neden}
              data-testid={testId}
            >
              <Download size={14} aria-hidden />
              {UI_METIN.disaAktar.tetik}
              <ChevronDown size={14} aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            onCloseAutoFocus={(e) => {
              if (kilit.current || tetikRef.current?.disabled) {
                e.preventDefault();
                odakBekliyor.current = true;
              }
            }}
          >
            {excelAcik ? (
              <DropdownMenuItem onSelect={() => void calistir('excel')}>
                <FileSpreadsheet size={14} aria-hidden className="mr-2 shrink-0" />
                {UI_METIN.disaAktar.excel}
              </DropdownMenuItem>
            ) : null}
            {csvAcik ? (
              <DropdownMenuItem onSelect={() => void calistir('csv')}>
                <FileText size={14} aria-hidden className="mr-2 shrink-0" />
                {UI_METIN.disaAktar.csv}
              </DropdownMenuItem>
            ) : null}
            {(excelAcik || csvAcik) && pdfAcik ? <DropdownMenuSeparator /> : null}
            {pdfAcik ? (
              <DropdownMenuItem onSelect={() => void calistir('pdf')}>
                <Printer size={14} aria-hidden className="mr-2 shrink-0" />
                {masaustuMu() ? UI_METIN.disaAktar.pdfKaydet : UI_METIN.disaAktar.pdf}
              </DropdownMenuItem>
            ) : null}
            {ekOgeler && ekOgeler.length > 0 ? (
              <>
                {standartOgeVar ? <DropdownMenuSeparator /> : null}
                {ekOgeler.map((oge) => (
                  <DropdownMenuItem key={oge.id} disabled={oge.disabled} onSelect={() => oge.onSelect()}>
                    {oge.ikon ? (
                      <span aria-hidden className="mr-2 inline-flex shrink-0">
                        {oge.ikon}
                      </span>
                    ) : null}
                    {oge.etiket}
                  </DropdownMenuItem>
                ))}
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </span>
      {yazdirilacak !== null
        ? createPortal(
            <div ref={alanRef} className="hidden print:block" data-print-area data-testid="disa-aktar-yazdirma-alani">
              <YazdirmaTablosu
                okulAdi={tanim.okulAdi}
                logoUrl={tanim.logoUrl}
                belgeAdi={yazdirilacak.belgeAdi}
                kampusEtiketi={tanim.kampusEtiketi}
                filtreOzeti={tanim.filtreOzeti}
                kolonlar={tanim.kolonlar}
                satirlar={yazdirilacak.satirlar}
                ozet={yazdirilacak.ozet}
              />
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
