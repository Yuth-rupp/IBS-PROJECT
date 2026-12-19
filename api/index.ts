import crypto from "crypto";
import express from "express";
import { GoogleGenAI } from "@google/genai";

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

interface TutorRequestBody {
  message?: string;
  languageMode?: "en-kh" | "en" | "kh";
  history?: Array<{ role: "user" | "assistant"; content: string }>;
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

interface TelegramMessage {
  message_id?: number;
  chat?: { id?: number; type?: string };
  from?: { first_name?: string; username?: string };
  text?: string;
  caption?: string;
  photo?: unknown[];
  document?: {
    file_id?: string;
    file_name?: string;
    file_size?: number;
  };
}

interface TelegramUpdate {
  update_id?: number;
  message?: TelegramMessage;
  edited_message?: TelegramMessage;
}

interface TelegramApiResponse<T = unknown> {
  ok?: boolean;
  result?: T;
  description?: string;
  error_code?: number;
}

function buildSystemInstruction(languageMode: "en-kh" | "en" | "kh"): string {
  const languageDirective =
    languageMode === "kh"
      ? "Respond primarily in natural, clear Khmer (ភាសាខ្មែរ), keeping Python keywords, operators, and code snippets in exact Python syntax."
      : languageMode === "en"
        ? "Respond in crisp, concise, encouraging English."
        : 'Respond in concise, encouraging English followed immediately by a short, crystal-clear Khmer summary section labeled "🇰🇭 ពន្យល់សង្ខេប (Khmer Summary):" so bilingual learners grasp the concept effortlessly.';

  return [
    "You are the PyPath AI Tutor — a calm, encouraging, laser-accurate Python 3 mentor built into PyPath (Interactive Python Mastery).",
    languageDirective,
    'Always verify Python 3 behavior strictly before answering (e.g., Banker’s rounding round(2.5)==2, negative floor division -7//2==-4, 0.1+0.2!=0.3, bool("0")==True, slice stop exclusivity, list aliasing vs .copy(), range(start, stop, step), enumerate(), and return vs print() returning None).',
    "Format responses cleanly for both narrow iPhone viewports (375px) and side-by-side desktop panes: short paragraphs, concise numbered trace steps, short inline `code` or fenced ```python blocks (<= 44 chars per line when possible), and bold key takeaways. Never write giant walls of text.",
    "If the learner made a mistake, gently pinpoint the exact Python trap they hit, trace the code line by line to the real Python 3 output, and end with 1 short memory hook.",
  ].join("\n\n");
}

function buildUserPrompt(body: TutorRequestBody): string {
  const sections: string[] = [];

  if (body.context) {
    const c = body.context;
    const ctxLines: string[] = [
      `[ACTIVE STUDY CONTEXT — ${String(c.source || "general").toUpperCase()}${
        c.moduleId ? ` • Module ${c.moduleId}` : ""
      }]`,
      `Topic: ${c.title || "PyPath Python 3 Mastery"}`,
    ];
    if (c.prompt) ctxLines.push(`Question / Prompt: ${c.prompt}`);
    if (c.code) ctxLines.push(`Python Code:\n\`\`\`python\n${c.code}\n\`\`\``);
    if (c.userWrongAnswer)
      ctxLines.push(`Learner's Wrong Answer: ${c.userWrongAnswer}`);
    if (c.expectedAnswer)
      ctxLines.push(`Correct Answer / Output: ${c.expectedAnswer}`);
    if (c.explanation) ctxLines.push(`Lesson Note: ${c.explanation}`);
    sections.push(ctxLines.join("\n"));
  }

  const recentHistory = Array.isArray(body.history)
    ? body.history.slice(-6)
    : [];
  if (recentHistory.length > 0) {
    const historyBlock = recentHistory
      .map((m) => `${m.role === "user" ? "Learner" : "Tutor"}: ${m.content}`)
      .join("\n\n");
    sections.push(`[RECENT CHAT]\n${historyBlock}`);
  }

  sections.push(`[LEARNER QUESTION]\n${String(body.message || "").trim()}`);
  return sections.join("\n\n");
}

const app = express();
app.use(express.json({ limit: "12mb" }));

// =========================================================================
// 0. TUTOR STATUS
// =========================================================================
app.get("/api/tutor/status", (_req, res) => {
  const ai = getAiClient();
  res.json({
    configured: Boolean(ai),
    model: "gemini-2.5-flash",
  });
});

// =========================================================================
// 0B. TELEGRAM FILE PROXY & WEBHOOK
// =========================================================================
const TG_FILE_ID_REGEX = /^[A-Za-z0-9_-]{8,256}$/;
const TG_FILE_PATH_REGEX = /^[A-Za-z0-9_./-]+$/;
const TG_BOT_TOKEN_REGEX = /^\d{5,20}:[A-Za-z0-9_-]{20,120}$/;
const MAX_TG_FILE_BYTES = 12 * 1024 * 1024;
const SUPPORTED_TG_EXT_REGEX = /\.(ipynb|py|zip|csv|tsv|xlsx|json|txt)$/i;
const DIRECT_FILE_URL_REGEX =
  /https?:\/\/[^\s<>()]+?(?:\.(?:ipynb|py|zip|csv|tsv|xlsx|json|txt)(?:[?#][^\s<>()]*)?|\/blob\/[^\s<>()]+)/i;

function getTelegramBotToken(): string | null {
  const raw = (process.env.TELEGRAM_BOT_TOKEN || "")
    .trim()
    .replace(/^['"]|['"]$/g, "")
    .replace(/[\r\n\s]+/g, "")
    .replace(/^bot(?=\d+:)/i, "");
  if (!raw || !TG_BOT_TOKEN_REGEX.test(raw)) return null;
  return raw;
}

function isSafePublicHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:")
      return false;
    const h = parsed.hostname.toLowerCase();
    if (
      h === "localhost" ||
      h === "0.0.0.0" ||
      h === "::1" ||
      h.endsWith(".local") ||
      h.startsWith("127.") ||
      h.startsWith("10.") ||
      h.startsWith("192.168.") ||
      h.startsWith("169.254.")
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
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "",
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "",
  ];
  for (const raw of candidates) {
    const cleaned = (raw || "").trim().replace(/\/+$/, "");
    if (cleaned && /^https?:\/\//i.test(cleaned) && cleaned !== "MY_APP_URL") {
      return cleaned;
    }
  }
  if (fallbackHost) {
    const firstHost = fallbackHost.split(",")[0].trim();
    if (/^[A-Za-z0-9.-]+(?::\d{1,5})?$/.test(firstHost)) {
      return `https://${firstHost}`;
    }
  }
  return "";
}

function parseTelegramUpdateBody(rawBody: unknown): TelegramUpdate {
  if (!rawBody) return {};
  if (typeof rawBody === "string") {
    try {
      return JSON.parse(rawBody) as TelegramUpdate;
    } catch {
      return {};
    }
  }
  if (Buffer.isBuffer(rawBody)) {
    try {
      return JSON.parse(rawBody.toString("utf8")) as TelegramUpdate;
    } catch {
      return {};
    }
  }
  if (typeof rawBody === "object") {
    return rawBody as TelegramUpdate;
  }
  return {};
}

async function callTelegramApi<T = unknown>(
  botToken: string,
  method: string,
  body?: Record<string, unknown>,
  timeoutMs = 12_000,
): Promise<TelegramApiResponse<T>> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  const url = `https://api.telegram.org/bot${botToken}/${method}`;

  try {
    const res = await fetch(
      url,
      body
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
            signal: controller.signal,
          }
        : { method: "GET", signal: controller.signal },
    );

    const rawText = await res.text();
    let data: TelegramApiResponse<T>;
    try {
      data = JSON.parse(rawText) as TelegramApiResponse<T>;
    } catch {
      data = {
        ok: false,
        error_code: res.status,
        description: rawText.slice(0, 300) || `HTTP ${res.status}`,
      };
    }

    if (!res.ok || !data.ok) {
      console.error("[telegram-api] API error:", {
        method,
        status: res.status,
        error_code: data.error_code,
        description: data.description,
      });
    }

    return data;
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    const safeMsg = rawMsg.split(botToken).join("[REDACTED]");
    console.error("[telegram-api] Request failed:", { method, error: safeMsg });
    return { ok: false, description: safeMsg };
  } finally {
    clearTimeout(timeoutId);
  }
}

async function generateTelegramAiReply(userMessage: string): Promise<string> {
  const ai = getAiClient();
  if (!ai) {
    return "Hi! Forward any .ipynb or .py file here to open it directly in PyPath. (Live AI chat is offline right now because GEMINI_API_KEY is not configured.)";
  }

  const systemInstruction = [
    "You are @PyPathOpenerBot, the friendly Telegram companion and Python 3 AI Tutor for the PyPath learning app.",
    "Reply naturally to greetings, questions, Python coding doubts, debugging help, or questions in English or Khmer (ភាសាខ្មែរ). Match the user language, and when explaining a Python concept, keep it concise, accurate, and easy to read on a phone screen.",
    "Keep replies clean plain text (avoid raw HTML tags; short code snippets are great). Stay under 250 words unless the user asks for a detailed walkthrough.",
    "Remind users briefly when relevant that they can also forward any .ipynb or .py file straight into this chat to open and auto-run it in PyPath with zero iCloud storage.",
  ].join("\n\n");

  const input = `[USER MESSAGE]\n${userMessage.slice(0, 2000)}`;

  try {
    let interaction;
    try {
      interaction = await ai.interactions.create({
        model: "gemini-2.5-flash",
        input,
        system_instruction: systemInstruction,
        store: false,
      });
    } catch {
      interaction = await ai.interactions.create({
        model: "gemini-3.5-flash-lite",
        input,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: "minimal" },
        store: false,
      });
    }
    const reply = interaction.output_text?.trim();
    if (reply) return reply.slice(0, 3800);
  } catch (err) {
    console.warn("Telegram AI reply failed:", err);
  }

  return "Sorry, I hit a quick snag thinking about that. Try asking again—or forward any .ipynb / .py file to open it straight in PyPath!";
}

app.get("/api/get-tg-file", async (req, res) => {
  const rawId = typeof req.query.id === "string" ? req.query.id.trim() : "";
  if (!TG_FILE_ID_REGEX.test(rawId)) {
    res.status(400).json({ error: "Invalid Telegram file ID." });
    return;
  }

  const botToken = getTelegramBotToken();
  if (!botToken) {
    res.status(503).json({
      code: "TELEGRAM_NOT_CONFIGURED",
      error:
        "Telegram file proxy is not configured on this server (missing TELEGRAM_BOT_TOKEN).",
    });
    return;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const metaRes = await fetch(
      `https://api.telegram.org/bot${botToken}/getFile?file_id=${encodeURIComponent(rawId)}`,
      { signal: controller.signal },
    );
    if (!metaRes.ok) {
      res
        .status(502)
        .json({ error: "Could not look up file metadata from Telegram." });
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
      typeof filePath !== "string" ||
      !filePath ||
      filePath.includes("..") ||
      filePath.startsWith("/") ||
      !TG_FILE_PATH_REGEX.test(filePath)
    ) {
      res
        .status(404)
        .json({ error: "Telegram file could not be found or has expired." });
      return;
    }

    if (declaredSize > MAX_TG_FILE_BYTES) {
      res.status(413).json({
        error: "Telegram file exceeds the 12 MB mobile memory limit.",
      });
      return;
    }

    const encodedPath = filePath
      .split("/")
      .map((seg) => encodeURIComponent(seg))
      .join("/");
    const fileRes = await fetch(
      `https://api.telegram.org/file/bot${botToken}/${encodedPath}`,
      { signal: controller.signal },
    );

    if (!fileRes.ok) {
      res
        .status(502)
        .json({ error: "Could not download file bytes from Telegram." });
      return;
    }

    const buf = Buffer.from(await fileRes.arrayBuffer());
    if (buf.byteLength > MAX_TG_FILE_BYTES) {
      res.status(413).json({
        error: "Telegram file exceeds the 12 MB mobile memory limit.",
      });
      return;
    }

    const rawBaseName = filePath.split("/").pop() || "telegram_file.ipynb";
    const safeName =
      rawBaseName.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120) ||
      "telegram_file.ipynb";

    res.setHeader(
      "Content-Type",
      fileRes.headers.get("content-type") || "application/octet-stream",
    );
    res.setHeader("Content-Disposition", `inline; filename="${safeName}"`);
    res.setHeader("Cache-Control", "private, max-age=300");
    res.send(buf);
  } catch (err: unknown) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    res.status(isAbort ? 504 : 502).json({
      error: isAbort
        ? "Timed out while downloading file from Telegram."
        : "Unable to fetch file from Telegram right now.",
    });
  } finally {
    clearTimeout(timeoutId);
  }
});

