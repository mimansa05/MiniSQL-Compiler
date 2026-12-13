# MiniSQL Compiler: Member 3 Report Chapters

Draft chapters assigned to **Member 3** in the project plan (Section 7): Intermediate Code Generation,
Code Optimization, and Target Code Generation. All examples are real compiler output; run
`java -cp out minisql.Main testcases/valid/v6_optimization.sql` to reproduce them.

---

## Chapter A: Intermediate Code Generation

### A.1 Role in the Pipeline

`minisql.intermediate.TACGenerator` (Phase 4) walks the **semantically validated AST** and emits a flat
list of **Three-Address Code (TAC)** instructions (`TACInstruction`). TAC sits between the tree-shaped
AST and the linear target code: every instruction does one small step, and intermediate results are
held in compiler **temporaries** `t1, t2, ...`.

| Input | Output |
|---|---|
| `ValidatedProgram` (AST + symbol table, `valid == true`) | `List<TACInstruction>` |

### A.2 Instruction Format

Every instruction has the form `result = opcode arg1, arg2`, stored as four strings
(`opcode`, `arg1`, `arg2`, `result`); unused fields are empty. Two rules keep the later phases simple:

1. **Single assignment.** Each temporary is assigned exactly once. A use of `tN` always refers to the one
   instruction that defined it.
2. **Row-set vs. value temporaries.** `SCAN`, `FILTER` and `PROJECT` produce *row sets* (a collection
   of table rows). Arithmetic, `NEG` and copies produce *values*. A value expression that mentions a
   column (such as `marks + 5`) is evaluated once per row of the row set the statement is working on.

### A.3 TAC Instruction Set

| Instruction | Meaning |
|---|---|
| `CREATE_TABLE T` | Declare table `T` |
| `COLUMN c, TYPE -> T` | Declare column `c` of type `TYPE` (INT, FLOAT, TEXT, BOOLEAN) in table `T` |
| `INSERT T, v1, v2, ...` | Append one row with values `v1, v2, ...` (in column order) to `T` |
| `tN = SCAN T` | `tN` ← every row of table `T` |
| `tN = FILTER tM, a op b` | `tN` ← the rows of `tM` for which `a op b` is true; `op` ∈ `= != < <= > >=` |
| `tN = PROJECT tM, [c1, c2]` | `tN` ← rows of `tM` keeping only columns `c1, c2` (`[*]` keeps all) |
| `RETURN tN` | Emit row set `tN` as the result of a `SELECT` |
| `SET c = v` | Pending per-row assignment of value `v` to column `c` (used by `UPDATE`) |
| `UPDATE T, tN` | Apply the pending `SET`s to the rows `tN` of `T` |
| `DELETE T, tN` | Delete the rows `tN` from `T` |
| `tN = a + b` (also `-`, `*`, `/`) | Arithmetic on two operands |
| `tN = NEG a` | Unary minus |
| `tN = a` | Copy (`ASSIGN`); produced by the optimizer |

An **operand** is a literal (`80`, `8.5`, `'Aman'`, `TRUE`), a column name (`marks`), or a temporary (`t3`).

### A.4 Translation Scheme

| AST node | TAC emitted |
|---|---|
| `CREATE TABLE T (c1 T1, ...)` | `CREATE_TABLE T` then one `COLUMN ci, Ti -> T` per column |
| `INSERT INTO T VALUES (e1, ...)` | code for each `ei`, then `INSERT T, v1, ...` |
| `SELECT cols FROM T [WHERE l op r]` | `t1 = SCAN T`; [code for `l`, `r`; `t2 = FILTER t1, l op r`]; `t3 = PROJECT t2, [cols]`; `RETURN t3` |
| `UPDATE T SET c = e, ... [WHERE ...]` | `SCAN` [`FILTER`]; for each assignment: code for `e`, `SET c = v`; then `UPDATE T, rows` |
| `DELETE FROM T [WHERE ...]` | `SCAN` [`FILTER`]; `DELETE T, rows` |
| `e1 op e2` (arithmetic) | code for `e1`, code for `e2`, `tN = v1 op v2` |
| `-e` | code for `e`, `tN = NEG v` (`+e` emits nothing extra) |
| literal / column | no instruction; used directly as an operand |

### A.5 Algorithm (Pseudocode)

