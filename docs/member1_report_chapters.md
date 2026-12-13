# MiniSQL Compiler: Member 1 Report Chapters

Draft chapters assigned to **Member 1** in the project plan (Section 7: *Final Report Chapter Division*):
Lexical Analysis Design, Syntax Analysis Design, and Member 1's contribution to Error Handling.
The language itself (keywords, tokens, grammar) is defined in [language_specification.md](language_specification.md).

---

## Chapter A: Lexical Analysis Design

### A.1 Role in the Pipeline

The lexical analyzer (`minisql.lexer.Lexer`) is Phase 1. It reads the raw source text one character
at a time and groups characters into **tokens**: the smallest meaningful units of the language
(keywords, identifiers, literals, operators, separators). Whitespace and comments are discarded.
Each token is a `Token` object holding its type (`TokenType`), its lexeme (the exact source text),
and the line and column where it starts. The output is a `List<Token>` that always ends with an `EOF` token.

| Input | Output | Errors reported |
|---|---|---|
| Source text (`String`) | `List<Token>` ending in `EOF` | Invalid characters, unterminated string literals |

### A.2 Token Categories

| Category | Examples | Notes |
|---|---|---|
| Keyword | `SELECT`, `FROM`, `WHERE`, `CREATE`, `TABLE`, `INSERT`, `INTO`, `VALUES`, `UPDATE`, `SET`, `DELETE` | Case-insensitive |
| Data type | `INT`, `FLOAT`, `TEXT`, `BOOLEAN` | Case-insensitive |
| Identifier | `Students`, `marks`, `student_id` | Letter or `_` first, then letters, digits, `_`; case-sensitive |
| Literal | `10`, `25.5`, `'Aman'`, `TRUE` | Integer, float, string, boolean |
| Operator | `+ - * /`, `= != < <= > >=` | `<=`, `>=`, `!=` are two-character tokens |
| Separator | `(`, `)`, `,`, `;` | |
| Comment | `-- text` | Skipped up to end of line |

### A.3 Design: A Hand-Written Scanner

The lexer is a hand-written scanner that works like a deterministic finite automaton (DFA). The first
character of each token decides which state to enter:

```text
            letter/_                      letter/digit/_
  START ───────────────> IN_WORD ──────────────┐ (loop)
    │                       │ other: emit KEYWORD or IDENTIFIER (keyword table lookup)
    │ digit                 │
    ├──────────────> IN_INT ── '.' + digit ──> IN_FLOAT ── other: emit FLOAT_LITERAL
    │                   │ other: emit INTEGER_LITERAL
    │ '                 │
    ├──────────────> IN_STRING ── ' : emit STRING_LITERAL
    │                   │ end of input: LEXICAL ERROR (unterminated string)
    │ '-'  ── next '-' ──> IN_COMMENT (skip to end of line)
    │      ── otherwise: emit MINUS
    │ '<' '>' ── next '=' ? emit LESS_THAN_EQUAL / GREATER_THAN_EQUAL : emit LESS_THAN / GREATER_THAN
    │ '!'  ── next '=' ? emit NOT_EQUAL : LEXICAL ERROR
    │ ( ) , ; + * / =  ── emit the single-character token
    │ space, tab, CR   ── skip;  newline ── skip, line++, column = 1
    └ anything else    ── LEXICAL ERROR (invalid character)
```

Keywords are recognized with the **identifier-then-lookup** method: the scanner reads the whole
word as if it were an identifier, then checks a keyword table (case-insensitively). This keeps the
automaton small and makes adding a keyword a one-line change.

Two-character operators (`<=`, `>=`, `!=`) and comments (`--`) use **one character of lookahead**
(`match()`/`peek()`): the scanner checks the next character before deciding which token to emit.
The float rule uses two characters of lookahead (`peek()` and `peekNext()`) so that `25.` without a
following digit is not read as a float.

### A.4 Position Tracking

The scanner keeps `line` and `column` counters. Before each token it saves `startLine` and
`startColumn`. Tokens and errors are stamped with these saved values, so a diagnostic points at the
**first character** of the offending token, even for a string literal that runs over several lines.

### A.5 Algorithm (Pseudocode)

