import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';

export function useV3SessionRevision() {
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let lastUser: string | null | undefined;
    const subscription = supabase?.auth.onAuthStateChange((event, session) => {
      const nextUser = session?.user.id ?? null;
      if (event !== 'INITIAL_SESSION' && nextUser !== lastUser) {
        setRevision(value => value + 1);
      }
      lastUser = nextUser;
    }).data.subscription;
    return () => subscription?.unsubscribe();
  }, []);

  return revision;
}
