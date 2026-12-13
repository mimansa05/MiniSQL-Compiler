package minisql.target;

import java.util.ArrayList;
import java.util.List;
import minisql.intermediate.TACInstruction;
import minisql.intermediate.TACOperands;

/**
 * Phase 6: translates optimized TAC into instructions for the MiniSQL stack machine.
 *
 * <p>The target machine has an operand stack, a set of named temporaries, and one
 * <i>row-set register</i> (RS) holding the rows the current statement works on.
 * Expressions that mention a column are evaluated per row of RS. The full instruction
 * set is documented in docs/member3_report_chapters.md.
 *
 * <pre>
 * Schema   : CREATE_TABLE T | DEFINE_COLUMN T.c TYPE
 * Stack    : PUSH_INT n | PUSH_FLOAT f | PUSH_STR 's' | PUSH_BOOL b | PUSH_COL c | LOAD t | STORE t
 * Arith    : ADD | SUB | MUL | DIV | NEG
 * Row set  : LOAD_TABLE T | FILTER_EQ | FILTER_NE | FILTER_LT | FILTER_LE | FILTER_GT | FILTER_GE
 *            | PROJECT c1, c2 | PROJECT_ALL | RETURN
 * Writes   : INSERT_ROW T n | SET_COL c | UPDATE_ROWS T | DELETE_ROWS T
 * </pre>
 */
public final class TargetCodeGenerator {

    public List<String> generate(List<TACInstruction> instructions) {
        List<String> target = new ArrayList<>();
        if (instructions == null) {
            return target;
        }
        for (TACInstruction instruction : instructions) {
            translate(instruction, target);
        }
        return target;
    }

    private void translate(TACInstruction in, List<String> out) {
        String opcode = in.getOpcode();
        switch (opcode) {
            case "CREATE_TABLE":
                out.add("CREATE_TABLE " + in.getArg1());
                return;
            case "COLUMN":
                out.add("DEFINE_COLUMN " + in.getResult() + "." + in.getArg1() + " " + in.getArg2());
                return;
            case "INSERT": {
                List<String> values = TACOperands.split(in.getArg2(), ',');
                for (String value : values) {
                    out.add(push(value));
                }
                out.add("INSERT_ROW " + in.getArg1() + " " + values.size());
                return;
            }
            case "SCAN":
                out.add("LOAD_TABLE " + in.getArg1());
                return;
            case "FILTER": {
                List<String> parts = TACOperands.split(in.getArg2(), ' ');
                if (parts.size() != 3) {
                    throw new IllegalArgumentException("Malformed FILTER condition: " + in.getArg2());
                }
                out.add(push(parts.get(0)));
                out.add(push(parts.get(2)));
                out.add(filterOpcode(parts.get(1)));
                return;
            }
            case "PROJECT":
                out.add("*".equals(in.getArg2()) ? "PROJECT_ALL" : "PROJECT " + in.getArg2());
                return;
            case "RETURN":
                out.add("RETURN");
                return;
            case "SET":
                out.add(push(in.getArg2()));
                out.add("SET_COL " + in.getArg1());
                return;
            case "UPDATE":
                out.add("UPDATE_ROWS " + in.getArg1());
                return;
            case "DELETE":
                out.add("DELETE_ROWS " + in.getArg1());
                return;
            case "ASSIGN":
                out.add(push(in.getArg1()));
                out.add("STORE " + in.getResult());
                return;
            case "NEG":
                out.add(push(in.getArg1()));
                out.add("NEG");
                out.add("STORE " + in.getResult());
                return;
            default:
                break;
        }
        if (TACInstruction.isArithmetic(opcode)) {
            out.add(push(in.getArg1()));
            out.add(push(in.getArg2()));
            out.add(arithmeticOpcode(opcode));
            out.add("STORE " + in.getResult());
            return;
        }
        throw new IllegalArgumentException("Unknown TAC opcode: " + opcode);
    }

    /** Chooses the push instruction for one operand based on its form. */
    private static String push(String operand) {
        if (TACOperands.isIntLiteral(operand)) {
            return "PUSH_INT " + operand;
        }
        if (TACOperands.isFloatLiteral(operand)) {
            return "PUSH_FLOAT " + operand;
        }
        if (TACOperands.isStringLiteral(operand)) {
            return "PUSH_STR " + operand;
        }
        if (TACOperands.isBooleanLiteral(operand)) {
            return "PUSH_BOOL " + operand;
        }
        if (TACOperands.isTemp(operand)) {
            return "LOAD " + operand;
        }
        return "PUSH_COL " + operand;
    }

    private static String filterOpcode(String relop) {
        switch (relop) {
            case "=": return "FILTER_EQ";
            case "!=": return "FILTER_NE";
            case "<": return "FILTER_LT";
            case "<=": return "FILTER_LE";
            case ">": return "FILTER_GT";
            case ">=": return "FILTER_GE";
            default: throw new IllegalArgumentException("Unknown relational operator: " + relop);
        }
    }

    private static String arithmeticOpcode(String op) {
        switch (op) {
            case "+": return "ADD";
            case "-": return "SUB";
            case "*": return "MUL";
            default: return "DIV";
        }
    }
}
