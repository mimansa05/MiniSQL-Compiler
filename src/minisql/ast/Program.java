package minisql.ast;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Root AST node containing the sequence of statements in a MiniSQL source file.
 */
public final class Program extends AstNode {

    private final List<Statement> statements;

    public Program(List<Statement> statements) {
        super(1, 1);
        this.statements = statements == null
                ? Collections.emptyList()
                : Collections.unmodifiableList(new ArrayList<>(statements));
    }

    public List<Statement> getStatements() {
        return statements;
    }
}
