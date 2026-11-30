package minisql.ast;

import minisql.symboltable.ColumnSymbol;

/**
 * Column reference expression; linked to its {@link ColumnSymbol} during semantic analysis.
 */
public final class IdentifierExpr extends Expr {

    private final String name;
    private ColumnSymbol resolvedSymbol;

    public IdentifierExpr(String name, int line, int column) {
        super(line, column);
        this.name = name;
    }

    public String getName() {
        return name;
    }

    public ColumnSymbol getResolvedSymbol() {
        return resolvedSymbol;
    }

    public void setResolvedSymbol(ColumnSymbol resolvedSymbol) {
        this.resolvedSymbol = resolvedSymbol;
    }
}
