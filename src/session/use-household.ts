import { useSession, type ShowHome } from './session-provider';

/** Oturumu açık ekranlar için: kişinin evi ve ev isteklerinin sonucunu gösterme. */
export function useHousehold() {
  const { state, startHomeRequest, clearHomeExit, renameMe, reload, signOut } =
    useSession();
  const signedIn = state.status === 'signedIn' ? state : null;

  return {
    household: signedIn?.household ?? null,
    homeExit: signedIn?.homeExit ?? null,
    /**
     * Ev isteğinden önce çağrılır, sonuç dönen işlevle gösterilir. İsteği gönderen çizimdeki oturuma
     * bağlıdır; geç gelen sonucun neden yok sayıldığı session-provider.tsx içindedir.
     */
    startHomeRequest: (): ShowHome => (signedIn ? startHomeRequest(signedIn.run) : () => {}),
    clearHomeExit,
    renameMe: (name: string) => {
      if (signedIn) renameMe(signedIn.run, name);
    },
    reload,
    signOut,
  };
}
