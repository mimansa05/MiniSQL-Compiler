package minisql.intermediate;

import java.util.Objects;

/**
 * One Three-Address Code instruction: {@code result = opcode arg1, arg2}.
 *
 * <p>Opcodes (see docs/member3_report_chapters.md for full semantics):
 * <pre>
 * CREATE_TABLE T            declare table T
 * COLUMN c, TYPE -> T       declare column c of TYPE in table T
 * INSERT T, v1, v2, ...     insert one row of values into T
 * tN = SCAN T               tN = all rows of T
 * tN = FILTER tM, a op b    tN = rows of tM for which (a op b) holds
 * tN = PROJECT tM, [cols]   tN = rows of tM restricted to cols
 * RETURN tN                 emit result set tN
 * SET c = v                 per-row assignment used by UPDATE
 * UPDATE T, tN              apply pending SETs to rows tN of T
 * DELETE T, tN              delete rows tN from T
 * tN = a (+|-|*|/) b        arithmetic
 * tN = NEG a                unary minus
 * tN = a                    copy (ASSIGN)
 * </pre>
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

    public static boolean isArithmetic(String operation) {
        return "+".equals(operation)
                || "-".equals(operation)
                || "*".equals(operation)
                || "/".equals(operation);
    }

    @Override
    public String toString() {
        switch (opcode) {
            case "FILTER":
                return result + " = FILTER " + arg1 + ", " + arg2;
            case "SCAN":
                return result + " = SCAN " + arg1;
            case "PROJECT":
                return result + " = PROJECT " + arg1 + ", [" + arg2 + "]";
            case "RETURN":
                return "RETURN " + arg1;
            case "ASSIGN":
                return result + " = " + arg1;
            case "NEG":
                return result + " = NEG " + arg1;
            case "SET":
                return "SET " + arg1 + " = " + arg2;
            case "COLUMN":
                return "COLUMN " + arg1 + ", " + arg2 + " -> " + result;
            default:
                break;
        }
        if (isArithmetic(opcode)) {
            return result + " = " + arg1 + " " + opcode + " " + arg2;
        }
        if (!arg2.isEmpty()) {
            return opcode + " " + arg1 + ", " + arg2;
        }
        if (!arg1.isEmpty()) {
            return opcode + " " + arg1;
        }
        return opcode;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) {
            return true;
        }
        if (!(o instanceof TACInstruction)) {
            return false;
        }
        TACInstruction other = (TACInstruction) o;
        return opcode.equals(other.opcode)
                && arg1.equals(other.arg1)
                && arg2.equals(other.arg2)
                && result.equals(other.result);
    }

    @Override
    public int hashCode() {
        return Objects.hash(opcode, arg1, arg2, result);
    }
}
