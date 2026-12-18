export type ModuleId = number;

export type AppTab = 'home' | 'lessons' | 'cards' | 'lab' | 'notebooks' | 'quiz';

export type ThemeMode = 'light' | 'dark' | 'system';

export type LabMode = 'ide' | 'playground' | 'predict' | 'bughunt' | 'fillorder' | 'paper';

export type RightDockTab = 'runner' | 'visualizer' | 'tutor';

export type SM2Rating = 'again' | 'hard' | 'good' | 'easy';

export type SkillTag =
  | 'Precedence'
  | 'Types & Casting'
  | 'Slicing'
  | 'Mutation'
  | 'Logic Traps'
  | 'Scope & Flow'
  | 'Loops & Functions';

export interface CodeVariableState {
  name: string;
  value: string;
  type: string;
  scope?: 'global' | 'local';
  changed?: boolean;
}

export interface CodeStep {
  line: number; // 0-indexed active line
  explanation: string;
  variables: CodeVariableState[];
  output: string[];
}

export interface CodeStepperSpec {
  id: string;
  title: string;
  subtitle?: string;
  code: string;
  steps: CodeStep[];
}

export interface PaperLineCheck {
  line: number;
  status: 'ok' | 'warn' | 'error';
  note: string;
}

export interface PaperVisionGrade {
  score: number; // 0..10
  transcribedCode: string;
  lineChecks: PaperLineCheck[];
  logicFeedbackEn: string;
  logicFeedbackKh: string;
  correctedCode: string;
  gradedAt: number;
}

export interface ModuleInfo {
  id: ModuleId;
  shortTitle: string;
  title: string;
  subtitle: string;
  notebooks: string[];
  estimatedMinutes: number;
  icon:
    | 'terminal'
    | 'box'
    | 'layers'
    | 'calculator'
    | 'type'
    | 'git-branch'
    | 'list-tree'
    | 'repeat';
  keyTopics: string[];
  isCustom?: boolean;
}

export interface CodeExample {
  id: string;
  code: string;
  output?: string;
  inLabel?: string;
  outLabel?: string;
  tapToTrace?: boolean;
  traceHint?: string;
  caption?: string;
  isError?: boolean;
}

export interface ExamTrapCallout {
  id: string;
  title: string;
  body: string;
  code?: string;
  wrongNote?: string;
  rightNote?: string;
  isStaleNotebookWarning?: boolean;
}

export type LessonWidgetType =
  | 'data-types-matrix'
  | 'truth-table-sandbox'
  | 'precedence-ladder'
  | 'expressions-vs-statements'
  | 'transaction-flowchart';

export interface LessonSection {
  id: string;
  heading: string;
  summary: string;
  bullets?: string[];
  khmerNote?: string;
  examples?: CodeExample[];
  traps?: ExamTrapCallout[];
  widget?: LessonWidgetType;
}

export interface QuickCheckQuestion {
  id: string;
  moduleId: ModuleId;
  prompt: string;
  code?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  linkedQuestionId?: string;
}

export interface Lesson {
  moduleId: ModuleId;
  overview: string;
  tryItLiveTitle?: string;
  tryItLivePrompt?: string;
  tryItLiveCode?: string;
  sections: LessonSection[];
  quickChecks: QuickCheckQuestion[];
}

export interface Flashcard {
  id: string;
  moduleId: ModuleId;
  concept: string;
  front: string;
  frontCode?: string;
  back: string;
  exactOutput?: string;
  trapNote?: string;
  khmerHint?: string;
  isExamTrap?: boolean;
}

export interface SM2CardState {
  cardId: string;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  dueDate: number; // timestamp in ms
  lastReviewed?: number;
  lapses: number;
}

export interface PlaygroundTestCase {
  label: string;
  assertCode: string;
}

export interface PlaygroundExercise {
  id: string;
  moduleId: ModuleId;
  title: string;
  difficulty: 'beginner' | 'intermediate' | 'challenge';
  prompt: string;
  starterCode: string;
  hint: string;
  khmerHint?: string;
  solutionCode: string;
  tests: PlaygroundTestCase[];
}

export interface PredictOutputDrill {
  id: string;
  mode: 'predict';
  moduleId: ModuleId;
  title: string;
  prompt: string;
  code: string;
  options: string[];
  correctIndex: number;
  acceptedTextAnswers?: string[];
  traceSteps: string[];
  isExamTrap?: boolean;
}

export interface BugHuntDrill {
  id: string;
  mode: 'bughunt';
  moduleId: ModuleId;
  title: string;
  prompt: string;
  lines: string[];
  buggyLineIndices: number[]; // 0-indexed
  errorType: string;
  fixOptions: string[];
  correctFixIndex: number;
  explanation: string;
}

export interface FillOrderDrill {
  id: string;
  mode: 'fillorder';
  moduleId: ModuleId;
  title: string;
  kind: 'fill' | 'order';
  prompt: string;
  template?: string;
  blanks?: { id: number; answer: string }[];
  chips: string[];
  correctOrder?: string[];
  expectedOutput: string;
  explanation: string;
}

export interface PaperPracticeDrill {
  id: string;
  mode: 'paper';
  moduleId: ModuleId;
  title: string;
  prompt: string;
  requirements: string[];
  starterHint: string;
  suggestedMinutes: number;
  referenceSolution: string;
  expectedOutput: string;
  rubric: string[];
}