```text
FUNCTION generate(program):
    code <- empty list; tempCount <- 0
    FOR EACH stmt IN program.statements:
        SWITCH stmt:
            CreateTable: code.add(CREATE_TABLE stmt.table)
                         FOR EACH col: code.add(COLUMN col.name, col.type -> stmt.table)
            Insert:      vals <- [ genExpr(e) FOR e IN stmt.values ]
                         code.add(INSERT stmt.table, vals)
            Select:      rows <- newTemp(); code.add(rows = SCAN stmt.table)
                         IF stmt.where: rows <- genFilter(stmt.where, rows)
                         out <- newTemp(); code.add(out = PROJECT rows, stmt.columns)
                         code.add(RETURN out)
            Update:      rows <- SCAN (+ genFilter if WHERE)
                         FOR EACH (col, e) IN stmt.assignments: code.add(SET col = genExpr(e))
                         code.add(UPDATE stmt.table, rows)
            Delete:      rows <- SCAN (+ genFilter if WHERE); code.add(DELETE stmt.table, rows)
    RETURN code

FUNCTION genFilter(cond, input):
    l <- genExpr(cond.left); r <- genExpr(cond.right)
    t <- newTemp(); code.add(t = FILTER input, l cond.op r); RETURN t

FUNCTION genExpr(e):
    IF e is literal OR column: RETURN its text
    IF e is BinaryExpr: a <- genExpr(e.left); b <- genExpr(e.right)
                        t <- newTemp(); code.add(t = a e.op b); RETURN t
    IF e is UnaryExpr '-': a <- genExpr(e.operand); t <- newTemp(); code.add(t = NEG a); RETURN t
```

### A.6 Example

```sql
SELECT name FROM Students WHERE marks > 40 + 40;
```

```text
t1 = SCAN Students
t2 = 40 + 40
t3 = FILTER t1, marks > t2
t4 = PROJECT t3, [name]
RETURN t4
```

---

## Chapter B: Code Optimization

### B.1 Role and Safety Rule

`minisql.optimization.CodeOptimizer` (Phase 5) rewrites the TAC list into a shorter equivalent list.
It must **preserve the program's observable meaning**. Two rules make that safe:

- Only compiler **temporaries** are ever replaced or removed. Column names are never propagated, because
  a column's value changes from row to row and from statement to statement.
- Statements with side effects (`CREATE_TABLE`, `COLUMN`, `INSERT`, `SCAN`, `FILTER`, `PROJECT`, `RETURN`,
  `SET`, `UPDATE`, `DELETE`) are never removed.

Because every temporary is assigned once (A.2), replacing a use of `tN` with the value it was given is
always correct. No data-flow analysis across branches is needed (TAC here has no jumps).

### B.2 Techniques Implemented (five)

| # | Technique | Rule | Example (real output) |
|---|---|---|---|
| 1 | **Constant folding** | Both operands are numeric literals: compute at compile time. Two INTs use integer arithmetic (`7 / 2 = 3`); otherwise FLOAT. Division by zero is never folded. | `t2 = 40 + 40` ⇒ `t2 = 80` |
| 2 | **Constant propagation** | Replace later uses of a temporary holding a constant, including inside `FILTER` conditions and `INSERT` value lists | `FILTER t1, marks > t2` ⇒ `FILTER t1, marks > 80` |
| 3 | **Algebraic simplification** | `x+0`, `0+x`, `x-0`, `x*1`, `1*x`, `x/1` ⇒ `x` | `t5 = stock * 1` ⇒ `t5 = stock` |
| 4 | **Copy propagation** | Replace later uses of a temporary that is a copy of another operand | `FILTER t4, t5 >= 20` ⇒ `FILTER t4, stock >= 20` |
| 5 | **Dead-code elimination** | Remove arithmetic/copy instructions whose temporary is never used | `t2 = 80` removed |

The techniques feed each other: folding creates constants, propagation moves them into their uses,
and that leaves the defining instructions unused, so dead-code elimination removes them.

### B.3 Algorithm (Pseudocode)

```text
FUNCTION optimize(code):
    RETURN eliminateDeadCode(forwardPass(code))

FUNCTION forwardPass(code):
    constants <- {}; copies <- {}; out <- []
    FOR EACH instr IN code:
        // propagation: rewrite operands using what is already known
        instr.arg1 <- replaceTemps(instr.arg1, constants then copies)
        instr.arg2 <- replaceTemps(instr.arg2, constants then copies)
        IF instr is arithmetic:
            IF both operands are numeric literals AND NOT (op = '/' AND b = 0):
                instr <- (result = evaluate(a op b))              // constant folding
            ELSE IF identity applies (x+0, x*1, ...):
                instr <- (result = x)                             // algebraic simplification
        IF instr is NEG of a numeric literal: instr <- (result = -literal)
        IF instr is (tN = v):
            IF v is a literal THEN constants[tN] <- v ELSE copies[tN] <- v
        out.add(instr)
    RETURN out

FUNCTION eliminateDeadCode(code):
    REPEAT
        used <- every name appearing in any arg1 or arg2 in code
        remove every arithmetic / NEG / copy instruction whose result is a temporary not in used
    UNTIL nothing was removed
    RETURN code
```

`replaceTemps` works token by token and skips quoted strings, so a temporary is found inside a
composite operand such as `marks > t2` or `1, t1, t3`, but text inside `'...'` is never changed.

