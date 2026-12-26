/**
 * Layanan CRUD Firestore LITERA QUEST yang disinkronkan secara ketat dengan firestore.rules.
 * Setiap query dibatasi dengan limit() dan filter peran agar memenuhi prinsip least-privilege.
 */
import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  DEFAULT_GAME_SETTINGS,
  INITIAL_COMPETENCIES,
  INITIAL_WORLDS,
} from '../data/worldCatalog';
import type {
  AiInteractionLog,
  AvatarTheme,
  Competency,
  GameSettings,
  GradeLevel,
  LoginBrandingConfig,
  MissionAttemptRecord,
  QuestItem,
  SchoolClass,
  SecurityLog,
  StoredWorldQuest,
  StudentProgress,
  UserProfile,
  UserRole,
  WorldConfig,
} from '../types/litera';
import { db } from './config';
import { handleFirestoreError, OperationType } from './errors';

function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Partial<T> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      (out as Record<string, unknown>)[k] = v;
    }
  }
  return out;
}

export async function ensureUserAndProgress(fbUser: User): Promise<{
  profile: UserProfile;
  progress: StudentProgress;
}> {
  const userRef = doc(db, 'users', fbUser.uid);
  const progressRef = doc(db, 'studentProgress', fbUser.uid);

  let profile: UserProfile | null = null;
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      profile = snap.data() as UserProfile;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${fbUser.uid}`);
  }

  if (
    profile &&
    fbUser.emailVerified &&
    fbUser.email === BOOTSTRAPPED_ADMIN_EMAIL &&
    (profile.role !== 'ADMIN' || !profile.active)
  ) {
    try {
      await updateDoc(userRef, {
        role: 'ADMIN',
        active: true,
        updatedAt: serverTimestamp(),
      });
      const upgraded = await getDoc(userRef);
      profile = upgraded.data() as UserProfile;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${fbUser.uid}`);
    }
  }

  if (!profile) {
    const isInitialAdmin =
      fbUser.emailVerified && fbUser.email === BOOTSTRAPPED_ADMIN_EMAIL;
    const role: UserRole = isInitialAdmin ? 'ADMIN' : 'SISWA';
    const rawDisplay = (fbUser.displayName || fbUser.email?.split('@')[0] || 'Penjelajah').trim();
    const displayName = rawDisplay.slice(0, 80) || 'Penjelajah';
    const email = (fbUser.email || '').trim().slice(0, 160);
    const photoURL = fbUser.photoURL ? fbUser.photoURL.slice(0, 500) : undefined;

    const payload = stripUndefined({
      uid: fbUser.uid,
      displayName,
      email,
      photoURL,
      role,
      active: true,
      gradeLevel: (isInitialAdmin ? '-' : 'VII') as GradeLevel,
      avatarTheme: 'cyan' as AvatarTheme,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      await setDoc(userRef, payload);
      const fresh = await getDoc(userRef);
      profile = fresh.data() as UserProfile;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${fbUser.uid}`);
    }
  }

  let progress: StudentProgress | null = null;
  try {
    const progSnap = await getDoc(progressRef);
    if (progSnap.exists()) {
      progress = progSnap.data() as StudentProgress;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `studentProgress/${fbUser.uid}`);
  }

  if (!progress) {
    const initialProgress = {
      uid: fbUser.uid,
      xp: 0,
      coins: 0,
      playerLevel: 1,
      title: 'New Explorer',
      questStreak: 0,
      crystalsFound: [] as string[],
      completedQuestIds: [] as string[],
      activeWorldId: 'world-1',
      competencyScores: {} as Record<string, number>,
      aiHintsUsed: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(progressRef, initialProgress);
      const freshProg = await getDoc(progressRef);
      progress = freshProg.data() as StudentProgress;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `studentProgress/${fbUser.uid}`);
    }
  }

  return { profile, progress };
}

export async function updateOwnProfile(
  uid: string,
  updates: {
    displayName?: string;
    schoolName?: string;
    gradeLevel?: GradeLevel;
    classId?: string;
    avatarTheme?: AvatarTheme;
  }
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  const clean = stripUndefined({
    displayName: updates.displayName !== undefined ? updates.displayName.trim().slice(0, 80) : undefined,
    schoolName: updates.schoolName !== undefined ? updates.schoolName.trim().slice(0, 120) : undefined,
    gradeLevel: updates.gradeLevel,
    classId: updates.classId !== undefined ? updates.classId.trim().slice(0, 128) : undefined,
    avatarTheme: updates.avatarTheme,
    updatedAt: serverTimestamp(),
  });
  try {
    await updateDoc(userRef, clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function updateActiveWorld(uid: string, worldId: string): Promise<void> {
  const ref = doc(db, 'studentProgress', uid);
  try {
    await updateDoc(ref, {
      activeWorldId: worldId.slice(0, 64),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `studentProgress/${uid}`);
  }
}

export async function incrementAiHintsUsed(uid: string, currentCount: number): Promise<void> {
  const ref = doc(db, 'studentProgress', uid);
  try {
    await updateDoc(ref, {
      aiHintsUsed: Math.max(0, Math.floor(currentCount)) + 1,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `studentProgress/${uid}`);
  }
}

export async function saveMissionCompletion(
  uid: string,
  payload: {
    xp: number;
    coins: number;
    playerLevel: number;
    title: string;
    questStreak: number;
    crystalsFound: string[];
    completedQuestIds: string[];
    competencyScores: Record<string, number>;
  }
): Promise<void> {
  const ref = doc(db, 'studentProgress', uid);
  try {
    await updateDoc(ref, {
      xp: payload.xp,
      coins: payload.coins,
      playerLevel: payload.playerLevel,
      title: payload.title.slice(0, 60),
      questStreak: payload.questStreak,
      crystalsFound: payload.crystalsFound.slice(0, 6),
      completedQuestIds: payload.completedQuestIds.slice(0, 200),
      competencyScores: payload.competencyScores,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `studentProgress/${uid}`);
  }
}

export async function fetchCatalog(role: UserRole): Promise<{
  worlds: WorldConfig[];
  genreWorldOverrides: Record<string, WorldConfig>;
  competencies: Competency[];
  gameSettings: GameSettings | null;
  seeded: boolean;
}> {
  let worlds: WorldConfig[] = [];
  const genreWorldOverrides: Record<string, WorldConfig> = {};
  let competencies: Competency[] = [];
  let gameSettings: GameSettings | null = null;

  try {
    const wQuery =
      role === 'ADMIN'
        ? query(collection(db, 'worlds'), limit(120))
        : query(collection(db, 'worlds'), where('status', 'in', ['active', 'locked']), limit(120));
    const wSnap = await getDocs(wQuery);
    const allWorlds = wSnap.docs.map((d) => d.data() as WorldConfig);
    worlds = allWorlds
      .filter((w) => /^world-[1-6]$/.test(w.id))
      .sort((a, b) => a.order - b.order);
    for (const w of allWorlds) {
      if (!/^world-[1-6]$/.test(w.id)) {
        genreWorldOverrides[w.id] = w;
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'worlds');
  }

  try {
    const cQuery =
      role === 'ADMIN' || role === 'GURU'
        ? query(collection(db, 'competencies'), limit(30))
        : query(collection(db, 'competencies'), where('worldOrder', '>=', 1), limit(30));
    const cSnap = await getDocs(cQuery);
    competencies = cSnap.docs
      .map((d) => d.data() as Competency)
      .sort((a, b) => a.worldOrder - b.worldOrder);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'competencies');
  }

  try {
    const sSnap = await getDoc(doc(db, 'gameSettings', 'global'));
    if (sSnap.exists()) {
      gameSettings = sSnap.data() as GameSettings;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'gameSettings/global');
  }

  return {
    worlds,
    genreWorldOverrides,
    competencies,
    gameSettings,
    seeded: worlds.length > 0 && competencies.length > 0,
  };
}

export async function fetchClasses(role: UserRole): Promise<SchoolClass[]> {
  try {
    const cQuery =
      role === 'ADMIN' || role === 'GURU'
        ? query(collection(db, 'classes'), limit(100))
        : query(collection(db, 'classes'), where('status', '==', 'active'), limit(100));
    const snap = await getDocs(cQuery);
    return snap.docs
      .map((d) => d.data() as SchoolClass)
      .sort((a, b) => a.name.localeCompare(b.name, 'id'));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'classes');
  }
}

export async function fetchPublishedQuests(role: UserRole): Promise<QuestItem[]> {
  try {
    const qQuery =
      role === 'ADMIN' || role === 'GURU'
        ? query(collection(db, 'quests'), limit(100))
        : query(collection(db, 'quests'), where('status', '==', 'published'), limit(100));
    const snap = await getDocs(qQuery);
    return snap.docs.map((d) => d.data() as QuestItem);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'quests');
  }
}

export async function fetchAllUsers(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(150)));
    return snap.docs
      .map((d) => d.data() as UserProfile)
      .sort((a, b) => a.displayName.localeCompare(b.displayName, 'id'));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function fetchStudentsForTeacher(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'users'), where('role', '==', 'SISWA'), limit(100))
    );
    return snap.docs
      .map((d) => d.data() as UserProfile)
      .sort((a, b) => a.displayName.localeCompare(b.displayName, 'id'));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function fetchAllStudentProgress(): Promise<StudentProgress[]> {
  try {
    const snap = await getDocs(query(collection(db, 'studentProgress'), limit(150)));
    return snap.docs.map((d) => d.data() as StudentProgress);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'studentProgress');
  }
}

export async function fetchAiInteractions(role: UserRole, uid: string): Promise<AiInteractionLog[]> {
  try {
    const aQuery =
      role === 'ADMIN' || role === 'GURU'
        ? query(collection(db, 'aiInteractions'), limit(60))
        : query(collection(db, 'aiInteractions'), where('uid', '==', uid), limit(30));
    const snap = await getDocs(aQuery);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AiInteractionLog, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'aiInteractions');
  }
}

export async function logAiInteraction(entry: Omit<AiInteractionLog, 'id' | 'createdAt'>): Promise<void> {
  try {
    await addDoc(collection(db, 'aiInteractions'), {
      uid: entry.uid,
      questId: entry.questId.slice(0, 128),
      hintLevel: Math.min(4, Math.max(1, Math.round(entry.hintLevel))),
      question: entry.question.slice(0, 500),
      response: entry.response.slice(0, 1000),
      provider: entry.provider.slice(0, 40),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'aiInteractions');
  }
}

export async function logSecurityEvent(
  actorUid: string,
  action: string,
  severity: 'info' | 'warning' | 'critical',
  details: string
): Promise<void> {
  try {
    await addDoc(collection(db, 'securityLogs'), {
      actorUid,
      action: action.slice(0, 100),
      severity,
      details: details.slice(0, 400),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'securityLogs');
  }
}

export async function fetchSecurityLogs(): Promise<SecurityLog[]> {
  try {
    const snap = await getDocs(query(collection(db, 'securityLogs'), limit(60)));
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SecurityLog, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'securityLogs');
  }
}

export async function saveMissionAttempt(
  entry: Omit<MissionAttemptRecord, 'id' | 'createdAt'>
): Promise<void> {
  try {
    await addDoc(collection(db, 'missionAttempts'), {
      uid: entry.uid,
      questId: entry.questId.slice(0, 128),
      questTitle: entry.questTitle.trim().slice(0, 140) || 'Misi Literasi',
      worldId: entry.worldId.slice(0, 64),
      competencyId: entry.competencyId.slice(0, 64),
      masteryScore: Math.min(100, Math.max(0, Math.round(entry.masteryScore))),
      totalSteps: Math.min(6, Math.max(1, Math.round(entry.totalSteps))),
      firstTryCorrectCount: Math.min(6, Math.max(0, Math.round(entry.firstTryCorrectCount))),
      multiTryCount: Math.min(6, Math.max(0, Math.round(entry.multiTryCount))),
      totalAttempts: Math.min(200, Math.max(1, Math.round(entry.totalAttempts))),
      wrongAttempts: Math.min(200, Math.max(0, Math.round(entry.wrongAttempts))),
      tabWarnings: Math.min(100, Math.max(0, Math.round(entry.tabWarnings))),
      lockedByAntiCheat: Boolean(entry.lockedByAntiCheat),
      stepDetails: entry.stepDetails.slice(0, 6).map((s) => ({
        stageNumber: Math.min(6, Math.max(1, Math.round(s.stageNumber))),
        title: String(s.title || '').slice(0, 80),
        questionType: String(s.questionType || 'multiple_choice').slice(0, 40),
        attempts: Math.min(50, Math.max(1, Math.round(s.attempts))),
        score: Math.min(100, Math.max(0, Math.round(s.score))),
      })),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'missionAttempts');
  }
}

export async function fetchMissionAttempts(
  role: UserRole,
  uid: string
): Promise<MissionAttemptRecord[]> {
  try {
    const q =
      role === 'ADMIN' || role === 'GURU'
        ? query(collection(db, 'missionAttempts'), limit(300))
        : query(collection(db, 'missionAttempts'), where('uid', '==', uid), limit(100));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<MissionAttemptRecord, 'id'>),
    }));
    // Urutkan terbaru di atas secara aman di client (tanpa perlu composite index)
    return items.sort((a, b) => {
      const ta =
        a.createdAt && typeof (a.createdAt as { toMillis?: () => number }).toMillis === 'function'
          ? (a.createdAt as { toMillis: () => number }).toMillis()
          : 0;
      const tb =
        b.createdAt && typeof (b.createdAt as { toMillis?: () => number }).toMillis === 'function'
          ? (b.createdAt as { toMillis: () => number }).toMillis()
          : 0;
      return tb - ta;
    });
  } catch (err) {
    console.warn('Gagal memuat missionAttempts:', err instanceof Error ? err.message : err);
    return [];
  }
}

export async function seedInitialCatalog(adminUid: string): Promise<void> {
  const batch = writeBatch(db);

  for (const world of INITIAL_WORLDS) {
    const ref = doc(db, 'worlds', world.id);
    batch.set(ref, {
      ...world,
      updatedAt: serverTimestamp(),
    });
  }

  for (const comp of INITIAL_COMPETENCIES) {
    const ref = doc(db, 'competencies', comp.id);
    batch.set(ref, {
      ...comp,
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'gameSettings', 'global'), {
    ...DEFAULT_GAME_SETTINGS,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'quests', 'quest-w1-m1'), {
    id: 'quest-w1-m1',
    worldId: 'world-1',
    title: 'Misteri Prasasti Hutan',
    mechanic: 'Hidden Evidence',
    difficulty: 'dasar',
    targetGrade: 'SEMUA',
    xpReward: 150,
    coinReward: 60,
    status: 'published',
    createdBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const logRef = doc(collection(db, 'securityLogs'));
  batch.set(logRef, {
    actorUid: adminUid,
    action: 'SEED_INITIAL_CATALOG',
    severity: 'info',
    details: 'Admin menginisialisasi 6 dunia utama, 6 kompetensi literasi, dan pengaturan global.',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'worlds/competencies/gameSettings');
  }
}

export async function updateUserRoleAndStatus(
  targetUid: string,
  role: UserRole,
  active: boolean,
  actorUid: string
): Promise<void> {
  const ref = doc(db, 'users', targetUid);
  try {
    await updateDoc(ref, {
      role,
      active,
      updatedAt: serverTimestamp(),
    });
    await logSecurityEvent(
      actorUid,
      'USER_ROLE_STATUS_UPDATED',
      'warning',
      `Peran akun ${targetUid} diperbarui menjadi ${role} (aktif: ${active ? 'ya' : 'tidak'}).`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${targetUid}`);
  }
}

