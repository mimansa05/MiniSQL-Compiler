# MiniSQL Compiler — Member 2 Report Chapters

This document contains the complete draft chapters assigned to **Member 2** in [Compiler_Design_MiniSQL_Project_Plan.pdf](../../Compiler_Design_MiniSQL_Project_Plan.pdf) (Section 7: *Final Report Chapter Division*).

---

## Chapter A: Semantic Analysis and Symbol Table

### A.1 Role in the Compiler Pipeline
While lexical and syntax analysis verify that a MiniSQL query is composed of valid tokens and follows the Context-Free Grammar, they cannot check whether referenced tables exist, whether columns belong to the specified table, or whether operators and assigned values have compatible types. Phase 3 (**Semantic Analysis**) bridges syntax and code generation by validating meaning against a **Symbol Table** and annotating the Abstract Syntax Tree (AST) for downstream Intermediate Code Generation.

### A.2 Symbol Table Design and Scoping Rules
MiniSQL defines a **two-level static scope**:
1. **Global Scope (`GLOBAL`):** Holds all declared tables (`TableSymbol`), keyed by case-sensitive table name in declaration order via `LinkedHashMap`.
2. **Table Scope (`<TableName>`):** Each `TableSymbol` owns an ordered map of `ColumnSymbol` entries. Scoping columns inside their parent table ensures that two different tables (e.g., `Students` and `Courses`) can both declare an `id` column without conflict, while duplicate column names within the same table are rejected.

#### Symbol Table Attribute Schema

| Structure | Attribute | Type | Purpose |
| :--- | :--- | :--- | :--- |
| `TableSymbol` | `name` | `String` | Case-sensitive table identifier |
| `TableSymbol` | `scope` | `String` | `"GLOBAL"` |
| `TableSymbol` | `columnsByName` / `orderedColumns` | `Map` / `List<ColumnSymbol>` | Fast name lookup + ordered positional schema |
| `TableSymbol` | `line`, `column` | `int` | Source location of `CREATE TABLE` |
| `ColumnSymbol` | `name` | `String` | Case-sensitive column identifier |
| `ColumnSymbol` | `type` | `DataType` | `INT`, `FLOAT`, `TEXT`, or `BOOLEAN` |
| `ColumnSymbol` | `position` | `int` | 0-based column index (for positional `INSERT` and `SELECT *`) |
| `ColumnSymbol` | `scope` | `String` | Owning table name |
| `ColumnSymbol` | `line`, `column` | `int` | Source location of column declaration |

### A.3 Type System & Compatibility Matrix
MiniSQL supports four core types (`DataType`): `INT`, `FLOAT`, `TEXT`, and `BOOLEAN`.

| Operation / Context | Allowed Operand Types | Result / Rule |
| :--- | :--- | :--- |
| `INSERT` / `UPDATE SET` | Exact match (`T <- T`) or `FLOAT <- INT` (when `ALLOW_INT_TO_FLOAT_WIDENING = true`) | Valid assignment; all other combinations produce a semantic error |
| Arithmetic (`+`, `-`, `*`, `/`) | `INT`, `FLOAT` | `FLOAT` if either operand is `FLOAT`, otherwise `INT`; literal `/ 0` rejected |
| Unary (`+`, `-`) | `INT`, `FLOAT` | Same as operand type |
| Ordering (`<`, `<=`, `>`, `>=`) | `INT`, `FLOAT` | Numeric comparison only; `TEXT` or `BOOLEAN` rejected |
| Equality (`=`, `!=`) | Matching types, or any numeric pair (`INT`, `FLOAT`) | Valid comparison; e.g., `TEXT = INT` or `BOOLEAN = INT` rejected |

### A.4 Algorithms / Pseudocode

