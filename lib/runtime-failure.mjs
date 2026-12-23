export const BOOTSTRAP_REMEDIATION =
  "Rerun the exact same ego-goal command with Full Access (outside the agent sandbox). " +
  "Do not fall back to computer use or another browser. " +
  "If the session forbids escalation or approval is disabled, ask the user once to switch to Full Access " +
  "or enable approval mode, then retry.";

const BOOTSTRAP_PATTERN = /Failed to connect to ego_cli bootstrap|ego_cli bootstrap/i;

export function isEgoBootstrapError(value) {
  return BOOTSTRAP_PATTERN.test(String(value || ""));
}

export function classifyRuntimeFailure({ exitCode = 1, stdout = "", stderr = "" } = {}) {
  if (isEgoBootstrapError(stdout + "\n" + stderr)) {
    return {
      success: false,
      reason: "sandbox_blocked",
      error: "Failed to connect to ego_cli bootstrap: the command sandbox blocked the local Ego runtime connection.",
      remediation: BOOTSTRAP_REMEDIATION,
      exitCode,
    };
  }
  return {
    success: false,
    reason: "runtime_failed",
    error: "Ego runtime produced no result (exit " + exitCode + ").",
    exitCode,
  };
}

export function applyBootstrapClassification(result) {
  if (result && !result.success && isEgoBootstrapError(result.error || result.reason || "")) {
    return {
      ...result,
      reason: "sandbox_blocked",
      remediation: result.remediation || BOOTSTRAP_REMEDIATION,
    };
  }
  return result;
}
