import { NextRequest, NextResponse } from 'next/server';
import { generateDeliveryHash } from '@/lib/crypto';
import { FREE_HANDSHAKE_LIMIT, evaluateGate } from '@/lib/gates';
import { DEFAULT_WORKSPACE, getSupabase } from '@/lib/supabase';
import type { DeliveryHandshake, PlanTier, WorkspaceSettings } from '@/types/database';

const FALLBACK_INVOICE_AMOUNTS: Record<string, number> = {
  '20000000-0000-0000-0000-000000000101': 50000,
  '20000000-0000-0000-0000-000000000102': 75000,
  '20000000-0000-0000-0000-000000000103': 45000,
  '20000000-0000-0000-0000-000000000104': 85000,
};

interface ParsedPayload {
  invoiceId: string;
  verifiedEmail: string;
  gpsCoords: string;
  signatureDataUrl: string;
  photoDataUrl: string;
  photoFile: File | null;
  planOverride: PlanTier | null;
}

async function parseRequestPayload(req: NextRequest): Promise<ParsedPayload> {
  const contentType = req.headers.get('content-type') ?? '';

  if (contentType.includes('multipart/form-data')) {
    const formData = await req.formData();
    const photoEntry = formData.get('photo');
    const photoFile = photoEntry instanceof File && photoEntry.size > 0 ? photoEntry : null;
    const planRaw = formData.get('plan');

    return {
      invoiceId: String(formData.get('invoiceId') ?? '').trim(),
      verifiedEmail: String(formData.get('verifiedEmail') ?? '').trim(),
      gpsCoords: String(formData.get('gpsCoords') ?? '').trim(),
      signatureDataUrl: String(formData.get('signatureDataUrl') ?? '').trim(),
      photoDataUrl: String(formData.get('photoDataUrl') ?? '').trim(),
      photoFile,
      planOverride: planRaw === 'free' || planRaw === 'pro' ? planRaw : null,
    };
  }

  const body = (await req.json()) as Record<string, unknown>;
  const planRaw = body.plan;

  return {
    invoiceId: String(body.invoiceId ?? '').trim(),
    verifiedEmail: String(body.verifiedEmail ?? '').trim(),
    gpsCoords: String(body.gpsCoords ?? '').trim(),
    signatureDataUrl: String(body.signatureDataUrl ?? '').trim(),
    photoDataUrl: String(body.photoDataUrl ?? '').trim(),
    photoFile: null,
    planOverride: planRaw === 'free' || planRaw === 'pro' ? planRaw : null,
  };
}