#### Algorithm 1: Symbol Table Lookup & Declaration
```text
FUNCTION declareTable(tableSymbol):
    IF tableSymbol.name EXISTS IN symbolTable.tables THEN
        RETURN false
    END IF
    symbolTable.tables[tableSymbol.name] <- tableSymbol
    RETURN true
END FUNCTION

FUNCTION resolveColumn(tableName, columnName):
    table <- symbolTable.tables[tableName]
    IF table IS NULL THEN
        RETURN NULL
    END IF
    RETURN table.columnsByName[columnName]
END FUNCTION
```

#### Algorithm 2: Semantic Analyzer Driver & Statement Validation
```text
FUNCTION analyze(program, symbolTable, errorReporter):
    IF errorReporter.hasFrontendErrors() THEN
        RETURN ValidatedProgram(program, symbolTable, valid = false)   // Phase gating
    END IF

    FOR EACH stmt IN program.statements DO
        CASE stmt OF
            CreateTableStmt:
                IF symbolTable.hasTable(stmt.tableName) THEN
                    reportSemantic("Table already declared", stmt.line, stmt.column)
                ELSE IF stmt.columns IS EMPTY THEN
                    reportSemantic("Table must declare at least one column", stmt.line, stmt.column)
                ELSE
                    table <- new TableSymbol(stmt.tableName)
                    FOR EACH col IN stmt.columns DO
                        IF NOT table.addColumn(col.name, col.type, col.line, col.column) THEN
                            reportSemantic("Duplicate column", col.line, col.column)
                        END IF
                    END FOR
                    symbolTable.declareTable(table)
                END IF

            InsertStmt:
                table <- symbolTable.lookupTable(stmt.tableName)
                FOR EACH expr IN stmt.values DO
                    resolveExpressionType(expr, scope = NULL)
                END FOR
                IF table IS NULL THEN
                    reportSemantic("Table not declared", stmt.line, stmt.column)
                ELSE
                    IF stmt.values.size != table.getColumnCount() THEN
                        reportSemantic("INSERT value count mismatch", stmt.line, stmt.column)
                    END IF
                    FOR i FROM 0 TO min(stmt.values.size, table.getColumnCount()) - 1 DO
                        targetCol <- table.getColumn(i)
                        actualType <- stmt.values[i].resolvedType
                        IF actualType != NULL AND NOT targetCol.type.isAssignableFrom(actualType) THEN
                            reportSemantic("Type mismatch", stmt.values[i].line, stmt.values[i].column)
                        END IF
                    END FOR
                END IF

            SelectStmt:
                table <- symbolTable.lookupTable(stmt.tableName)
                IF table IS NULL THEN
                    reportSemantic("Table not declared", stmt.line, stmt.column)
                ELSE
                    IF stmt.selectAll THEN
                        stmt.resolvedColumns <- table.getColumns()
                    ELSE
                        FOR EACH colName IN stmt.columns DO
                            col <- table.getColumn(colName)
                            IF col IS NULL THEN reportSemantic("Column not declared")
                            ELSE add col to stmt.resolvedColumns
                        END FOR
                    END IF
                    IF stmt.whereClause != NULL THEN
                        validateCondition(stmt.whereClause, table)
                    END IF
                END IF

            UpdateStmt:
                table <- symbolTable.lookupTable(stmt.tableName)
                IF stmt.whereClause IS NULL THEN
                    reportSemantic("UPDATE requires WHERE condition", stmt.line, stmt.column)
                END IF
                IF table IS NOT NULL THEN
                    FOR EACH assign IN stmt.assignments DO
                        col <- table.getColumn(assign.columnName)
                        rhsType <- resolveExpressionType(assign.value, table)
                        IF col IS NULL THEN reportSemantic("Column not declared")
                        ELSE IF rhsType != NULL AND NOT col.type.isAssignableFrom(rhsType) THEN
                            reportSemantic("Type mismatch in SET")
                        END IF
                    END FOR
                    IF stmt.whereClause != NULL THEN validateCondition(stmt.whereClause, table)
                END IF

            DeleteStmt:
                table <- symbolTable.lookupTable(stmt.tableName)
                IF stmt.whereClause IS NULL THEN
                    reportSemantic("DELETE requires WHERE condition", stmt.line, stmt.column)
                END IF
                IF table IS NOT NULL AND stmt.whereClause != NULL THEN
                    validateCondition(stmt.whereClause, table)
                END IF
        END CASE
    END FOR

    RETURN ValidatedProgram(program, symbolTable, valid = NOT errorReporter.hasAnyErrors())
END FUNCTION
```

