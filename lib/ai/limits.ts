/** Groq free-tier limits. Confirm the real numbers on the account's Limits page. */
function num(name: string, fallback: number): number {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v > 0 ? v : fallback;
}

export function limits() {
  return {
    tpm: num("GROQ_TPM", 8000),
    tpd: num("GROQ_TPD", 200000),
    rpm: num("GROQ_RPM", 30),
    rpd: num("GROQ_RPD", 1000),
    casesPerWorkspacePerDay: num("AI_CASES_PER_WORKSPACE_PER_DAY", 15),
    extractsPerWorkspacePerDay: num("AI_EXTRACTS_PER_WORKSPACE_PER_DAY", 10),
    dailyReserveTokens: num("AI_DAILY_RESERVE_TOKENS", 20000),
    tpmGuard: 0.85,
    tpdGuard: 0.9,
    maxWaitMs: 8000,
    maxTesterWaitMs: 10000,
  } as const;
}
