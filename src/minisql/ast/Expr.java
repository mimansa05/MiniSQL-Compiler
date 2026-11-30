package minisql.ast;

import minisql.symboltable.DataType;

/**
 * Base class for MiniSQL expressions; annotated with {@code resolvedType}
 * during semantic analysis.
 */
public abstract class Expr extends AstNode {

    private DataType resolvedType;

    protected Expr(int line, int column) {
        super(line, column);
    }

    public DataType getResolvedType() {
        return resolvedType;
    }

    public void setResolvedType(DataType resolvedType) {
        this.resolvedType = resolvedType;
    }
}
