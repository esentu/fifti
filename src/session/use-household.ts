import { getMyHousehold, type Household } from '@/lib/household';

import { useSession, type HomeExit } from './session-provider';

/** Oturumu açık ekranlar için: kişinin evi ve ev isteklerinin sonucunu gösterme. */
export function useHousehold() {
  const { state, showHousehold, renameMe, keepNewName, reload, signOut } = useSession();
  const signedIn = state.status === 'signedIn' ? state : null;

  return {
    household: signedIn?.household ?? null,
    homeExit: signedIn?.homeExit ?? null,
    /** İsteği gönderen çizimdeki oturuma bağlıdır; çıkıştan sonra gelen sonuç yok sayılır. */
    show: (household: Household | null, homeExit?: HomeExit) => {
      if (signedIn) showHousehold(signedIn.run, household, homeExit);
    },
    renameMe: (name: string) => {
      if (signedIn) renameMe(signedIn.run, name);
    },
    keepNewName,
    /** Evi okur; bu sırada kaydedilen ad korunur. */
    readHousehold: async () => {
      const keep = keepNewName();
      const result = await getMyHousehold();
      return result.ok && result.household
        ? { ...result, household: keep(result.household) }
        : result;
    },
    reload,
    signOut,
  };
}
