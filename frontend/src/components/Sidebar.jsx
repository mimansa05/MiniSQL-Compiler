import React from "react";
import {
  LayoutDashboard,
  Code2,
  ScanText,
  GitFork,
  Table2,
  Zap,
  Cpu,
  FlaskConical,
  BookOpen,
  Sparkles,
} from "lucide-react";
import { SidebarSquiggleDoodle } from "./EditorialIllustrations";

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "studio", label: "SQL Studio", icon: Code2 },
  { id: "lexer", label: "Lexer & Tokens", icon: ScanText },
  { id: "parser", label: "Syntax & AST", icon: GitFork },
  { id: "semantic", label: "Symbol Table", icon: Table2 },
  { id: "optimizer", label: "TAC & Optimizer", icon: Zap },
  { id: "target", label: "Target Code", icon: Cpu },
  { id: "tests", label: "Test Suite", icon: FlaskConical },
  { id: "spec", label: "Language Spec", icon: BookOpen },
];

/** Left navigation rail matching the clean pill aesthetic and bottom callout card. */
export function Sidebar({ activePage, onSelectPage, compiled, suiteSummary, mobileOpen, onCloseMobile }) {
  const getBadge = (id) => {
    if (!compiled) return null;
    if (id === "lexer" && compiled.tokens?.length) return compiled.tokens.length;
    if (id === "semantic" && compiled.symbolTable?.length) return compiled.symbolTable.length;
    if (id === "optimizer" && compiled.optimizationLog?.length) return compiled.optimizationLog.length;
    if (id === "target" && compiled.targetCode?.length) return compiled.targetCode.length;
    if (id === "tests" && suiteSummary) return `${suiteSummary.passed}/${suiteSummary.total}`;
    return null;
  };

  return (
    <aside className={`sidebar ${mobileOpen ? "open" : ""}`}>
      <div className="brand-header">
        <div className="brand-icon" aria-hidden="true">
          <Sparkles size={18} color="#0F1B2D" strokeWidth={2.2} />
        </div>
        <div>
          <div className="brand-title">MiniSQL Studio</div>
          <div className="brand-subtitle">Compiler Intelligence</div>
        </div>
      </div>

      <nav className="nav-list" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          const badge = getBadge(item.id);
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${isActive ? "active" : ""}`}
              onClick={() => {
                onSelectPage(item.id);
                onCloseMobile?.();
              }}
            >
              <Icon size={17} strokeWidth={isActive ? 2.2 : 1.85} />
              <span>{item.label}</span>
              {badge !== null && <span className="nav-item-badge">{badge}</span>}
            </button>
          );
        })}
      </nav>

      <div className="sidebar-callout">
        <p className="sidebar-callout-text">
          Cleaner Queries
          <br />
          for Smarter
          <br />
          Compilation.
        </p>
        <div className="sidebar-callout-doodle">
          <SidebarSquiggleDoodle />
        </div>
      </div>
    </aside>
  );
}
