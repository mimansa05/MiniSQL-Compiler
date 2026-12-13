package minisql.parser;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import minisql.ast.Assignment;
import minisql.ast.BinaryExpr;
import minisql.ast.ColumnDef;
import minisql.ast.Condition;
import minisql.ast.CreateTableStmt;
import minisql.ast.DeleteStmt;
import minisql.ast.Expr;
import minisql.ast.IdentifierExpr;
import minisql.ast.InsertStmt;
import minisql.ast.LiteralExpr;
import minisql.ast.Program;
import minisql.ast.RelOp;
import minisql.ast.SelectStmt;
import minisql.ast.Statement;
import minisql.ast.UnaryExpr;
import minisql.ast.UpdateStmt;
import minisql.error.ErrorReporter;
import minisql.lexer.Token;
import minisql.lexer.TokenType;
import minisql.symboltable.DataType;

/**
 * Phase 2: hand-written recursive-descent parser for MiniSQL.
 *
 * <p>Grammar (EBNF):
 * <pre>
 * Program     -> Statement* EOF
 * Statement   -> CreateStmt | InsertStmt | SelectStmt | UpdateStmt | DeleteStmt
 * CreateStmt  -> CREATE TABLE ID '(' ColumnDef { ',' ColumnDef } ')' ';'
 * ColumnDef   -> ID DataType
 * DataType    -> INT | FLOAT | TEXT | BOOLEAN
 * InsertStmt  -> INSERT INTO ID VALUES '(' Expr { ',' Expr } ')' ';'
 * SelectStmt  -> SELECT SelectList FROM ID [ WHERE Condition ] ';'
 * SelectList  -> '*' | ID { ',' ID }
 * UpdateStmt  -> UPDATE ID SET Assignment { ',' Assignment } [ WHERE Condition ] ';'
 * Assignment  -> ID '=' Expr
 * DeleteStmt  -> DELETE FROM ID [ WHERE Condition ] ';'
 * Condition   -> Expr RelOp Expr
 * RelOp       -> '=' | '!=' | '&lt;' | '&gt;' | '&lt;=' | '&gt;='
 * Expr        -> Term { ('+' | '-') Term }
 * Term        -> Factor { ('*' | '/') Factor }
 * Factor      -> ('+' | '-') Factor | Literal | ID | '(' Expr ')'
 * Literal     -> INTEGER_LITERAL | FLOAT_LITERAL | STRING_LITERAL | TRUE | FALSE
 * </pre>
 *
 * <p>WHERE is optional for UPDATE/DELETE at the syntax level; the semantic analyzer
 * enforces the Version 1.0 rule that UPDATE and DELETE must have a WHERE clause.
 *
 * <p>Error recovery uses panic mode: on a syntax error the parser reports it,
 * skips to the next ';' (or the next statement keyword), and continues, so that
 * several independent syntax errors can be reported in one run.
 */
public class Parser {

    private final List<Token> tokens;
    private final ErrorReporter errorReporter;
    private int current = 0;

    /** Thrown internally to unwind to the statement level after a syntax error. */
    private static final class ParseError extends RuntimeException {
        private static final long serialVersionUID = 1L;

        ParseError() {
            super(null, null, false, false);
        }
    }

    public Parser(List<Token> tokens, ErrorReporter errorReporter) {
        this.tokens = Objects.requireNonNull(tokens, "tokens must not be null");
        this.errorReporter = Objects.requireNonNull(errorReporter, "errorReporter must not be null");
        if (tokens.isEmpty() || tokens.get(tokens.size() - 1).getType() != TokenType.EOF) {
            throw new IllegalArgumentException("token list must end with EOF");
        }
    }

    /** Parses the whole token stream. Statements with syntax errors are left out of the AST. */
    public Program parse() {
        List<Statement> statements = new ArrayList<>();
        while (!isAtEnd()) {
            try {
                statements.add(statement());
            } catch (ParseError error) {
                synchronize();
            }
        }
        return new Program(statements);
    }

    // ------------------------------------------------------------------ statements

    private Statement statement() {
        Token t = peek();
        switch (t.getType()) {
            case CREATE: return createStatement();
            case INSERT: return insertStatement();
            case SELECT: return selectStatement();
            case UPDATE: return updateStatement();
            case DELETE: return deleteStatement();
            default:
                throw error(t, "expected a statement (CREATE, INSERT, SELECT, UPDATE or DELETE)");
        }
    }

