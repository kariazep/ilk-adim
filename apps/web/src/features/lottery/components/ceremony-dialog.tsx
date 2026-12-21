import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Link } from 'react-router';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Badge } from '../../../components/ui/badge';
import { Label } from '../../../components/ui/label';
import { Input } from '../../../components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { toast } from '../../../components/ui/toast';
import { geriSayimBicimle } from '@shared/lottery-ceremony';
import { drawLottery, setStage, SALON_ENTROPY_METHODS, type SalonEntropyMethod, type DrawLotteryResult } from '../api';
import { LOTTERY_METIN, mapLotteryError } from '../messages';

// features/lottery/components/ceremony-dialog.tsx — G41 Kura v2 Görev 15
// (§5.3/§5.4, §6.1 "Töreni Başlat"). Görev kartı KONTROLÖR EKİ AYNEN:
// - beacon_erisilemedi'de "Yeniden Dene" + tören saatinden 10 dk sonra SALON
//   PANELİ (6 hane entropi + yöntem seçimi) — panel AÇILIRKEN
//   `set_stage('salon_girisi')` bu bileşen çağırır (sunucu KENDİLİĞİNDEN
//   yazmaz).
// - entry-kaybı (payload artık geçerli havuzla eşleşmiyor — `gecersiz_payload`,
//   motorun "korunum" ihlali) hatasında çıkış yolu anlatım kutusu: reschedule
//   → unlock → yeniden kilit (§5.6 kapısı `now()<ceremony_at` GEREKTİRDİĞİNDEN
//   saat genelde ÇOKTAN GEÇMİŞTİR — bu yüzden önce ERTELE, sonra KİLİDİ AÇ).
//   Düzeltme turu 1 (B3, kontrolör kararı) — `gecersiz_durum` bu kümeden
//   ÇIKARILDI: o kod §5.4 md.1'in GENEL durum-makinesi kapısıdır (ör. kura
//   zaten `drawn`/`approved`ken tekrar `draw` çağrılması) — entry-kaybıyla
//   İLGİSİZ senaryoları da kapsar, YANLIŞ bir "reschedule→unlock" yönlendirmesi
//   verirdi; artık `mapLotteryError`in genel toast'ına düşer.
//
// Idempotency-Key mutation-scope useRef (draw-confirm-dialog.tsx İLE AYNI
// ilke): başarısız/beacon denemeleri AYNI anahtarı taşır (EF yorumu — yalnız
// BAŞARILI yanıt önbelleğe alınır, "Yeniden Dene" GÜVENLİDİR); dialog kapanınca
// sıfırlanır.
const SALON_ESIK_MS = 10 * 60 * 1000;
const BEACON_RETRY_KODLARI = new Set(['beacon_erisilemedi', 'beacon_tutarsiz', 'beacon_suresi_dolmadi']);
const ENTRY_KAYBI_KODLARI = new Set(['gecersiz_payload']);

export interface CeremonyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  lotteryId: string;
  ceremonyAt: string | null;
  period: string;
  onDrawn: (result: DrawLotteryResult) => void;
  onEntryKaybiErtele: () => void;
  onEntryKaybiKilidiAc: () => void;
}

