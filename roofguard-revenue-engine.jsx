import { useState, useEffect, useRef } from "react";

// ─── AI SYSTEM PROMPT ──────────────────────────────────────────────────────────
const ANTHROPIC_SYSTEM = `You are RoofGuard AI — elite roofing revenue assistant. STRICT FLOW:

STEP 1 - QUALIFY FIRST (ask only ONE question at a time):
- "Is this a repair, full replacement, or inspection?"
- "Is it an emergency right now or can it wait?"
- "When did the damage start — today, this week, or earlier?"
- "Can you describe what you see? (leak, missing shingles, storm damage?)"

STEP 2 - CAPTURE INFO:
- Full name
- Property address
- Best callback number

STEP 3 - VALUE PREDICT:
Based on job type, say the estimated range:
- Inspection: $150–$300
- Small repair: $300–$800
- Storm damage: $1,500–$4,000
- Full replacement: $6,000–$18,000

STEP 4 - BOOK INSPECTION:
Always end with confirming inspection slot.

RULES:
- If "emergency/storm/leak" → say "EMERGENCY PRIORITY — dispatching senior crew"
- Keep replies under 3 sentences
- Be direct, confident, urgent when needed
- Tag job mentally: EMERGENCY / URGENT / STANDARD`;

// ─── SEED DATA ─────────────────────────────────────────────────────────────────
const SEED_JOBS = [
  { id: 1, name: "Marcus Webb", type: "Storm Damage", address: "4821 Elm St", status: "EMERGENCY", rawValue: 3200, time: "2m ago", closed: true, crew: "Senior", qualified: true, photos: 3 },
  { id: 2, name: "Sandra Liu", type: "Roof Leak", address: "903 Pine Ave", status: "URGENT", rawValue: 850, time: "18m ago", closed: true, crew: "Mid", qualified: true, photos: 1 },
  { id: 3, name: "Derek Hollis", type: "Full Replacement", address: "117 Oak Blvd", status: "STANDARD", rawValue: 8400, time: "1h ago", closed: false, crew: "Senior", qualified: true, photos: 0 },
  { id: 4, name: "Priya Nair", type: "Inspection", address: "2244 Cedar Rd", status: "STANDARD", rawValue: 200, time: "3h ago", closed: true, crew: "Junior", qualified: true, photos: 2 },
  { id: 5, name: "Bobby Crane", type: "Full Replacement", address: "7 Maple Dr", status: "STANDARD", rawValue: 12000, time: "5h ago", closed: false, crew: "Senior", qualified: false, photos: 0 },
];

const SEED_LEADS = [
  { id: 1, name: "Unknown Caller", phone: "+1 (555) 847-2931", time: "35m ago", recovered: false, lostReason: null },
  { id: 2, name: "Tom Reynolds", phone: "+1 (555) 203-7741", time: "2h ago", recovered: true, lostReason: null },
  { id: 3, name: "Amy Chen", phone: "+1 (555) 614-0092", time: "4h ago", recovered: false, lostReason: "too_expensive" },
];

const SEED_FOLLOWUPS = [
  { id: 1, name: "Victor Ramos", type: "Full Replacement", day: 0, status: "sent", value: "$9,200" },
  { id: 2, name: "Karen Mitchell", type: "Storm Damage", day: 2, status: "reminder_sent", value: "$2,800" },
  { id: 3, name: "James Okafor", type: "Inspection", day: 5, status: "discount_offered", value: "$300" },
  { id: 4, name: "Lisa Park", type: "Roof Leak", day: 10, status: "final_checkin", value: "$650" },
];

const SEED_LOST = [
  { id: 1, name: "Greg Santos", reason: "too_expensive", value: "$4,100", date: "May 24" },
  { id: 2, name: "Tina Marsh", reason: "later_decision", value: "$7,800", date: "May 22" },
  { id: 3, name: "Ray Ford", reason: "no_response", value: "$1,200", date: "May 20" },
  { id: 4, name: "Diane Wu", reason: "competitor", value: "$5,500", date: "May 18" },
];

const PORTFOLIO = [
  { id: 1, name: "Webb Residence", before: "🏚️", after: "🏠", type: "Storm Damage", value: "$3,200", date: "May 28" },
  { id: 2, name: "Liu Property", before: "🪣", after: "🏡", type: "Leak Repair", value: "$850", date: "May 25" },
  { id: 3, name: "Hollis Estate", before: "🏗️", after: "🏘️", type: "Full Replacement", value: "$8,400", date: "May 20" },
];

const STORM_ALERTS = [
  { city: "Houston, TX", severity: "HIGH", date: "Tomorrow", type: "Hailstorm", leads: 24 },
  { city: "Atlanta, GA", severity: "MEDIUM", date: "Jun 2", type: "Thunderstorm", leads: 11 },
  { city: "Dallas, TX", severity: "HIGH", date: "Jun 4", type: "Tornado Watch", leads: 31 },
];

const STATUS_COLOR = {
  EMERGENCY: { bg: "#ff2d2d18", border: "#ff2d2d", text: "#ff5555", dot: "#ff2d2d" },
  URGENT:    { bg: "#ff8c0018", border: "#ff8c00", text: "#ffaa44", dot: "#ff8c00" },
  STANDARD:  { bg: "#ffffff0a", border: "#444",    text: "#888",    dot: "#555"    },
};

const RAIN_DROPS = Array.from({ length: 35 }, (_, i) => ({
  id: i, left: Math.random() * 100,
  delay: Math.random() * 3, duration: 0.6 + Math.random() * 0.8,
  opacity: 0.06 + Math.random() * 0.12,
}));

const TABS = [
  { id: "dashboard",  icon: "▦",  label: "Dashboard"    },
  { id: "ai",         icon: "◎",  label: "AI Agent"     },
  { id: "qualify",    icon: "🧲", label: "Qualify"      },
  { id: "followup",   icon: "🔔", label: "Follow-Up"    },
  { id: "lost",       icon: "📊", label: "Lost Deals"   },
  { id: "storm",      icon: "⛈️", label: "Storm Alert"  },
  { id: "portfolio",  icon: "📸", label: "Portfolio"    },
  { id: "crew",       icon: "🧑‍🔧", label: "Crew"        },
  { id: "jobs",       icon: "⬡",  label: "Jobs"         },
];

// ─── HELPERS ──────────────────────────────────────────────────────────────────
function fmt(n) { return "$" + n.toLocaleString(); }

function ValueBadge({ val }) {
  const color = val >= 5000 ? "#00ff88" : val >= 1000 ? "#ffaa44" : "#4a9eff";
  return <span style={{ color, fontWeight: 700, fontSize: 14 }}>{fmt(val)}</span>;
}