    private Statement createStatement() {
        Token start = advance(); // CREATE
        consume(TokenType.TABLE, "expected 'TABLE' after CREATE");
        Token name = consume(TokenType.IDENTIFIER, "expected a table name after CREATE TABLE");
        consume(TokenType.LEFT_PAREN, "expected '(' after table name '" + name.getValue() + "'");

        List<ColumnDef> columns = new ArrayList<>();
        do {
            Token colName = consume(TokenType.IDENTIFIER, "expected a column name in column list");
            DataType type = dataType(colName);
            columns.add(new ColumnDef(colName.getValue(), type, colName.getLine(), colName.getColumn()));
        } while (match(TokenType.COMMA));

        consume(TokenType.RIGHT_PAREN, "expected ',' or ')' after column definition");
        consume(TokenType.SEMICOLON, "expected ';' at the end of CREATE TABLE statement");
        return new CreateTableStmt(name.getValue(), columns, start.getLine(), start.getColumn());
    }

    private DataType dataType(Token columnName) {
        Token t = peek();
        switch (t.getType()) {
            case INT: advance(); return DataType.INT;
            case FLOAT: advance(); return DataType.FLOAT;
            case TEXT: advance(); return DataType.TEXT;
            case BOOLEAN: advance(); return DataType.BOOLEAN;
            default:
                throw error(t, "expected a data type (INT, FLOAT, TEXT or BOOLEAN) for column '"
                        + columnName.getValue() + "'");
        }
    }

    private Statement insertStatement() {
        Token start = advance(); // INSERT
        consume(TokenType.INTO, "expected 'INTO' after INSERT");
        Token name = consume(TokenType.IDENTIFIER, "expected a table name after INSERT INTO");
        consume(TokenType.VALUES, "expected 'VALUES' after table name '" + name.getValue() + "'");
        consume(TokenType.LEFT_PAREN, "expected '(' after VALUES");

        List<Expr> values = new ArrayList<>();
        do {
            values.add(expression());
        } while (match(TokenType.COMMA));

        consume(TokenType.RIGHT_PAREN, "expected ',' or ')' after value");
        consume(TokenType.SEMICOLON, "expected ';' at the end of INSERT statement");
        return new InsertStmt(name.getValue(), values, start.getLine(), start.getColumn());
    }

    private Statement selectStatement() {
        Token start = advance(); // SELECT
        boolean selectAll = false;
        List<String> columns = new ArrayList<>();

        if (match(TokenType.MULTIPLY)) {
            selectAll = true;
        } else {
            Token first = consume(TokenType.IDENTIFIER, "expected a column name or '*' after SELECT");
            columns.add(first.getValue());
            while (match(TokenType.COMMA)) {
                columns.add(consume(TokenType.IDENTIFIER, "expected a column name after ','").getValue());
            }
        }

        consume(TokenType.FROM, "expected 'FROM' after select list");
        Token table = consume(TokenType.IDENTIFIER, "expected a table name after FROM");
        Condition where = optionalWhere();
        consume(TokenType.SEMICOLON, "expected ';' at the end of SELECT statement");
        return new SelectStmt(selectAll, columns, table.getValue(), where, start.getLine(), start.getColumn());
    }

    private Statement updateStatement() {
        Token start = advance(); // UPDATE
        Token table = consume(TokenType.IDENTIFIER, "expected a table name after UPDATE");
        consume(TokenType.SET, "expected 'SET' after table name '" + table.getValue() + "'");

        List<Assignment> assignments = new ArrayList<>();
        do {
            Token col = consume(TokenType.IDENTIFIER, "expected a column name in SET clause");
            consume(TokenType.EQUAL, "expected '=' after column '" + col.getValue() + "' in SET clause");
            Expr value = expression();
            assignments.add(new Assignment(col.getValue(), value, col.getLine(), col.getColumn()));
        } while (match(TokenType.COMMA));

        Condition where = optionalWhere();
        consume(TokenType.SEMICOLON, "expected ';' at the end of UPDATE statement");
        return new UpdateStmt(table.getValue(), assignments, where, start.getLine(), start.getColumn());
    }

    private Statement deleteStatement() {
        Token start = advance(); // DELETE
        consume(TokenType.FROM, "expected 'FROM' after DELETE");
        Token table = consume(TokenType.IDENTIFIER, "expected a table name after DELETE FROM");
        Condition where = optionalWhere();
        consume(TokenType.SEMICOLON, "expected ';' at the end of DELETE statement");
        return new DeleteStmt(table.getValue(), where, start.getLine(), start.getColumn());
    }

    private Condition optionalWhere() {
        if (!match(TokenType.WHERE)) {
            return null;
        }
        return condition();
    }

    // ------------------------------------------------------------------ conditions & expressions

    private Condition condition() {
        Expr left = expression();
        Token opToken = peek();
        RelOp op = relOp(opToken.getType());
        if (op == null) {
            throw error(opToken, "expected a comparison operator (=, !=, <, >, <=, >=) in condition");
        }
        advance();
        Expr right = expression();
        return new Condition(left, op, right, opToken.getLine(), opToken.getColumn());
    }

