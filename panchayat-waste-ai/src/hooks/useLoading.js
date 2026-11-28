import { useEffect, useState } from 'react';

// Shows a short loading state when a page opens. In Stage 2 this becomes a real
// "loading while the API responds" flag. For now it just simulates a short fetch.
export default function useLoading(ms = 450) {
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setLoading(false), ms);
    return () => clearTimeout(t);
  }, [ms]);
  return loading;
}
