import { forwardRef } from 'react';
import type * as React from 'react';
import { Badge, type BadgeTone } from './badge';
import { UI_METIN } from './messages';

// teknik-mimari.md §9.3/§9.4 — ConsentBadge (REVİZYON 2026-08-02: "foto-rıza
// göstergesi — listelerde KVKK'nın yüzü"). Rıza bir DURUMDUR (kimlik DEĞİL —
// §9.4 md.7 kategori-kimlik ilkesi), bu yüzden
// Badge'i (semantic tone) TÜKETİR, yeni stil İCAT ETMEZ.
//
// Üç durum (brief AYNEN, task-8-brief "Interfaces"): granted=true → 'Rıza
// var' (success) · granted=false + revokedAt DOLU → 'Geri çekildi'
// (warning) · granted=false + revokedAt null → 'Rıza yok' (danger, hiç
// verilmemiş). `granted`/`revokedAt` iki AYRI prop (tek bir "status" enum'u
// DEĞİL) — çağıranın (features/privacy/api.ts consentStatusFor VEYA
// children listesinin ham `photo_consent` boole'u) elindeki veriyle
// DOĞRUDAN eşleşir, ekstra bir eşleme adımı gerekmez.
export type ConsentBadgeState = 'granted' | 'revoked' | 'none';

// G113 T12 — etiketler `UI_METIN.riza`dan gelir (components/ui arayüz metni taşımaz); dışa aktarım adı ve tipi aynen
// (rota testleri `.granted` / `.revoked` / `.none` okur).
export const CONSENT_BADGE_LABEL: Record<ConsentBadgeState, string> = UI_METIN.riza;

const CONSENT_BADGE_TONE: Record<ConsentBadgeState, BadgeTone> = {
  granted: 'success',
  revoked: 'warning',
  none: 'danger',
};

export function consentBadgeState(granted: boolean, revokedAt: string | null): ConsentBadgeState {
  if (granted) return 'granted';
  if (revokedAt) return 'revoked';
  return 'none';
}

export interface ConsentBadgeProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'children'> {
  granted: boolean;
  revokedAt: string | null;
}

export const ConsentBadge = forwardRef<HTMLSpanElement, ConsentBadgeProps>(
  ({ granted, revokedAt, ...props }, ref) => {
    const state = consentBadgeState(granted, revokedAt);
    return (
      <Badge ref={ref} tone={CONSENT_BADGE_TONE[state]} {...props}>
        {CONSENT_BADGE_LABEL[state]}
      </Badge>
    );
  },
);
ConsentBadge.displayName = 'ConsentBadge';
