import { Phone, Printer, Copy, XCircle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
} from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Textarea } from '../../../components/ui/textarea';
import { toast } from '../../../components/ui/toast';
import { panoyaKopyala } from '../../../lib/clipboard';
import { belgeAdiylaYazdir } from '../../../lib/print';
import { YazdirmaAnteti } from '../../../components/ui/yazdirma-anteti';
import { missingDocs, type DocumentMatrixRow } from '../api';
import { DOCUMENTS_METIN, buildTebligatMetni } from '../messages';
import { logCommunication } from '../../communication/api';

// features/documents/components/tebligat-modal.tsx — Görev 14 Adım 1:
// CompliancePanel klonu (4ff0a4c :757-915, eski uygulama, silindi) "Tebliğ/Bildirim Hazırla" modalı.
// Resmi tebligat YAZISI (Sayı/Konu/Tarih; kopyala+yazdır) GERÇEK; kısa mesaj
// bölümü ve "İletişim Kanalı ve Biçimi" satırı Y3-5b'de tümüyle kalktı (D2
// sahte-gönderim yasağı): Resmi Yazı her zaman tek içeriktir (kaynağın
// `noticeType` state'i KASITLI OLARAK sadeleştirildi — geçilecek ikinci bir
// GERÇEK mod yok).
//
// Yazdırma: health/components/saglik-tablosu.tsx İLE AYNI `data-print-area`+
// `window.print()` kalıbı (G4) — kaynağın ayrı pencere/`document.write`'ı
// (XSS'e karşı esc() gerektiren ham HTML üretimi) BİLİNÇLİ OLARAK KULLANILMAZ:
// React burada zaten kaçışlıyor, ayrı bir esc() yardımcısına gerek YOK.
// Yazdır düğmesi modal AÇIKKEN tıklanır — bu yüzden modal gövdesi (Dialog
// Overlay/Content) `print:hidden` (Overlay: components/ui/dialog.tsx'te
// EKLENDİ, Content: burada className — G19 Görev 4 notu aşağıda), print-only
// yazı bu bileşenin
// DÖNÜŞÜNDE Dialog'un KARDEŞİ olarak (Radix Portal zaten body'ye taşıyor,
// bu div NORMAL akışta kalır — health'in SaglikKartiYazdir'ının AYNI "üst
// öğenin display:none'ı" gerekçesi).
//
// İletişim logu kablosu (Görev 11 — communication_logs/log_communication):
// Kopyala ve Yazdır eylemleri GERÇEK bir üretim-logu bırakır (log_type=
// 'tebligat', action='kopyalandi'|'yazdirildi'). target_summary KİŞİ ADI
// TAŞIMAZ (yalnız "1 veli — <belge-türü>" — @shared/communication'ın
// TASARIM KARARI 5'i AYNEN, RPC/SQL kapısı içerik denetlemez, bu UI'nin
// sorumluluğu). Log çağrısı BAŞARISIZ olursa akış ASLA BLOKLANMAZ — kopyalama/
// yazdırma zaten gerçekleşmiş olur (clipboard'a yazma/print() ÖNCE tetiklenir),
// yalnız bir hata toast'ı gösterilir (features/communication/api.ts başlık
// yorumu AYNEN "ÇAĞIRANIN SORUMLULUĞU").
export interface TebligatModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  row: DocumentMatrixRow | null;
  orgAdi: string;
  orgId: string;
  // G20 Faz 5C — features/locations/filter.ts:kampusCiktiEtiketi'nin dönüşü.
  kampusEtiketi?: string;
}

