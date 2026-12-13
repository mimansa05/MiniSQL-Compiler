package minisql.parser;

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
import minisql.ast.SelectStmt;
import minisql.ast.Statement;
import minisql.ast.UnaryExpr;
import minisql.ast.UpdateStmt;
import minisql.symboltable.DataType;

/**
 * Renders an AST as an indented tree, used to show the parser's output.
 */
public final class AstPrinter {

    private final StringBuilder out = new StringBuilder();

    public static String print(Program program) {
        AstPrinter printer = new AstPrinter();
        printer.line(0, "Program");
        for (Statement stmt : program.getStatements()) {
            printer.statement(stmt, 1);
        }
        return printer.out.toString();
    }

    private void statement(Statement stmt, int depth) {
        if (stmt instanceof CreateTableStmt) {
            CreateTableStmt s = (CreateTableStmt) stmt;
            line(depth, "CreateTable " + s.getTableName());
            for (ColumnDef c : s.getColumns()) {
                line(depth + 1, "Column " + c.getColumnName() + " : " + c.getDataType());
            }
        } else if (stmt instanceof InsertStmt) {
            InsertStmt s = (InsertStmt) stmt;
            line(depth, "Insert " + s.getTableName());
            line(depth + 1, "Values");
            for (Expr e : s.getValues()) {
                expr(e, depth + 2);
            }
        } else if (stmt instanceof SelectStmt) {
            SelectStmt s = (SelectStmt) stmt;
            line(depth, "Select");
            line(depth + 1, "Columns " + (s.isSelectAll() ? "*" : String.join(", ", s.getColumns())));
            line(depth + 1, "From " + s.getTableName());
            where(s.getWhereClause(), depth + 1);
        } else if (stmt instanceof UpdateStmt) {
            UpdateStmt s = (UpdateStmt) stmt;
            line(depth, "Update " + s.getTableName());
            for (Assignment a : s.getAssignments()) {
                line(depth + 1, "Set " + a.getColumnName());
                expr(a.getValue(), depth + 2);
            }
            where(s.getWhereClause(), depth + 1);
        } else if (stmt instanceof DeleteStmt) {
            DeleteStmt s = (DeleteStmt) stmt;
            line(depth, "Delete " + s.getTableName());
            where(s.getWhereClause(), depth + 1);
        }
    }

    private void where(Condition c, int depth) {
        if (c == null) {
            return;
        }
        line(depth, "Where");
        line(depth + 1, "Compare " + c.getOperator().getSymbol());
        expr(c.getLeft(), depth + 2);
        expr(c.getRight(), depth + 2);
    }

    private void expr(Expr e, int depth) {
        if (e instanceof LiteralExpr) {
            LiteralExpr l = (LiteralExpr) e;
            String value = l.getLiteralType() == DataType.TEXT
                    ? "'" + l.getValue() + "'"
                    : String.valueOf(l.getValue()).toUpperCase(java.util.Locale.ROOT);
            line(depth, "Literal " + value + " : " + l.getLiteralType());
        } else if (e instanceof IdentifierExpr) {
            line(depth, "Column " + ((IdentifierExpr) e).getName());
        } else if (e instanceof BinaryExpr) {
            BinaryExpr b = (BinaryExpr) e;
            line(depth, "BinaryOp " + b.getOperator());
            expr(b.getLeft(), depth + 1);
            expr(b.getRight(), depth + 1);
        } else if (e instanceof UnaryExpr) {
            UnaryExpr u = (UnaryExpr) e;
            line(depth, "UnaryOp " + u.getOperator());
            expr(u.getOperand(), depth + 1);
        }
    }

    private void line(int depth, String text) {
        for (int i = 0; i < depth; i++) {
            out.append("  ");
        }
        out.append(text).append(System.lineSeparator());
    }
}
