package minisql.error;

import java.util.Objects;

/**
 * Immutable diagnostic record shared across lexical, syntax, and semantic phases.
 */
public final class CompilerError {

    private final ErrorPhase phase;
    private final String message;
    private final int line;
    private final int column;

    public CompilerError(ErrorPhase phase, String message, int line, int column) {
        this.phase = Objects.requireNonNull(phase, "phase must not be null");
        this.message = Objects.requireNonNull(message, "message must not be null");
        this.line = line;
        this.column = column;
    }

    public ErrorPhase getPhase() {
        return phase;
    }

    public String getMessage() {
        return message;
    }

    public int getLine() {
        return line;
    }

    public int getColumn() {
        return column;
    }

    /**
     * Formats the error in the common project format:
     * {@code <Phase> error: <message> at line <L>, column <C>.}
     */
    public String format() {
        String cleanMessage = message.endsWith(".")
                ? message.substring(0, message.length() - 1)
                : message;

        StringBuilder sb = new StringBuilder();
        sb.append(phase.getLabel()).append(": ").append(cleanMessage);
        if (line > 0 && column > 0) {
            sb.append(" at line ").append(line).append(", column ").append(column);
        } else if (line > 0) {
            sb.append(" at line ").append(line);
        }
        sb.append('.');
        return sb.toString();
    }

    @Override
    public String toString() {
        return format();
    }
}
