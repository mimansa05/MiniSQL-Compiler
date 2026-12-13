# MiniSQL Compiler

A compiler for **MiniSQL**, a small SQL-like query language, written in plain Java for the
Compiler Design mini project. It takes MiniSQL source code through all six classic compiler phases
and prints the result of each one:

```
source ─► 1. Lexer ─► 2. Parser ─► 3. Semantic analysis ─► 4. Three-address code ─► 5. Optimizer ─► 6. Target code
            tokens       AST          + symbol table             (TAC)               optimized TAC    stack-machine
```

Lexical, syntax and semantic errors are reported separately, each with a line and column.

```sql
CREATE TABLE Students (id INT, name TEXT, marks INT);
INSERT INTO Students VALUES (1, 'Aman', 90);
SELECT name, marks FROM Students WHERE marks > 40 + 40;
```

compiles to

```text
CREATE_TABLE Students              LOAD_TABLE Students
DEFINE_COLUMN Students.id INT      PUSH_COL marks
DEFINE_COLUMN Students.name TEXT   PUSH_INT 80          <- 40 + 40 folded at compile time
DEFINE_COLUMN Students.marks INT   FILTER_GT
PUSH_INT 1                         PROJECT name, marks
PUSH_STR 'Aman'                    RETURN
PUSH_INT 90
INSERT_ROW Students 3
```

---

## Contents

