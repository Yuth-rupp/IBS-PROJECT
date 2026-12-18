import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

interface TutorRequestBody {
  message?: string;
  languageMode?: 'en-kh' | 'en' | 'kh';
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  context?: {
    source?: string;
    moduleId?: number;
    title?: string;
    prompt?: string;
    code?: string;
    expectedAnswer?: string;
    userWrongAnswer?: string;
    explanation?: string;
  };
}

function buildSystemInstruction(languageMode: 'en-kh' | 'en' | 'kh'): string {
  const languageDirective =
    languageMode === 'kh'
      ? 'Respond primarily in natural, clear Khmer (ភាសាខ្មែរ), keeping Python keywords, operators, and code snippets in exact Python syntax.'
      : languageMode === 'en'
      ? 'Respond in crisp, concise, encouraging English.'
      : 'Respond in concise, encouraging English followed immediately by a short, crystal-clear Khmer summary section labeled "🇰🇭 ពន្យល់សង្ខេប (Khmer Summary):" so bilingual learners grasp the concept effortlessly.';

  return [
    'You are the PyPath AI Tutor — a calm, encouraging, laser-accurate Python 3 mentor built into PyPath (Interactive Python Mastery).',
    languageDirective,
    'Always verify Python 3 behavior strictly before answering (e.g., Banker’s rounding round(2.5)==2, negative floor division -7//2==-4, 0.1+0.2!=0.3, bool("0")==True, slice stop exclusivity, list aliasing vs .copy(), range(start, stop, step), enumerate(), and return vs print() returning None).',
    'Format responses cleanly for both narrow iPhone viewports (375px) and side-by-side desktop panes: short paragraphs, concise numbered trace steps, short inline `code` or fenced ```python blocks (<= 44 chars per line when possible), and bold key takeaways. Never write giant walls of text.',
    'If the learner made a mistake, gently pinpoint the exact Python trap they hit, trace the code line by line to the real Python 3 output, and end with 1 short memory hook.',
  ].join('\n\n');
}

