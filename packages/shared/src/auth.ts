import { z } from 'zod';

// Ortak e-posta kalıbı — onboarding/settings şemaları da bunu kullanır (@shared/onboarding).
// Y7-7 (G5) — giriş, şifre sıfırlama ve hukuki onay şemaları giriş ekranlarıyla birlikte kalktı.
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Geçerli bir e-posta adresi girin'));
