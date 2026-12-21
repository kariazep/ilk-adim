// supabase/functions/document-pdf/index.ts — G89 Dalga C. Kayıt belgeleri
// (EK-1/ÖBF/EK-2, `generate`) + tahsilat makbuzu (`receipt`) PDF üretimi +
// imzalı görüntüleme bağlantısı (`sign-view`). teknik-mimari.md §7.2c, G89
// planı Dalga C. Kalıp: `lottery-report/index.ts` (CORS/OPTIONS/userClient+
// serviceClient/`json` kalıbı BİREBİR) + `manage-fees/index.ts` (RPC hata
// mesajı → HTTP durumu eşleme biçimi, `ERROR_STATUS`/`errorResponse`).
//
// KAPILAR — bu EF rol bağlamı (`resolveRole`) ÇÖZMEZ; yetki RPC'lerde ve RLS'tedir.
// Erişim: `generate`/`receipt` RPC'lerin KENDİ yetki kapısı (yetkisiz — SQL'de);
// `sign-view` kapısı RLS'tir (`userClient` ile `generated_documents` okunur —
// service istemci YALNIZ imzalı URL üretiminde, RLS'İ BYPASS ETMEK İÇİN DEĞİL,
// o adımın kendisi storage'a özel olduğu için kullanılır).
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0';
import { corsUygula } from '../_shared/cors.ts';
import { pdfYaziciYukle, base64ToBytes, PdfYazici, logoGom } from '../_shared/pdf-yazici.ts';
import { istekAyristir, type IstekSekli } from './sekil.ts';
import { EF_METIN, SURUMLER, MAKBUZ_SURUM, logBaslik, logHedef } from './metin.ts';
import { ekMaddeler } from './sozlesme-metin.ts';
import { cizEk1, cizObf, cizSozlesme, type KayitFormuRpcVerisi, type KayitBelgesiCocuk } from './belgeler.ts';
import { cizMakbuz, type MakbuzVerisi } from './makbuz.ts';

// G27 DÜŞÜK turu #12 (D3 Aşama 2) — Access-Control-Allow-Origin BURADAN
// ÇIKARILDI (corsUygula ile eklenir); Access-Control-Allow-Headers BİREBİR
// (lottery-report/manage-fees İLE AYNI, `idempotency-key` GENİŞLETMESİ
// GEREKMEZ — bu EF'te idempotency-key header'ı KULLANILMAZ).
const corsHeaders = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// RPC hata mesajı → HTTP durumu (manage-fees/index.ts `ERROR_STATUS` İLE
// AYNI desen, bu EF'in kendi kodlarıyla).
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  bulunamadi: 404,
};

function rpcHata(error: { message: string }): Response {
  const kod = Object.keys(ERROR_STATUS).find((k) => error.message.includes(k)) ?? 'bilinmeyen';
  const status = ERROR_STATUS[kod] ?? 500;
  return json(status, { error: kod });
}

type GenerateIstek = Extract<IstekSekli, { action: 'generate' }>;
type ReceiptIstek = Extract<IstekSekli, { action: 'receipt' }>;
type SignViewIstek = Extract<IstekSekli, { action: 'sign-view' }>;

