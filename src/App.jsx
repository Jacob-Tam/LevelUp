import { useState, useEffect, useRef, useCallback } from "react";
import {
  Trophy, Zap, ArrowRight, Shuffle, Check, Camera, X, Star, Flame,
  Target, ChevronRight, Sparkles, BookOpen, Dumbbell, Brain, Palette,
  Code, Music, Leaf, Sun, LogOut, Plus, Trash2, User, Mail, Lock,
  Eye, EyeOff, AlertCircle, CalendarDays, TrendingUp, Award, Loader,
} from "lucide-react";

/*
 * ═══════════════════════════════════════════════════════════════════════
 *  LEVELUP — Gamified Habit Tracker v2.2
 *  Fully Responsive · Supabase Auth · Auto-login · Google OAuth
 * ═══════════════════════════════════════════════════════════════════════
 */
// ─── ⚙️  ENVIRONMENT VARIABLES ──────────────────────────────────────────────
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "";
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";
// ─────────────────────────────────────────────────────────────────────────────

const SUPABASE_READY = !SUPABASE_URL.includes("YOUR_PROJECT_ID");

// ─── Lightweight Supabase client ─────────────────────────────────────────────

function createSupabaseClient(url, key) {
  const baseHeaders = {
    apikey: key,
    "Content-Type": "application/json",
  };

  async function fetchApi(endpoint, options = {}) {
    const res = await fetch(`${url}${endpoint}`, {
      ...options,
      headers: {
        ...baseHeaders,
        Authorization: `Bearer ${key}`,
        ...options.headers,
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(
        data.error_description || data.msg || data.message || JSON.stringify(data)
      );
    }
    return data;
  }

  const auth = {
    signUp: async (email, password, displayName) => {
      return await fetchApi("/auth/v1/signup", {
        method: "POST",
        body: JSON.stringify({
          email,
          password,
          data: { display_name: displayName },
        }),
      });
    },

    signIn: async (email, password) => {
      return await fetchApi("/auth/v1/token?grant_type=password", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
    },

    getUser: async (accessToken) => {
      return await fetchApi("/auth/v1/user", {
        headers: {
          ...baseHeaders,
          Authorization: `Bearer ${accessToken}`,
        },
      });
    },

    refreshSession: async (refreshToken) => {
      return await fetchApi("/auth/v1/token?grant_type=refresh_token", {
        method: "POST",
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
    },

    signInWithGoogle: () => {
      const redirectTo =
        window.location.origin + window.location.pathname;
      window.location.href = `${url}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(redirectTo)}`;
    },
  };

  const db = {
    get: async (userId, accessToken) => {
      try {
        const data = await fetchApi(
          `/rest/v1/profiles?user_id=eq.${userId}&select=*`,
          {
            headers: {
              ...baseHeaders,
              Authorization: `Bearer ${accessToken}`,
              Prefer: "return=representation",
            },
          }
        );
        return data?.[0] || null;
      } catch {
        return null;
      }
    },

    upsert: async (profile, accessToken) => {
      try {
        await fetchApi("/rest/v1/profiles", {
          method: "POST",
          headers: {
            ...baseHeaders,
            Authorization: `Bearer ${accessToken}`,
            Prefer: "resolution=merge-duplicates,return=representation",
          },
          body: JSON.stringify(profile),
        });
      } catch (e) {
        console.error("DB upsert failed:", e);
      }
    },
  };

  return { auth, db };
}

const supabase = SUPABASE_READY
  ? createSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

// ─── Session persistence helpers ─────────────────────────────────────────────

const SESSION_KEY = "levelup-session";

async function storeSession(session) {
  try {
    await window.storage.set(SESSION_KEY, JSON.stringify(session));
  } catch {}
}

async function loadSession() {
  try {
    const r = await window.storage.get(SESSION_KEY);
    return r ? JSON.parse(r.value) : null;
  } catch {
    return null;
  }
}

async function clearSession() {
  try {
    await window.storage.delete(SESSION_KEY);
  } catch {}
}

// ─── Fallback persistence (no Supabase) ──────────────────────────────────────

async function fallbackLoad(userId) {
  try {
    const r = await window.storage.get(`levelup-profile:${userId}`);
    return r ? JSON.parse(r.value) : null;
  } catch {
    return null;
  }
}

async function fallbackSave(userId, data) {
  try {
    await window.storage.set(
      `levelup-profile:${userId}`,
      JSON.stringify(data)
    );
  } catch (e) {
    console.error("Fallback save failed", e);
  }
}

async function fallbackLoadAccounts() {
  try {
    const r = await window.storage.get("levelup-accounts");
    return r ? JSON.parse(r.value) : {};
  } catch {
    return {};
  }
}

async function fallbackSaveAccounts(accounts) {
  try {
    await window.storage.set("levelup-accounts", JSON.stringify(accounts));
  } catch (e) {
    console.error("Fallback save accounts failed", e);
  }
}

// ─── Parse OAuth hash fragment ───────────────────────────────────────────────

function parseHashParams() {
  const hash = window.location.hash.substring(1);
  if (!hash) return null;
  const params = {};
  hash.split("&").forEach((pair) => {
    const [k, v] = pair.split("=");
    if (k && v) params[decodeURIComponent(k)] = decodeURIComponent(v);
  });
  if (params.access_token) return params;
  return null;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const C = {
  green: "#58CC02",
  greenDark: "#46a302",
  greenLight: "#d7ffb8",
  blue: "#1CB0F6",
  blueDark: "#1899d6",
  orange: "#FF9600",
  red: "#FF4B4B",
  purple: "#CE82FF",
  gold: "#FFC800",
  gray: "#E5E5E5",
  grayDark: "#AFAFAF",
  grayText: "#777",
  white: "#FFF",
  bg: "#F7F7F7",
  dark: "#3C3C3C",
  cardShadow: "0 4px 0 0 #E0E0E0",
};

const CATEGORIES = [
  { id: "fitness", label: "Fitness", icon: "dumbbell", color: "#FF4B4B" },
  { id: "learning", label: "Learning", icon: "book", color: "#1CB0F6" },
  { id: "mindfulness", label: "Mindfulness", icon: "leaf", color: "#58CC02" },
  { id: "creative", label: "Creative", icon: "palette", color: "#CE82FF" },
  { id: "technical", label: "Technical", icon: "code", color: "#FF9600" },
  { id: "music", label: "Music", icon: "music", color: "#FFC800" },
];

const TASK_POOL = {
  fitness: [
    "30 min walk or jog",
    "20 push-ups",
    "10 min stretching",
    "Plank for 60 s",
    "Jump rope 5 min",
    "Yoga session",
    "Bodyweight squats ×20",
    "Stair climbs ×10",
  ],
  learning: [
    "Read for 30 min",
    "Watch a lecture",
    "Write study notes",
    "Flashcard review",
    "Read an article",
    "Take an online quiz",
    "Summarize a chapter",
    "Learn 10 new words",
  ],
  mindfulness: [
    "10 min meditation",
    "Gratitude journal",
    "Deep breathing 5 min",
    "Digital detox 1 hr",
    "Nature walk 15 min",
    "Body scan exercise",
    "Mindful eating",
    "Evening reflection",
  ],
  creative: [
    "Sketch for 20 min",
    "Write 500 words",
    "Photography walk",
    "Color / paint something",
    "Design challenge",
    "Creative writing prompt",
    "Doodle a scene",
    "Craft / DIY project",
  ],
  technical: [
    "Code for 30 min",
    "Solve a LeetCode",
    "Build a small feature",
    "Read documentation",
    "Debug a project",
    "Learn a new API",
    "Write unit tests",
    "Refactor old code",
  ],
  music: [
    "Practice scales 15 min",
    "Learn a new chord",
    "Play along to a song",
    "Ear training 10 min",
    "Practice rhythm drills",
    "Record yourself playing",
    "Study music theory",
    "Transcribe a melody",
  ],
};

const XP_PER_TASK = 25;
const DAILY_LIMIT = 4;

function xpForLevel(lvl) {
  return Math.floor(100 * Math.pow(lvl, 1.5));
}

function pickTasks(goals, customTasks, count = 4, exclude = []) {
  const pool = [
    ...goals.flatMap((g) => TASK_POOL[g] || []),
    ...customTasks,
  ];
  return [...pool]
    .filter((t) => !exclude.includes(t))
    .sort(() => Math.random() - 0.5)
    .slice(0, count);
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

// ─── Responsive CSS + Animations ─────────────────────────────────────────────

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Nunito:wght@600;700;800;900&family=Lilita+One&display=swap');
* { margin: 0; padding: 0; box-sizing: border-box; }
html { font-size: 16px; }
body { overflow-x: hidden; background: ${C.bg}; }

/* ── Layout shells ── */
.lu-app {
  min-height: 100vh;
  font-family: 'Nunito', sans-serif;
  width: 100%;
  max-width: 560px;
  margin: 0 auto;
}
.lu-center {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  font-family: 'Nunito', sans-serif;
  position: relative;
  overflow: hidden;
}
.lu-card {
  background: #fff;
  border-radius: 28px;
  padding: 36px 24px;
  width: 100%;
  max-width: 420px;
  box-shadow: 0 16px 60px rgba(0,0,0,0.2);
  position: relative;
  z-index: 1;
  animation: springIn 0.6s ease both;
}
.lu-onboard-card {
  background: #fff;
  border-radius: 28px;
  padding: 36px 24px;
  width: 100%;
  max-width: 500px;
  box-shadow: 0 14px 50px rgba(0,0,0,0.18);
  animation: springIn 0.5s ease both;
}
.lu-modal-card {
  background: #fff;
  border-radius: 24px;
  padding: 30px 22px;
  width: 100%;
  max-width: 420px;
  text-align: center;
  animation: springPop 0.4s ease both;
}
.lu-levelup-card {
  border-radius: 28px;
  padding: 38px 28px;
  width: 100%;
  max-width: 400px;
  text-align: center;
  color: #fff;
  animation: springPop 0.5s ease both;
}

/* Task grid: 1 col mobile, 2 col on larger screens */
.lu-tasks {
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
}

/* Category grid */
.lu-cat-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  margin-bottom: 20px;
}

/* Stats grid */
.lu-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  text-align: center;
}

/* Header */
.lu-header {
  padding: 22px 20px 32px;
  border-radius: 0 0 32px 32px;
  color: #fff;
}

/* Quest section */
.lu-quests {
  padding: 22px 20px;
}

/* Stats wrapper */
.lu-stats-wrap {
  margin: 0 20px 20px;
}

/* ══ TABLET (≥640px) ══ */
@media (min-width: 640px) {
  .lu-app { max-width: 720px; }
  .lu-card { max-width: 480px; padding: 44px 36px; }
  .lu-onboard-card { max-width: 580px; padding: 44px 36px; }
  .lu-modal-card { max-width: 460px; padding: 36px 30px; }
  .lu-levelup-card { max-width: 440px; padding: 44px 36px; }
  .lu-tasks { grid-template-columns: 1fr 1fr; gap: 14px; }
  .lu-header { padding: 28px 28px 36px; border-radius: 0 0 36px 36px; }
  .lu-quests { padding: 28px 28px; }
  .lu-stats-wrap { margin: 0 28px 24px; }
  .lu-cat-grid { gap: 12px; }
}

/* ══ DESKTOP (≥1024px) ══ */
@media (min-width: 1024px) {
  .lu-app { max-width: 860px; }
  .lu-card { max-width: 520px; padding: 48px 44px; }
  .lu-onboard-card { max-width: 640px; padding: 48px 44px; }
  .lu-modal-card { max-width: 500px; padding: 40px 36px; }
  .lu-levelup-card { max-width: 480px; padding: 48px 40px; }
  .lu-tasks { grid-template-columns: 1fr 1fr; gap: 16px; }
  .lu-header { padding: 32px 36px 40px; border-radius: 0 0 40px 40px; }
  .lu-quests { padding: 32px 36px; }
  .lu-stats-wrap { margin: 0 36px 28px; }
  .lu-stats { gap: 16px; }
  .lu-cat-grid { gap: 14px; }
}

/* ══ WIDE (≥1280px) ══ */
@media (min-width: 1280px) {
  .lu-app { max-width: 960px; }
  .lu-card { max-width: 560px; }
  .lu-onboard-card { max-width: 700px; }
  .lu-cat-grid { grid-template-columns: repeat(6, 1fr); }
}

/* ── Animations ── */
@keyframes springIn {
  0%   { transform: scale(0.3) translateY(40px); opacity: 0; }
  50%  { transform: scale(1.08) translateY(-6px); opacity: 1; }
  70%  { transform: scale(0.96) translateY(2px); }
  100% { transform: scale(1) translateY(0); }
}
@keyframes springPop {
  0%   { transform: scale(0.5); opacity: 0; }
  60%  { transform: scale(1.12); }
  80%  { transform: scale(0.95); }
  100% { transform: scale(1); opacity: 1; }
}
@keyframes slideInRight {
  0%   { transform: translateX(80px) scale(0.92); opacity: 0; }
  60%  { transform: translateX(-6px) scale(1.02); }
  100% { transform: translateX(0) scale(1); opacity: 1; }
}
@keyframes fadeUp {
  0%   { transform: translateY(24px); opacity: 0; }
  100% { transform: translateY(0); opacity: 1; }
}
@keyframes barPulse {
  0%, 100% { box-shadow: 0 0 8px rgba(255,200,0,0.3); }
  50%      { box-shadow: 0 0 20px rgba(255,200,0,0.6); }
}
@keyframes streakGlow {
  0%, 100% { filter: drop-shadow(0 0 4px rgba(255,150,0,0.4)); }
  50%      { filter: drop-shadow(0 0 12px rgba(255,150,0,0.8)); }
}
@keyframes shake {
  0%, 100% { transform: translateX(0); }
  20%      { transform: translateX(-6px); }
  40%      { transform: translateX(6px); }
  60%      { transform: translateX(-4px); }
  80%      { transform: translateX(4px); }
}
@keyframes floatBg {
  0%, 100% { transform: translateY(0) rotate(0deg); }
  50%      { transform: translateY(-20px) rotate(3deg); }
}
@keyframes spin {
  0%   { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

/* ── Input focus ── */
.lu-input:focus { border-color: ${C.green} !important; }
`;

// ─── Icon Map ────────────────────────────────────────────────────────────────

const Ico = ({ name, size = 22, color = "#fff" }) => {
  const p = { size, color, strokeWidth: 2.5 };
  const map = {
    dumbbell: <Dumbbell {...p} />,
    book: <BookOpen {...p} />,
    leaf: <Leaf {...p} />,
    palette: <Palette {...p} />,
    code: <Code {...p} />,
    music: <Music {...p} />,
  };
  return map[name] || <Star {...p} />;
};

// ─── Google Icon SVG ─────────────────────────────────────────────────────────

const GoogleIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24">
    <path
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
      fill="#4285F4"
    />
    <path
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      fill="#34A853"
    />
    <path
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      fill="#FBBC05"
    />
    <path
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      fill="#EA4335"
    />
  </svg>
);

// ─── Pill Button ─────────────────────────────────────────────────────────────

function Pill({
  children,
  onClick,
  color = C.green,
  shadow,
  disabled,
  small,
  wide,
  style = {},
}) {
  const sh =
    shadow ||
    `0 4px 0 0 ${
      color === C.green
        ? C.greenDark
        : color === C.blue
        ? C.blueDark
        : "#d1d1d1"
    }`;

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        background: color,
        color: "#fff",
        border: "none",
        borderRadius: 14,
        padding: small ? "10px 20px" : "14px 32px",
        fontSize: small ? 14 : 17,
        fontWeight: 800,
        fontFamily: "'Nunito', sans-serif",
        cursor: disabled ? "not-allowed" : "pointer",
        boxShadow: sh,
        textTransform: "uppercase",
        letterSpacing: 1,
        transition: "all 0.12s",
        opacity: disabled ? 0.5 : 1,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        width: wide ? "100%" : undefined,
        ...style,
      }}
      onMouseDown={(e) => {
        if (!disabled) {
          e.currentTarget.style.transform = "translateY(4px)";
          e.currentTarget.style.boxShadow = "none";
        }
      }}
      onMouseUp={(e) => {
        e.currentTarget.style.transform = "";
        e.currentTarget.style.boxShadow = sh;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = "";
        e.currentTarget.style.boxShadow = sh;
      }}
    >
      {children}
    </button>
  );
}

// ─── Confetti Canvas ─────────────────────────────────────────────────────────

function Confetti({ active }) {
  const canvasRef = useRef(null);
  const anim = useRef(null);

  useEffect(() => {
    if (!active) return;
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    cv.width = window.innerWidth;
    cv.height = window.innerHeight;

    const cols = [C.green, C.blue, C.orange, C.red, C.purple, C.gold];
    const ps = Array.from({ length: 140 }, () => ({
      x: Math.random() * cv.width,
      y: Math.random() * cv.height - cv.height,
      w: Math.random() * 10 + 5,
      h: Math.random() * 6 + 3,
      c: cols[Math.floor(Math.random() * cols.length)],
      vx: (Math.random() - 0.5) * 5,
      vy: Math.random() * 3 + 2,
      r: Math.random() * 360,
      rv: (Math.random() - 0.5) * 12,
      o: 1,
    }));

    let f = 0;
    function draw() {
      ctx.clearRect(0, 0, cv.width, cv.height);
      ps.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.r += p.rv;
        p.vy += 0.06;
        if (f > 70) p.o = Math.max(0, p.o - 0.012);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.r * Math.PI) / 180);
        ctx.globalAlpha = p.o;
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      f++;
      if (f < 200) anim.current = requestAnimationFrame(draw);
    }
    draw();
    return () => cancelAnimationFrame(anim.current);
  }, [active]);

  if (!active) return null;
  return (
    <canvas
      ref={canvasRef}
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        zIndex: 9999,
      }}
    />
  );
}

// ─── Loading Screen ──────────────────────────────────────────────────────────

function LoadingScreen({ message }) {
  return (
    <div
      className="lu-center"
      style={{
        background: `linear-gradient(160deg, ${C.green} 0%, #3ea001 100%)`,
        flexDirection: "column",
        gap: 20,
      }}
    >
      <div
        style={{
          width: 66,
          height: 66,
          borderRadius: 18,
          background: `linear-gradient(140deg, ${C.green}, ${C.greenDark})`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "0 5px 0 0 #3a8a01",
          animation: "springIn 0.5s ease both",
        }}
      >
        <Zap size={34} color="#fff" strokeWidth={3} fill="#FFC800" />
      </div>
      <div
        style={{
          width: 32,
          height: 32,
          border: "4px solid rgba(255,255,255,0.3)",
          borderTopColor: "#fff",
          borderRadius: "50%",
          animation: "spin 0.8s linear infinite",
        }}
      />
      <p
        style={{
          color: "rgba(255,255,255,0.9)",
          fontSize: 15,
          fontWeight: 800,
        }}
      >
        {message || "Loading…"}
      </p>
    </div>
  );
}

// ─── Input Style ─────────────────────────────────────────────────────────────

const inputStyle = {
  width: "100%",
  padding: "14px 14px 14px 42px",
  borderRadius: 14,
  border: "2px solid #e5e5e5",
  fontSize: 15,
  fontWeight: 700,
  fontFamily: "'Nunito', sans-serif",
  outline: "none",
  color: "#3C3C3C",
  background: "#FFFFFF",
  WebkitTextFillColor: "#3C3C3C",
  WebkitBoxShadow: "0 0 0px 1000px #FFFFFF inset",
  transition: "border 0.2s",
};

// ─── Auth Screen ─────────────────────────────────────────────────────────────

function AuthScreen({ onAuth, onGoogleLogin }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [name, setName] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const swap = () => {
    setMode((m) => (m === "login" ? "signup" : "login"));
    setError("");
  };

  const handleSubmit = async () => {
    setError("");
    if (!email.includes("@") || !email.includes("."))
      return setError("Enter a valid email address");
    if (pass.length < 6)
      return setError("Password must be at least 6 characters");
    if (mode === "signup" && !name.trim())
      return setError("Please enter your name");

    setLoading(true);
    const id = email.toLowerCase().trim();

    try {
      if (SUPABASE_READY && supabase) {
        if (mode === "signup") {
          const data = await supabase.auth.signUp(id, pass, name.trim());
          const userId = data.user?.id || data.id;
          const token = data.access_token;
          const refresh = data.refresh_token;
          if (!userId) throw new Error("Signup failed — check your Supabase config");
          const session = {
            accessToken: token,
            refreshToken: refresh,
            userId,
            displayName: name.trim(),
          };
          await storeSession(session);
          setLoading(false);
          onAuth(session);
        } else {
          const data = await supabase.auth.signIn(id, pass);
          const userId = data.user?.id || data.id;
          const token = data.access_token;
          const refresh = data.refresh_token;
          const displayName =
            data.user?.user_metadata?.display_name || id.split("@")[0];
          if (!userId) throw new Error("Login failed");
          const session = {
            accessToken: token,
            refreshToken: refresh,
            userId,
            displayName,
          };
          await storeSession(session);
          setLoading(false);
          onAuth(session);
        }
      } else {
        const accounts = await fallbackLoadAccounts();
        if (mode === "signup") {
          if (accounts[id]) {
            setLoading(false);
            return setError("Account already exists — try logging in");
          }
          accounts[id] = { password: pass, name: name.trim() };
          await fallbackSaveAccounts(accounts);
          const session = {
            userId: id,
            displayName: name.trim(),
            accessToken: null,
          };
          await storeSession(session);
          setLoading(false);
          onAuth(session);
        } else {
          const acct = accounts[id];
          if (!acct) {
            setLoading(false);
            return setError("No account found — sign up first");
          }
          if (acct.password !== pass) {
            setLoading(false);
            return setError("Incorrect password");
          }
          const session = {
            userId: id,
            displayName: acct.name,
            accessToken: null,
          };
          await storeSession(session);
          setLoading(false);
          onAuth(session);
        }
      }
    } catch (err) {
      setLoading(false);
      setError(err.message || "Something went wrong");
    }
  };

  return (
    <div
      className="lu-center"
      style={{
        background: `linear-gradient(160deg, ${C.green} 0%, #3ea001 100%)`,
      }}
    >
      {/* Floating background shapes */}
      {[...Array(6)].map((_, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            borderRadius: "50%",
            width: 60 + i * 40,
            height: 60 + i * 40,
            background: "rgba(255,255,255,0.06)",
            top: `${10 + i * 15}%`,
            left: `${5 + i * 14}%`,
            animation: `floatBg ${4 + i * 0.7}s ease-in-out infinite`,
            animationDelay: `${i * 0.4}s`,
          }}
        />
      ))}

      <div className="lu-card">
        {/* Logo */}
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <div
            style={{
              width: 66,
              height: 66,
              borderRadius: 18,
              margin: "0 auto 14px",
              background: `linear-gradient(140deg, ${C.green}, ${C.greenDark})`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 5px 0 0 #3a8a01",
            }}
          >
            <Zap size={34} color="#fff" strokeWidth={3} fill="#FFC800" />
          </div>
          <h1
            style={{
              fontFamily: "'Lilita One', 'Nunito', sans-serif",
              fontSize: 32,
              color: C.dark,
              margin: "0 0 4px",
              letterSpacing: 1,
            }}
          >
            LevelUp
          </h1>
          <p style={{ color: C.grayText, fontSize: 14, fontWeight: 700 }}>
            {mode === "login" ? "Welcome back, hero!" : "Begin your quest"}
          </p>
          <span
            style={{
              display: "inline-block",
              marginTop: 8,
              fontSize: 11,
              fontWeight: 800,
              background: SUPABASE_READY ? C.greenLight : "#FFF3CD",
              color: SUPABASE_READY ? C.greenDark : "#856404",
              padding: "3px 10px",
              borderRadius: 8,
            }}
          >
            {SUPABASE_READY ? "☁️ Supabase connected" : "💾 Local mode"}
          </span>
        </div>

        {/* Google Sign-In (prominent, at top when Supabase is ready) */}
        {SUPABASE_READY && (
          <>
            <button
              onClick={onGoogleLogin}
              style={{
                width: "100%",
                padding: "14px 20px",
                borderRadius: 14,
                border: "2px solid #e5e5e5",
                background: "#fff",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 10,
                fontFamily: "'Nunito', sans-serif",
                fontWeight: 800,
                fontSize: 15,
                color: C.dark,
                boxShadow: C.cardShadow,
                marginBottom: 4,
                transition: "all 0.12s",
              }}
              onMouseDown={(e) => {
                e.currentTarget.style.transform = "translateY(4px)";
                e.currentTarget.style.boxShadow = "none";
              }}
              onMouseUp={(e) => {
                e.currentTarget.style.transform = "";
                e.currentTarget.style.boxShadow = C.cardShadow;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = "";
                e.currentTarget.style.boxShadow = C.cardShadow;
              }}
            >
              <GoogleIcon /> Continue with Google
            </button>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                margin: "18px 0",
                color: C.grayDark,
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              <div style={{ flex: 1, height: 2, background: "#eee" }} />
              <span>OR USE EMAIL</span>
              <div style={{ flex: 1, height: 2, background: "#eee" }} />
            </div>
          </>
        )}

        {/* Form fields */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 12,
            marginBottom: 8,
          }}
        >
          {mode === "signup" && (
            <div style={{ position: "relative" }}>
              <User
                size={18}
                color={C.grayDark}
                style={{ position: "absolute", left: 14, top: 15 }}
              />
              <input
                className="lu-input"
                placeholder="Your Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                style={inputStyle}
              />
            </div>
          )}
          <div style={{ position: "relative" }}>
            <Mail
              size={18}
              color={C.grayDark}
              style={{ position: "absolute", left: 14, top: 15 }}
            />
            <input
              className="lu-input"
              placeholder="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={inputStyle}
            />
          </div>
          <div style={{ position: "relative" }}>
            <Lock
              size={18}
              color={C.grayDark}
              style={{ position: "absolute", left: 14, top: 15 }}
            />
            <input
              className="lu-input"
              placeholder="Password"
              type={showPass ? "text" : "password"}
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
              style={inputStyle}
            />
            <button
              onClick={() => setShowPass(!showPass)}
              style={{
                position: "absolute",
                right: 14,
                top: 13,
                background: "none",
                border: "none",
                cursor: "pointer",
              }}
            >
              {showPass ? (
                <EyeOff size={18} color={C.grayDark} />
              ) : (
                <Eye size={18} color={C.grayDark} />
              )}
            </button>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              color: C.red,
              fontSize: 13,
              fontWeight: 700,
              margin: "10px 0",
              animation: "shake 0.4s ease",
            }}
          >
            <AlertCircle size={16} /> {error}
          </div>
        )}

        {/* Submit */}
        <div style={{ marginTop: 18 }}>
          <Pill onClick={handleSubmit} wide disabled={loading}>
            {loading
              ? "Loading…"
              : mode === "login"
              ? "Log In"
              : "Create Account"}
            <ArrowRight size={18} />
          </Pill>
        </div>

        {/* Google button for non-Supabase mode */}
        {!SUPABASE_READY && (
          <>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                margin: "22px 0 18px",
                color: C.grayDark,
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              <div style={{ flex: 1, height: 2, background: "#eee" }} />
              <span>OR</span>
              <div style={{ flex: 1, height: 2, background: "#eee" }} />
            </div>
            <button
              onClick={() =>
                setError("Add Supabase credentials to enable Google login")
              }
              style={{
                width: "100%",
                padding: "12px 20px",
                borderRadius: 14,
                border: "2px solid #e5e5e5",
                background: "#fff",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 10,
                fontFamily: "'Nunito', sans-serif",
                fontWeight: 800,
                fontSize: 14,
                color: C.dark,
                boxShadow: C.cardShadow,
              }}
            >
              <GoogleIcon /> Continue with Google
            </button>
          </>
        )}

        {/* Toggle login/signup */}
        <p
          style={{
            textAlign: "center",
            marginTop: 22,
            fontSize: 14,
            color: C.grayText,
            fontWeight: 700,
          }}
        >
          {mode === "login" ? "New here? " : "Already have an account? "}
          <span
            onClick={swap}
            style={{ color: C.green, cursor: "pointer", fontWeight: 900 }}
          >
            {mode === "login" ? "Sign Up" : "Log In"}
          </span>
        </p>
      </div>
    </div>
  );
}