export async function suspendOwnAccountForViolation(
  uid: string,
  violations: number,
  reason: string
): Promise<void> {
  const ref = doc(db, 'users', uid);
  try {
    await updateDoc(ref, {
      active: false,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Gagal menonaktifkan akun otomatis:', err instanceof Error ? err.message : err);
  }
  try {
    await logSecurityEvent(
      uid,
      'ACCOUNT_DEACTIVATED_ANTI_CHEAT',
      'critical',
      `Akun otomatis dinonaktifkan karena mencapai ${violations}× pelanggaran mode fokus. (${reason})`
    );
  } catch {
    // Non-blocking audit log
  }
}

export async function saveSchoolClass(
  classData: {
    id: string;
    name: string;
    gradeLevel: 'VII' | 'VIII' | 'IX';
    teacherName?: string;
    teacherUid?: string;
    status: 'active' | 'archived';
  },
  isNew: boolean
): Promise<void> {
  const ref = doc(db, 'classes', classData.id);
  const payload = stripUndefined({
    id: classData.id,
    name: classData.name.trim().slice(0, 60),
    gradeLevel: classData.gradeLevel,
    teacherName: classData.teacherName?.trim().slice(0, 80) || undefined,
    teacherUid: classData.teacherUid?.trim().slice(0, 128) || undefined,
    status: classData.status,
    ...(isNew ? { createdAt: serverTimestamp() } : {}),
    updatedAt: serverTimestamp(),
  });

  try {
    if (isNew) {
      await setDoc(ref, payload);
    } else {
      await updateDoc(ref, payload);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `classes/${classData.id}`);
  }
}

export async function deleteSchoolClass(classId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'classes', classId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `classes/${classId}`);
  }
}