### B.4 Before / After Evidence

Source (`testcases/valid/v6_optimization.sql`):

```sql
INSERT INTO Products VALUES (1, 2.5 * 4, 10 * 3 - 5);
SELECT id FROM Products WHERE stock * 1 >= (2 + 3) * 4;
UPDATE Products SET price = price + 0 WHERE id = -(5 - 6);
UPDATE Products SET stock = stock / 2 WHERE id = 7 / 2;
```

| Before (24 TAC instructions after the schema) | After (14) |
|---|---|
| `t1 = 2.5 * 4`<br>`t2 = 10 * 3`<br>`t3 = t2 - 5`<br>`INSERT Products, 1, t1, t3` | `INSERT Products, 1, 10.0, 25` |
| `t4 = SCAN Products`<br>`t5 = stock * 1`<br>`t6 = 2 + 3`<br>`t7 = t6 * 4`<br>`t8 = FILTER t4, t5 >= t7`<br>`t9 = PROJECT t8, [id]`<br>`RETURN t9` | `t4 = SCAN Products`<br>`t8 = FILTER t4, stock >= 20`<br>`t9 = PROJECT t8, [id]`<br>`RETURN t9` |
| `t10 = SCAN Products`<br>`t11 = 5 - 6`<br>`t12 = NEG t11`<br>`t13 = FILTER t10, id = t12`<br>`t14 = price + 0`<br>`SET price = t14`<br>`UPDATE Products, t13` | `t10 = SCAN Products`<br>`t13 = FILTER t10, id = 1`<br>`SET price = price`<br>`UPDATE Products, t13` |
| `t15 = SCAN Products`<br>`t16 = 7 / 2`<br>`t17 = FILTER t15, id = t16`<br>`t18 = stock / 2`<br>`SET stock = t18`<br>`UPDATE Products, t17` | `t15 = SCAN Products`<br>`t17 = FILTER t15, id = 3`<br>`t18 = stock / 2`<br>`SET stock = t18`<br>`UPDATE Products, t17` |

Total: **28 → 18 instructions**. `t18 = stock / 2` stays because `stock` is a column (not a constant)
and `t18` is used. The compiler prints a log line for every optimization it applies.

---

## Chapter C: Target Code Generation

### C.1 The Target Machine

`minisql.target.TargetCodeGenerator` (Phase 6) translates optimized TAC into instructions for a small,
documented **stack machine**. The machine has:

- an **operand stack** for values,
- **named temporaries** (`STORE t9` / `LOAD t9`),
- one **row-set register (RS)**: the rows the current statement works on.

Value instructions that involve a column are evaluated for each row in RS (column-at-a-time), the same
way the TAC treats them.

### C.2 Target Instruction Set

| Group | Instruction | Effect |
|---|---|---|
| Schema | `CREATE_TABLE T` | Create an empty table `T` |
| | `DEFINE_COLUMN T.c TYPE` | Add column `c` of type `TYPE` to `T` |
| Stack | `PUSH_INT n` / `PUSH_FLOAT f` / `PUSH_STR 's'` / `PUSH_BOOL b` | Push a constant |
| | `PUSH_COL c` | Push column `c` of the rows in RS |
| | `LOAD t` / `STORE t` | Push temporary `t` / pop the top of the stack into `t` |
| Arithmetic | `ADD` `SUB` `MUL` `DIV` | Pop `b`, pop `a`, push `a op b` |
| | `NEG` | Pop `a`, push `-a` |
| Row set | `LOAD_TABLE T` | RS ← all rows of `T` |
| | `FILTER_EQ` `FILTER_NE` `FILTER_LT` `FILTER_LE` `FILTER_GT` `FILTER_GE` | Pop `b`, pop `a`; keep only rows of RS where `a op b` |
| | `PROJECT c1, c2` / `PROJECT_ALL` | Keep only the listed columns of RS / keep all |
| | `RETURN` | Output RS as the query result |
| Writes | `INSERT_ROW T n` | Pop `n` values (pushed in column order) and append them as a row of `T` |
| | `SET_COL c` | Pop a value and record it as the new value of column `c` for the rows in RS |
| | `UPDATE_ROWS T` | Write the recorded `SET_COL` values to the rows of RS in `T` |
| | `DELETE_ROWS T` | Delete the rows of RS from `T` |

### C.3 TAC → Target Mapping

