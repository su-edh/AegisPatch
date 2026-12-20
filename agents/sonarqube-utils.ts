// agents/sonarqube-utils.ts
// ESM-only node-fetch in Node16 modules: use dynamic import

export async function fetchSonarIssues({
  host,
  token,
  projectKey
}: { host: string; token: string; projectKey: string }): Promise<any[]> {
  // dynamically import fetch inside the function scope for CJS compatibility
  const fetch = async (input: any, init?: any) => (await import('node-fetch')).default(input, init);
  const baseUrl = `${host.replace(/\/$/, '')}/api/issues/search`;
  const issues: any[] = [];
  let pageIndex = 1;
  let total = 0;
  const pageSize = 100;
  do {
    const url = `${baseUrl}?componentKeys=${encodeURIComponent(projectKey)}&types=VULNERABILITY,BUG,CODE_SMELL&p=${pageIndex}&ps=${pageSize}`;
    const resp = await fetch(url, {
      headers: { "Authorization": `Basic ${Buffer.from(token + ':').toString('base64')}` }
    });
    if (!resp.ok) throw new Error(`SonarQube API error: ${resp.status} ${resp.statusText}`);
    const data: any = await resp.json();
    if (data && Array.isArray(data.issues)) issues.push(...data.issues);
    total = (data && typeof data.total === 'number') ? data.total : 0;
    pageIndex++;
  } while (issues.length < total);
  return issues;
}