```text
FUNCTION scanTokens(source):
    tokens <- empty list
    WHILE not at end of source:
        start <- current; startLine <- line; startColumn <- column
        scanToken()
    append Token(EOF, "", line, column)
    RETURN tokens

FUNCTION scanToken():
    c <- advance()
    SWITCH c:
        CASE '(' ')' ',' ';' '+' '*' '/' '=': addToken(single-char type of c)
        CASE '-':  IF match('-') THEN skip characters until '\n'   // comment
                   ELSE addToken(MINUS)
        CASE '<':  addToken(match('=') ? LESS_THAN_EQUAL : LESS_THAN)
        CASE '>':  addToken(match('=') ? GREATER_THAN_EQUAL : GREATER_THAN)
        CASE '!':  IF match('=') THEN addToken(NOT_EQUAL)
                   ELSE lexicalError("invalid character '!'")
        CASE ' ', '\t', '\r': do nothing
        CASE '\n': line <- line + 1; column <- 1
        CASE '\'': readString()
        DEFAULT:
            IF isDigit(c)  THEN readNumber()
            ELSE IF isLetter(c) OR c = '_' THEN readWord()
            ELSE lexicalError("invalid character '" + c + "'")

FUNCTION readWord():
    WHILE isLetterOrDigit(peek()) OR peek() = '_': advance()
    text <- source[start .. current]
    addToken(KEYWORDS.get(uppercase(text)) OR IDENTIFIER)

FUNCTION readNumber():
    WHILE isDigit(peek()): advance()
    IF peek() = '.' AND isDigit(peekNext()):
        advance()
        WHILE isDigit(peek()): advance()
        addToken(FLOAT_LITERAL)
    ELSE addToken(INTEGER_LITERAL)

FUNCTION readString():
    WHILE not at end AND peek() != '\'':
        IF peek() = '\n' THEN line <- line + 1
        advance()
    IF at end THEN lexicalError("unterminated string literal"); RETURN
    advance()                                   // closing quote
    addToken(STRING_LITERAL)
```

**Complexity:** each character is read once, so lexing is O(n) in the length of the source.

### A.6 Example

Input: `SELECT name FROM Students WHERE marks > 80;`

| Line:Col | Token type | Lexeme |
|---|---|---|
| 1:1 | SELECT | `SELECT` |
| 1:8 | IDENTIFIER | `name` |
| 1:13 | FROM | `FROM` |
| 1:18 | IDENTIFIER | `Students` |
| 1:27 | WHERE | `WHERE` |
| 1:33 | IDENTIFIER | `marks` |
| 1:39 | GREATER_THAN | `>` |
| 1:41 | INTEGER_LITERAL | `80` |
| 1:43 | SEMICOLON | `;` |
| 1:44 | EOF | |

---

## Chapter B: Syntax Analysis Design

### B.1 Role in the Pipeline

The parser (`minisql.parser.Parser`) is Phase 2. It checks that the token sequence follows the
context-free grammar in [language_specification.md, section 8b](language_specification.md) and builds
an **Abstract Syntax Tree (AST)**: a tree of `minisql.ast` objects (`Program`, `CreateTableStmt`,
`InsertStmt`, `SelectStmt`, `UpdateStmt`, `DeleteStmt`, `Condition`, `BinaryExpr`, `UnaryExpr`,
`LiteralExpr`, `IdentifierExpr`, ...) that later phases walk instead of re-reading tokens.

| Input | Output | Errors reported |
|---|---|---|
| `List<Token>` | `Program` (AST root) | Missing keywords, delimiters, identifiers, clauses; malformed expressions |

### B.2 Parsing Technique: Recursive Descent

The parser is a hand-written **recursive-descent** (top-down, LL(1)) parser: there is one method per
grammar non-terminal, and each method consumes the tokens for its rule and returns an AST node.

| Non-terminal | Method |
|---|---|
| `Program` | `parse()` |
| `Statement` | `statement()`: chooses by the first token |
| `CreateStmt`, `InsertStmt`, `SelectStmt`, `UpdateStmt`, `DeleteStmt` | `createStatement()`, `insertStatement()`, ... |
| `DataType` | `dataType()` |
| `Condition` | `condition()` |
| `Expr`, `Term`, `Factor` | `expression()`, `term()`, `factor()` |

