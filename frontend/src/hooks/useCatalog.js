import { useEffect, useState } from 'react';
import { catalogService } from '../services/catalogService.js';

let cache = null;
let inflight = null;

/** Categories + skills, fetched once per page load and shared. */
export default function useCatalog() {
  const [data, setData] = useState(cache || { categories: [], skills: [] });
  const [loading, setLoading] = useState(!cache);

  useEffect(() => {
    if (cache) return;
    inflight = inflight || Promise.all([catalogService.categories(), catalogService.skills()])
      .then(([categories, skills]) => { cache = { categories, skills }; return cache; })
      .finally(() => { inflight = null; });
    inflight.then((d) => { setData(d); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  return { ...data, loading };
}

export const resetCatalogCache = () => { cache = null; };