export async function updateWorldConfig(world: WorldConfig): Promise<void> {
  const ref = doc(db, 'worlds', world.id);
  const payload = stripUndefined({
    id: world.id,
    order: Math.min(6, Math.max(1, Math.round(world.order))),
    nameEn: world.nameEn.trim().slice(0, 80),
    nameId: world.nameId.trim().slice(0, 80),
    crystalName: world.crystalName.trim().slice(0, 80),
    theme: world.theme.trim().slice(0, 400),
    introStory: world.introStory.trim().slice(0, 1200),
    unlockedByDefault: world.unlockedByDefault,
    prerequisiteWorldId: world.prerequisiteWorldId ? world.prerequisiteWorldId.slice(0, 64) : '',
    literacyLevel: world.literacyLevel ? world.literacyLevel.trim().slice(0, 80) : undefined,
    imageUrl: (() => {
      const trimmed = world.imageUrl ? world.imageUrl.trim() : '';
      if (!trimmed) return undefined;
      if (trimmed.length > 250_000) {
        throw new Error('Ukuran gambar dunia terlalu besar. Unggah ulang dengan ukuran lebih kecil.');
      }
      if (!/^(?:\/|https:\/\/|data:image\/(?:jpeg|png|webp);base64,)/.test(trimmed)) {
        throw new Error('Format URL gambar tidak valid. Gunakan unggahan foto, HTTPS, atau preset.');
      }
      return trimmed;
    })(),
    status: world.status,
    updatedAt: serverTimestamp(),
  });

  try {
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `worlds/${world.id}`);
  }
}