export function TebligatModal({ open, onOpenChange, row, orgAdi, orgId, kampusEtiketi }: TebligatModalProps) {
  const M = DOCUMENTS_METIN.modal;

  if (!row) return null;

  const isim = `${row.ad} ${row.soyad}`;
  const eksikler = missingDocs(row);
  const veliAdi = row.guardianName ?? M.belirtilmemis;
  // G45 E13 — "grup" (sabah/öğle) parametresi buildTebligatMetni'nin
  // imzasından KALDIRILDI (messages.ts başlık yorumu): get_document_
  // compliance dönüşü shift TAŞIMAZ.
  const metin = buildTebligatMetni(orgAdi, veliAdi, isim, eksikler, row.childId);
  // Bu modal her zaman TEK bir çocuk/veli hedefler (bkz. yukarı) — N=1.
  // Kişi adı taşımayan özet: "1 veli — Eksik Evrak Veli Tebligatı".
  const hedefOzeti = `1 veli — ${M.baslik}`;

  async function loglaVeYut(action: 'kopyalandi' | 'yazdirildi') {
    try {
      await logCommunication(orgId, 'tebligat', action, M.baslik, hedefOzeti, 1);
    } catch {
      toast.error(M.logHata);
    }
  }

  const kopyala = async () => {
    const basarili = await panoyaKopyala(metin, M.kopyalandi, M.kopyalanamadi);
    if (basarili) void loglaVeYut('kopyalandi');
  };

  const yazdir = () => {
    // G19 Görev 6 (A4/B7) — PDF olarak kaydet önerisi anlamlı bir ad taşır.
    belgeAdiylaYazdir(M.belgeAdi(isim));
    void loglaVeYut('yazdirildi');
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        {/* print:hidden burada elle eklenmişti (Dalga 3 Görev 14); G19 Görev 4
            itibarıyla dialog.tsx'in DialogContent'i VARSAYILAN olarak
            print:hidden ekliyor — varsayılan artık dialog.tsx'te, zararsız
            yineleme, dokunuş küçük kalsın diye kaldırılmadı. */}
        <DialogContent className="max-w-xl print:hidden">
          <DialogHeader>
            <DialogTitle>{M.baslik}</DialogTitle>
            <DialogDescription>{M.ogrenciEtiketi(isim)}</DialogDescription>
          </DialogHeader>

          <DialogBody className="flex flex-col gap-5">
            <div className="grid grid-cols-2 gap-4 rounded-2xl border border-natural-border-subtle bg-natural-cream/40 p-3.5 text-body">
              <div className="flex flex-col gap-1">
                <p className="text-caption font-semibold text-natural-text-muted">{M.veliAdEtiket}</p>
                <p className="text-natural-text">{veliAdi}</p>
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-caption font-semibold text-natural-text-muted">{M.veliTelEtiket}</p>
                <p className="flex items-center gap-1 text-natural-text">
                  <Phone size={12} className="text-natural-accent" aria-hidden />
                  {row.guardianPhone ?? M.belirtilmemis}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-caption font-semibold text-natural-text-muted">
                {M.eksikBaslik(eksikler.length)}
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {eksikler.map((d) => (
                  <div
                    key={d.docType}
                    className="flex items-start gap-2 rounded-xl border border-semantic-danger/20 bg-semantic-danger/5 p-2.5"
                  >
                    <XCircle size={14} className="mt-0.5 shrink-0 text-semantic-danger" aria-hidden />
                    <div>
                      <p className="text-body font-semibold text-natural-text">{d.etiket}</p>
                      {d.aciklama ? <p className="text-caption text-natural-text-muted">{d.aciklama}</p> : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <p className="text-caption font-semibold text-natural-text-muted">{M.taslakEtiket}</p>
              {/* G45 Faz 2 Görev 8 — `metin` (buildTebligatMetni, messages.ts)
                  artık her eksik belge satırında son teslim tarihini ve
                  (varsa) gecikme gün sayısını taşır; gün sayısı Görev 6'nın
                  gecikme.ts:gecikmeGunSayisi'nden okunur, BURADA yeniden
                  hesaplanmaz. `data-testid` testin bu içeriği doğrulayabilmesi
                  için EKLENDİ (önceden yoktu). */}
              <Textarea
                readOnly
                data-testid="tebligat-metin"
                value={metin}
                className="min-h-40 whitespace-pre-wrap font-mono text-caption"
              />
            </div>
          </DialogBody>

          <DialogFooter className="justify-between">
            <Button type="button" variant="secondary" onClick={yazdir}>
              <Printer size={13} aria-hidden /> {M.yazdirButon}
            </Button>
            <Button type="button" onClick={() => void kopyala()}>
              <Copy size={13} aria-hidden /> {M.kopyalaButon}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="hidden print:block" data-print-area>
        <TebligatYazisiPrint orgAdi={orgAdi} isim={isim} metin={metin} kampusEtiketi={kampusEtiketi} />
      </div>
    </>
  );
}

interface TebligatYazisiPrintProps {
  orgAdi: string;
  isim: string;
  metin: string;
  kampusEtiketi?: string;
}

// G45 Faz 3 Görev 12 (K-G45-11, E34) — dışa AÇILDI: evrak-ozet.tsx'in toplu
// tebligat düğmesi AYNI resmi-yazı sayfa düzenini (org başlığı + isim + metin
// gövdesi) öğrenci başına TEKRAR TEKRAR kullanır (metinler BİRLEŞTİRİLMEZ,
// her öğrenci kendi sayfasında) — evrak-matrisi.tsx'in `TebligatModal`ı AYNI
// dosyadan import etmesiyle AYNI kalıp (bileşenler arası paylaşım, cross-
// FEATURE değil).
export function TebligatYazisiPrint({ orgAdi, isim, metin, kampusEtiketi }: TebligatYazisiPrintProps) {
  const M = DOCUMENTS_METIN.modal;
  return (
    <div className="flex flex-col gap-4 p-10" data-print-yazi="serif">
      <YazdirmaAnteti okulAdi={orgAdi} belgeAdi={M.belgeAdi(isim)} kampusEtiketi={kampusEtiketi} />
      <p className="text-center text-caption text-natural-text-muted">{isim}</p>
      <p className="whitespace-pre-wrap text-body leading-relaxed">{metin}</p>
    </div>
  );
}
