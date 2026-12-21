import { describe, it, expect } from 'vitest';
import * as auth from '@shared/auth';
import { emailSchema } from '@shared/auth';

// Y7-7 (G5) — `@shared/auth` yalnız `emailSchema`yı taşır; giriş / şifre sıfırlama şemalarının testleri onlarla
// birlikte kalktı, e-posta kalıbının iki iddiası `emailSchema` üzerinde korunur.
describe('@shared/auth şemaları', () => {
  it('yalnız emailSchema dışa aktarılır', () => {
    expect(Object.keys(auth)).toEqual(['emailSchema']);
  });

  it('emailSchema: geçerli girdi geçer, e-posta küçük harfe çevrilir', () => {
    const r = emailSchema.safeParse('Aa@Okul.COM');
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toBe('aa@okul.com');
  });

  it('emailSchema: bozuk e-posta Türkçe mesajla düşer', () => {
    const r = emailSchema.safeParse('bozuk');
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir e-posta adresi girin');
  });
});
