# MiniSQL – Language Specification

**Project:** Compiler Design – MiniSQL Compiler  
**Version:** 1.0  
**Implementation Language:** Java

## 1. Supported SQL Statements

MiniSQL is a restricted SQL-like language that supports the following statements:

| Statement | Description | Example |
|---|---|---|
| CREATE TABLE | Creates a table with columns and data types | `CREATE TABLE Students (id INT, name TEXT);` |
| INSERT INTO | Defines insertion of values into a table | `INSERT INTO Students VALUES (1, 'Aman');` |
| SELECT | Selects specific or all columns | `SELECT name FROM Students;` |
| UPDATE | Defines modification of column values | `UPDATE Students SET marks = 90 WHERE id = 1;` |
| DELETE | Defines deletion of records using a condition | `DELETE FROM Students WHERE id = 1;` |

All statements must terminate with a semicolon (`;`).

## 2. Keywords

The following reserved keywords are supported:

```text
CREATE
TABLE
INSERT
INTO
VALUES
SELECT
FROM
WHERE
UPDATE
SET
DELETE
INT
FLOAT
TEXT
BOOLEAN
TRUE
FALSE
```

Keywords are case-insensitive.

## 3. Data Types

| Data Type | Description | Example |
|---|---|---|
| INT | Integer values | 10, 100 |
| FLOAT | Decimal values | 10.5, 25.75 |
| TEXT | String values | 'Aman', 'Hello' |
| BOOLEAN | Boolean values | TRUE, FALSE |

## 4. Operators

**Arithmetic Operators**

```text
+  -  *  /
```

**Relational Operators**

```text
=  !=  >  <  >=  <=
```

**Assignment Operator**

```text
=
```

The assignment operator is used in UPDATE statements.

## 5. Separators and Special Symbols

| Symbol | Description |
|---|---|
| `(` | Opening parenthesis |
| `)` | Closing parenthesis |
| `,` | Separates columns and values |
| `;` | Terminates a statement |
| `*` | Selects all columns |
| `.` | Decimal point in floating-point literals |

## 6. Identifiers

Identifiers represent table names and column names.

Examples:

```text
Students
student_id
marks
employeeName
```

Rules:
- Must begin with a letter or underscore.
- May contain letters, digits, and underscores.
- Cannot contain spaces or hyphens.
- Cannot be a reserved keyword.
- Identifiers are case-sensitive.

## 7. Literals

MiniSQL supports the following literal types:

| Type | Examples |
|---|---|
| Integer | `10`, `100`, `-5` |
| Float | `10.5`, `3.14` |
| String | `'Aman'`, `'Hello'` |
| Boolean | `TRUE`, `FALSE` |

String literals must be enclosed in single quotes.

## 8. Comments

Single-line comments begin with `--`.

Example:

```sql
-- Creating a student table
CREATE TABLE Students (id INT, name TEXT);
```

Comments are ignored by the lexical analyzer.

## 8a. Token Specification

The lexer (`minisql.lexer.Lexer`) groups characters into the following token categories (`minisql.lexer.TokenType`).

| Category | Token types | Pattern / examples |
|---|---|---|
| Keyword | `CREATE TABLE INSERT INTO VALUES SELECT FROM WHERE UPDATE SET DELETE` | case-insensitive words |
| Data type | `INT FLOAT TEXT BOOLEAN` | case-insensitive words |
| Boolean literal | `TRUE FALSE` | case-insensitive words |
| Identifier | `IDENTIFIER` | `[A-Za-z_][A-Za-z0-9_]*` that is not a keyword: `Students`, `marks` |
| Integer literal | `INTEGER_LITERAL` | `[0-9]+`: `10`, `90` |
| Float literal | `FLOAT_LITERAL` | `[0-9]+ '.' [0-9]+`: `25.5`, `8.75` |
| String literal | `STRING_LITERAL` | `'` any characters except `'` `'`: `'Aman'` |
| Arithmetic operator | `PLUS MINUS MULTIPLY DIVIDE` | `+ - * /` |
| Relational operator | `EQUAL NOT_EQUAL LESS_THAN LESS_THAN_EQUAL GREATER_THAN GREATER_THAN_EQUAL` | `= != < <= > >=` |
| Separator | `LEFT_PAREN RIGHT_PAREN COMMA SEMICOLON` | `( ) , ;` |
| Comment | *(discarded)* | `--` up to the end of the line |
| End of input | `EOF` | added after the last token |

