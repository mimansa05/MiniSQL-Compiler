
package minisql.target;

import java.util.ArrayList;
import java.util.List;
import minisql.intermediate.TACInstruction;

/**
 * Converts optimized TAC into assembly-like target instructions.
 */
public final class TargetCodeGenerator {

    public List<String> generate(List<TACInstruction> instructions) {
        List<String> target = new ArrayList<>();

        if (instructions == null) {
            return target;
        }

        int register = 1;

        for (TACInstruction instruction : instructions) {
            String opcode = instruction.getOpcode();

            switch (opcode) {

                case "CREATE_TABLE":
                    target.add("CREATE_TABLE " + instruction.getArg1());
                    break;

                case "COLUMN":
                    target.add("DEFINE_COLUMN "
                            + instruction.getResult() + "."
                            + instruction.getArg1() + " "
                            + instruction.getArg2());
                    break;

                case "SCAN":
                    target.add("LOAD_TABLE " + instruction.getArg1());
                    break;

                case "FILTER":
                    String condition = instruction.getArg2();
                    target.add("CMP " + condition);
                    target.add("JUMP_IF_FALSE NEXT");
                    break;

                case "PROJECT":
                    target.add("PROJECT " + instruction.getArg2());
                    break;

                case "INSERT":
                    target.add("INSERT_ROW " + instruction.getArg1()
                            + " [" + instruction.getArg2() + "]");
                    break;

                case "UPDATE":
                    target.add("WRITE_UPDATE " + instruction.getArg1());
                    break;

                case "DELETE":
                    target.add("DELETE_ROW " + instruction.getArg1());
                    break;

                case "RETURN":
                    target.add("RETURN");
                    break;

                case "ASSIGN":
                    target.add("LOAD " + instruction.getArg1());
                    target.add("STORE " + instruction.getResult());
                    break;

                default:
                    if (isArithmetic(opcode)) {
                        target.add("R" + register + " = "
                                + instruction.getArg1() + " "
                                + opcode + " "
                                + instruction.getArg2());

                        target.add("STORE R" + register + " "
                                + instruction.getResult());

                        register++;
                    } else {
                        target.add(opcode + " "
                                + instruction.getArg1() + " "
                                + instruction.getArg2());
                    }
                    break;
            }
        }

        return target;
    }

    private boolean isArithmetic(String opcode) {
        return "+".equals(opcode)
                || "-".equals(opcode)
                || "*".equals(opcode)
                || "/".equals(opcode);
    }
}
