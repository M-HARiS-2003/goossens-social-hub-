import crypto from 'node:crypto';
import { NextResponse } from 'next/server';

const MONTHLY_CAP = 60;
const DAILY_CAP = 10;

const responseCache = new Map<string, { linkedin: string; facebook: string; instagram: string }>();
const usageState = {
  monthKey: '',
  monthCount: 0,
  dateKey: '',
  dayCount: 0,
};

function getDateKeys() {
  const now = new Date();
  const dateKey = now.toISOString().slice(0, 10);
  const monthKey = dateKey.slice(0, 7);
  if (usageState.monthKey !== monthKey) {
    usageState.monthKey = monthKey;
    usageState.monthCount = 0;
  }
  if (usageState.dateKey !== dateKey) {
    usageState.dateKey = dateKey;
    usageState.dayCount = 0;
  }
}

function buildTemplateCaptions(spec: string) {
  return {
    linkedin: `Direct inzetbaar vanuit onze loods in Lochristi: ${spec}.\n\nVolledig nagekeken door onze eigen techniekers en binnen 3 werkdagen geleverd.\n\nAdvies nodig over het juiste toestel voor uw magazijn? Bel Kris rechtstreeks op 09 356 39 69.`,
    facebook: `Nieuw in voorraad in Lochristi: ${spec}.\n\nVolledig gecontroleerd en klaar voor snelle levering. Interesse of testrit? Bel 09 356 39 69.`,
    instagram: `Direct leverbaar vanuit Lochristi: ${spec}.\nNagezien in eigen atelier · Levering binnen 3 dagen · Bel 09 356 39 69.`,
  };
}

export async function POST(request: Request) {
  let rawSpec = '';
  try {
    const body = (await request.json()) as { spec?: string };
    rawSpec = String(body?.spec || '').trim().slice(0, 500);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (!rawSpec) {
    return NextResponse.json({ error: 'Spec text is required.' }, { status: 400 });
  }

  getDateKeys();
  const hash = crypto.createHash('sha256').update(rawSpec.toLowerCase()).digest('hex');

  const cached = responseCache.get(hash);
  if (cached) {
    return NextResponse.json({
      source: 'cache',
      usedThisMonth: usageState.monthCount,
      monthlyCap: MONTHLY_CAP,
      captions: cached,
    });
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || usageState.monthCount >= MONTHLY_CAP || usageState.dayCount >= DAILY_CAP) {
    return NextResponse.json({
      source: 'template',
      usedThisMonth: usageState.monthCount,
      monthlyCap: MONTHLY_CAP,
      captions: buildTemplateCaptions(rawSpec),
    });
  }

  const prompt = `Je schrijft nuchtere, professionele Vlaamse (Belgisch-Nederlandse) social-mediaberichten voor Goossens Heftrucks BV in Lochristi (telefoon 09 356 39 69, snelle levering binnen 3 werkdagen, persoonlijke aanpak).
Regels:
- Geen marketinghype, geen uitroeptekens-spam, geen em-dashes (—).
- Geef een geldig JSON-object terug met exact deze 3 sleutels: "linkedin", "facebook", "instagram".
- "linkedin": zakelijk en concreet voor B2B-magazijnbeheerders (max 5 zinnen).
- "facebook": warm en lokaal voor Belgische KMO's (max 4 zinnen).
- "instagram": kort en krachtig zonder hashtags (max 3 zinnen).

Machinegegevens: ${rawSpec}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            maxOutputTokens: 600,
            temperature: 0.5,
          },
        }),
      }
    );

    if (!res.ok) {
      throw new Error(`Gemini HTTP ${res.status}`);
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
    };

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = JSON.parse(text) as {
      linkedin?: string;
      facebook?: string;
      instagram?: string;
    };

    if (!parsed.linkedin || !parsed.facebook || !parsed.instagram) {
      throw new Error('Incomplete JSON from Gemini');
    }

    const captions = {
      linkedin: parsed.linkedin.trim(),
      facebook: parsed.facebook.trim(),
      instagram: parsed.instagram.trim(),
    };

    usageState.monthCount += 1;
    usageState.dayCount += 1;
    responseCache.set(hash, captions);

    return NextResponse.json({
      source: 'gemini',
      usedThisMonth: usageState.monthCount,
      monthlyCap: MONTHLY_CAP,
      tokensIn: data.usageMetadata?.promptTokenCount ?? 0,
      tokensOut: data.usageMetadata?.candidatesTokenCount ?? 0,
      captions,
    });
  } catch {
    return NextResponse.json({
      source: 'template',
      usedThisMonth: usageState.monthCount,
      monthlyCap: MONTHLY_CAP,
      captions: buildTemplateCaptions(rawSpec),
    });
  }
}
