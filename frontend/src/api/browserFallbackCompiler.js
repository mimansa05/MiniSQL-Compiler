/**
 * Pure-JS browser fallback mirror of the 6-phase MiniSQL compiler + 15 testcases.
 * Used automatically ONLY when deployed on static hosting (e.g. Vercel) where
 * the local Java CLI bridge (/api/*) is unavailable. Local dev always uses Java.
 */

const KEYWORDS = {
  CREATE: "CREATE",
  TABLE: "TABLE",
  INSERT: "INSERT",
  INTO: "INTO",
  VALUES: "VALUES",
  SELECT: "SELECT",
  FROM: "FROM",
  WHERE: "WHERE",
  UPDATE: "UPDATE",
  SET: "SET",
  DELETE: "DELETE",
  INT: "INT",
  FLOAT: "FLOAT",
  CHAR: "CHAR",
  TEXT: "TEXT",
  BOOLEAN: "BOOLEAN",
  PRIMARY: "PRIMARY",
  KEY: "KEY",
  NOT: "NOT",
  NULL: "NULL",
  TRUE: "TRUE",
  FALSE: "FALSE",
};

const DATA_TYPES = new Set(["INT", "FLOAT", "TEXT", "BOOLEAN"]);
const KEYWORD_SET = new Set(Object.keys(KEYWORDS).filter((k) => k !== "TRUE" && k !== "FALSE"));
const LITERAL_SET = new Set(["INTEGER_LITERAL", "FLOAT_LITERAL", "STRING_LITERAL", "TRUE", "FALSE"]);
const OP_SET = new Set([
  "PLUS",
  "MINUS",
  "MULTIPLY",
  "DIVIDE",
  "EQUAL",
  "NOT_EQUAL",
  "LESS_THAN",
  "LESS_THAN_EQUAL",
  "GREATER_THAN",
  "GREATER_THAN_EQUAL",
]);
const SEP_SET = new Set(["LEFT_PAREN", "RIGHT_PAREN", "COMMA", "SEMICOLON", "DOT"]);

function categorize(type) {
  if (type === "EOF") return "eof";
  if (KEYWORD_SET.has(type)) return "keyword";
  if (type === "IDENTIFIER") return "identifier";
  if (LITERAL_SET.has(type)) return "literal";
  if (OP_SET.has(type)) return "operator";
  if (SEP_SET.has(type)) return "separator";
  return "other";
}

function makeError(phase, message, line, column) {
  const label = phase.charAt(0).toUpperCase() + phase.slice(1).toLowerCase();
  return {
    phase: phase.toUpperCase(),
    message,
    line,
    column,
    raw: `${label} error: ${message} at line ${line}, column ${column}.`,
  };
}

/** Phase 1: Lexer */
function runLexer(source) {
  const tokens = [];
  const errors = [];
  let line = 1;
  let col = 1;
  let i = 0;

  while (i < source.length) {
    const ch = source[i];
    if (ch === "\r") {
      i++;
      continue;
    }
    if (ch === "\n") {
      line++;
      col = 1;
      i++;
      continue;
    }
    if (ch === " " || ch === "\t") {
      col++;
      i++;
      continue;
    }
    if (ch === "-" && source[i + 1] === "-") {
      while (i < source.length && source[i] !== "\n") {
        i++;
      }
      continue;
    }
    if (ch === "'") {
      const startCol = col;
      const startLine = line;
      let val = "'";
      i++;
      col++;
      let closed = false;
      while (i < source.length && source[i] !== "\n") {
        const c = source[i];
        val += c;
        i++;
        col++;
        if (c === "'") {
          closed = true;
          break;
        }
      }
      if (!closed) {
        errors.push(makeError("LEXICAL", "unterminated string literal", startLine, startCol));
      } else {
        tokens.push({ line: startLine, column: startCol, type: "STRING_LITERAL", lexeme: val, category: "literal" });
      }
      continue;
    }
    if (/[0-9]/.test(ch)) {
      const startCol = col;
      let num = "";
      let isFloat = false;
      while (i < source.length && /[0-9]/.test(source[i])) {
        num += source[i++];
        col++;
      }
      if (source[i] === "." && /[0-9]/.test(source[i + 1] || "")) {
        isFloat = true;
        num += source[i++];
        col++;
        while (i < source.length && /[0-9]/.test(source[i])) {
          num += source[i++];
          col++;
        }
      }
      const type = isFloat ? "FLOAT_LITERAL" : "INTEGER_LITERAL";
      tokens.push({ line, column: startCol, type, lexeme: num, category: "literal" });
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      const startCol = col;
      let id = "";
      while (i < source.length && /[A-Za-z0-9_]/.test(source[i])) {
        id += source[i++];
        col++;
      }
      const upper = id.toUpperCase();
      const type = KEYWORDS[upper] || "IDENTIFIER";
      tokens.push({ line, column: startCol, type, lexeme: id, category: categorize(type) });
      continue;
    }

    const two = source.slice(i, i + 2);
    const twoMap = {
      "!=": "NOT_EQUAL",
      "<=": "LESS_THAN_EQUAL",
      ">=": "GREATER_THAN_EQUAL",
    };
    if (twoMap[two]) {
      tokens.push({ line, column: col, type: twoMap[two], lexeme: two, category: "operator" });
      i += 2;
      col += 2;
      continue;
    }

    const oneMap = {
      "+": "PLUS",
      "-": "MINUS",
      "*": "MULTIPLY",
      "/": "DIVIDE",
      "=": "EQUAL",
      "<": "LESS_THAN",
      ">": "GREATER_THAN",
      "(": "LEFT_PAREN",
      ")": "RIGHT_PAREN",
      ",": "COMMA",
      ";": "SEMICOLON",
      ".": "DOT",
    };
    if (oneMap[ch]) {
      const t = oneMap[ch];
      tokens.push({ line, column: col, type: t, lexeme: ch, category: categorize(t) });
      i++;
      col++;
      continue;
    }

    errors.push(makeError("LEXICAL", `invalid character '${ch}'`, line, col));
    i++;
    col++;
  }

  tokens.push({ line, column: col, type: "EOF", lexeme: "<end of input>", category: "eof" });
  return { tokens, errors };
}