app.get("/api/telegram/status", async (req, res) => {
  const botToken = getTelegramBotToken();
  const fallbackHost =
    req.get("x-forwarded-host") || req.get("host") || undefined;
  const appBaseUrl = resolvePublicAppBaseUrl(fallbackHost);

  if (!botToken) {
    res.json({
      configured: false,
      tokenValid: false,
      mode: "idle",
      botUsername: null,
      appBaseUrl: appBaseUrl || null,
      statusMessage: "Missing or malformed TELEGRAM_BOT_TOKEN",
    });
    return;
  }

  const me = await callTelegramApi<{ id?: number; username?: string }>(
    botToken,
    "getMe",
    undefined,
    6_000,
  );

  const tokenValid = Boolean(me.ok && me.result?.username);
  res.json({
    configured: true,
    tokenValid,
    mode: tokenValid ? "webhook" : "error",
    botUsername: me.result?.username ?? null,
    appBaseUrl: appBaseUrl || null,
    statusMessage: tokenValid
      ? `Connected as @${me.result?.username} (Vercel webhook mode)`
      : `Telegram rejected token: ${me.description || "unknown error"}`,
  });
});

app.post("/api/telegram-webhook", async (req, res) => {
  const botToken = getTelegramBotToken();
  if (!botToken) {
    console.error("[telegram-webhook] Missing or invalid TELEGRAM_BOT_TOKEN");
    res.status(503).json({ error: "TELEGRAM_BOT_TOKEN is not configured." });
    return;
  }

  const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (webhookSecret) {
    const provided = req.header("x-telegram-bot-api-secret-token") || "";
    const a = Buffer.from(provided);
    const b = Buffer.from(webhookSecret);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      console.warn("[telegram-webhook] Secret token mismatch");
      res.status(401).json({ error: "Unauthorized webhook request." });
      return;
    }
  }

  const update = parseTelegramUpdateBody(req.body);
  const message = update.message || update.edited_message;
  const chatId = message?.chat?.id;
  if (typeof chatId !== "number" || !Number.isSafeInteger(chatId)) {
    console.warn("[telegram-webhook] Ignored update without valid chat.id", {
      update_id: update.update_id ?? null,
      bodyType: typeof req.body,
    });
    res.json({ ok: true, delivered: false, reason: "no_chat_id" });
    return;
  }

  const fallbackHost =
    req.get("x-forwarded-host") || req.get("host") || undefined;
  const baseUrl = resolvePublicAppBaseUrl(fallbackHost);
  const hasHttpsButtonBase = /^https:\/\//i.test(baseUrl);

  console.log("[telegram-webhook] Incoming message", {
    update_id: update.update_id ?? null,
    chatId,
    hasDocument: Boolean(message?.document?.file_id),
    textLength: (message?.text || message?.caption || "").length,
    baseUrl: baseUrl || "(empty)",
  });

  const sendReply = async (
    text: string,
    buttonLabel?: string,
    buttonUrl?: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    const payload: Record<string, unknown> = {
      chat_id: chatId,
      text: text.slice(0, 4000),
    };
    const attachButton = Boolean(
      buttonLabel && buttonUrl && /^https:\/\//i.test(buttonUrl),
    );
    if (attachButton) {
      payload.reply_markup = {
        inline_keyboard: [[{ text: buttonLabel, url: buttonUrl }]],
      };
    }

    const firstAttempt = await callTelegramApi(
      botToken,
      "sendMessage",
      payload,
    );
    if (firstAttempt.ok) {
      return { ok: true };
    }

    if (attachButton) {
      console.warn(
        "[telegram-webhook] Retrying sendMessage without inline button",
        { error: firstAttempt.description },
      );
      const fallbackText = buttonUrl
        ? `${text}\n\n${buttonUrl}`.slice(0, 4000)
        : text.slice(0, 4000);
      const retry = await callTelegramApi(botToken, "sendMessage", {
        chat_id: chatId,
        text: fallbackText,
      });
      if (retry.ok) {
        return { ok: true };
      }
      return {
        ok: false,
        error:
          retry.description || firstAttempt.description || "sendMessage failed",
      };
    }

    return {
      ok: false,
      error: firstAttempt.description || "sendMessage failed",
    };
  };

  try {
    let delivery: { ok: boolean; error?: string };
    const doc = message?.document;

    if (doc && typeof doc.file_id === "string") {
      const fileId = doc.file_id.trim();
      const rawName =
        typeof doc.file_name === "string" && doc.file_name.trim()
          ? doc.file_name.trim()
          : "notebook.ipynb";
      const safeName =
        rawName.replace(/[\r\n/\\]/g, "_").slice(0, 120) || "notebook.ipynb";

      if (!TG_FILE_ID_REGEX.test(fileId)) {
        delivery = await sendReply(
          "Could not read that file link. Please forward the file again.",
        );
      } else if (
        typeof doc.file_size === "number" &&
        doc.file_size > MAX_TG_FILE_BYTES
      ) {
        delivery = await sendReply(
          `${safeName} is larger than the 12 MB mobile limit.`,
        );
      } else if (!SUPPORTED_TG_EXT_REGEX.test(safeName)) {
        delivery = await sendReply(
          "Forward a .ipynb, .py, .zip, .csv, .xlsx, .json, or .txt file to open it directly in PyPath.",
        );
      } else if (!hasHttpsButtonBase) {
        delivery = await sendReply(
          `Received ${safeName}, but PUBLIC_APP_URL is not configured yet.`,
        );
      } else {
        const openUrl = `${baseUrl}/?tg_file=${encodeURIComponent(fileId)}&name=${encodeURIComponent(safeName)}`;
        delivery = await sendReply(
          `Ready! Tap below to open ${safeName} directly in PyPath (auto-run, zero iCloud needed):`,
          "Open in PyPath",
          openUrl,
        );
      }

      res.json({
        ok: true,
        delivered: delivery.ok,
        ...(delivery.error ? { telegramError: delivery.error } : {}),
      });
      return;
    }

    const text = (message?.text || message?.caption || "").trim();
    if (!text) {
      delivery = await sendReply(
        "Send me any Python question (in English or Khmer) or forward a .ipynb / .py file to open it straight in PyPath!",
        hasHttpsButtonBase ? "Open PyPath" : undefined,
        hasHttpsButtonBase ? baseUrl : undefined,
      );
      res.json({
        ok: true,
        delivered: delivery.ok,
        ...(delivery.error ? { telegramError: delivery.error } : {}),
      });
      return;
    }

    if (/^\/(start|help)\b/i.test(text)) {
      const firstName = message?.from?.first_name?.trim();
      const greeting = firstName ? `Hi ${firstName}! ` : "Hi! ";
      delivery = await sendReply(
        `${greeting}Welcome to PyPath Bot.\n\n1. Forward any .ipynb, .py, .zip, or .csv file → get an instant "Open in PyPath" button (no iCloud needed).\n2. Paste a GitHub or raw .ipynb / .py link → open it in 1 tap.\n3. Ask any Python question (English or ភាសាខ្មែរ) right here!`,
        hasHttpsButtonBase ? "Open PyPath" : undefined,
        hasHttpsButtonBase ? baseUrl : undefined,
      );
      res.json({
        ok: true,
        delivered: delivery.ok,
        ...(delivery.error ? { telegramError: delivery.error } : {}),
      });
      return;
    }

    const urlMatch = text.match(DIRECT_FILE_URL_REGEX);
    if (
      urlMatch?.[0] &&
      isSafePublicHttpUrl(urlMatch[0]) &&
      hasHttpsButtonBase
    ) {
      const importLink = `${baseUrl}/?import_url=${encodeURIComponent(urlMatch[0])}`;
      delivery = await sendReply(
        "Found a direct code/notebook link! Tap below to import and open it right inside PyPath:",
        "Open in PyPath",
        importLink,
      );
      res.json({
        ok: true,
        delivered: delivery.ok,
        ...(delivery.error ? { telegramError: delivery.error } : {}),
      });
      return;
    }

    const aiReply = await generateTelegramAiReply(text);
    const mentionsApp = /\b(open|pypath|app|notebook|ide|run)\b/i.test(text);
    delivery = await sendReply(
      aiReply,
      mentionsApp && hasHttpsButtonBase ? "Open PyPath" : undefined,
      mentionsApp && hasHttpsButtonBase ? baseUrl : undefined,
    );
    res.json({
      ok: true,
      delivered: delivery.ok,
      ...(delivery.error ? { telegramError: delivery.error } : {}),
    });
  } catch (err: unknown) {
    console.error("[telegram-webhook] Unhandled error:", err);
    res.status(502).json({ ok: false });
  }
});

