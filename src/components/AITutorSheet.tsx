import React, { useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  Send,
  RotateCcw,
  AlertCircle,
  BookOpen,
  Code2,
  Square,
  X,
} from 'lucide-react';
import { TutorContext, TutorLanguageMode, TutorMessage } from '../types';
import { fetchTutorStatus, streamTutorReply } from '../lib/aiTutor';
import { IOSSheet } from './IOSSheet';
import { IOSSegmentedControl } from './IOSSegmentedControl';
import { CodeBlock } from './CodeBlock';

interface AITutorSheetProps {
  open: boolean;
  onClose: () => void;
  context: TutorContext;
  defaultLanguageMode?: TutorLanguageMode;
  docked?: boolean;
  embedded?: boolean;
}

const LANGUAGE_OPTIONS: { value: TutorLanguageMode; label: string }[] = [
  { value: 'en-kh', label: 'EN + ខ្មែរ' },
  { value: 'en', label: 'English' },
  { value: 'kh', label: 'ខ្មែរ' },
];

function renderFormattedContent(content: string): React.ReactNode {
  // Split fenced code blocks ```python ... ```
  const segments = content.split(/(```[\s\S]*?```)/g);
  return segments.map((seg, idx) => {
    if (seg.startsWith('```') && seg.endsWith('```')) {
      const inner = seg.slice(3, -3).replace(/^(python|py|text)\n?/i, '').trim();
      return (
        <div key={idx} className="my-2">
          <CodeBlock code={inner} showLineNumbers={false} compact />
        </div>
      );
    }

    const lines = seg.split('\n');
    return (
      <div key={idx} className="space-y-1.5">
        {lines.map((line, lIdx) => {
          if (!line.trim()) return <div key={lIdx} className="h-1" />;
          // Render inline `code` and **bold**
          const parts = line.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
          return (
            <p key={lIdx} className="text-[14px] leading-[1.6] khmer-text break-words">
              {parts.map((part, pIdx) => {
                if (part.startsWith('`') && part.endsWith('`')) {
                  return (
                    <code
                      key={pIdx}
                      className="font-mono text-[12.5px] px-1.5 py-0.5 rounded-[6px] bg-black/8 dark:bg-white/12 text-[#007AFF] dark:text-[#64D2FF]"
                    >
                      {part.slice(1, -1)}
                    </code>
                  );
                }
                if (part.startsWith('**') && part.endsWith('**')) {
                  return (
                    <strong key={pIdx} className="font-semibold text-black dark:text-white">
                      {part.slice(2, -2)}
                    </strong>
                  );
                }
                return <React.Fragment key={pIdx}>{part}</React.Fragment>;
              })}
            </p>
          );
        })}
      </div>
    );
  });
}