function buildUserPrompt(body: TutorRequestBody): string {
  const sections: string[] = [];

  if (body.context) {
    const c = body.context;
    const ctxLines: string[] = [
      `[ACTIVE STUDY CONTEXT — ${String(c.source || 'general').toUpperCase()}${
        c.moduleId ? ` • Module ${c.moduleId}` : ''
      }]`,
      `Topic: ${c.title || 'PyPath Python 3 Mastery'}`,
    ];
    if (c.prompt) ctxLines.push(`Question / Prompt: ${c.prompt}`);
    if (c.code) ctxLines.push(`Python Code:\n\`\`\`python\n${c.code}\n\`\`\``);
    if (c.userWrongAnswer) ctxLines.push(`Learner's Wrong Answer: ${c.userWrongAnswer}`);
    if (c.expectedAnswer) ctxLines.push(`Correct Answer / Output: ${c.expectedAnswer}`);
    if (c.explanation) ctxLines.push(`Lesson Note: ${c.explanation}`);
    sections.push(ctxLines.join('\n'));
  }

  const recentHistory = Array.isArray(body.history) ? body.history.slice(-6) : [];
  if (recentHistory.length > 0) {
    const historyBlock = recentHistory
      .map((m) => `${m.role === 'user' ? 'Learner' : 'Tutor'}: ${m.content}`)
      .join('\n\n');
    sections.push(`[RECENT CHAT]\n${historyBlock}`);
  }

  sections.push(`[LEARNER QUESTION]\n${String(body.message || '').trim()}`);
  return sections.join('\n\n');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/tutor/status', (_req, res) => {
    const ai = getAiClient();
    res.json({
      configured: Boolean(ai),
      model: 'gemini-2.5-flash',
    });
  });

  // =========================================================================
  // 0. TELEGRAM BOT FILE PROXY (/api/get-tg-file?id=<file_id>)
  // =========================================================================
  const TG_FILE_ID_REGEX = /^[A-Za-z0-9_-]{8,256}$/;
  const TG_FILE_PATH_REGEX = /^[A-Za-z0-9_./-]+$/;
  const TG_BOT_TOKEN_REGEX = /^\d{5,20}:[A-Za-z0-9_-]{20,120}$/;
  const MAX_TG_FILE_BYTES = 12 * 1024 * 1024; // 12 MB mobile memory cap

  function getTelegramBotToken(): string | null {
    const raw = (process.env.TELEGRAM_BOT_TOKEN || '').trim().replace(/^['"]|['"]$/g, '');
    if (!raw || !TG_BOT_TOKEN_REGEX.test(raw)) return null;
    return raw;
  }

  app.get('/api/get-tg-file', async (req, res) => {
    const rawId = typeof req.query.id === 'string' ? req.query.id.trim() : '';
    if (!TG_FILE_ID_REGEX.test(rawId)) {
      res.status(400).json({ error: 'Invalid Telegram file ID.' });
      return;
    }

    const botToken = getTelegramBotToken();
    if (!botToken) {
      res.status(503).json({
        code: 'TELEGRAM_NOT_CONFIGURED',
        error:
          'Telegram file proxy is not configured on this server (missing or invalid TELEGRAM_BOT_TOKEN).',
      });
      return;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    try {
      const metaRes = await fetch(
        `https://api.telegram.org/bot${botToken}/getFile?file_id=${encodeURIComponent(rawId)}`,
        { signal: controller.signal }
      );
      if (!metaRes.ok) {
        res.status(502).json({ error: 'Could not look up file metadata from Telegram.' });
        return;
      }

      const meta = (await metaRes.json()) as {
        ok?: boolean;
        result?: { file_path?: string; file_size?: number };
      };
      const filePath = meta.result?.file_path;
      const declaredSize = Number(meta.result?.file_size || 0);

      if (
        !meta.ok ||
        typeof filePath !== 'string' ||
        !filePath ||
        filePath.includes('..') ||
        filePath.startsWith('/') ||
        !TG_FILE_PATH_REGEX.test(filePath)
      ) {
        res.status(404).json({ error: 'Telegram file could not be found or has expired.' });
        return;
      }

      if (declaredSize > MAX_TG_FILE_BYTES) {
        res.status(413).json({ error: 'Telegram file exceeds the 12 MB mobile memory limit.' });
        return;
      }

      const encodedPath = filePath
        .split('/')
        .map((seg) => encodeURIComponent(seg))
        .join('/');
      const fileRes = await fetch(
        `https://api.telegram.org/file/bot${botToken}/${encodedPath}`,
        { signal: controller.signal }
      );

      if (!fileRes.ok) {
        res.status(502).json({ error: 'Could not download file bytes from Telegram.' });
        return;
      }

      const buf = Buffer.from(await fileRes.arrayBuffer());
      if (buf.byteLength > MAX_TG_FILE_BYTES) {
        res.status(413).json({ error: 'Telegram file exceeds the 12 MB mobile memory limit.' });
        return;
      }

      const rawBaseName = filePath.split('/').pop() || 'telegram_file.ipynb';
      const safeName = rawBaseName.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 120) || 'telegram_file.ipynb';

      res.setHeader('Content-Type', fileRes.headers.get('content-type') || 'application/octet-stream');
      res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
      res.setHeader('Cache-Control', 'private, max-age=300');
      res.send(buf);
    } catch (err: unknown) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      res.status(isAbort ? 504 : 502).json({
        error: isAbort
          ? 'Timed out while downloading file from Telegram.'
          : 'Unable to fetch file from Telegram right now.',
      });
    } finally {
      clearTimeout(timeoutId);
    }
  });

  // =========================================================================
  // 0B. TELEGRAM BOT ENGINE (WEBHOOK + AUTO-POLLING) for @PyPathOpenerBot
  // =========================================================================
  const SUPPORTED_TG_EXT_REGEX = /\.(ipynb|py|zip|csv|tsv|xlsx|json|txt)$/i;
  const DIRECT_FILE_URL_REGEX =
    /https?:\/\/[^\s<>()]+?(?:\.(?:ipynb|py|zip|csv|tsv|xlsx|json|txt)(?:[?#][^\s<>()]*)?|\/blob\/[^\s<>()]+)/i;

  interface TelegramUpdate {
    update_id?: number;
    message?: {
      message_id?: number;
      chat?: { id?: number; type?: string };
      from?: { first_name?: string };
      text?: string;
      caption?: string;
      photo?: unknown[];
      document?: {
        file_id?: string;
        file_name?: string;
        file_size?: number;
      };
    };
  }

  const tgChatHistory = new Map<number, Array<{ role: 'user' | 'assistant'; content: string }>>();
  const tgRateBucket = new Map<number, { count: number; windowStart: number }>();
  const MAX_TG_CHATS = 200;

  let tgBotRuntimeState: {
    mode: 'idle' | 'polling' | 'webhook';
    botUsername: string | null;
    statusMessage: string;
  } = {
    mode: 'idle',
    botUsername: null,
    statusMessage: 'Not started',
  };

  function isSafePublicHttpUrl(rawUrl: string): boolean {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
      const h = parsed.hostname.toLowerCase();
      if (
        h === 'localhost' ||
        h === '0.0.0.0' ||
        h === '::1' ||
        h.endsWith('.local') ||
        h.startsWith('127.') ||
        h.startsWith('10.') ||
        h.startsWith('192.168.') ||
        h.startsWith('169.254.')
      ) {
        return false;
      }
      const m172 = h.match(/^172\.(\d+)\./);
      if (m172) {
        const second = Number(m172[1]);
        if (second >= 16 && second <= 31) return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  function resolvePublicAppBaseUrl(fallbackHost?: string): string {
    const candidates = [
      process.env.PUBLIC_APP_URL,
      process.env.SHARED_APP_URL,
      process.env.APP_URL,
    ];
    for (const raw of candidates) {
      const cleaned = (raw || '').trim().replace(/\/+$/, '');
      if (cleaned && /^https?:\/\//i.test(cleaned) && cleaned !== 'MY_APP_URL') {
        return cleaned;
      }
    }
    if (fallbackHost) {
      const firstHost = fallbackHost.split(',')[0].trim();
      if (/^[A-Za-z0-9.-]+(?::\d{1,5})?$/.test(firstHost)) {
        return `https://${firstHost}`;
      }
    }
    return '';
  }

  function recordTgChatTurn(chatId: number, role: 'user' | 'assistant', content: string) {
    const trimmed = content.trim().slice(0, 1400);
    if (!trimmed) return;
    if (!tgChatHistory.has(chatId) && tgChatHistory.size >= MAX_TG_CHATS) {
      const oldestKey = tgChatHistory.keys().next().value;
      if (oldestKey !== undefined) tgChatHistory.delete(oldestKey);
    }
    const prev = tgChatHistory.get(chatId) || [];
    tgChatHistory.set(chatId, [...prev, { role, content: trimmed }].slice(-6));
  }

  function allowTgAiReply(chatId: number): boolean {
    const now = Date.now();
    const bucket = tgRateBucket.get(chatId);
    if (!bucket || now - bucket.windowStart > 60_000) {
      tgRateBucket.set(chatId, { count: 1, windowStart: now });
      return true;
    }
    if (bucket.count >= 15) return false;
    bucket.count += 1;
    return true;
  }

  async function callTelegramApi(
    botToken: string,
    method: string,
    body?: Record<string, unknown>,
    timeoutMs = 12_000
  ): Promise<{ ok?: boolean; result?: unknown; description?: string; error_code?: number } | null> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(
        `https://api.telegram.org/bot${botToken}/${method}`,
        body
          ? {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(body),
              signal: controller.signal,
            }
          : { method: 'GET', signal: controller.signal }
      );
      return (await res.json()) as {
        ok?: boolean;
        result?: unknown;
        description?: string;
        error_code?: number;
      };
    } catch {
      return null;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async function generateTelegramAiReply(chatId: number, userMessage: string): Promise<string> {
    const ai = getAiClient();
    if (!ai) {
      return 'Hi! Forward any .ipynb or .py file here to open it directly in PyPath. (Live AI chat is offline right now because GEMINI_API_KEY is not configured.)';
    }

    const history = tgChatHistory.get(chatId) || [];
    const promptSections: string[] = [];
    if (history.length > 0) {
      promptSections.push(
        `[RECENT CHAT]\n${history
          .map((m) => `${m.role === 'user' ? 'User' : 'Bot'}: ${m.content}`)
          .join('\n\n')}`
      );
    }
    promptSections.push(`[USER MESSAGE]\n${userMessage.slice(0, 2000)}`);

    const systemInstruction = [
      'You are @PyPathOpenerBot, the friendly Telegram companion and Python 3 AI Tutor for the PyPath learning app.',
      'Reply naturally to greetings, questions, Python coding doubts, debugging help, or questions in English or Khmer (ភាសាខ្មែរ). Match the user language, and when explaining a Python concept, keep it concise, accurate, and easy to read on a phone screen.',
      'Keep replies clean plain text (avoid raw HTML tags; short code snippets are great). Stay under 250 words unless the user asks for a detailed walkthrough.',
      'Remind users briefly when relevant that they can also forward any .ipynb or .py file straight into this chat to open and auto-run it in PyPath with zero iCloud storage.',
    ].join('\n\n');

    const input = promptSections.join('\n\n');

    try {
      let interaction;
      try {
        interaction = await ai.interactions.create({
          model: 'gemini-2.5-flash',
          input,
          system_instruction: systemInstruction,
          store: false,
        });
      } catch {
        interaction = await ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          input,
          system_instruction: systemInstruction,
          generation_config: { thinking_level: 'minimal' },
          store: false,
        });
      }
      const reply = interaction.output_text?.trim();
      if (reply) {
        return reply.slice(0, 3800);
      }
    } catch (err) {
      console.warn('Telegram AI reply failed:', err);
    }

    return 'Sorry, I hit a quick snag thinking about that. Try asking again—or forward any .ipynb / .py file to open it straight in PyPath!';
  }

  async function processTelegramUpdate(
    update: TelegramUpdate,
    botToken: string,
    fallbackHost?: string
  ): Promise<void> {
    const message = update.message;
    const chatId = message?.chat?.id;
    if (typeof chatId !== 'number' || !Number.isSafeInteger(chatId)) {
      return;
    }

    const baseUrl = resolvePublicAppBaseUrl(fallbackHost);
    const hasHttpsButtonBase = /^https:\/\//i.test(baseUrl);

    const sendReply = async (text: string, buttonLabel?: string, buttonUrl?: string) => {
      const payload: Record<string, unknown> = {
        chat_id: chatId,
        text: text.slice(0, 4000),
      };
      if (buttonLabel && buttonUrl && /^https:\/\//i.test(buttonUrl)) {
        payload.reply_markup = {
          inline_keyboard: [[{ text: buttonLabel, url: buttonUrl }]],
        };
      }
      await callTelegramApi(botToken, 'sendMessage', payload);
    };

    // 1. Forwarded or uploaded document (.ipynb, .py, .zip, .csv, .xlsx, .json, .txt)
    const doc = message?.document;
    if (doc && typeof doc.file_id === 'string') {
      const fileId = doc.file_id.trim();
      const rawName =
        typeof doc.file_name === 'string' && doc.file_name.trim()
          ? doc.file_name.trim()
          : 'notebook.ipynb';
      const safeName =
        rawName.replace(/[\r\n/\\]/g, '_').slice(0, 120) || 'notebook.ipynb';

      if (!TG_FILE_ID_REGEX.test(fileId)) {
        await sendReply('Could not read that file link. Please forward the file again.');
        return;
      }

      if (typeof doc.file_size === 'number' && doc.file_size > MAX_TG_FILE_BYTES) {
        await sendReply(`${safeName} is larger than the 12 MB mobile limit.`);
        return;
      }

      if (!SUPPORTED_TG_EXT_REGEX.test(safeName)) {
        await sendReply(
          'Forward a .ipynb, .py, .zip, .csv, .xlsx, .json, or .txt file to open it directly in PyPath.'
        );
        return;
      }

      if (!hasHttpsButtonBase) {
        await sendReply(
          `Received ${safeName}, but the server's public HTTPS APP_URL is not configured yet.`
        );
        return;
      }

      const openUrl = `${baseUrl}/?tg_file=${encodeURIComponent(fileId)}&name=${encodeURIComponent(safeName)}`;
      const isPrivateDevPreview = /:\/\/ais-dev-/i.test(baseUrl);
      const replyMsg = isPrivateDevPreview
        ? `Ready! Tap below to open ${safeName} directly in PyPath:\n\n(Note: This link uses the private AI Studio dev preview—if iPhone asks for a cookie/login, tap the Safari compass icon at the bottom-right, or deploy PyPath publicly & set PUBLIC_APP_URL in Secrets for 1-tap open.)`
        : `Ready! Tap below to open ${safeName} directly in PyPath (auto-run, zero iCloud needed):`;
      await sendReply(replyMsg, 'Open in PyPath', openUrl);
      return;
    }

    // 2. Photo message (handwritten code tip)
    if (Array.isArray(message?.photo) && message.photo.length > 0 && !message?.caption?.trim()) {
      await sendReply(
        'Want to grade handwritten Python code? Open PyPath → Code Lab → Paper Practice to scan your photo, or send a .ipynb / .py file here!',
        hasHttpsButtonBase ? 'Open PyPath' : undefined,
        hasHttpsButtonBase ? baseUrl : undefined
      );
      return;
    }

    const text = (message?.text || message?.caption || '').trim();
    if (!text) {
      await sendReply(
        'Send me any Python question (in English or Khmer) or forward a .ipynb / .py file to open it straight in PyPath!',
        hasHttpsButtonBase ? 'Open PyPath' : undefined,
        hasHttpsButtonBase ? baseUrl : undefined
      );
      return;
    }

    // 3. Built-in commands
    if (/^\/(start|help)\b/i.test(text)) {
      const firstName = message?.from?.first_name?.trim();
      const greeting = firstName ? `Hi ${firstName}! ` : 'Hi! ';
      await sendReply(
        `${greeting}Welcome to PyPath Bot.\n\nHere is what you can send me:\n1. Forward any .ipynb, .py, .zip, or .csv file → get an instant "Open in PyPath" button (no iCloud needed).\n2. Paste a GitHub or raw .ipynb / .py link → open it in 1 tap.\n3. Ask me any Python question (English or ភាសាខ្មែរ) and I will reply right here!`,
        hasHttpsButtonBase ? 'Open PyPath' : undefined,
        hasHttpsButtonBase ? baseUrl : undefined
      );
      return;
    }

    if (/^\/reset\b/i.test(text)) {
      tgChatHistory.delete(chatId);
      await sendReply('Chat memory cleared! Ask me a new Python question or forward a file anytime.');
      return;
    }

    // 4. Direct GitHub / raw file URL detection -> instant ?import_url button
    const urlMatch = text.match(DIRECT_FILE_URL_REGEX);
    if (urlMatch?.[0] && isSafePublicHttpUrl(urlMatch[0])) {
      const foundUrl = urlMatch[0];
      if (hasHttpsButtonBase) {
        const importLink = `${baseUrl}/?import_url=${encodeURIComponent(foundUrl)}`;
        await sendReply(
          'Found a direct code/notebook link! Tap below to import and open it right inside PyPath:',
          'Open in PyPath',
          importLink
        );
        return;
      }
    }

    // 5. Reply to EVERYTHING else using the PyPath Bilingual AI Tutor
    if (!allowTgAiReply(chatId)) {
      await sendReply('You are sending messages very fast—wait a few seconds and ask again.');
      return;
    }

    void callTelegramApi(botToken, 'sendChatAction', { chat_id: chatId, action: 'typing' });
    recordTgChatTurn(chatId, 'user', text);
    const aiReply = await generateTelegramAiReply(chatId, text);
    recordTgChatTurn(chatId, 'assistant', aiReply);

    const mentionsApp = /\b(open|pypath|app|notebook|ide|run)\b/i.test(text);
    await sendReply(
      aiReply,
      mentionsApp && hasHttpsButtonBase ? 'Open PyPath' : undefined,
      mentionsApp && hasHttpsButtonBase ? baseUrl : undefined
    );
  }

  app.get('/api/telegram/status', (_req, res) => {
    const configured = Boolean(getTelegramBotToken());
    res.json({
      configured,
      mode: tgBotRuntimeState.mode,
      botUsername: tgBotRuntimeState.botUsername,
      statusMessage: tgBotRuntimeState.statusMessage,
    });
  });

  app.post('/api/telegram-webhook', async (req, res) => {
    const botToken = getTelegramBotToken();
    if (!botToken) {
      res.status(503).json({ error: 'TELEGRAM_BOT_TOKEN is not configured.' });
      return;
    }

    const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
    if (webhookSecret) {
      const provided = req.header('x-telegram-bot-api-secret-token') || '';
      const a = Buffer.from(provided);
      const b = Buffer.from(webhookSecret);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(401).json({ error: 'Unauthorized webhook request.' });
        return;
      }
    }

    tgBotRuntimeState.mode = 'webhook';
    tgBotRuntimeState.statusMessage = 'Connected (webhook)';
    const fallbackHost = req.get('x-forwarded-host') || req.get('host') || undefined;

    try {
      await processTelegramUpdate((req.body || {}) as TelegramUpdate, botToken, fallbackHost);
      res.json({ ok: true });
    } catch {
      res.status(502).json({ ok: false });
    }
  });

  // Automatically start Telegram long-polling when TELEGRAM_BOT_TOKEN is set AND no external webhook is registered
  const startTelegramBotIfConfigured = async () => {
    const botToken = getTelegramBotToken();
    if (!botToken) {
      tgBotRuntimeState.statusMessage = 'Missing or invalid TELEGRAM_BOT_TOKEN format';
      return;
    }
    if (process.env.TELEGRAM_DISABLE_POLLING === 'true') {
      tgBotRuntimeState.statusMessage = 'Polling disabled (webhook only)';
      return;
    }

    const me = await callTelegramApi(botToken, 'getMe');
    if (!me) {
      tgBotRuntimeState.statusMessage = 'Network error contacting Telegram API';
      return;
    }
    if (!me.ok || typeof me.result !== 'object' || me.result === null) {
      tgBotRuntimeState.statusMessage =
        me.error_code === 401
          ? 'Telegram rejected TELEGRAM_BOT_TOKEN (401 Unauthorized — check or revoke/re-paste your token in Secrets)'
          : `Telegram API error (${me.error_code || 'unknown'}): ${me.description || 'getMe failed'}`;
      console.warn('Telegram bot getMe failed:', tgBotRuntimeState.statusMessage);
      return;
    }

    const username =
      'username' in me.result && typeof (me.result as { username?: unknown }).username === 'string'
        ? (me.result as { username: string }).username
        : null;
    tgBotRuntimeState.botUsername = username;

    const webhookInfo = await callTelegramApi(botToken, 'getWebhookInfo');
    const webhookUrl =
      webhookInfo?.ok &&
      typeof webhookInfo.result === 'object' &&
      webhookInfo.result !== null &&
      'url' in webhookInfo.result &&
      typeof (webhookInfo.result as { url?: unknown }).url === 'string'
        ? (webhookInfo.result as { url: string }).url.trim()
        : '';

    if (webhookUrl) {
      tgBotRuntimeState.mode = 'webhook';
      tgBotRuntimeState.statusMessage = 'Connected (webhook active)';
      console.log(`Telegram bot @${username || 'bot'} is using webhook mode.`);
      return;
    }

    // Set helpful Telegram bot menu commands once
    void callTelegramApi(botToken, 'setMyCommands', {
      commands: [
        { command: 'start', description: 'Open PyPath & see how to forward files' },
        { command: 'help', description: 'How to import .ipynb/.py files & ask Python questions' },
        { command: 'reset', description: 'Clear AI tutor conversation memory' },
      ],
    });

    tgBotRuntimeState.mode = 'polling';
    tgBotRuntimeState.statusMessage = 'Connected (live polling)';
    console.log(`Telegram bot @${username || 'bot'} started in live polling mode.`);

    let offset = 0;
    const pollLoop = async () => {
      while (tgBotRuntimeState.mode === 'polling') {
        try {
          const data = await callTelegramApi(
            botToken,
            'getUpdates',
            {
              offset,
              timeout: 25,
              allowed_updates: ['message'],
            },
            35_000
          );

          if (!data) {
            await new Promise((r) => setTimeout(r, 4000));
            continue;
          }

          if (!data.ok) {
            if (data.error_code === 409) {
              // Another instance or webhook is active; back off cleanly
              await new Promise((r) => setTimeout(r, 30_000));
              continue;
            }
            await new Promise((r) => setTimeout(r, 5000));
            continue;
          }

          const updates = Array.isArray(data.result) ? (data.result as TelegramUpdate[]) : [];
          for (const upd of updates) {
            if (typeof upd.update_id === 'number') {
              offset = Math.max(offset, upd.update_id + 1);
            }
            // Handle each message concurrently without blocking the poll loop
            void processTelegramUpdate(upd, botToken);
          }
        } catch {
          await new Promise((r) => setTimeout(r, 5000));
        }
      }
    };

    void pollLoop();
  };

  void startTelegramBotIfConfigured();

  // =========================================================================
  // 1. STREAMING BILINGUAL AI TUTOR
  // =========================================================================
  app.post('/api/tutor', async (req, res) => {
    const body = (req.body || {}) as TutorRequestBody;
    const message = typeof body.message === 'string' ? body.message.trim() : '';

    if (!message) {
      res.status(400).json({ error: 'Please enter a question for the AI Tutor.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        code: 'API_KEY_MISSING',
        error:
          'Smart AI Tutor is offline because GEMINI_API_KEY is not configured yet. Add GEMINI_API_KEY in your environment secrets to enable live tutoring — all lessons, Pyodide Python Runner, flashcards, and quizzes work offline!',
      });
      return;
    }

    const languageMode =
      body.languageMode === 'en' || body.languageMode === 'kh' ? body.languageMode : 'en-kh';
    const systemInstruction = buildSystemInstruction(languageMode);
    const input = buildUserPrompt(body);

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let closed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        closed = true;
      }
    });

    const writeEvent = (payload: Record<string, unknown>) => {
      if (closed || res.writableEnded) return;
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    writeEvent({ type: 'status', phase: 'thinking' });

    const keepAlive = setInterval(() => {
      if (!closed && !res.writableEnded) {
        res.write(': keepalive\n\n');
      }
    }, 3000);

    const runStreamWithModel = async (
      model: string,
      thinkingLevel?: 'minimal' | 'low'
    ): Promise<number> => {
      const stream = await ai.interactions.create({
        model,
        input,
        system_instruction: systemInstruction,
        ...(thinkingLevel ? { generation_config: { thinking_level: thinkingLevel } } : {}),
        stream: true,
        store: false,
      });

      let emittedChars = 0;
      for await (const event of stream) {
        if (closed) break;
        if (event.event_type === 'step.delta' && event.delta?.type === 'text') {
          if (event.delta.text) {
            emittedChars += event.delta.text.length;
            writeEvent({ type: 'delta', text: event.delta.text });
          }
        }
      }
      return emittedChars;
    };

    try {
      let emittedChars = 0;
      try {
        emittedChars = await runStreamWithModel('gemini-2.5-flash');
      } catch (primaryErr) {
        if (closed) return;
        console.warn('gemini-2.5-flash stream failed, falling back to gemini-3.5-flash-lite:', primaryErr);
        try {
          emittedChars = await runStreamWithModel('gemini-3.5-flash-lite', 'minimal');
        } catch (secondaryErr) {
          if (closed) return;
          console.warn('Secondary stream failed, falling back to gemini-4-hydrogen:', secondaryErr);
          emittedChars = await runStreamWithModel('gemini-4-hydrogen', 'low');
        }
      }

      if (!closed && emittedChars === 0) {
        const fallback = await ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          input,
          system_instruction: systemInstruction,
          generation_config: { thinking_level: 'minimal' },
          store: false,
        });
        if (fallback.output_text) {
          writeEvent({ type: 'delta', text: fallback.output_text });
        }
      }

      writeEvent({ type: 'done' });
      if (!res.writableEnded) res.end();
    } catch (err: unknown) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: number }).status)
          : undefined;
      const rawMessage =
        err instanceof Error ? err.message : 'Unable to reach Gemini AI Tutor right now.';

      let friendly = 'Could not reach the AI Tutor right now. Please try again in a moment.';
      if (status === 400 || status === 401 || status === 403) {
        friendly =
          'The configured Gemini API key could not be authorized. Check your GEMINI_API_KEY secret.';
      } else if (status === 429) {
        friendly = 'Too many tutor requests right now. Wait a few seconds and tap Send again.';
      } else if (rawMessage) {
        friendly = rawMessage;
      }

      writeEvent({ type: 'error', error: friendly });
      if (!res.writableEnded) res.end();
    } finally {
      clearInterval(keepAlive);
    }
  });

  // =========================================================================
  // 2. "SCAN MY PAPER" HANDWRITTEN CODE GRADER (GEMINI VISION)
  // =========================================================================
  app.post('/api/grade-paper', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        code: 'API_KEY_MISSING',
        error:
          'Handwritten Vision grading requires GEMINI_API_KEY in server secrets. You can still use the manual self-check rubric offline!',
      });
      return;
    }

    const {
      imageBase64,
      mimeType,
      title,
      prompt,
      requirements,
      referenceSolution,
    } = (req.body || {}) as {
      imageBase64?: string;
      mimeType?: string;
      title?: string;
      prompt?: string;
      requirements?: string[];
      referenceSolution?: string;
    };

    if (!imageBase64 || typeof imageBase64 !== 'string') {
      res.status(400).json({ error: 'Please capture or upload a photo of your handwritten code.' });
      return;
    }

    const safeMime =
      mimeType === 'image/png' || mimeType === 'image/webp' || mimeType === 'image/jpeg'
        ? mimeType
        : 'image/jpeg';

    const gradingSchema = {
      type: 'object',
      properties: {
        score: { type: 'integer', description: 'Score from 0 to 10 based on syntax, indentation, and logic.' },
        transcribedCode: { type: 'string', description: 'Exact Python code transcribed from the handwritten photo.' },
        lineChecks: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              line: { type: 'integer', description: '1-indexed line number.' },
              status: { type: 'string', enum: ['ok', 'warn', 'error'] },
              note: { type: 'string', description: 'Concise syntax/indentation/logic note for this line.' },
            },
            required: ['line', 'status', 'note'],
          },
        },
        logicFeedbackEn: { type: 'string', description: 'Encouraging, specific feedback in concise English.' },
        logicFeedbackKh: { type: 'string', description: 'Clear Khmer (ភាសាខ្មែរ) feedback summarizing strengths and fixes.' },
        correctedCode: { type: 'string', description: 'Clean, working Python 3 solution.' },
      },
      required: [
        'score',
        'transcribedCode',
        'lineChecks',
        'logicFeedbackEn',
        'logicFeedbackKh',
        'correctedCode',
      ],
    };

    const textPrompt = [
      `Grade this learner's handwritten Python 3 solution for PyPath.`,
      `Problem Title: ${title || 'Python Paper Practice'}`,
      `Prompt: ${prompt || ''}`,
      Array.isArray(requirements) && requirements.length > 0
        ? `Requirements:\n- ${requirements.join('\n- ')}`
        : '',
      referenceSolution ? `Reference Solution:\n${referenceSolution}` : '',
      `Instructions: Carefully read the handwritten Python in the image (check colons :, indentation, quotes, operator precedence, variable names, and logic). If the photo is blurry or has no code, give score 0 and explain politely. Return strict JSON matching the schema.`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const callVision = async (model: string, thinkingLevel?: 'minimal' | 'low') => {
      return ai.interactions.create({
        model,
        input: [
          {
            type: 'image',
            mime_type: safeMime,
            data: imageBase64,
          },
          {
            type: 'text',
            text: textPrompt,
          },
        ],
        system_instruction:
          'You are an encouraging Python 3 mentor who reads handwritten code accurately and gives line-by-line syntax/indentation checks plus bilingual English and Khmer (ភាសាខ្មែរ) feedback.',
        ...(thinkingLevel ? { generation_config: { thinking_level: thinkingLevel } } : {}),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: gradingSchema,
        },
        store: false,
      });
    };

    try {
      let interaction;
      try {
        interaction = await callVision('gemini-2.5-flash');
      } catch {
        interaction = await callVision('gemini-3.5-flash-lite', 'minimal');
      }

      const raw = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(raw) as {
        score?: number;
        transcribedCode?: string;
        lineChecks?: Array<{ line: number; status: 'ok' | 'warn' | 'error'; note: string }>;
        logicFeedbackEn?: string;
        logicFeedbackKh?: string;
        correctedCode?: string;
      };

      res.json({
        score: Math.max(0, Math.min(10, Math.round(Number(parsed.score) || 0))),
        transcribedCode: String(parsed.transcribedCode || '# Could not detect handwritten code'),
        lineChecks: Array.isArray(parsed.lineChecks) ? parsed.lineChecks.slice(0, 20) : [],
        logicFeedbackEn: String(parsed.logicFeedbackEn || 'Review your syntax and indentation carefully.'),
        logicFeedbackKh: String(parsed.logicFeedbackKh || 'សូមពិនិត្យវេយ្យាករណ៍ និងការដកឃ្លា (indentation) ម្តងទៀត។'),
        correctedCode: String(parsed.correctedCode || referenceSolution || ''),
        gradedAt: Date.now(),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to grade handwritten photo right now.';
      res.status(500).json({ error: msg });
    }
  });

  // =========================================================================
  // 3. "+ IMPORT .IPYNB NOTEBOOK" MODULE BUILDER
  // =========================================================================
  app.post('/api/import-notebook', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        code: 'API_KEY_MISSING',
        error:
          'Notebook Module Builder requires GEMINI_API_KEY in server secrets.',
      });
      return;
    }

    const { filename, cellsSummary } = (req.body || {}) as {
      filename?: string;
      cellsSummary?: string;
    };

    if (!cellsSummary || typeof cellsSummary !== 'string' || cellsSummary.trim().length < 20) {
      res.status(400).json({ error: 'The selected notebook has too little content to build a module.' });
      return;
    }

    const notebookSchema = {
      type: 'object',
      properties: {
        shortTitle: { type: 'string', description: 'Short 2-4 word module title.' },
        title: { type: 'string', description: 'Full module title.' },
        subtitle: { type: 'string', description: 'One concise subtitle line.' },
        estimatedMinutes: { type: 'integer', description: 'Estimated study minutes (5-20).' },
        keyTopics: { type: 'array', items: { type: 'string' }, description: '3 to 4 short key topic strings.' },
        overview: { type: 'string', description: '2-sentence lesson overview.' },
        sections: {
          type: 'array',
          description: '2 to 3 structured micro-lesson sections.',
          items: {
            type: 'object',
            properties: {
              heading: { type: 'string' },
              summary: { type: 'string' },
              bullets: { type: 'array', items: { type: 'string' } },
              khmerNote: { type: 'string', description: 'Concise Khmer (ភាសាខ្មែរ) explanation note.' },
              exampleCode: { type: 'string', description: 'Verified Python 3 snippet from the notebook.' },
              exampleOutput: { type: 'string', description: 'Exact Python 3 output for exampleCode.' },
              trapTitle: { type: 'string' },
              trapBody: { type: 'string' },
            },
            required: ['heading', 'summary', 'bullets', 'khmerNote', 'exampleCode', 'exampleOutput'],
          },
        },
        flashcards: {
          type: 'array',
          description: 'Exactly 8 active-recall SM-2 flashcards.',
          items: {
            type: 'object',
            properties: {
              concept: { type: 'string' },
              front: { type: 'string' },
              frontCode: { type: 'string' },
              back: { type: 'string' },
              exactOutput: { type: 'string' },
              khmerHint: { type: 'string' },
              isExamTrap: { type: 'boolean' },
            },
            required: ['concept', 'front', 'back', 'khmerHint'],
          },
        },
        questions: {
          type: 'array',
          description: 'Exactly 8 exam-grade multiple-choice Python 3 questions.',
          items: {
            type: 'object',
            properties: {
              type: { type: 'string', enum: ['mcq', 'output', 'trap'] },
              difficulty: { type: 'string', enum: ['core', 'exam', 'tricky'] },
              skillTag: {
                type: 'string',
                enum: [
                  'Precedence',
                  'Types & Casting',
                  'Slicing',
                  'Mutation',
                  'Logic Traps',
                  'Scope & Flow',
                  'Loops & Functions',
                ],
              },
              prompt: { type: 'string' },
              code: { type: 'string' },
              options: { type: 'array', items: { type: 'string' }, description: 'Exactly 4 answer choices.' },
              correctIndex: { type: 'integer', description: '0, 1, 2, or 3.' },
              explanation: { type: 'string' },
              isExamTrap: { type: 'boolean' },
            },
            required: ['type', 'difficulty', 'skillTag', 'prompt', 'options', 'correctIndex', 'explanation'],
          },
        },
      },
      required: [
        'shortTitle',
        'title',
        'subtitle',
        'estimatedMinutes',
        'keyTopics',
        'overview',
        'sections',
        'flashcards',
        'questions',
      ],
    };

    const trimmedCells = cellsSummary.slice(0, 14000);
    const promptText = `Convert this Jupyter notebook ("${filename || 'imported.ipynb'}") into a complete PyPath Python 3 study module with:\n- 2 to 3 structured lesson sections (each with exact Python 3 output and Khmer note)\n- Exactly 8 active-recall flashcards (with Khmer hints)\n- Exactly 8 multiple-choice questions (4 options each, verified Python 3 answers, skillTag assigned)\n\nNOTEBOOK CELLS:\n${trimmedCells}`;

    const callBuilder = async (model: string, thinkingLevel?: 'minimal' | 'low') => {
      return ai.interactions.create({
        model,
        input: promptText,
        system_instruction:
          'You are an expert Python 3 curriculum designer for PyPath. Verify every Python 3 output strictly. Produce concise, beginner-friendly study content with crisp Khmer (ភាសាខ្មែរ) hints.',
        ...(thinkingLevel ? { generation_config: { thinking_level: thinkingLevel } } : {}),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: notebookSchema,
        },
        store: false,
      });
    };

    try {
      let interaction;
      try {
        interaction = await callBuilder('gemini-2.5-flash');
      } catch {
        interaction = await callBuilder('gemini-3.5-flash-lite', 'minimal');
      }

      const raw = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to generate module from notebook.';
      res.status(500).json({ error: msg });
    }
  });

  if (isProduction) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PyPath server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PyPath server:', err);
  process.exit(1);
});
