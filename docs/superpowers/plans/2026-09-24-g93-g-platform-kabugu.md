# G93-G — Platform yönetimi kabuğu (`/admin`): kırılım eşiği `lg`, topbar düzeni, sekme/`scope`/atlama bağlantısı paritesi — Uygulama Planı

> **For agentic workers:** Yürütme yöntemi SABİT: `fable-opus-sonnet`, tek koşu (tek Sonnet yeterli; Opus ikiye bölmez). Sonnet `npm run build` KOŞMAZ; `npx tsc --noEmit` + hedefli `npx vitest run`. Commit Fable'ındır. **Ön koşul:** Dalga A, B, E commit'lenmiş (kurallar oradan taşınır).

**Hedef:** Okul kabuğuna (Dalga A/B/E) uygulanan kalıpları platform kabuğuna taşımak: kalıcı nav `lg`, tablet Sheet, topbar kırılmaz, atlama bağlantısı (E'de eklendi — doğrulanır), `AdminTablo`'nun `VeriTablosu` ile paritesi (kart eşiği `md`), `/admin/*` sayfa açıklamaları ("siz"/hitapsız — D-2'de yapıldı, doğrulanır).

**Spec:** §3 Dalga G. **Kapsam:** `apps/web/src/components/layout/admin-shell.tsx` (`:72` `md:min-h-0`→`lg:min-h-0`, `:264` `hidden … md:block`→`lg:block`, `:275` hamburger `md:hidden`→`lg:hidden`, topbar sağ blok `gap-2 sm:gap-4`, ad `hidden sm:inline`, ⌘K rozeti `hidden lg:inline`), `apps/web/src/components/layout/admin-nav-items.ts` (dokunulmaz — yalnız okunur), `apps/web/src/features/platform-admin/components/admin-tablo.tsx` (→ `VeriTablosu`'nu sarar: `AdminTablo` = `VeriTablosu` + `esik="md"`; `AdminKart` = `VeriKarti`; dış API aynı; `tests/features/admin-tablo.test.tsx` beklentileri `hidden md:block` sınıfından "kanca false → tablo, true → kart" sözleşmesine güncellenir — jsdom'da tablo; kart testi ayrı dosya), `apps/web/tests/components/admin-shell.test.tsx`, `apps/web/tests/features/admin-tablo.test.tsx`, `apps/web/tests/features/admin-tablo-kart.test.tsx` (yeni), `apps/web/tests/routes/admin-*.test.tsx` (yalnız `hidden md:block`/`md:hidden` yorumuna dayanan eşleşmeler — "tablo+kart aynı anda DOM'da" varsayımı kalkar; `within(table)` daraltmaları kalabilir).

## Kabul Ölçütleri

1. `admin-shell.tsx`'te `md:block|md:hidden|md:min-h-0` (yorum dışı) → 0; `lg:` karşılıkları var; `admin-shell.test.tsx` yeşil.
2. `AdminTablo` `VeriTablosu`'nu sarar; platform route testleri (`tests/routes/admin-*.test.tsx`) değişmeden ya da yalnız "aynı anda DOM'da" varsayımı kaldırılarak yeşil; kart testi yeşil.
3. Atlama bağlantısı `/admin`'de (E'de eklendi) test yeşil.
4. `tsc` 0; design-guard yeşil.
5. **Fable kapısı:** build/lint/vitest; `ui:tara` platform rolüyle (fikstür: `e2e/helpers/kurulum.ts` `platformYetkilisiKur` MFA'lı — betik platform girişini desteklemiyorsa Fable MCP tarayıcısıyla `/admin`, `/admin/organizations`, `/admin/requests` 375/768/1280 ölçer): 768'de taşma 0, 375'te tablo yok.
