import {
  CustomModule,
  Flashcard,
  LessonSection,
  ModuleId,
  PaperVisionGrade,
  QuizQuestion,
  SkillTag,
} from '../types';

/**
 * Downscale a captured/uploaded photo client-side to a crisp JPEG (<= 1400px)
 * so iPhone camera photos upload rapidly to /api/grade-paper.
 */
export async function compressImageToBase64(
  file: File
): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const img = new Image();
      img.onerror = () => {
        const comma = dataUrl.indexOf(',');
        resolve({
          base64: comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl,
          mimeType: file.type || 'image/jpeg',
          previewUrl: dataUrl,
        });
      };
      img.onload = () => {
        const maxDim = 1400;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const comma = dataUrl.indexOf(',');
          resolve({
            base64: comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl,
            mimeType: file.type || 'image/jpeg',
            previewUrl: dataUrl,
          });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        const comma = compressed.indexOf(',');
        resolve({
          base64: compressed.slice(comma + 1),
          mimeType: 'image/jpeg',
          previewUrl: compressed,
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export async function gradeHandwrittenPaper(params: {
  imageBase64: string;
  mimeType: string;
  title: string;
  prompt: string;
  requirements: string[];
  referenceSolution: string;
}): Promise<{ ok: true; grade: PaperVisionGrade } | { ok: false; error: string; code?: string }> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 45000);
    const res = await fetch('/api/grade-paper', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify(params),
    });
    window.clearTimeout(timer);

    const data = await res.json();
    if (!res.ok) {
      return {
        ok: false,
        error: data?.error || 'Could not grade your photo right now.',
        code: data?.code,
      };
    }
    return { ok: true, grade: data as PaperVisionGrade };
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: false, error: 'Grading timed out. Try a clearer, closer photo and tap Scan again.' };
    }
    return {
      ok: false,
      error: 'Network error while grading handwritten code. You can still use the manual rubric offline.',
    };
  }
}

export interface ParsedNotebookPreview {
  filename: string;
  markdownCount: number;
  codeCount: number;
  cellsSummary: string;
}

export function parseIpynbFile(filename: string, rawText: string): {
  ok: true;
  preview: ParsedNotebookPreview;
} | { ok: false; error: string } {
  try {
    const json = JSON.parse(rawText) as {
      cells?: Array<{
        cell_type?: string;
        source?: string | string[];
      }>;
    };
    if (!json || !Array.isArray(json.cells) || json.cells.length === 0) {
      return { ok: false, error: 'This file does not appear to be a valid Jupyter .ipynb notebook.' };
    }

    let markdownCount = 0;
    let codeCount = 0;
    const chunks: string[] = [];

    for (const cell of json.cells) {
      const text = Array.isArray(cell.source)
        ? cell.source.join('')
        : typeof cell.source === 'string'
        ? cell.source
        : '';
      const trimmed = text.trim();
      if (!trimmed) continue;

      if (cell.cell_type === 'markdown') {
        markdownCount += 1;
        chunks.push(`[MARKDOWN]\n${trimmed}`);
      } else if (cell.cell_type === 'code') {
        codeCount += 1;
        chunks.push(`[CODE]\n${trimmed}`);
      }
    }

    if (chunks.length === 0) {
      return { ok: false, error: 'The notebook contains no markdown or code cells.' };
    }

    return {
      ok: true,
      preview: {
        filename,
        markdownCount,
        codeCount,
        cellsSummary: chunks.join('\n\n'),
      },
    };
  } catch {
    return { ok: false, error: 'Could not parse JSON. Make sure you selected a valid .ipynb file.' };
  }
}

interface RawGeneratedModule {
  shortTitle?: string;
  title?: string;
  subtitle?: string;
  estimatedMinutes?: number;
  keyTopics?: string[];
  overview?: string;
  sections?: Array<{
    heading: string;
    summary: string;
    bullets?: string[];
    khmerNote?: string;
    exampleCode?: string;
    exampleOutput?: string;
    trapTitle?: string;
    trapBody?: string;
  }>;
  flashcards?: Array<{
    concept: string;
    front: string;
    frontCode?: string;
    back: string;
    exactOutput?: string;
    khmerHint?: string;
    isExamTrap?: boolean;
  }>;
  questions?: Array<{
    type?: 'mcq' | 'output' | 'trap';
    difficulty?: 'core' | 'exam' | 'tricky';
    skillTag?: SkillTag;
    prompt: string;
    code?: string;
    options: string[];
    correctIndex: number;
    explanation: string;
    isExamTrap?: boolean;
  }>;
}

