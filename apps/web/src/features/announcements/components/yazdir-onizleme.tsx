import { useState } from 'react';
import { Copy, Printer } from 'lucide-react';
import { Card } from '../../../components/ui/card';
import { Button } from '../../../components/ui/button';
import { YazdirmaAnteti } from '../../../components/ui/yazdirma-anteti';
import { cn } from '../../../lib/cn';
import { belgeAdiylaYazdir } from '../../../lib/print';
import { panoyaKopyala } from '../../../lib/clipboard';
import { ANNOUNCEMENTS_METIN, formatDuyuruTarihi } from '../messages';
import type { AnnouncementRow } from '../api';

// features/announcements/components/yazdir-onizleme.tsx — Görev 13 Adım 1
// (brief AYNEN): "İncele — duyuru seçilince A4 antetli önizleme (org adı/logo
// başlıklı) + pano varyantı + Yazdır butonu `window.print` (test: spy)".
// Kaynak (4ff0a4c — eski uygulama, silindi —, satır 1901-1959, `#print-announcement-node`) — kaynağın
// per-duyuru antet/imza AYARLARI (hasHeader/signatureName/signatureTitle) BU
// EKRANDA YOK (announcements tablosu DEĞİŞMEDİ, brief AYNEN); antet HER ZAMAN
// `useOrganization()`'dan gelen org adı/logosu ile gösterilir — kaynağın
// tekil-okul varsayımının AKSİNE (eski uygulama, silindi — satır 1919: sabit okul adı literali) çok
// kiracılı ilkeye UYUMLU. G93-E — antet artık ortak `YazdirmaAnteti` (logo
// import'u da oradan gelir, burada DOĞRUDAN kullanılmaz).
//
// Yazdırma mekaniği kaynağın `visibility:hidden` CSS numarasını TEKRARLAMAZ:
// bu ekran zaten TEK SEFERDE yalnız aktif sekmenin JSX'ini mount ediyor (aynı
// anda hem Pano hem İncele DOM'da değil), sekme çubuğu + bu bileşendeki TÜM
// aksiyonlar native `<button>` (print.css'in mevcut global `button{display:
// none}` kuralıyla otomatik gizlenir), sayfa başlığı (`PageHeader`'ın
// `data-print-baslik`/`:has()` kuralı — G93-E) ayrı bir mekanizmayla gizlenir
// — geriye yalnız `data-print-area` önizleme kartı kalır. Adım 2'nin app.css
// eklentisi bu kartın tema/koyu-mod FARK ETMEKSİZİN her zaman beyaz-zemin/
// siyah-metin BASILMASINI garantiler (print.css'in mevcut "arkaplan
// sabitleme" ilkesinin devamı).
export interface YazdirOnizlemeProps {
  duyuru: AnnouncementRow;
  orgAdi: string;
  logoUrl: string | null;
  // G20 Faz 5C — features/locations/filter.ts:kampusCiktiEtiketi'nin dönüşü.
  kampusEtiketi?: string;
}

type OnizlemeFormati = 'resmi' | 'pano';

export function YazdirOnizleme({ duyuru, orgAdi, logoUrl, kampusEtiketi }: YazdirOnizlemeProps) {
  const [format, setFormat] = useState<OnizlemeFormati>('resmi');
  const panoMi = format === 'pano';

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3" data-print-hidden>
        <div className="flex items-center gap-1 rounded-lg border border-natural-border-subtle bg-natural-cream p-1">
          <Button type="button" size="sm" variant={panoMi ? 'ghost' : 'primary'} onClick={() => setFormat('resmi')}>
            {ANNOUNCEMENTS_METIN.incele.format.resmi}
          </Button>
          <Button type="button" size="sm" variant={panoMi ? 'primary' : 'ghost'} onClick={() => setFormat('pano')}>
            {ANNOUNCEMENTS_METIN.incele.format.pano}
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() =>
              void panoyaKopyala(
                `${duyuru.title}\n\n${duyuru.body}`,
                ANNOUNCEMENTS_METIN.incele.kopyalandi,
                ANNOUNCEMENTS_METIN.incele.kopyalanamadi,
              )
            }
          >
            <Copy size={14} aria-hidden /> {ANNOUNCEMENTS_METIN.incele.kopyalaBtn}
          </Button>
          <Button type="button" onClick={() => belgeAdiylaYazdir(ANNOUNCEMENTS_METIN.incele.belgeAdi(duyuru.title))}>
            <Printer size={14} aria-hidden /> {ANNOUNCEMENTS_METIN.incele.yazdirBtn}
          </Button>
        </div>
      </div>

      <Card
        data-print-area
        className={cn(
          'mx-auto flex w-full max-w-2xl flex-col gap-6 p-8 sm:p-12',
          // G17 T39 — ring-offset rengi belirsizdi (Tailwind varsayılanı sabit
          // beyaz): koyu temada halkayla kart arasında beyaz hale kalıyordu.
          // G19 Görev 11 (A7) — `ring-*` box-shadow'a dayanır, print.css'in
          // `[data-print-area] * { box-shadow: none !important }` kuralı
          // yazdırmada bu vurguyu SESSİZCE SİLİYORDU (pano formatı ekranda
          // BELLİYDİ, kağıtta hiçbir iz kalmıyordu). `print:ring-0` niyeti
          // AÇIKÇA yazar, `print:border-4` yerine somut bir kenarlık koyar —
          // kenarlık rengi print.css'in `border-color: gray !important`
          // nötr kuralından gelir (burada renk sınıfı YAZILMAZ).
          panoMi && 'ring-4 ring-natural-sage ring-offset-4 ring-offset-natural-surface print:ring-0 print:border-4',
        )}
      >
        <YazdirmaAnteti
          okulAdi={orgAdi}
          logoUrl={logoUrl}
          kampusEtiketi={kampusEtiketi}
          belgeAdi={ANNOUNCEMENTS_METIN.incele.belgeAdi(duyuru.title)}
          tarih={formatDuyuruTarihi(duyuru.publishedAt)}
        />

        {/* G93-F Görev E-2 — tarih artık YALNIZ antette (`YazdirmaAnteti`
            yukarıda, `tarih` prop'u): bu satır eskiden belgeNo'nun YANINDA
            AYNI yayın tarihini İKİNCİ kez basıyordu (belgeTarihi). Satır
            artık yalnız belge numarasını taşır — `ANNOUNCEMENTS_METIN.incele.
            belgeTarihi` anahtarı BİLEREK silinmedi (messages.ts DEĞİŞMEZ),
            yalnız burada kullanılmıyor. */}
        <div className="flex justify-between text-caption text-natural-text-muted">
          <span>{ANNOUNCEMENTS_METIN.incele.belgeNo(duyuru.id.slice(0, 8).toUpperCase())}</span>
        </div>

        <div className="flex flex-col gap-4">
          <h1
            className={cn(
              'text-center font-bold text-natural-text',
              panoMi ? 'text-title uppercase text-natural-sage' : 'text-subtitle',
            )}
          >
            {duyuru.title}
          </h1>
          <p
            className={cn(
              'whitespace-pre-wrap text-justify leading-relaxed text-natural-text-secondary',
              panoMi && 'text-body font-medium',
            )}
          >
            {duyuru.body}
          </p>
        </div>

        <p className="border-t border-dashed border-natural-border-subtle pt-6 text-center text-caption text-natural-text-muted">
          {ANNOUNCEMENTS_METIN.incele.altBilgi(ANNOUNCEMENTS_METIN.hedef[duyuru.audience])}
        </p>
      </Card>
    </div>
  );
}