/** Phase 2: Recursive-descent Parser with panic-mode recovery */
function runParser(tokens) {
  let pos = 0;
  const errors = [];
  const statements = [];

  const peek = () => tokens[pos] || tokens[tokens.length - 1];
  const check = (type) => peek().type === type;
  const advance = () => {
    const cur = peek();
    if (cur.type !== "EOF") pos++;
    return cur;
  };
  const sync = () => {
    while (!check("EOF")) {
      if (advance().type === "SEMICOLON") break;
    }
  };
  const expect = (type, msg) => {
    if (check(type)) return advance();
    const cur = peek();
    errors.push(makeError("SYNTAX", `${msg}, but found '${cur.lexeme}'`, cur.line, cur.column));
    throw new Error("PARSE_ERR");
  };

  function parsePrimary() {
    const cur = peek();
    if (check("INTEGER_LITERAL")) {
      advance();
      return { kind: "Literal", value: cur.lexeme, dataType: "INT", line: cur.line, column: cur.column };
    }
    if (check("FLOAT_LITERAL")) {
      advance();
      return { kind: "Literal", value: cur.lexeme, dataType: "FLOAT", line: cur.line, column: cur.column };
    }
    if (check("STRING_LITERAL")) {
      advance();
      return { kind: "Literal", value: cur.lexeme, dataType: "TEXT", line: cur.line, column: cur.column };
    }
    if (check("TRUE") || check("FALSE")) {
      advance();
      return {
        kind: "Literal",
        value: cur.type,
        dataType: "BOOLEAN",
        line: cur.line,
        column: cur.column,
      };
    }
    if (check("IDENTIFIER")) {
      advance();
      return { kind: "Column", name: cur.lexeme, line: cur.line, column: cur.column };
    }
    if (check("LEFT_PAREN")) {
      advance();
      const expr = parseExpr();
      expect("RIGHT_PAREN", "expected ')'");
      return expr;
    }
    errors.push(makeError("SYNTAX", `expected expression, but found '${cur.lexeme}'`, cur.line, cur.column));
    throw new Error("PARSE_ERR");
  }

  function parseUnary() {
    if (check("MINUS")) {
      const op = advance();
      return { kind: "UnaryOp", op: "-", operand: parseUnary(), line: op.line, column: op.column };
    }
    return parsePrimary();
  }

  function parseFactor() {
    let left = parseUnary();
    while (check("MULTIPLY") || check("DIVIDE")) {
      const op = advance();
      left = { kind: "BinaryOp", op: op.lexeme, left, right: parseUnary(), line: op.line, column: op.column };
    }
    return left;
  }

  function parseExpr() {
    let left = parseFactor();
    while (check("PLUS") || check("MINUS")) {
      const op = advance();
      left = { kind: "BinaryOp", op: op.lexeme, left, right: parseFactor(), line: op.line, column: op.column };
    }
    return left;
  }

  function parseCondition() {
    const left = parseExpr();
    const rels = new Set([
      "EQUAL",
      "NOT_EQUAL",
      "LESS_THAN",
      "LESS_THAN_EQUAL",
      "GREATER_THAN",
      "GREATER_THAN_EQUAL",
    ]);
    const cur = peek();
    if (!rels.has(cur.type)) {
      errors.push(makeError("SYNTAX", `expected relational operator, but found '${cur.lexeme}'`, cur.line, cur.column));
      throw new Error("PARSE_ERR");
    }
    advance();
    const right = parseExpr();
    return { op: cur.lexeme, left, right, line: cur.line, column: cur.column };
  }

  function parseStatement() {
    const start = peek();
    if (check("CREATE")) {
      advance();
      expect("TABLE", "expected 'TABLE' after CREATE");
      const table = expect("IDENTIFIER", "expected table name");
      expect("LEFT_PAREN", "expected '('");
      const columns = [];
      do {
        const col = expect("IDENTIFIER", "expected column name");
        const dt = peek();
        if (!DATA_TYPES.has(dt.type)) {
          errors.push(
            makeError(
              "SYNTAX",
              `expected a data type (INT, FLOAT, TEXT or BOOLEAN) for column '${col.lexeme}', but found '${dt.lexeme}'`,
              dt.line,
              dt.column
            )
          );
          throw new Error("PARSE_ERR");
        }
        advance();
        columns.push({ name: col.lexeme, type: dt.type, line: col.line, column: col.column });
      } while (check("COMMA") && advance());
      expect("RIGHT_PAREN", "expected ')'");
      expect("SEMICOLON", "expected ';' at the end of CREATE TABLE statement");
      return { kind: "CreateTable", table: table.lexeme, columns, line: start.line, column: start.column };
    }

    if (check("INSERT")) {
      advance();
      expect("INTO", "expected 'INTO' after INSERT");
      const table = expect("IDENTIFIER", "expected table name");
      expect("VALUES", "expected 'VALUES'");
      expect("LEFT_PAREN", "expected '('");
      const values = [];
      do {
        values.push(parseExpr());
      } while (check("COMMA") && advance());
      expect("RIGHT_PAREN", "expected ')'");
      expect("SEMICOLON", "expected ';' at the end of INSERT statement");
      return { kind: "Insert", table: table.lexeme, values, line: start.line, column: start.column };
    }

    if (check("SELECT")) {
      advance();
      let columns = [];
      if (check("MULTIPLY")) {
        advance();
        columns = ["*"];
      } else if (check("IDENTIFIER")) {
        do {
          columns.push(expect("IDENTIFIER", "expected column name").lexeme);
        } while (check("COMMA") && advance());
      } else {
        const cur = peek();
        errors.push(
          makeError(
            "SYNTAX",
            `expected a column name or '*' after SELECT, but found '${cur.lexeme}'`,
            cur.line,
            cur.column
          )
        );
        throw new Error("PARSE_ERR");
      }
      expect("FROM", "expected 'FROM'");
      const table = expect("IDENTIFIER", "expected table name");
      let where = null;
      if (check("WHERE")) {
        advance();
        where = parseCondition();
      }
      expect("SEMICOLON", "expected ';' at the end of SELECT statement");
      return { kind: "Select", columns, table: table.lexeme, where, line: start.line, column: start.column };
    }

    if (check("UPDATE")) {
      advance();
      const table = expect("IDENTIFIER", "expected table name");
      expect("SET", "expected 'SET'");
      const assignments = [];
      do {
        const col = expect("IDENTIFIER", "expected column name");
        expect("EQUAL", "expected '='");
        const expr = parseExpr();
        assignments.push({ column: col.lexeme, expr, line: col.line, colPos: col.column });
      } while (check("COMMA") && advance());
      let where = null;
      if (check("WHERE")) {
        advance();
        where = parseCondition();
      }
      expect("SEMICOLON", "expected ';' at the end of UPDATE statement");
      return { kind: "Update", table: table.lexeme, assignments, where, line: start.line, column: start.column };
    }

    if (check("DELETE")) {
      advance();
      expect("FROM", "expected 'FROM'");
      const table = expect("IDENTIFIER", "expected table name");
      let where = null;
      if (check("WHERE")) {
        advance();
        where = parseCondition();
      }
      expect("SEMICOLON", "expected ';' at the end of DELETE statement");
      return { kind: "Delete", table: table.lexeme, where, line: start.line, column: start.column };
    }

    const cur = peek();
    errors.push(makeError("SYNTAX", `unexpected token '${cur.lexeme}'`, cur.line, cur.column));
    throw new Error("PARSE_ERR");
  }

  while (!check("EOF")) {
    try {
      statements.push(parseStatement());
    } catch {
      sync();
    }
  }

  return { statements, errors };
}

