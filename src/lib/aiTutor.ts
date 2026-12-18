import { TutorContext, TutorLanguageMode, TutorMessage } from '../types';

export interface TutorStatus {
  configured: boolean;
  model?: string;
}

export async function fetchTutorStatus(): Promise<TutorStatus> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);
    const res = await fetch('/api/tutor/status', { signal: controller.signal });
    window.clearTimeout(timer);
    if (!res.ok) return { configured: false };
    const data = (await res.json()) as TutorStatus;
    return { configured: Boolean(data.configured), model: data.model };
  } catch {
    return { configured: false };
  }
}

export interface StreamTutorParams {
  message: string;
  languageMode: TutorLanguageMode;
  context: TutorContext;
  history: TutorMessage[];
  signal?: AbortSignal;
  onDelta: (chunk: string) => void;
  onStatus?: (phase: string) => void;
}

export async function streamTutorReply({
  message,
  languageMode,
  context,
  history,
  signal,
  onDelta,
  onStatus,
}: StreamTutorParams): Promise<{ ok: true } | { ok: false; error: string; code?: string }> {
  // Combine caller abort signal with a 35s safety timeout so UI can never hang forever
  const timeoutController = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => timeoutController.abort();
  signal?.addEventListener('abort', onExternalAbort, { once: true });

  const timeoutId = window.setTimeout(() => {
    timedOut = true;
    timeoutController.abort();
  }, 35000);

  const processBlock = (
    rawPart: string
  ): { error?: string } | null => {
    const lines = rawPart.split('\n');
    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      try {
        const payload = JSON.parse(line.slice(6)) as {
          type: 'delta' | 'done' | 'error' | 'status';
          text?: string;
          phase?: string;
          error?: string;
        };
        if (payload.type === 'delta' && payload.text) {
          onDelta(payload.text);
        } else if (payload.type === 'status' && payload.phase) {
          onStatus?.(payload.phase);
        } else if (payload.type === 'error') {
          return { error: payload.error || 'AI Tutor encountered an error.' };
        }
      } catch {
        // Ignore malformed event chunk
      }
    }
    return null;
  };

  try {
    const res = await fetch('/api/tutor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: timeoutController.signal,
      body: JSON.stringify({
        message,
        languageMode,
        context,
        history: history
          .filter((m) => !m.isError && m.content.trim().length > 0)
          .slice(-6)
          .map((m) => ({ role: m.role, content: m.content })),
      }),
    });

    if (!res.ok) {
      let errorMsg = 'The AI Tutor is temporarily unavailable.';
      let code: string | undefined;
      try {
        const json = (await res.json()) as { error?: string; code?: string };
        if (json.error) errorMsg = json.error;
        if (json.code) code = json.code;
      } catch {
        // Fallback generic message
      }
      return { ok: false, error: errorMsg, code };
    }

    if (!res.body) {
      return { ok: false, error: 'Empty response stream from AI Tutor.' };
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const parts = buffer.split('\n\n');
      buffer = parts.pop() || '';

      for (const rawPart of parts) {
        const errObj = processBlock(rawPart);
        if (errObj?.error) {
          return { ok: false, error: errObj.error };
        }
      }
    }

    // Flush any remaining decoded bytes
    buffer += decoder.decode();
    if (buffer.trim()) {
      const errObj = processBlock(buffer);
      if (errObj?.error) {
        return { ok: false, error: errObj.error };
      }
    }

    return { ok: true };
  } catch (err: unknown) {
    if (timedOut) {
      return {
        ok: false,
        error: 'The AI Tutor took too long to reply. Tap Retry to try again.',
      };
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: true };
    }
    return {
      ok: false,
      error:
        'Could not connect to the AI Tutor service. Check your connection and try again.',
    };
  } finally {
    window.clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}