export type CodeLabDrill =
  | PredictOutputDrill
  | BugHuntDrill
  | FillOrderDrill
  | PaperPracticeDrill;

export interface QuizQuestion {
  id: string;
  moduleId: ModuleId;
  type: 'mcq' | 'output' | 'trap';
  difficulty: 'core' | 'exam' | 'tricky';
  prompt: string;
  code?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  isExamTrap?: boolean;
  isBoss?: boolean;
  combinedTopics?: string[];
  skillTag?: SkillTag;
}

export interface QuizAttempt {
  id: string;
  mode: 'quick' | 'midterm' | 'mistakes' | 'boss' | 'skill';
  date: number;
  score: number;
  total: number;
  durationSec: number;
  moduleBreakdown: Record<ModuleId, { correct: number; total: number }>;
  skillTag?: SkillTag;
}

export interface MistakeEntry {
  questionId: string;
  moduleId: ModuleId;
  wrongCount: number;
  consecutiveCorrect: number; // reaches 2 to graduate
  lastMissed: number;
}

export interface PaperGradeRecord {
  drillId: string;
  checkedIndices: number[];
  totalCriteria: number;
  notes: string;
  updatedAt: number;
  visionGrade?: PaperVisionGrade;
}

export interface CustomModule {
  module: ModuleInfo;
  lesson: Lesson;
  flashcards: Flashcard[];
  questions: QuizQuestion[];
  importedAt: number;
}

export interface StudyState {
  version: number;
  theme: ThemeMode;
  showKhmerHintsByDefault: boolean;
  soundEnabled: boolean;
  calmMotion?: boolean;
  pwaBannerDismissed: boolean;
  onboardingCompleted: boolean;
  isDemoMode: boolean;
  midtermDate: string; // YYYY-MM-DD (optional target goal date)
  streakDays: number;
  lastStudyDay: string | null; // YYYY-MM-DD
  studiedModules: ModuleId[];
  quickCheckCompleted: Record<string, boolean>;
  cardStates: Record<string, SM2CardState>;
  starredCards: string[];
  completedDrills: string[];
  completedPlaygroundIds: string[];
  paperGrades: Record<string, PaperGradeRecord>;
  quizHistory: QuizAttempt[];
  mistakeBank: Record<string, MistakeEntry>;
  skillStats: Partial<Record<SkillTag, { correct: number; total: number }>>;
  customModules: CustomModule[];
  totalReviews: number;
}

export interface PomodoroState {
  phase: 'focus' | 'break';
  secondsLeft: number;
  isRunning: boolean;
  completedSessions: number;
  justCompleted: boolean;
}

export type TutorLanguageMode = 'en-kh' | 'en' | 'kh';

export type ViewportPreviewMode = 'responsive' | 'iphone';

export interface TutorContext {
  source: 'general' | 'lesson' | 'flashcard' | 'lab' | 'quiz';
  moduleId?: ModuleId;
  title: string;
  prompt?: string;
  code?: string;
  expectedAnswer?: string;
  userWrongAnswer?: string;
  explanation?: string;
}

export interface TutorMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  isStreaming?: boolean;
  isError?: boolean;
}

export type PythonEngineStatus =
  | 'idle'
  | 'loading'
  | 'installing'
  | 'running'
  | 'ready'
  | 'error';

export interface PythonEngineState {
  status: PythonEngineStatus;
  message: string;
  installingPackages: string[];
  usingFallbackMainThread: boolean;
}

export interface DataFrameTableData {
  headers: string[];
  rows: string[][];
  shape?: [number, number];
  truncated?: boolean;
}

export interface RichOutputItem {
  kind: 'image-png' | 'table' | 'markdown' | 'text';
  data?: string; // base64 PNG or markdown/text content
  table?: DataFrameTableData;
  caption?: string;
}

export interface PythonVariableInfo {
  name: string;
  type: string;
  preview: string;
  shape?: string;
}

export interface PythonExecResult {
  stdout: string;
  stderr: string;
  result: string | null;
  error: string | null;
  errorLine?: number | null;
  richOutputs: RichOutputItem[];
  figures: string[]; // base64 PNG strings
  wasmNotice?: string | null;
  skippedBadge?: string | null;
  stopped?: boolean;
  inputPrompt?: string | null;
  durationMs: number;
}

export interface WorkspaceFileEntry {
  name: string;
  size: number;
  mimeType: string;
  updatedAt: number;
  isBundled?: boolean;
  isBinary?: boolean;
  textContent?: string;
  base64Content?: string;
}

export interface PythonScriptFile {
  id: string;
  name: string;
  code: string;
  updatedAt: number;
  templateId?: string;
  lastRunOutput?: PythonExecResult | null;
}

export interface NotebookCellOutputSaved {
  text: string;
  images: string[];
  tables: DataFrameTableData[];
  error?: string;
}

export interface NotebookCell {
  id: string;
  cellType: 'code' | 'markdown' | 'raw';
  source: string;
  executionCount: number | null;
  savedOutput?: NotebookCellOutputSaved;
  liveResult?: PythonExecResult | null;
  isRunning?: boolean;
}

export interface NotebookDocument {
  id: string;
  filename: string;
  title: string;
  description?: string;
  isPreloaded?: boolean;
  isHeavy?: boolean;
  updatedAt: number;
  cells: NotebookCell[];
}
