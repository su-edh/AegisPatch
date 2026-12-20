import fs from 'fs';
import path from 'path';
import { run as runScanner } from './scanner-agent';
import { run as runFixer } from './fixer-agent';

(async () => {
  const requestedPath = process.argv[2] || process.env.TARGET_REPO_PATH || process.cwd();
  const targetRepoPath = path.resolve(requestedPath);
  if (!fs.existsSync(targetRepoPath) || !fs.statSync(targetRepoPath).isDirectory()) {
    throw new Error(`Target repository directory does not exist: ${targetRepoPath}`);
  }

  const findings = await runScanner(targetRepoPath);
  await runFixer(findings);
})();
