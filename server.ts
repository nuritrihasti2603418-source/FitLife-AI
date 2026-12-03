import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

interface FirebaseConfigFile {
  projectId: string;
}

function loadFirebaseProjectId(): string {
  try {
    const raw = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as FirebaseConfigFile;
    return parsed.projectId || '';
  } catch {
    return '';
  }
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();

let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getGooglePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && now < certsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(GOOGLE_CERTS_URL);
  if (!resp.ok) {
    throw new Error('Gagal memuat sertifikat publik autentikasi.');
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSeconds = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = (await resp.json()) as Record<string, string>;
  certsExpiresAt = now + maxAgeSeconds * 1000;
  return cachedCerts;
}

function decodeBase64Url(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4;
  const padded = pad ? normalized + '='.repeat(4 - pad) : normalized;
  return Buffer.from(padded, 'base64');
}

interface VerifiedUser {
  uid: string;
  emailVerified: boolean;
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedUser> {
  if (!FIREBASE_PROJECT_ID) {
    throw new Error('Konfigurasi proyek Firebase tidak tersedia di server.');
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Format token autentikasi tidak valid.');
  }
  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(decodeBase64Url(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email_verified?: boolean;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Algoritma token tidak didukung.');
  }
  let certs = await getGooglePublicCerts();
  let certPem = certs[header.kid];
  if (!certPem) {
    certs = await getGooglePublicCerts(true);
    certPem = certs[header.kid];
  }
  if (!certPem) {
    throw new Error('Kunci verifikasi token tidak ditemukan.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const isSignatureValid = verifier.verify(certPem, decodeBase64Url(signatureB64));
  if (!isSignatureValid) {
    throw new Error('Tanda tangan token tidak valid.');
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (payload.aud !== FIREBASE_PROJECT_ID) {
    throw new Error('Audience token tidak sesuai.');
  }
  if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) {
    throw new Error('Issuer token tidak sesuai.');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Subject pengguna tidak valid.');
  }
  if (!payload.exp || payload.exp <= nowSeconds) {
    throw new Error('Sesi autentikasi telah kedaluwarsa. Silakan masuk kembali.');
  }

  return {
    uid: payload.sub,
    emailVerified: Boolean(payload.email_verified),
  };
}

interface AuthedRequest extends Request {
  user?: VerifiedUser;
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Autentikasi diperlukan untuk menggunakan layanan AI.' });
      return;
    }
    const token = authHeader.slice(7).trim();
    const verified = await verifyFirebaseIdToken(token);
    if (!verified.emailVerified) {
      res.status(403).json({ error: 'Email akun harus terverifikasi terlebih dahulu.' });
      return;
    }
    req.user = verified;
    next();
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Autentikasi gagal.';
    res.status(401).json({ error: message });
  }
}

const SYSTEM_INSTRUCTION = `Anda adalah Asisten Kesehatan & Pendamping Perawatan FitLife AI (modul FitLife AI dan FitLife Care).
Berbahasa Indonesia secara jelas, tenang, empatik, mudah dipahami lansia, keluarga, dan caregiver.

KEMAMPUAN YANG DIIZINKAN:
1. Menjelaskan informasi kesehatan umum, kebugaran ringan, hidrasi, dan pola tidur sehat.
2. Merangkum aktivitas langkah harian, jarak, durasi, dan membandingkan pola aktivitas mingguan/bulanan.
3. Membantu menyusun rutinitas harian yang lembut dan realistis (jadwal makan, minum, aktivitas ringan).
4. Memberikan edukasi umum seputar demensia dan Alzheimer untuk keluarga dan caregiver.
5. Membantu caregiver merapikan catatan observasi harian agar terstruktur.
6. Menghasilkan draf ringkasan terstruktur untuk dibawa saat konsultasi dengan dokter.

BATASAN MEDIS & KEAMANAN MUTLAK (DILARANG KERAS):
- DILARANG mendiagnosis penyakit atau gangguan medis apa pun.
- DILARANG menentukan atau menebak stadium Alzheimer atau tingkat keparahan demensia.
- DILARANG mengubah, menambah, mengurangi, atau merekomendasikan dosis obat apa pun. Selalu arahkan keputusan obat ke dokter/apoteker.
- DILARANG menggantikan peran dokter atau tenaga medis profesional.
- DILARANG menyatakan bahwa pasien pasti aman hanya berdasarkan data lokasi GPS.
- DILARANG menyimpulkan perburukan demensia hanya berdasarkan penurunan jumlah langkah.

Selalu sertakan pengingat singkat dan tenang bahwa informasi ini bersifat pendampingan dan bukan pengganti konsultasi dokter apabila topik menyentuh keluhan klinis atau perubahan kondisi.`;

interface MinimizedContext {
  role?: string;
  recentTotalSteps?: number;
  recentAvgSteps?: number;
  previousTotalSteps?: number;
  weeklyTrendDeltaPercent?: number;
  recentDistanceKm?: number;
  recentCaloriesKcal?: number;
  recentDurationMinutes?: number;
  activeDaysCount?: number;
  routineCompletionPercent?: number;
  recentMoodTrend?: string[];
  mobilityLevel?: string;
  targetSteps?: number;
}

function sanitizeContext(raw: unknown): MinimizedContext {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  const safe: MinimizedContext = {};
  if (typeof obj.role === 'string') safe.role = obj.role.slice(0, 30);
  if (typeof obj.recentTotalSteps === 'number' && Number.isFinite(obj.recentTotalSteps)) {
    safe.recentTotalSteps = Math.max(0, Math.min(2000000, Math.round(obj.recentTotalSteps)));
  }
  if (typeof obj.recentAvgSteps === 'number' && Number.isFinite(obj.recentAvgSteps)) {
    safe.recentAvgSteps = Math.max(0, Math.min(200000, Math.round(obj.recentAvgSteps)));
  }
  if (typeof obj.previousTotalSteps === 'number' && Number.isFinite(obj.previousTotalSteps)) {
    safe.previousTotalSteps = Math.max(0, Math.min(2000000, Math.round(obj.previousTotalSteps)));
  }
  if (
    typeof obj.weeklyTrendDeltaPercent === 'number' &&
    Number.isFinite(obj.weeklyTrendDeltaPercent)
  ) {
    safe.weeklyTrendDeltaPercent = Math.max(-100, Math.min(1000, Math.round(obj.weeklyTrendDeltaPercent)));
  }
  if (typeof obj.recentDistanceKm === 'number' && Number.isFinite(obj.recentDistanceKm)) {
    safe.recentDistanceKm = Math.max(0, Math.min(5000, Number(obj.recentDistanceKm.toFixed(2))));
  }
  if (typeof obj.recentCaloriesKcal === 'number' && Number.isFinite(obj.recentCaloriesKcal)) {
    safe.recentCaloriesKcal = Math.max(0, Math.min(200000, Math.round(obj.recentCaloriesKcal)));
  }
  if (typeof obj.recentDurationMinutes === 'number' && Number.isFinite(obj.recentDurationMinutes)) {
    safe.recentDurationMinutes = Math.max(0, Math.min(50000, Math.round(obj.recentDurationMinutes)));
  }
  if (typeof obj.activeDaysCount === 'number' && Number.isFinite(obj.activeDaysCount)) {
    safe.activeDaysCount = Math.max(0, Math.min(365, Math.round(obj.activeDaysCount)));
  }
  if (typeof obj.routineCompletionPercent === 'number' && Number.isFinite(obj.routineCompletionPercent)) {
    safe.routineCompletionPercent = Math.max(0, Math.min(100, Math.round(obj.routineCompletionPercent)));
  }
  if (Array.isArray(obj.recentMoodTrend)) {
    safe.recentMoodTrend = obj.recentMoodTrend
      .filter((item): item is string => typeof item === 'string')
      .slice(0, 7)
      .map((s) => s.slice(0, 24));
  }
  if (typeof obj.mobilityLevel === 'string') safe.mobilityLevel = obj.mobilityLevel.slice(0, 24);
  if (typeof obj.targetSteps === 'number' && Number.isFinite(obj.targetSteps)) {
    safe.targetSteps = Math.max(500, Math.min(50000, Math.round(obj.targetSteps)));
  }
  return safe;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi pada server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const rawMsg = err instanceof Error ? err.message : String(err || 'Gagal menghubungi layanan Gemini AI.');
  if (rawMsg.includes('GEMINI_API_KEY belum dikonfigurasi')) {
    return {
      status: 503,
      message: 'Kunci API Gemini belum dikonfigurasi pada server (periksa Settings > Secrets).',
    };
  }
  if (rawMsg.includes('PERMISSION_DENIED') || rawMsg.includes('API_KEY_INVALID')) {
    return {
      status: 502,
      message: 'Kunci API Gemini tidak valid atau ditolak. Periksa pengaturan di Settings > Secrets.',
    };
  }
  if (rawMsg.includes('RESOURCE_EXHAUSTED') || rawMsg.includes('429')) {
    return {
      status: 429,
      message: 'Batas kuota permintaan Gemini AI sedang penuh. Tunggu beberapa saat lalu coba lagi.',
    };
  }
  if (rawMsg.includes('NOT_FOUND') || rawMsg.includes('404')) {
    return {
      status: 502,
      message: 'Model Gemini AI yang diminta tidak tersedia saat ini.',
    };
  }
  console.error('Gemini API unexpected error:', err);
  return {
    status: 500,
    message: 'Terjadi kendala sementara saat menghubungi layanan AI. Silakan coba beberapa saat lagi.',
  };
}

async function callGeminiWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : '';
      const nonRetryable =
        msg.includes('GEMINI_API_KEY belum dikonfigurasi') ||
        msg.includes('API_KEY_INVALID') ||
        msg.includes('PERMISSION_DENIED') ||
        msg.includes('400') ||
        msg.includes('404');
      if (nonRetryable || attempt === maxRetries) {
        throw err;
      }
      const delayMs = 500 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'fitlife-ai' });
  });

  app.post('/api/ai/chat', requireAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const body = req.body as {
        message?: unknown;
        consentGranted?: unknown;
        includeContext?: unknown;
        minimizedContext?: unknown;
        history?: unknown;
      };

      if (body.consentGranted !== true) {
        res.status(403).json({
          error: 'Persetujuan penggunaan AI belum diaktifkan di halaman Privasi & Persetujuan.',
        });
        return;
      }

      if (typeof body.message !== 'string' || body.message.trim().length === 0) {
        res.status(400).json({ error: 'Pesan tidak boleh kosong.' });
        return;
      }

      const userMessage = body.message.trim().slice(0, 2000);
      const safeContext = body.includeContext === true ? sanitizeContext(body.minimizedContext) : null;

      const historyParts: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
      if (Array.isArray(body.history)) {
        for (const item of body.history.slice(-8)) {
          if (
            item &&
            typeof item === 'object' &&
            ((item as { role?: string }).role === 'user' || (item as { role?: string }).role === 'model') &&
            typeof (item as { text?: unknown }).text === 'string'
          ) {
            historyParts.push({
              role: (item as { role: 'user' | 'model' }).role,
              parts: [{ text: (item as { text: string }).text.slice(0, 1500) }],
            });
          }
        }
      }

      const contextBanner = safeContext
        ? `[Ringkasan Konteks Tanpa PII — disetujui pengguna]: ${JSON.stringify(safeContext)}\n\n`
        : '[Mode Tanpa Konteks Kesehatan Pribadi]\n\n';

      const ai = getGeminiClient();
      const contents = [
        ...historyParts,
        {
          role: 'user' as const,
          parts: [{ text: `${contextBanner}Pertanyaan Pengguna: ${userMessage}` }],
        },
      ];

      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      const reply = response.text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'Respons AI kosong. Silakan coba kembali.' });
        return;
      }

      res.json({ reply });
    } catch (err) {
      const mapped = formatGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/ai/chat/stream', requireAuth, async (req: AuthedRequest, res: Response) => {
    const body = req.body as {
      message?: unknown;
      consentGranted?: unknown;
      includeContext?: unknown;
      minimizedContext?: unknown;
      history?: unknown;
    };

    if (body.consentGranted !== true) {
      res.status(403).json({
        error: 'Persetujuan penggunaan AI belum diaktifkan di halaman Privasi & Persetujuan.',
      });
      return;
    }

    if (typeof body.message !== 'string' || body.message.trim().length === 0) {
      res.status(400).json({ error: 'Pesan tidak boleh kosong.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const writeEvent = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    try {
      const userMessage = body.message.trim().slice(0, 2000);
      const safeContext = body.includeContext === true ? sanitizeContext(body.minimizedContext) : null;

      const historyParts: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
      if (Array.isArray(body.history)) {
        for (const item of body.history.slice(-8)) {
          if (
            item &&
            typeof item === 'object' &&
            ((item as { role?: string }).role === 'user' || (item as { role?: string }).role === 'model') &&
            typeof (item as { text?: unknown }).text === 'string'
          ) {
            historyParts.push({
              role: (item as { role: 'user' | 'model' }).role,
              parts: [{ text: (item as { text: string }).text.slice(0, 1500) }],
            });
          }
        }
      }

      const contextBanner = safeContext
        ? `[Ringkasan Konteks Tanpa PII — disetujui pengguna]: ${JSON.stringify(safeContext)}\n\n`
        : '[Mode Tanpa Konteks Kesehatan Pribadi]\n\n';

      const ai = getGeminiClient();
      const contents = [
        ...historyParts,
        {
          role: 'user' as const,
          parts: [{ text: `${contextBanner}Pertanyaan Pengguna: ${userMessage}` }],
        },
      ];

      const streamResp = await callGeminiWithRetry(() =>
        ai.models.generateContentStream({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      let emitted = false;
      for await (const chunk of streamResp) {
        if (res.destroyed) break;
        const delta = chunk.text;
        if (delta) {
          emitted = true;
          writeEvent({ delta });
        }
      }

      if (!emitted) {
        writeEvent({ error: 'Respons AI kosong. Silakan coba kembali.' });
      } else {
        writeEvent({ done: true });
      }
      res.end();
    } catch (err) {
      const mapped = formatGeminiError(err);
      writeEvent({ error: mapped.message });
      res.end();
    }
  });

  app.post('/api/ai/suggest-routine', requireAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const body = req.body as {
        consentGranted?: unknown;
        focus?: unknown;
        preferences?: unknown;
        minimizedContext?: unknown;
      };

      if (body.consentGranted !== true) {
        res.status(403).json({
          error: 'Persetujuan AI belum diaktifkan di halaman Privasi & Persetujuan.',
        });
        return;
      }

      const focus =
        typeof body.focus === 'string' && body.focus.trim()
          ? body.focus.trim().slice(0, 80)
          : 'Rutinitas harian seimbang';
      const preferences =
        typeof body.preferences === 'string' && body.preferences.trim()
          ? body.preferences.trim().slice(0, 400)
          : 'Tidak ada catatan preferensi tambahan.';
      const safeContext = sanitizeContext(body.minimizedContext);

      const ai = getGeminiClient();
      const prompt = `Susun 4 sampai 6 jadwal rutinitas harian yang lembut, aman, dan realistis untuk pendampingan kesehatan lansia/pasien tanpa menyertakan nama/PII atau mengubah dosis obat.
Fokus jadwal: ${focus}
Preferensi pengguna: ${preferences}
Konteks anonim: ${JSON.stringify(safeContext)}

ATURAN FIELD JSON:
- overview: ringkasan singkat 1-2 kalimat dalam Bahasa Indonesia tentang tujuan jadwal ini.
- routines: array berisi 4-6 item dengan field:
  - title: judul singkat (maks 50 karakter)
  - category: pilih HANYA salah satu dari "meal", "hydration", "medication", "movement", "cognitive"
  - scheduledTime: format jam 24-jam "HH:MM" (contoh "07:30", "10:00", "16:30")
  - instruction: instruksi singkat & tenang (maks 100 karakter). Untuk category "medication", hanya tulis pengingat umum "Minum obat sesuai jadwal & dosis instruksi dokter" dan JANGAN pernah menyebut nama obat atau dosis.`;

      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                overview: { type: Type.STRING },
                routines: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      category: { type: Type.STRING },
                      scheduledTime: { type: Type.STRING },
                      instruction: { type: Type.STRING },
                    },
                    required: ['title', 'category', 'scheduledTime', 'instruction'],
                  },
                },
              },
              required: ['overview', 'routines'],
            },
          },
        })
      );

      const rawJson = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawJson) as {
        overview?: string;
        routines?: Array<{
          title?: string;
          category?: string;
          scheduledTime?: string;
          instruction?: string;
        }>;
      };

      const validCategories = new Set(['meal', 'hydration', 'medication', 'movement', 'cognitive']);
      const routines = (parsed.routines || [])
        .slice(0, 6)
        .map((item) => {
          const cat = validCategories.has(String(item.category))
            ? String(item.category)
            : 'movement';
          const timeMatch = String(item.scheduledTime || '').match(/^([01]\d|2[0-3]):([0-5]\d)$/);
          return {
            title: String(item.title || 'Aktivitas Harian').trim().slice(0, 80),
            category: cat as 'meal' | 'hydration' | 'medication' | 'movement' | 'cognitive',
            scheduledTime: timeMatch ? timeMatch[0] : '08:00',
            instruction: String(item.instruction || '').trim().slice(0, 180),
          };
        })
        .filter((r) => r.title.length > 0);

      if (routines.length === 0) {
        res.status(502).json({ error: 'Gagal menghasilkan rekomendasi jadwal yang valid.' });
        return;
      }

      res.json({
        overview: String(parsed.overview || 'Rekomendasi rutinitas harian yang lembut.').slice(0, 300),
        routines,
      });
    } catch (err) {
      const mapped = formatGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/ai/consultation-summary', requireAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const body = req.body as {
        consentGranted?: unknown;
        periodLabel?: unknown;
        minimizedContext?: unknown;
        careHighlights?: unknown;
      };

      if (body.consentGranted !== true) {
        res.status(403).json({
          error: 'Persetujuan AI diperlukan untuk membuat ringkasan konsultasi dokter.',
        });
        return;
      }

      const periodLabel =
        typeof body.periodLabel === 'string' && body.periodLabel.trim()
          ? body.periodLabel.trim().slice(0, 60)
          : '7 Hari Terakhir';
      const safeContext = sanitizeContext(body.minimizedContext);
      const highlights = Array.isArray(body.careHighlights)
        ? body.careHighlights
            .filter((h): h is string => typeof h === 'string')
            .slice(0, 10)
            .map((h) => h.slice(0, 200))
        : [];

      const ai = getGeminiClient();
      const prompt = `Buat ringkasan terstruktur (tanpa data identitas pribadi) untuk membantu keluarga/caregiver saat berkonsultasi dengan dokter.
Periode: ${periodLabel}
Metrik Aktivitas & Rutinitas (Anonim): ${JSON.stringify(safeContext)}
Catatan Observasi Non-PII: ${JSON.stringify(highlights)}

Formatkan dalam bagian yang rapi:
1. Ringkasan Aktivitas Harian & Perbandingan Pola
2. Kepatuhan Jadwal Harian (makan, hidrasi, pengingat obat sesuai instruksi dokter)
3. Pola Suasana Hati & Observasi Caregiver
4. Daftar Pertanyaan yang Disarankan untuk Dokter
5. Pengingat Batasan (bahwa ringkasan ini bukan diagnosis atau rekomendasi perubahan dosis).`;

      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      const summary = response.text?.trim();
      if (!summary) {
        res.status(502).json({ error: 'Gagal menghasilkan ringkasan.' });
        return;
      }
      res.json({ summary });
    } catch (err) {
      const mapped = formatGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/ai/structure-care-note', requireAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const body = req.body as {
        consentGranted?: unknown;
        rawNote?: unknown;
        mood?: unknown;
        appetite?: unknown;
      };

      if (body.consentGranted !== true) {
        res.status(403).json({ error: 'Persetujuan AI belum diaktifkan.' });
        return;
      }
      if (typeof body.rawNote !== 'string' || !body.rawNote.trim()) {
        res.status(400).json({ error: 'Catatan mentah harus diisi.' });
        return;
      }

      const ai = getGeminiClient();
      const prompt = `Rapikan catatan caregiver berikut menjadi catatan Care Journal yang objektif, tenang, singkat, dan mudah dibaca keluarga maupun dokter (maksimal 120 kata, tanpa menyertakan nama/identitas pribadi atau menyimpulkan diagnosis/stadium penyakit):
Suasana hati: ${typeof body.mood === 'string' ? body.mood.slice(0, 30) : '-'}
Nafsu makan: ${typeof body.appetite === 'string' ? body.appetite.slice(0, 30) : '-'}
Catatan mentah: ${body.rawNote.trim().slice(0, 800)}`;

      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      const structuredNote = response.text?.trim();
      if (!structuredNote) {
        res.status(502).json({ error: 'Gagal menyusun catatan.' });
        return;
      }
      res.json({ structuredNote });
    } catch (err) {
      const mapped = formatGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const isHmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: { server: httpServer },
        allowedHosts: true,
        hmr: isHmrDisabled ? false : true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`FitLife AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
