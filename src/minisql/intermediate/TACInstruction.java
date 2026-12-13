package minisql.intermediate;

/**
 * Represents one Three Address Code instruction.
 */
public final class TACInstruction {

    private final String opcode;
    private final String arg1;
    private final String arg2;
    private final String result;

    public TACInstruction(String opcode, String arg1,
                          String arg2, String result) {
        this.opcode = opcode;
        this.arg1 = arg1 == null ? "" : arg1;
        this.arg2 = arg2 == null ? "" : arg2;
        this.result = result == null ? "" : result;
    }

    public String getOpcode() {
        return opcode;
    }

    public String getArg1() {
        return arg1;
    }

    public String getArg2() {
        return arg2;
    }

    public String getResult() {
        return result;
    }

    @Override
    public String toString() {

        if ("FILTER".equals(opcode)) {
            return result + " = FILTER " + arg1 + ", "
                    + arg2;
        }

        if ("SCAN".equals(opcode)) {
            return result + " = SCAN " + arg1;
        }

        if ("PROJECT".equals(opcode)) {
            return result + " = PROJECT " + arg1
                    + ", [" + arg2 + "]";
        }

        if ("RETURN".equals(opcode)) {
            return "RETURN " + arg1;
        }

        if ("ASSIGN".equals(opcode)) {
            return result + " = " + arg1;
        }

        if (isArithmetic(opcode)) {
            return result + " = " + arg1 + " "
                    + opcode + " " + arg2;
        }

        if (!result.isEmpty()) {
            return opcode + " " + arg1 + " "
                    + arg2 + " -> " + result;
        }

        if (!arg2.isEmpty()) {
            return opcode + " " + arg1 + ", " + arg2;
        }

        if (!arg1.isEmpty()) {
            return opcode + " " + arg1;
        }

        return opcode;
    }

    private boolean isArithmetic(String operation) {
        return "+".equals(operation)
                || "-".equals(operation)
                || "*".equals(operation)
                || "/".equals(operation);
    }
}