- [Requirements](#requirements)
- [Build](#build)
- [Run](#run)
- [Run the tests](#run-the-tests)
- [The MiniSQL language](#the-minisql-language)
- [How the compiler works](#how-the-compiler-works)
- [Error messages](#error-messages)
- [Project structure](#project-structure)
- [Documentation](#documentation)
- [Team](#team)
- [Limitations](#limitations)

---

## Requirements

- **Java JDK 8 or newer** (`javac` and `java` on your PATH). Check with `javac -version`.
- No build tool, libraries or database needed.

## Build

From the project root, compile every source file into `out/`.

**Windows (PowerShell):**

```powershell
javac -d out (Get-ChildItem -Recurse src -Filter *.java).FullName
```

**macOS / Linux / Git Bash:**

```bash
javac -d out $(find src -name "*.java")
```

## Run

```bash
# Compile the built-in demo program (the example from the project plan)
java -cp out minisql.Main

# Compile a MiniSQL file
java -cp out minisql.Main testcases/valid/v7_all_core_queries.sql

# Compile a query typed on the command line
java -cp out minisql.Main -e "CREATE TABLE T (a INT); SELECT a FROM T WHERE a > 2 * 3;"
```

The output shows, in order: the numbered source, the **token table**, the **AST**, the **symbol table**,
the **TAC**, the **optimized TAC** with a list of every optimization applied, and the **target code**.
If there are errors, compilation stops at the phase that found them and the errors are listed instead.
The exit code is `0` on success and `1` on a compile error.

<details>
<summary>Sample output (shortened)</summary>

```text
=== PHASE 2: SYNTAX ANALYSIS - ABSTRACT SYNTAX TREE ===
  Program
    ...
    Select
      Columns name, marks
      From Students
      Where
        Compare >
          Column marks
          BinaryOp +
            Literal 40 : INT
            Literal 40 : INT

=== PHASE 3: SEMANTIC ANALYSIS - PASSED. SYMBOL TABLE ===
  +------------------+------------------+----------+----------+------------------+
  | Table            | Column           | Type     | Position | Scope            |
  +------------------+------------------+----------+----------+------------------+
  | Students         | id               | INT      | 0        | Students         |
  | Students         | name             | TEXT     | 1        | Students         |
  | Students         | marks            | INT      | 2        | Students         |
  +------------------+------------------+----------+----------+------------------+

=== PHASE 4: INTERMEDIATE CODE (THREE-ADDRESS CODE) ===
    6  t1 = SCAN Students
    7  t2 = 40 + 40
    8  t3 = FILTER t1, marks > t2
    9  t4 = PROJECT t3, [name, marks]
   10  RETURN t4

=== PHASE 5: OPTIMIZED TAC (10 -> 9 instructions) ===
    6  t1 = SCAN Students
    7  t3 = FILTER t1, marks > 80
    8  t4 = PROJECT t3, [name, marks]
    9  RETURN t4

  Optimizations applied:
    - Constant folding: t2 = 40 + 40  =>  t2 = 80
    - Constant propagation: in 't3 = FILTER t1, marks > t2', marks > t2  =>  marks > 80
    - Dead-code elimination: removed 't2 = 80' (t2 is never used)
```

</details>

## Run the tests

```bash
java -cp out minisql.TestRunner
```

This compiles every file in `testcases/valid/` and `testcases/invalid/` and checks the result against
the expectations written at the top of each file:

```sql
-- TEST: I1
-- DESCRIPTION: Unknown character in query is a lexical error
-- EXPECT: LEXICAL                       (VALID, LEXICAL, SYNTAX or SEMANTIC)
-- EXPECT-ERROR: invalid character '@'   (text that must appear in an error; repeatable)
```

It prints PASS/FAIL per test, writes the full compiler output of each test to `outputs/<test>.txt`, and
writes a summary table (input, expected result, actual result, pass/fail) to
[`outputs/test_results.md`](outputs/test_results.md). Current result: **15 of 15 pass**.

| ID | Test | Expected |
|---|---|---|
| V1 | CREATE TABLE with all four data types | valid |
| V2 | INSERT with matching values (INT widens to FLOAT, negative numbers) | valid |
| V3 | SELECT named columns and `*`; lower-case keywords | valid |
| V4 | SELECT with WHERE (`40 + 40` folded) | valid |
| V5 | UPDATE and DELETE with WHERE | valid |
| V6 | Optimization showcase: all five optimizations | valid |
| V7 | All five statement types in one program | valid |
| I1 | Invalid character `@` | lexical error |
| I2 | `SELECT FROM Students;` | syntax error |
| I3 | Undeclared column and undeclared table | semantic error |
| I4 | INSERT with wrong number of values | semantic error |
| I5 | Type mismatch in INSERT, UPDATE and WHERE | semantic error |
| I6 | Three syntax errors in one file (error recovery) | syntax error |
| I7 | Unterminated string literal | lexical error |
| I8 | Duplicate table/column; UPDATE/DELETE without WHERE | semantic error |

Member 2's unit tests for the semantic analyzer run separately: `java -cp out minisql.semantic.SemanticTest`.

## The MiniSQL language

| Statement | Example |
|---|---|
| `CREATE TABLE` | `CREATE TABLE Students (id INT, name TEXT, gpa FLOAT, active BOOLEAN);` |
| `INSERT INTO` | `INSERT INTO Students VALUES (1, 'Aman', 8.5, TRUE);` |
| `SELECT` | `SELECT name, gpa FROM Students WHERE gpa >= 8.0;` or `SELECT * FROM Students;` |
| `UPDATE` | `UPDATE Students SET gpa = gpa + 0.5 WHERE id = 1;` |
| `DELETE` | `DELETE FROM Students WHERE active = FALSE;` |

- **Data types:** `INT`, `FLOAT`, `TEXT`, `BOOLEAN`. An `INT` value may be stored in a `FLOAT` column.
- **Expressions:** `+ - * /` with normal precedence, unary minus, parentheses.
- **Conditions:** one comparison: `=`, `!=`, `<`, `<=`, `>`, `>=`.
- **Comments:** `--` to the end of the line. Keywords are case-insensitive; names are case-sensitive.
- `UPDATE` and `DELETE` must have a `WHERE` clause. Every statement ends with `;`.

The full specification, token table and context-free grammar are in
[docs/language_specification.md](docs/language_specification.md).

## How the compiler works

| Phase | Class | Input → output |
|---|---|---|
| 1. Lexical analysis | `minisql.lexer.Lexer` | source text → list of `Token`s (type, text, line, column) |
| 2. Syntax analysis | `minisql.parser.Parser` | tokens → AST (`minisql.ast`). Hand-written recursive-descent parser, one method per grammar rule, with panic-mode error recovery |
| 3. Semantic analysis | `minisql.semantic.SemanticAnalyzer` + `minisql.symboltable.SymbolTable` | AST → validated AST; checks declarations, scope, column existence, value counts and types |
| 4. Intermediate code | `minisql.intermediate.TACGenerator` | AST → three-address code (`SCAN`, `FILTER`, `PROJECT`, `RETURN`, …) |
| 5. Optimization | `minisql.optimization.CodeOptimizer` | TAC → shorter TAC via constant folding, constant propagation, algebraic simplification, copy propagation and dead-code elimination |
| 6. Target code | `minisql.target.TargetCodeGenerator` | TAC → instructions for a documented stack machine (`LOAD_TABLE`, `PUSH_INT`, `FILTER_GT`, …) |

`minisql.Compiler` runs the phases in order and **stops after the first phase that reports an error**,
so an error is always reported by the phase that found it (a bad character never also shows up as a
confusing syntax error). `minisql.Main` is the command-line front end.

## Error messages

All errors use one format: `<Phase> error: <message> at line <L>, column <C>.`

| Input | Output |
|---|---|
| `SELECT @name FROM Students;` | `Lexical error: invalid character '@' at line 1, column 8.` |
| `SELECT FROM Students;` | `Syntax error: expected a column name or '*' after SELECT, but found 'FROM' at line 1, column 8.` |
| `SELECT age FROM Students;` | `Semantic error: Column 'age' is not declared in table 'Students' at line 1, column 1.` |
| `INSERT INTO Students VALUES (1, 'Aman');` | `Semantic error: INSERT into table 'Students' expects 3 value(s), but found 2 at line 1, column 1.` |

## Project structure

```
MiniSQL-Compiler/
├── src/minisql/
│   ├── Main.java                  command-line entry point
│   ├── Compiler.java              runs all six phases; formats the report
│   ├── TestRunner.java            runs testcases/ and writes outputs/test_results.md
│   ├── lexer/                     Phase 1: Lexer, Token, TokenType
│   ├── parser/                    Phase 2: Parser, AstPrinter
│   ├── ast/                       AST node classes
│   ├── semantic/                  Phase 3: SemanticAnalyzer, ValidatedProgram, SemanticTest
│   ├── symboltable/               SymbolTable, TableSymbol, ColumnSymbol, DataType
│   ├── error/                     ErrorReporter, CompilerError, ErrorPhase (shared by all phases)
│   ├── intermediate/              Phase 4: TACGenerator, TACInstruction, TACOperands
│   ├── optimization/              Phase 5: CodeOptimizer
│   └── target/                    Phase 6: TargetCodeGenerator
├── testcases/
│   ├── valid/                     V1–V7
│   └── invalid/                   I1–I8
├── outputs/                       test results and per-test compiler output
└── docs/                          specification, architecture and report chapters
```

## Documentation

| Document | Contents |
|---|---|
| [docs/language_specification.md](docs/language_specification.md) | Keywords, data types, token specification, **context-free grammar** |
| [docs/system_architecture.md](docs/system_architecture.md) | Architecture flowchart, module interfaces, phase gating |
| [docs/member1_report_chapters.md](docs/member1_report_chapters.md) | Lexical analysis design, syntax analysis design, pseudocode, lexical/syntax errors |
| [docs/member2_report_chapters.md](docs/member2_report_chapters.md) | Semantic analysis, symbol table, error handling, pseudocode |
| [docs/member2_design_package.md](docs/member2_design_package.md) | Member 2's initial design package |
| [docs/member3_report_chapters.md](docs/member3_report_chapters.md) | TAC instruction set, optimizations with before/after, target instruction set and mapping |
| [outputs/test_results.md](outputs/test_results.md) | Test inputs, expected vs. actual results, pass/fail |

## Team

| Member | Responsibility |
|---|---|
| Member 1 | Phase 1 lexical analysis, Phase 2 syntax analysis, language specification and grammar |
| Member 2 | Phase 3 semantic analysis, symbol table, error handling, system architecture |
| Member 3 | Phase 4 intermediate code, Phase 5 optimization, Phase 6 target code |

## Limitations

MiniSQL is a teaching subset of SQL, not a database:

- The compiler produces target code but does not execute it; no data is stored.
- `WHERE` holds a single comparison: no `AND` / `OR` / `NOT`.
- No `JOIN`, `GROUP BY`, `ORDER BY`, `LIMIT` or subqueries.
- `INSERT` takes values in column order; no column list.
- Strings cannot contain `'`. Names of the form `t1`, `t2`, … are reserved for compiler temporaries.
