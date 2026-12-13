import React, { useEffect, useMemo, useState } from "react";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Layers,
  ScanText,
  GitFork,
  Table2,
  Zap,
  Cpu,
  Eye,
  ArrowRight,
} from "lucide-react";

export const SIMULATION_STATEMENTS = [
  {
    id: "sim-select-fold",
    label: "SELECT + Constant Folding",
    tag: "Valid · Opt",
    sql: `CREATE TABLE Students (id INT, name TEXT, marks INT);
SELECT name, marks FROM Students WHERE marks > 40 + 40;`,
  },
  {
    id: "sim-insert-widen",
    label: "CREATE + INSERT (INT→FLOAT)",
    tag: "Valid",
    sql: `CREATE TABLE Students (id INT, name TEXT, gpa FLOAT, active BOOLEAN);
INSERT INTO Students VALUES (1, 'Aman', 9, TRUE);`,
  },
  {
    id: "sim-update-opt",
    label: "UPDATE + Algebraic Opt",
    tag: "Valid · Opt",
    sql: `CREATE TABLE Products (id INT, price FLOAT, stock INT);
UPDATE Products SET price = price + 0 WHERE stock * 1 >= (2 + 3) * 4;`,
  },
  {
    id: "sim-delete",
    label: "DELETE WHERE",
    tag: "Valid",
    sql: `CREATE TABLE Students (id INT, active BOOLEAN);
DELETE FROM Students WHERE active = FALSE;`,
  },
  {
    id: "sim-semantic-err",
    label: "Undeclared Column (Gating)",
    tag: "Semantic Err",
    sql: `CREATE TABLE Students (id INT, name TEXT);
SELECT age FROM Students;`,
  },
  {
    id: "sim-syntax-err",
    label: "Missing Data Type",
    tag: "Syntax Err",
    sql: `CREATE TABLE Teachers (id INT, name);
SELECT id FROM Teachers;`,
  },
];

const PHASE_META = [
  { num: 1, key: "LEXICAL", title: "1. Lexical Analysis", sub: "Source → Tokens", icon: ScanText },
  { num: 2, key: "SYNTAX", title: "2. Syntax Analysis", sub: "Tokens → AST", icon: GitFork },
  { num: 3, key: "SEMANTIC", title: "3. Semantic Analysis", sub: "AST → Symbol Table", icon: Table2 },
  { num: 4, key: "TAC", title: "4. Intermediate Code", sub: "AST → 3-Address Code", icon: Layers },
  { num: 5, key: "OPT", title: "5. Code Optimization", sub: "TAC → Optimized TAC", icon: Zap },
  { num: 6, key: "TARGET", title: "6. Target Codegen", sub: "TAC → Stack Machine", icon: Cpu },
];

const FAILED_PHASE_TO_NUM = {
  LEXICAL: 1,
  SYNTAX: 2,
  SEMANTIC: 3,
};

/**
 * Interactive 6-Phase Compiler Simulation showing how a specific SQL statement
 * transforms through Lexer, Parser, Semantic Analyzer, TAC, Optimizer, and Target Code.
 */