export async function fetchAllWorldQuests(role: UserRole): Promise<Record<string, StoredWorldQuest>> {
  try {
    const q =
      role === 'ADMIN'
        ? query(collection(db, 'worldQuests'), limit(120))
        : query(collection(db, 'worldQuests'), where('xpReward', '>=', 0), limit(120));
    const snap = await getDocs(q);
    const map: Record<string, StoredWorldQuest> = {};
    for (const d of snap.docs) {
      const data = d.data() as StoredWorldQuest;
      map[data.worldId || d.id] = data;
    }
    return map;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'worldQuests');
  }
}

export async function saveWorldQuest(
  quest: Omit<StoredWorldQuest, 'updatedAt'>,
  actorUid: string
): Promise<void> {
  const ref = doc(db, 'worldQuests', quest.worldId);
  try {
    await setDoc(ref, {
      worldId: quest.worldId.slice(0, 64),
      id: quest.id.slice(0, 64),
      title: quest.title.trim().slice(0, 120),
      subtitle: quest.subtitle.trim().slice(0, 160),
      crystalName: quest.crystalName.trim().slice(0, 80),
      mechanic: quest.mechanic.trim().slice(0, 100),
      competencyId: quest.competencyId.slice(0, 64),
      xpReward: Math.min(500, Math.max(0, Math.round(quest.xpReward))),
      coinReward: Math.min(500, Math.max(0, Math.round(quest.coinReward))),
      openingNarration: quest.openingNarration.trim().slice(0, 1000),
      closingNarration: quest.closingNarration.trim().slice(0, 1000),
      documents: quest.documents.slice(0, 4),
      steps: quest.steps.slice(0, 6),
      generatedBy: quest.generatedBy.slice(0, 40),
      updatedAt: serverTimestamp(),
    });
    await logSecurityEvent(
      actorUid,
      'WORLD_QUEST_SAVED',
      'info',
      `Tantangan AI untuk ${quest.worldId} (${quest.title}) disimpan ke Firestore.`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `worldQuests/${quest.worldId}`);
  }
}