#### Algorithm 3: Expression & Condition Type Resolution
```text
FUNCTION resolveExpressionType(expr, table):
    CASE expr OF
        LiteralExpr:
            expr.resolvedType <- expr.literalType
            RETURN expr.resolvedType
        IdentifierExpr:
            IF table IS NULL THEN reportSemantic("Identifier not allowed here"); RETURN NULL
            sym <- table.getColumn(expr.name)
            IF sym IS NULL THEN reportSemantic("Column not declared"); RETURN NULL
            expr.resolvedSymbol <- sym
            expr.resolvedType <- sym.type
            RETURN sym.type
        UnaryExpr:
            t <- resolveExpressionType(expr.operand, table)
            IF t != NULL AND NOT t.isNumeric() THEN reportSemantic("Numeric required"); RETURN NULL
            expr.resolvedType <- t
            RETURN t
        BinaryExpr:
            lt <- resolveExpressionType(expr.left, table)
            rt <- resolveExpressionType(expr.right, table)
            IF lt IS NULL OR rt IS NULL THEN RETURN NULL
            res <- DataType.numericResult(lt, rt)
            IF res IS NULL THEN reportSemantic("Numeric operands required"); RETURN NULL
            IF expr.operator == "/" AND isZeroLiteral(expr.right) THEN
                reportSemantic("Division by zero"); RETURN NULL
            END IF
            expr.resolvedType <- res
            RETURN res
    END CASE
END FUNCTION
```

---

## Chapter B: Error Handling

### B.1 Design Objective
The MiniSQL compiler must distinguish **lexical**, **syntax**, and **semantic** errors, include exact source coordinates (`line` and `column`), and guarantee that a failure in an earlier phase does not trigger misleading errors in a later phase.

### B.2 Common Diagnostic Architecture (`minisql.error`)
- **`ErrorPhase`:** Enum defining `LEXICAL` (`"Lexical error"`), `SYNTAX` (`"Syntax error"`), and `SEMANTIC` (`"Semantic error"`).
- **`CompilerError`:** Immutable diagnostic holding `(phase, message, line, column)` and formatting every error uniformly as:
  `<Phase> error: <message> at line <L>, column <C>.`
- **`ErrorReporter`:** Central collector shared across `Lexer`, `Parser`, and `SemanticAnalyzer`. Provides `hasErrors(ErrorPhase)` and `hasFrontendErrors()` (`LEXICAL || SYNTAX`).

### B.3 Phase-Specific Diagnostic Examples

| Phase | Example Query | Formatted Diagnostic |
| :--- | :--- | :--- |
| **Lexical** *(Member 1)* | `SELECT @name FROM Students;` | `Lexical error: Invalid character: @ at line 1, column 8.` |
| **Syntax** *(Member 1)* | `SELECT FROM Students;` | `Syntax error: expected a column name or '*' after SELECT, but found 'FROM' at line 1, column 8.` |
| **Semantic** *(Member 2)* | `SELECT age FROM Students;` | `Semantic error: Column 'age' is not declared in table 'Students' at line 2, column 8.` |

### B.4 Phase-Gating Coordination
`Lexer` accepts an optional `ErrorReporter` via `Lexer(String source, ErrorReporter reporter)` so lexical errors are recorded cleanly instead of being lost to `System.out`. Before `SemanticAnalyzer` traverses any AST, it checks `errorReporter.hasFrontendErrors()`; in `SemanticTest.testPhaseGatingOnLexicalError()`, scanning `SELECT @name FROM Students;` suppresses downstream semantic checks so only the root `Lexical error` is reported.