// =========================================================================
// 1. STREAMING BILINGUAL AI TUTOR
// =========================================================================
app.post("/api/tutor", async (req, res) => {
  const body = (req.body || {}) as TutorRequestBody;
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (!message) {
    res
      .status(400)
      .json({ error: "Please enter a question for the AI Tutor." });
    return;
  }

  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      code: "API_KEY_MISSING",
      error:
        "Smart AI Tutor is offline because GEMINI_API_KEY is not configured yet. Add GEMINI_API_KEY in Vercel Environment Variables to enable live tutoring.",
    });
    return;
  }

  const languageMode =
    body.languageMode === "en" || body.languageMode === "kh"
      ? body.languageMode
      : "en-kh";
  const systemInstruction = buildSystemInstruction(languageMode);
  const input = buildUserPrompt(body);

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();

  let closed = false;
  res.on("close", () => {
    if (!res.writableEnded) {
      closed = true;
    }
  });

  const writeEvent = (payload: Record<string, unknown>) => {
    if (closed || res.writableEnded) return;
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  writeEvent({ type: "status", phase: "thinking" });

  const keepAlive = setInterval(() => {
    if (!closed && !res.writableEnded) {
      res.write(": keepalive\n\n");
    }
  }, 3000);

  const runStreamWithModel = async (
    model: string,
    thinkingLevel?: "minimal" | "low",
  ): Promise<number> => {
    const stream = await ai.interactions.create({
      model,
      input,
      system_instruction: systemInstruction,
      ...(thinkingLevel
        ? { generation_config: { thinking_level: thinkingLevel } }
        : {}),
      stream: true,
      store: false,
    });

    let emittedChars = 0;
    for await (const event of stream) {
      if (closed) break;
      if (event.event_type === "step.delta" && event.delta?.type === "text") {
        if (event.delta.text) {
          emittedChars += event.delta.text.length;
          writeEvent({ type: "delta", text: event.delta.text });
        }
      }
    }
    return emittedChars;
  };

  try {
    let emittedChars = 0;
    try {
      emittedChars = await runStreamWithModel("gemini-2.5-flash");
    } catch (primaryErr) {
      if (closed) return;
      console.warn("gemini-2.5-flash stream failed, falling back:", primaryErr);
      try {
        emittedChars = await runStreamWithModel(
          "gemini-3.5-flash-lite",
          "minimal",
        );
      } catch (secondaryErr) {
        if (closed) return;
        console.warn("Secondary stream failed, falling back:", secondaryErr);
        emittedChars = await runStreamWithModel("gemini-4-hydrogen", "low");
      }
    }

    if (!closed && emittedChars === 0) {
      const fallback = await ai.interactions.create({
        model: "gemini-3.5-flash-lite",
        input,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: "minimal" },
        store: false,
      });
      if (fallback.output_text) {
        writeEvent({ type: "delta", text: fallback.output_text });
      }
    }

    writeEvent({ type: "done" });
    if (!res.writableEnded) res.end();
  } catch (err: unknown) {
    const status =
      typeof err === "object" && err !== null && "status" in err
        ? Number((err as { status?: number }).status)
        : undefined;
    const rawMessage =
      err instanceof Error
        ? err.message
        : "Unable to reach Gemini AI Tutor right now.";

    let friendly =
      "Could not reach the AI Tutor right now. Please try again in a moment.";
    if (status === 400 || status === 401 || status === 403) {
      friendly =
        "The configured Gemini API key could not be authorized. Check your GEMINI_API_KEY in Vercel.";
    } else if (status === 429) {
      friendly =
        "Too many tutor requests right now. Wait a few seconds and tap Send again.";
    } else if (rawMessage) {
      friendly = rawMessage;
    }

    writeEvent({ type: "error", error: friendly });
    if (!res.writableEnded) res.end();
  } finally {
    clearInterval(keepAlive);
  }
});

