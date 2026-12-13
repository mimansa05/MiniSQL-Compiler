package minisql.semantic;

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
import minisql.symboltable.ColumnSymbol;
import minisql.symboltable.DataType;
import minisql.symboltable.SymbolTable;
import minisql.symboltable.TableSymbol;

/**
 * Phase 3 Semantic Analyzer for MiniSQL.
 * Validates declarations, table-scoped column references, INSERT arity,
 * and expression/condition type compatibility against the {@link SymbolTable}.
 */
public class SemanticAnalyzer {

    private final SymbolTable symbolTable;
    private final ErrorReporter errorReporter;

    public SemanticAnalyzer() {
        this(new SymbolTable(), new ErrorReporter());
    }

    public SemanticAnalyzer(SymbolTable symbolTable, ErrorReporter errorReporter) {
        this.symbolTable = Objects.requireNonNull(symbolTable, "symbolTable must not be null");
        this.errorReporter = Objects.requireNonNull(errorReporter, "errorReporter must not be null");
    }

    public SymbolTable getSymbolTable() {
        return symbolTable;
    }

    public ErrorReporter getErrorReporter() {
        return errorReporter;
    }

    /**
     * Runs semantic checks on {@code program}. If lexical or syntax errors already exist
     * in {@link ErrorReporter}, semantic analysis is skipped to prevent cascading errors.
     */
    public ValidatedProgram analyze(Program program) {
        if (errorReporter.hasFrontendErrors()) {
            return new ValidatedProgram(program, symbolTable, false);
        }
        if (program == null) {
            return new ValidatedProgram(null, symbolTable, !errorReporter.hasAnyErrors());
        }

        for (Statement stmt : program.getStatements()) {
            analyzeStatement(stmt);
        }
        return new ValidatedProgram(program, symbolTable, !errorReporter.hasAnyErrors());
    }

    private void analyzeStatement(Statement stmt) {
        if (stmt instanceof CreateTableStmt) {
            analyzeCreateTable((CreateTableStmt) stmt);
        } else if (stmt instanceof InsertStmt) {
            analyzeInsert((InsertStmt) stmt);
        } else if (stmt instanceof SelectStmt) {
            analyzeSelect((SelectStmt) stmt);
        } else if (stmt instanceof UpdateStmt) {
            analyzeUpdate((UpdateStmt) stmt);
        } else if (stmt instanceof DeleteStmt) {
            analyzeDelete((DeleteStmt) stmt);
        } else if (stmt != null) {
            errorReporter.reportSemantic(
                    "Unsupported statement node: " + stmt.getClass().getSimpleName(),
                    stmt.getLine(),
                    stmt.getColumn());
        }
    }

    private void analyzeCreateTable(CreateTableStmt stmt) {
        String tableName = stmt.getTableName();
        if (symbolTable.hasTable(tableName)) {
            errorReporter.reportSemantic(
                    "Table '" + tableName + "' is already declared",
                    stmt.getLine(),
                    stmt.getColumn());
            return;
        }

        List<ColumnDef> columns = stmt.getColumns();
        if (columns.isEmpty()) {
            errorReporter.reportSemantic(
                    "Table '" + tableName + "' must declare at least one column",
                    stmt.getLine(),
                    stmt.getColumn());
            return;
        }

        if (isReservedName(tableName)) {
            errorReporter.reportSemantic(
                    "Table name '" + tableName + "' is reserved for compiler temporaries (t1, t2, ...)",
                    stmt.getLine(),
                    stmt.getColumn());
        }

        TableSymbol table = new TableSymbol(tableName, stmt.getLine(), stmt.getColumn());
        for (ColumnDef col : columns) {
            if (isReservedName(col.getColumnName())) {
                errorReporter.reportSemantic(
                        "Column name '" + col.getColumnName()
                                + "' is reserved for compiler temporaries (t1, t2, ...)",
                        col.getLine(),
                        col.getColumn());
            }
            boolean added = table.addColumn(
                    col.getColumnName(),
                    col.getDataType(),
                    col.getLine(),
                    col.getColumn());
            if (!added) {
                errorReporter.reportSemantic(
                        "Duplicate column '" + col.getColumnName() + "' in table '" + tableName + "'",
                        col.getLine(),
                        col.getColumn());
            }
        }
        symbolTable.declareTable(table);
    }

    /** Names of the form t&lt;digits&gt; are reserved for TAC temporaries. */
    private static boolean isReservedName(String name) {
        return name != null && name.matches("t\\d+");
    }