export const AITutorSheet: React.FC<AITutorSheetProps> = ({
  open,
  onClose,
  context,
  defaultLanguageMode = 'en-kh',
  docked = false,
  embedded = false,
}) => {
  const [languageMode, setLanguageMode] = useState<TutorLanguageMode>(defaultLanguageMode);
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [apiConfigured, setApiConfigured] = useState<boolean | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const contextKeyRef = useRef<string>('');

  const contextKey = `${context.source}:${context.title}:${context.userWrongAnswer || ''}:${context.code || ''}`;

  useEffect(() => {
    if (!open) return;
    let mounted = true;
    fetchTutorStatus().then((status) => {
      if (mounted) setApiConfigured(status.configured);
    });
    return () => {
      mounted = false;
    };
  }, [open]);

  // Reset conversation neatly when switching to a different lesson/card/question context
  useEffect(() => {
    if (open && contextKey !== contextKeyRef.current) {
      abortRef.current?.abort();
      setIsStreaming(false);
      setMessages([]);
      setInput('');
      contextKeyRef.current = contextKey;
    }
  }, [open, contextKey]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isStreaming]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const [thinkingSec, setThinkingSec] = useState(0);

  useEffect(() => {
    if (!isStreaming) {
      setThinkingSec(0);
      return;
    }
    const id = window.setInterval(() => {
      setThinkingSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isStreaming]);

  const quickPrompts =
    context.source === 'general'
      ? [
          {
            label: 'Top 5 Python Traps (EN + KH)',
            prompt:
              'List the top 5 Python 3 beginner & exam traps with short English + Khmer explanations.',
          },
          {
            label: 'Explain // vs / vs %',
            prompt:
              'Explain Python division (/), floor division (//), and modulo (%) including negative numbers like -7 // 2.',
          },
          {
            label: 'return vs print() in def',
            prompt:
              'Explain the difference between return and print() inside a Python function with a short example and Khmer summary.',
          },
          {
            label: 'Give 1 tricky trace Q',
            prompt:
              'Give me 1 short tricky Python 3 output-prediction question and hide the answer at the bottom.',
          },
        ]
      : [
          {
            label: 'Explain simpler (EN + KH)',
            prompt:
              'Explain this concept much more simply with a quick English + Khmer summary.',
          },
          {
            label: 'Trace line by line',
            prompt:
              'Trace this Python code line by line showing each variable value and final output.',
          },
          {
            label: context.userWrongAnswer
              ? 'Why is my answer wrong?'
              : 'What is the #1 trap here?',
            prompt: context.userWrongAnswer
              ? `Why is my answer ("${context.userWrongAnswer}") wrong, and how do I get the right output?`
              : 'What is the #1 common bug or trap learners fall for on this topic?',
          },
          {
            label: 'Give 1 similar challenge',
            prompt:
              'Give me 1 short tricky Python 3 practice snippet on this same concept, hide the answer at the bottom.',
          },
        ];

  const handleStop = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setMessages((prev) =>
      prev.map((m) => (m.isStreaming ? { ...m, isStreaming: false } : m))
    );
  };

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || isStreaming) return;

    setInput('');
    const userMsg: TutorMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
    };
    const assistantId = `a-${Date.now() + 1}`;
    const assistantPlaceholder: TutorMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      isStreaming: true,
    };

    const nextHistory = [...messages, userMsg];
    setMessages([...nextHistory, assistantPlaceholder]);
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    const result = await streamTutorReply({
      message: text,
      languageMode,
      context,
      history: nextHistory,
      signal: controller.signal,
      onDelta: (chunk) => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: m.content + chunk } : m
          )
        );
      },
    });

    setIsStreaming(false);
    if (!result.ok) {
      if (result.code === 'API_KEY_MISSING') {
        setApiConfigured(false);
      }
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: result.error,
                isStreaming: false,
                isError: true,
              }
            : m
        )
      );
    } else {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content:
                  m.content.trim() ||
                  'Done! Let me know if you want another Python trace example.',
                isStreaming: false,
              }
            : m
        )
      );
    }
  };

  const clearButton =
    messages.length > 0 ? (
      <button
        type="button"
        onClick={() => {
          abortRef.current?.abort();
          setIsStreaming(false);
          setMessages([]);
        }}
        aria-label="Clear chat"
        className="w-8 h-8 rounded-full bg-[#E5E5EA] dark:bg-[#2C2C2E] flex items-center justify-center text-[#6E6E73] dark:text-[#98989D] active:opacity-70"
      >
        <RotateCcw className="w-3.5 h-3.5" />
      </button>
    ) : undefined;

  const tutorBody = (
    <div className="flex flex-col flex-1 min-h-0">
        {/* Language segmented toggle & Context strip */}
        <div className="px-4 pt-3 pb-2.5 space-y-2.5 border-b border-[rgba(60,60,67,0.14)] dark:border-[rgba(84,84,88,0.45)] bg-[#F2F2F7] dark:bg-[#1C1C1E] shrink-0">
          <IOSSegmentedControl
            options={LANGUAGE_OPTIONS}
            value={languageMode}
            onChange={setLanguageMode}
            size="sm"
          />

          <div className="rounded-[14px] bg-white dark:bg-[#2C2C2E] px-3 py-2 border border-black/5 dark:border-white/8 flex items-start gap-2.5">
            <div className="w-7 h-7 rounded-[9px] bg-[#5856D6]/12 dark:bg-[#5E5CE6]/20 text-[#5856D6] dark:text-[#9E9BFF] flex items-center justify-center shrink-0 mt-0.5">
              {context.code ? <Code2 className="w-4 h-4" /> : <BookOpen className="w-4 h-4" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5856D6] dark:text-[#9E9BFF]">
                {context.source === 'general'
                  ? 'General Study Mode'
                  : `Context • ${context.source}${context.moduleId ? ` M${context.moduleId}` : ''}`}
              </p>
              <p className="text-[13px] font-semibold text-black dark:text-white truncate">
                {context.title}
              </p>
              {context.userWrongAnswer && (
                <p className="text-[11.5px] text-[#FF3B30] dark:text-[#FF453A] truncate mt-0.5">
                  Your answer: {context.userWrongAnswer}
                </p>
              )}
            </div>
          </div>

          {apiConfigured === false && (
            <div className="rounded-[14px] bg-[#FF9500]/12 dark:bg-[#FF9F0A]/15 border border-[#FF9500]/30 px-3 py-2 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-[#FF9500] dark:text-[#FF9F0A] shrink-0 mt-0.5" />
              <p className="text-[12px] text-black/80 dark:text-white/85 leading-snug">
                AI Tutor needs a Gemini API key in Google AI Studio{' '}
                <span className="font-semibold">Settings &gt; Secrets</span>. All lessons,
                flashcards, lab drills, and quizzes work 100% offline.
              </p>
            </div>
          )}
        </div>

        {/* Messages stream */}
        <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3">
          {messages.length === 0 ? (
            <div className="space-y-3 py-2">
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#007AFF] to-[#5856D6] flex items-center justify-center text-white shrink-0 shadow-sm">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="rounded-[18px] rounded-tl-[6px] bg-white dark:bg-[#2C2C2E] px-3.5 py-2.5 text-[14px] text-black dark:text-white border border-black/5 dark:border-white/8 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                  <p className="font-semibold mb-1">
                    Ready to trace Python together!
                  </p>
                  <p className="text-[13.5px] text-[#6E6E73] dark:text-[#98989D] khmer-text">
                    Tap a quick prompt below or ask any Python 3 question in English or ភាសាខ្មែរ.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {quickPrompts.map((qp) => (
                  <button
                    key={qp.label}
                    type="button"
                    onClick={() => handleSend(qp.prompt)}
                    className="text-left px-3.5 py-2.5 rounded-[14px] bg-white dark:bg-[#2C2C2E] border border-[#007AFF]/20 dark:border-[#0A84FF]/30 text-[13px] font-semibold text-[#007AFF] dark:text-[#0A84FF] active:bg-[#007AFF]/10 ios-press"
                  >
                    {qp.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-[18px] px-3.5 py-2.5 ${
                        isUser
                          ? 'rounded-br-[6px] bg-[#007AFF] dark:bg-[#0A84FF] text-white'
                          : msg.isError
                          ? 'rounded-bl-[6px] bg-[#FF3B30]/10 dark:bg-[#FF453A]/15 border border-[#FF3B30]/30 text-[#FF3B30] dark:text-[#FF6961]'
                          : 'rounded-bl-[6px] bg-white dark:bg-[#2C2C2E] text-black dark:text-white border border-black/5 dark:border-white/8'
                      }`}
                    >
                      {isUser ? (
                        <p className="text-[14px] leading-snug khmer-text whitespace-pre-wrap">
                          {msg.content}
                        </p>
                      ) : msg.content ? (
                        <div className="space-y-2">
                          {renderFormattedContent(msg.content)}
                          {msg.isError && (
                            <button
                              type="button"
                              onClick={() => {
                                const prevUser = [...messages]
                                  .reverse()
                                  .find((m) => m.role === 'user');
                                if (prevUser) {
                                  setMessages((prev) => prev.filter((m) => m.id !== msg.id));
                                  handleSend(prevUser.content);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FF3B30]/15 text-[#D70015] dark:text-[#FF6961] text-[12px] font-semibold ios-press"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Retry</span>
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 py-0.5 text-[13px] text-[#6E6E73] dark:text-[#98989D]">
                          <div className="flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#007AFF] animate-bounce" />
                            <span className="w-1.5 h-1.5 rounded-full bg-[#007AFF] animate-bounce [animation-delay:120ms]" />
                            <span className="w-1.5 h-1.5 rounded-full bg-[#007AFF] animate-bounce [animation-delay:240ms]" />
                          </div>
                          <span className="tabular-nums">
                            {thinkingSec >= 3 ? `Thinking… ${thinkingSec}s` : 'Thinking…'}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Quick follow-up pills when not streaming */}
              {!isStreaming && (
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar pt-1">
                  {quickPrompts.map((qp) => (
                    <button
                      key={qp.label}
                      type="button"
                      onClick={() => handleSend(qp.prompt)}
                      className="shrink-0 px-3 py-1.5 rounded-full bg-white dark:bg-[#2C2C2E] border border-black/8 dark:border-white/10 text-[12px] font-medium text-[#007AFF] dark:text-[#0A84FF] ios-press"
                    >
                      {qp.label}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          <div ref={scrollEndRef} />
        </div>

        {/* Sticky iOS Message Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="px-3 py-2.5 pb-safe border-t border-[rgba(60,60,67,0.14)] dark:border-[rgba(84,84,88,0.45)] bg-white/90 dark:bg-[#1C1C1E]/95 backdrop-blur-lg flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask in English or ខ្មែរ..."
            disabled={isStreaming}
            className="flex-1 min-h-[40px] rounded-full bg-[#F2F2F7] dark:bg-[#2C2C2E] border border-black/8 dark:border-white/10 px-4 text-[15px] text-black dark:text-white placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40 khmer-text"
          />
          {isStreaming ? (
            <button
              type="button"
              onClick={handleStop}
              aria-label="Stop response"
              className="w-10 h-10 rounded-full bg-[#FF3B30] dark:bg-[#FF453A] text-white flex items-center justify-center shrink-0 ios-press"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Send message"
              className="w-10 h-10 rounded-full bg-[#007AFF] dark:bg-[#0A84FF] disabled:opacity-35 text-white flex items-center justify-center shrink-0 ios-press"
            >
              <Send className="w-4 h-4" />
            </button>
          )}
        </form>
      </div>
  );

  if (embedded) {
    if (!open) return null;
    return (
      <div className="flex flex-col flex-1 min-h-0 bg-[#F2F2F7] dark:bg-[#1C1C1E]">
        {messages.length > 0 && (
          <div className="px-4 pt-2 flex justify-end bg-[#F2F2F7] dark:bg-[#1C1C1E]">
            <button
              type="button"
              onClick={() => {
                abortRef.current?.abort();
                setIsStreaming(false);
                setMessages([]);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white dark:bg-[#2C2C2E] text-[11px] font-semibold text-[#6E6E73] dark:text-[#98989D] border border-black/5 dark:border-white/10"
            >
              <RotateCcw className="w-3 h-3" />
              <span>New Chat</span>
            </button>
          </div>
        )}
        {tutorBody}
      </div>
    );
  }

  if (docked) {
    if (!open) return null;
    return (
      <aside
        aria-label="AI Python Tutor Side Panel"
        className="w-[390px] xl:w-[420px] shrink-0 h-screen sticky top-0 border-l border-[rgba(60,60,67,0.16)] dark:border-white/12 bg-[#F2F2F7] dark:bg-[#1C1C1E] flex flex-col overflow-hidden z-40 shadow-[-6px_0_24px_rgba(0,0,0,0.06)]"
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[rgba(60,60,67,0.14)] dark:border-[rgba(84,84,88,0.4)] shrink-0 bg-[#F2F2F7] dark:bg-[#1C1C1E]">
          <div className="min-w-0">
            <h3 className="text-[16px] font-bold tracking-tight text-black dark:text-white truncate">
              AI Python Tutor
            </h3>
            <p className="text-[11.5px] text-[#6E6E73] dark:text-[#98989D] truncate">
              PyPath · Bilingual Python 3 Coach
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {clearButton}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close AI Tutor panel"
              className="w-8 h-8 rounded-full bg-[#E5E5EA] dark:bg-[#2C2C2E] flex items-center justify-center text-[#6E6E73] dark:text-[#98989D] active:opacity-70"
            >
              <X className="w-4 h-4 stroke-[2.2]" />
            </button>
          </div>
        </div>
        {tutorBody}
      </aside>
    );
  }

  return (
    <IOSSheet
      open={open}
      onClose={onClose}
      title="AI Python Tutor"
      subtitle="PyPath · Bilingual Python 3 Coach"
      maxWidthClass="max-w-[500px]"
      noPadding
      headerRight={clearButton}
    >
      {tutorBody}
    </IOSSheet>
  );
};
