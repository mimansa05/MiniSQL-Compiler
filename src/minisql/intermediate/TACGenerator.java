package minisql.intermediate;

import java.util.ArrayList;
import java.util.List;

import minisql.ast.*;
import minisql.semantic.ValidatedProgram;

public final class TACGenerator {

    private int tempCount;

    public List<TACInstruction> generate(ValidatedProgram validated) {

        if (validated == null || !validated.isValid()) {
            throw new IllegalArgumentException(
                    "Cannot generate TAC for an invalid program.");
        }

        return generate(validated.getProgram());
    }

    public List<TACInstruction> generate(Program program) {

        tempCount = 0;

        List<TACInstruction> instructions = new ArrayList<>();

        if (program == null) {
            return instructions;
        }

        for (Statement statement : program.getStatements()) {

            if (statement instanceof CreateTableStmt) {
                generateCreate((CreateTableStmt) statement, instructions);

            } else if (statement instanceof InsertStmt) {
                generateInsert((InsertStmt) statement, instructions);

            } else if (statement instanceof SelectStmt) {
                generateSelect((SelectStmt) statement, instructions);

            } else if (statement instanceof UpdateStmt) {
                generateUpdate((UpdateStmt) statement, instructions);

            } else if (statement instanceof DeleteStmt) {
                generateDelete((DeleteStmt) statement, instructions);
            }
        }

        return instructions;
    }

    private void generateCreate(CreateTableStmt stmt,
                                List<TACInstruction> code) {

        code.add(new TACInstruction(
                "CREATE_TABLE", stmt.getTableName(), "", ""));

        for (ColumnDef column : stmt.getColumns()) {
            code.add(new TACInstruction(
                    "COLUMN",
                    column.getColumnName(),
                    column.getDataType().name(),
                    stmt.getTableName()));
        }
    }

    private void generateInsert(InsertStmt stmt,
                                List<TACInstruction> code) {

        List<String> values = new ArrayList<>();

        for (Expr expr : stmt.getValues()) {
            values.add(generateExpr(expr, code));
        }

        code.add(new TACInstruction(
                "INSERT",
                stmt.getTableName(),
                String.join(", ", values),
                ""));
    }

    private void generateSelect(SelectStmt stmt,
                                List<TACInstruction> code) {

        String current = newTemp();

        code.add(new TACInstruction(
                "SCAN", stmt.getTableName(), "", current));

        if (stmt.getWhereClause() != null) {

            Condition condition = stmt.getWhereClause();

            String left = generateExpr(condition.getLeft(), code);
            String right = generateExpr(condition.getRight(), code);

            String filtered = newTemp();

            code.add(new TACInstruction(
                    "FILTER",
                    current,
                    left + " " + condition.getOperator().getSymbol()
                            + " " + right,
                    filtered));

            current = filtered;
        }

        String columns = stmt.isSelectAll()
                ? "*"
                : String.join(", ", stmt.getColumns());

        String projected = newTemp();

        code.add(new TACInstruction(
                "PROJECT", current, columns, projected));

        code.add(new TACInstruction(
                "RETURN", projected, "", ""));
    }

    private void generateUpdate(UpdateStmt stmt,
                                List<TACInstruction> code) {

        String current = newTemp();

        code.add(new TACInstruction(
                "SCAN", stmt.getTableName(), "", current));

        if (stmt.getWhereClause() != null) {
            generateFilter(stmt.getWhereClause(), current, code);
        }

        for (Assignment assignment : stmt.getAssignments()) {

            String value = generateExpr(assignment.getValue(), code);

            code.add(new TACInstruction(
                    "ASSIGN",
                    value,
                    "",
                    assignment.getColumnName()));
        }

        code.add(new TACInstruction(
                "UPDATE", stmt.getTableName(), "", ""));
    }

    private void generateDelete(DeleteStmt stmt,
                                List<TACInstruction> code) {

        String current = newTemp();

        code.add(new TACInstruction(
                "SCAN", stmt.getTableName(), "", current));

        if (stmt.getWhereClause() != null) {
            generateFilter(stmt.getWhereClause(), current, code);
        }

        code.add(new TACInstruction(
                "DELETE", stmt.getTableName(), "", ""));
    }

    private void generateFilter(Condition condition,
                                String input,
                                List<TACInstruction> code) {

        String left = generateExpr(condition.getLeft(), code);
        String right = generateExpr(condition.getRight(), code);

        String filtered = newTemp();

        code.add(new TACInstruction(
                "FILTER",
                input,
                left + " " + condition.getOperator().getSymbol()
                        + " " + right,
                filtered));
    }

    private String generateExpr(Expr expr,
                                List<TACInstruction> code) {

        if (expr instanceof LiteralExpr) {

            Object value = ((LiteralExpr) expr).getValue();

            if (value instanceof String) {
                return "'" + value + "'";
            }

            return String.valueOf(value);
        }

        if (expr instanceof IdentifierExpr) {
            return ((IdentifierExpr) expr).getName();
        }

        if (expr instanceof BinaryExpr) {

            BinaryExpr binary = (BinaryExpr) expr;

            String left = generateExpr(binary.getLeft(), code);
            String right = generateExpr(binary.getRight(), code);

            String temp = newTemp();

            code.add(new TACInstruction(
                    binary.getOperator(),
                    left,
                    right,
                    temp));

            return temp;
        }

        if (expr instanceof UnaryExpr) {

            UnaryExpr unary = (UnaryExpr) expr;

            String operand = generateExpr(unary.getOperand(), code);

            String temp = newTemp();

            code.add(new TACInstruction(
                    unary.getOperator(),
                    operand,
                    "",
                    temp));

            return temp;
        }

        throw new IllegalArgumentException(
                "Unsupported expression: " + expr);
    }

    private String newTemp() {
        return "t" + (++tempCount);
    }
}