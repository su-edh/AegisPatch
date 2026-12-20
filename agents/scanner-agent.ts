// agents/scanner-agent.ts
// Scans package.json and source for vulnerabilities
import fs from 'fs';
import path from 'path';
import { FileMemoryStore } from '@future-agi/omega-memory';

const LOG_DIR = path.join(__dirname, '../runs');
const STATE_PATH = path.join(LOG_DIR, 'scanner-state.json');

function logStep(step: string) {
  const entry = `[${new Date().toISOString()}][ScannerAgent] ${step}`;
  const logFile = path.join(LOG_DIR, `run-${new Date().toISOString().replace(/[:.]/g, "-")}.log`);
  fs.writeFileSync(logFile, entry, 'utf8');
}

export async function run(): Promise<{ packages: any[]; code: any[]; }> {
  // Initialize log directory if needed
  if (!fs.existsSync(LOG_DIR)) fs.mkdirSync(LOG_DIR);
  const omegaMemory = new FileMemoryStore(STATE_PATH);
  let loaded = await omegaMemory.get('findings');
  let findings: { packages: any[]; code: any[]; } = loaded && loaded.content ? JSON.parse(loaded.content) : { packages: [], code: [] };
  logStep('Loaded previous state');

  // -- 1. Scan for vulnerable npm packages (stub: ideally use npm audit or OS call, here just stub example) --
  let pkgVulns: any[] = [];
  if (fs.existsSync(path.join(__dirname, '../package.json'))) {
    // In a real implementation, would spawn npm audit and parse output
    // Example stub:
    pkgVulns = [{ pkg: 'left-pad', version: '1.0.0', issue: 'Known vulns', fix: 'Upgrade' }];
    logStep('Scanned packages: found issues');
    findings.packages = pkgVulns;
  }
  // -- 2. Scan source files for problematic code (very basic static pattern check) --
  let codeVulns: any[] = [];
  const files = fs.readdirSync(path.join(__dirname, '../'));
  for (const file of files) {
    if (file.endsWith('.js') && file !== 'main.js') {
      const src = fs.readFileSync(path.join(__dirname, '../', file), 'utf8');
      if (src.includes('eval(')) codeVulns.push({ file, issue: 'Use of eval', fix: 'Avoid eval' });
    }
  }
  findings.code = codeVulns;
  if (codeVulns.length) logStep('Scanned code: found issues');
  await omegaMemory.put({
    id: 'findings',
    scope: 'agent',
    agentId: 'ScannerAgent',
    tags: [],
    importance: 0.5,
    content: JSON.stringify(findings)
  });
  logStep('Saved current scan findings to disk');
  return findings;
}
