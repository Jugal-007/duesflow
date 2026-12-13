import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';
import { evaluateGate } from '@/lib/gates';
import { DEFAULT_WORKSPACE, getSupabase } from '@/lib/supabase';
import type { PlanTier, WorkspaceSettings } from '@/types/database';

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get('content-type') ?? '';
    if (!contentType.includes('multipart/form-data')) {
      return NextResponse.json(
        { error: 'Expected multipart/form-data with a GST invoice PDF or image file.' },
        { status: 400 }
      );
    }

    let formData: FormData;
    try {
      formData = await req.formData();
    } catch {
      return NextResponse.json(
        { error: 'Invalid multipart form payload.' },
        { status: 400 }
      );
    }
    const fileEntry = formData.get('file');
    const planRaw = formData.get('plan');
    const planOverride: PlanTier | null =
      planRaw === 'free' || planRaw === 'pro' ? planRaw : null;

    if (!(fileEntry instanceof File) || fileEntry.size === 0) {
      return NextResponse.json(
        { error: 'Please upload a GST invoice PDF or image file.' },
        { status: 400 }
      );
    }

    const client = getSupabase();
    let workspace: WorkspaceSettings = DEFAULT_WORKSPACE;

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
    }

    if (planOverride) {
      workspace = { ...workspace, plan: planOverride };
    }

    const gate = evaluateGate('ai_invoice_parse', workspace);
    if (!gate.allowed) {
      return NextResponse.json(
        { error: gate.description, code: 'UPGRADE_PRO' },
        { status: 403 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey.includes('your-gemini-api-key')) {
      return NextResponse.json(
        {
          error:
            'GEMINI_API_KEY is missing in .env.local. Add your Gemini API key to enable live GST PDF/image extraction.',
        },
        { status: 500 }
      );
    }

    const buffer = Buffer.from(await fileEntry.arrayBuffer());
    const base64Data = buffer.toString('base64');
    const mimeType = fileEntry.type || 'application/pdf';

    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            {
              text: 'Extract the Indian B2B GST invoice details from this document. Return buyer_name (the billed-to customer name, not the seller), gstin (15-character buyer GSTIN if visible, else empty string), invoice_no, amount (grand total numeric INR value without currency symbols or commas), issue_date (YYYY-MM-DD), and due_date (YYYY-MM-DD, or 30 days after issue_date if not explicitly printed).',
            },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            buyer_name: { type: Type.STRING },
            gstin: { type: Type.STRING },
            invoice_no: { type: Type.STRING },
            amount: { type: Type.NUMBER },
            issue_date: { type: Type.STRING },
            due_date: { type: Type.STRING },
          },
          required: ['buyer_name', 'invoice_no', 'amount', 'issue_date', 'due_date'],
        },
      },
    });

    const rawText = response.text?.trim() ?? '';
    if (!rawText) {
      return NextResponse.json(
        { error: 'Gemini returned an empty response while parsing the invoice.' },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(rawText) as {
      buyer_name?: string;
      gstin?: string;
      invoice_no?: string;
      amount?: number;
      issue_date?: string;
      due_date?: string;
    };

    return NextResponse.json({
      buyer_name: parsed.buyer_name ?? '',
      gstin: parsed.gstin ?? '',
      invoice_no: parsed.invoice_no ?? '',
      amount: Number(parsed.amount ?? 0),
      issue_date: parsed.issue_date ?? new Date().toISOString().slice(0, 10),
      due_date:
        parsed.due_date ??
        new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to parse GST invoice.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
