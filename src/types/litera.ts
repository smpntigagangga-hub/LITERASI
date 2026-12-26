/**
 * Tipe data utama LITERA QUEST — The Lost World of Knowledge (Phase 1 Foundation).
 */

export type UserRole = 'ADMIN' | 'GURU' | 'SISWA';
export type GradeLevel = 'VII' | 'VIII' | 'IX' | '-';
export type AvatarTheme = 'cyan' | 'violet' | 'gold' | 'emerald';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  role: UserRole;
  active: boolean;
  schoolName?: string;
  gradeLevel?: GradeLevel;
  classId?: string;
  avatarTheme?: AvatarTheme;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudentProgress {
  uid: string;
  xp: number;
  coins: number;
  playerLevel: number;
  title: string;
  questStreak: number;
  crystalsFound: string[];
  completedQuestIds: string[];
  activeWorldId: string;
  competencyScores: Record<string, number>;
  aiHintsUsed: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SchoolClass {
  id: string;
  name: string;
  gradeLevel: 'VII' | 'VIII' | 'IX';
  teacherUid?: string;
  teacherName?: string;
  status: 'active' | 'archived';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorldConfig {
  id: string;
  order: number;
  nameEn: string;
  nameId: string;
  crystalName: string;
  theme: string;
  introStory: string;
  unlockedByDefault: boolean;
  prerequisiteWorldId?: string;
  status: 'active' | 'draft' | 'locked';
  literacyLevel?: string;
  imageUrl?: string;
  updatedAt?: unknown;
}

export type QuestionType =
  | 'multiple_choice'
  | 'matching'
  | 'complex_mc'
  | 'true_false'
  | 'short_answer'
  | 'long_answer';

export interface MatchingPair {
  id: string;
  left: string;
  right: string;
}

export interface TrueFalseStatement {
  id: string;
  statement: string;
  isTrue: boolean;
  explanation?: string;
}

export interface QuestChoiceItem {
  id: string;
  label: string;
  text: string;
  isCorrect: boolean;
  feedback: string;
}

export interface StoredWorldQuestStep {
  id: string;
  stageNumber: number;
  title: string;
  focusCompetency: string;
  prompt: string;
  relatedDocId: string;
  lyraFallbackHint: string;
  type?: QuestionType;
  choices?: QuestChoiceItem[];
  matchingPairs?: MatchingPair[];
  matchingOptions?: string[];
  trueFalseStatements?: TrueFalseStatement[];
  acceptedAnswers?: string[];
  matchMode?: 'exact' | 'contains_all' | 'contains_any';
  shortAnswerPlaceholder?: string;
  minWords?: number;
  requiredKeywords?: string[];
  longAnswerPlaceholder?: string;
  sampleAnswer?: string;
  successFeedback?: string;
  retryFeedback?: string;
}

export interface StoredWorldQuest {
  worldId: string;
  id: string;
  title: string;
  subtitle: string;
  crystalName: string;
  mechanic: string;
  competencyId: string;
  xpReward: number;
  coinReward: number;
  openingNarration: string;
  closingNarration: string;
  documents: {
    id: string;
    label: string;
    title: string;
    subtitle: string;
    paragraphs: { id: string; heading: string; text: string }[];
  }[];
  steps: StoredWorldQuestStep[];
  generatedBy: string;
  updatedAt?: unknown;
}

export interface Competency {
  id: string;
  name: string;
  description: string;
  masteryThreshold: number;
  worldOrder: number;
  updatedAt?: unknown;
}

export interface QuestItem {
  id: string;
  worldId: string;
  title: string;
  mechanic: string;
  difficulty: 'dasar' | 'menengah' | 'tantangan';
  targetGrade: 'VII' | 'VIII' | 'IX' | 'SEMUA';
  xpReward: number;
  coinReward: number;
  status: 'draft' | 'published' | 'archived';
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GameSettings {
  leaderboardEnabled: boolean;
  xpMultiplier: number;
  maxHintsPerQuest: number;
  defaultHintLevel: number;
  antiCheatEnabled: boolean;
  maxTabWarnings: number;
  autoLockOnViolation: boolean;
  requireTeacherUnlock: boolean;
  sessionMode: 'latihan' | 'ujian';
  activeTextTypeId?: string;
  updatedAt?: unknown;
}

export interface AiInteractionLog {
  id?: string;
  uid: string;
  questId: string;
  hintLevel: number;
  question: string;
  response: string;
  provider: string;
  createdAt?: unknown;
}

export interface SecurityLog {
  id?: string;
  actorUid: string;
  action: string;
  severity: 'info' | 'warning' | 'critical';
  details: string;
  createdAt?: unknown;
}

export interface MissionStepAttemptDetail {
  stageNumber: number;
  title: string;
  questionType: string;
  attempts: number;
  score: number;
}

export interface MissionAttemptRecord {
  id?: string;
  uid: string;
  questId: string;
  questTitle: string;
  worldId: string;
  competencyId: string;
  masteryScore: number;
  totalSteps: number;
  firstTryCorrectCount: number;
  multiTryCount: number;
  totalAttempts: number;
  wrongAttempts: number;
  tabWarnings: number;
  lockedByAntiCheat: boolean;
  stepDetails: MissionStepAttemptDetail[];
  createdAt?: unknown;
}

export interface LyraStatus {
  provider: string;
  model: string;
  configured: boolean;
  message: string;
}

export type StudentNavTab =
  | 'dashboard'
  | 'worlds'
  | 'text-types'
  | 'mission'
  | 'report'
  | 'lyra'
  | 'inventory'
  | 'profile';

export interface LoginBrandingConfig {
  brandName: string;
  brandSubtitle: string;
  logoUrl: string;
  backgroundUrl: string;
  eyebrow: string;
  heroTitleLine1: string;
  heroTitleLine2: string;
  heroTitleHighlight: string;
  heroSubtitle: string;
  helperNote: string;
  developerName: string;
  developerRole: string;
  developerBio: string;
  developerPhotoUrl: string;
  developerContact: string;
  updatedAt?: unknown;
}

export type AdminMenuSection =
  | 'overview'
  | 'users'
  | 'classes'
  | 'reports'
  | 'worlds'
  | 'competencies'
  | 'lyra-settings'
  | 'game-settings'
  | 'login-settings'
  | 'anti-cheat'
  | 'logs'
  | 'roadmap';
