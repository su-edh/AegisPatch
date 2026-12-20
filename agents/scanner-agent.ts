// agents/scanner-agent.ts
// Scans package.json and source for vulnerabilities
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { loadAgentState, saveAgentState } from './agent-state';

const LOG_DIR = path.join(__dirname, '../runs');
const STATE_PATH = path.join(LOG_DIR, 'scanner-state.json');

function logStep(step: string) {
  const entry = `[${new Date().toISOString()}][ScannerAgent] ${step}`;
  const logFile = path.join(LOG_DIR, `run-${new Date().toISOString().replace(/[:.]/g, "-")}.log`);
  fs.writeFileSync(logFile, entry, 'utf8');
}

function findPackageDirs(directory: string): string[] {
  const ignoredDirs = new Set(['.git', 'node_modules', 'dist', 'build', 'coverage']);
  const packageDirs: string[] = [];

  if (fs.existsSync(path.join(directory, 'package.json'))) packageDirs.push(directory);
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && !ignoredDirs.has(entry.name)) {
      packageDirs.push(...findPackageDirs(path.join(directory, entry.name)));
    }
  }
  return packageDirs;
}

function scanPackages(targetRepoPath: string): any[] {
  const vulnerabilities: any[] = [];
  for (const packageDir of findPackageDirs(targetRepoPath)) {
    const audit = spawnSync('npm', ['audit', '--json'], { cwd: packageDir, encoding: 'utf8' });
    if (audit.error) throw audit.error;

    let report: any;
    try {
      report = JSON.parse(audit.stdout);
    } catch {
      throw new Error(`npm audit returned invalid JSON for ${packageDir}: ${audit.stderr || audit.stdout}`);
    }
    if (report.error) {
      throw new Error(`npm audit failed for ${packageDir}: ${report.error.summary || report.error.code}`);
    }

    for (const [pkg, details] of Object.entries<any>(report.vulnerabilities || {})) {
      vulnerabilities.push({
        packageDir: path.relative(targetRepoPath, packageDir) || '.',
        pkg,
        severity: details.severity,
        range: details.range,
        fixAvailable: details.fixAvailable
      });
    }
  }
  return vulnerabilities;
}

function scanCode(targetRepoPath: string): any[] {
  const ignoredDirs = new Set(['.git', 'node_modules', 'dist', 'build', 'coverage']);
  const vulnerabilities: any[] = [];

  function visit(directory: string) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const filePath = path.join(directory, entry.name);
      if (entry.isDirectory() && !ignoredDirs.has(entry.name)) {
        visit(filePath);
      } else if (entry.isFile() && /\.(?:[cm]?[jt]sx?)$/.test(entry.name)) {
        const src = fs.readFileSync(filePath, 'utf8');
        if (src.includes('eval(')) {
          vulnerabilities.push({
            file: path.relative(targetRepoPath, filePath),
            issue: 'Use of eval',
            fix: 'Avoid eval'
          });
        }
      }
    }
  }

  visit(targetRepoPath);
  return vulnerabilities;
}

type Findings = { packages: any[]; code: any[]; sonarqube: any[] };
export async function run(targetRepoPath: string): Promise<Findings> {
  // Initialize log directory if needed
  if (!fs.existsSync(LOG_DIR)) fs.mkdirSync(LOG_DIR);
  const { FileMemoryStore } = await import('@future-agi/omega-memory');
  const omegaMemory = new FileMemoryStore(STATE_PATH);
  const findings: Findings = await loadAgentState<Findings>(
    omegaMemory,
    'findings',
    'ScannerAgent',
    { packages: [], code: [], sonarqube: [] }
  );
  logStep(`Scanning target repository: ${targetRepoPath}`);

  findings.packages = scanPackages(targetRepoPath);
  findings.code = scanCode(targetRepoPath);

  // SonarQube integration
  let sonarqubeIssues: any[] = [];
  const sonarHost = process.env.SONARQUBE_HOST;
  const sonarToken = process.env.SONARQUBE_TOKEN;
  const sonarProjectKey = process.env.SONARQUBE_PROJECT_KEY || path.basename(targetRepoPath); // or make this configurable
  if (sonarHost && sonarToken && sonarProjectKey) {
    try {
      const { fetchSonarIssues } = await import('./sonarqube-utils.js');
      sonarqubeIssues = await fetchSonarIssues({ host: sonarHost, token: sonarToken, projectKey: sonarProjectKey });
      logStep(`Fetched ${sonarqubeIssues.length} issues from SonarQube for ${sonarProjectKey}`);
    } catch (e) {
      logStep(`SonarQube issue fetch failed: "${e}"`);
    }
  } else {
    logStep('SonarQube integration skipped: SONARQUBE_HOST, SONARQUBE_TOKEN, or SONARQUBE_PROJECT_KEY not set.');
  }
  findings.sonarqube = sonarqubeIssues;

  logStep(`Scan complete: ${findings.packages.length} package findings, ${findings.code.length} code findings, ${sonarqubeIssues.length} SonarQube findings`);
  await saveAgentState(omegaMemory, 'findings', 'ScannerAgent', JSON.stringify(findings));
  logStep('Saved current scan findings to disk');
  return findings;
}
