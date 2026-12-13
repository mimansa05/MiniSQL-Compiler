# MiniSQL Compiler — System Architecture & Module Interfaces

**Owner:** Member 2 (Deliverable #3 / Report Chapter: *System Architecture*)  
**Status:** All six phases implemented and integrated through `minisql.Compiler` (run with `minisql.Main`; tested by `minisql.TestRunner`).

---

## 1. End-to-End Compiler Architecture Flowchart

```mermaid
flowchart TD
    Source["MiniSQL Source Query"] --> P1["Phase 1: Lexical Analysis (Member 1)<br/>minisql.lexer.Lexer"]
    P1 -->|"List&lt;Token&gt;"| P2["Phase 2: Syntax Analysis (Member 1)<br/>minisql.parser.Parser"]
    P2 -->|"Program AST"| Gate{"ErrorReporter.hasFrontendErrors()?"}
    Gate -->|"Yes: Halt before Semantic"| ErrOut["Print Lexical / Syntax Diagnostics"]
    Gate -->|"No"| P3["Phase 3: Semantic Analysis (Member 2)<br/>minisql.semantic.SemanticAnalyzer"]
    P3 <-->|"Declare / Lookup / Resolve"| Sym["Symbol Table (Member 2)<br/>minisql.symboltable.SymbolTable"]
    P3 -->|"ValidatedProgram + SymbolTable"| SemGate{"ErrorReporter.hasAnyErrors()?"}
    SemGate -->|"Yes"| ErrOut2["Print Semantic Diagnostics"]
    SemGate -->|"No"| P4["Phase 4: Intermediate Code Generation (Member 3)<br/>minisql.intermediate.TACGenerator"]
    P4 -->|"TAC Instructions"| P5["Phase 5: Code Optimization (Member 3)<br/>minisql.optimization.CodeOptimizer"]
    P5 -->|"Optimized TAC"| P6["Phase 6: Target Code Generation (Member 3)<br/>minisql.target.TargetCodeGenerator"]
    P6 --> Target["Assembly-like / Stack-Machine Instructions"]

    P1 -.->|"LEXICAL"| Err["Common ErrorReporter (Member 2)<br/>minisql.error.ErrorReporter"]
    P2 -.->|"SYNTAX"| Err
    P3 -.->|"SEMANTIC"| Err
```

---

## 2. Module Input / Output Contracts

| Phase / Module | Package & Primary Classes | Owner | Input | Output / Contract |
| :--- | :--- | :---: | :--- | :--- |
| **1. Lexical Analysis** | `minisql.lexer` (`Lexer`, `Token`, `TokenType`) | Member 1 | Raw MiniSQL `String` + optional `ErrorReporter` | `List<Token>` ending in `EOF`; lexical diagnostics routed to `ErrorReporter` |
| **2. Syntax Analysis** | `minisql.parser` (`Parser`, `AstPrinter`) + AST classes in `minisql.ast` | Member 1 *(AST classes by M2)* | `List<Token>` + `ErrorReporter` | `Program` AST containing `Statement` nodes (`CreateTableStmt`, `InsertStmt`, `SelectStmt`, `UpdateStmt`, `DeleteStmt`) with `line` and `column` metadata |
| **3. Symbol Table** | `minisql.symboltable` (`SymbolTable`, `TableSymbol`, `ColumnSymbol`, `DataType`) | Member 2 | Table & column declarations | Two-level static lookup (`GLOBAL` tables -> ordered table-scoped columns), ASCII table formatter |
| **3. Semantic Analysis** | `minisql.semantic` (`SemanticAnalyzer`, `ValidatedProgram`) | Member 2 | `Program` AST + `SymbolTable` + `ErrorReporter` | `ValidatedProgram` (`Program` with `Expr.resolvedType`, `IdentifierExpr.resolvedSymbol`, `SelectStmt.resolvedColumns`, plus `SymbolTable` & `valid` flag) |
| **Common Error Handling** | `minisql.error` (`ErrorReporter`, `CompilerError`, `ErrorPhase`) | Member 2 | Diagnostics from Lexer, Parser, SemanticAnalyzer | Unified `<Phase> error: <message> at line <L>, column <C>.` messages and phase gating |
| **4. TAC Generation** | `minisql.intermediate` (`TACGenerator`, `TACInstruction`, `TACOperands`) | Member 3 | `ValidatedProgram` (`Program` + `SymbolTable`) | List of Three-Address Code (TAC) instructions (`SCAN`, `FILTER`, `PROJECT`, `RETURN`, etc.) |
| **5. Optimization** | `minisql.optimization` (`CodeOptimizer`) | Member 3 | Unoptimized TAC list | Optimized TAC list + log of applied optimizations (folding, algebraic simplification, constant/copy propagation, dead-code elimination) |
| **6. Target Code** | `minisql.target` (`TargetCodeGenerator`) | Member 3 | Optimized TAC list | Stack-machine instruction list (instruction set in `member3_report_chapters.md`) |

---

## 3. Data Flow & Phase-Gating Rules

1. **Shared `ErrorReporter` Instance:** `Compiler.compile()` instantiates one `ErrorReporter` per compilation run and passes it sequentially into `Lexer`, `Parser`, and `SemanticAnalyzer`.
2. **Error Isolation:** Before running semantic checks, `SemanticAnalyzer.analyze(Program)` verifies `!errorReporter.hasFrontendErrors()`. If a lexical or syntax error occurred, semantic validation is skipped so invalid/incomplete AST fragments do not produce spurious semantic errors.
3. **AST Annotations for Member 3:** When semantic analysis succeeds (`ValidatedProgram.isValid() == true`), Member 3's TAC generator can directly read:
   - `SelectStmt.getResolvedColumns()` (with `*` already expanded to ordered `ColumnSymbol`s),
   - `IdentifierExpr.getResolvedSymbol()` (column name, type, and 0-based column position), and
   - `Expr.getResolvedType()` (`INT`, `FLOAT`, `TEXT`, or `BOOLEAN`).

---

## 4. Branch & Integration Strategy

- `feature/lexer-parser`: Member 1 (Lexer merged via PR #1; recursive-descent parser, `Compiler`, `Main` CLI and `TestRunner`).
- `feature/semantic-analysis`: Member 2 (`error`, `ast`, `symboltable`, `semantic`, `testcases`, `outputs`).
- `feature/intermediate-code-generation`: Member 3 (TAC, optimization, target code; merged via PR #2).
- All modules integrate in `minisql.Main` via pull requests after unit/integration tests pass.
