package minisql.ast;

/**
 * Relational condition in a WHERE clause ({@code left <op> right}).
 */
public final class Condition extends AstNode {

    private final Expr left;
    private final RelOp operator;
    private final Expr right;

    public Condition(Expr left, RelOp operator, Expr right, int line, int column) {
        super(line, column);
        this.left = left;
        this.operator = operator;
        this.right = right;
    }

    public Expr getLeft() {
        return left;
    }

    public RelOp getOperator() {
        return operator;
    }

    public Expr getRight() {
        return right;
    }
}