function formatAst(statements) {
  const lines = ["Program"];
  function emitExpr(e, pad) {
    if (e.kind === "Literal") lines.push(`${pad}Literal ${e.value} : ${e.dataType}`);
    else if (e.kind === "Column") lines.push(`${pad}Column ${e.name}`);
    else if (e.kind === "UnaryOp") {
      lines.push(`${pad}UnaryOp ${e.op}`);
      emitExpr(e.operand, pad + "  ");
    } else if (e.kind === "BinaryOp") {
      lines.push(`${pad}BinaryOp ${e.op}`);
      emitExpr(e.left, pad + "  ");
      emitExpr(e.right, pad + "  ");
    }
  }

  for (const s of statements) {
    if (s.kind === "CreateTable") {
      lines.push(`  CreateTable ${s.table}`);
      for (const c of s.columns) lines.push(`    Column ${c.name} : ${c.type}`);
    } else if (s.kind === "Insert") {
      lines.push(`  Insert ${s.table}`);
      lines.push("    Values");
      for (const v of s.values) emitExpr(v, "      ");
    } else if (s.kind === "Select") {
      lines.push("  Select");
      lines.push(`    Columns ${s.columns.join(", ")}`);
      lines.push(`    From ${s.table}`);
      if (s.where) {
        lines.push("    Where");
        lines.push(`      Compare ${s.where.op}`);
        emitExpr(s.where.left, "        ");
        emitExpr(s.where.right, "        ");
      }
    } else if (s.kind === "Update") {
      lines.push(`  Update ${s.table}`);
      for (const a of s.assignments) {
        lines.push(`    Set ${a.column}`);
        emitExpr(a.expr, "      ");
      }
      if (s.where) {
        lines.push("    Where");
        lines.push(`      Compare ${s.where.op}`);
        emitExpr(s.where.left, "        ");
        emitExpr(s.where.right, "        ");
      }
    } else if (s.kind === "Delete") {
      lines.push(`  Delete ${s.table}`);
      if (s.where) {
        lines.push("    Where");
        lines.push(`      Compare ${s.where.op}`);
        emitExpr(s.where.left, "        ");
        emitExpr(s.where.right, "        ");
      }
    }
  }
  return lines;
}

function buildAstTree(lines) {
  const root = { id: "ast-root", label: "Root", depth: -1, children: [] };
  const stack = [root];
  lines.forEach((rawLine, index) => {
    const trimmed = rawLine.trim();
    if (!trimmed) return;
    const depth = Math.floor((rawLine.length - rawLine.trimStart().length) / 2);
    while (stack.length > 1 && stack[stack.length - 1].depth >= depth) stack.pop();
    const node = { id: `ast-${index}`, label: trimmed, depth, children: [] };
    stack[stack.length - 1].children.push(node);
    stack.push(node);
  });
  return root.children;
}