The grammar is suitable for recursive descent because:

1. **No left recursion.** Repetition such as `Expr -> Expr '+' Term` is written as `Expr -> Term { '+' Term }`
   and implemented with a `while` loop, which also gives left associativity.
2. **One-token lookahead is enough.** Every alternative starts with a different token
   (`CREATE`/`INSERT`/`SELECT`/`UPDATE`/`DELETE`, or `*` vs. `ID` in a select list), so `peek()` always
   decides which rule applies. No backtracking is needed.
3. **Precedence is encoded in the grammar.** `Expr` handles `+ -`, `Term` handles `* /`, `Factor`
   handles unary operators, literals, columns and parentheses. Lower rules bind tighter.

### B.3 Parse Tree vs. AST

The parser builds an AST directly rather than a full parse tree: tokens that carry no meaning after
parsing (`;`, `(`, `)`, `,`, `INTO`, `VALUES`, `FROM`) are checked but not stored, and parentheses only
affect the shape of the tree. For example `SELECT name FROM Students WHERE marks > 40 + 40;` becomes:

```text
Program
  Select
    Columns name
    From Students
    Where
      Compare >
        Column marks
        BinaryOp +
          Literal 40 : INT
          Literal 40 : INT
```

Every AST node keeps the line and column of the token it came from, so semantic errors can point at
the right place in the source.

### B.4 Algorithm (Pseudocode)

```text
FUNCTION parse():
    statements <- empty list
    WHILE peek() != EOF:
        TRY statements.add(statement())
        CATCH ParseError: synchronize()          // panic-mode recovery
    RETURN Program(statements)

FUNCTION statement():
    SWITCH peek().type:
        CREATE: RETURN createStatement()
        INSERT: RETURN insertStatement()
        SELECT: RETURN selectStatement()
        UPDATE: RETURN updateStatement()
        DELETE: RETURN deleteStatement()
        DEFAULT: syntaxError("expected a statement")

FUNCTION selectStatement():
    start <- advance()                           // SELECT
    IF match('*') THEN selectAll <- true
    ELSE
        columns.add(consume(ID, "expected a column name or '*' after SELECT"))
        WHILE match(','): columns.add(consume(ID, "expected a column name after ','"))
    consume(FROM, "expected 'FROM' after select list")
    table <- consume(ID, "expected a table name after FROM")
    where <- IF match(WHERE) THEN condition() ELSE null
    consume(';', "expected ';' at the end of SELECT statement")
    RETURN SelectStmt(selectAll, columns, table, where, start.position)

FUNCTION condition():
    left <- expression()
    IF peek() is not a relational operator THEN syntaxError("expected a comparison operator")
    op <- advance()
    right <- expression()
    RETURN Condition(left, op, right)

FUNCTION expression():                           // Expr -> Term { (+|-) Term }
    node <- term()
    WHILE peek() IN { '+', '-' }:
        op <- advance(); node <- BinaryExpr(node, op, term())
    RETURN node

FUNCTION term():                                 // Term -> Factor { (*|/) Factor }
    node <- factor()
    WHILE peek() IN { '*', '/' }:
        op <- advance(); node <- BinaryExpr(node, op, factor())
    RETURN node

FUNCTION factor():
    SWITCH peek().type:
        '+', '-': op <- advance()
                  IF peek() is a number THEN RETURN signed number literal
                  RETURN UnaryExpr(op, factor())
        INTEGER_LITERAL, FLOAT_LITERAL, STRING_LITERAL, TRUE, FALSE: RETURN LiteralExpr(advance())
        ID:  RETURN IdentifierExpr(advance())
        '(': advance(); e <- expression(); consume(')', "expected ')' after expression"); RETURN e
        DEFAULT: syntaxError("expected a value, column name or '(' in expression")

FUNCTION consume(type, message):
    IF peek().type = type THEN RETURN advance()
    syntaxError(message + ", but found " + describe(peek()))

FUNCTION synchronize():
    WHILE peek() != EOF:
        IF peek() = ';' THEN advance(); RETURN       // resume after this statement
        IF peek() starts a statement THEN RETURN      // resume at next statement
        advance()
```