export async function updateCompetencyConfig(comp: Competency): Promise<void> {
  const ref = doc(db, 'competencies', comp.id);
  try {
    await setDoc(ref, {
      id: comp.id,
      name: comp.name.trim().slice(0, 80),
      description: comp.description.trim().slice(0, 300),
      masteryThreshold: Math.min(100, Math.max(40, Math.round(comp.masteryThreshold))),
      worldOrder: Math.min(6, Math.max(1, Math.round(comp.worldOrder))),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `competencies/${comp.id}`);
  }
}

export async function saveGlobalGameSettings(
  settings: Omit<GameSettings, 'updatedAt'>,
  actorUid: string
): Promise<void> {
  const ref = doc(db, 'gameSettings', 'global');
  const activeType =
    settings.activeTextTypeId && /^[a-z0-9-]{1,64}$/.test(settings.activeTextTypeId)
      ? settings.activeTextTypeId
      : undefined;
  try {
    await setDoc(
      ref,
      stripUndefined({
        leaderboardEnabled: Boolean(settings.leaderboardEnabled),
        xpMultiplier: Math.min(5, Math.max(0.5, Number(settings.xpMultiplier) || 1)),
        maxHintsPerQuest: Math.min(20, Math.max(1, Math.round(settings.maxHintsPerQuest))),
        defaultHintLevel: Math.min(4, Math.max(1, Math.round(settings.defaultHintLevel))),
        antiCheatEnabled: Boolean(settings.antiCheatEnabled),
        maxTabWarnings: Math.min(20, Math.max(1, Math.round(settings.maxTabWarnings))),
        autoLockOnViolation: Boolean(settings.autoLockOnViolation),
        requireTeacherUnlock: Boolean(settings.requireTeacherUnlock),
        sessionMode: settings.sessionMode,
        activeTextTypeId: activeType,
        updatedAt: serverTimestamp(),
      })
    );
    await logSecurityEvent(
      actorUid,
      'SETTINGS_UPDATED',
      'info',
      `Pengaturan game/anti-cheating/Lyra diperbarui (mode: ${settings.sessionMode}, multiplier: ${settings.xpMultiplier}x, jenis teks: ${activeType || 'classic'}).`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'gameSettings/global');
  }
}

export async function saveActiveTextTypeForStudents(
  activeTextTypeId: string,
  currentSettings: GameSettings | null,
  actorUid: string
): Promise<void> {
  const safeId = /^[a-z0-9-]{1,64}$/.test(activeTextTypeId) ? activeTextTypeId : 'classic';
  const base: Omit<GameSettings, 'updatedAt'> = currentSettings
    ? {
        leaderboardEnabled: currentSettings.leaderboardEnabled,
        xpMultiplier: currentSettings.xpMultiplier,
        maxHintsPerQuest: currentSettings.maxHintsPerQuest,
        defaultHintLevel: currentSettings.defaultHintLevel,
        antiCheatEnabled: currentSettings.antiCheatEnabled,
        maxTabWarnings: currentSettings.maxTabWarnings,
        autoLockOnViolation: currentSettings.autoLockOnViolation,
        requireTeacherUnlock: currentSettings.requireTeacherUnlock,
        sessionMode: currentSettings.sessionMode,
        activeTextTypeId: safeId,
      }
    : {
        leaderboardEnabled: true,
        xpMultiplier: 1,
        maxHintsPerQuest: 3,
        defaultHintLevel: 1,
        antiCheatEnabled: true,
        maxTabWarnings: 3,
        autoLockOnViolation: false,
        requireTeacherUnlock: false,
        sessionMode: 'latihan',
        activeTextTypeId: safeId,
      };
  await saveGlobalGameSettings(base, actorUid);
}

function normalizeBrandingUrl(raw: string, fieldLabel: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length > 250_000) {
    throw new Error(`Ukuran ${fieldLabel} terlalu besar. Unggah ulang dengan ukuran lebih kecil.`);
  }
  if (!/^(?:\/|https:\/\/|data:image\/(?:jpeg|png|webp);base64,)/.test(trimmed)) {
    throw new Error(`Format URL ${fieldLabel} tidak valid. Gunakan unggahan foto, HTTPS, atau preset.`);
  }
  return trimmed;
}

