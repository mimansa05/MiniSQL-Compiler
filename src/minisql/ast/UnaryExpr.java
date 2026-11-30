package minisql.ast;

/**
 * Unary expression (e.g., {@code -5} or {@code -marks}).
 */
public final class UnaryExpr extends Expr {

    private final String operator;
    private final Expr operand;

    public UnaryExpr(String operator, Expr operand, int line, int column) {
        super(line, column);
        this.operator = operator;
        this.operand = operand;
    }

    public String getOperator() {
        return operator;
    }

    public Expr getOperand() {
        return operand;
    }
}