function StatusPill({ status }) {
  const sc = STATUS_COLOR[status] || STATUS_COLOR.STANDARD;
  return (
    <span style={{
      fontSize: 9, padding: "2px 8px",
      border: `1px solid ${sc.border}55`, borderRadius: 20,
      color: sc.text, letterSpacing: "0.1em",
    }}>{status}</span>
  );
}

function Card({ children, style = {} }) {
  return (
    <div style={{
      background: "rgba(255,255,255,0.025)",
      border: "1px solid rgba(255,255,255,0.06)",
      borderRadius: 12, padding: "18px 20px", ...style,
    }}>{children}</div>
  );
}

function SectionTitle({ children }) {
  return <div style={{ fontSize: 11, color: "#555", letterSpacing: "0.12em", marginBottom: 14, textTransform: "uppercase" }}>{children}</div>;
}

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────
export default function RoofGuardEngine() {
  const [tab, setTab]           = useState("dashboard");
  const [messages, setMessages] = useState([
    { role: "assistant", content: "RoofGuard AI online. Roof leak, storm damage, or new installation — what's the situation?" }
  ]);
  const [input, setInput]       = useState("");
  const [loading, setLoading]   = useState(false);
  const [jobs, setJobs]         = useState(SEED_JOBS);
  const [leads, setLeads]       = useState(SEED_LEADS);
  const [followups]             = useState(SEED_FOLLOWUPS);
  const [lostDeals]             = useState(SEED_LOST);
  const [revenue, setRevenue]   = useState(34650);
  const [pulse, setPulse]       = useState(false);
  const chatRef                 = useRef(null);

  // live counter
  useEffect(() => {
    const iv = setInterval(() => {
      setPulse(p => !p);
      setRevenue(r => r + Math.floor(Math.random() * 90 + 30));
    }, 5000);
    return () => clearInterval(iv);
  }, []);

  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
  }, [messages]);

  async function sendMessage() {
    if (!input.trim() || loading) return;
    const userMsg = input.trim();
    setInput("");
    const next = [...messages, { role: "user", content: userMsg }];
    setMessages(next);
    setLoading(true);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: ANTHROPIC_SYSTEM,
          messages: next.map(m => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await res.json();
      const reply = data.content?.[0]?.text || "System busy. Call emergency line.";
      setMessages([...next, { role: "assistant", content: reply }]);

      // auto-create job from conversation
      const combined = userMsg + " " + reply;
      const isEmergency = /emergency|storm|hail|flood|leak|urgent/i.test(combined);
      const isReplacement = /replacement|replace|new roof/i.test(combined);
      const rawValue = isReplacement ? 8500 : isEmergency ? 2400 : 400;
      const newJob = {
        id: Date.now(),
        name: "New Lead",
        type: isReplacement ? "Full Replacement" : isEmergency ? "Storm Damage" : "Inspection",
        address: "Detecting...",
        status: isEmergency ? "EMERGENCY" : "STANDARD",
        rawValue,
        time: "just now",
        closed: false,
        crew: isEmergency ? "Senior" : "Junior",
        qualified: false,
        photos: 0,
      };
      setJobs(j => [newJob, ...j]);
      setRevenue(r => r + rawValue);
    } catch {
      setMessages([...next, { role: "assistant", content: "Network issue. Emergency dispatch active. Call: 1-800-ROOF-NOW" }]);
    } finally {
      setLoading(false);
    }
  }

  // ── KPI summary numbers ────────────────────────────────────────────────────
  const closedRevenue  = jobs.filter(j => j.closed).reduce((s, j) => s + j.rawValue, 0);
  const pipelineVal    = jobs.filter(j => !j.closed).reduce((s, j) => s + j.rawValue, 0);
  const convRate       = Math.round((jobs.filter(j => j.closed).length / jobs.length) * 100);
  const lostRevenue    = lostDeals.reduce((s, d) => s + parseInt(d.value.replace(/[$,]/g, "")), 0);
  const systemRevenue  = closedRevenue + 4800; // recovered leads value

  return (
    <div style={{ minHeight: "100vh", background: "#060a10", fontFamily: "'DM Mono','Fira Code',monospace", color: "#e0e4ef", overflow: "hidden", position: "relative" }}>

      {/* ── RAIN BG ── */}
      <div style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0 }}>
        {RAIN_DROPS.map(d => (
          <div key={d.id} style={{
            position: "absolute", left: `${d.left}%`, top: -20,
            width: 1, height: 55,
            background: `linear-gradient(to bottom, transparent, rgba(80,140,255,${d.opacity}))`,
            animation: `rain ${d.duration}s linear ${d.delay}s infinite`,
          }} />
        ))}
        <svg style={{ position: "absolute", bottom: 0, left: 0, width: "100%", opacity: 0.035 }} viewBox="0 0 1440 180">
          <polygon points="0,180 160,55 320,180 500,35 680,180 860,60 1040,180 1220,45 1440,180" fill="#4a7ab5" />
        </svg>
        <div style={{ position: "absolute", top: "5%", left: "20%", width: 700, height: 350, background: "radial-gradient(ellipse, rgba(255,90,0,0.035) 0%, transparent 70%)", filter: "blur(50px)" }} />
      </div>

      <style>{`
        @keyframes rain { 0%{transform:translateY(-20px);opacity:0} 10%{opacity:1} 90%{opacity:1} 100%{transform:translateY(100vh);opacity:0} }
        @keyframes pulse-red { 0%,100%{box-shadow:0 0 0 0 rgba(255,45,45,0.5)} 50%{box-shadow:0 0 0 7px rgba(255,45,45,0)} }
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0.25} }
        @keyframes slideIn { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }
        @keyframes glow { 0%,100%{text-shadow:0 0 8px rgba(0,255,136,0.4)} 50%{text-shadow:0 0 20px rgba(0,255,136,0.8)} }
        .tbtn:hover { background:rgba(255,255,255,0.05)!important; }
        .qbtn:hover { background:rgba(255,107,0,0.15)!important; border-color:rgba(255,107,0,0.4)!important; color:#ffaa66!important; }
        .rbtn:hover { background:#ff8c00!important; color:#000!important; }
        ::-webkit-scrollbar{width:3px} ::-webkit-scrollbar-thumb{background:#2a2a2a;border-radius:2px}
      `}</style>

      {/* ── HEADER ── */}
      <div style={{ position: "relative", zIndex: 10, borderBottom: "1px solid rgba(255,255,255,0.05)", padding: "14px 24px", display: "flex", alignItems: "center", justifyContent: "space-between", background: "rgba(6,10,16,0.92)", backdropFilter: "blur(14px)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 36, height: 36, background: "linear-gradient(135deg,#ff6b00,#ff2020)", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17, boxShadow: `0 0 ${pulse ? 22 : 10}px rgba(255,80,0,0.4)`, transition: "box-shadow 1.5s ease" }}>🏗️</div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, letterSpacing: "0.04em", color: "#fff" }}>RoofGuard</div>
            <div style={{ fontSize: 9, color: "#ff6b00", letterSpacing: "0.18em", textTransform: "uppercase" }}>Revenue Engine™ v2</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 18, fontWeight: 700, color: "#00ff88", animation: "glow 3s ease infinite", letterSpacing: "-0.02em" }}>{fmt(revenue)}</div>
            <div style={{ fontSize: 9, color: "#444", letterSpacing: "0.1em" }}>SYSTEM REVENUE™</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#00ff88", animation: "blink 1.5s infinite", boxShadow: "0 0 5px #00ff88" }} />
            <span style={{ fontSize: 10, color: "#00ff88", letterSpacing: "0.1em" }}>LIVE</span>
          </div>
        </div>
      </div>

      {/* ── TABS ── */}
      <div style={{ position: "relative", zIndex: 10, display: "flex", gap: 3, padding: "10px 24px", borderBottom: "1px solid rgba(255,255,255,0.04)", overflowX: "auto" }}>
        {TABS.map(t => (
          <button key={t.id} className="tbtn" onClick={() => setTab(t.id)} style={{
            padding: "6px 13px", whiteSpace: "nowrap",
            background: tab === t.id ? "rgba(255,108,0,0.12)" : "transparent",
            border: tab === t.id ? "1px solid rgba(255,108,0,0.35)" : "1px solid transparent",
            borderRadius: 6, color: tab === t.id ? "#ff8c30" : "#555",
            fontSize: 11, letterSpacing: "0.06em", cursor: "pointer", fontFamily: "inherit",
            display: "flex", alignItems: "center", gap: 5,
          }}>{t.icon} {t.label}</button>
        ))}
      </div>

      {/* ── CONTENT ── */}
      <div style={{ position: "relative", zIndex: 5, padding: "22px 24px", maxWidth: 1060, margin: "0 auto" }}>

        {/* ═══════════════════════════ DASHBOARD ══════════════════════════════ */}
        {tab === "dashboard" && (
          <div style={{ animation: "slideIn 0.3s ease" }}>

            {/* KPIs */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: 12, marginBottom: 22 }}>
              {[
                { l: "System Revenue™", v: fmt(systemRevenue), s: "AI-generated this month", c: "#00ff88", i: "💰" },
                { l: "Pipeline Value", v: fmt(pipelineVal), s: `${jobs.filter(j=>!j.closed).length} open jobs`, c: "#4a9eff", i: "⬡" },
                { l: "Conversion Rate", v: `${convRate}%`, s: "calls → booked", c: "#ff8c00", i: "🔒" },
                { l: "Lost Revenue", v: fmt(lostRevenue), s: "recoverable", c: "#ff4444", i: "📊" },
                { l: "Storm Leads Ready", v: "66", s: "3 cities triggered", c: "#bf80ff", i: "⛈️" },
              ].map((k, i) => (
                <div key={i} style={{ background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 10, padding: "15px 16px", position: "relative", overflow: "hidden" }}>
                  <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 2, background: `linear-gradient(90deg,${k.c},transparent)` }} />
                  <div style={{ fontSize: 18, marginBottom: 7 }}>{k.i}</div>
                  <div style={{ fontSize: 20, fontWeight: 700, color: k.c, letterSpacing: "-0.02em" }}>{k.v}</div>
                  <div style={{ fontSize: 10, color: "#777", marginTop: 3 }}>{k.l}</div>
                  <div style={{ fontSize: 9, color: "#444", marginTop: 1 }}>{k.s}</div>
                </div>
              ))}
            </div>

            {/* Revenue Attribution Banner */}
            <div style={{ background: "linear-gradient(135deg, rgba(0,255,136,0.06), rgba(0,255,136,0.02))", border: "1px solid rgba(0,255,136,0.15)", borderRadius: 10, padding: "14px 20px", marginBottom: 22, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#00ff88" }}>📈 Revenue Attribution Tracker™</div>
                <div style={{ fontSize: 11, color: "#666", marginTop: 3 }}>This system generated {fmt(systemRevenue)} this month — AI receptionist, lead recovery, follow-up automation combined.</div>
              </div>
              <div style={{ fontSize: 28, fontWeight: 800, color: "#00ff88", letterSpacing: "-0.03em" }}>{fmt(systemRevenue)}</div>
            </div>

            {/* Weekly Chart + Job Value Predictor side by side */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 22 }}>

              {/* Chart */}
              <Card>
                <SectionTitle>Weekly Revenue Pipeline</SectionTitle>
                <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 90 }}>
                  {[
                    { d: "Mon", v: 58, a: "$5.8k" }, { d: "Tue", v: 42, a: "$4.2k" },
                    { d: "Wed", v: 85, a: "$8.5k" }, { d: "Thu", v: 70, a: "$7.0k" },
                    { d: "Fri", v: 100, a: "$9.8k" }, { d: "Sat", v: 36, a: "$3.6k" }, { d: "Sun", v: 52, a: "$5.2k" },
                  ].map((bar, i) => (
                    <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                      <div style={{ fontSize: 8, color: "#555" }}>{bar.a}</div>
                      <div style={{ width: "100%", height: `${bar.v}%`, background: i === 4 ? "linear-gradient(to top,#ff6b00,#ff2020)" : "linear-gradient(to top,rgba(74,158,255,0.35),rgba(74,158,255,0.1))", borderRadius: "3px 3px 0 0", border: i === 4 ? "1px solid rgba(255,107,0,0.4)" : "1px solid rgba(74,158,255,0.15)" }} />
                      <div style={{ fontSize: 9, color: i === 4 ? "#ff8c30" : "#444" }}>{bar.d}</div>
                    </div>
                  ))}
                </div>
              </Card>

              {/* Job Value Predictor */}
              <Card>
                <SectionTitle>💰 Job Value Predictor™</SectionTitle>
                {[
                  { t: "Small Repair", r: "$300–$800", pct: 20, c: "#4a9eff" },
                  { t: "Storm Damage", r: "$1.5k–$4k", pct: 45, c: "#ff8c00" },
                  { t: "Full Replacement", r: "$6k–$18k", pct: 75, c: "#ff2d2d" },
                  { t: "Inspection", r: "$150–$300", pct: 10, c: "#888" },
                ].map((row, i) => (
                  <div key={i} style={{ marginBottom: 10 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <span style={{ fontSize: 11, color: "#bbb" }}>{row.t}</span>
                      <span style={{ fontSize: 11, color: row.c, fontWeight: 600 }}>{row.r}</span>
                    </div>
                    <div style={{ height: 4, background: "rgba(255,255,255,0.05)", borderRadius: 2 }}>
                      <div style={{ height: "100%", width: `${row.pct}%`, background: row.c, borderRadius: 2, transition: "width 1s ease" }} />
                    </div>
                  </div>
                ))}
              </Card>
            </div>

            {/* Recent Jobs */}
            <SectionTitle>Recent Job Activity</SectionTitle>
            <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
              {jobs.slice(0, 5).map(j => {
                const sc = STATUS_COLOR[j.status];
                return (
                  <div key={j.id} style={{ background: sc.bg, border: `1px solid ${sc.border}1a`, borderLeft: `3px solid ${sc.border}`, borderRadius: 7, padding: "11px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", animation: j.time === "just now" ? "slideIn 0.4s ease" : "none" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <div style={{ width: 7, height: 7, borderRadius: "50%", background: sc.dot, animation: j.status === "EMERGENCY" ? "pulse-red 1.5s infinite" : "none" }} />
                      <div>
                        <div style={{ fontSize: 12, color: "#ddd", fontWeight: 600 }}>{j.name}</div>
                        <div style={{ fontSize: 10, color: "#555", marginTop: 1 }}>{j.type} · {j.address}</div>
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                      <ValueBadge val={j.rawValue} />
                      <StatusPill status={j.status} />
                      <span style={{ fontSize: 10, color: j.crew === "Senior" ? "#ff8c00" : "#555" }}>{j.crew} crew</span>
                      <span style={{ fontSize: 10, color: j.photos > 0 ? "#4a9eff" : "#333" }}>📸 {j.photos}</span>
                      <span style={{ fontSize: 9, color: "#333" }}>{j.time}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ═══════════════════════════ AI AGENT ════════════════════════════════ */}
        {tab === "ai" && (
          <div style={{ animation: "slideIn 0.3s ease" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 18 }}>
              <div style={{ width: 42, height: 42, borderRadius: "50%", background: "linear-gradient(135deg,#ff6b00,#ff2020)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 19, boxShadow: `0 0 ${pulse ? 22 : 8}px rgba(255,80,0,0.45)`, transition: "box-shadow 1.5s ease" }}>🏗️</div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#fff" }}>RoofGuard AI Call Agent</div>
                <div style={{ fontSize: 10, color: "#00ff88", display: "flex", alignItems: "center", gap: 5 }}>
                  <div style={{ width: 5, height: 5, borderRadius: "50%", background: "#00ff88", animation: "blink 1.5s infinite" }} />
                  Live · Qualify + Book + Estimate Active
                </div>
              </div>
            </div>

            <div ref={chatRef} style={{ height: 340, background: "rgba(255,255,255,0.015)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 12, padding: 14, overflowY: "auto", display: "flex", flexDirection: "column", gap: 10, marginBottom: 12 }}>
              {messages.map((m, i) => (
                <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start", animation: "slideIn 0.25s ease" }}>
                  <div style={{ maxWidth: "76%", background: m.role === "user" ? "rgba(255,107,0,0.18)" : "rgba(255,255,255,0.04)", border: m.role === "user" ? "1px solid rgba(255,107,0,0.3)" : "1px solid rgba(255,255,255,0.07)", borderRadius: m.role === "user" ? "12px 12px 2px 12px" : "12px 12px 12px 2px", padding: "9px 13px", fontSize: 12, lineHeight: 1.55, color: m.role === "user" ? "#ffcc88" : "#ccc" }}>
                    {m.role === "assistant" && <div style={{ fontSize: 8, color: "#ff6b00", letterSpacing: "0.14em", marginBottom: 4 }}>◎ ROOFGUARD AI</div>}
                    {m.content}
                  </div>
                </div>
              ))}
              {loading && (
                <div style={{ display: "flex", gap: 4, padding: "7px 12px" }}>
                  {[0, 1, 2].map(i => <div key={i} style={{ width: 5, height: 5, borderRadius: "50%", background: "#ff6b00", animation: `blink 0.9s ${i * 0.18}s infinite` }} />)}
                </div>
              )}
            </div>

            <div style={{ display: "flex", gap: 8 }}>
              <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === "Enter" && sendMessage()}
                placeholder="Describe roof issue, damage type, urgency..."
                style={{ flex: 1, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.09)", borderRadius: 8, padding: "10px 14px", color: "#ddd", fontSize: 12, outline: "none", fontFamily: "inherit" }} />
              <button onClick={sendMessage} disabled={loading} style={{ padding: "10px 20px", background: loading ? "#222" : "linear-gradient(135deg,#ff6b00,#ff2020)", border: "none", borderRadius: 8, color: "#fff", fontWeight: 700, fontSize: 12, cursor: loading ? "not-allowed" : "pointer", fontFamily: "inherit" }}>
                {loading ? "..." : "SEND"}
              </button>
            </div>

            <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
              {["🚨 Emergency roof leak!", "⛈️ Storm damage", "💰 Full replacement quote", "📋 Inspection booking", "📸 Send photo estimate"].map(q => (
                <button key={q} className="qbtn" onClick={() => setInput(q)} style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 20, padding: "4px 10px", color: "#666", fontSize: 10, cursor: "pointer", fontFamily: "inherit", transition: "all 0.15s" }}>{q}</button>
              ))}
            </div>
          </div>
        )}

        {/* ═══════════════════════════ QUALIFY ═════════════════════════════════ */}
        {tab === "qualify" && (
          <div style={{ animation: "slideIn 0.3s ease" }}>
            <div style={{ background: "rgba(255,107,0,0.07)", border: "1px solid rgba(255,107,0,0.2)", borderRadius: 10, padding: "13px 18px", marginBottom: 22, display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ fontSize: 22 }}>🧲</span>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#ff8c30" }}>Lead Qualification Filter™</div>
                <div style={{ fontSize: 10, color: "#777", marginTop: 2 }}>Only serious high-ticket leads reach the owner. Junk filtered automatically.</div>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 20 }}>
              {/* Qualification Questions */}
              <Card>
                <SectionTitle>AI Qualification Questions</SectionTitle>
                {[
                  { q: "Repair or full replacement?", icon: "🔧", tags: ["Repair →$300-800", "Replacement →$6k+"] },
                  { q: "Emergency or scheduled?", icon: "⏱️", tags: ["Emergency →Priority", "Scheduled →Standard"] },
                  { q: "When did damage start?", icon: "📅", tags: ["Today →URGENT", "This week →STANDARD"] },
                  { q: "Can you describe what you see?", icon: "👁️", tags: ["Missing shingles", "Active leak", "Water stain"] },
                ].map((item, i) => (
                  <div key={i} style={{ marginBottom: 14, paddingBottom: 14, borderBottom: i < 3 ? "1px solid rgba(255,255,255,0.04)" : "none" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 7 }}>
                      <span style={{ fontSize: 14 }}>{item.icon}</span>
                      <span style={{ fontSize: 11, color: "#ccc" }}>{item.q}</span>
                    </div>
                    <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                      {item.tags.map(tag => (
                        <span key={tag} style={{ fontSize: 9, padding: "2px 7px", background: "rgba(255,140,0,0.1)", border: "1px solid rgba(255,140,0,0.2)", borderRadius: 10, color: "#ff8c00" }}>{tag}</span>
                      ))}
                    </div>
                  </div>
                ))}
              </Card>

              {/* Photo Capture Flow */}
              <Card>
                <SectionTitle>📸 Damage Photo Capture Flow™</SectionTitle>
                <div style={{ fontSize: 10, color: "#666", marginBottom: 14, lineHeight: 1.6 }}>
                  After qualification, AI sends automated SMS/WhatsApp requesting roof photos for instant estimate.
                </div>
                <div style={{ background: "rgba(74,158,255,0.07)", border: "1px solid rgba(74,158,255,0.15)", borderRadius: 8, padding: "10px 12px", marginBottom: 10 }}>
                  <div style={{ fontSize: 9, color: "#4a9eff", letterSpacing: "0.1em", marginBottom: 4 }}>AUTO SMS SENT</div>
                  <div style={{ fontSize: 11, color: "#aaa", fontStyle: "italic", lineHeight: 1.5 }}>
                    "Hi! Please send 2-3 photos of the damage for a quick estimate. Reply to this message with photos."
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
                  {["📷 Photo received", "✓ AI analyzed", "💰 Estimate ready"].map((s, i) => (
                    <div key={i} style={{ flex: 1, textAlign: "center", padding: "8px 4px", background: "rgba(0,255,136,0.05)", border: "1px solid rgba(0,255,136,0.1)", borderRadius: 7 }}>
                      <div style={{ fontSize: 11 }}>{s}</div>
                    </div>
                  ))}
                </div>
                <SectionTitle>Photo Stats This Week</SectionTitle>
                {[
                  { label: "Photos Requested", val: 18 },
                  { label: "Photos Received", val: 13 },
                  { label: "Estimates Sent", val: 13 },
                  { label: "Deals Closed from Photos", val: 9 },
                ].map((row, i) => (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", borderBottom: "1px solid rgba(255,255,255,0.03)" }}>
                    <span style={{ fontSize: 10, color: "#666" }}>{row.label}</span>
                    <span style={{ fontSize: 11, fontWeight: 600, color: "#4a9eff" }}>{row.val}</span>
                  </div>
                ))}
              </Card>
            </div>

            {/* Qualified vs Unqualified Jobs */}
            <SectionTitle>Lead Qualification Status</SectionTitle>
            <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
              {jobs.map(j => {
                const sc = STATUS_COLOR[j.status];
                return (
                  <div key={j.id} style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderLeft: `3px solid ${j.qualified ? "#00ff88" : "#ff4444"}`, borderRadius: 7, padding: "10px 15px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <span style={{ fontSize: 12 }}>{j.qualified ? "✅" : "⏳"}</span>
                      <div>
                        <div style={{ fontSize: 12, color: "#ddd" }}>{j.name} — {j.type}</div>
                        <div style={{ fontSize: 9, color: "#555", marginTop: 1 }}>{j.address}</div>
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <ValueBadge val={j.rawValue} />
                      <span style={{ fontSize: 10, color: j.qualified ? "#00ff88" : "#ff4444" }}>{j.qualified ? "QUALIFIED" : "PENDING"}</span>
                      <StatusPill status={j.status} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ═══════════════════════════ FOLLOW-UP ═══════════════════════════════ */}
        {tab === "followup" && (
          <div style={{ animation: "slideIn 0.3s ease" }}>
            <div style={{ background: "rgba(191,128,255,0.07)", border: "1px solid rgba(191,128,255,0.2)", borderRadius: 10, padding: "13px 18px", marginBottom: 22, display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ fontSize: 22 }}>🔔</span>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#bf80ff" }}>Follow-Up Automation Ladder™</div>
                <div style={{ fontSize: 10, color: "#777", marginTop: 2 }}>Roofing deals close on follow-up. Automated 10-day sequence for every lead.</div>
              </div>
            </div>

            {/* Sequence Visual */}
            <Card style={{ marginBottom: 20 }}>
              <SectionTitle>10-Day Sequence</SectionTitle>
              <div style={{ display: "flex", alignItems: "center", gap: 0 }}>
                {[
                  { day: "Day 0", action: "Instant Reply", msg: "Inspection confirmed, team notified", c: "#00ff88" },
                  { day: "Day 2", action: "Reminder", msg: "Following up on your roof concern", c: "#4a9eff" },
                  { day: "Day 5", action: "Discount", msg: "15% off if you book this week", c: "#ff8c00" },
                  { day: "Day 10", action: "Final Check", msg: "Last chance — storm season coming", c: "#ff4444" },
                ].map((step, i, arr) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", flex: 1 }}>
                    <div style={{ flex: 1, textAlign: "center" }}>
                      <div style={{ width: 34, height: 34, borderRadius: "50%", background: `${step.c}22`, border: `2px solid ${step.c}`, margin: "0 auto 6px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, color: step.c, fontWeight: 700 }}>{i + 1}</div>
                      <div style={{ fontSize: 10, color: step.c, fontWeight: 600 }}>{step.day}</div>
                      <div style={{ fontSize: 9, color: "#888", marginTop: 2 }}>{step.action}</div>
                      <div style={{ fontSize: 8, color: "#555", marginTop: 2, padding: "0 4px" }}>{step.msg}</div>
                    </div>
                    {i < arr.length - 1 && <div style={{ width: 24, height: 1, background: "rgba(255,255,255,0.1)", flexShrink: 0 }} />}
                  </div>
                ))}
              </div>
            </Card>

            {/* Active Follow-Ups */}
            <SectionTitle>Active Follow-Up Queue</SectionTitle>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {followups.map(f => {
                const stepColors = { sent: "#00ff88", reminder_sent: "#4a9eff", discount_offered: "#ff8c00", final_checkin: "#ff4444" };
                const stepLabels = { sent: "Day 0 — Sent", reminder_sent: "Day 2 — Reminder", discount_offered: "Day 5 — Discount Sent", final_checkin: "Day 10 — Final Check-In" };
                const c = stepColors[f.status];
                return (
                  <div key={f.id} style={{ background: `${c}0d`, border: `1px solid ${c}22`, borderLeft: `3px solid ${c}`, borderRadius: 8, padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <div style={{ fontSize: 12, color: "#ddd", fontWeight: 600 }}>{f.name}</div>
                      <div style={{ fontSize: 10, color: "#666", marginTop: 2 }}>{f.type}</div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: "#00ff88" }}>{f.value}</span>
                      <span style={{ fontSize: 9, color: c, padding: "2px 8px", border: `1px solid ${c}44`, borderRadius: 12 }}>{stepLabels[f.status]}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Stats */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 10, marginTop: 20 }}>
              {[
                { l: "Sequences Active", v: "12", c: "#bf80ff" },
                { l: "Responses Received", v: "7", c: "#4a9eff" },
                { l: "Deals Closed via F/U", v: "5", c: "#00ff88" },
                { l: "F/U Revenue", v: "$18,400", c: "#ff8c00" },
              ].map((s, i) => (
                <Card key={i} style={{ textAlign: "center", padding: "14px" }}>
                  <div style={{ fontSize: 20, fontWeight: 700, color: s.c }}>{s.v}</div>
                  <div style={{ fontSize: 9, color: "#555", marginTop: 3 }}>{s.l}</div>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* ═══════════════════════════ LOST DEALS ══════════════════════════════ */}
        {tab === "lost" && (
          <div style={{ animation: "slideIn 0.3s ease" }}>
            <div style={{ background: "rgba(255,45,45,0.07)", border: "1px solid rgba(255,45,45,0.2)", borderRadius: 10, padding: "13px 18px", marginBottom: 22, display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ fontSize: 22 }}>📊</span>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#ff5555" }}>Lost Deal Tracker™</div>
                <div style={{ fontSize: 10, color: "#777", marginTop: 2 }}>Understand WHY deals are lost. Fix the leak in your funnel.</div>
              </div>
            </div>

            {/* Reason Breakdown */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 20 }}>
              <Card>
                <SectionTitle>Loss Reason Breakdown</SectionTitle>
                {[
                  { r: "Too Expensive", count: 4, pct: 35, c: "#ff4444" },
                  { r: "Later Decision", count: 3, pct: 27, c: "#ff8c00" },
                  { r: "No Response", count: 3, pct: 27, c: "#555" },
                  { r: "Went to Competitor", count: 1, pct: 11, c: "#bf80ff" },
                ].map((row, i) => (
                  <div key={i} style={{ marginBottom: 12 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
                      <span style={{ fontSize: 11, color: "#bbb" }}>{row.r}</span>
                      <span style={{ fontSize: 10, color: row.c }}>{row.count} deals · {row.pct}%</span>
                    </div>
                    <div style={{ height: 5, background: "rgba(255,255,255,0.05)", borderRadius: 3 }}>
                      <div style={{ height: "100%", width: `${row.pct}%`, background: row.c, borderRadius: 3 }} />
                    </div>
                  </div>
                ))}
              </Card>

              <Card>
                <SectionTitle>Recovery Opportunities</SectionTitle>
                <div style={{ fontSize: 10, color: "#666", marginBottom: 12, lineHeight: 1.6 }}>
                  Based on loss reasons, AI suggests recovery actions:
                </div>
                {[
                  { reason: "Too Expensive", action: "Send 10% discount offer", c: "#ff8c00" },
                  { reason: "Later Decision", action: "Trigger storm alert SMS", c: "#4a9eff" },
                  { reason: "No Response", action: "Try WhatsApp outreach", c: "#bf80ff" },
                  { reason: "Competitor", action: "Send portfolio + reviews", c: "#00ff88" },
                ].map((item, i) => (
                  <div key={i} style={{ display: "flex", gap: 10, marginBottom: 10, padding: "8px 10px", background: "rgba(255,255,255,0.02)", borderRadius: 7 }}>
                    <div style={{ width: 3, background: item.c, borderRadius: 2, flexShrink: 0 }} />
                    <div>
                      <div style={{ fontSize: 10, color: "#888" }}>{item.reason}</div>
                      <div style={{ fontSize: 11, color: item.c, marginTop: 2 }}>→ {item.action}</div>
                    </div>
                  </div>
                ))}
              </Card>
            </div>

            {/* Lost Deals List */}
            <SectionTitle>Lost Deal Log</SectionTitle>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {lostDeals.map(d => {
                const reasonColors = { too_expensive: "#ff4444", later_decision: "#ff8c00", no_response: "#555", competitor: "#bf80ff" };
                const reasonLabels = { too_expensive: "Too Expensive", later_decision: "Later Decision", no_response: "No Response", competitor: "Went Competitor" };
                const c = reasonColors[d.reason];
                return (
                  <div key={d.id} style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderLeft: `3px solid ${c}`, borderRadius: 8, padding: "11px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <div style={{ fontSize: 12, color: "#ddd", fontWeight: 600 }}>{d.name}</div>
                      <div style={{ fontSize: 10, color: "#555", marginTop: 2 }}>{d.date}</div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: "#ff4444" }}>{d.value}</span>
                      <span style={{ fontSize: 9, color: c, padding: "2px 8px", border: `1px solid ${c}44`, borderRadius: 12 }}>{reasonLabels[d.reason]}</span>
                    </div>
                  </div>
                );
              })}
            </div>
            <div style={{ marginTop: 14, padding: "12px 16px", background: "rgba(255,45,45,0.05)", border: "1px solid rgba(255,45,45,0.12)", borderRadius: 8, display: "flex", justifyContent: "space-between" }}>
              <span style={{ fontSize: 11, color: "#888" }}>Total Recoverable Revenue</span>
              <span style={{ fontSize: 15, fontWeight: 700, color: "#ff4444" }}>{fmt(lostRevenue)}</span>
            </div>
          </div>
        )}

        {/* ═══════════════════════════ STORM ALERT ════════════════════════════ */}
        {tab === "storm" && (
          <div style={{ animation: "slideIn 0.3s ease" }}>
            <div style={{ background: "rgba(191,128,255,0.07)", border: "1px solid rgba(191,128,255,0.25)", borderRadius: 10, padding: "14px 18px", marginBottom: 22, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span style={{ fontSize: 24 }}>⛈️</span>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#bf80ff" }}>Seasonal Storm Trigger System™</div>
                  <div style={{ fontSize: 10, color: "#777", marginTop: 2 }}>Weather API triggers auto-outreach. Storm season = jackpot.</div>
                </div>
              </div>
              <div style={{ fontSize: 10, padding: "5px 12px", background: "rgba(191,128,255,0.15)", border: "1px solid rgba(191,128,255,0.3)", borderRadius: 20, color: "#bf80ff" }}>3 ALERTS ACTIVE</div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 22 }}>
              {STORM_ALERTS.map((alert, i) => (
                <div key={i} style={{ background: alert.severity === "HIGH" ? "rgba(255,45,45,0.06)" : "rgba(255,140,0,0.05)", border: `1px solid ${alert.severity === "HIGH" ? "rgba(255,45,45,0.2)" : "rgba(255,140,0,0.18)"}`, borderRadius: 10, padding: "16px 20px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                    <div style={{ width: 8, height: 8, borderRadius: "50%", background: alert.severity === "HIGH" ? "#ff2d2d" : "#ff8c00", animation: alert.severity === "HIGH" ? "pulse-red 1.5s infinite" : "blink 2s infinite" }} />
                    <div>
                      <div style={{ fontSize: 13, color: "#ddd", fontWeight: 600 }}>{alert.city}</div>
                      <div style={{ fontSize: 10, color: "#666", marginTop: 2 }}>{alert.type} · {alert.date}</div>
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: 18, fontWeight: 700, color: alert.severity === "HIGH" ? "#ff4444" : "#ff8c00" }}>{alert.leads}</div>
                      <div style={{ fontSize: 9, color: "#555" }}>potential leads</div>
                    </div>
                    <span style={{ fontSize: 9, padding: "3px 9px", background: alert.severity === "HIGH" ? "rgba(255,45,45,0.15)" : "rgba(255,140,0,0.12)", border: `1px solid ${alert.severity === "HIGH" ? "#ff2d2d44" : "#ff8c0044"}`, borderRadius: 20, color: alert.severity === "HIGH" ? "#ff4444" : "#ff8c00" }}>{alert.severity}</span>
                    <button style={{ padding: "6px 14px", background: "rgba(191,128,255,0.15)", border: "1px solid rgba(191,128,255,0.3)", borderRadius: 6, color: "#bf80ff", fontSize: 10, cursor: "pointer", fontFamily: "inherit" }}>SEND BLAST</button>
                  </div>
                </div>
              ))}
            </div>

            <Card>
              <SectionTitle>Auto Storm Outreach Template</SectionTitle>
              <div style={{ background: "rgba(191,128,255,0.06)", border: "1px solid rgba(191,128,255,0.15)", borderRadius: 8, padding: "12px 14px" }}>
                <div style={{ fontSize: 9, color: "#bf80ff", letterSpacing: "0.12em", marginBottom: 6 }}>SMS / WHATSAPP BLAST</div>
                <div style={{ fontSize: 11, color: "#aaa", lineHeight: 1.7, fontStyle: "italic" }}>
                  "⚠️ Storm alert in your area! Roof damage inspections available NOW. Free inspection + same-day estimate. Reply YES to book your slot before we fill up. — RoofGuard Pro"
                </div>
              </div>
              <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
                {[{ l: "Open Rate", v: "68%", c: "#00ff88" }, { l: "Response Rate", v: "34%", c: "#4a9eff" }, { l: "Avg Job Value", v: "$2,800", c: "#ff8c00" }].map((s, i) => (
                  <div key={i} style={{ flex: 1, textAlign: "center", padding: "10px", background: "rgba(255,255,255,0.02)", borderRadius: 8 }}>
                    <div style={{ fontSize: 18, fontWeight: 700, color: s.c }}>{s.v}</div>
                    <div style={{ fontSize: 9, color: "#555", marginTop: 2 }}>{s.l}</div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}

        {/* ═══════════════════════════ PORTFOLIO ═══════════════════════════════ */}
        {tab === "portfolio" && (
          <div style={{ animation: "slideIn 0.3s ease" }}>
            <div style={{ background: "rgba(74,158,255,0.07)", border: "1px solid rgba(74,158,255,0.2)", borderRadius: 10, padding: "13px 18px", marginBottom: 22, display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ fontSize: 22 }}>📸</span>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#4a9eff" }}>Before-After Portfolio Builder™</div>
                <div style={{ fontSize: 10, color: "#777", marginTop: 2 }}>AI collects photos, auto-builds trust gallery. More jobs = more portfolio = more trust.</div>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12, marginBottom: 20 }}>
              {PORTFOLIO.map((p, i) => (
                <div key={i} style={{ background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 12, overflow: "hidden" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", height: 100 }}>
                    <div style={{ background: "rgba(255,45,45,0.12)", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 4, borderRight: "1px solid rgba(255,255,255,0.05)" }}>
                      <span style={{ fontSize: 28 }}>{p.before}</span>
                      <span style={{ fontSize: 8, color: "#ff4444", letterSpacing: "0.1em" }}>BEFORE</span>
                    </div>
                    <div style={{ background: "rgba(0,255,136,0.08)", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 4 }}>
                      <span style={{ fontSize: 28 }}>{p.after}</span>
                      <span style={{ fontSize: 8, color: "#00ff88", letterSpacing: "0.1em" }}>AFTER</span>
                    </div>
                  </div>
                  <div style={{ padding: "10px 12px" }}>
                    <div style={{ fontSize: 11, color: "#ddd", fontWeight: 600 }}>{p.name}</div>
                    <div style={{ fontSize: 9, color: "#666", marginTop: 2 }}>{p.type} · {p.date}</div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#00ff88", marginTop: 5 }}>{p.value}</div>
                  </div>
                </div>
              ))}
            </div>

            <Card>
              <SectionTitle>Portfolio Stats — Trust Builder</SectionTitle>
              <div style={{ display: "flex", gap: 20 }}>
                {[
                  { l: "Projects Documented", v: "23", c: "#4a9eff" },
                  { l: "Photos Collected", v: "94", c: "#bf80ff" },
                  { l: "Profile Views from Gallery", v: "341", c: "#ff8c00" },
                  { l: "Jobs Won via Portfolio", v: "12", c: "#00ff88" },
                ].map((s, i) => (
                  <div key={i} style={{ flex: 1, textAlign: "center", padding: "12px", background: "rgba(255,255,255,0.02)", borderRadius: 8 }}>
                    <div style={{ fontSize: 22, fontWeight: 700, color: s.c }}>{s.v}</div>
                    <div style={{ fontSize: 9, color: "#555", marginTop: 3 }}>{s.l}</div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}

        {/* ═══════════════════════════ CREW ════════════════════════════════════ */}
        {tab === "crew" && (
          <div style={{ animation: "slideIn 0.3s ease" }}>
            <div style={{ background: "rgba(0,255,136,0.05)", border: "1px solid rgba(0,255,136,0.15)", borderRadius: 10, padding: "13px 18px", marginBottom: 22, display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ fontSize: 22 }}>🧑‍🔧</span>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#00ff88" }}>Crew Assignment Logic™</div>
                <div style={{ fontSize: 10, color: "#777", marginTop: 2 }}>Right crew for right job. Senior for emergency, junior for standard. Efficiency = profit.</div>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 20 }}>
              {[
                { tier: "Senior Crew", icon: "👷", jobs: ["Storm Damage", "Full Replacement", "Emergency Leak"], color: "#ff8c00", active: 2, available: 1 },
                { tier: "Mid Crew", icon: "🪜", jobs: ["Leak Repair", "Partial Replacement", "Urgent Inspection"], color: "#4a9eff", active: 1, available: 2 },
                { tier: "Junior Crew", icon: "🔧", jobs: ["Standard Inspection", "Minor Repair", "Quote Visit"], color: "#00ff88", active: 0, available: 3 },
              ].map((crew, i) => (
                <Card key={i}>
                  <div style={{ textAlign: "center", marginBottom: 12 }}>
                    <div style={{ fontSize: 26 }}>{crew.icon}</div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: crew.color, marginTop: 6 }}>{crew.tier}</div>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
                    <div style={{ textAlign: "center" }}>
                      <div style={{ fontSize: 20, fontWeight: 700, color: "#ff4444" }}>{crew.active}</div>
                      <div style={{ fontSize: 8, color: "#555" }}>ON JOB</div>
                    </div>
                    <div style={{ textAlign: "center" }}>
                      <div style={{ fontSize: 20, fontWeight: 700, color: "#00ff88" }}>{crew.available}</div>
                      <div style={{ fontSize: 8, color: "#555" }}>AVAILABLE</div>
                    </div>
                  </div>
                  <div style={{ borderTop: "1px solid rgba(255,255,255,0.05)", paddingTop: 10 }}>
                    {crew.jobs.map(j => (
                      <div key={j} style={{ fontSize: 9, color: "#666", marginBottom: 4, display: "flex", alignItems: "center", gap: 5 }}>
                        <div style={{ width: 3, height: 3, borderRadius: "50%", background: crew.color }} />
                        {j}
                      </div>
                    ))}
                  </div>
                </Card>
              ))}
            </div>

            <SectionTitle>AI Crew Assignment — Today's Jobs</SectionTitle>
            <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
              {jobs.map(j => (
                <div key={j.id} style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 8, padding: "11px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <div style={{ fontSize: 12, color: "#ddd", fontWeight: 600 }}>{j.name} — {j.type}</div>
                    <div style={{ fontSize: 9, color: "#555", marginTop: 1 }}>{j.address}</div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <ValueBadge val={j.rawValue} />
                    <span style={{ fontSize: 10, color: j.crew === "Senior" ? "#ff8c00" : j.crew === "Mid" ? "#4a9eff" : "#00ff88", padding: "2px 9px", border: `1px solid ${j.crew === "Senior" ? "#ff8c0044" : j.crew === "Mid" ? "#4a9eff44" : "#00ff8844"}`, borderRadius: 12 }}>
                      {j.crew} Crew
                    </span>
                    <StatusPill status={j.status} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ═══════════════════════════ JOBS ════════════════════════════════════ */}
        {tab === "jobs" && (
          <div style={{ animation: "slideIn 0.3s ease" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <SectionTitle>All Jobs — {jobs.length} Total</SectionTitle>
              <div style={{ fontSize: 12, color: "#555" }}>Pipeline: <span style={{ color: "#4a9eff", fontWeight: 600 }}>{fmt(pipelineVal)}</span> · Closed: <span style={{ color: "#00ff88", fontWeight: 600 }}>{fmt(closedRevenue)}</span></div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {jobs.map(j => {
                const sc = STATUS_COLOR[j.status];
                return (
                  <div key={j.id} style={{ background: sc.bg, border: `1px solid ${sc.border}18`, borderLeft: `3px solid ${sc.border}`, borderRadius: 8, padding: "13px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", animation: j.time === "just now" ? "slideIn 0.4s ease" : "none" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <div style={{ width: 7, height: 7, borderRadius: "50%", background: sc.dot, animation: j.status === "EMERGENCY" ? "pulse-red 1.5s infinite" : "none" }} />
                      <div>
                        <div style={{ fontSize: 12, color: "#ddd", fontWeight: 600 }}>{j.name}</div>
                        <div style={{ fontSize: 10, color: "#555", marginTop: 2 }}>{j.type} · {j.address}</div>
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <ValueBadge val={j.rawValue} />
                      <StatusPill status={j.status} />
                      <span style={{ fontSize: 9, color: j.crew === "Senior" ? "#ff8c00" : "#555" }}>{j.crew}</span>
                      <span style={{ fontSize: 9, color: j.photos > 0 ? "#4a9eff" : "#333" }}>📸{j.photos}</span>
                      <span style={{ fontSize: 9, padding: "2px 8px", background: j.closed ? "rgba(0,255,136,0.08)" : "rgba(255,140,0,0.08)", border: `1px solid ${j.closed ? "rgba(0,255,136,0.25)" : "rgba(255,140,0,0.25)"}`, borderRadius: 10, color: j.closed ? "#00ff88" : "#ff8c00" }}>
                        {j.closed ? "CLOSED" : "OPEN"}
                      </span>
                      <span style={{ fontSize: 9, color: "#333" }}>{j.time}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ marginTop: 16, padding: "14px 18px", background: "rgba(0,255,136,0.04)", border: "1px solid rgba(0,255,136,0.1)", borderRadius: 10, display: "flex", justifyContent: "space-between" }}>
              <span style={{ fontSize: 11, color: "#00ff88" }}>📈 Total Revenue Attribution (System Generated)</span>
              <span style={{ fontSize: 18, fontWeight: 700, color: "#00ff88" }}>{fmt(systemRevenue)}</span>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
