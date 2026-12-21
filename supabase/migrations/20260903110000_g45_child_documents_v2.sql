-- G45 Faz 1 Görev 2 — child_documents dört durumlu yaşam döngüsü + katalog
-- bağı + children.special_education (spec K-G45-7, E1, E6, KK2, KK3).
--
-- GERİ ALMA (rollback):
--   alter table public.child_documents drop constraint child_documents_catalog_fk;
--   alter table public.child_documents
--     add constraint child_documents_doc_type_check check (doc_type in (
--       'anne-foto','baba-foto','ucuncu-kisi-teslim','asi-karti',
--       'veli-sozlesmesi','acil-durum-formu','ogrenci-bilgi-formu','kvkk-onayi',
--       'ram-heyet-raporu'));
--   -- M2 inceleme düzeltmesi (final bütün-dal incelemesi): bu yorumun önceki
--   -- hâli sekiz-slug listesinde 'ram-heyet-raporu'yu UNUTMUŞTU — RAM kaydı
--   -- olan bir org'da bu rollback'i AYNEN çalıştırmak 23514 (CHECK ihlali)
--   -- ile düşerdi. Liste artık dokuzuncu türü de kapsar (yalnız bu YORUM
--   -- satırı değişti — migration'ın çalışan SQL'i AYNEN kaldı).
--   alter table public.child_documents
--     drop constraint child_documents_durum_check,
--     drop constraint child_documents_not_check,
--     drop constraint child_documents_not_uzunluk_check,
--     drop constraint child_documents_donem_check,
--     drop column durum, drop column teslim_tarihi, drop column son_tarih,
--     drop column not_metni, drop column donem, drop column onaylayan,
--     drop column onay_tarihi;
--   alter table public.children drop column special_education;
--
-- KK3: is_submitted DÜŞÜRÜLMEZ — set_child_document v2 (Görev 3) onu durumdan
-- türetip senkron tutar; Edge Function finalize'ı ve 31 mevcut pgTAP assert'i
-- böylece kırılmaz. Kolonun düşürülmesi ayrı bir temizlik kartına devredildi.

alter table public.child_documents
  add column durum         text not null default 'bekleniyor',
  add column teslim_tarihi date,
  add column son_tarih     date,
  add column not_metni     text,
  add column donem         text,
  add column onaylayan     uuid references auth.users(id),
  add column onay_tarihi   timestamptz;

-- Mevcut satırların durumu is_submitted'dan türetilir (geriye dönük tutarlılık).
update public.child_documents set durum = 'teslim_edildi' where is_submitted;

alter table public.child_documents
  add constraint child_documents_durum_check
    check (durum is not null and durum in
      ('bekleniyor', 'teslim_edildi', 'onaylandi', 'duzeltme_istendi')),
  add constraint child_documents_not_check
    check (
      durum <> 'duzeltme_istendi'
      or (not_metni is not null and length(btrim(not_metni)) > 0)
    ),
  add constraint child_documents_not_uzunluk_check
    check (not_metni is null or length(not_metni) <= 500),
  add constraint child_documents_donem_check
    check (donem is null or donem ~ '^\d{4}-\d{4}$');

-- E1/KK2: sabit sekiz-slug CHECK'i kalkar, yerini katalog FK'si alır.
-- Katalog satırları Görev 1'in trigger'ı ve backfill'i ile ZATEN dolu.
alter table public.child_documents drop constraint child_documents_doc_type_check;

alter table public.child_documents
  add constraint child_documents_catalog_fk
    foreign key (organization_id, doc_type)
    references public.document_catalog (organization_id, doc_type)
    on delete restrict;

-- ── children.special_education (E6) ─────────────────────────────────
alter table public.children
  add column special_education boolean not null default false;

-- KK8: backfill YALNIZ applications üzerinden; child_health_profiles'ın
-- serbest metnine BAKILMAZ.
update public.children c
set special_education = true
from public.applications a
where a.child_id = c.id
  and a.organization_id = c.organization_id
  and a.special_education;