/** Phase 3: Semantic Analysis */
function runSemantic(statements) {
  const tables = new Map();
  const symbolTable = [];
  const errors = [];

  function typeOfExpr(tableName, expr) {
    if (expr.kind === "Literal") return expr.dataType;
    if (expr.kind === "Column") {
      const cols = tables.get(tableName);
      if (!cols || !cols.has(expr.name)) {
        errors.push(
          makeError("SEMANTIC", `Column '${expr.name}' is not declared in table '${tableName}'`, expr.line, expr.column)
        );
        return null;
      }
      return cols.get(expr.name);
    }
    if (expr.kind === "UnaryOp") {
      const t = typeOfExpr(tableName, expr.operand);
      if (t && t !== "INT" && t !== "FLOAT") {
        errors.push(makeError("SEMANTIC", `Unary '-' requires numeric operand, found ${t}`, expr.line, expr.column));
        return null;
      }
      return t;
    }
    if (expr.kind === "BinaryOp") {
      const lt = typeOfExpr(tableName, expr.left);
      const rt = typeOfExpr(tableName, expr.right);
      if (!lt || !rt) return null;
      if ((lt !== "INT" && lt !== "FLOAT") || (rt !== "INT" && rt !== "FLOAT")) {
        errors.push(
          makeError("SEMANTIC", `Arithmetic operator '${expr.op}' requires numeric operands, found ${lt} and ${rt}`, expr.line, expr.column)
        );
        return null;
      }
      return lt === "FLOAT" || rt === "FLOAT" ? "FLOAT" : "INT";
    }
    return null;
  }

  function compatible(expected, actual) {
    if (expected === actual) return true;
    return expected === "FLOAT" && actual === "INT";
  }

  function checkWhere(tableName, where) {
    const lt = typeOfExpr(tableName, where.left);
    const rt = typeOfExpr(tableName, where.right);
    if (!lt || !rt) return;
    if (where.op === "=" || where.op === "!=") {
      if (!compatible(lt, rt) && !compatible(rt, lt)) {
        errors.push(
          makeError("SEMANTIC", `Comparison '${where.op}' incompatible types ${lt} and ${rt}`, where.line, where.column)
        );
      }
    } else {
      if ((lt !== "INT" && lt !== "FLOAT") || (rt !== "INT" && rt !== "FLOAT")) {
        errors.push(
          makeError(
            "SEMANTIC",
            `Relational operator '${where.op}' requires numeric operands, found ${lt} and ${rt}`,
            where.line,
            where.column
          )
        );
      }
    }
  }

  for (const s of statements) {
    if (s.kind === "CreateTable") {
      if (tables.has(s.table)) {
        errors.push(makeError("SEMANTIC", `Table '${s.table}' is already declared`, s.line, s.column));
        continue;
      }
      const colMap = new Map();
      s.columns.forEach((c, idx) => {
        if (colMap.has(c.name)) {
          errors.push(
            makeError("SEMANTIC", `Duplicate column '${c.name}' in table '${s.table}'`, c.line, c.column)
          );
        } else {
          colMap.set(c.name, c.type);
          symbolTable.push({ table: s.table, column: c.name, type: c.type, position: idx, scope: s.table });
        }
      });
      tables.set(s.table, colMap);
    } else if (s.kind === "Insert") {
      if (!tables.has(s.table)) {
        errors.push(makeError("SEMANTIC", `Table '${s.table}' is not declared`, s.line, s.column));
        continue;
      }
      const cols = Array.from(tables.get(s.table).entries());
      if (s.values.length !== cols.length) {
        errors.push(
          makeError(
            "SEMANTIC",
            `INSERT into table '${s.table}' expects ${cols.length} value(s), but found ${s.values.length}`,
            s.line,
            s.column
          )
        );
        continue;
      }
      s.values.forEach((v, idx) => {
        const vt = typeOfExpr(s.table, v);
        const [colName, colType] = cols[idx];
        if (vt && !compatible(colType, vt)) {
          errors.push(
            makeError(
              "SEMANTIC",
              `Type mismatch for column '${colName}' in table '${s.table}': expected ${colType}, found ${vt}`,
              v.line,
              v.column
            )
          );
        }
      });
    } else if (s.kind === "Select") {
      if (!tables.has(s.table)) {
        errors.push(makeError("SEMANTIC", `Table '${s.table}' is not declared`, s.line, s.column));
        continue;
      }
      const colMap = tables.get(s.table);
      if (s.columns[0] !== "*") {
        for (const c of s.columns) {
          if (!colMap.has(c)) {
            errors.push(
              makeError("SEMANTIC", `Column '${c}' is not declared in table '${s.table}'`, s.line, s.column)
            );
          }
        }
      }
      if (s.where) checkWhere(s.table, s.where);
    } else if (s.kind === "Update") {
      if (!tables.has(s.table)) {
        errors.push(makeError("SEMANTIC", `Table '${s.table}' is not declared`, s.line, s.column));
        continue;
      }
      const colMap = tables.get(s.table);
      for (const a of s.assignments) {
        if (!colMap.has(a.column)) {
          errors.push(
            makeError("SEMANTIC", `Column '${a.column}' is not declared in table '${s.table}'`, a.line, a.colPos)
          );
          continue;
        }
        const expected = colMap.get(a.column);
        const vt = typeOfExpr(s.table, a.expr);
        if (vt && !compatible(expected, vt)) {
          errors.push(
            makeError(
              "SEMANTIC",
              `Type mismatch in SET for column '${a.column}' in table '${s.table}': expected ${expected}, found ${vt}`,
              a.expr.line,
              a.expr.column
            )
          );
        }
      }
      if (!s.where) {
        errors.push(
          makeError("SEMANTIC", `UPDATE statement on table '${s.table}' requires a WHERE condition`, s.line, s.column)
        );
      } else {
        checkWhere(s.table, s.where);
      }
    } else if (s.kind === "Delete") {
      if (!tables.has(s.table)) {
        errors.push(makeError("SEMANTIC", `Table '${s.table}' is not declared`, s.line, s.column));
        continue;
      }
      if (!s.where) {
        errors.push(
          makeError("SEMANTIC", `DELETE statement on table '${s.table}' requires a WHERE condition`, s.line, s.column)
        );
      } else {
        checkWhere(s.table, s.where);
      }
    }
  }

  return { symbolTable, errors };
}

