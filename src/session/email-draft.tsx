import { createContext, use, useState, type ReactNode } from 'react';

type EmailDraft = [email: string, setEmail: (email: string) => void];

const EmailDraftContext = createContext<EmailDraft | null>(null);

/** Yazılan e-posta giriş ile kayıt arasında taşınır; oturum açılınca unutulur. */
export function EmailDraftProvider({ children }: { children: ReactNode }) {
  const [email, setEmail] = useState('');
  return <EmailDraftContext value={[email, setEmail]}>{children}</EmailDraftContext>;
}

export function useEmailDraft(): EmailDraft {
  const draft = use(EmailDraftContext);
  if (!draft) throw new Error('useEmailDraft, EmailDraftProvider içinde kullanılmalı.');
  return draft;
}