// =========================================================================
// 2. "SCAN MY PAPER" HANDWRITTEN CODE GRADER (GEMINI VISION)
// =========================================================================
app.post("/api/grade-paper", async (req, res) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      code: "API_KEY_MISSING",
      error:
        "Handwritten Vision grading requires GEMINI_API_KEY in Vercel Environment Variables. You can still use the manual self-check rubric offline!",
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

  if (!imageBase64 || typeof imageBase64 !== "string") {
    res.status(400).json({
      error: "Please capture or upload a photo of your handwritten code.",
    });
    return;
  }

  const safeMime =
    mimeType === "image/png" ||
    mimeType === "image/webp" ||
    mimeType === "image/jpeg"
      ? mimeType
      : "image/jpeg";

  const gradingSchema = {
    type: "object",
    properties: {
      score: {
        type: "integer",
        description:
          "Score from 0 to 10 based on syntax, indentation, and logic.",
      },
      transcribedCode: {
        type: "string",
        description:
          "Exact Python code transcribed from the handwritten photo.",
      },
      lineChecks: {
        type: "array",
        items: {
          type: "object",
          properties: {
            line: { type: "integer", description: "1-indexed line number." },
            status: { type: "string", enum: ["ok", "warn", "error"] },
            note: {
              type: "string",
              description:
                "Concise syntax/indentation/logic note for this line.",
            },
          },
          required: ["line", "status", "note"],
        },
      },
      logicFeedbackEn: {
        type: "string",
        description: "Encouraging, specific feedback in concise English.",
      },
      logicFeedbackKh: {
        type: "string",
        description:
          "Clear Khmer (ភាសាខ្មែរ) feedback summarizing strengths and fixes.",
      },
      correctedCode: {
        type: "string",
        description: "Clean, working Python 3 solution.",
      },
    },
    required: [
      "score",
      "transcribedCode",
      "lineChecks",
      "logicFeedbackEn",
      "logicFeedbackKh",
      "correctedCode",
    ],
  };

  const textPrompt = [
    `Grade this learner's handwritten Python 3 solution for PyPath.`,
    `Problem Title: ${title || "Python Paper Practice"}`,
    `Prompt: ${prompt || ""}`,
    Array.isArray(requirements) && requirements.length > 0
      ? `Requirements:\n- ${requirements.join("\n- ")}`
      : "",
    referenceSolution ? `Reference Solution:\n${referenceSolution}` : "",
    `Instructions: Carefully read the handwritten Python in the image (check colons :, indentation, quotes, operator precedence, variable names, and logic). If the photo is blurry or has no code, give score 0 and explain politely. Return strict JSON matching the schema.`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const callVision = async (
    model: string,
    thinkingLevel?: "minimal" | "low",
  ) => {
    return ai.interactions.create({
      model,
      input: [
        {
          type: "image",
          mime_type: safeMime,
          data: imageBase64,
        },
        {
          type: "text",
          text: textPrompt,
        },
      ],
      system_instruction:
        "You are an encouraging Python 3 mentor who reads handwritten code accurately and gives line-by-line syntax/indentation checks plus bilingual English and Khmer (ភាសាខ្មែរ) feedback.",
      ...(thinkingLevel
        ? { generation_config: { thinking_level: thinkingLevel } }
        : {}),
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: gradingSchema,
      },
      store: false,
    });
  };

  try {
    let interaction;
    try {
      interaction = await callVision("gemini-2.5-flash");
    } catch {
      interaction = await callVision("gemini-3.5-flash-lite", "minimal");
    }

    const raw = interaction.output_text?.trim() || "{}";
    const parsed = JSON.parse(raw) as {
      score?: number;
      transcribedCode?: string;
      lineChecks?: Array<{
        line: number;
        status: "ok" | "warn" | "error";
        note: string;
      }>;
      logicFeedbackEn?: string;
      logicFeedbackKh?: string;
      correctedCode?: string;
    };

    res.json({
      score: Math.max(0, Math.min(10, Math.round(Number(parsed.score) || 0))),
      transcribedCode: String(
        parsed.transcribedCode || "# Could not detect handwritten code",
      ),
      lineChecks: Array.isArray(parsed.lineChecks)
        ? parsed.lineChecks.slice(0, 20)
        : [],
      logicFeedbackEn: String(
        parsed.logicFeedbackEn ||
          "Review your syntax and indentation carefully.",
      ),
      logicFeedbackKh: String(
        parsed.logicFeedbackKh ||
          "សូមពិនិត្យវេយ្យាករណ៍ និងការដកឃ្លា (indentation) ម្តងទៀត។",
      ),
      correctedCode: String(parsed.correctedCode || referenceSolution || ""),
      gradedAt: Date.now(),
    });
  } catch (err: unknown) {
    const msg =
      err instanceof Error
        ? err.message
        : "Unable to grade handwritten photo right now.";
    res.status(500).json({ error: msg });
  }
});