    private void analyzeInsert(InsertStmt stmt) {
        TableSymbol table = requireDeclaredTable(stmt.getTableName(), stmt.getLine(), stmt.getColumn());
        List<Expr> values = stmt.getValues();

        for (Expr val : values) {
            resolveExpressionType(val, null);
        }
        if (table == null) {
            return;
        }

        if (values.size() != table.getColumnCount()) {
            errorReporter.reportSemantic(
                    "INSERT into table '" + table.getName() + "' expects " + table.getColumnCount()
                            + " value(s), but found " + values.size(),
                    stmt.getLine(),
                    stmt.getColumn());
        }

        int checkCount = Math.min(values.size(), table.getColumnCount());
        for (int i = 0; i < checkCount; i++) {
            ColumnSymbol targetCol = table.getColumn(i);
            Expr valueExpr = values.get(i);
            DataType actualType = valueExpr.getResolvedType();
            if (actualType != null && !targetCol.getType().isAssignableFrom(actualType)) {
                errorReporter.reportSemantic(
                        "Type mismatch for column '" + targetCol.getName() + "' in table '"
                                + table.getName() + "': expected " + targetCol.getType()
                                + ", found " + actualType,
                        valueExpr.getLine(),
                        valueExpr.getColumn());
            }
        }
    }

    private void analyzeSelect(SelectStmt stmt) {
        TableSymbol table = requireDeclaredTable(stmt.getTableName(), stmt.getLine(), stmt.getColumn());
        if (table == null) {
            return;
        }

        if (stmt.isSelectAll()) {
            stmt.setResolvedColumns(table.getColumns());
        } else {
            List<ColumnSymbol> resolved = new ArrayList<>();
            for (String colName : stmt.getColumns()) {
                ColumnSymbol col = table.getColumn(colName);
                if (col == null) {
                    errorReporter.reportSemantic(
                            "Column '" + colName + "' is not declared in table '" + table.getName() + "'",
                            stmt.getLine(),
                            stmt.getColumn());
                } else {
                    resolved.add(col);
                }
            }
            stmt.setResolvedColumns(resolved);
        }

        if (stmt.getWhereClause() != null) {
            validateCondition(stmt.getWhereClause(), table);
        }
    }

    private void analyzeUpdate(UpdateStmt stmt) {
        TableSymbol table = requireDeclaredTable(stmt.getTableName(), stmt.getLine(), stmt.getColumn());
        if (stmt.getWhereClause() == null) {
            errorReporter.reportSemantic(
                    "UPDATE statement on table '" + stmt.getTableName() + "' requires a WHERE condition",
                    stmt.getLine(),
                    stmt.getColumn());
        }
        if (table == null) {
            return;
        }

        for (Assignment assignment : stmt.getAssignments()) {
            ColumnSymbol col = table.getColumn(assignment.getColumnName());
            DataType rhsType = resolveExpressionType(assignment.getValue(), table);

            if (col == null) {
                errorReporter.reportSemantic(
                        "Column '" + assignment.getColumnName() + "' is not declared in table '"
                                + table.getName() + "'",
                        assignment.getLine(),
                        assignment.getColumn());
            } else if (rhsType != null && !col.getType().isAssignableFrom(rhsType)) {
                errorReporter.reportSemantic(
                        "Type mismatch in SET for column '" + col.getName() + "' in table '"
                                + table.getName() + "': expected " + col.getType()
                                + ", found " + rhsType,
                        assignment.getValue().getLine(),
                        assignment.getValue().getColumn());
            }
        }

        if (stmt.getWhereClause() != null) {
            validateCondition(stmt.getWhereClause(), table);
        }
    }

    private void analyzeDelete(DeleteStmt stmt) {
        TableSymbol table = requireDeclaredTable(stmt.getTableName(), stmt.getLine(), stmt.getColumn());
        if (stmt.getWhereClause() == null) {
            errorReporter.reportSemantic(
                    "DELETE statement on table '" + stmt.getTableName() + "' requires a WHERE condition",
                    stmt.getLine(),
                    stmt.getColumn());
        }
        if (table != null && stmt.getWhereClause() != null) {
            validateCondition(stmt.getWhereClause(), table);
        }
    }

    private TableSymbol requireDeclaredTable(String tableName, int line, int column) {
        TableSymbol table = symbolTable.lookupTable(tableName);
        if (table == null) {
            errorReporter.reportSemantic(
                    "Table '" + tableName + "' is not declared",
                    line,
                    column);
        }
        return table;
    }

