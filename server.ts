import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface ParsePdfBody {
  pdfBase64?: unknown;
  startPage?: unknown;
  endPage?: unknown;
}

interface ParsedVoterRaw {
  page?: number | string;
  serial?: string;
  name?: string;
  voterNo?: string;
  father?: string;
  mother?: string;
  occupation?: string;
  dob?: string;
  address?: string;
  rawText?: string;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function generateWithRetry(
  ai: GoogleGenAI,
  pdfBase64: string,
  startPage: number,
  endPage: number
) {
  const maxAttempts = 3;
  let lastError: unknown;

  const prompt = [
    `এই PDF অংশটি ভোটার তালিকার পৃষ্ঠা ${startPage} থেকে ${endPage} পর্যন্ত।`,
    `প্রতিটি পৃষ্ঠায় থাকা সকল ভোটারের তথ্য JSON অ্যারে আকারে দাও।`,
    `- কোনো ভোটার "মাইগ্রেট হয়েছে" বা স্থানান্তরিত হলে name="", voterNo="" রেখে rawText-এ যেমন আছে (যেমন "০১৫. মাইগ্রেট হয়েছে") তা দাও।`,
    `- সাধারণ ভোটারের ক্ষেত্রে rawText খালি ("") রাখো; শুধু page, serial (বাংলা সংখ্যায় যেমন "০০১"), name, voterNo, father, mother, occupation, dob, address দাও।`,
    `- পৃষ্ঠায় কোনো ভোটার না থাকলে [] দাও। বাংলা বানান ও সংখ্যা হুবহু রাখো।`,
  ].join('\n');

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'models/gemini-3.5-flash-lite',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: 'application/pdf',
                data: pdfBase64,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
          systemInstruction:
            'You are a fast, accurate Bangladeshi voter list PDF parser. Extract every voter entry strictly into the JSON schema.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                page: { type: Type.INTEGER, description: 'Page number of the voter entry' },
                serial: { type: Type.STRING, description: 'Serial number e.g. ০০১' },
                name: { type: Type.STRING, description: 'Voter full name' },
                voterNo: { type: Type.STRING, description: 'Voter ID number' },
                father: { type: Type.STRING, description: 'Father or husband name' },
                mother: { type: Type.STRING, description: 'Mother name' },
                occupation: { type: Type.STRING, description: 'Occupation' },
                dob: { type: Type.STRING, description: 'Date of birth' },
                address: { type: Type.STRING, description: 'Full address' },
                rawText: { type: Type.STRING, description: 'Only for migrated entries; empty otherwise' },
              },
              required: ['page', 'serial', 'name', 'voterNo', 'father', 'mother', 'occupation', 'dob', 'address'],
            },
          },
        },
      });
      return response;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isRetryable = msg.includes('429') || msg.includes('503') || msg.includes('UNAVAILABLE');
      if (!isRetryable || attempt === maxAttempts) {
        throw err;
      }
      const waitTime = msg.includes('429') ? 15000 * attempt : 1000 * attempt;
      await new Promise((resolve) => setTimeout(resolve, waitTime));
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/parse-pdf', async (req, res) => {
    const body = (req.body ?? {}) as ParsePdfBody;
    const rawBase64 = typeof body.pdfBase64 === 'string' ? body.pdfBase64.trim() : '';
    const startPage = typeof body.startPage === 'number' && Number.isInteger(body.startPage) && body.startPage >= 1
      ? body.startPage
      : 1;
    const endPage = typeof body.endPage === 'number' && Number.isInteger(body.endPage) && body.endPage >= startPage
      ? body.endPage
      : startPage;

    if (!rawBase64) {
      res.status(400).json({ error: 'PDF ফাইল ডাটা পাওয়া যায়নি।' });
      return;
    }

    const cleanBase64 = rawBase64.replace(/^data:application\/pdf;base64,/i, '');
    if (cleanBase64.length > 22_000_000) {
      res.status(413).json({ error: 'PDF অংশটি আকারে খুব বড়। অনুগ্রহ করে ছোট অংশে আপলোড করুন।' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(500).json({
        error: 'সার্ভারে GEMINI_API_KEY সেট করা নেই। Settings > Secrets প্যানেল থেকে কী যুক্ত করুন।',
      });
      return;
    }

    try {
      const response = await generateWithRetry(ai, cleanBase64, startPage, endPage);
      const rawText = (response.text ?? '[]').trim();
      let parsed: ParsedVoterRaw[] = [];
      try {
        const jsonVal = JSON.parse(rawText) as unknown;
        if (Array.isArray(jsonVal)) {
          parsed = jsonVal as ParsedVoterRaw[];
        }
      } catch {
        res.status(502).json({ error: 'AI থেকে সঠিক JSON ফরম্যাট পাওয়া যায়নি। আবার চেষ্টা করুন।' });
        return;
      }

      const voters = parsed.map((item) => ({
        page: typeof item.page === 'number' || typeof item.page === 'string' ? item.page : startPage,
        serial: typeof item.serial === 'string' ? item.serial.trim() : undefined,
        name: typeof item.name === 'string' ? item.name.trim() : '',
        voterNo: typeof item.voterNo === 'string' ? item.voterNo.trim() : '',
        father: typeof item.father === 'string' ? item.father.trim() : '',
        mother: typeof item.mother === 'string' ? item.mother.trim() : '',
        occupation: typeof item.occupation === 'string' ? item.occupation.trim() : '',
        dob: typeof item.dob === 'string' ? item.dob.trim() : '',
        address: typeof item.address === 'string' ? item.address.trim() : '',
        rawText: typeof item.rawText === 'string' ? item.rawText.trim() : '',
      }));

      res.json({ voters });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'PDF প্রক্রিয়াকরণে ত্রুটি হয়েছে।';
      const status =
        message.includes('403') || message.includes('PERMISSION_DENIED')
          ? 403
          : message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
            ? 429
            : 500;
      res.status(status).json({
        error:
          status === 429
            ? 'অনুরোধের সীমা অতিক্রম হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
            : status === 403
              ? 'API কী অনুমতি পায়নি। Settings > Secrets প্যানেলে GEMINI_API_KEY যাচাই করুন।'
              : `PDF পড়তে সমস্যা হয়েছে: ${message}`,
      });
    }
  });

  const httpServer = http.createServer(app);

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Not found');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
