import React, { useRef, useState } from 'react';
import { ArrowUpCircle, X } from 'lucide-react';
import { usePolling } from '../../hooks/usePolling';
import { useAuthStore } from '../../stores/authStore';

type Version = { build: string; publication: { repository: string; run: number } | null };
const loadedBuild = document.querySelector<HTMLMetaElement>('meta[name="dashboard-build"]')?.content;

export function UpdateBanner() {
  const loggedIn = useAuthStore(state => state.isLoggedIn);
  const [version, setVersion] = useState<Version | null>(null);
  const [dismissed, dismiss] = useState('');
  const pending = useRef(false);

  usePolling(async () => {
    if (pending.current || document.hidden) return;
    pending.current = true;
    try {
      const response = await fetch('/api/dashboard/version', {
        cache: 'no-store', signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) return;
      const data: Version = await response.json();
      if (data?.build && typeof data.build === 'string') setVersion(data);
    } catch {
      // The server can be temporarily unreachable while Docker replaces it.
    } finally {
      pending.current = false;
    }
  }, { enabled: loggedIn && Boolean(loadedBuild), interval: 60_000 });

  if (!loggedIn || !version) return null;
  const refresh = version.build !== loadedBuild;
  const publication = version.publication;
  if (!refresh && !publication) return null;
  const id = refresh ? version.build : `docker-${publication?.run}`;
  if (dismissed === id) return null;

  return (
    <aside id="dashboard-update" role="status"
      className="sticky top-0 z-[45] flex h-16 items-center justify-center gap-2 border-b border-blue-500/40 bg-[#10264a] px-3 text-xs text-blue-100 sm:h-12 sm:gap-4 sm:text-sm">
      <ArrowUpCircle size={18} className="hidden shrink-0 sm:block" />
      <span>{refresh ? 'Mise à jour installée. Actualisez le tableau de bord.' : 'Une mise à jour du tableau de bord est disponible.'}</span>
      {refresh
        ? <button className="shrink-0 rounded-md bg-blue-600 px-3 py-1.5 font-medium text-white hover:bg-blue-500"
            onClick={() => window.location.reload()}>Actualiser</button>
        : <a className="shrink-0 font-medium underline underline-offset-4" target="_blank" rel="noopener noreferrer"
            href={`https://github.com/${publication?.repository}/actions/workflows/docker-publish.yml?query=branch%3Amain+event%3Apush`}>Voir sur GitHub</a>}
      <button className="shrink-0 p-1 hover:text-white" aria-label="Masquer cette mise à jour" onClick={() => dismiss(id)}>
        <X size={16} />
      </button>
    </aside>
  );
}