// ─── Onboarding Screen ───────────────────────────────────────────────────────

function OnboardingScreen({ onComplete, userName }) {
  const [selected, setSelected] = useState([]);
  const [customGoals, setCustomGoals] = useState([]);
  const [customInput, setCustomInput] = useState("");
  const [showCustom, setShowCustom] = useState(false);

  const toggle = (id) =>
    setSelected((p) =>
      p.includes(id) ? p.filter((g) => g !== id) : [...p, id]
    );

  const addCustom = () => {
    const val = customInput.trim();
    if (val && !customGoals.includes(val)) {
      setCustomGoals((p) => [...p, val]);
      setCustomInput("");
    }
  };

  const removeCustom = (i) =>
    setCustomGoals((p) => p.filter((_, j) => j !== i));

  return (
    <div
      className="lu-center"
      style={{
        background: `linear-gradient(170deg, ${C.green} 0%, ${C.greenDark} 100%)`,
      }}
    >
      <div className="lu-onboard-card">
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          {userName && (
            <p
              style={{
                fontSize: 15,
                fontWeight: 800,
                color: C.green,
                margin: "0 0 8px",
              }}
            >
              Welcome, {userName}! 🎉
            </p>
          )}
          <h2
            style={{
              fontSize: 24,
              fontWeight: 900,
              color: C.dark,
              margin: "0 0 6px",
            }}
          >
            What do you want to master?
          </h2>
          <p style={{ color: C.grayText, fontSize: 14, fontWeight: 700 }}>
            Pick your quest categories
          </p>
        </div>

        <div className="lu-cat-grid">
          {CATEGORIES.map((g, i) => {
            const sel = selected.includes(g.id);
            return (
              <button
                key={g.id}
                onClick={() => toggle(g.id)}
                style={{
                  background: sel ? g.color : "#f7f7f7",
                  color: sel ? "#fff" : C.dark,
                  border: sel
                    ? `3px solid ${g.color}`
                    : "3px solid #eee",
                  borderRadius: 16,
                  padding: "14px 6px",
                  cursor: "pointer",
                  transition: "all 0.2s",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 6,
                  fontFamily: "'Nunito', sans-serif",
                  fontWeight: 800,
                  fontSize: 12,
                  boxShadow: sel
                    ? `0 4px 0 0 ${g.color}88`
                    : C.cardShadow,
                  transform: sel ? "scale(1.05)" : "scale(1)",
                  animation: `springIn 0.5s ease ${i * 0.06}s both`,
                }}
              >
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: "50%",
                    background: sel
                      ? "rgba(255,255,255,0.25)"
                      : g.color + "18",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ico
                    name={g.icon}
                    size={18}
                    color={sel ? "#fff" : g.color}
                  />
                </div>
                {g.label}
              </button>
            );
          })}
        </div>

        {/* Custom Goals */}
        <div style={{ marginBottom: 22 }}>
          <button
            onClick={() => setShowCustom(!showCustom)}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 6,
              color: C.green,
              fontWeight: 800,
              fontSize: 14,
              fontFamily: "'Nunito', sans-serif",
              marginBottom: 10,
              padding: 0,
            }}
          >
            <Plus size={18} strokeWidth={3} />
            {showCustom ? "Hide custom goals" : "Add custom goals"}
          </button>

          {showCustom && (
            <div style={{ animation: "fadeUp 0.3s ease both" }}>
              <div
                style={{
                  display: "flex",
                  gap: 8,
                  marginBottom: 10,
                }}
              >
                <input
                  className="lu-input"
                  placeholder='e.g. "ELEC 392 Lab Prep", "Tennis Serves"…'
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addCustom()}
                  style={{
                    ...inputStyle,
                    paddingLeft: 14,
                    flex: 1,
                    fontSize: 13,
                  }}
                />
                <Pill
                  onClick={addCustom}
                  small
                  color={C.blue}
                  shadow={`0 4px 0 0 ${C.blueDark}`}
                >
                  <Plus size={16} />
                </Pill>
              </div>
              {customGoals.length > 0 && (
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 8,
                  }}
                >
                  {customGoals.map((g, i) => (
                    <span
                      key={i}
                      style={{
                        background: C.blue + "18",
                        color: C.blueDark,
                        borderRadius: 10,
                        padding: "6px 12px",
                        fontSize: 13,
                        fontWeight: 800,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        animation: "springPop 0.3s ease both",
                      }}
                    >
                      {g}
                      <Trash2
                        size={13}
                        style={{ cursor: "pointer", opacity: 0.6 }}
                        onClick={() => removeCustom(i)}
                      />
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <Pill
          onClick={() => onComplete(selected, customGoals)}
          disabled={selected.length === 0 && customGoals.length === 0}
          wide
        >
          Start Your Journey <ChevronRight size={18} />
        </Pill>
      </div>
    </div>
  );
}

// ─── Success Modal ───────────────────────────────────────────────────────────

function SuccessModal({ task, onConfirm, onCancel }) {
  const [photo, setPhoto] = useState(null);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.45)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
        fontFamily: "'Nunito', sans-serif",
        padding: 16,
      }}
    >
      <div className="lu-modal-card">
        <div
          style={{
            width: 66,
            height: 66,
            borderRadius: "50%",
            background: C.greenLight,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 16px",
            border: `3px solid ${C.green}`,
          }}
        >
          <Check size={32} color={C.green} strokeWidth={3} />
        </div>
        <h3
          style={{
            fontSize: 20,
            fontWeight: 900,
            color: C.dark,
            margin: "0 0 4px",
          }}
        >
          Quest Complete!
        </h3>
        <p
          style={{
            color: C.grayText,
            fontSize: 14,
            margin: "0 0 20px",
            fontWeight: 700,
          }}
        >
          {task}
        </p>

        <div
          style={{
            background: "#f5f5f5",
            borderRadius: 14,
            padding: 14,
            marginBottom: 20,
            border: "2px dashed #ddd",
          }}
        >
          <label
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              cursor: "pointer",
              color: C.grayText,
              fontSize: 13,
              fontWeight: 700,
            }}
          >
            <Camera size={18} color={C.grayDark} />
            {photo || "Upload Proof (Optional)"}
            <input
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              onChange={(e) => {
                if (e.target.files?.[0]) setPhoto(e.target.files[0].name);
              }}
            />
          </label>
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          <Pill
            onClick={onCancel}
            color="#e5e5e5"
            shadow={C.cardShadow}
            small
            style={{ flex: 1 }}
          >
            <span style={{ color: C.grayText }}>Cancel</span>
          </Pill>
          <Pill onClick={onConfirm} small style={{ flex: 1 }}>
            Confirm +{XP_PER_TASK} XP
          </Pill>
        </div>
      </div>
    </div>
  );
}

