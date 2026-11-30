# Member 2 Test Results — Semantic Analysis, Symbol Table & Error Handling

**Branch:** `feature/semantic-analysis`  
**Note:** Executed against the temporary AST stub (`minisql.ast`) pending Member 1's Phase 2 parser integration. `TestToken.java` (pre-existing syntax error in `minisql.lexer`) was excluded from compilation.

## Test Summary

| Test Case | Input / Condition | Expected Result | Actual Result | Category | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `V1–V5` | `CREATE TABLE`, `INSERT`, `SELECT cols`, `SELECT *`, `SELECT ... WHERE marks > 40 + 40`, `UPDATE ... SET`, `DELETE ... WHERE` | Accepted (`valid = true`), no errors | `PASSED (valid=true)` | Valid | PASS |
| `V3` (`SELECT *`) | `SELECT * FROM Students` | Resolves all 5 declared columns in order | `resolvedColumns.size() == 5` | Valid (AST annotation) | PASS |
| `V4` (Expr type) | `40 + 40` in `WHERE` | Resolves expression type to `INT` | `DataType.INT` | Valid (Type check) | PASS |
| Multi-table + widening | `Students.id` + `Courses.id`, `INT` (`9`) inserted into `FLOAT` (`gpa`) | Accepted without column collision or type error | `valid = true`, both tables in `SymbolTable` | Valid (Scope + Coercion) | PASS |
| `I1` (Phase gating) | `SELECT @name FROM Students;` lexed with `ErrorReporter`, then analyzed | Only `Lexical error` recorded; no cascading `Semantic error` | `LEXICAL` error recorded, `SEMANTIC` count = 0 | Lexical / Phase Gating | PASS |
| Duplicate declarations | Duplicate `Students` table, duplicate `id` column, empty column list | 3 `Semantic error` diagnostics | 3 `Semantic error` diagnostics | Semantic | PASS |
| `I3` (Undeclared) | `SELECT name FROM MissingTable`, `SELECT age FROM Students WHERE unknownCol > 10` | 3 `Semantic error` diagnostics | 3 `Semantic error` diagnostics | Semantic | PASS |
| `I4` + `I5` (`INSERT`) | 2 values for 5-col table; `'notAnInt'` in `INT` col, `100` in `BOOLEAN` col | 3 `Semantic error` diagnostics | 3 `Semantic error` diagnostics | Semantic | PASS |
| `UPDATE` / `DELETE` | `UPDATE` missing `WHERE`, `BOOLEAN` into `INT`, missing col; `DELETE` missing `WHERE` | 4 `Semantic error` diagnostics | 4 `Semantic error` diagnostics | Semantic | PASS |
| Expr / Condition types | `name > 10`, `name + 5`, `10 / 0`, `-name` | 4 `Semantic error` diagnostics | 4 `Semantic error` diagnostics | Semantic | PASS |

**Result:** `SemanticTest Summary: 10 passed, 0 failed.`
