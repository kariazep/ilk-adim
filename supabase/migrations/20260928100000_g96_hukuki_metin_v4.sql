-- G96 Koşu E — okul düzeyi KVKK aydınlatma metni v4.0-2026-09: Yardım
-- Merkezi'ne ve Gemma modeline geçiş hukuki metne işlenir. Kaynak: docs/
-- superpowers/plans/2026-09-28-g96-yardim-merkezi.md §8 (Koşu E) — onay
-- kaydı §0 (kullanıcı, 2026-09-28): plan onayı "Onayla, Koşu A'yı başlat",
-- okul aydınlatma metni v4 zamanlaması "Şimdi, bu işle birlikte" (yan etki
-- bildirildi: tüm velilerin kvkk_aydinlatma onayı "Güncellenmeli" durumuna
-- düşer).
--
-- NEDEN: Yardım Merkezi (G96) devreye girince Google'ın Gemini API
-- üzerinden sunduğu Gemma yapay zekâ modeli artık iki amaçla kullanılıyor
-- — (1) personelin talebiyle taslak metin üretimi (önceden tek amaçtı) ve
-- (2) okul personelinin ve velilerin uygulama kullanımına ilişkin
-- sorularının yanıtlanması (Yardım Merkezi). Okulun KVKK aydınlatma metni
-- (kvkk_aydinlatma) bu ikinci amacı ve sağlayıcının güncel adını
-- (Google Gemini → Google/Gemma) yansıtacak şekilde güncellenir.
--
-- ⚠ ÇERÇEVE: bu metinler mevzuat aktarımına dayalı EN İYİ ÇABA ürünüdür,
-- HUKUKİ TAVSİYE DEĞİLDİR — yayın öncesi hukukçu incelemesi ÖNERİLİR.
--
-- KAPSAM (plan §8 E1 + G97 Koşu C bulgu 12): yalnız `kvkk_aydinlatma`
-- dalında ÜÇ metin değişikliği — (1) "Yapay zekâ ile özet" satırı, (2)
-- "Aktarım ve Altyapı Sağlayıcıları" bölümündeki Google Gemini maddesi,
-- (3) G97 (bulgu 12, kullanıcı onayı 2026-09-29 "Şimdi düzelt"): eski
-- Sentry/Netgsm birleşik maddesi ikiye bölündü — Sentry etkin (Avrupa
-- Birliği içinde, sınırlı ve teknik nitelikte hata kayıtları işler),
-- Netgsm etkin değil (teknik olarak entegre ama bugün itibarıyla AKTİF
-- DEĞİL) olarak yazılır. Neden: Sentry canlıda etkin — deploy
-- `VITE_SENTRY_DSN` ile build alır (.github/workflows/saas-deploy.yml),
-- bölge Avrupa Birliği (.de.sentry.io), apps/web/src/lib/sentry.ts
-- `sendDefaultPii: false` + `beforeSend` redaksiyonu taşır; platform
-- aydınlatma metni aynı anlatımı zaten taşıyordu. Metin henüz
-- yayınlanmadığı için (origin/dev'e gönderilmedi, prod'a uygulanmadı)
-- dosya YERİNDE düzeltildi, sürüm etiketi v4.0-2026-09 DEĞİŞMEDİ. Bunların
-- yanında etiket/koruma güncellemesi de yapılır. `health_data` ve `photo`
-- dalları v3 ile BİREBİR (metin ve etiket DEĞİŞMEDİ) — yalnız v4
-- fonksiyonunun bir PARÇASI olarak yeniden yazılırlar (idempotens/guard
-- mantığı v3'ten kopyalanır).
--
-- GERİ ALMA (ters sırada):
--   -- admin_create_organization: 20260920100000_g70_platform_sertlestirme_
--   -- crud.sql:693-797 gövdesiyle (upgrade_legal_texts_v3 çağrılı, mfa_gerekli
--   -- bloğu AYNI) `create or replace` ile geri yüklenir, ardından AYNI
--   -- dosyanın 1101-1102 ACL çifti yeniden basılır:
--   --
--   --   create or replace function public.admin_create_organization(p jsonb)
--   --   returns jsonb
--   --   language plpgsql
--   --   security definer
--   --   set search_path = public
--   --   as $$
--   --   declare
--   --     v_name text;
--   --     v_city text;
--   --     v_phone text;
--   --     v_address text;
--   --     v_plan text;
--   --     v_period_end timestamptz;
--   --     v_status text;
--   --     v_owner_email text;
--   --     v_org_id uuid;
--   --     v_slug text;
--   --     v_user uuid;
--   --   begin
--   --     if coalesce((select pr.is_platform_admin from profiles pr where pr.id = auth.uid()), false) <> true then
--   --       raise exception 'yetkisiz';
--   --     end if;
--   --     if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
--   --       raise exception 'mfa_gerekli';
--   --     end if;
--   --     if p is null then
--   --       raise exception 'gecersiz_girdi';
--   --     end if;
--   --     v_name := trim(coalesce(p->>'name', ''));
--   --     v_city := trim(coalesce(p->>'city', ''));
--   --     v_phone := nullif(trim(coalesce(p->>'phone', '')), '');
--   --     v_address := nullif(trim(coalesce(p->>'address', '')), '');
--   --     v_plan := p->>'plan_code';
--   --     v_owner_email := lower(trim(coalesce(p->>'owner_email', '')));
--   --     if char_length(v_name) < 3 or v_city = '' then
--   --       raise exception 'gecersiz_girdi';
--   --     end if;
--   --     if v_owner_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
--   --       raise exception 'gecersiz_girdi';
--   --     end if;
--   --     if v_plan is null or not exists (select 1 from plans where code = v_plan and is_active) then
--   --       raise exception 'gecersiz_girdi';
--   --     end if;
--   --     if v_plan = 'trial' then
--   --       v_period_end := now() + interval '14 days';
--   --       v_status := 'trialing';
--   --     else
--   --       begin
--   --         v_period_end := nullif(p->>'period_end', '')::timestamptz;
--   --       exception when invalid_text_representation or invalid_datetime_format
--   --         or datetime_field_overflow or numeric_value_out_of_range then
--   --         raise exception 'gecersiz_girdi';
--   --       end;
--   --       if v_period_end is null or v_period_end <= now() then
--   --         raise exception 'gecersiz_girdi';
--   --       end if;
--   --       v_status := 'active';
--   --     end if;
--   --     select id into v_user from auth.users where lower(email) = v_owner_email limit 1;
--   --     if v_user is null then
--   --       raise exception 'bulunamadi';
--   --     end if;
--   --     if exists (select 1 from organization_members where user_id = v_user and status = 'active') then
--   --       raise exception 'zaten_uye';
--   --     end if;
--   --     v_slug := public.generate_org_slug(v_name);
--   --     insert into organizations (name, slug, city, phone, address)
--   --     values (v_name, v_slug, v_city, v_phone, v_address)
--   --     returning id into v_org_id;
--   --     perform public.upgrade_legal_texts_v3(v_org_id, auth.uid());
--   --     insert into subscriptions (organization_id, plan_code, status, current_period_end)
--   --     values (v_org_id, v_plan, v_status, v_period_end);
--   --     insert into organization_members (organization_id, user_id, role, status, invited_by)
--   --     values (v_org_id, v_user, 'owner', 'active', auth.uid());
--   --     insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
--   --     values (v_org_id, auth.uid(), 'org.created', 'organization', v_org_id,
--   --             jsonb_build_object('plan_code', v_plan));
--   --     return jsonb_build_object('organization_id', v_org_id, 'slug', v_slug);
--   --   end;
--   --   $$;
--   --
--   --   revoke all on function public.admin_create_organization(jsonb) from public, anon, authenticated;
--   --   grant execute on function public.admin_create_organization(jsonb) to authenticated;
--   --
--   -- create_organization_with_setup: 20260923110000_g78_onboarding_
--   -- organization_settings.sql:126'daki (upgrade_legal_texts_v3 çağrılı)
--   -- gövdeyle `create or replace` ile geri yüklenir, ardından AYNI dosyanın
--   -- 237-238 ACL çifti yeniden basılır (gövde bu dosyada TEKRAR BASILMAZ —
--   -- hacim; kaynak dosyada AYNEN durur, "TEK fark" bu migrasyonun Bölüm
--   -- 3'ündeki v4 çağrısının v3'e dönmesidir).
--   --
--   delete from legal_texts where surum = 'v4.0-2026-09';
--   drop function if exists public.upgrade_legal_texts_v4(uuid, uuid);
--   -- supabase/tests/database/135_g96_hukuki_metin_v4.sql silinir.
--   -- supabase/tests/database/79_g29_varsayilan_hukuki_metinler.sql (assert 26),
--   -- 85_g31_hukuki_metin_v2.sql (assert 35), 102_g45_hukuki_metin_v3.sql
--   -- (assert 12) taze-org kvkk_aydinlatma beklentileri v3.0-2026-09'a geri
--   -- alınır; supabase/seed.sql (satır ~185, ~635, yorumlar) v3.0-2026-09 /
--   -- upgrade_legal_texts_v3'e geri alınır.

-- ════════════════════════════════════════════════════════════════════
-- Bölüm 1 — yardımcı fonksiyon (tek doğru kaynak). Gövde kaynağı:
-- 20260904100000_g45_hukuki_metin_v3.sql'deki `upgrade_legal_texts_v3`;
-- farklar YALNIZ `kvkk_aydinlatma` dalında (plan §8 E1 tablosu): etiket
-- v4.0-2026-09, koruma kümesine v3.0-2026-09 eklendi, iki metin
-- değişikliği (Gemma/Yardım Merkezi). `health_data` ve `photo` dalları
-- v3 ile BİREBİR (metin ve etiket DEĞİŞMEDİ).
-- ════════════════════════════════════════════════════════════════════
create or replace function public.upgrade_legal_texts_v4(p_org uuid, p_created_by uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_eklenen int := 0;
  v_delta int;
  v_aktif_surum text;
begin
  if p_org is null or p_created_by is null then
    return 0;
  end if;

  -- kvkk_aydinlatma ──────────────────────────────────────────────────
  select lt.surum into v_aktif_surum
    from legal_texts lt
   where lt.organization_id = p_org and lt.consent_type = 'kvkk_aydinlatma'
   order by lt.yayinlandi_at desc, lt.id desc
   limit 1;

  insert into legal_texts (organization_id, consent_type, surum, icerik, created_by)
  select p_org, 'kvkk_aydinlatma', 'v4.0-2026-09', $metin$Kişisel Verilerin Korunması Hakkında Aydınlatma Metni

Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu'nun ("KVKK") 10'uncu maddesi ve Aydınlatma Yükümlülüğünün Yerine Getirilmesinde Uyulacak Usul ve Esaslar Hakkında Tebliğ uyarınca, okulumuzun veri sorumlusu sıfatıyla işlediği kişisel verileriniz hakkında sizi bilgilendirmek amacıyla hazırlanmıştır.

Veri Sorumlusu: Bu bilgilendirme metnini size sunan okuldur; okulun adı, adresi ve iletişim bilgileri bu ekranın üst kısmında ayrıca gösterilir. Okulumuz, kişisel verilerinizin işlenme amaçlarını ve araçlarını belirleyen taraftır.

Bu metin hem çocuğunuzun hem de sizin (veli/yasal temsilci) kişisel verilerinizi kapsar; aşağıdaki her bölümde hangi verinin, hangi amaçla, hangi yöntemle ve hangi hukuki sebeple işlendiği ayrı ayrı belirtilir.

KAYIT VE KABUL
Hangi veriler: Çocuğunuzun adı, soyadı, doğum tarihi, cinsiyeti, T.C. kimlik numarası (yalnız istenirse, opsiyoneldir), sınıf/şube bilgisi, kayıt durumu; sizin ve varsa diğer velilerin/vasilerin adı, soyadı, telefonu, e-postası, yakınlık dereceniz; acil durumda ulaşılacak kişilerin adı, yakınlığı, telefonu ve teslim alma yetkisi; kayıt evrakının tür bazında teslim durumu, teslim tarihi, son teslim tarihi ve varsa okul idaresinin düzeltme notu; çocuğunuzun özel eğitim ihtiyacı bulunup bulunmadığı beyanı (yalnız RAM raporunun istenip istenmeyeceğini belirlemek için).
Toplama yöntemi: Kayıt formu, görüşme ve okula teslim edilen belgeler yoluyla, otomatik olmayan yolla. Okulunuz tercih ederse, teslim ettiğiniz belgelerin taranmış bir kopyası da saklanabilir; hangi belgelerde bunun yapılacağını okul belirler ve aşı kartı ile RAM raporu için ayrıca açık rızanız aranır (aşağıdaki "Sağlık Bilgileri" bölümüne bakınız).
Amaç: Kaydınızın yapılması, sınıf atamasının gerçekleştirilmesi, acil durumlarda hızlı iletişim kurulması, kayıt evrakının takibi ve eksik evrakın size hatırlatılması.
Hukuki sebep: KVKK m.5/2-(c) sözleşmenin kurulması/ifasıyla doğrudan ilgili olması (okul-veli kayıt ilişkisi) ve m.5/2-(ç) hukuki yükümlülük (eğitim mevzuatının kayıt/evrak gereklilikleri).

ÖN KAYIT BAŞVURUSU (KİMLİKSİZ)
Hangi veriler: Çocuğunuzun adı, soyadı, doğum tarihi, cinsiyeti, T.C. kimlik numarası (opsiyonel); adınız, telefonunuz, e-postanız; kardeşinin okulda olması/okul personeli çocuğu olması/şehit-gazi yakını olması/engellilik durumu gibi öncelik BEYANINIZ (bu beyan tek başına otomatik bir karar üretmez, personel değerlendirir); paylaşmak isterseniz sağlık/özel durum bilgileriniz (ayrı açık rıza ile — aşağıdaki "Sağlık Bilgileri" bölümüne bakınız); başvuru sırasındaki IP adresiniz (otomatik başvuruların önlenmesi amacıyla).
Toplama yöntemi: Herkese açık, hesap gerektirmeyen bir web formuyla, otomatik olmayan yolla (yalnız IP adresi ve bot-koruması sinyalleri otomatik elde edilir).
Amaç: Kayıt/kura başvuru sürecinin başlatılması ve değerlendirilmesi, otomatik/istenmeyen başvuruların engellenmesi.
Hukuki sebep: KVKK m.5/2-(c) bir sözleşmenin KURULMASIYLA doğrudan ilgili olması (başvuru, olası bir kayıt ilişkisinin ön adımıdır); IP adresi için ayrıca m.5/2-(f) meşru menfaat (sistem güvenliği).
Saklama süresi: Başvurunuz, okulun ayarladığı süre boyunca (varsayılan: 1 ay) saklanır, sonunda otomatik silinir.

YOKLAMA VE DEVAMSIZLIK
Hangi veriler: Günlük geldi/gelmedi/geç geldi/izinli durumu, geliş-gidiş saatleri, teslim alan kişi, mazeret bildirimleri (tarih aralığı, tür, açıklama, varsa belge).
Toplama yöntemi: Personel tarafından günlük olarak veya sizin mazeret bildirimizle, otomatik olmayan yolla.
Amaç: Devamın takibi, güvenli teslimin sağlanması.
Hukuki sebep: KVKK m.5/2-(c) sözleşmenin ifası ve m.5/2-(ç) hukuki yükümlülük (eğitim mevzuatının devam takibi gerekliliği).

GÜNLÜK RAPOR VE GELİŞİM
Hangi veriler: Günlük ruh hali, beslenme, uyku, tuvalet takibi notları; öğretmen gözlem notları; dönemsel gelişim değerlendirmesi.
Toplama yöntemi: Öğretmen tarafından günlük/dönemsel olarak, otomatik olmayan yolla.
Amaç: Çocuğunuzun günlük durumu ve gelişimi hakkında sizinle iletişim.
Hukuki sebep: KVKK m.5/2-(c) sözleşmenin ifası.
Yapay zekâ ile özet: Bu notlardan, çocuğunuzun adı ve sayısal/toplu istatistikler kullanılarak (ham gözlem notu veya sağlık bilgisi OLMADAN) Google'ın Gemma yapay zekâ modeli yardımıyla bir özet üretilebilir — ayrıntı için "Aktarım ve Altyapı Sağlayıcıları" bölümüne bakınız.

SAĞLIK BİLGİLERİ (ÖZEL NİTELİKLİ VERİ)
Hangi veriler: Kan grubu, alerjiler, kronik hastalıklar, düzenli kullanılan ilaçlar, diyet notu, acil durum protokolü, verilen ilaç kayıtları; ayrıca — yalnız okulunuz bu seçeneği açtıysa ve siz açık rıza verdiyseniz — çocuğunuzun aşı kartının ve varsa RAM (Rehberlik ve Araştırma Merkezi) özel eğitim değerlendirme kurulu raporunun taranmış kopyası ile bu belgelerin içerdiği bilgiler.
Toplama yöntemi: Sizin doldurduğunuz form veya personelle görüşme yoluyla, otomatik olmayan yolla — YALNIZCA ayrıca vereceğiniz açık rıza ile. Aşı kartı ve RAM raporunun taranmış kopyası, yalnız açık rıza verdiyseniz saklanır; rıza vermezseniz belgeyi okula elden teslim etmeniz yeterlidir ve sistemde yalnızca "teslim edildi" işareti tutulur.
Amaç: Okuldaki sağlık ve güvenliğin sağlanması, acil durumda doğru müdahale, beslenme planının uyarlanması.
Hukuki sebep: KVKK m.6/3-(a) açık rızanız. Rıza vermezseniz bu bilgiler toplanmaz; okulun acil durumdaki müdahale imkânı bu ölçüde sınırlı kalabilir. KVKK m.6/4 uyarınca, Kişisel Verileri Koruma Kurulunun 2018/10 sayılı kararında belirlediği yeterli önlemler (erişim yetkilendirmesi, şifreli saklama, işlem kayıtları vb.) bu veriler için uygulanır.
Kimlerle paylaşılır: Yalnızca çocuğunuzun öğretmeni ve ilgili okul personeli ile; hiçbir üçüncü tarafla paylaşılmaz.
Erişim kaydı: Bu bilgilere kimin ne zaman eriştiği ayrıca kaydedilir (bkz. "Sistem Güvenliği" bölümü).

FOTOĞRAF VE GÜNLÜK BÜLTEN
Hangi veriler: Okul içi etkinlik ve günlük rapor fotoğrafları, profil fotoğrafı; sınıf/okul geneli günlük bülten metni ve fotoğrafları; bülteni okuma kaydınız.
Toplama yöntemi: Personel tarafından çekilir/yazılır, otomatik olmayan yolla; bülteni açtığınızda okuma kaydı sistem tarafından OTOMATİK tutulur.
Amaç: Etkinliklerin sizinle görsel paylaşımı, günlük bilgilendirme, bilgilendirmenin ulaştığının izlenmesi.
Hukuki sebep: Fotoğraf için KVKK m.5/1 uyarınca ayrıca vereceğiniz açık rıza (geri çekilebilir). Bülten metni/okuma kaydı için m.5/2-(c) sözleşmenin ifası ve m.5/2-(f) meşru menfaat.
Kimlerle paylaşılır: Fotoğraflar yalnız ilgili veli ve okul personelinin eriştiği kapalı sistemde gösterilir; herkese açık ortamda paylaşılmaz.

AİDAT VE DEKONT
Hangi veriler: Fatura tutarı/durumu, tahsilat kaydı, yüklediğiniz banka dekontu görseli (banka hesap/IBAN bilginizi gösterebilir), dekontta beyan ettiğiniz tutar.
Toplama yöntemi: Fatura üretiminde sistem tarafından otomatik; ödeme kaydı/dekont yüklemesi sizin veya personelin otomatik olmayan girişiyle.
Amaç: Aidat takibi, tahsilatın muhasebeleştirilmesi.
Hukuki sebep: KVKK m.5/2-(c) sözleşmenin ifası (ücretin tahsili) ve m.5/2-(ç) hukuki yükümlülük (mali mevzuat).

MESAJLAŞMA
Hangi veriler: Öğretmenle aranızdaki yazılı mesaj içeriği.
Toplama yöntemi: Yazdığınız/aldığınız metinler, otomatik olmayan yolla.
Amaç: Çocuğunuzla ilgili birebir iletişim.
Hukuki sebep: KVKK m.5/2-(c) sözleşmenin ifası.

SERVİS
Hangi veriler: Servis güzergâhı ataması; servis şoförünün adı, telefonu, varsa araç plakası.
Toplama yöntemi: Güzergâh planlaması sırasında okul tarafından, otomatik olmayan yolla.
Amaç: Güvenli taşımanın organize edilmesi (yalnız bu hizmeti kullanıyorsanız).
Hukuki sebep: KVKK m.5/2-(c) sözleşmenin ifası.

SİSTEM GÜVENLİĞİ VE ERİŞİM KAYITLARI
Hangi veriler: Giriş kayıtları; kişisel verilerinize (özellikle sağlık verinize) kimin ne zaman eriştiği; veri indirme taleplerinizin kaydı; işlem denetim izi.
Toplama yöntemi: Sistem tarafından her işlemde OTOMATİK tutulur.
Amaç: Hesap/sistem güvenliği, yetkisiz erişimin tespiti, "kim hangi veriye ne zaman eriştiği" sorusunun yanıtlanabilmesi.
Hukuki sebep: KVKK m.5/2-(f) meşru menfaat (sistem güvenliği), ölçülü ve sınırlı biçimde.

AKTARIM VE ALTYAPI SAĞLAYICILARI
Verileriniz pazarlama amacıyla hiçbir üçüncü tarafla paylaşılmaz. Teknik altyapı için, yalnız belirtilen amaçlarla, aşağıdaki sağlayıcılarla çalışılır:
- Supabase (barındırma, kimlik doğrulama, veri tabanı ve dosya depolama) — okulumuz adına veri işleyen sıfatıyla hizmet verir; planlanan sunucu konumu Frankfurt, Almanya'dır (Avrupa Birliği). Bu, KVKK kapsamında yurt dışına aktarım sayılabilir.
- Google (Gemini API üzerinden sunulan Gemma yapay zekâ modeli) — iki amaçla kullanılır: (1) personelin talebiyle taslak metin üretimi (gelişim raporu özeti, aidat hatırlatma taslağı, resmî yazı taslağı, yazı taslağı sohbeti); (2) Yardım Merkezi: okul personelinin ve velilerin, uygulamanın kullanımına ilişkin sorularının yanıtlanması. Yazılan metin bu sağlayıcıya iletilmeden önce kimlik numarası, telefon, IBAN ve e-posta gibi numaralar otomatik olarak gizlenir; ad, soyad ve serbest anlatım gizlenemez, bu nedenle bu alanlara kişisel bilgi yazılmaması istenir. Yardım Merkezi okul kayıtlarına (öğrenci, veli, sağlık ve ödeme verisi) erişmez ve yazışma saklanmaz. Sağlayıcının ücretsiz hizmet katmanında iletilen metin, sağlayıcı tarafından hizmetlerinin geliştirilmesi amacıyla kullanılabilir ve insan incelemesinden geçebilir. Bu, yurt dışına aktarım sayılabilir.
- Cloudflare (Turnstile — bot koruması) — yalnız kayıt ve ön-kayıt formlarında insan doğrulaması için kullanılır; kimlik verisi gitmez, yalnız tarayıcı/bağlantı sinyalleri işlenir.
- Sentry (hata izleme) — uygulama hatalarının teşhisi için, Avrupa Birliği içinde, sınırlı ve teknik nitelikte hata kayıtları işler.
- Netgsm (SMS bildirim) — teknik olarak entegredir ancak bugün itibarıyla AKTİF DEĞİLDİR; hiçbir veri bu sağlayıcıya GÖNDERİLMEMEKTEDİR. Aktif edildiğinde (devamsızlık uyarı SMS'i için telefon numaranız ve çocuğunuzun adı) bu metin güncellenip okul tarafından ayrıca duyurulacaktır.
Yukarıdaki sağlayıcılar KVKK m.5/1-(ı) kapsamında alıcı grupları olarak, yalnız belirtilen amaçlarla veri alır; hiçbiri veriyi kendi amacı için kullanamaz.

SAKLAMA SÜRESİ
Verileriniz, okulla kayıt ilişkiniz sürdüğü müddetçe saklanır. İlişki sona erdiğinde, okulun ayarladığı saklama süresinin sonunda veriler silinir; bu süre okul idaresinden öğrenilebilir. Ön kayıt başvuru verileri, kayıtlı öğrenciye dönüşmediyse varsayılan olarak 1 ay içinde silinir. Yerleşemeyen kura başvuruları, ilgili dönemin bitişinden 6 ay sonra kimliksizleştirilir.

HAKLARINIZ
Kanun'un 11'inci maddesi kapsamındaki haklarınız saklıdır. Bu haklarınızı kullanmak için okul idaresine yazılı başvurabilir veya uygulamadaki "Bilgilerim"/gizlilik ekranlarından talep oluşturabilirsiniz.$metin$, p_created_by
  where (v_aktif_surum is null or v_aktif_surum in ('v1.0-2026-08', 'v2.0-2026-08', 'v3.0-2026-09'))
    and not exists (
      select 1 from legal_texts
       where organization_id = p_org and consent_type = 'kvkk_aydinlatma' and surum = 'v4.0-2026-09'
    );
  get diagnostics v_delta = row_count;
  v_eklenen := v_eklenen + v_delta;

  -- health_data ──────────────────────────────────────────────────────
  select lt.surum into v_aktif_surum
    from legal_texts lt
   where lt.organization_id = p_org and lt.consent_type = 'health_data'
   order by lt.yayinlandi_at desc, lt.id desc
   limit 1;

  insert into legal_texts (organization_id, consent_type, surum, icerik, created_by)
  select p_org, 'health_data', 'v3.0-2026-09', $metin$Açık Rıza Beyanı — Sağlık Verisi

Aşağıdaki kişisel sağlık verilerimin işlenmesine, KVKK m.6/3-(a) uyarınca açık rızamla onay veriyorum:
- Kan grubu
- Alerjiler
- Kronik hastalıklar
- Düzenli kullanılan ilaçlar
- Diyet/beslenme notu
- Acil durum protokolü ve notu
- Çocuğumun aşı kartının taranmış kopyası ve bu belgenin içerdiği aşı bilgileri
- Varsa RAM (Rehberlik ve Araştırma Merkezi) özel eğitim değerlendirme kurulu raporunun taranmış kopyası ve bu raporun içerdiği değerlendirme bilgileri

Amaç: Çocuğumun okuldaki sağlığının ve güvenliğinin sağlanması — acil durumda doğru müdahale edilmesi, beslenme planının uyarlanması, ilgili öğretmen/personelin bilgilendirilmesi; aşı kartı ve RAM raporu bakımından ayrıca kayıt evrakının eksiksiz olduğunun belgelenmesi ve mevzuatın gerektirdiği hâllerde ibraz edilebilmesi.

Belgelerin taranması zorunlu değildir: Aşı kartını ve RAM raporunu okula elden teslim etmeniz yeterlidir. Bu rızayı vermezseniz belgenin taranmış kopyası sisteme YÜKLENEMEZ ve saklanmaz; sistemde yalnızca belgenin "teslim edildi" işareti tutulur. Bu işaretin kendisi bir sağlık verisi değildir ve rızaya bağlı değildir.

Kimlerle paylaşılır: Bu veriler yalnızca çocuğumun öğretmeni ve ilgili okul personeli ile paylaşılır; hiçbir üçüncü tarafla paylaşılmaz.

Rıza vermezsem: Yukarıdaki sağlık alanları boş kalır, okul tarafından toplanmaz; aşı kartı ve RAM raporunun taranmış kopyası saklanmaz. Bu durumda okulun acil durumdaki müdahale imkânının kısıtlanabileceğini biliyorum.

Geri alma hakkım: Bu rızamı istediğim zaman, ileriye dönük olarak, uygulamadaki gizlilik ekranından veya okul idaresine yazılı başvuruda bulunarak geri çekebilirim. Geri çekme, geri çekme tarihinden önceki işlemlerin hukuka uygunluğunu etkilemez.$metin$, p_created_by
  where (v_aktif_surum is null or v_aktif_surum in ('v1.0-2026-08', 'v2.0-2026-08'))
    and not exists (
      select 1 from legal_texts
       where organization_id = p_org and consent_type = 'health_data' and surum = 'v3.0-2026-09'
    );
  get diagnostics v_delta = row_count;
  v_eklenen := v_eklenen + v_delta;

  -- photo — E14: metin DEĞİŞMEDİ, bu yüzden mevcut org'un rızası BAYATLATILMAZ.
  -- Bu dal YALNIZ aktif sürüm NULL iken (taze org, create_organization_with_
  -- setup yolu) çalışır ve G31'in 'v2.0-2026-08' ETİKETİNİ kullanır —
  -- böylece taze org ile mevcut org AYNI sürüm etiketinde buluşur.
  select lt.surum into v_aktif_surum
    from legal_texts lt
   where lt.organization_id = p_org and lt.consent_type = 'photo'
   order by lt.yayinlandi_at desc, lt.id desc
   limit 1;

  insert into legal_texts (organization_id, consent_type, surum, icerik, created_by)
  select p_org, 'photo', 'v2.0-2026-08', $metin$Açık Rıza Beyanı — Fotoğraf

Çocuğumun aşağıdaki ortamlarda çekilen fotoğraflarının işlenmesine açık rızamla onay veriyorum:
- Okul içi etkinlik fotoğrafları
- Günlük rapor fotoğrafları
- Profil fotoğrafı

Amaç: Çocuğumun okul içi etkinliklerinin ve günlük durumunun görsel olarak benimle paylaşılması.

Kimlerle paylaşılır: Bu fotoğraflar yalnızca ben (veli) ve ilgili okul personeli tarafından görülebilen kapalı bir sistemde gösterilir; herkese açık hiçbir ortamda (internet sitesi, sosyal medya vb.) paylaşılmaz.

Rıza vermezsem: Çocuğumun fotoğrafı yüklenmez/gösterilmez.

Geri alma hakkım: Bu rızamı istediğim zaman, ileriye dönük olarak, uygulamadaki gizlilik ekranından veya okul idaresine yazılı başvuruda bulunarak geri çekebilirim. Geri çektiğimde yeni fotoğraf yüklenmez; daha önce yüklenmiş fotoğrafların silinmesi okulun saklama kurallarına tabidir.$metin$, p_created_by
  where v_aktif_surum is null
    and not exists (
      select 1 from legal_texts
       where organization_id = p_org and consent_type = 'photo' and surum = 'v2.0-2026-08'
    );
  get diagnostics v_delta = row_count;
  v_eklenen := v_eklenen + v_delta;

  return v_eklenen;
end;
$$;

-- G40 grant modeli — üçlü revoke ZORUNLU; service_role KAPSANMAZ (çağıran
-- create_organization_with_setup/admin_create_organization DEFINER'dır,
-- ayrıca backfill service_role ile koşar). Emsal:
-- 20260904100000_g45_hukuki_metin_v3.sql.
revoke all on function public.upgrade_legal_texts_v4(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.upgrade_legal_texts_v4(uuid, uuid) to service_role;

-- ════════════════════════════════════════════════════════════════════
-- Bölüm 2 — mevcut org'lara geri-dolum (tek seferlik, idempotent). Sahip
-- seçimi 20260904100000'in Bölüm 2'siyle AYNI (aktif owner, joined_at asc).
-- ════════════════════════════════════════════════════════════════════
do $$
declare r record; v_owner uuid; v_atlanan int := 0; v_toplam int := 0;
begin
  for r in select id from organizations loop
    select om.user_id into v_owner
      from organization_members om
     where om.organization_id = r.id and om.role = 'owner' and om.status = 'active'
     order by om.joined_at asc, om.user_id asc
     limit 1;
    if v_owner is null then
      v_atlanan := v_atlanan + 1;
      raise notice 'G96 v4: org % atlandı — aktif owner üyesi yok (fail-safe)', r.id;
      continue;
    end if;
    v_toplam := v_toplam + public.upgrade_legal_texts_v4(r.id, v_owner);
  end loop;
  raise notice 'G96 v4 geri-dolum bitti — eklenen satır: %, owner''sız atlanan org: %', v_toplam, v_atlanan;
end $$;

-- ════════════════════════════════════════════════════════════════════
-- Bölüm 3 — `create_organization_with_setup`: gövde 20260923110000_g78_
-- onboarding_organization_settings.sql:126 İLE BİREBİR AYNI — TEK fark
-- `perform upgrade_legal_texts_v3(...)` → `perform upgrade_legal_texts_v4(...)`.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.create_organization_with_setup(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_name text := trim(coalesce(p->>'name', ''));
  v_city text := trim(coalesce(p->>'city', ''));
  v_year text := trim(coalesce(p->>'academic_year', ''));
  v_org_id uuid;
  v_slug text;
  v_cls jsonb;
  v_inv jsonb;
  v_email text;
  v_token text;
  v_out_inv jsonb := '[]'::jsonb;
  v_seen_emails text[] := '{}';
begin
  if v_user is null then
    raise exception 'yetkisiz';
  end if;

  -- G48 — TEK OKUL kilidi (rol bağımsız; cancelled okul saymaz).
  if exists (
    select 1
      from organization_members m
      join organizations o on o.id = m.organization_id
     where m.user_id = v_user
       and m.status = 'active'
       and o.status <> 'cancelled'
  ) then
    raise exception 'zaten_uye';
  end if;

  if length(v_name) < 3 or v_city = '' then
    raise exception 'gecersiz_girdi';
  end if;
  if jsonb_array_length(coalesce(p->'classes', '[]'::jsonb)) > 0 and v_year = '' then
    raise exception 'gecersiz_girdi';
  end if;

  v_slug := public.generate_org_slug(v_name);

  insert into organizations (name, slug, city, phone, address)
  values (v_name, v_slug, v_city, nullif(trim(coalesce(p->>'phone','')), ''), nullif(trim(coalesce(p->>'address','')), ''))
  returning id into v_org_id;

  insert into organization_members (organization_id, user_id, role, status)
  values (v_org_id, v_user, 'owner', 'active');

  -- G78 K18 — organization_settings satırı, üyelik insert'inin HEMEN
  -- ardında (cari_egitim_yili(v_org_id) çağrısı current_role(v_org_id) şartı
  -- taşır — üyelik olmadan 'yetkisiz' fırlatırdı, dosya başı yorumuna bkz.).
  -- v_year biçim-korumalıdır: desen + ardışıklık uymuyorsa (boş ya da
  -- geçersiz) cari_egitim_yili()nin Ağustos türetimine düşülür.
  insert into organization_settings (organization_id, current_academic_year, updated_by)
  values (
    v_org_id,
    coalesce(
      case
        when v_year ~ '^\d{4}-\d{4}$'
         and split_part(v_year, '-', 2)::int = split_part(v_year, '-', 1)::int + 1
        then v_year
      end,
      public.cari_egitim_yili(v_org_id)
    ),
    v_user
  );

  perform public.upgrade_legal_texts_v4(v_org_id, v_user);

  insert into subscriptions (organization_id, plan_code, status, current_period_end)
  values (v_org_id, 'trial', 'trialing', now() + interval '14 days');

  for v_cls in select * from jsonb_array_elements(coalesce(p->'classes', '[]'::jsonb)) loop
    if trim(coalesce(v_cls->>'name','')) = '' then
      raise exception 'gecersiz_girdi';
    end if;
    insert into classes (organization_id, name, age_group, capacity, academic_year)
    values (
      v_org_id,
      trim(v_cls->>'name'),
      nullif(trim(coalesce(v_cls->>'age_group','')), ''),
      nullif(v_cls->>'capacity','')::int,
      v_year
    );
  end loop;

  for v_inv in select * from jsonb_array_elements(coalesce(p->'invitations', '[]'::jsonb)) loop
    v_email := lower(trim(coalesce(v_inv->>'email','')));
    if v_email = '' or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
      raise exception 'gecersiz_girdi';
    end if;
    if v_email = any(v_seen_emails) then
      continue; -- aynı e-posta tekilleştirilir
    end if;
    v_seen_emails := v_seen_emails || v_email;
    v_token := replace(gen_random_uuid()::text, '-', '');
    insert into invitations (organization_id, email, role, token, invited_by, expires_at)
    values (v_org_id, v_email, 'teacher', v_token, v_user, now() + interval '7 days');
    v_out_inv := v_out_inv || jsonb_build_object('email', v_email, 'token', v_token);
  end loop;

  return jsonb_build_object('organization_id', v_org_id, 'slug', v_slug, 'invitations', v_out_inv);
end;
$$;
revoke all on function public.create_organization_with_setup(jsonb) from public, anon, authenticated;
grant  execute on function public.create_organization_with_setup(jsonb) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- Bölüm 4 — `admin_create_organization`: gövde 20260920100000_g70_
-- platform_sertlestirme_crud.sql:693-797 İLE BİREBİR AYNI (STRICT aal2
-- `mfa_gerekli` bloğu AYNEN) — TEK gövde farkı
-- `perform upgrade_legal_texts_v3(v_org_id, auth.uid())` →
-- `perform upgrade_legal_texts_v4(v_org_id, auth.uid())`. `create function`
-- → `create or replace function` (fonksiyon zaten var).
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_create_organization(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_city text;
  v_phone text;
  v_address text;
  v_plan text;
  v_period_end timestamptz;
  v_status text;
  v_owner_email text;
  v_org_id uuid;
  v_slug text;
  v_user uuid;
begin
  if coalesce((select pr.is_platform_admin from profiles pr where pr.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p is null then
    raise exception 'gecersiz_girdi';
  end if;

  v_name := trim(coalesce(p->>'name', ''));
  v_city := trim(coalesce(p->>'city', ''));
  v_phone := nullif(trim(coalesce(p->>'phone', '')), '');
  v_address := nullif(trim(coalesce(p->>'address', '')), '');
  v_plan := p->>'plan_code';
  v_owner_email := lower(trim(coalesce(p->>'owner_email', '')));

  if char_length(v_name) < 3 or v_city = '' then
    raise exception 'gecersiz_girdi';
  end if;

  if v_owner_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'gecersiz_girdi';
  end if;

  if v_plan is null or not exists (select 1 from plans where code = v_plan and is_active) then
    raise exception 'gecersiz_girdi';
  end if;

  if v_plan = 'trial' then
    -- `trial`'da period_end YOK SAYILIR — sabit 14 gün (G48 onboarding kalıbı).
    v_period_end := now() + interval '14 days';
    v_status := 'trialing';
  else
    begin
      v_period_end := nullif(p->>'period_end', '')::timestamptz;
    exception when invalid_text_representation or invalid_datetime_format
      or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;
    if v_period_end is null or v_period_end <= now() then
      raise exception 'gecersiz_girdi';
    end if;
    v_status := 'active';
  end if;

  -- G70 K6 Rev. 2 (kullanıcı kararı 2026-09-19, Dalga A yükseltmesi): kurucu
  -- ÖNCE çözülür, okul satırı YAZILMADAN. Kayıtsız e-posta → bulunamadi;
  -- invitations tablosuna YAZILMAZ ("davet" yolu KALKTI —
  -- invitations_role_check / K-G34-3 kalıcı kararı korunur).
  select id into v_user from auth.users where lower(email) = v_owner_email limit 1;

  if v_user is null then
    raise exception 'bulunamadi';
  end if;

  -- Kayıtlı e-posta zaten başka bir okulun AKTİF üyesiyse yeni okula
  -- doğrudan bağlanamaz (tek-okul kuralı — G48 emsali).
  if exists (select 1 from organization_members where user_id = v_user and status = 'active') then
    raise exception 'zaten_uye';
  end if;

  v_slug := public.generate_org_slug(v_name);

  insert into organizations (name, slug, city, phone, address)
  values (v_name, v_slug, v_city, v_phone, v_address)
  returning id into v_org_id;

  perform public.upgrade_legal_texts_v4(v_org_id, auth.uid());

  insert into subscriptions (organization_id, plan_code, status, current_period_end)
  values (v_org_id, v_plan, v_status, v_period_end);

  insert into organization_members (organization_id, user_id, role, status, invited_by)
  values (v_org_id, v_user, 'owner', 'active', auth.uid());

  -- e-posta ASLA diff'e girmez (§5 K6); 'yol' anahtarı KALKTI (Rev. 2 — tek yol).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org_id, auth.uid(), 'org.created', 'organization', v_org_id,
          jsonb_build_object('plan_code', v_plan));

  return jsonb_build_object('organization_id', v_org_id, 'slug', v_slug);
end;
$$;
revoke all on function public.admin_create_organization(jsonb) from public, anon, authenticated;
grant execute on function public.admin_create_organization(jsonb) to authenticated;
