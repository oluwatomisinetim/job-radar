import React, { useState, useMemo, useCallback } from "react";
import {
  Search,
  MapPin,
  ExternalLink,
  Sparkles,
  Loader2,
  RefreshCw,
  Briefcase,
  Globe2,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Gauge,
} from "lucide-react";

const CATEGORIES = [
  { id: "all", label: "All" },
  { id: "marketing", label: "Marketing", keywords: ["marketing", "ads", "seo", "social media", "growth", "ppc", "advertising", "brand", "pinterest", "meta ads", "google ads"] },
  { id: "design", label: "Design", keywords: ["design", "ui", "ux", "graphic", "figma", "creative", "illustrator", "photoshop"] },
  { id: "dev", label: "Dev / Tech", keywords: ["developer", "engineer", "software", "frontend", "backend", "full stack", "fullstack", "python", "javascript", "react", "data"] },
  { id: "freelance", label: "Freelance / Gig", keywords: ["freelance", "contract", "gig", "part-time", "part time", "project-based"] },
];

const DEFAULT_RESUME = `Joshua Oluwatosin Etim — Digital Marketing Specialist & Founder, Joedi Digitals (AI-powered marketing agency: Meta/Facebook Ads, Google Ads, UI/UX, Graphics Design).

Current: Digital Marketing Coordinator, Modus Digital (Jan 2025–present) — build & optimize Meta and Google Ads campaigns for clothing brands and local service businesses, manage Pinterest performance, produce client-facing performance reports.

Certifications: Google AI-Powered Performance Ads, Google Ads Search Certification, Meta Social Media Marketing Professional Certificate (Coursera).

Core skills: Facebook/Meta Ads, Google Ads, Instagram Advertising, Social Media Marketing, Pinterest Marketing, Google Sheets reporting, UI/UX & Graphics Design, AutoCAD, Microsoft Office.

Background: 6+ years in civil engineering site supervision before transitioning into digital marketing & entrepreneurship. Strong analytical skills, fast learner, comfortable working independently and remotely.

Looking for: remote / freelance / contract roles in digital marketing, paid media (Meta & Google Ads), social media management, or digital agency support — open to clients and teams worldwide.`;

function timeAgo(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isNaN(d)) return "";
  const days = Math.floor((Date.now() - d.getTime()) / 86400000);
  if (days <= 0) return "today";
  if (days === 1) return "1 day ago";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return `${months} mo ago`;
}

async function fetchRemoteOk() {
  const res = await fetch("https://remoteok.com/api");
  if (!res.ok) throw new Error("RemoteOK request failed");
  const data = await res.json();
  return data
    .filter((j) => j && j.id && j.position)
    .map((j) => ({
      id: `remoteok-${j.id}`,
      title: j.position,
      company: j.company,
      location: j.location || "Remote",
      tags: j.tags || [],
      description: (j.description || "").replace(/<[^>]+>/g, " ").slice(0, 1200),
      url: j.url || `https://remoteok.com/remote-jobs/${j.id}`,
      date: j.date,
      salary: j.salary_min && j.salary_max ? `$${j.salary_min} – $${j.salary_max}` : null,
      source: "RemoteOK",
    }));
}

async function fetchArbeitnow() {
  const res = await fetch("https://www.arbeitnow.com/api/job-board-api");
  if (!res.ok) throw new Error("Arbeitnow request failed");
  const data = await res.json();
  return (data.data || []).map((j) => ({
    id: `arbeitnow-${j.slug}`,
    title: j.title,
    company: j.company_name,
    location: j.remote ? "Remote" : j.location || "—",
    tags: j.tags || j.job_types || [],
    description: (j.description || "").replace(/<[^>]+>/g, " ").slice(0, 1200),
    url: j.url,
    date: j.created_at ? new Date(j.created_at * 1000).toISOString() : null,
    salary: null,
    source: "Arbeitnow",
  }));
}