export function CeremonyDialog({
  open,
  onOpenChange,
  orgId,
  lotteryId,
  ceremonyAt,
  period,
  onDrawn,
  onEntryKaybiErtele,
  onEntryKaybiKilidiAc,
}: CeremonyDialogProps) {
  const { toreniBaslat } = LOTTERY_METIN.cekim.kilit;
  const idempotencyKeyRef = useRef<string | null>(null);
  const stageSetRef = useRef(false);
  const [lastErrorCode, setLastErrorCode] = useState<string | null>(null);
  const [salonOpen, setSalonOpen] = useState(false);
  const [entropy, setEntropy] = useState('');
  const [entropyMethod, setEntropyMethod] = useState<SalonEntropyMethod | ''>('');
  const [result, setResult] = useState<DrawLotteryResult | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [open]);

  const ceremonyAtMs = ceremonyAt ? new Date(ceremonyAt).getTime() : null;
  const torenSaatiGeldiMi = ceremonyAtMs !== null && now >= ceremonyAtMs;
  const salonEsigiGectiMi = ceremonyAtMs !== null && now >= ceremonyAtMs + SALON_ESIK_MS;

  // §5.3 md.3 + KONTROLÖR EKİ — beacon hatası VE eşik geçtiyse salon paneli
  // OTOMATİK açılır (kullanıcı gizli bir düğme aramaz).
  useEffect(() => {
    if (lastErrorCode && BEACON_RETRY_KODLARI.has(lastErrorCode) && salonEsigiGectiMi && !salonOpen) {
      setSalonOpen(true);
    }
  }, [lastErrorCode, salonEsigiGectiMi, salonOpen]);

  useEffect(() => {
    if (salonOpen && !stageSetRef.current) {
      stageSetRef.current = true;
      // Best-effort — başarısızlığı akışı KESMEMELİ (dosya başı yorumu).
      void setStage(orgId, lotteryId, 'salon_girisi').catch(() => {
        /* sessizce yut — kamuya açık evre göstergesi yalnız EKSTRA bir sinyal */
      });
    }
  }, [salonOpen, orgId, lotteryId]);

  const mutation = useMutation({
    mutationFn: (opts?: { salonEntropy?: string; salonEntropyMethod?: SalonEntropyMethod }) => {
      if (!idempotencyKeyRef.current) {
        idempotencyKeyRef.current = crypto.randomUUID();
      }
      return drawLottery(orgId, lotteryId, idempotencyKeyRef.current, opts);
    },
    onSuccess: (r) => {
      idempotencyKeyRef.current = null;
      setLastErrorCode(null);
      setResult(r);
      toast.success(toreniBaslat.basarili);
      onDrawn(r);
    },
    onError: (error) => {
      const code = error instanceof Error ? error.message : 'bilinmeyen';
      setLastErrorCode(code);
      toast.error(mapLotteryError(error));
    },
  });

  const kapaninca = () => {
    idempotencyKeyRef.current = null;
    stageSetRef.current = false;
    setLastErrorCode(null);
    setSalonOpen(false);
    setEntropy('');
    setEntropyMethod('');
    setResult(null);
  };

  const entryKaybi = lastErrorCode !== null && ENTRY_KAYBI_KODLARI.has(lastErrorCode);

  // Dialog KAPANIRKEN tek kapı — Radix'in kendi onOpenChange'i (ESC/overlay
  // tıklama/DialogClose) VE entry-kaybı kısayol düğmeleri (aşağıda) AYNI
  // fonksiyonu çağırır. `open` prop'u FALSE olsa da bu React bileşeni
  // UNMOUNT OLMAZ (activeLottery tanımlı kaldığı sürece routes/lottery/
  // draw.tsx onu YAŞATIR, yalnız Radix'in portal İÇERİĞİ gizlenir) — bu
  // yüzden `kapaninca()` HER kapanışta AÇIKÇA çağrılmalı, aksi halde bir
  // sonraki açılışta ESKİ hata/salon/sonuç durumu SIZAR (kısayol
  // düğmelerinin DOĞRUDAN `onOpenChange(false)` çağırması bu temizliği
  // ATLARDI — düzeltildi).
  const kapat = (next: boolean) => {
    if (!next) kapaninca();
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={kapat}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{toreniBaslat.baslik}</DialogTitle>
          {result || entryKaybi ? null : <DialogDescription>{toreniBaslat.aciklama}</DialogDescription>}
        </DialogHeader>

        {result ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              <Badge tone="success">
                {LOTTERY_METIN.cekim.sonucOzeti.asil}: {result.placed}
              </Badge>
              <Badge tone="warning">
                {LOTTERY_METIN.cekim.sonucOzeti.yedek}: {result.reserve}
              </Badge>
              <Badge tone="neutral">
                {LOTTERY_METIN.cekim.sonucOzeti.listedeBekleyen}: {result.waitlisted}
              </Badge>
            </div>
            <dl className="grid grid-cols-1 gap-3 text-body text-natural-text sm:grid-cols-2">
              <div>
                <dt className="text-caption text-natural-text-muted">{LOTTERY_METIN.cekim.sonucOzeti.sonucHash}</dt>
                <dd className="break-all font-mono text-caption">{result.resultHash}</dd>
              </div>
              <div>
                <dt className="text-caption text-natural-text-muted">{LOTTERY_METIN.cekim.sonucOzeti.atamaHash}</dt>
                <dd className="break-all font-mono text-caption">{result.assignmentHash}</dd>
              </div>
            </dl>
          </div>
        ) : entryKaybi ? (
          <div className="flex flex-col gap-3 rounded-lg border border-semantic-warning/30 bg-semantic-warning-bg p-4">
            <p className="text-body font-semibold text-semantic-warning">{toreniBaslat.entryKaybi.baslik}</p>
            <p className="text-body text-natural-text">{toreniBaslat.entryKaybi.aciklama}</p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  kapat(false);
                  onEntryKaybiErtele();
                }}
              >
                {toreniBaslat.entryKaybi.erteleyeGit}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  kapat(false);
                  onEntryKaybiKilidiAc();
                }}
              >
                {toreniBaslat.entryKaybi.kilidiAcaGit}
              </Button>
            </div>
          </div>
        ) : salonOpen ? (
          <div className="flex flex-col gap-4">
            <p className="text-body font-semibold text-natural-text">{toreniBaslat.salonPaneli.baslik}</p>
            <p className="text-body text-natural-text-secondary">{toreniBaslat.salonPaneli.aciklama}</p>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="kura-salon-entropi">{toreniBaslat.salonPaneli.entropi.etiket}</Label>
              <Input
                id="kura-salon-entropi"
                inputMode="numeric"
                value={entropy}
                onChange={(e) => setEntropy(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
              />
              <p className="text-caption text-natural-text-muted">{toreniBaslat.salonPaneli.entropiAciklama}</p>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="kura-salon-yontem">{toreniBaslat.salonPaneli.yontem.etiket}</Label>
              <Select value={entropyMethod} onValueChange={(v) => setEntropyMethod(v as SalonEntropyMethod)}>
                <SelectTrigger id="kura-salon-yontem" aria-label={toreniBaslat.salonPaneli.yontem.etiket}>
                  <SelectValue placeholder={toreniBaslat.salonPaneli.yontem.etiket} />
                </SelectTrigger>
                <SelectContent>
                  {SALON_ENTROPY_METHODS.map((m) => (
                    <SelectItem key={m} value={m}>
                      {toreniBaslat.salonPaneli.yontemSecenekleri[m]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        ) : !torenSaatiGeldiMi ? (
          <p className="text-body text-semantic-warning">
            {toreniBaslat.kalanSure(geriSayimBicimle((ceremonyAtMs ?? now) - now))}
          </p>
        ) : null}

        <DialogFooter>
          {result ? (
            <>
              <DialogClose asChild>
                <Button variant="secondary">{LOTTERY_METIN.cekim.dogrula.kapat}</Button>
              </DialogClose>
              <Button asChild>
                <Link to={`/lottery/results?period=${period}&kuraId=${lotteryId}`}>{toreniBaslat.sonuclaraGit}</Link>
              </Button>
            </>
          ) : entryKaybi ? (
            <DialogClose asChild>
              <Button variant="secondary">{LOTTERY_METIN.cekim.dogrula.kapat}</Button>
            </DialogClose>
          ) : salonOpen ? (
            <>
              <DialogClose asChild>
                <Button variant="secondary">{LOTTERY_METIN.ortak.vazgec}</Button>
              </DialogClose>
              <Button
                disabled={entropy.length !== 6 || entropyMethod === ''}
                loading={mutation.isPending}
                onClick={() =>
                  mutation.mutate({ salonEntropy: entropy, salonEntropyMethod: entropyMethod as SalonEntropyMethod })
                }
              >
                {toreniBaslat.salonPaneli.devamEt}
              </Button>
            </>
          ) : (
            <>
              <DialogClose asChild>
                <Button variant="secondary">{LOTTERY_METIN.ortak.vazgec}</Button>
              </DialogClose>
              {/* Düzeltme turu 1 (B6-i, kontrolör kararı) — SERT disabled
                  KALDIRILDI (draw.tsx'in dış tetikleyici düğmesiyle AYNI
                  ilke, yukarı bkz.): saat gelmeden de tıklanabilir, yukarıdaki
                  uyarı metni GÖRÜNÜR kalır; sunucu erken denemeyi kendi
                  `toren_saati_gelmedi` (409) kapısıyla reddeder. */}
              <Button loading={mutation.isPending} onClick={() => mutation.mutate(undefined)}>
                {lastErrorCode && BEACON_RETRY_KODLARI.has(lastErrorCode) ? toreniBaslat.yenidenDene : toreniBaslat.onayla}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
