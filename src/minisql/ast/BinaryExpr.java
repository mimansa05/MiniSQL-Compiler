package minisql.ast;

/**
 * Binary arithmetic expression ({@code +}, {@code -}, {@code *}, {@code /}).
 */
public final class BinaryExpr extends Expr {

    private final Expr left;
    private final String operator;
    private final Expr right;

    public BinaryExpr(Expr left, String operator, Expr right, int line, int column) {
        super(line, column);
        this.left = left;
        this.operator = operator;
        this.right = right;
    }

    public Expr getLeft() {
        return left;
    }

    public String getOperator() {
        return operator;
    }

    public Expr getRight() {
        return right;
    }
}