export default function App() {
  const [resume, setResume] = useState(DEFAULT_RESUME);
  const [showResume, setShowResume] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [loadedOnce, setLoadedOnce] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const [ai, setAi] = useState({});

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    const results = await Promise.allSettled([fetchRemoteOk(), fetchArbeitnow()]);
    let combined = [];
    let failures = 0;
    results.forEach((r) => {
      if (r.status === "fulfilled") combined = combined.concat(r.value);
      else failures += 1;
    });
    combined.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
    setJobs(combined);
    setLoadedOnce(true);
    setLoading(false);
    if (failures === results.length) {
      setError("Couldn't reach any job sources right now. Try again in a moment.");
    } else if (failures > 0) {
      setError("One job source didn't respond — showing results from the ones that did.");
    }
  }, []);

  const filtered = useMemo(() => {
    const cat = CATEGORIES.find((c) => c.id === category);
    const q = query.trim().toLowerCase();
    return jobs.filter((j) => {
      const haystack = `${j.title} ${j.company} ${(j.tags || []).join(" ")} ${j.description}`.toLowerCase();
      const matchesQuery = !q || haystack.includes(q);
      const matchesCategory = category === "all" || (cat.keywords || []).some((k) => haystack.includes(k));
      return matchesQuery && matchesCategory;
    });
  }, [jobs, query, category]);

  const runAi = useCallback(
    async (job) => {
      setAi((prev) => ({ ...prev, [job.id]: { loading: true, error: null } }));
      try {
        const response = await fetch("/api/cover-note", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ resume, job }),
        });
        if (!response.ok) {
          const errBody = await response.json().catch(() => ({}));
          throw new Error(errBody.error || "Request failed");
        }
        const parsed = await response.json();
        setAi((prev) => ({ ...prev, [job.id]: { loading: false, error: null, ...parsed } }));
      } catch (e) {
        setAi((prev) => ({ ...prev, [job.id]: { loading: false, error: e.message || "AI request failed. Try again." } }));
      }
    },
    [resume]
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold uppercase tracking-widest mb-1">
              <Gauge size={14} />
              Job Radar
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-50">
              Remote &amp; freelance roles, ranked against your profile
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Marketing · Design · Dev · Freelance — pulled live, scored against your resume, drafts a cover note. You review and apply yourself.
            </p>
          </div>
        </div>

        {/* Resume panel */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl mb-6">
          <button
            onClick={() => setShowResume((s) => !s)}
            className="w-full flex items-center justify-between px-4 py-3 text-left"
          >
            <span className="text-sm font-medium text-slate-200">Your profile (used for matching &amp; cover notes)</span>
            {showResume ? <ChevronUp size={18} className="text-slate-400" /> : <ChevronDown size={18} className="text-slate-400" />}
          </button>
          {showResume && (
            <div className="px-4 pb-4">
              <textarea
                value={resume}
                onChange={(e) => setResume(e.target.value)}
                rows={8}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-sm text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <p className="text-xs text-slate-500 mt-2">Edit this any time — it's only kept in this session, never saved or sent anywhere except to Claude when you request a match.</p>
            </div>
          )}
        </div>

        {/* Search & filters */}
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="relative flex-1">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, company, skill..."
              className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-10 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <button
            onClick={loadJobs}
            disabled={loading}
            className="flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-semibold rounded-lg px-4 py-2.5 text-sm transition"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
            {loadedOnce ? "Refresh jobs" : "Search jobs"}
          </button>
        </div>

        <div className="flex flex-wrap gap-2 mb-6">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setCategory(c.id)}
              className={`text-xs font-medium px-3 py-1.5 rounded-full border transition ${
                category === c.id
                  ? "bg-amber-500 border-amber-500 text-slate-950"
                  : "bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="flex items-start gap-2 bg-rose-950/40 border border-rose-900 text-rose-300 text-sm rounded-lg px-3 py-2 mb-4">
            <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!loadedOnce && !loading && (
          <div className="text-center py-16 text-slate-500">
            <Briefcase size={32} className="mx-auto mb-3 opacity-50" />
            <p className="text-sm">Hit "Search jobs" to pull live listings.</p>
          </div>
        )}

        {loading && (
          <div className="text-center py-16 text-slate-500">
            <Loader2 size={28} className="mx-auto mb-3 animate-spin" />
            <p className="text-sm">Pulling fresh listings...</p>
          </div>
        )}

        {/* Results */}
        <div className="space-y-3">
          {!loading &&
            loadedOnce &&
            filtered.length === 0 && (
              <p className="text-center text-slate-500 text-sm py-10">No matches. Try a different keyword or category.</p>
            )}

          {filtered.map((job) => {
            const isOpen = expanded === job.id;
            const aiState = ai[job.id];
            return (
              <div key={job.id} className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-slate-100 truncate">{job.title}</h3>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 mt-1">
                        <span className="font-medium text-slate-300">{job.company}</span>
                        <span className="flex items-center gap-1"><MapPin size={12} />{job.location}</span>
                        <span className="flex items-center gap-1"><Globe2 size={12} />{job.source}</span>
                        {job.date && <span>{timeAgo(job.date)}</span>}
                        {job.salary && <span className="text-emerald-400">{job.salary}</span>}
                      </div>
                    </div>
                    <a
                      href={job.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-shrink-0 flex items-center gap-1 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg px-3 py-1.5 transition"
                    >
                      View <ExternalLink size={12} />
                    </a>
                  </div>

                  {job.tags && job.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {job.tags.slice(0, 6).map((t, i) => (
                        <span key={i} className="text-[11px] bg-slate-800 text-slate-400 rounded px-2 py-0.5">
                          {t}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-3 flex items-center gap-2">
                    <button
                      onClick={() => {
                        setExpanded(isOpen ? null : job.id);
                        if (!aiState) runAi(job);
                      }}
                      className="flex items-center gap-1.5 text-xs font-semibold text-amber-400 hover:text-amber-300"
                    >
                      <Sparkles size={14} />
                      {isOpen ? "Hide AI match & cover note" : "AI match & cover note"}
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="border-t border-slate-800 bg-slate-950/60 p-4">
                    {aiState?.loading && (
                      <div className="flex items-center gap-2 text-sm text-slate-400">
                        <Loader2 size={14} className="animate-spin" /> Scoring fit and drafting a note...
                      </div>
                    )}
                    {aiState?.error && <p className="text-sm text-rose-400">{aiState.error}</p>}
                    {aiState && !aiState.loading && !aiState.error && (
                      <div className="space-y-3">
                        {aiState.match_score !== null && aiState.match_score !== undefined && (
                          <div className="flex items-center gap-3">
                            <div className="text-2xl font-bold text-amber-400">{aiState.match_score}%</div>
                            <p className="text-sm text-slate-400">{aiState.why}</p>
                          </div>
                        )}
                        <div>
                          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1.5">Draft cover note</p>
                          <textarea
                            readOnly
                            value={aiState.cover_note || ""}
                            rows={6}
                            className="w-full bg-slate-900 border border-slate-800 rounded-lg p-3 text-sm text-slate-200 focus:outline-none"
                          />
                          <p className="text-xs text-slate-500 mt-1.5">Copy, personalize as needed, and apply directly on the original site.</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <p className="text-center text-xs text-slate-600 mt-10">
          Sources: RemoteOK, Arbeitnow. You always apply yourself, directly on the original posting.
        </p>
      </div>
    </div>
  );
}
