import { get } from 'node:https';

export function latestPublication(repository: string): Promise<number> {
  const url = `https://api.github.com/repos/${repository}/actions/workflows/docker-publish.yml/runs?branch=main&event=push&status=success&per_page=1`;
  return new Promise((resolve, reject) => {
    // The local Freebox uses a self-signed certificate. Always verify GitHub separately.
    const request = get(url, {
      rejectUnauthorized: true,
      headers: { 'User-Agent': 'FreeboxOS-Ultra-Dashboard' },
      signal: AbortSignal.timeout(6000),
    }, response => {
      if (response.statusCode !== 200) {
        response.resume();
        reject(new Error('GitHub unavailable'));
        return;
      }
      let body = '';
      response.setEncoding('utf8');
      response.on('data', chunk => { body += chunk; });
      response.on('error', reject);
      response.on('end', () => {
        try {
          const run = JSON.parse(body).workflow_runs?.[0]?.run_number;
          if (!Number.isSafeInteger(run) || run <= 0) throw new Error('Invalid run');
          resolve(run);
        } catch (error) { reject(error); }
      });
    });
    request.on('error', reject);
  });
}

export function createUpdateCheck(repository: string, installed: number, lookup = latestPublication) {
  let nextCheck = 0;
  let latest = installed;
  let pending: Promise<void> | undefined;
  return async () => {
    if (!/^[\w.-]+\/[\w.-]+$/.test(repository) || !Number.isSafeInteger(installed) || installed <= 0) return null;
    if (Date.now() >= nextCheck) {
      nextCheck = Date.now() + 15 * 60_000;
      pending = lookup(repository).then(run => { latest = run; }).catch(() => {
        // Keep the last known publication if GitHub is offline or rate-limited.
      });
    }
    await pending;
    return latest > installed ? { run: latest, repository } : null;
  };
}