---

## Chapter C: Member 2 Contributions to Shared Chapters

### C.1 Implementation Details (Member 2 Modules)
- `minisql.error`: `ErrorPhase`, `CompilerError`, `ErrorReporter`.
- `minisql.symboltable`: `DataType`, `ColumnSymbol`, `TableSymbol`, `SymbolTable`.
- `minisql.semantic`: `SemanticAnalyzer`, `ValidatedProgram`, `SemanticTest`.
- `minisql.ast` *(built by Member 1's parser, `minisql.parser.Parser`)*: `AstNode`, `Program`, `Statement`, `CreateTableStmt`, `ColumnDef`, `InsertStmt`, `SelectStmt`, `UpdateStmt`, `DeleteStmt`, `Assignment`, `Condition`, `RelOp`, `Expr`, `LiteralExpr`, `IdentifierExpr`, `UnaryExpr`, `BinaryExpr`.

### C.2 Test Cases and Results (Member 2 Scope)
All 10 test groups in `minisql.semantic.SemanticTest` passed (`10 passed, 0 failed`), covering valid `CREATE`/`INSERT`/`SELECT`/`UPDATE`/`DELETE`, `SELECT *` resolution, arithmetic typing, multi-table column scoping, `INT -> FLOAT` widening, lexical phase gating, duplicate declarations, undeclared tables/columns, `INSERT` value-count/type mismatches, missing `WHERE` in `UPDATE`/`DELETE`, and invalid expression/condition types. Full input/expected/actual records are logged in [../outputs/member2_test_results.md](../outputs/member2_test_results.md).

### C.3 Limitations and Future Enhancements (Semantic & Symbol Table)
- **Compound Conditions (`AND` / `OR`):** Adding logical AST nodes (`LogicalExpr`) requires extending `validateCondition` to evaluate boolean sub-conditions with defined operator precedence.
- **Multi-Table `JOIN` & Qualified Names:** Supporting `Table.Column` references in `SELECT` and `WHERE` will require multi-table active scope lists and ambiguity checks when unqualified columns appear in multiple joined tables.
- **SQL Constraints (`PRIMARY KEY`, `NOT NULL`):** `TokenType` already defines `PRIMARY`, `KEY`, `NOT`, and `NULL`; future versions can store constraint flags on `ColumnSymbol` and enforce nullability/uniqueness checks.

---

## Chapter D: Conclusion and References *(Draft for Final Compilation)*

### D.1 Conclusion
The MiniSQL Compiler project demonstrates how a restricted SQL-like query language can be processed systematically across all classical compiler phases: lexical analysis, syntax analysis, semantic analysis with a structured symbol table, intermediate representation, optimization, and target code generation. Within this pipeline, the **Error Handling**, **Symbol Table**, and **Semantic Analysis** subsystems enforce schema integrity, static scoping, type safety, and phase-isolated diagnostics before intermediate code generation begins. Once Member 1's recursive-descent parser and Member 3's TAC/optimization/target-code backend are integrated, the end-to-end compiler delivers a verifiable educational model of modern query compilation. *(Update final test counts and backend screenshots here after Member 1 and Member 3 integration.)*

### D.2 References
1. Aho, A. V., Lam, M. S., Sethi, R., & Ullman, J. D. *Compilers: Principles, Techniques, and Tools* (2nd ed.). Pearson / Addison-Wesley.
2. Cooper, K. D., & Torczon, L. *Engineering a Compiler* (2nd ed.). Morgan Kaufmann.
3. MiniSQL Project Specification & Plan: [Compiler_Design_MiniSQL_Project_Plan.pdf](../../Compiler_Design_MiniSQL_Project_Plan.pdf) and [language_specification.md](language_specification.md).