// =========================================================================
// 3. "+ IMPORT .IPYNB NOTEBOOK" MODULE BUILDER
// =========================================================================
app.post("/api/import-notebook", async (req, res) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      code: "API_KEY_MISSING",
      error:
        "Notebook Module Builder requires GEMINI_API_KEY in Vercel Environment Variables.",
    });
    return;
  }

  const { filename, cellsSummary } = (req.body || {}) as {
    filename?: string;
    cellsSummary?: string;
  };

  if (
    !cellsSummary ||
    typeof cellsSummary !== "string" ||
    cellsSummary.trim().length < 20
  ) {
    res.status(400).json({
      error: "The selected notebook has too little content to build a module.",
    });
    return;
  }

  const notebookSchema = {
    type: "object",
    properties: {
      shortTitle: {
        type: "string",
        description: "Short 2-4 word module title.",
      },
      title: { type: "string", description: "Full module title." },
      subtitle: { type: "string", description: "One concise subtitle line." },
      estimatedMinutes: {
        type: "integer",
        description: "Estimated study minutes (5-20).",
      },
      keyTopics: {
        type: "array",
        items: { type: "string" },
        description: "3 to 4 short key topic strings.",
      },
      overview: { type: "string", description: "2-sentence lesson overview." },
      sections: {
        type: "array",
        description: "2 to 3 structured micro-lesson sections.",
        items: {
          type: "object",
          properties: {
            heading: { type: "string" },
            summary: { type: "string" },
            bullets: { type: "array", items: { type: "string" } },
            khmerNote: {
              type: "string",
              description: "Concise Khmer (ភាសាខ្មែរ) explanation note.",
            },
            exampleCode: {
              type: "string",
              description: "Verified Python 3 snippet from the notebook.",
            },
            exampleOutput: {
              type: "string",
              description: "Exact Python 3 output for exampleCode.",
            },
            trapTitle: { type: "string" },
            trapBody: { type: "string" },
          },
          required: [
            "heading",
            "summary",
            "bullets",
            "khmerNote",
            "exampleCode",
            "exampleOutput",
          ],
        },
      },
      flashcards: {
        type: "array",
        description: "Exactly 8 active-recall SM-2 flashcards.",
        items: {
          type: "object",
          properties: {
            concept: { type: "string" },
            front: { type: "string" },
            frontCode: { type: "string" },
            back: { type: "string" },
            exactOutput: { type: "string" },
            khmerHint: { type: "string" },
            isExamTrap: { type: "boolean" },
          },
          required: ["concept", "front", "back", "khmerHint"],
        },
      },
      questions: {
        type: "array",
        description: "Exactly 8 exam-grade multiple-choice Python 3 questions.",
        items: {
          type: "object",
          properties: {
            type: { type: "string", enum: ["mcq", "output", "trap"] },
            difficulty: { type: "string", enum: ["core", "exam", "tricky"] },
            skillTag: {
              type: "string",
              enum: [
                "Precedence",
                "Types & Casting",
                "Slicing",
                "Mutation",
                "Logic Traps",
                "Scope & Flow",
                "Loops & Functions",
              ],
            },
            prompt: { type: "string" },
            code: { type: "string" },
            options: {
              type: "array",
              items: { type: "string" },
              description: "Exactly 4 answer choices.",
            },
            correctIndex: { type: "integer", description: "0, 1, 2, or 3." },
            explanation: { type: "string" },
            isExamTrap: { type: "boolean" },
          },
          required: [
            "type",
            "difficulty",
            "skillTag",
            "prompt",
            "options",
            "correctIndex",
            "explanation",
          ],
        },
      },
    },
    required: [
      "shortTitle",
      "title",
      "subtitle",
      "estimatedMinutes",
      "keyTopics",
      "overview",
      "sections",
      "flashcards",
      "questions",
    ],
  };

  const trimmedCells = cellsSummary.slice(0, 14000);
  const promptText = `Convert this Jupyter notebook ("${filename || "imported.ipynb"}") into a complete PyPath Python 3 study module with:\n- 2 to 3 structured lesson sections (each with exact Python 3 output and Khmer note)\n- Exactly 8 active-recall flashcards (with Khmer hints)\n- Exactly 8 multiple-choice questions (4 options each, verified Python 3 answers, skillTag assigned)\n\nNOTEBOOK CELLS:\n${trimmedCells}`;

  const callBuilder = async (
    model: string,
    thinkingLevel?: "minimal" | "low",
  ) => {
    return ai.interactions.create({
      model,
      input: promptText,
      system_instruction:
        "You are an expert Python 3 curriculum designer for PyPath. Verify every Python 3 output strictly. Produce concise, beginner-friendly study content with crisp Khmer (ភាសាខ្មែរ) hints.",
      ...(thinkingLevel
        ? { generation_config: { thinking_level: thinkingLevel } }
        : {}),
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: notebookSchema,
      },
      store: false,
    });
  };

  try {
    let interaction;
    try {
      interaction = await callBuilder("gemini-2.5-flash");
    } catch {
      interaction = await callBuilder("gemini-3.5-flash-lite", "minimal");
    }

    const raw = interaction.output_text?.trim() || "{}";
    const parsed = JSON.parse(raw);
    res.json(parsed);
  } catch (err: unknown) {
    const msg =
      err instanceof Error
        ? err.message
        : "Unable to generate module from notebook.";
    res.status(500).json({ error: msg });
  }
});

export default app;