The other statement methods follow the same pattern as `selectStatement()`, one `consume` per
terminal in the grammar rule. **Complexity:** each token is consumed once, so parsing is O(n).

### B.5 Syntax Error Recovery

On the first error in a statement the parser reports it, abandons that statement, and uses
**panic-mode recovery**: it skips tokens until just after the next `;`, or until a token that can
start a statement (`CREATE`, `INSERT`, `SELECT`, `UPDATE`, `DELETE`). This lets one run report
independent errors in different statements instead of stopping at the first one. Test **I6** shows
three syntax errors from three statements reported together.

---

## Chapter C: Error Handling (Member 1 Contribution)

Lexical and syntax diagnostics use the common format defined by Member 2 (`minisql.error`):
`<Phase> error: <message> at line <L>, column <C>.`

| Phase | Example input | Message produced |
|---|---|---|
| Lexical | `SELECT @name FROM Students;` | `Lexical error: invalid character '@' at line 1, column 8.` |
| Lexical | `INSERT INTO S VALUES ('Aman);` | `Lexical error: unterminated string literal at line 1, column 23.` |
| Lexical | `WHERE a ! 5` | `Lexical error: invalid character '!' (did you mean '!='?) at line 1, column 9.` |
| Syntax | `SELECT FROM Students;` | `Syntax error: expected a column name or '*' after SELECT, but found 'FROM' at line 1, column 8.` |
| Syntax | `INSERT Students VALUES (1);` | `Syntax error: expected 'INTO' after INSERT, but found 'Students' at line 1, column 8.` |
| Syntax | `SELECT id FROM T` *(no `;`)* | `Syntax error: expected ';' at the end of SELECT statement, but found end of input at line 1, column 17.` |

Every syntax message states **what was expected** and **what was actually found**, as the plan requires.

**Phase gating.** `minisql.Compiler` stops after any phase that reports errors. If the lexer reports
an error the parser is not run, so a bad character is never also reported as a confusing syntax error.
If the parser reports an error, semantic analysis is not run on the incomplete AST.

---

## Chapter D: Member 1 Contributions to Shared Chapters

### D.1 Implementation Details

| Class | Responsibility |
|---|---|
| `minisql.lexer.TokenType` | Enumeration of all token types |
| `minisql.lexer.Token` | Token record: type, lexeme, line, column |
| `minisql.lexer.Lexer` | Phase 1 scanner |
| `minisql.parser.Parser` | Phase 2 recursive-descent parser with panic-mode recovery |
| `minisql.parser.AstPrinter` | Prints the AST as an indented tree |
| `minisql.Compiler` | Runs all six phases with phase gating; formats the full report |
| `minisql.Main` | Command-line entry point |
| `minisql.TestRunner` | Runs every file in `testcases/` and writes `outputs/test_results.md` |

### D.2 Tests (Member 1 Scope)

| ID | File | Checks |
|---|---|---|
| V1–V5 | `testcases/valid/v1_*.sql` … `v5_*.sql` | Parsing of every statement type; keywords in lower case; comments |
| I1 | `testcases/invalid/i1_lexical_invalid_character.sql` | Invalid character `@` → lexical error with position |
| I2 | `testcases/invalid/i2_syntax_malformed_select.sql` | `SELECT FROM` → syntax error with expected token |
| I6 | `testcases/invalid/i6_syntax_error_recovery.sql` | Three syntax errors reported in one run |
| I7 | `testcases/invalid/i7_lexical_unterminated_string.sql` | Unterminated string → lexical error |

Results: [outputs/test_results.md](../outputs/test_results.md).

### D.3 Limitations and Future Enhancements

- Conditions allow one comparison; `AND`, `OR`, `NOT` and parenthesized conditions are a natural
  extension (add `OrCond -> AndCond { OR AndCond }`, `AndCond -> Comparison { AND Comparison }`).
- `ORDER BY`, `LIMIT`, `JOIN`, `GROUP BY` and subqueries are not in the grammar.
- String literals cannot contain a single quote (no `''` escape) and there are no block comments (`/* */`).
- `INSERT` must list values in column order (no `INSERT INTO T (col1, col2) VALUES ...`).
