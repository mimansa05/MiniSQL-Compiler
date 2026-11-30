# Member 2 — Initial Faculty Design Package

**Project:** MiniSQL Compiler  
**Role:** Member 2 — Semantic Analysis, Symbol Table, and Error Handling  
**Reference:** [Compiler_Design_MiniSQL_Project_Plan.pdf](../../Compiler_Design_MiniSQL_Project_Plan.pdf) (Section 8) & [language_specifictaion.md](language_specifictaion.md)

---

## 1. Sample Symbol Table Design

MiniSQL uses a **two-level static symbol table** implemented in `minisql.symboltable.SymbolTable`:
- **Global Scope (`GLOBAL`):** Stores declared table names (`TableSymbol`).
- **Table Scope (`<TableName>`):** Stores ordered column declarations (`ColumnSymbol`) scoped to their owning table, so separate tables (e.g., `Students.id` and `Courses.id`) can reuse column names without collision.

### Sample Populated Symbol Table

For the MiniSQL schema:

```sql
CREATE TABLE Students (
    id INT,
    name TEXT,
    marks INT
);
```

The `SymbolTable.formatTable()` output is:

| Table | Identifier / Column | Type | Position | Scope |
| :--- | :--- | :--- | :---: | :--- |
| `Students` | `id` | `INT` | `0` | `Students` |
| `Students` | `name` | `TEXT` | `1` | `Students` |
| `Students` | `marks` | `INT` | `2` | `Students` |

Each `ColumnSymbol` also retains declaration `line` and `column` coordinates for semantic diagnostics, and `TableSymbol` maintains declaration order (`LinkedHashMap` + `ArrayList`) for positional `INSERT` matching and `SELECT *` expansion.

---

## 2. Semantic Validation Rules

Implemented in `minisql.semantic.SemanticAnalyzer`:

1. **Unique Table Declaration:** A table name must not be declared more than once (`CREATE TABLE Students ...` twice is rejected).
2. **Valid & Unique Columns in `CREATE TABLE`:** A table must declare at least one column, and duplicate column names within the same table are rejected.
3. **Table Existence Before Use:** Every table referenced by `INSERT INTO`, `SELECT`, `UPDATE`, or `DELETE` must already exist in the `SymbolTable`.
4. **Table-Scoped Column Existence:**
   - Every column named in `SELECT`, `UPDATE SET`, or `WHERE` must exist in the target table.
   - `SELECT *` resolves to all declared columns of the target table in declaration order.
   - Column identifiers are disallowed inside `INSERT ... VALUES (...)` literals/expressions.
5. **Positional `INSERT` Value Count Check:** The number of expressions in `INSERT INTO T VALUES (...)` must equal `T.getColumnCount()`.
6. **Assignment & Insertion Type Compatibility:**
   - Each value in `INSERT` (matched by column position) and each RHS expression in `UPDATE SET` must be compatible with the target column's `DataType` (`INT`, `FLOAT`, `TEXT`, `BOOLEAN`).
   - Configurable widening (`DataType.ALLOW_INT_TO_FLOAT_WIDENING = true`) allows `INT` values to be stored into `FLOAT` columns.
7. **Expression & Condition Type Safety:**
   - Arithmetic operators (`+`, `-`, `*`, `/`) and unary `+`/`-` require numeric operands (`INT` or `FLOAT`); mixing `INT` and `FLOAT` yields `FLOAT`. Division by a zero literal is rejected.
   - Ordering relational operators (`<`, `<=`, `>`, `>=`) require numeric operands (`INT` or `FLOAT`).
   - Equality operators (`=`, `!=`) require compatible operand types (same type, or both numeric).
8. **Version 1.0 `WHERE` Clause Requirement & Phase Gating:**
   - `UPDATE` and `DELETE` require a non-null `WHERE` condition per Version 1.0 of the language specification.
   - If `ErrorReporter.hasFrontendErrors()` is true (lexical or syntax errors occurred), semantic analysis is skipped so earlier errors do not cascade into false semantic diagnostics.

---

## 3. Worked Valid & Invalid Examples (Observed Output)

### Valid Example (`Main` Demo 1)
Input:
```sql
CREATE TABLE Students (id INT, name TEXT, marks INT);
INSERT INTO Students VALUES (1, 'Aman', 90);
SELECT name, marks FROM Students WHERE marks > 80;
```
Output:
```text
Tokens scanned: 38
Semantic validation: PASSED (valid=true)
Symbol Table:
+------------------+------------------+----------+----------+------------------+
| Table            | Column           | Type     | Position | Scope            |
+------------------+------------------+----------+----------+------------------+
| Students         | id               | INT      | 0        | Students         |
| Students         | name             | TEXT     | 1        | Students         |
| Students         | marks            | INT      | 2        | Students         |
+------------------+------------------+----------+----------+------------------+
```

### Invalid Example (`Main` Demo 2)
Input:
```sql
CREATE TABLE Students (id INT, name TEXT, marks INT);
SELECT age FROM Students;
```
Output:
```text
Semantic error: Column 'age' is not declared in table 'Students' at line 2, column 8.
```
