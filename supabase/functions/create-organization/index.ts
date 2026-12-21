// Okul kurulumu (teknik-mimari.md §11.2 #5) — iş kuralı
// create_organization_with_setup RPC'sinde (pgTAP'lı); burası ince katman.
// verify_jwt AÇIK (varsayılan): yalnız oturumlu kullanıcı; RPC içindeki
// auth.uid() ikinci emniyet.
//
// Idempotency-Key RETROFİTİ (Aşama 12 Görev 8, §8.10 "zorunlu liste" —
// onboarding yarım kalırsa kurtarması zor): başlık OPSİYONEL — varsa
// `_shared/idempotency.ts` ile sarmalanır; YOKSA davranış AYNEN eskisi gibi
// kalır (kırıcı değişiklik YOK, mevcut istemci/vitest'ler etkilenmez).
// organizationId RPC çağrısından ÖNCE bilinmediğinden (henüz yaratılmadı)
// `withIdempotency`'ye org kapsamı olarak `null` geçilir (idempotency_keys.
// organization_id zaten nullable — §7.1a).
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import { withIdempotency, type IdempotentResponse } from '../_shared/idempotency.ts';
import { corsUygula } from '../_shared/cors.ts';

// Access-Control-Allow-Headers `idempotency-key` İÇERİR (Aşama 12 Görev 14a
// final triyaj #3): G8'in opsiyonel Idempotency-Key retrofiti (yukarı bkz.)
// tarayıcıdan bu başlıkla çağrılabiliyor OLMALI — preflight bu listeyle
// KISITLI, eksik kalırsa istemcinin `Idempotency-Key` header'ı CORS hatasıyla
// engellenir (manage-lottery/index.ts'te G8'in AYNI eklemesiyle tutarlı).
// G27 DÜŞÜK turu #12 (D3 Aşama 2) — Access-Control-Allow-Origin BURADAN
// ÇIKARILDI (corsUygula ile eklenir); Access-Control-Allow-Headers BİREBİR.
const corsHeaders = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, idempotency-key',
};

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function handleRequest(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json(405, { error: 'bilinmeyen' });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: 'gecersiz_girdi' });
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return json(401, { error: 'yetkisiz' });

  const userClient = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    { global: { headers: { Authorization: authHeader } } },
  );

  const callRpc = async (): Promise<IdempotentResponse> => {
    const { data, error } = await userClient.rpc('create_organization_with_setup', { p: body });
    if (error) {
      // G48 — `zaten_uye`: RPC'nin tek-okul kilidi (20260905120000). 409 Conflict.
      const known = ['yetkisiz', 'gecersiz_girdi', 'zaten_uye'];
      const code = known.find((k) => error.message.includes(k)) ?? 'bilinmeyen';
      const status =
        code === 'yetkisiz'
          ? 401
          : code === 'gecersiz_girdi'
            ? 400
            : code === 'zaten_uye'
              ? 409
              : 500;
      return { status, body: { error: code } };
    }
    return {
      status: 200,
      body: {
        organizationId: (data as { organization_id: string }).organization_id,
        slug: (data as { slug: string }).slug,
      },
    };
  };

  const idempotencyKey = req.headers.get('Idempotency-Key');
  if (idempotencyKey) {
    const serviceClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );
    const result = await withIdempotency(serviceClient, idempotencyKey, null, callRpc);
    return json(result.status, result.body);
  }

  const result = await callRpc();
  return json(result.status, result.body);
}

// G27 DÜŞÜK turu #12 (D3 Aşama 2) — TEK ÇIKIŞ noktası corsUygula'dan geçer;
// handleRequest'in İÇİ HİÇ DEĞİŞMEDİ.
Deno.serve(async (req) => corsUygula(await handleRequest(req), req));