Whitespace (space, tab, carriage return, newline) separates tokens and is discarded.
Every token records the line and column where it starts. Any other character
(for example `@`, `#`, or a lone `!`) and a string with no closing quote are **lexical errors**.

A minus sign written directly in front of a number (`-5`, `-7.25`) is read by the
parser as a negative literal; anywhere else (`-(5 - 6)`, `-marks`) it is unary minus.

## 8b. Context-Free Grammar

The grammar below is implemented exactly by the recursive-descent parser
`minisql.parser.Parser` (one method per non-terminal). `{ X }` means zero or more
repetitions of X and `[ X ]` means X is optional. Terminals are in capitals or quotes.

```text
Program      -> { Statement } EOF
Statement    -> CreateStmt | InsertStmt | SelectStmt | UpdateStmt | DeleteStmt

CreateStmt   -> CREATE TABLE ID '(' ColumnDef { ',' ColumnDef } ')' ';'
ColumnDef    -> ID DataType
DataType     -> INT | FLOAT | TEXT | BOOLEAN

InsertStmt   -> INSERT INTO ID VALUES '(' Expr { ',' Expr } ')' ';'

SelectStmt   -> SELECT SelectList FROM ID [ WHERE Condition ] ';'
SelectList   -> '*' | ID { ',' ID }

UpdateStmt   -> UPDATE ID SET Assignment { ',' Assignment } [ WHERE Condition ] ';'
Assignment   -> ID '=' Expr

DeleteStmt   -> DELETE FROM ID [ WHERE Condition ] ';'

Condition    -> Expr RelOp Expr
RelOp        -> '=' | '!=' | '<' | '>' | '<=' | '>='

Expr         -> Term { ( '+' | '-' ) Term }
Term         -> Factor { ( '*' | '/' ) Factor }
Factor       -> ( '+' | '-' ) Factor | Literal | ID | '(' Expr ')'
Literal      -> INTEGER_LITERAL | FLOAT_LITERAL | STRING_LITERAL | TRUE | FALSE
```

**Precedence and associativity.** `*` and `/` bind tighter than `+` and `-`; all four are
left-associative (`10 - 3 - 2` is `(10 - 3) - 2`). Unary `+`/`-` binds tightest.
Parentheses override precedence. A condition contains exactly one relational operator.

**Why this grammar suits recursive descent.** It has no left recursion (repetition is
written with `{ }` instead), and every alternative starts with a different token, so one
token of lookahead (LL(1)) always decides which rule to apply.

**Grammar vs. semantic rules.** `WHERE` is optional in the grammar for `UPDATE` and `DELETE`;
the rule that Version 1.0 requires it is checked in semantic analysis, so the error message
can explain the rule rather than report a generic syntax error.

## 9. Language Constraints

- Every SQL statement must end with a semicolon.
- Table and column names must follow identifier rules.
- CREATE TABLE must contain at least one column.
- INSERT values must be separated by commas.
- SELECT must contain a column list or `*`, followed by FROM and a table name.
- WHERE supports comparison-based conditions.
- UPDATE and DELETE require a WHERE condition in Version 1.0.
- Table and column names of the form `t<digits>` (`t1`, `t25`) are reserved for compiler temporaries.
- Data type compatibility and declaration validity are checked during semantic analysis.

## 10. Scope and Limitations

MiniSQL is a restricted SQL-like language and does not implement the complete SQL standard.

The initial version does not include:
- JOIN operations
- GROUP BY and HAVING
- ORDER BY and LIMIT
- Subqueries
- Combined AND/OR conditions
- Actual database connectivity or query execution

These features may be considered as future enhancements.

## 11. Compiler Input Example

```sql
CREATE TABLE Students (
    id INT,
    name TEXT,
    marks INT
);

INSERT INTO Students VALUES (1, 'Aman', 90);

SELECT name, marks
FROM Students
WHERE marks > 80;
```

The compiler processes this input through lexical analysis, syntax analysis, semantic analysis, intermediate code generation, code optimization, and target code generation.