/** Phase 4, 5, 6: TAC, Optimizer, Target Code */
function runBackendCodegen(statements) {
  let tempCounter = 1;
  const nextTemp = () => `t${tempCounter++}`;
  const tac = [];

  function emitExpr(e) {
    if (e.kind === "Literal") return e.value;
    if (e.kind === "Column") return e.name;
    if (e.kind === "UnaryOp") {
      const op = emitExpr(e.operand);
      const t = nextTemp();
      tac.push({ opcode: "NEG", result: t, arg1: op, arg2: null, text: `${t} = NEG ${op}` });
      return t;
    }
    const l = emitExpr(e.left);
    const r = emitExpr(e.right);
    const t = nextTemp();
    tac.push({ opcode: e.op, result: t, arg1: l, arg2: r, text: `${t} = ${l} ${e.op} ${r}` });
    return t;
  }

  for (const s of statements) {
    if (s.kind === "CreateTable") {
      tac.push({ opcode: "CREATE_TABLE", arg1: s.table, text: `CREATE_TABLE ${s.table}` });
      for (const c of s.columns) {
        tac.push({
          opcode: "COLUMN",
          result: s.table,
          arg1: c.name,
          arg2: c.type,
          text: `COLUMN ${c.name}, ${c.type} -> ${s.table}`,
        });
      }
    } else if (s.kind === "Insert") {
      const vals = s.values.map(emitExpr);
      tac.push({
        opcode: "INSERT",
        arg1: s.table,
        arg2: vals.join(", "),
        text: `INSERT ${s.table}, ${vals.join(", ")}`,
      });
    } else if (s.kind === "Select") {
      const scan = nextTemp();
      tac.push({ opcode: "SCAN", result: scan, arg1: s.table, text: `${scan} = SCAN ${s.table}` });
      let cur = scan;
      if (s.where) {
        const l = emitExpr(s.where.left);
        const r = emitExpr(s.where.right);
        const flt = nextTemp();
        tac.push({
          opcode: "FILTER",
          result: flt,
          arg1: cur,
          arg2: `${l} ${s.where.op} ${r}`,
          text: `${flt} = FILTER ${cur}, ${l} ${s.where.op} ${r}`,
        });
        cur = flt;
      }
      const proj = nextTemp();
      const cols = s.columns.join(", ");
      tac.push({ opcode: "PROJECT", result: proj, arg1: cur, arg2: cols, text: `${proj} = PROJECT ${cur}, [${cols}]` });
      tac.push({ opcode: "RETURN", arg1: proj, text: `RETURN ${proj}` });
    } else if (s.kind === "Update") {
      const scan = nextTemp();
      tac.push({ opcode: "SCAN", result: scan, arg1: s.table, text: `${scan} = SCAN ${s.table}` });
      let cur = scan;
      if (s.where) {
        const l = emitExpr(s.where.left);
        const r = emitExpr(s.where.right);
        const flt = nextTemp();
        tac.push({
          opcode: "FILTER",
          result: flt,
          arg1: cur,
          arg2: `${l} ${s.where.op} ${r}`,
          text: `${flt} = FILTER ${cur}, ${l} ${s.where.op} ${r}`,
        });
        cur = flt;
      }
      for (const a of s.assignments) {
        const val = emitExpr(a.expr);
        tac.push({ opcode: "SET", arg1: a.column, arg2: val, text: `SET ${a.column} = ${val}` });
      }
      tac.push({ opcode: "UPDATE", arg1: s.table, arg2: cur, text: `UPDATE ${s.table}, ${cur}` });
    } else if (s.kind === "Delete") {
      const scan = nextTemp();
      tac.push({ opcode: "SCAN", result: scan, arg1: s.table, text: `${scan} = SCAN ${s.table}` });
      let cur = scan;
      if (s.where) {
        const l = emitExpr(s.where.left);
        const r = emitExpr(s.where.right);
        const flt = nextTemp();
        tac.push({
          opcode: "FILTER",
          result: flt,
          arg1: cur,
          arg2: `${l} ${s.where.op} ${r}`,
          text: `${flt} = FILTER ${cur}, ${l} ${s.where.op} ${r}`,
        });
        cur = flt;
      }
      tac.push({ opcode: "DELETE", arg1: s.table, arg2: cur, text: `DELETE ${s.table}, ${cur}` });
    }
  }

  // Phase 5: Optimizer (folding, algebraic simplification, propagation, DCE)
  const consts = new Map();
  const copies = new Map();
  const optLog = [];
  const isNum = (s) => /^-?\d+(\.\d+)?$/.test(s || "");
  const isInt = (s) => /^-?\d+$/.test(s || "");

  const resolveOperand = (op) => {
    if (consts.has(op)) return consts.get(op);
    if (copies.has(op)) return copies.get(op);
    return op;
  };

  const pass1 = tac.map((ins) => {
    const clone = { ...ins };
    if (clone.opcode === "NEG") {
      const a = resolveOperand(clone.arg1);
      if (a !== clone.arg1) {
        optLog.push({ kind: "Constant propagation", detail: `in '${clone.text}', ${clone.arg1} => ${a}` });
        clone.arg1 = a;
      }
      if (isNum(clone.arg1)) {
        const folded = isInt(clone.arg1) ? String(-Number(clone.arg1)) : String(-Number(clone.arg1));
        optLog.push({ kind: "Constant folding", detail: `${clone.result} = NEG ${clone.arg1} => ${clone.result} = ${folded}` });
        consts.set(clone.result, folded);
        return { opcode: "ASSIGN", result: clone.result, arg1: folded, text: `${clone.result} = ${folded}` };
      }
    }
    if (["+", "-", "*", "/"].includes(clone.opcode)) {
      const a1 = resolveOperand(clone.arg1);
      const a2 = resolveOperand(clone.arg2);
      if (a1 !== clone.arg1 || a2 !== clone.arg2) {
        clone.arg1 = a1;
        clone.arg2 = a2;
      }
      if (isNum(clone.arg1) && isNum(clone.arg2)) {
        const n1 = Number(clone.arg1);
        const n2 = Number(clone.arg2);
        const bothInt = isInt(clone.arg1) && isInt(clone.arg2);
        let val = 0;
        if (clone.opcode === "+") val = n1 + n2;
        else if (clone.opcode === "-") val = n1 - n2;
        else if (clone.opcode === "*") val = n1 * n2;
        else if (clone.opcode === "/" && n2 !== 0) val = bothInt ? Math.trunc(n1 / n2) : n1 / n2;
        const valStr = bothInt ? String(val) : Number.isInteger(val) ? `${val}.0` : String(val);
        optLog.push({
          kind: "Constant folding",
          detail: `${clone.result} = ${clone.arg1} ${clone.opcode} ${clone.arg2} => ${clone.result} = ${valStr}`,
        });
        consts.set(clone.result, valStr);
        return { opcode: "ASSIGN", result: clone.result, arg1: valStr, text: `${clone.result} = ${valStr}` };
      }
      // Algebraic simplification
      if (
        (clone.opcode === "+" && clone.arg2 === "0") ||
        (clone.opcode === "-" && clone.arg2 === "0") ||
        (clone.opcode === "*" && clone.arg2 === "1") ||
        (clone.opcode === "/" && clone.arg2 === "1")
      ) {
        optLog.push({
          kind: "Algebraic simplification",
          detail: `${clone.result} = ${clone.arg1} ${clone.opcode} ${clone.arg2} => ${clone.result} = ${clone.arg1}`,
        });
        copies.set(clone.result, clone.arg1);
        return { opcode: "ASSIGN", result: clone.result, arg1: clone.arg1, text: `${clone.result} = ${clone.arg1}` };
      }
      if (clone.opcode === "*" && clone.arg1 === "1") {
        copies.set(clone.result, clone.arg2);
        return { opcode: "ASSIGN", result: clone.result, arg1: clone.arg2, text: `${clone.result} = ${clone.arg2}` };
      }
    }
    if (clone.opcode === "FILTER") {
      const [l, rel, r] = clone.arg2.split(" ");
      const nl = resolveOperand(l);
      const nr = resolveOperand(r);
      if (nl !== l || nr !== r) {
        optLog.push({ kind: "Copy/Constant propagation", detail: `in '${clone.text}', ${l} ${rel} ${r} => ${nl} ${rel} ${nr}` });
        clone.arg2 = `${nl} ${rel} ${nr}`;
        clone.text = `${clone.result} = FILTER ${clone.arg1}, ${clone.arg2}`;
      }
    }
    if (clone.opcode === "INSERT") {
      const parts = clone.arg2.split(",").map((s) => s.trim());
      const nextParts = parts.map(resolveOperand);
      if (nextParts.join(",") !== parts.join(",")) {
        clone.arg2 = nextParts.join(", ");
        clone.text = `INSERT ${clone.arg1}, ${clone.arg2}`;
      }
    }
    if (clone.opcode === "SET") {
      const nv = resolveOperand(clone.arg2);
      if (nv !== clone.arg2) {
        optLog.push({ kind: "Copy propagation", detail: `in '${clone.text}', ${clone.arg2} => ${nv}` });
        clone.arg2 = nv;
        clone.text = `SET ${clone.arg1} = ${nv}`;
      }
    }
    return clone;
  });

  // Dead-code elimination for unused ASSIGN temps
  const used = new Set();
  for (const ins of pass1) {
    if (ins.arg1) ins.arg1.split(/[,\s]+/).forEach((t) => used.add(t));
    if (ins.arg2) ins.arg2.split(/[,\s]+/).forEach((t) => used.add(t));
  }
  const optimizedTac = pass1.filter((ins) => {
    if (ins.opcode === "ASSIGN" && !used.has(ins.result)) {
      optLog.push({ kind: "Dead-code elimination", detail: `removed '${ins.text}' (${ins.result} is never used)` });
      return false;
    }
    return true;
  });

  // Phase 6: Target Stack Code
  const pushOp = (operand) => {
    if (/^-?\d+$/.test(operand)) return `PUSH_INT ${operand}`;
    if (/^-?\d+\.\d+$/.test(operand)) return `PUSH_FLOAT ${operand}`;
    if (operand.startsWith("'")) return `PUSH_STR ${operand}`;
    if (operand === "TRUE" || operand === "FALSE") return `PUSH_BOOL ${operand}`;
    if (/^t\d+$/.test(operand)) return `LOAD ${operand}`;
    return `PUSH_COL ${operand}`;
  };
  const relMap = { "=": "FILTER_EQ", "!=": "FILTER_NE", "<": "FILTER_LT", "<=": "FILTER_LE", ">": "FILTER_GT", ">=": "FILTER_GE" };
  const arithMap = { "+": "ADD", "-": "SUB", "*": "MUL", "/": "DIV" };
  const targetLines = [];
  for (const ins of optimizedTac) {
    if (ins.opcode === "CREATE_TABLE") targetLines.push(`CREATE_TABLE ${ins.arg1}`);
    else if (ins.opcode === "COLUMN") targetLines.push(`DEFINE_COLUMN ${ins.result}.${ins.arg1} ${ins.arg2}`);
    else if (ins.opcode === "INSERT") {
      const vals = ins.arg2.split(",").map((v) => v.trim());
      vals.forEach((v) => targetLines.push(pushOp(v)));
      targetLines.push(`INSERT_ROW ${ins.arg1} ${vals.length}`);
    } else if (ins.opcode === "SCAN") targetLines.push(`LOAD_TABLE ${ins.arg1}`);
    else if (ins.opcode === "FILTER") {
      const [l, op, r] = ins.arg2.split(" ");
      targetLines.push(pushOp(l), pushOp(r), relMap[op] || "FILTER_EQ");
    } else if (ins.opcode === "PROJECT") targetLines.push(ins.arg2 === "*" ? "PROJECT_ALL" : `PROJECT ${ins.arg2}`);
    else if (ins.opcode === "RETURN") targetLines.push("RETURN");
    else if (ins.opcode === "SET") targetLines.push(pushOp(ins.arg2), `SET_COL ${ins.arg1}`);
    else if (ins.opcode === "UPDATE") targetLines.push(`UPDATE_ROWS ${ins.arg1}`);
    else if (ins.opcode === "DELETE") targetLines.push(`DELETE_ROWS ${ins.arg1}`);
    else if (ins.opcode === "ASSIGN") targetLines.push(pushOp(ins.arg1), `STORE ${ins.result}`);
    else if (ins.opcode === "NEG") targetLines.push(pushOp(ins.arg1), "NEG", `STORE ${ins.result}`);
    else if (arithMap[ins.opcode]) {
      targetLines.push(pushOp(ins.arg1), pushOp(ins.arg2), arithMap[ins.opcode], `STORE ${ins.result}`);
    }
  }

  return {
    tac: tac.map((t, i) => ({ line: i + 1, instruction: t.text })),
    optimizedTac: optimizedTac.map((t, i) => ({ line: i + 1, instruction: t.text })),
    optimizationLog: optLog,
    targetCode: targetLines.map((raw, i) => {
      const sp = raw.indexOf(" ");
      return { line: i + 1, opcode: sp === -1 ? raw : raw.slice(0, sp), operands: sp === -1 ? "" : raw.slice(sp + 1), raw };
    }),
  };
}