// ─── Level Up Modal ──────────────────────────────────────────────────────────

function LevelUpModal({ level, onClose }) {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.55)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1001,
        fontFamily: "'Nunito', sans-serif",
        padding: 16,
      }}
    >
      <div
        className="lu-levelup-card"
        style={{
          background: `linear-gradient(160deg, ${C.gold} 0%, ${C.orange} 100%)`,
        }}
      >
        <div
          style={{
            width: 88,
            height: 88,
            borderRadius: "50%",
            background: "rgba(255,255,255,0.25)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 16px",
            border: "4px solid rgba(255,255,255,0.5)",
          }}
        >
          <Trophy size={42} color="#fff" strokeWidth={2.5} />
        </div>
        <h2
          style={{
            fontSize: 26,
            fontWeight: 900,
            margin: 0,
            fontFamily: "'Lilita One', sans-serif",
            letterSpacing: 2,
          }}
        >
          LEVEL UP!
        </h2>
        <p style={{ fontSize: 54, fontWeight: 900, margin: "8px 0 12px" }}>
          Lvl {level}
        </p>
        <p
          style={{
            fontSize: 14,
            opacity: 0.85,
            margin: "0 0 26px",
            fontWeight: 700,
          }}
        >
          Keep pushing — you're on fire!
        </p>
        <Pill
          onClick={onClose}
          color="rgba(255,255,255,0.3)"
          shadow="0 4px 0 0 rgba(0,0,0,0.1)"
          wide
        >
          Continue
        </Pill>
      </div>
    </div>
  );
}

