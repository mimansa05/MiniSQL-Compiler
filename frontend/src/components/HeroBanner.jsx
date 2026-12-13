import React, { useState } from "react";
import {
  Search,
  Bell,
  ChevronDown,
  Code2,
  FlaskConical,
  Play,
  ArrowRight,
  Menu,
  CheckCircle2,
  AlertTriangle,
  XCircle,
} from "lucide-react";

const HERO_PHASES = [
  { num: 1, name: "Lexer", out: "Tokens", key: "LEXICAL" },
  { num: 2, name: "Parser", out: "AST", key: "SYNTAX" },
  { num: 3, name: "Semantic", out: "Symbols", key: "SEMANTIC" },
  { num: 4, name: "TAC Gen", out: "3-Addr", key: "TAC" },
  { num: 5, name: "Optimizer", out: "Fold/DCE", key: "OPT" },
  { num: 6, name: "Target", out: "Stack VM", key: "TARGET" },
];

/** Top sky-blue editorial hero banner with integrated controls and live 6-phase pipeline preview. */
export function HeroBanner({
  searchQuery,
  onSearchChange,
  onNavigate,
  onRunAllTests,
  runningTests,
  onStartSimulation,
  compiled,
  health,
  onToggleMobileMenu,
}) {
  const [showNotif, setShowNotif] = useState(false);

  const errorCount = compiled?.errors?.length || 0;
  const optCount = compiled?.optimizationLog?.length || 0;
  const reached = new Set(compiled?.phasesReached || []);
  const failedPhase = compiled?.failedPhase;

  return (
    <section className="hero-banner">
      <div className="hero-topbar">
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <button
            type="button"
            className="icon-circle-btn mobile-menu-btn"
            onClick={onToggleMobileMenu}
            aria-label="Open menu"
          >
            <Menu size={18} />
          </button>
          <span className="hero-doodle-tag">
            <span>MINISQL STUDIO</span>
            <svg width="20" height="16" viewBox="0 0 20 16" fill="none" aria-hidden="true">
              <path
                d="M2 12 C6 5, 11 4, 17 8 M13 4 L18 8 L13 11"
                stroke="#0F172A"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </div>

        <div className="hero-controls">
          <label className="search-pill">
            <Search size={15} color="#64748B" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search tokens, symbols, tests..."
              aria-label="Search compiler artifacts"
            />
          </label>

          <div style={{ position: "relative" }}>
            <button
              type="button"
              className="icon-circle-btn"
              onClick={() => setShowNotif((prev) => !prev)}
              aria-label="Compiler notifications"
            >
              <Bell size={16} />
              {(errorCount > 0 || optCount > 0) && <span className="notif-dot" />}
            </button>

            {showNotif && (
              <div className="popover-panel">
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: "8px",
                  }}
                >
                  <strong style={{ fontSize: "13px" }}>Compiler Feed</strong>
                  <span className={`pill ${compiled?.succeeded ? "pill-green" : "pill-rose"}`}>
                    {compiled?.succeeded ? "Succeeded" : compiled?.failedPhase || "Ready"}
                  </span>
                </div>
                {errorCount > 0 ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    {compiled.errors.slice(0, 4).map((err, i) => (
                      <div
                        key={i}
                        style={{
                          display: "flex",
                          gap: "8px",
                          padding: "7px",
                          borderRadius: "10px",
                          background: "#FEF2F2",
                          fontSize: "12px",
                          color: "#991B1B",
                        }}
                      >
                        <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                        <span>{err.raw}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div
                    style={{
                      display: "flex",
                      gap: "8px",
                      padding: "8px",
                      borderRadius: "10px",
                      background: "#F0FDF4",
                      fontSize: "12px",
                      color: "#166534",
                    }}
                  >
                    <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                    <span>
                      All 6 phases completed in {compiled?.durationMs ?? 0} ms with {optCount} optimization(s).
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            className="profile-pill"
            onClick={() => onNavigate("spec")}
            title="Java backend connected without modifications"
          >
            <span className="profile-avatar">
              {health?.staticFallback ? "JS" : "JVM"}
            </span>
            <span>{health?.backend ? (health.staticFallback ? "Browser Engine" : "Java Backend") : "Checking..."}</span>
            <ChevronDown size={14} color="#64748B" />
          </button>
        </div>
      </div>

      <div className="hero-body">
        <div>
          <h1 className="hero-headline">Complete control of your MiniSQL pipeline.</h1>
          <p className="hero-subcopy">
            Simulate all six compiler design phases step-by-step on real SQL statements — from Lexer
            tokens to AST, Symbol Table, TAC, Optimizer, and Stack Target Code.
          </p>

          <div className="hero-cta-row">
            <button type="button" className="hero-pill-btn" onClick={onStartSimulation}>
              <Play size={15} color="#1E3A5F" />
              <span>Simulate 6 Phases</span>
              <ArrowRight size={15} color="#475569" />
            </button>

            <button type="button" className="hero-pill-btn" onClick={() => onNavigate("studio")}>
              <Code2 size={16} color="#1E3A5F" />
              <span>Open SQL Studio</span>
              <ArrowRight size={15} color="#475569" />
            </button>

            <button
              type="button"
              className="hero-pill-btn"
              onClick={onRunAllTests}
              disabled={runningTests}
            >
              <FlaskConical size={16} color="#1E3A5F" />
              <span>{runningTests ? "Running 15 Tests..." : "Run Test Suite"}</span>
              <ArrowRight size={15} color="#475569" />
            </button>
          </div>
        </div>

        {/* Clean 6-Phase Pipeline Preview Card */}
        <div className="hero-pipeline-card">
          <div className="hero-pipeline-head">
            <span>6-Phase Compiler Architecture</span>
            <span className={`pill ${compiled?.succeeded ? "pill-green" : "pill-rose"}`}>
              {compiled?.succeeded ? "6 / 6 Passed" : `Halted @ ${failedPhase || "..."}`}
            </span>
          </div>
          <div className="hero-pipeline-grid">
            {HERO_PHASES.map((p) => {
              const isFailed = failedPhase === p.key;
              const isDone = !isFailed && reached.has(p.num);
              return (
                <div
                  key={p.num}
                  className={`hero-phase-chip ${isFailed ? "failed" : isDone ? "done" : "gated"}`}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span className="hero-phase-num">P{p.num}</span>
                    {isFailed ? (
                      <XCircle size={13} color="#C22B2B" />
                    ) : isDone ? (
                      <CheckCircle2 size={13} color="#157F4B" />
                    ) : (
                      <span className="hero-phase-dot" />
                    )}
                  </div>
                  <div className="hero-phase-name">{p.name}</div>
                  <div className="hero-phase-out">{p.out}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