    private static RelOp relOp(TokenType type) {
        switch (type) {
            case EQUAL: return RelOp.EQUAL;
            case NOT_EQUAL: return RelOp.NOT_EQUAL;
            case LESS_THAN: return RelOp.LESS_THAN;
            case LESS_THAN_EQUAL: return RelOp.LESS_THAN_EQUAL;
            case GREATER_THAN: return RelOp.GREATER_THAN;
            case GREATER_THAN_EQUAL: return RelOp.GREATER_THAN_EQUAL;
            default: return null;
        }
    }

    private Expr expression() {
        Expr expr = term();
        while (check(TokenType.PLUS) || check(TokenType.MINUS)) {
            Token op = advance();
            Expr right = term();
            expr = new BinaryExpr(expr, op.getValue(), right, op.getLine(), op.getColumn());
        }
        return expr;
    }

    private Expr term() {
        Expr expr = factor();
        while (check(TokenType.MULTIPLY) || check(TokenType.DIVIDE)) {
            Token op = advance();
            Expr right = factor();
            expr = new BinaryExpr(expr, op.getValue(), right, op.getLine(), op.getColumn());
        }
        return expr;
    }

    private Expr factor() {
        Token t = peek();
        switch (t.getType()) {
            case MINUS:
            case PLUS: {
                advance();
                // A sign directly in front of a number is part of the literal (e.g. -5).
                Token next = peek();
                if (next.getType() == TokenType.INTEGER_LITERAL || next.getType() == TokenType.FLOAT_LITERAL) {
                    advance();
                    String text = (t.getType() == TokenType.MINUS ? "-" : "") + next.getValue();
                    return numberLiteral(next, text, t);
                }
                Expr operand = factor();
                return new UnaryExpr(t.getValue(), operand, t.getLine(), t.getColumn());
            }
            case INTEGER_LITERAL:
            case FLOAT_LITERAL:
                advance();
                return numberLiteral(t, t.getValue(), t);
            case STRING_LITERAL: {
                advance();
                String raw = t.getValue();
                String content = raw.length() >= 2 ? raw.substring(1, raw.length() - 1) : raw;
                return new LiteralExpr(content, DataType.TEXT, t.getLine(), t.getColumn());
            }
            case TRUE:
                advance();
                return new LiteralExpr(Boolean.TRUE, DataType.BOOLEAN, t.getLine(), t.getColumn());
            case FALSE:
                advance();
                return new LiteralExpr(Boolean.FALSE, DataType.BOOLEAN, t.getLine(), t.getColumn());
            case IDENTIFIER:
                advance();
                return new IdentifierExpr(t.getValue(), t.getLine(), t.getColumn());
            case LEFT_PAREN: {
                advance();
                Expr inner = expression();
                consume(TokenType.RIGHT_PAREN, "expected ')' after expression");
                return inner;
            }
            default:
                throw error(t, "expected a value, column name or '(' in expression");
        }
    }

    private LiteralExpr numberLiteral(Token numberToken, String text, Token position) {
        try {
            if (numberToken.getType() == TokenType.FLOAT_LITERAL) {
                return new LiteralExpr(Double.parseDouble(text), DataType.FLOAT,
                        position.getLine(), position.getColumn());
            }
            return new LiteralExpr(Integer.parseInt(text), DataType.INT,
                    position.getLine(), position.getColumn());
        } catch (NumberFormatException e) {
            throw error(numberToken, "integer literal '" + text + "' is out of range");
        }
    }

    // ------------------------------------------------------------------ helpers

    private Token consume(TokenType type, String message) {
        if (check(type)) {
            return advance();
        }
        throw error(peek(), message);
    }

    private boolean match(TokenType type) {
        if (check(type)) {
            advance();
            return true;
        }
        return false;
    }

    private boolean check(TokenType type) {
        return peek().getType() == type;
    }

    private Token advance() {
        Token t = tokens.get(current);
        if (!isAtEnd()) {
            current++;
        }
        return t;
    }

    private Token peek() {
        return tokens.get(current);
    }

    private boolean isAtEnd() {
        return peek().getType() == TokenType.EOF;
    }

    private ParseError error(Token token, String message) {
        String found = token.getType() == TokenType.EOF
                ? "end of input"
                : "'" + token.getValue() + "'";
        errorReporter.reportSyntax(message + ", but found " + found, token.getLine(), token.getColumn());
        return new ParseError();
    }

    /** Panic-mode recovery: skip to just after the next ';' or to the next statement keyword. */
    private void synchronize() {
        while (!isAtEnd()) {
            if (peek().getType() == TokenType.SEMICOLON) {
                advance();
                return;
            }
            switch (peek().getType()) {
                case CREATE:
                case INSERT:
                case SELECT:
                case UPDATE:
                case DELETE:
                    // Do not skip a statement keyword that starts the next statement,
                    // unless it is the very token that caused the error.
                    if (current > 0 && tokens.get(current - 1).getType() != TokenType.SEMICOLON) {
                        return;
                    }
                    break;
                default:
                    break;
            }
            advance();
        }
    }
}
