
package minisql.optimization;

import java.util.*;
import minisql.intermediate.TACInstruction;

public final class CodeOptimizer {

    private List<TACInstruction> originalInstructions = new ArrayList<>();

    public List<TACInstruction> optimize(List<TACInstruction> instructions) {
        originalInstructions = instructions == null
                ? new ArrayList<>()
                : new ArrayList<>(instructions);

        List<TACInstruction> result = new ArrayList<>();
        Map<String, String> constants = new HashMap<>();

        for (TACInstruction instruction : originalInstructions) {
            String opcode = instruction.getOpcode();
            String arg1 = replace(instruction.getArg1(), constants);
            String arg2 = replace(instruction.getArg2(), constants);

            TACInstruction current =
                    new TACInstruction(opcode, arg1, arg2, instruction.getResult());

            // Constant folding
            if (isArithmetic(opcode)) {
                Double a = parseNumber(arg1);
                Double b = parseNumber(arg2);

                if (a != null && b != null) {
                    Double value = calculate(opcode, a, b);

                    if (value != null) {
                        current = new TACInstruction(
                                "ASSIGN", formatNumber(value), "",
                                instruction.getResult());
                    }
                }
            }

            // Constant propagation
            if ("ASSIGN".equals(current.getOpcode())
                    && current.getResult() != null
                    && !current.getResult().isEmpty()
                    && parseNumber(current.getArg1()) != null) {

                constants.put(current.getResult(), current.getArg1());
            } else if (current.getResult() != null
                    && !current.getResult().isEmpty()) {
                constants.remove(current.getResult());
            }

            // Duplicate instruction elimination
            if (!result.contains(current) || isSideEffecting(current)) {
                result.add(current);
            }
        }

        return result;
    }

    private String replace(String value, Map<String, String> constants) {
        if (value == null) return "";
        return constants.getOrDefault(value, value);
    }

    private Double calculate(String op, double a, double b) {
        switch (op) {
            case "+": return a + b;
            case "-": return a - b;
            case "*": return a * b;
            case "/": return b == 0 ? null : a / b;
            default: return null;
        }
    }

    private boolean isArithmetic(String op) {
        return "+".equals(op) || "-".equals(op)
                || "*".equals(op) || "/".equals(op);
    }

    private Double parseNumber(String value) {
        try {
            return Double.valueOf(value);
        } catch (Exception e) {
            return null;
        }
    }

    private String formatNumber(double value) {
        if (value == Math.rint(value)) {
            return Long.toString((long) value);
        }
        return Double.toString(value);
    }

    private boolean isSideEffecting(TACInstruction instruction) {
        String op = instruction.getOpcode();
        return "CREATE_TABLE".equals(op)
                || "INSERT".equals(op)
                || "UPDATE".equals(op)
                || "DELETE".equals(op)
                || "RETURN".equals(op);
    }

    public List<TACInstruction> getOriginalInstructions() {
        return new ArrayList<>(originalInstructions);
    }

    public List<TACInstruction> getBeforeAfterComparison(
            List<TACInstruction> optimized) {
        List<TACInstruction> comparison = new ArrayList<>(originalInstructions);
        comparison.add(new TACInstruction("=== OPTIMIZED ===", "", "", ""));
        if (optimized != null) comparison.addAll(optimized);
        return comparison;
    }
}