export function CompilerSimulator({
  source,
  onChangeSource,
  onCompile,
  compiled,
  compiling,
  externalTriggerCount,
}) {
  // activeStep: 1..6 during step-by-step playback, or 6 with showAll=true
  const [activeStep, setActiveStep] = useState(6);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedScenarioId, setSelectedScenarioId] = useState("sim-select-fold");

  const failedNum = compiled?.failedPhase ? FAILED_PHASE_TO_NUM[compiled.failedPhase] || 3 : null;
  const maxReachablePhase = failedNum || 6;

  // Trigger a fresh step-by-step animation when user clicks "Simulate 6 Phases" in hero
  useEffect(() => {
    if (externalTriggerCount > 0) {
      setActiveStep(1);
      setIsPlaying(true);
    }
  }, [externalTriggerCount]);

  // Clamp active step if compilation halted earlier
  useEffect(() => {
    if (activeStep > maxReachablePhase) {
      setActiveStep(maxReachablePhase);
    }
  }, [maxReachablePhase, activeStep]);

  // Auto-advance timer when playing
  useEffect(() => {
    if (!isPlaying) return undefined;
    if (activeStep >= maxReachablePhase) {
      setIsPlaying(false);
      return undefined;
    }
    const timer = setTimeout(() => {
      setActiveStep((prev) => Math.min(maxReachablePhase, prev + 1));
    }, 950);
    return () => clearTimeout(timer);
  }, [isPlaying, activeStep, maxReachablePhase]);

  const handleSelectScenario = async (scenario) => {
    setSelectedScenarioId(scenario.id);
    onChangeSource(scenario.sql);
    setActiveStep(1);
    await onCompile(scenario.sql);
    setIsPlaying(true);
  };

  const handleCompileAndSimulate = async () => {
    setSelectedScenarioId("custom");
    setActiveStep(1);
    await onCompile(source);
    setIsPlaying(true);
  };

  const phaseStatuses = useMemo(() => {
    return PHASE_META.map((p) => {
      const isFailed = failedNum === p.num;
      const isGated = failedNum !== null && p.num > failedNum;
      const isRevealed = p.num <= activeStep && !isGated;
      const isCurrent = p.num === activeStep;
      return {
        ...p,
        isFailed,
        isGated,
        isRevealed,
        isCurrent,
      };
    });
  }, [failedNum, activeStep]);

  return (
    <section className="bento-card simulator-card" id="compiler-simulator">
      <div className="card-header" style={{ marginBottom: "10px", flexWrap: "wrap" }}>
        <div className="card-title-group">
          <div className="card-title-icon" style={{ background: "#DCEFFA", color: "#0F3D6E" }}>
            <Layers size={16} />
          </div>
          <div>
            <h2 className="card-title">6-Phase Compiler Design Simulation</h2>
            <div className="card-subtitle">
              Pick a SQL statement or write your own, then step through each compiler phase live
            </div>
          </div>
        </div>

        {/* Simulation Playback Controls */}
        <div className="sim-controls">
          <button
            type="button"
            className="soft-btn"
            onClick={() => {
              setIsPlaying(false);
              setActiveStep(1);
            }}
            title="Reset to Phase 1"
          >
            <RotateCcw size={13} />
            <span>Reset</span>
          </button>

          <button
            type="button"
            className="soft-btn"
            onClick={() => {
              setIsPlaying(false);
              setActiveStep((s) => Math.max(1, s - 1));
            }}
            disabled={activeStep <= 1}
            aria-label="Previous phase"
          >
            <SkipBack size={13} />
          </button>

          <button
            type="button"
            className="primary-btn"
            onClick={() => {
              if (activeStep >= maxReachablePhase) {
                setActiveStep(1);
                setIsPlaying(true);
              } else {
                setIsPlaying((p) => !p);
              }
            }}
          >
            {isPlaying ? <Pause size={14} /> : <Play size={14} />}
            <span>{isPlaying ? "Pause" : activeStep >= maxReachablePhase ? "Replay" : "Play"}</span>
          </button>

          <button
            type="button"
            className="soft-btn"
            onClick={() => {
              setIsPlaying(false);
              setActiveStep((s) => Math.min(maxReachablePhase, s + 1));
            }}
            disabled={activeStep >= maxReachablePhase}
            aria-label="Next phase"
          >
            <SkipForward size={13} />
          </button>

          <button
            type="button"
            className="soft-btn"
            onClick={() => {
              setIsPlaying(false);
              setActiveStep(maxReachablePhase);
            }}
          >
            <Eye size={13} />
            <span>Show All</span>
          </button>
        </div>
      </div>

      {/* Statement Scenario Selector + Inline Editable SQL */}
      <div className="sim-sql-box">
        <div className="sim-scenario-row">
          <span className="quick-bar-label">SQL Statements:</span>
          {SIMULATION_STATEMENTS.map((sc) => {
            const isErr = sc.tag.includes("Err");
            const active = selectedScenarioId === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                className={`preset-chip ${isErr ? "error-chip" : ""} ${active ? "active" : ""}`}
                onClick={() => handleSelectScenario(sc)}
              >
                {sc.label}
              </button>
            );
          })}
        </div>

        <div className="sim-input-row">
          <textarea
            className="sim-sql-textarea"
            rows={2}
            value={source}
            onChange={(e) => {
              setSelectedScenarioId("custom");
              onChangeSource(e.target.value);
            }}
            spellCheck={false}
            aria-label="SQL statement to simulate"
          />
          <button
            type="button"
            className="primary-btn"
            onClick={handleCompileAndSimulate}
            disabled={compiling}
            style={{ alignSelf: "stretch", borderRadius: "12px" }}
          >
            <Play size={14} />
            <span>{compiling ? "Running..." : "Compile & Simulate"}</span>
          </button>
        </div>
      </div>

      {/* Horizontal 6-Phase Stepper Bar */}
      <div className="sim-stepper" role="tablist" aria-label="Compiler phases">
        {phaseStatuses.map((p, idx) => {
          const Icon = p.icon;
          const stateClass = p.isFailed
            ? "failed"
            : p.isGated
              ? "gated"
              : p.isCurrent
                ? "current"
                : p.isRevealed
                  ? "done"
                  : "pending";
          return (
            <React.Fragment key={p.num}>
              <button
                type="button"
                className={`sim-step-node ${stateClass}`}
                onClick={() => {
                  if (!p.isGated) {
                    setIsPlaying(false);
                    setActiveStep(p.num);
                  }
                }}
              >
                <div className="sim-step-top">
                  <span className="sim-step-badge">
                    <Icon size={13} />
                  </span>
                  {p.isFailed ? (
                    <XCircle size={14} color="#C22B2B" />
                  ) : p.isRevealed ? (
                    <CheckCircle2 size={14} color="#157F4B" />
                  ) : (
                    <span className="sim-step-num">P{p.num}</span>
                  )}
                </div>
                <div className="sim-step-title">{p.title}</div>
                <div className="sim-step-sub">{p.sub}</div>
              </button>
              {idx < phaseStatuses.length - 1 && (
                <ArrowRight size={15} className="sim-step-arrow" aria-hidden="true" />
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* 6 Phase Transformation Cards */}
      <div className="sim-phases-grid">
        {/* Phase 1: Lexer */}
        <PhaseCard meta={phaseStatuses[0]} onFocus={() => setActiveStep(1)}>
          {phaseStatuses[0].isFailed ? (
            <ErrorBox errors={compiled?.errors} />
          ) : phaseStatuses[0].isRevealed ? (
            <div className="sim-token-wrap">
              {(compiled?.tokens || [])
                .filter((t) => t.type !== "EOF")
                .slice(0, 28)
                .map((tok, i) => (
                  <span key={i} className="sim-token-pill" title={`Line ${tok.line}:${tok.column}`}>
                    <span className="sim-token-type">{tok.type}</span>
                    <span className="sim-token-lex">{tok.lexeme}</span>
                  </span>
                ))}
              {(compiled?.tokens?.length || 0) > 29 && (
                <span className="pill pill-slate">+{compiled.tokens.length - 29} more</span>
              )}
            </div>
          ) : (
            <WaitingBox text="Step to Phase 1 to tokenize SQL input" />
          )}
        </PhaseCard>

        {/* Phase 2: Parser AST */}
        <PhaseCard meta={phaseStatuses[1]} onFocus={() => setActiveStep(2)}>
          {phaseStatuses[1].isFailed ? (
            <ErrorBox errors={compiled?.errors} />
          ) : phaseStatuses[1].isGated ? (
            <GatedBox phase="Lexical Analysis" />
          ) : phaseStatuses[1].isRevealed ? (
            <pre className="sim-mini-code">
              {(compiled?.astLines || []).slice(0, 14).join("\n")}
              {(compiled?.astLines?.length || 0) > 14 ? "\n..." : ""}
            </pre>
          ) : (
            <WaitingBox text="Step to Phase 2 to build Abstract Syntax Tree" />
          )}
        </PhaseCard>

        {/* Phase 3: Semantic & Symbol Table */}
        <PhaseCard meta={phaseStatuses[2]} onFocus={() => setActiveStep(3)}>
          {phaseStatuses[2].isFailed ? (
            <ErrorBox errors={compiled?.errors} />
          ) : phaseStatuses[2].isGated ? (
            <GatedBox phase={compiled?.failedPhase} />
          ) : phaseStatuses[2].isRevealed ? (
            compiled?.symbolTable?.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                {compiled.symbolTable.slice(0, 6).map((sym, i) => (
                  <div key={i} className="sim-sym-row">
                    <span>
                      <strong>{sym.table}</strong>.{sym.column}
                    </span>
                    <span className="pill pill-sky">{sym.type}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="sim-ok-note">Semantic checks passed (no new table columns).</div>
            )
          ) : (
            <WaitingBox text="Step to Phase 3 to verify types & declarations" />
          )}
        </PhaseCard>

        {/* Phase 4: Intermediate Code (TAC) */}
        <PhaseCard meta={phaseStatuses[3]} onFocus={() => setActiveStep(4)}>
          {phaseStatuses[3].isGated ? (
            <GatedBox phase={compiled?.failedPhase} />
          ) : phaseStatuses[3].isRevealed ? (
            <pre className="sim-mini-code">
              {(compiled?.tac || [])
                .slice(0, 12)
                .map((r) => `${String(r.line).padStart(2, " ")}  ${r.instruction}`)
                .join("\n")}
              {(compiled?.tac?.length || 0) > 12 ? "\n..." : ""}
            </pre>
          ) : (
            <WaitingBox text="Step to Phase 4 to generate Three-Address Code" />
          )}
        </PhaseCard>

        {/* Phase 5: Code Optimization */}
        <PhaseCard meta={phaseStatuses[4]} onFocus={() => setActiveStep(5)}>
          {phaseStatuses[4].isGated ? (
            <GatedBox phase={compiled?.failedPhase} />
          ) : phaseStatuses[4].isRevealed ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <pre className="sim-mini-code">
                {(compiled?.optimizedTac || [])
                  .slice(0, 8)
                  .map((r) => `${String(r.line).padStart(2, " ")}  ${r.instruction}`)
                  .join("\n")}
              </pre>
              <div style={{ fontSize: "11.5px", color: "#157F4B", fontWeight: 600 }}>
                {compiled?.optimizationLog?.length > 0
                  ? `${compiled.optimizationLog.length} rule(s): ${compiled.optimizationLog[0].kind}`
                  : "0 redundant expressions (already minimal)"}
              </div>
            </div>
          ) : (
            <WaitingBox text="Step to Phase 5 to apply folding, propagation & DCE" />
          )}
        </PhaseCard>

        {/* Phase 6: Target Stack Code */}
        <PhaseCard meta={phaseStatuses[5]} onFocus={() => setActiveStep(6)}>
          {phaseStatuses[5].isGated ? (
            <GatedBox phase={compiled?.failedPhase} />
          ) : phaseStatuses[5].isRevealed ? (
            <pre className="sim-mini-code">
              {(compiled?.targetCode || [])
                .slice(0, 12)
                .map((r) => `${String(r.line).padStart(2, " ")}  ${r.raw}`)
                .join("\n")}
              {(compiled?.targetCode?.length || 0) > 12 ? "\n..." : ""}
            </pre>
          ) : (
            <WaitingBox text="Step to Phase 6 to emit stack-machine code" />
          )}
        </PhaseCard>
      </div>
    </section>
  );
}

function PhaseCard({ meta, onFocus, children }) {
  const Icon = meta.icon;
  const ringClass = meta.isFailed
    ? "phase-card-failed"
    : meta.isCurrent
      ? "phase-card-active"
      : meta.isGated
        ? "phase-card-gated"
        : "";

  return (
    <div className={`sim-phase-card ${ringClass}`} onClick={onFocus}>
      <div className="sim-phase-card-head">
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span className="sim-step-badge">
            <Icon size={14} />
          </span>
          <div>
            <div className="sim-phase-card-title">{meta.title}</div>
            <div className="sim-phase-card-sub">{meta.sub}</div>
          </div>
        </div>
        <span
          className={`pill ${
            meta.isFailed
              ? "pill-rose"
              : meta.isGated
                ? "pill-slate"
                : meta.isRevealed
                  ? "pill-green"
                  : "pill-sky"
          }`}
        >
          {meta.isFailed ? "Failed" : meta.isGated ? "Gated" : meta.isRevealed ? "Active" : "Pending"}
        </span>
      </div>
      <div className="sim-phase-card-body">{children}</div>
    </div>
  );
}

function ErrorBox({ errors }) {
  return (
    <div className="sim-error-box">
      {(errors || []).map((e, i) => (
        <div key={i} style={{ display: "flex", gap: "6px", alignItems: "flex-start" }}>
          <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{e.raw}</span>
        </div>
      ))}
    </div>
  );
}

function GatedBox({ phase }) {
  return (
    <div className="sim-gated-box">
      Phase gated — stopped earlier during {String(phase || "prior").toLowerCase()} analysis.
    </div>
  );
}

function WaitingBox({ text }) {
  return <div className="sim-waiting-box">{text}</div>;
}