| TAC | Target code |
|---|---|
| `CREATE_TABLE T` | `CREATE_TABLE T` |
| `COLUMN c, TYPE -> T` | `DEFINE_COLUMN T.c TYPE` |
| `INSERT T, v1, ..., vn` | `push(v1)` … `push(vn)`, `INSERT_ROW T n` |
| `tN = SCAN T` | `LOAD_TABLE T` |
| `tN = FILTER tM, a op b` | `push(a)`, `push(b)`, `FILTER_<op>` |
| `tN = PROJECT tM, [cols]` | `PROJECT cols` (or `PROJECT_ALL` for `*`) |
| `RETURN tN` | `RETURN` |
| `SET c = v` | `push(v)`, `SET_COL c` |
| `UPDATE T, tN` / `DELETE T, tN` | `UPDATE_ROWS T` / `DELETE_ROWS T` |
| `tN = a op b` | `push(a)`, `push(b)`, `ADD`/`SUB`/`MUL`/`DIV`, `STORE tN` |
| `tN = NEG a` | `push(a)`, `NEG`, `STORE tN` |
| `tN = a` | `push(a)`, `STORE tN` |

`push(x)` picks the instruction from the operand's form: integer → `PUSH_INT`, decimal → `PUSH_FLOAT`,
quoted → `PUSH_STR`, `TRUE`/`FALSE` → `PUSH_BOOL`, temporary → `LOAD`, anything else → `PUSH_COL`.

Row-set temporaries need no instruction of their own: within one statement the row set always flows
from `SCAN` to `FILTER` to `PROJECT`/`UPDATE`/`DELETE` in order, so it lives in RS.

### C.4 Algorithm (Pseudocode)

```text
FUNCTION generateTarget(tac):
    out <- []
    FOR EACH i IN tac:
        SWITCH i.opcode:
            CREATE_TABLE: out.add("CREATE_TABLE " + i.arg1)
            COLUMN:       out.add("DEFINE_COLUMN " + i.result + "." + i.arg1 + " " + i.arg2)
            INSERT:       vals <- split(i.arg2, ','); FOR v IN vals: out.add(push(v))
                          out.add("INSERT_ROW " + i.arg1 + " " + size(vals))
            SCAN:         out.add("LOAD_TABLE " + i.arg1)
            FILTER:       (a, op, b) <- split(i.arg2, ' ')
                          out.add(push(a)); out.add(push(b)); out.add("FILTER_" + name(op))
            PROJECT:      out.add(i.arg2 = "*" ? "PROJECT_ALL" : "PROJECT " + i.arg2)
            RETURN:       out.add("RETURN")
            SET:          out.add(push(i.arg2)); out.add("SET_COL " + i.arg1)
            UPDATE:       out.add("UPDATE_ROWS " + i.arg1)
            DELETE:       out.add("DELETE_ROWS " + i.arg1)
            ASSIGN:       out.add(push(i.arg1)); out.add("STORE " + i.result)
            NEG:          out.add(push(i.arg1)); out.add("NEG"); out.add("STORE " + i.result)
            + - * /:      out.add(push(i.arg1)); out.add(push(i.arg2))
                          out.add(ADD | SUB | MUL | DIV); out.add("STORE " + i.result)
    RETURN out
```

### C.5 Example

`SELECT name FROM Students WHERE marks > 40 + 40;` after optimization becomes:

```text
LOAD_TABLE Students
PUSH_COL marks
PUSH_INT 80
FILTER_GT
PROJECT name
RETURN
```

---

## Chapter D: Member 3 Contributions to Shared Chapters

### D.1 Implementation Details

| Class | Responsibility |
|---|---|
| `minisql.intermediate.TACInstruction` | One TAC instruction; printing; equality |
| `minisql.intermediate.TACGenerator` | Phase 4: AST → TAC |
| `minisql.intermediate.TACOperands` | Operand helpers shared by Phases 5 and 6 (temporary / literal detection, quote-aware replace and split) |
| `minisql.optimization.CodeOptimizer` | Phase 5: five optimizations + log of what was applied |
| `minisql.target.TargetCodeGenerator` | Phase 6: TAC → stack-machine code |

### D.2 Tests (Member 3 Scope)

| ID | File | Checks |
|---|---|---|
| V4 | `testcases/valid/v4_select_where.sql` | TAC for `SELECT … WHERE`; `40 + 40` folded and propagated |
| V5 | `testcases/valid/v5_update_delete.sql` | TAC and target code for `UPDATE` and `DELETE` |
| V6 | `testcases/valid/v6_optimization.sql` | All five optimizations; integer division; negative constants |
| V7 | `testcases/valid/v7_all_core_queries.sql` | Full program through target code |

Results: [outputs/test_results.md](../outputs/test_results.md); full TAC / optimized TAC / target code
for each test in `outputs/<test>.txt`.

### D.3 Limitations and Future Enhancements

- The target code is not executed. A small interpreter for the stack machine would turn the compiler
  into a working in-memory database and allow checking results, not only code.
- Common-subexpression elimination is not implemented. It is safe only within one statement (column
  values differ between statements), which would need statement boundaries in the TAC.
- `SET c = c` (left after simplifying `c + 0`) could be removed as a no-op assignment.
