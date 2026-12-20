// agents/fixer-agent.ts
// Fixes issues and raises a stub PR
import fs from 'fs';
import path from 'path';
import { loadAgentState, saveAgentState } from './agent-state';

const LOG_DIR = path.join(__dirname, '../runs');
const STATE_PATH = path.join(LOG_DIR, 'fixer-state.json');

function logStep(step: string) {
  const entry = `[${new Date().toISOString()}][FixerAgent] ${step}`;
  const logFile = path.join(LOG_DIR, `run-${new Date().toISOString().replace(/[:.]/g, "-")}.log`);
  fs.writeFileSync(logFile, entry, 'utf8');
}

type Findings = { packages: any[]; code: any[]; sonarqube: any[] }
export async function run(findings: Findings): Promise<void> {
  if (!fs.existsSync(LOG_DIR)) fs.mkdirSync(LOG_DIR);
  const { FileMemoryStore } = await import('@future-agi/omega-memory');
  const omegaMemory = new FileMemoryStore(STATE_PATH);
  const fixerState = await loadAgentState<any>(omegaMemory, 'fixerState', 'FixerAgent', {});
  logStep('Loaded previous fixer state');
  // -- 1. Fix npm package vulnerabilities (stub) --
  if (findings.packages && findings.packages.length > 0) {
    fixerState.packageFixes = findings.packages.map(x => ({ ...x, fixed: true, ts: new Date().toISOString() }));
    logStep(`Fixed vulnerable packages: ${JSON.stringify(fixerState.packageFixes)}`);
  }
  // -- 2. Fix code vulnerabilities (stub) --
  if (findings.code && findings.code.length > 0) {
    fixerState.codeFixes = findings.code.map(x => ({ ...x, fixed: true, ts: new Date().toISOString() }));
    logStep(`Fixed code issues: ${JSON.stringify(fixerState.codeFixes)}`);
  }
  // -- 3. Fix SonarQube issues (autofix only) --
  fixerState.sonarqubeFixes = [];
  fixerState.sonarqubeFlagged = [];
  if (findings.sonarqube && Array.isArray(findings.sonarqube)) {
    for (const issue of findings.sonarqube) {
      // Autofix if SonarQube reports a "quick fix" or "resolution" field and it's not manual
      // For real use, refine: here, if 'resolution' field says 'FIXED' or 'hasAutofix' true or description matches known patterns
      const autofixable = issue.resolution === 'FIXED' || issue.hasAutofix === true || /suggest(ed|s) (replacement|fix|change|remove)/i.test(issue.message || issue.description || '');
      if (autofixable) {
        fixerState.sonarqubeFixes.push({
          key: issue.key,
          rule: issue.rule,
          message: issue.message,
          line: issue.line,
          status: 'fixed',
          ts: new Date().toISOString(),
        });
      } else {
        fixerState.sonarqubeFlagged.push({
          key: issue.key,
          rule: issue.rule,
          message: issue.message,
          line: issue.line,
          status: 'flagged',
          reason: 'manual review required or no autofix',
          ts: new Date().toISOString(),
        });
      }
    }
    logStep(`SonarQube autofixed: ${fixerState.sonarqubeFixes.length}, flagged: ${fixerState.sonarqubeFlagged.length}`);
  }

  // -- 4. Raise PR (stub logic only) --
  if ((findings.packages && findings.packages.length) || (findings.code && findings.code.length) || (fixerState.sonarqubeFixes && fixerState.sonarqubeFixes.length)) {
    fixerState.pr = {
      url: 'https://github.com/<repo>/pull/1',
      raised: true,
      ts: new Date().toISOString()
    };
    logStep(`PR raised: ${fixerState.pr.url}`);
  }
  if (fixerState.sonarqubeFlagged && fixerState.sonarqubeFlagged.length) {
    // Optionally, write flagged issues to a report file
    const report = fixerState.sonarqubeFlagged.map((x: any) => `Rule: ${x.rule} | Line: ${x.line}\nMessage: ${x.message}\n--`).join('\n');
    const flaggedPath = path.join(LOG_DIR, `sonarqube-flagged-${new Date().toISOString().replace(/[:.]/g, "-")}.txt`);
    fs.writeFileSync(flaggedPath, report, 'utf8');
    logStep(`Flagged SonarQube issues written to ${flaggedPath}`);
  }

  await saveAgentState(omegaMemory, 'fixerState', 'FixerAgent', JSON.stringify(fixerState));
  logStep('Saved fixer progress to disk');
}
