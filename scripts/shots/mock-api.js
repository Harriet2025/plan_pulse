// A stand-in for src/api used only to take the screenshots on the home page (npm run shots). It answers every call
// with the sample data in ./sample.js, in memory, so the real screens can be shown without anyone's account.
// Never part of the app's build.
import { sample } from './sample.js';

const db = sample();
const wait = (v) => new Promise((r) => setTimeout(() => r(structuredClone(v)), 30));
const ok = () => wait({});

export class PagesNotReady extends Error { constructor() { super('Notes are not switched on yet.'); this.notReady = true; } }
export const REACTIONS = ['👍', '❤️', '🎉', '😂', '🙏', '🔥'];
export const chatMediaUrl = (m) => m.url;

export const getCurrentUser = () => wait(db.user);
export const snapshot = () => wait({ user: db.user, goals: db.goals, dayPlans: db.dayPlans, categories: db.categories, journal: db.journal, reviews: db.reviews });
export const updateProfile = () => wait(db.user);
export const avatarUrl = async (u) => db.avatars[u?.id] ?? null;
export const getPartners = () => wait(db.partners);
export const getTogether = (id) => wait(db.together[id] ?? { goals: [], challenge: null, history: [], wins: 0, win_streak: 0 });
export const getPartnerView = () => wait(db.partnerView);
export const getMessages = () => wait({ messages: db.messages, chat_streak: db.partners.partners[0]?.chat_streak ?? null });
export const getChatWallpaper = () => wait({ wallpaper: null, set_by: null });
export const getGoalPage = (id) => wait(db.pages[id] ?? { blocks: [], updated_at: null });
export const getNotifyConfig = () => wait({ push: false, email: true });

export async function setTaskDone(goalId, taskId, done) {
  const g = db.goals.find((x) => x.id === goalId);
  const t = g?.sub_plans.find((x) => x.id === taskId);
  if (t) t.done = done;
  return wait({ goal_id: goalId, goal_status: g?.status, streak: null, progress: 0 });
}
export async function markDayPlan(id, date, state) {
  const p = db.dayPlans.find((x) => x.id === id);
  if (p) { if (state) p.marks[date] = state; else delete p.marks[date]; }
  return wait({ streak: null });
}

// Everything else changes nothing
const noop = () => ok();
export const signup = noop, login = noop, googleSignIn = noop, logout = noop, requestPasswordReset = noop, resetPassword = noop;
export const uploadAvatar = noop, deleteAvatar = noop, createGoal = noop, setGoalStatus = noop, reschedule = noop, addTask = noop;
export const createDayPlan = noop, updateDayPlan = noop, deleteDayPlan = noop, planWeek = noop, updateGoal = noop;
export const setTaskEstimate = noop, renameTask = noop, createCategory = noop, updateCategory = noop, deleteCategory = noop;
export const saveJournal = noop, deleteJournal = noop, deleteGoal = noop, deleteTask = noop, shareGoal = noop;
export const setChatWallpaper = noop, setPartnerPrefs = noop, uploadWallpaper = noop, removeWallpaperPhoto = noop;
export const wallpaperUrl = async () => null, partnerAction = () => wait(db.partners), saveGoalPage = noop;
export const getTeamGoalPage = noop, saveTeamPage = noop, addTeamComment = noop, deleteTeamComment = noop, reactToComment = noop;
export const liveTeamGoal = () => () => {};
export const saveTeamGoal = noop, markTeamPlan = noop, setTeamGoal = noop, setChallenge = noop, clearChallenge = noop, challengeCheckin = noop;
export const sendMessage = noop, sendMedia = noop, subscribePush = noop, unsubscribePush = noop, testPush = noop, sendDigestPreview = noop;
export const awardBadge = () => wait(null);