// ─── Task Card ───────────────────────────────────────────────────────────────

function TaskCard({ task, index, onComplete, onSwap, completed, animKey }) {
  const colors = [C.red, C.blue, C.green, C.purple, C.orange, C.gold];
  const c = colors[index % colors.length];

  return (
    <div
      key={animKey}
      style={{
        background: "#fff",
        borderRadius: 18,
        padding: "18px 16px",
        boxShadow: C.cardShadow,
        borderLeft: `5px solid ${c}`,
        position: "relative",
        overflow: "hidden",
        animation: `slideInRight 0.45s ease ${index * 0.07}s both`,
        transition: "all 0.3s",
      }}
    >
      {completed && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "rgba(88,204,2,0.1)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 2,
            borderRadius: 18,
            animation: "springPop 0.35s ease both",
          }}
        >
          <div
            style={{
              background: C.green,
              borderRadius: "50%",
              width: 50,
              height: 50,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: `0 4px 0 0 ${C.greenDark}`,
            }}
          >
            <Check size={24} color="#fff" strokeWidth={3} />
          </div>
        </div>
      )}

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          marginBottom: 12,
        }}
      >
        <p
          style={{
            fontSize: 15,
            fontWeight: 800,
            color: C.dark,
            margin: 0,
            flex: 1,
            paddingRight: 8,
            lineHeight: 1.35,
            fontFamily: "'Nunito', sans-serif",
          }}
        >
          {task}
        </p>
        <span
          style={{
            background: c + "18",
            color: c,
            fontSize: 12,
            fontWeight: 900,
            padding: "4px 10px",
            borderRadius: 8,
            whiteSpace: "nowrap",
            fontFamily: "'Nunito', sans-serif",
          }}
        >
          +{XP_PER_TASK} XP
        </span>
      </div>

      <div style={{ display: "flex", gap: 10 }}>
        <Pill onClick={onComplete} small style={{ flex: 1 }}>
          <Check size={15} /> Complete
        </Pill>
        <Pill onClick={onSwap} color="#e5e5e5" shadow={C.cardShadow} small>
          <Shuffle size={15} color={C.grayText} />
        </Pill>
      </div>
    </div>
  );
}

