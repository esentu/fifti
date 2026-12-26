import type { Household } from '@/lib/household';

import { useSession } from './session-provider';

/** Oturumu açık ekranlar için: kişinin evi ve ev isteklerinin sonucunu gösterme. */
export function useHousehold() {
  const { state, showHousehold, reload, signOut } = useSession();
  const signedIn = state.status === 'signedIn' ? state : null;

  return {
    household: signedIn?.household ?? null,
    homeDeleted: signedIn?.homeDeleted ?? false,
    /** İsteği gönderen çizimdeki oturuma bağlıdır; çıkıştan sonra gelen sonuç yok sayılır. */
    show: (household: Household | null, homeDeleted?: boolean) => {
      if (signedIn) showHousehold(signedIn.run, household, homeDeleted);
    },
    reload,
    signOut,
  };
}