export async function generateCustomModuleFromNotebook(
  preview: ParsedNotebookPreview,
  nextModuleId: ModuleId
): Promise<{ ok: true; customModule: CustomModule } | { ok: false; error: string }> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 50000);
    const res = await fetch('/api/import-notebook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        filename: preview.filename,
        cellsSummary: preview.cellsSummary,
      }),
    });
    window.clearTimeout(timer);

    const data = (await res.json()) as RawGeneratedModule & { error?: string };
    if (!res.ok) {
      return { ok: false, error: data?.error || 'Could not generate module from this notebook.' };
    }

    const prefix = `custom-${nextModuleId}-${Date.now()}`;
    const sections: LessonSection[] = (data.sections || []).slice(0, 4).map((sec, idx) => ({
      id: `${prefix}-sec-${idx}`,
      heading: sec.heading || `Topic ${idx + 1}`,
      summary: sec.summary || '',
      bullets: Array.isArray(sec.bullets) ? sec.bullets : [],
      khmerNote: sec.khmerNote || undefined,
      examples: sec.exampleCode
        ? [
            {
              id: `${prefix}-ex-${idx}`,
              inLabel: `In [${idx + 1}]`,
              outLabel: 'Out',
              code: sec.exampleCode,
              output: sec.exampleOutput ?? '',
              tapToTrace: true,
            },
          ]
        : [],
      traps:
        sec.trapTitle && sec.trapBody
          ? [
              {
                id: `${prefix}-trap-${idx}`,
                title: sec.trapTitle,
                body: sec.trapBody,
              },
            ]
          : [],
    }));

    const flashcards: Flashcard[] = (data.flashcards || []).slice(0, 10).map((fc, idx) => ({
      id: `${prefix}-fc-${idx}`,
      moduleId: nextModuleId,
      concept: fc.concept || 'Key Concept',
      front: fc.front || 'Recall this concept',
      frontCode: fc.frontCode || undefined,
      back: fc.back || '',
      exactOutput: fc.exactOutput || undefined,
      khmerHint: fc.khmerHint || undefined,
      isExamTrap: Boolean(fc.isExamTrap),
    }));

    const questions: QuizQuestion[] = (data.questions || []).slice(0, 10).map((q, idx) => {
      const opts =
        Array.isArray(q.options) && q.options.length >= 2
          ? q.options.slice(0, 4)
          : ['True', 'False', 'None', 'Error'];
      const correctIdx = Math.max(0, Math.min(opts.length - 1, Number(q.correctIndex) || 0));
      return {
        id: `${prefix}-q-${idx}`,
        moduleId: nextModuleId,
        type: q.type === 'output' || q.type === 'trap' ? q.type : 'mcq',
        difficulty: q.difficulty === 'exam' || q.difficulty === 'tricky' ? q.difficulty : 'core',
        skillTag: q.skillTag,
        prompt: q.prompt || 'What does this Python snippet do?',
        code: q.code || undefined,
        options: opts,
        correctIndex: correctIdx,
        explanation: q.explanation || '',
        isExamTrap: Boolean(q.isExamTrap),
      };
    });

    const quickChecks = questions.slice(0, 2).map((q, idx) => ({
      id: `${prefix}-qc-${idx}`,
      moduleId: nextModuleId,
      prompt: q.prompt,
      code: q.code,
      options: q.options,
      correctIndex: q.correctIndex,
      explanation: q.explanation,
      linkedQuestionId: q.id,
    }));

    const customModule: CustomModule = {
      importedAt: Date.now(),
      module: {
        id: nextModuleId,
        shortTitle: data.shortTitle || preview.filename.replace(/\.ipynb$/i, '').slice(0, 22),
        title: data.title || preview.filename.replace(/\.ipynb$/i, ''),
        subtitle: data.subtitle || 'Imported Jupyter Notebook Study Module',
        notebooks: [preview.filename],
        estimatedMinutes: Math.max(5, Math.min(25, Number(data.estimatedMinutes) || 10)),
        icon: 'terminal',
        keyTopics: Array.isArray(data.keyTopics) ? data.keyTopics.slice(0, 4) : ['Notebook Concepts'],
        isCustom: true,
      },
      lesson: {
        moduleId: nextModuleId,
        overview: data.overview || 'Structured lesson generated from your uploaded Jupyter notebook.',
        sections,
        quickChecks,
      },
      flashcards,
      questions,
    };

    return { ok: true, customModule };
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: false, error: 'Notebook import timed out. Try a smaller notebook or retry.' };
    }
    return { ok: false, error: 'Could not reach the Notebook Builder service. Please try again.' };
  }
}