export async function fetchLoginBranding(): Promise<LoginBrandingConfig | null> {
  try {
    const snap = await getDoc(doc(db, 'publicConfig', 'login'));
    if (!snap.exists()) return null;
    return snap.data() as LoginBrandingConfig;
  } catch (err) {
    console.warn('Gagal membaca publicConfig/login:', err instanceof Error ? err.message : err);
    return null;
  }
}

export async function saveLoginBranding(
  config: Omit<LoginBrandingConfig, 'updatedAt'>,
  actorUid: string
): Promise<void> {
  const brandName = config.brandName.trim().slice(0, 60);
  if (!brandName) {
    throw new Error('Nama aplikasi wajib diisi.');
  }

  const payload = {
    brandName,
    brandSubtitle: config.brandSubtitle.trim().slice(0, 100),
    logoUrl: normalizeBrandingUrl(config.logoUrl, 'logo'),
    backgroundUrl: normalizeBrandingUrl(config.backgroundUrl, 'foto latar'),
    eyebrow: config.eyebrow.trim().slice(0, 80),
    heroTitleLine1: config.heroTitleLine1.trim().slice(0, 80),
    heroTitleLine2: config.heroTitleLine2.trim().slice(0, 80),
    heroTitleHighlight: config.heroTitleHighlight.trim().slice(0, 80),
    heroSubtitle: config.heroSubtitle.trim().slice(0, 400),
    helperNote: config.helperNote.trim().slice(0, 400),
    developerName: config.developerName.trim().slice(0, 80),
    developerRole: config.developerRole.trim().slice(0, 100),
    developerBio: config.developerBio.trim().slice(0, 400),
    developerPhotoUrl: normalizeBrandingUrl(config.developerPhotoUrl, 'foto pengembang'),
    developerContact: config.developerContact.trim().slice(0, 120),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'publicConfig', 'login'), payload);
    await logSecurityEvent(
      actorUid,
      'LOGIN_BRANDING_UPDATED',
      'info',
      `Admin memperbarui tampilan Halaman Login & logo global (${brandName}).`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'publicConfig/login');
  }
}

