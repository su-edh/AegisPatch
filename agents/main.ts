// agents/main.ts
// Entry point to kick off both agents.

import { run as runScanner } from './scanner-agent';
import { run as runFixer } from './fixer-agent';

(async () => {
  // Start ScannerAgent: loads previous state and runs or resumes scan
  const findings = await runScanner();
  // Start FixerAgent: loads previous state and works on open findings
  await runFixer(findings);
})();
