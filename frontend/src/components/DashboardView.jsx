import React, { useMemo } from "react";
import {
  ScanText,
  GitFork,
  Zap,
  AlertCircle,
  Lightbulb,
  Table2,
  Bot,
  ArrowRight,
  CheckCircle2,
  Scissors,
  Sparkles,
  FileCode2,
} from "lucide-react";
import { CompilerSimulator } from "./CompilerSimulator";

const TYPE_PILL_CLASS = {
  INT: "pill-sky",
  FLOAT: "pill-amber",
  TEXT: "pill-green",
  BOOLEAN: "pill-violet",
};

/** Clean Bento Dashboard with 4 KPI summary cards, interactive 6-phase simulator, and tables. */
export function DashboardView({
  source,
  onChangeSource,
  onCompile,
  compiled,
  compiling,
  onNavigate,
  searchQuery,
  simTriggerCount,
}) {
  const tokensCount = compiled?.tokens?.length || 0;
  const astNodesCount = compiled?.astLines?.length || 0;
  const rawTacCount = compiled?.tac?.length || 0;
  const optTacCount = compiled?.optimizedTac?.length || 0;
  const targetCount = compiled?.targetCode?.length || 0;
  const optCount = compiled?.optimizationLog?.length || 0;
  const errorCount = compiled?.errors?.length || 0;

  const savedInstr = Math.max(0, rawTacCount - optTacCount);
  const reductionPct = rawTacCount > 0 ? Math.round((savedInstr / rawTacCount) * 100) : 0;

  const insightRows = useMemo(() => {
    if (!compiled) return [];

    if (compiled.errors?.length > 0) {
      return compiled.errors.slice(0, 5).map((err, idx) => ({
        id: `err-${idx}`,
        title: `${err.phase} Error (Line ${err.line ?? "?"}:${err.column ?? "?"})`,
        desc: err.message,
        badge: "High",
        pillClass: "pill-rose",
        iconBg: "#FDE4E4",
        iconColor: "#C22B2B",
      }));
    }

    const rows = [];
    for (const opt of compiled.optimizationLog.slice(0, 4)) {
      const lower = opt.kind.toLowerCase();
      let badge = "Opt";
      let pillClass = "pill-sky";
      let iconBg = "#E0F0FA";
      let iconColor = "#1D6FA5";
      if (lower.includes("dead-code")) {
        badge = "DCE";
        pillClass = "pill-green";
        iconBg = "#DCF4E7";
        iconColor = "#157F4B";
      } else if (lower.includes("folding")) {
        badge = "Fold";
        pillClass = "pill-amber";
        iconBg = "#FEF3C7";
        iconColor = "#B45309";
      } else if (lower.includes("propagation")) {
        badge = "Prop";
        pillClass = "pill-sky";
        iconBg = "#E0F2FE";
        iconColor = "#0369A1";
      } else if (lower.includes("algebraic")) {
        badge = "Simp";
        pillClass = "pill-violet";
        iconBg = "#EFE8FE";
        iconColor = "#6D28D9";
      }

      rows.push({
        id: `opt-${rows.length}`,
        title: opt.kind,
        desc: opt.detail,
        badge,
        pillClass,
        iconBg,
        iconColor,
      });
    }

    if (rows.length === 0) {
      rows.push(
        {
          id: "ok-1",
          title: "Lexical & Syntax Verified",
          desc: `${tokensCount} tokens parsed into ${astNodesCount} AST nodes`,
          badge: "Pass",
          pillClass: "pill-green",
          iconBg: "#DCF4E7",
          iconColor: "#157F4B",
        },
        {
          id: "ok-2",
          title: "Semantic Type Safety",
          desc: `${compiled.symbolTable?.length || 0} column symbol(s) validated`,
          badge: "Pass",
          pillClass: "pill-sky",
          iconBg: "#E0F0FA",
          iconColor: "#1D6FA5",
        },
        {
          id: "ok-3",
          title: "Target Stack Machine Ready",
          desc: `${targetCount} stack instructions emitted cleanly`,
          badge: "Ready",
          pillClass: "pill-amber",
          iconBg: "#FEF3C7",
          iconColor: "#B45309",
        }
      );
    }

    return rows;
  }, [compiled, tokensCount, astNodesCount, targetCount]);

  const visibleSymbols = useMemo(() => {
    const rows = compiled?.symbolTable || [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows.slice(0, 6);
    return rows
      .filter(
        (r) =>
          r.table.toLowerCase().includes(q) ||
          r.column.toLowerCase().includes(q) ||
          r.type.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [compiled, searchQuery]);

  return (
    <>
      {/* 4 Clean KPI Cards (without unnecessary sparklines) */}
      <section className="kpi-grid" aria-label="Compiler Key Metrics">
        <div className="kpi-card">
          <div className="kpi-left">
            <div className="kpi-icon-badge" style={{ background: "#DCF4E7", color: "#157F4B" }}>
              <ScanText size={18} />
            </div>
            <div>
              <div className="kpi-label">Tokens Scanned</div>
              <div className="kpi-value">{tokensCount}</div>
              <div className="kpi-delta">
                <span className={compiled?.failedPhase === "LEXICAL" ? "delta-down" : "delta-up"}>
                  {compiled?.failedPhase === "LEXICAL" ? "Lexical err" : "Phase 1"}
                </span>
                <span>{compiled?.durationMs ?? 0} ms</span>
              </div>
            </div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-left">
            <div className="kpi-icon-badge" style={{ background: "#DCEFFA", color: "#1D6FA5" }}>
              <GitFork size={18} />
            </div>
            <div>
              <div className="kpi-label">AST & Symbols</div>
              <div className="kpi-value">{astNodesCount}</div>
              <div className="kpi-delta">
                <span className="delta-up">{compiled?.symbolTable?.length || 0} cols</span>
                <span>in symbol table</span>
              </div>
            </div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-left">
            <div className="kpi-icon-badge" style={{ background: "#FEF3C7", color: "#B45309" }}>
              <Zap size={18} />
            </div>
            <div>
              <div className="kpi-label">TAC Reduction</div>
              <div className="kpi-value">{reductionPct}%</div>
              <div className="kpi-delta">
                <span className="delta-up">
                  {rawTacCount} → {optTacCount}
                </span>
                <span>{optCount} opts applied</span>
              </div>
            </div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-left">
            <div
              className="kpi-icon-badge"
              style={{
                background: errorCount > 0 ? "#FDE4E4" : "#DCF4E7",
                color: errorCount > 0 ? "#C22B2B" : "#157F4B",
              }}
            >
              {errorCount > 0 ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
            </div>
            <div>
              <div className="kpi-label">
                {errorCount > 0 ? "Compiler Errors" : "Target Stack Ops"}
              </div>
              <div className="kpi-value">{errorCount > 0 ? errorCount : targetCount}</div>
              <div className="kpi-delta">
                <span className={errorCount > 0 ? "delta-down" : "delta-up"}>
                  {errorCount > 0 ? `${compiled.failedPhase}` : "SUCCEEDED"}
                </span>
                <span>{errorCount > 0 ? "phase gated" : "6 / 6 phases"}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive 6-Phase Compiler Design Simulation */}
      <CompilerSimulator
        source={source}
        onChangeSource={onChangeSource}
        onCompile={onCompile}
        compiled={compiled}
        compiling={compiling}
        externalTriggerCount={simTriggerCount}
      />

      {/* Bottom Bento Row: Symbol Table, Optimizer Insights, Compiler Modules */}
      <section className="bento-row-bot">
        <div className="bento-card">
          <div className="card-header">
            <div className="card-title-group">
              <div className="card-title-icon">
                <Table2 size={15} />
              </div>
              <div>
                <h2 className="card-title">Symbol Table</h2>
                <div className="card-subtitle">Declared tables & column types</div>
              </div>
            </div>
            <button type="button" className="view-all-link" onClick={() => onNavigate("semantic")}>
              <span>View all</span>
              <ArrowRight size={13} />
            </button>
          </div>

          {visibleSymbols.length > 0 ? (
            <table className="clean-table">
              <thead>
                <tr>
                  <th>Table</th>
                  <th>Column</th>
                  <th>Type</th>
                  <th>Pos</th>
                  <th>Scope</th>
                </tr>
              </thead>
              <tbody>
                {visibleSymbols.map((sym, idx) => (
                  <tr key={`${sym.table}-${sym.column}-${idx}`}>
                    <td style={{ fontWeight: 600 }}>{sym.table}</td>
                    <td style={{ fontFamily: "var(--font-mono)", fontSize: "12px" }}>{sym.column}</td>
                    <td>
                      <span className={`pill ${TYPE_PILL_CLASS[sym.type] || "pill-slate"}`}>
                        {sym.type}
                      </span>
                    </td>
                    <td>{sym.position}</td>
                    <td style={{ color: "var(--text-muted)" }}>{sym.scope}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div
              style={{
                flex: 1,
                display: "grid",
                placeItems: "center",
                color: "var(--text-muted)",
                fontSize: "13px",
                padding: "24px 12px",
                background: "#F8FBFE",
                borderRadius: "14px",
              }}
            >
              {errorCount > 0
                ? "Symbol table gated because compilation stopped prior to semantic pass."
                : "No columns declared in the active MiniSQL program."}
            </div>
          )}
        </div>

        <div className="bento-card">
          <div className="card-header">
            <div className="card-title-group">
              <div className="card-title-icon" style={{ background: "#FEF3C7", color: "#B45309" }}>
                <Lightbulb size={15} />
              </div>
              <div>
                <h2 className="card-title">
                  {errorCount > 0 ? "Diagnostics & Errors" : "Optimizer Insights"}
                </h2>
                <div className="card-subtitle">
                  {errorCount > 0 ? "Reported with line & column" : "Phase 5 algebraic & folding passes"}
                </div>
              </div>
            </div>
            <button
              type="button"
              className="view-all-link"
              onClick={() => onNavigate(errorCount > 0 ? "studio" : "optimizer")}
            >
              <span>View all</span>
              <ArrowRight size={13} />
            </button>
          </div>

          <div className="insight-list">
            {insightRows.map((item) => (
              <div key={item.id} className="insight-row">
                <div
                  className="insight-badge"
                  style={{ background: item.iconBg, color: item.iconColor }}
                >
                  {errorCount > 0 ? <AlertCircle size={16} /> : <Scissors size={15} />}
                </div>
                <div className="insight-body">
                  <div className="insight-title">{item.title}</div>
                  <div className="insight-desc" title={item.desc}>
                    {item.desc}
                  </div>
                </div>
                <span className={`pill ${item.pillClass}`}>{item.badge}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bento-card">
          <div className="card-header">
            <div className="card-title-group">
              <div className="card-title-icon" style={{ background: "#DCF4E7", color: "#157F4B" }}>
                <Bot size={15} />
              </div>
              <div>
                <h2 className="card-title">Compiler Modules</h2>
                <div className="card-subtitle">Inspect each Java phase directly</div>
              </div>
            </div>
            <button type="button" className="view-all-link" onClick={() => onNavigate("tests")}>
              <span>15 tests</span>
              <ArrowRight size={13} />
            </button>
          </div>

          <div className="module-grid">
            <button
              type="button"
              className="module-tile"
              style={{ background: "#EBF8F1" }}
              onClick={() => onNavigate("lexer")}
            >
              <div className="module-tile-top">
                <div className="module-tile-icon" style={{ color: "#157F4B" }}>
                  <ScanText size={16} />
                </div>
                <div>
                  <div className="module-tile-name">Lexer & Parser</div>
                  <div className="module-tile-status">
                    <span
                      className={`status-pulse ${
                        compiled?.failedPhase === "LEXICAL" || compiled?.failedPhase === "SYNTAX"
                          ? "error"
                          : ""
                      }`}
                    />
                    <span>
                      {compiled?.failedPhase === "LEXICAL" || compiled?.failedPhase === "SYNTAX"
                        ? "Error"
                        : "Running"}
                    </span>
                  </div>
                </div>
              </div>
              <div className="module-tile-foot">
                <span>{tokensCount} tokens</span>
                <ArrowRight size={14} />
              </div>
            </button>

            <button
              type="button"
              className="module-tile"
              style={{ background: "#EBF4FB" }}
              onClick={() => onNavigate("semantic")}
            >
              <div className="module-tile-top">
                <div className="module-tile-icon" style={{ color: "#1D6FA5" }}>
                  <Table2 size={16} />
                </div>
                <div>
                  <div className="module-tile-name">Semantic Engine</div>
                  <div className="module-tile-status">
                    <span
                      className={`status-pulse ${compiled?.failedPhase === "SEMANTIC" ? "error" : ""}`}
                    />
                    <span>{compiled?.failedPhase === "SEMANTIC" ? "Error" : "Running"}</span>
                  </div>
                </div>
              </div>
              <div className="module-tile-foot">
                <span>{compiled?.symbolTable?.length || 0} symbols</span>
                <ArrowRight size={14} />
              </div>
            </button>

            <button
              type="button"
              className="module-tile"
              style={{ background: "#EFF7FD" }}
              onClick={() => onNavigate("optimizer")}
            >
              <div className="module-tile-top">
                <div className="module-tile-icon" style={{ color: "#0369A1" }}>
                  <Sparkles size={16} />
                </div>
                <div>
                  <div className="module-tile-name">TAC Optimizer</div>
                  <div className="module-tile-status">
                    <span className="status-pulse" />
                    <span>Running</span>
                  </div>
                </div>
              </div>
              <div className="module-tile-foot">
                <span>{optCount} rules</span>
                <ArrowRight size={14} />
              </div>
            </button>

            <button
              type="button"
              className="module-tile"
              style={{ background: "#EAF7F2" }}
              onClick={() => onNavigate("target")}
            >
              <div className="module-tile-top">
                <div className="module-tile-icon" style={{ color: "#0F766E" }}>
                  <FileCode2 size={16} />
                </div>
                <div>
                  <div className="module-tile-name">Target Codegen</div>
                  <div className="module-tile-status">
                    <span className="status-pulse" />
                    <span>Running</span>
                  </div>
                </div>
              </div>
              <div className="module-tile-foot">
                <span>{targetCount} ops</span>
                <ArrowRight size={14} />
              </div>
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