// ─── Daily Complete Screen ───────────────────────────────────────────────────

function DailyDone() {
  const [h, setH] = useState(0);
  const [m, setM] = useState(0);

  useEffect(() => {
    const calc = () => {
      const now = new Date();
      const tomorrow = new Date(now);
      tomorrow.setHours(24, 0, 0, 0);
      const diff = tomorrow - now;
      setH(Math.floor(diff / 3600000));
      setM(Math.floor((diff % 3600000) / 60000));
    };
    calc();
    const interval = setInterval(calc, 60000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div
      style={{
        textAlign: "center",
        padding: "40px 20px",
        animation: "springIn 0.5s ease both",
      }}
    >
      <div
        style={{
          width: 96,
          height: 96,
          borderRadius: "50%",
          background: `linear-gradient(140deg, ${C.gold}, ${C.orange})`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          margin: "0 auto 20px",
          boxShadow: "0 6px 20px rgba(255,150,0,0.35)",
          animation: "streakGlow 2s ease-in-out infinite",
        }}
      >
        <Flame size={48} color="#fff" strokeWidth={2.5} />
      </div>
      <h2
        style={{
          fontSize: 22,
          fontWeight: 900,
          color: C.dark,
          margin: "0 0 8px",
        }}
      >
        Daily Goal Reached!
      </h2>
      <p
        style={{
          color: C.grayText,
          fontSize: 14,
          margin: "0 0 28px",
          lineHeight: 1.6,
          fontWeight: 700,
        }}
      >
        You crushed all 4 quests today.
        <br />
        Come back tomorrow for more XP!
      </p>
      <div
        style={{
          background: "#f5f5f5",
          borderRadius: 16,
          padding: "16px 24px",
          display: "inline-flex",
          alignItems: "center",
          gap: 12,
        }}
      >
        <Sun size={20} color={C.orange} />
        <span style={{ fontSize: 14, fontWeight: 800, color: C.dark }}>
          Next quests in {h}h {m}m
        </span>
      </div>
    </div>
  );
}

// ─── Main App ────────────────────────────────────────────────────────────────

export default function LevelUpApp() {
  const [user, setUser] = useState(null);
  const [onboarded, setOnboarded] = useState(false);
  const [appLoading, setAppLoading] = useState(true);
  const [loadMsg, setLoadMsg] = useState("Checking session…");
  const usingSupabase = SUPABASE_READY && user?.accessToken;

  const [goals, setGoals] = useState([]);
  const [customTasks, setCustomTasks] = useState([]);
  const [level, setLevel] = useState(1);
  const [xp, setXp] = useState(0);
  const [totalXp, setTotalXp] = useState(0);
  const [streak, setStreak] = useState(0);
  const [lastDate, setLastDate] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [done, setDone] = useState([]);
  const [doneToday, setDoneToday] = useState(0);
  const [todayDate, setTodayDate] = useState(todayStr());
  const [swapKeys, setSwapKeys] = useState([0, 1, 2, 3]);

  const [modal, setModal] = useState(null);
  const [levelUpModal, setLevelUpModal] = useState(false);
  const [confetti, setConfetti] = useState(false);

  const xpReq = xpForLevel(level);
  const xpPct = Math.min((xp / xpReq) * 100, 100);

  // ═══════════════════════════════════════════════════════════════════════
  //  AUTO-LOGIN: On mount, check for OAuth redirect OR stored session
  // ═══════════════════════════════════════════════════════════════════════

  useEffect(() => {
    (async () => {
      try {
        // 1. Check if we just came back from a Google OAuth redirect
        const hashParams = parseHashParams();
        if (hashParams?.access_token && SUPABASE_READY && supabase) {
          setLoadMsg("Logging you in with Google…");
          window.history.replaceState(null, "", window.location.pathname);

          const token = hashParams.access_token;
          const refresh = hashParams.refresh_token || null;

          const userData = await supabase.auth.getUser(token);
          const meta = userData.user_metadata || {};
          const displayName =
            meta.full_name ||
            meta.display_name ||
            meta.name ||
            userData.email?.split("@")[0] ||
            "Hero";

          const session = {
            accessToken: token,
            refreshToken: refresh,
            userId: userData.id,
            displayName,
          };
          await storeSession(session);
          setUser(session);
          setAppLoading(false);
          return;
        }

        // 2. Check for a stored session (previous login)
        const stored = await loadSession();
        if (stored && stored.userId) {
          setLoadMsg("Restoring your session…");

          if (SUPABASE_READY && supabase && stored.accessToken) {
            try {
              const userData = await supabase.auth.getUser(
                stored.accessToken
              );
              if (userData?.id) {
                setUser(stored);
                setAppLoading(false);
                return;
              }
            } catch {
              // Token expired — try refresh
              if (stored.refreshToken) {
                try {
                  setLoadMsg("Refreshing session…");
                  const refreshed = await supabase.auth.refreshSession(
                    stored.refreshToken
                  );
                  const newSession = {
                    ...stored,
                    accessToken: refreshed.access_token,
                    refreshToken:
                      refreshed.refresh_token || stored.refreshToken,
                  };
                  await storeSession(newSession);
                  setUser(newSession);
                  setAppLoading(false);
                  return;
                } catch {
                  await clearSession();
                }
              } else {
                await clearSession();
              }
            }
          } else if (stored.userId) {
            // Fallback mode — just restore
            setUser(stored);
            setAppLoading(false);
            return;
          }
        }
      } catch (e) {
        console.error("Auto-login error:", e);
      }

      setAppLoading(false);
    })();
  }, []);

  // ── Load profile once user is set ──
  useEffect(() => {
    if (!user) return;
    (async () => {
      let p = null;

      if (usingSupabase && supabase) {
        const row = await supabase.db.get(user.userId, user.accessToken);
        if (row?.profile_data) {
          p =
            typeof row.profile_data === "string"
              ? JSON.parse(row.profile_data)
              : row.profile_data;
        }
      } else {
        p = await fallbackLoad(user.userId);
      }

      if (p) {
        setLevel(p.level || 1);
        setXp(p.xp || 0);
        setTotalXp(p.totalXp || 0);
        setStreak(p.streak || 0);
        setLastDate(p.lastDate || null);
        setGoals(p.goals || []);
        setCustomTasks(p.customTasks || []);
        setOnboarded(p.onboarded || false);

        const today = todayStr();
        if (p.todayDate === today) {
          setDoneToday(p.doneToday || 0);
          setDone(p.done || []);
          setTasks(p.tasks || []);
        } else {
          const newTasks = pickTasks(p.goals || [], p.customTasks || []);
          setTasks(newTasks);
          setDone([]);
          setDoneToday(0);

          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          const yStr = yesterday.toISOString().slice(0, 10);
          if (p.lastDate !== yStr && p.lastDate !== today) {
            setStreak(0);
          }
        }
        setTodayDate(today);
      }
    })();
  }, [user]);

  // ── Auto-save ──
  const save = useCallback(async () => {
    if (!user || !onboarded) return;
    const profileData = {
      level,
      xp,
      totalXp,
      streak,
      lastDate,
      goals,
      customTasks,
      onboarded,
      tasks,
      done,
      doneToday,
      todayDate,
    };

    if (usingSupabase && supabase) {
      await supabase.db.upsert(
        {
          user_id: user.userId,
          display_name: user.displayName,
          current_level: level,
          total_xp: totalXp,
          daily_streak: streak,
          last_completed_date: lastDate,
          profile_data: profileData,
        },
        user.accessToken
      );
    } else {
      await fallbackSave(user.userId, profileData);
    }
  }, [
    user,
    usingSupabase,
    level,
    xp,
    totalXp,
    streak,
    lastDate,
    goals,
    customTasks,
    onboarded,
    tasks,
    done,
    doneToday,
    todayDate,
  ]);

  useEffect(() => {
    save();
  }, [save]);

  // ── Handlers ──
  const handleOnboard = (selectedGoals, customs) => {
    setGoals(selectedGoals);
    setCustomTasks(customs);
    const t = pickTasks(selectedGoals, customs);
    setTasks(t);
    setOnboarded(true);
  };

  const completeTask = (idx) => {
    setModal({ task: tasks[idx], index: idx });
  };

  const confirmComplete = () => {
    const { index } = modal;
    let nxp = xp + XP_PER_TASK;
    let nlvl = level;
    const ntotal = totalXp + XP_PER_TASK;

    if (nxp >= xpReq) {
      nxp -= xpReq;
      nlvl = level + 1;
      setLevel(nlvl);
      setLevelUpModal(true);
      setConfetti(true);
      setTimeout(() => setConfetti(false), 3500);
    }

    setXp(nxp);
    setTotalXp(ntotal);
    setDone((p) => [...p, index]);
    const newCount = doneToday + 1;
    setDoneToday(newCount);

    if (newCount >= DAILY_LIMIT) {
      const today = todayStr();
      setLastDate(today);
      if (lastDate) {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        if (lastDate === yesterday.toISOString().slice(0, 10)) {
          setStreak((s) => s + 1);
        } else if (lastDate !== today) {
          setStreak(1);
        }
      } else {
        setStreak(1);
      }
    }
    setModal(null);
  };

  const swapTask = (idx) => {
    const current = tasks.map((t) => t);
    const replacement = pickTasks(goals, customTasks, 1, current);
    if (replacement.length > 0) {
      setTasks((p) => {
        const copy = [...p];
        copy[idx] = replacement[0];
        return copy;
      });
      setSwapKeys((p) => {
        const copy = [...p];
        copy[idx] = Date.now() + idx;
        return copy;
      });
    }
  };

  const logout = async () => {
    await clearSession();
    setUser(null);
    setOnboarded(false);
    setGoals([]);
    setCustomTasks([]);
    setLevel(1);
    setXp(0);
    setTotalXp(0);
    setStreak(0);
    setLastDate(null);
    setTasks([]);
    setDone([]);
    setDoneToday(0);
  };

  const handleGoogleLogin = () => {
    if (SUPABASE_READY && supabase) {
      supabase.auth.signInWithGoogle();
    }
  };

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const streakAlive =
    lastDate === todayStr() ||
    lastDate === yesterday.toISOString().slice(0, 10);

  // ═══════════════════ RENDER ═══════════════════

  if (appLoading) {
    return (
      <>
        <style>{CSS}</style>
        <LoadingScreen message={loadMsg} />
      </>
    );
  }

  return (
    <>
      <style>{CSS}</style>
      <Confetti active={confetti} />

      {!user && (
        <AuthScreen onAuth={setUser} onGoogleLogin={handleGoogleLogin} />
      )}

      {user && !onboarded && (
        <OnboardingScreen
          onComplete={handleOnboard}
          userName={user.displayName}
        />
      )}

      {user && onboarded && (
        <div className="lu-app" style={{ background: C.bg }}>
          {/* ─── Hero Header ─── */}
          <div
            className="lu-header"
            style={{
              background: `linear-gradient(160deg, ${C.green} 0%, #3ea001 100%)`,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 16,
                flexWrap: "wrap",
                gap: 10,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                }}
              >
                <div
                  style={{
                    width: 50,
                    height: 50,
                    borderRadius: "50%",
                    background: "rgba(255,255,255,0.2)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    border: "3px solid rgba(255,255,255,0.5)",
                    fontWeight: 900,
                    fontSize: 15,
                    flexShrink: 0,
                  }}
                >
                  Lvl {level}
                </div>
                <div>
                  <p
                    style={{
                      fontSize: 17,
                      fontWeight: 900,
                      margin: 0,
                      fontFamily: "'Lilita One', sans-serif",
                      letterSpacing: 1,
                    }}
                  >
                    LevelUp
                  </p>
                  <p
                    style={{
                      fontSize: 12,
                      opacity: 0.8,
                      margin: 0,
                      fontWeight: 700,
                    }}
                  >
                    Hey, {user.displayName}!
                  </p>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    background: streakAlive
                      ? "rgba(255,200,0,0.25)"
                      : "rgba(255,255,255,0.15)",
                    padding: "6px 11px",
                    borderRadius: 12,
                    animation: streakAlive
                      ? "streakGlow 2s ease-in-out infinite"
                      : "none",
                  }}
                >
                  <Flame
                    size={16}
                    color={
                      streakAlive ? C.gold : "rgba(255,255,255,0.4)"
                    }
                    fill={streakAlive ? C.gold : "none"}
                    strokeWidth={2.5}
                  />
                  <span
                    style={{
                      fontWeight: 900,
                      fontSize: 13,
                      opacity: streakAlive ? 1 : 0.4,
                    }}
                  >
                    {streak}
                  </span>
                </div>
                <button
                  onClick={logout}
                  style={{
                    background: "rgba(255,255,255,0.15)",
                    border: "none",
                    borderRadius: 10,
                    padding: 7,
                    cursor: "pointer",
                    display: "flex",
                  }}
                >
                  <LogOut size={15} color="#fff" />
                </button>
              </div>
            </div>

            {/* XP badges */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                marginBottom: 10,
                flexWrap: "wrap",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  background: "rgba(0,0,0,0.15)",
                  padding: "5px 11px",
                  borderRadius: 10,
                }}
              >
                <Zap size={14} fill={C.gold} color={C.gold} />
                <span style={{ fontSize: 12, fontWeight: 900 }}>
                  {xp} / {xpReq} XP
                </span>
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  background: "rgba(0,0,0,0.15)",
                  padding: "5px 11px",
                  borderRadius: 10,
                }}
              >
                <TrendingUp size={13} />
                <span style={{ fontSize: 11, fontWeight: 800 }}>
                  {totalXp} total
                </span>
              </div>
            </div>

            {/* XP Bar */}
            <div
              style={{
                background: "rgba(0,0,0,0.2)",
                borderRadius: 12,
                height: 18,
                overflow: "hidden",
                position: "relative",
              }}
            >
              <div
                style={{
                  height: "100%",
                  borderRadius: 12,
                  background: `linear-gradient(90deg, ${C.gold}, ${C.orange})`,
                  width: `${xpPct}%`,
                  transition:
                    "width 0.7s cubic-bezier(0.34, 1.56, 0.64, 1)",
                  animation:
                    xpPct > 80
                      ? "barPulse 1.5s ease-in-out infinite"
                      : "none",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 10,
                  fontWeight: 900,
                  textShadow: "0 1px 2px rgba(0,0,0,0.3)",
                }}
              >
                {Math.round(xpPct)}%
              </div>
            </div>
          </div>

          {/* ─── Streak lost banner ─── */}
          {!streakAlive && streak === 0 && lastDate && (
            <div
              style={{
                margin: "16px 20px 0",
                background: `${C.red}12`,
                border: `2px solid ${C.red}33`,
                borderRadius: 14,
                padding: "12px 16px",
                display: "flex",
                alignItems: "center",
                gap: 10,
                animation: "fadeUp 0.4s ease both",
              }}
            >
              <Flame size={20} color={C.red} />
              <div>
                <p
                  style={{
                    fontSize: 13,
                    fontWeight: 900,
                    color: C.red,
                    margin: 0,
                  }}
                >
                  Streak Lost!
                </p>
                <p
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: C.grayText,
                    margin: 0,
                  }}
                >
                  Complete today's quests to start a new one
                </p>
              </div>
            </div>
          )}

          {/* ─── Quest Log ─── */}
          <div className="lu-quests">
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                marginBottom: 16,
              }}
            >
              <Target size={20} color={C.green} strokeWidth={3} />
              <h2
                style={{
                  fontSize: 17,
                  fontWeight: 900,
                  color: C.dark,
                  margin: 0,
                }}
              >
                Daily Quests
              </h2>
              <span
                style={{
                  marginLeft: "auto",
                  fontSize: 12,
                  fontWeight: 800,
                  color: C.grayText,
                  background: "#eee",
                  padding: "4px 12px",
                  borderRadius: 8,
                }}
              >
                {doneToday}/{DAILY_LIMIT}
              </span>
            </div>

            {doneToday >= DAILY_LIMIT ? (
              <DailyDone />
            ) : (
              <div className="lu-tasks">
                {tasks.map((task, i) => (
                  <TaskCard
                    key={swapKeys[i]}
                    animKey={swapKeys[i]}
                    task={task}
                    index={i}
                    completed={done.includes(i)}
                    onComplete={() => completeTask(i)}
                    onSwap={() => swapTask(i)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* ─── Stats Bar ─── */}
          <div
            className="lu-stats-wrap"
            style={{
              background: "#fff",
              borderRadius: 18,
              padding: "16px 18px",
              boxShadow: C.cardShadow,
              animation: "fadeUp 0.5s ease 0.3s both",
            }}
          >
            <div className="lu-stats">
              {[
                {
                  icon: <Award size={20} color={C.purple} />,
                  label: "Level",
                  value: level,
                },
                {
                  icon: (
                    <Flame
                      size={20}
                      color={streakAlive ? C.orange : C.grayDark}
                    />
                  ),
                  label: "Streak",
                  value: `${streak}d`,
                },
                {
                  icon: <Zap size={20} color={C.gold} />,
                  label: "Total XP",
                  value: totalXp,
                },
              ].map((s, i) => (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 4,
                  }}
                >
                  {s.icon}
                  <span
                    style={{
                      fontSize: 18,
                      fontWeight: 900,
                      color: C.dark,
                    }}
                  >
                    {s.value}
                  </span>
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      color: C.grayText,
                      textTransform: "uppercase",
                      letterSpacing: 0.5,
                    }}
                  >
                    {s.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* ─── Footer ─── */}
          <div
            style={{
              textAlign: "center",
              padding: "10px 20px 32px",
              color: C.grayDark,
              fontSize: 11,
              fontWeight: 700,
            }}
          >
            <Sparkles
              size={12}
              color={C.grayDark}
              style={{ verticalAlign: "middle", marginRight: 4 }}
            />
            {usingSupabase
              ? "☁️ Synced to Supabase"
              : "💾 Local storage mode"}
          </div>
        </div>
      )}

      {/* ─── Modals ─── */}
      {modal && (
        <SuccessModal
          task={modal.task}
          onConfirm={confirmComplete}
          onCancel={() => setModal(null)}
        />
      )}
      {levelUpModal && (
        <LevelUpModal
          level={level}
          onClose={() => setLevelUpModal(false)}
        />
      )}
    </>
  );
}