/** Compiles MiniSQL in browser when Java API is unreachable (static deployment). */
export function compileInBrowser(source) {
  const started = performance.now();
  const tokenBreakdown = { keyword: 0, identifier: 0, literal: 0, operator: 0, separator: 0, eof: 0, other: 0 };

  const lex = runLexer(source);
  for (const t of lex.tokens) {
    tokenBreakdown[t.category] = (tokenBreakdown[t.category] || 0) + 1;
  }

  const base = {
    succeeded: false,
    failedPhase: null,
    sourceLines: source.split(/\r?\n/),
    tokens: lex.tokens,
    tokenBreakdown,
    astLines: [],
    astTree: [],
    symbolTable: [],
    tac: [],
    optimizedTac: [],
    optimizationLog: [],
    targetCode: [],
    errors: [],
    phasesReached: [1],
    rawReport: "",
  };

  if (lex.errors.length > 0) {
    base.failedPhase = "LEXICAL";
    base.errors = lex.errors;
    base.durationMs = Math.round((performance.now() - started) * 10) / 10;
    base.rawReport = lex.errors.map((e) => e.raw).join("\n");
    return base;
  }

  base.phasesReached.push(2);
  const parsed = runParser(lex.tokens);
  if (parsed.errors.length > 0) {
    base.failedPhase = "SYNTAX";
    base.errors = parsed.errors;
    base.durationMs = Math.round((performance.now() - started) * 10) / 10;
    base.rawReport = parsed.errors.map((e) => e.raw).join("\n");
    return base;
  }

  base.astLines = formatAst(parsed.statements);
  base.astTree = buildAstTree(base.astLines);

  base.phasesReached.push(3);
  const sem = runSemantic(parsed.statements);
  base.symbolTable = sem.symbolTable;
  if (sem.errors.length > 0) {
    base.failedPhase = "SEMANTIC";
    base.errors = sem.errors;
    base.durationMs = Math.round((performance.now() - started) * 10) / 10;
    base.rawReport = sem.errors.map((e) => e.raw).join("\n");
    return base;
  }

  base.phasesReached.push(4, 5, 6);
  const cg = runBackendCodegen(parsed.statements);
  base.tac = cg.tac;
  base.optimizedTac = cg.optimizedTac;
  base.optimizationLog = cg.optimizationLog;
  base.targetCode = cg.targetCode;
  base.succeeded = true;
  base.durationMs = Math.round((performance.now() - started) * 10) / 10;
  base.rawReport = [
    `=== PHASE 1: TOKENS (${base.tokens.length}) ===`,
    ...base.tokens.map((t) => `${t.line}:${t.column} ${t.type} ${t.lexeme}`),
    "\n=== PHASE 2: AST ===",
    ...base.astLines,
    "\n=== PHASE 5: OPTIMIZED TAC ===",
    ...base.optimizedTac.map((t) => `${t.line}  ${t.instruction}`),
    "\n=== PHASE 6: TARGET CODE ===",
    ...base.targetCode.map((t) => `${t.line}  ${t.raw}`),
    "\nCompilation SUCCEEDED.",
  ].join("\n");
  return base;
}