export async function POST(req: NextRequest) {
  try {
    const payload = await parseRequestPayload(req);
    const {
      invoiceId,
      verifiedEmail,
      gpsCoords,
      signatureDataUrl,
      photoDataUrl,
      photoFile,
      planOverride,
    } = payload;

    if (!invoiceId || !verifiedEmail || !signatureDataUrl) {
      return NextResponse.json(
        { error: 'invoiceId, verifiedEmail, and signatureDataUrl are required.' },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(verifiedEmail)) {
      return NextResponse.json(
        { error: 'Please provide a valid buyer confirmation email.' },
        { status: 400 }
      );
    }

    if (!photoFile && !photoDataUrl) {
      return NextResponse.json(
        { error: 'A delivery proof photo is required to complete the handshake.' },
        { status: 400 }
      );
    }

    const client = getSupabase();
    let workspace: WorkspaceSettings = DEFAULT_WORKSPACE;
    const cookieCount = Number(
      req.cookies.get('duesflow_free_handshakes')?.value ?? '0'
    );
    let monthlyHandshakesCount = Number.isFinite(cookieCount) ? cookieCount : 0;
    let invoiceAmount = FALLBACK_INVOICE_AMOUNTS[invoiceId] ?? 0;

    if (planOverride) {
      workspace = { ...workspace, plan: planOverride };
    }

    if (client) {
      const { data: wsData } = await client
        .from('workspace_settings')
        .select('*')
        .limit(1)
        .maybeSingle();

      if (wsData) {
        workspace = {
          id: wsData.id,
          business_name: wsData.business_name,
          plan: wsData.plan === 'free' ? 'free' : 'pro',
          udyam_registered: Boolean(wsData.udyam_registered),
          udyam_number: wsData.udyam_number ?? null,
          current_cash_balance: Number(wsData.current_cash_balance ?? 60000),
          rbi_bank_rate: Number(wsData.rbi_bank_rate ?? 6.25),
        };
      }

      if (planOverride) {
        workspace = { ...workspace, plan: planOverride };
      }

      const now = new Date();
      const monthStart = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
      ).toISOString();

      const { count, error: countErr } = await client
        .from('delivery_handshakes')
        .select('id', { count: 'exact', head: true })
        .gte('verified_at', monthStart);

      if (!countErr && typeof count === 'number') {
        monthlyHandshakesCount = count;
      }
    }

    const gate = evaluateGate('unlimited_handshakes', workspace, {
      monthlyHandshakesCount,
    });
    if (!gate.allowed) {
      return NextResponse.json(
        {
          error: gate.description,
          code: 'HANDSHAKE_LIMIT_REACHED',
          monthlyCount: monthlyHandshakesCount,
          limit: FREE_HANDSHAKE_LIMIT,
        },
        { status: 403 }
      );
    }

    if (client) {
      const { data: invoiceRow, error: invoiceErr } = await client
        .from('invoices')
        .select('id, amount')
        .eq('id', invoiceId)
        .maybeSingle();

      if (!invoiceErr && invoiceRow) {
        invoiceAmount = Number(invoiceRow.amount);

        let finalPhotoUrl = photoDataUrl;
        try {
          let uploadBytes: Buffer | null = null;
          let mimeType = 'image/jpeg';
          let ext = 'jpg';

          if (photoFile) {
            const arrayBuffer = await photoFile.arrayBuffer();
            uploadBytes = Buffer.from(arrayBuffer);
            mimeType = photoFile.type || 'image/jpeg';
            ext = mimeType.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'jpg';
          } else if (photoDataUrl.startsWith('data:image/')) {
            const match = photoDataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
            if (match) {
              mimeType = match[1];
              ext = mimeType.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'jpg';
              uploadBytes = Buffer.from(match[2], 'base64');
            }
          }

          if (uploadBytes) {
            const objectPath = `handshakes/${invoiceId}-${Date.now()}.${ext}`;
            const { error: uploadError } = await client.storage
              .from('vault')
              .upload(objectPath, uploadBytes, {
                contentType: mimeType,
                upsert: true,
              });

            if (!uploadError) {
              const { data: publicUrlData } = client.storage
                .from('vault')
                .getPublicUrl(objectPath);
              if (publicUrlData?.publicUrl) {
                finalPhotoUrl = publicUrlData.publicUrl;
              }
            }
          }
        } catch {
          // Fallback cleanly to base64 data URL if Storage bucket is unavailable
        }

        if (!finalPhotoUrl && photoFile) {
          const buf = Buffer.from(await photoFile.arrayBuffer());
          finalPhotoUrl = `data:${photoFile.type || 'image/jpeg'};base64,${buf.toString('base64')}`;
        }

        const timestamp = new Date().toISOString();
        const normalizedGps = gpsCoords || 'Not captured';
        const sha256Hash = generateDeliveryHash({
          invoiceId,
          amount: invoiceAmount,
          timestamp,
          gpsCoords: normalizedGps,
          photoUrl: finalPhotoUrl,
          verifiedEmail,
        });

        const { data: savedHandshake, error: upsertErr } = await client
          .from('delivery_handshakes')
          .upsert(
            {
              invoice_id: invoiceId,
              photo_url: finalPhotoUrl,
              signature_data_url: signatureDataUrl,
              gps_coords: gpsCoords || null,
              verified_email: verifiedEmail,
              sha256_hash: sha256Hash,
              verified_at: timestamp,
            },
            { onConflict: 'invoice_id' }
          )
          .select('*')
          .single();

        if (!upsertErr && savedHandshake) {
          return NextResponse.json({
            handshake: savedHandshake as DeliveryHandshake,
            monthlyCount: monthlyHandshakesCount + 1,
          });
        }
      }
    }

    // Fallback mode when Supabase env vars are not yet configured
    if (planOverride) {
      workspace = { ...workspace, plan: planOverride };
    }
    if (!invoiceAmount) {
      return NextResponse.json({ error: 'Invoice not found.' }, { status: 404 });
    }

    const timestamp = new Date().toISOString();
    let fallbackPhotoUrl = photoDataUrl;
    if (!fallbackPhotoUrl && photoFile) {
      const buf = Buffer.from(await photoFile.arrayBuffer());
      fallbackPhotoUrl = `data:${photoFile.type || 'image/jpeg'};base64,${buf.toString('base64')}`;
    }

    const sha256Hash = generateDeliveryHash({
      invoiceId,
      amount: invoiceAmount,
      timestamp,
      gpsCoords: gpsCoords || 'Not captured',
      photoUrl: fallbackPhotoUrl,
      verifiedEmail,
    });

    const fallbackRecord: DeliveryHandshake = {
      id: `local-${invoiceId}`,
      invoice_id: invoiceId,
      photo_url: fallbackPhotoUrl,
      signature_data_url: signatureDataUrl,
      gps_coords: gpsCoords || null,
      verified_email: verifiedEmail,
      sha256_hash: sha256Hash,
      verified_at: timestamp,
    };

    const res = NextResponse.json({
      handshake: fallbackRecord,
      monthlyCount: monthlyHandshakesCount + 1,
      demoFallback: true,
    });
    res.cookies.set(
      'duesflow_free_handshakes',
      String(monthlyHandshakesCount + 1),
      { path: '/', maxAge: 60 * 60 * 24 * 30 }
    );
    return res;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unexpected handshake verification error.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