async function handleGenerate(
  istek: GenerateIstek,
  userId: string,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<Response> {
  const { data, error } = await userClient.rpc('get_registration_form_data', {
    p: { organization_id: istek.organization_id, form: istek.form, child_ids: [istek.child_id] },
  });
  if (error) return rpcHata(error);
  const veri = data as KayitFormuRpcVerisi;
  const cocuk: KayitBelgesiCocuk | undefined = veri.cocuklar[0];
  if (!cocuk) return json(404, { error: 'bulunamadi' });

  const kit = await pdfYaziciYukle();
  const fontBytes = base64ToBytes(kit.INTER_REGULAR_BASE64);
  const doc = await kit.PDFDocument.create();
  doc.registerFontkit(kit.fontkit as never);
  // subset:false — `lottery-report/index.ts`teki AYNI canlı-kanıtlı çözüm
  // (yerel Deno edge-runtime'ında subset:true fontkit'in TTF alt-kümeleme
  // kodunu `InvalidWorkerResponse` ile çökertiyordu) — bkz. o dosyanın
  // `buildReportPdf` başlığındaki ayrıntılı not, burada TEKRARLANMAZ.
  const font = await doc.embedFont(fontBytes, { subset: false });
  const yazici = new PdfYazici(doc, font);

  if (istek.form === 'acil-durum-formu') {
    await cizEk1(yazici, veri, cocuk);
  } else if (istek.form === 'ogrenci-bilgi-formu') {
    await cizObf(yazici, veri, cocuk);
  } else {
    const ek = ekMaddeler(veri.sozlesme_ozel_hususlar?.icerik);
    await cizSozlesme(yazici, veri, cocuk, ek);
  }
  yazici.finishWithPageNumbers();
  const bytes = await doc.save();

  const filePath = `${istek.organization_id}/children/${istek.child_id}/uretilen/${istek.form}/${crypto.randomUUID()}.pdf`;
  const { error: uploadError } = await serviceClient.storage
    .from('documents')
    .upload(filePath, bytes, { contentType: 'application/pdf' });
  if (uploadError) {
    console.error('document-pdf: uploadError', JSON.stringify(uploadError));
    return json(500, { error: 'bilinmeyen' });
  }

  // Aynı (child_id, tur) için ÖNCEKİ satır varsa: ÖNCE `purge_queue`'ya
  // kuyrukla, SONRA eski satırı sil (sıra ZORUNLU — purge-storage cron'u
  // yalnız kuyruktaki yolları işler, sıra tersine dönerse eski dosya
  // storage'da SESSİZCE YETİM KALIR).
  const { data: eski, error: eskiError } = await serviceClient
    .from('generated_documents')
    .select('id,file_path')
    .eq('organization_id', istek.organization_id)
    .eq('child_id', istek.child_id)
    .eq('tur', istek.form)
    .maybeSingle();
  if (eskiError) {
    console.error('document-pdf: eskiError', JSON.stringify(eskiError));
    return json(500, { error: 'bilinmeyen' });
  }
  if (eski) {
    const { error: purgeError } = await serviceClient.from('purge_queue').insert({
      organization_id: istek.organization_id,
      bucket: 'documents',
      object_path: eski.file_path as string,
    });
    if (purgeError) {
      console.error('document-pdf: purgeError', JSON.stringify(purgeError));
      return json(500, { error: 'bilinmeyen' });
    }
    const { error: deleteError } = await serviceClient.from('generated_documents').delete().eq('id', eski.id as string);
    if (deleteError) {
      console.error('document-pdf: deleteError', JSON.stringify(deleteError));
      return json(500, { error: 'bilinmeyen' });
    }
  }

  const { data: kayit, error: kayitError } = await serviceClient
    .from('generated_documents')
    .insert({
      organization_id: istek.organization_id,
      child_id: istek.child_id,
      tur: istek.form,
      payment_id: null,
      file_path: filePath,
      surum: SURUMLER[istek.form],
      byte_size: bytes.byteLength,
      created_by: userId,
    })
    .select('id')
    .single();
  if (kayitError || !kayit) {
    console.error('document-pdf: kayitError', JSON.stringify(kayitError));
    return json(500, { error: 'bilinmeyen' });
  }

  const { error: auditError } = await serviceClient.from('audit_log').insert({
    organization_id: istek.organization_id,
    actor_id: userId,
    action: 'document.generated',
    entity_type: 'child',
    entity_id: istek.child_id,
    diff: { tur: istek.form, byte_size: bytes.byteLength },
  });
  if (auditError) {
    console.error('document-pdf: auditError', JSON.stringify(auditError));
    return json(500, { error: 'bilinmeyen' });
  }

  // İletişim günlüğü hatası ASIL üretimi BLOKLAMAZ (web `kayit-formu-
  // modal.tsx`teki AYNI ilke — `logCommunication`in kendisi FIRLATIR, orada
  // çağıran yalnız bir toast gösterir; burada yalnız loglanır, akış devam
  // eder — belge ZATEN üretildi/kaydedildi, bu adım ikincildir).
  const { error: logError } = await userClient.rpc('log_communication', {
    p_org: istek.organization_id,
    p_type: 'kayit_belgesi',
    p_action: 'yazdirildi',
    p_title: logBaslik(EF_METIN.tur[istek.form]),
    p_target: logHedef(SURUMLER[istek.form]),
    p_count: 1,
  });
  if (logError) console.error('document-pdf: log_communication hata', JSON.stringify(logError));

  // E4 — sözleşme çıktısında TCKN'si DÖNEN her veli için `pii.viewed`
  // (web `registration-forms/api.ts` `logGuardianTcknView` İLE AYNI RPC/
  // alan adları — kapsam dışı dosya, BURADA yalnız AYNEN çağrılır).
  if (istek.form === 'veli-sozlesmesi') {
    for (const veli of cocuk.veliler) {
      if (veli.tckn) {
        const { error: piiError } = await userClient.rpc('log_pii_view', {
          p_org: istek.organization_id,
          p_entity_type: 'guardian',
          p_entity_id: veli.id,
          p_field: 'national_id',
        });
        if (piiError) console.error('document-pdf: log_pii_view hata', JSON.stringify(piiError));
      }
    }
  }

  return json(200, { data: { id: kayit.id as string, byte_size: bytes.byteLength } });
}

async function handleReceipt(
  istek: ReceiptIstek,
  userId: string,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<Response> {
  const { data, error } = await userClient.rpc('get_receipt_data', {
    p: { organization_id: istek.organization_id, payment_id: istek.payment_id },
  });
  if (error) return rpcHata(error);
  const veri = data as MakbuzVerisi;

  // İdempotent: bu ödeme için makbuz DAHA ÖNCE üretildiyse PDF YENİDEN
  // ÜRETİLMEZ — mevcut satır AYNEN döner.
  const { data: mevcutSatir, error: mevcutError } = await serviceClient
    .from('generated_documents')
    .select('id,byte_size')
    .eq('payment_id', istek.payment_id)
    .maybeSingle();
  if (mevcutError) {
    console.error('document-pdf: mevcutError', JSON.stringify(mevcutError));
    return json(500, { error: 'bilinmeyen' });
  }
  if (mevcutSatir) {
    return json(200, { data: { id: mevcutSatir.id as string, byte_size: mevcutSatir.byte_size as number, mevcut: true } });
  }

  const kit = await pdfYaziciYukle();
  const fontBytes = base64ToBytes(kit.INTER_REGULAR_BASE64);
  const doc = await kit.PDFDocument.create();
  doc.registerFontkit(kit.fontkit as never);
  // subset:false — `handleGenerate`teki AYNI canlı-kanıtlı çözüm (tekrarlanmaz).
  const font = await doc.embedFont(fontBytes, { subset: false });
  const yazici = new PdfYazici(doc, font);
  const logo = await logoGom(doc, serviceClient, veri.okul.logo_yolu);
  await cizMakbuz(yazici, veri, logo);
  yazici.finishWithPageNumbers();
  const bytes = await doc.save();

  const filePath = `${istek.organization_id}/children/${veri.cocuk.id}/uretilen/tahsilat-makbuzu/${crypto.randomUUID()}.pdf`;
  const { error: uploadError } = await serviceClient.storage
    .from('documents')
    .upload(filePath, bytes, { contentType: 'application/pdf' });
  if (uploadError) {
    console.error('document-pdf: uploadError', JSON.stringify(uploadError));
    return json(500, { error: 'bilinmeyen' });
  }

  const { data: kayit, error: kayitError } = await serviceClient
    .from('generated_documents')
    .insert({
      organization_id: istek.organization_id,
      child_id: veri.cocuk.id,
      tur: 'tahsilat-makbuzu',
      payment_id: istek.payment_id,
      file_path: filePath,
      surum: MAKBUZ_SURUM,
      byte_size: bytes.byteLength,
      created_by: userId,
    })
    .select('id')
    .single();
  if (kayitError || !kayit) {
    // `unique (payment_id)` yarışı: yukarıdaki idempotent kontrol İLE bu
    // insert ARASINDA eşzamanlı ikinci bir istek AYNI ödeme için PDF
    // üretmeye çalışırsa `23505` ile çakışır — mevcut satır okunup döner
    // (ikinci PDF'i storage'da YETİM bırakmadan; ilk PDF'in bytes'ı zaten
    // yüklendi, bu satır yalnız KAYDI ikinciye taşımaz).
    const kod = (kayitError as { code?: string } | null)?.code;
    if (kod === '23505') {
      const { data: yaris, error: yarisError } = await serviceClient
        .from('generated_documents')
        .select('id,byte_size')
        .eq('payment_id', istek.payment_id)
        .maybeSingle();
      if (!yarisError && yaris) {
        return json(200, { data: { id: yaris.id as string, byte_size: yaris.byte_size as number, mevcut: true } });
      }
    }
    console.error('document-pdf: kayitError', JSON.stringify(kayitError));
    return json(500, { error: 'bilinmeyen' });
  }

  const { error: auditError } = await serviceClient.from('audit_log').insert({
    organization_id: istek.organization_id,
    actor_id: userId,
    action: 'document.generated',
    entity_type: 'child',
    entity_id: veri.cocuk.id,
    diff: { tur: 'tahsilat-makbuzu', byte_size: bytes.byteLength },
  });
  if (auditError) {
    console.error('document-pdf: auditError', JSON.stringify(auditError));
    return json(500, { error: 'bilinmeyen' });
  }

  // `receipt` `log_communication` YAZMAZ (G89-C görev kartı — yalnız
  // `generate` bu günlüğü tutar).
  return json(200, { data: { id: kayit.id as string, byte_size: bytes.byteLength, mevcut: false } });
}

async function handleSignView(
  istek: SignViewIstek,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<Response> {
  // Kapı = RLS: `userClient` ile okunur (service istemci BURADA
  // KULLANILMAZ) — `generated_documents_*_select` policy'leri (Sonnet-B'nin
  // migration'ı) satırı yalnız görebilen role/org/çocuk için döner.
  const { data: satir, error } = await userClient
    .from('generated_documents')
    .select('file_path')
    .eq('id', istek.id)
    .eq('organization_id', istek.organization_id)
    .maybeSingle();
  if (error) {
    console.error('document-pdf: sign-view select hata', JSON.stringify(error));
    return json(500, { error: 'bilinmeyen' });
  }
  if (!satir) return json(404, { error: 'bulunamadi' });

  const { data: signed, error: signError } = await serviceClient.storage
    .from('documents')
    .createSignedUrl(satir.file_path as string, 60);
  if (signError || !signed) {
    // Dosya yolu LOGLANMAZ (purge-storage kuralı — CLAUDE.md/plan Küresel
    // Kısıtlar) — yalnız hatanın KENDİSİ (Supabase storage hata nesnesi
    // yolu içermez, yalnız mesaj/kod taşır).
    console.error('document-pdf: createSignedUrl hata', JSON.stringify(signError));
    return json(500, { error: 'bilinmeyen' });
  }

  return json(200, { data: { url: signed.signedUrl } });
}

async function handleRequest(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json(405, { error: 'bilinmeyen' });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: 'gecersiz_girdi' });
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return json(401, { error: 'yetkisiz' });

  const istek = istekAyristir(body);
  if ('hata' in istek) return json(400, { error: istek.hata });

  const userClient = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    { global: { headers: { Authorization: authHeader } } },
  );
  // service-role istemci — hem `documents`/`org-logos` storage yazma/okuma
  // (RLS bypass ZORUNLU, `lottery-report` İLE AYNI gerekçe) hem de
  // `generated_documents`/`purge_queue`/`audit_log` yazması için (bu üç
  // tabloda client YAZMA policy'si HİÇ YOK — G89-C görev kartı).
  const serviceClient = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  );

  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData?.user) return json(401, { error: 'yetkisiz' });
  const userId = userData.user.id;

  // Üst düzey try/catch — beklenmeyen (RPC/storage/PDF çizimi) bir hata
  // dosya yolu/PDF içeriği LOGLAMADAN 500 `bilinmeyen`e düşer (lottery-
  // report'un `buildReportPdf` çağrısını saran try/catch İLE AYNI ilke).
  try {
    if (istek.action === 'generate') return await handleGenerate(istek, userId, userClient, serviceClient);
    if (istek.action === 'receipt') return await handleReceipt(istek, userId, userClient, serviceClient);
    return await handleSignView(istek, userClient, serviceClient);
  } catch (e) {
    console.error('document-pdf: beklenmeyen hata', e instanceof Error ? (e.stack ?? e.message) : String(e));
    return json(500, { error: 'bilinmeyen' });
  }
}

// G27 DÜŞÜK turu #12 (D3 Aşama 2) — TEK ÇIKIŞ noktası corsUygula'dan geçer.
Deno.serve(async (req) => corsUygula(await handleRequest(req), req));