export const BUNDLED_TESTCASES = [
  {
    id: "V1",
    fileName: "v1_create_table.sql",
    folder: "valid",
    description: "Valid CREATE TABLE with all four data types",
    expected: "VALID",
    expectedErrors: [],
    source: `CREATE TABLE Students (\n    id INT,\n    name TEXT,\n    gpa FLOAT,\n    active BOOLEAN\n);`,
  },
  {
    id: "V2",
    fileName: "v2_insert.sql",
    folder: "valid",
    description: "Valid INSERT with matching value count and types (INT widens to FLOAT)",
    expected: "VALID",
    expectedErrors: [],
    source: `CREATE TABLE Students (id INT, name TEXT, gpa FLOAT, active BOOLEAN);\nINSERT INTO Students VALUES (1, 'Aman', 8.5, TRUE);\nINSERT INTO Students VALUES (2, 'Riya', 9, FALSE);\nINSERT INTO Students VALUES (-3, 'Kabir', -7.25, TRUE);`,
  },
  {
    id: "V3",
    fileName: "v3_select.sql",
    folder: "valid",
    description: "Valid SELECT of named columns and SELECT * from a declared table",
    expected: "VALID",
    expectedErrors: [],
    source: `CREATE TABLE Students (id INT, name TEXT, marks INT);\nSELECT name, marks FROM Students;\nselect * from Students;`,
  },
  {
    id: "V4",
    fileName: "v4_select_where.sql",
    folder: "valid",
    description: "Valid SELECT with WHERE; AST and TAC generated, 40 + 40 folded to 80",
    expected: "VALID",
    expectedErrors: [],
    source: `CREATE TABLE Students (id INT, name TEXT, marks INT);\nSELECT name FROM Students WHERE marks > 40 + 40;\nSELECT id, name FROM Students WHERE name = 'Aman';\nSELECT * FROM Students WHERE marks <= 100;`,
  },
  {
    id: "V5",
    fileName: "v5_update_delete.sql",
    folder: "valid",
    description: "Valid UPDATE and DELETE with WHERE conditions",
    expected: "VALID",
    expectedErrors: [],
    source: `CREATE TABLE Students (id INT, name TEXT, marks INT, active BOOLEAN);\nUPDATE Students SET marks = marks + 5, active = TRUE WHERE id = 1;\nDELETE FROM Students WHERE marks < 35;`,
  },
  {
    id: "V6",
    fileName: "v6_optimization.sql",
    folder: "valid",
    description: "Optimization showcase: folding, algebraic simplification, copy propagation, dead code",
    expected: "VALID",
    expectedErrors: [],
    source: `CREATE TABLE Products (id INT, price FLOAT, stock INT);\nINSERT INTO Products VALUES (1, 2.5 * 4, 10 * 3 - 5);\nSELECT id FROM Products WHERE stock * 1 >= (2 + 3) * 4;\nUPDATE Products SET price = price + 0 WHERE id = -(5 - 6);\nUPDATE Products SET stock = stock / 2 WHERE id = 7 / 2;`,
  },
  {
    id: "V7",
    fileName: "v7_all_core_queries.sql",
    folder: "valid",
    description: "All five core statements (CREATE, INSERT, SELECT, UPDATE, DELETE) in one program",
    expected: "VALID",
    expectedErrors: [],
    source: `CREATE TABLE Students (id INT, name TEXT, marks INT, gpa FLOAT, active BOOLEAN);\nINSERT INTO Students VALUES (1, 'Aman', 90, 8.5, TRUE);\nSELECT name, marks FROM Students;\nSELECT * FROM Students WHERE marks > 40 + 40;\nUPDATE Students SET marks = marks + 5 WHERE id = 1;\nDELETE FROM Students WHERE active = FALSE;`,
  },
  {
    id: "I1",
    fileName: "i1_lexical_invalid_character.sql",
    folder: "invalid",
    description: "Unknown character in query is a lexical error",
    expected: "LEXICAL",
    expectedErrors: ["invalid character '@'"],
    source: `CREATE TABLE Students (id INT, name TEXT);\nSELECT @name FROM Students;`,
  },
  {
    id: "I2",
    fileName: "i2_syntax_malformed_select.sql",
    folder: "invalid",
    description: "Malformed SELECT (missing column list) is a syntax error",
    expected: "SYNTAX",
    expectedErrors: ["expected a column name or '*' after SELECT"],
    source: `CREATE TABLE Students (id INT, name TEXT);\nSELECT FROM Students;`,
  },
  {
    id: "I3",
    fileName: "i3_undeclared_table_or_column.sql",
    folder: "invalid",
    description: "SELECT of an undeclared column and an undeclared table",
    expected: "SEMANTIC",
    expectedErrors: ["Column 'age' is not declared", "Table 'Teachers' is not declared"],
    source: `CREATE TABLE Students (id INT, name TEXT, marks INT);\nSELECT age FROM Students;\nSELECT name FROM Teachers;`,
  },
  {
    id: "I4",
    fileName: "i4_insert_value_count_mismatch.sql",
    folder: "invalid",
    description: "INSERT with the wrong number of values",
    expected: "SEMANTIC",
    expectedErrors: ["expects 3 value(s), but found 2"],
    source: `CREATE TABLE Students (id INT, name TEXT, marks INT);\nINSERT INTO Students VALUES (1, 'Aman');`,
  },
  {
    id: "I5",
    fileName: "i5_type_mismatch.sql",
    folder: "invalid",
    description: "Type mismatch in INSERT, UPDATE SET and WHERE",
    expected: "SEMANTIC",
    expectedErrors: ["Type mismatch for column 'id'", "Type mismatch in SET for column 'marks'"],
    source: `CREATE TABLE Students (id INT, name TEXT, marks INT);\nINSERT INTO Students VALUES ('Aman', 'Riya', 90);\nUPDATE Students SET marks = TRUE WHERE id = 1;\nSELECT name FROM Students WHERE name > 10;`,
  },
  {
    id: "I6",
    fileName: "i6_syntax_error_recovery.sql",
    folder: "invalid",
    description: "Several syntax errors reported in one run (panic-mode recovery)",
    expected: "SYNTAX",
    expectedErrors: ["expected 'INTO' after INSERT", "expected a data type"],
    source: `INSERT Students VALUES (1, 'Aman');\nCREATE TABLE Teachers (id INT, name);\nSELECT id FROM Teachers WHERE id = 1\nDELETE FROM Teachers WHERE id = 2;`,
  },
  {
    id: "I7",
    fileName: "i7_lexical_unterminated_string.sql",
    folder: "invalid",
    description: "String literal without a closing quote is a lexical error",
    expected: "LEXICAL",
    expectedErrors: ["unterminated string literal"],
    source: `CREATE TABLE Students (id INT, name TEXT);\nINSERT INTO Students VALUES (1, 'Aman);`,
  },
  {
    id: "I8",
    fileName: "i8_semantic_declarations.sql",
    folder: "invalid",
    description: "Duplicate table, duplicate column, UPDATE/DELETE without WHERE",
    expected: "SEMANTIC",
    expectedErrors: ["Table 'Students' is already declared", "Duplicate column 'id'"],
    source: `CREATE TABLE Students (id INT, name TEXT);\nCREATE TABLE Students (id INT);\nCREATE TABLE Courses (id INT, title TEXT, id FLOAT);\nUPDATE Students SET name = 'X';\nDELETE FROM Students;`,
  },
];

export function runTestSuiteInBrowser() {
  const results = BUNDLED_TESTCASES.map((tc) => {
    const compiled = compileInBrowser(tc.source);
    const actual = compiled.failedPhase || (compiled.succeeded ? "VALID" : "ERROR");
    const passed =
      tc.expected === actual &&
      tc.expectedErrors.every((msg) => compiled.errors.some((e) => e.raw.includes(msg)));
    return {
      id: tc.id,
      fileName: tc.fileName,
      folder: tc.folder,
      description: tc.description,
      expected: tc.expected,
      actual,
      passed,
      problems: [],
      durationMs: compiled.durationMs,
      tokenCount: compiled.tokens.length,
      symbolCount: compiled.symbolTable.length,
      tacCount: compiled.tac.length,
      optimizedTacCount: compiled.optimizedTac.length,
      optimizationCount: compiled.optimizationLog.length,
      targetCount: compiled.targetCode.length,
      errorCount: compiled.errors.length,
      compiled,
    };
  });
  const passed = results.filter((r) => r.passed).length;
  return { total: results.length, passed, failed: results.length - passed, results };
}