    private void validateCondition(Condition condition, TableSymbol table) {
        DataType leftType = resolveExpressionType(condition.getLeft(), table);
        DataType rightType = resolveExpressionType(condition.getRight(), table);
        if (leftType == null || rightType == null) {
            return;
        }

        RelOp op = condition.getOperator();
        if (op.isOrdering()) {
            if (!leftType.isNumeric() || !rightType.isNumeric()) {
                errorReporter.reportSemantic(
                        "Relational operator '" + op.getSymbol()
                                + "' requires numeric operands, found " + leftType + " and " + rightType,
                        condition.getLine(),
                        condition.getColumn());
            }
            return;
        }

        boolean compatible = leftType == rightType || (leftType.isNumeric() && rightType.isNumeric());
        if (!compatible) {
            errorReporter.reportSemantic(
                    "Incompatible types in comparison '" + op.getSymbol() + "': "
                            + leftType + " and " + rightType,
                    condition.getLine(),
                    condition.getColumn());
        }
    }

    private DataType resolveExpressionType(Expr expr, TableSymbol table) {
        if (expr == null) {
            return null;
        }
        if (expr instanceof LiteralExpr) {
            DataType type = ((LiteralExpr) expr).getLiteralType();
            expr.setResolvedType(type);
            return type;
        }
        if (expr instanceof IdentifierExpr) {
            IdentifierExpr id = (IdentifierExpr) expr;
            if (table == null) {
                errorReporter.reportSemantic(
                        "Identifier '" + id.getName() + "' is not allowed outside a table context",
                        id.getLine(),
                        id.getColumn());
                return null;
            }
            ColumnSymbol sym = table.getColumn(id.getName());
            if (sym == null) {
                errorReporter.reportSemantic(
                        "Column '" + id.getName() + "' is not declared in table '" + table.getName() + "'",
                        id.getLine(),
                        id.getColumn());
                return null;
            }
            id.setResolvedSymbol(sym);
            expr.setResolvedType(sym.getType());
            return sym.getType();
        }
        if (expr instanceof UnaryExpr) {
            UnaryExpr unary = (UnaryExpr) expr;
            DataType operandType = resolveExpressionType(unary.getOperand(), table);
            if (operandType == null) {
                return null;
            }
            if ("-".equals(unary.getOperator()) || "+".equals(unary.getOperator())) {
                if (!operandType.isNumeric()) {
                    errorReporter.reportSemantic(
                            "Unary operator '" + unary.getOperator()
                                    + "' requires a numeric operand, found " + operandType,
                            unary.getLine(),
                            unary.getColumn());
                    return null;
                }
                expr.setResolvedType(operandType);
                return operandType;
            }
            errorReporter.reportSemantic(
                    "Unsupported unary operator '" + unary.getOperator() + "'",
                    unary.getLine(),
                    unary.getColumn());
            return null;
        }
        if (expr instanceof BinaryExpr) {
            BinaryExpr bin = (BinaryExpr) expr;
            DataType leftType = resolveExpressionType(bin.getLeft(), table);
            DataType rightType = resolveExpressionType(bin.getRight(), table);
            if (leftType == null || rightType == null) {
                return null;
            }
            String op = bin.getOperator();
            if ("+".equals(op) || "-".equals(op) || "*".equals(op) || "/".equals(op)) {
                DataType result = DataType.numericResult(leftType, rightType);
                if (result == null) {
                    errorReporter.reportSemantic(
                            "Arithmetic operator '" + op + "' requires numeric operands, found "
                                    + leftType + " and " + rightType,
                            bin.getLine(),
                            bin.getColumn());
                    return null;
                }
                if ("/".equals(op) && isZeroLiteral(bin.getRight())) {
                    errorReporter.reportSemantic(
                            "Division by zero in arithmetic expression",
                            bin.getRight().getLine(),
                            bin.getRight().getColumn());
                    return null;
                }
                expr.setResolvedType(result);
                return result;
            }
            errorReporter.reportSemantic(
                    "Unsupported binary operator '" + op + "'",
                    bin.getLine(),
                    bin.getColumn());
            return null;
        }
        return null;
    }

    private boolean isZeroLiteral(Expr expr) {
        if (!(expr instanceof LiteralExpr)) {
            return false;
        }
        Object value = ((LiteralExpr) expr).getValue();
        if (value instanceof Number) {
            return ((Number) value).doubleValue() == 0.0;
        }
        return false;
    }
}
