import { getItem, setItem } from 'expo-secure-store';
import { useSyncExternalStore } from 'react';

export type Preference<Value extends string> = {
  get: () => Value;
  set: (value: Value) => void;
  subscribe: (listener: () => void) => () => void;
};

/**
 * Bu telefonda saklanan seçim. Eşzamanlı okunur ki ilk çizim doğru renk ve dille yapılsın. Okunamayan
 * ya da tanınmayan değerin yerine `values` içindeki ilk değer geçer. Oturumdan ayrı bir anahtarda
 * durduğu için çıkışta silinmez.
 */
export function createPreference<const Values extends readonly [string, ...string[]]>(
  key: string,
  values: Values,
): Preference<Values[number]> {
  let current = read(key, values);
  const listeners = new Set<() => void>();

  return {
    get: () => current,
    set: (value) => {
      current = value;
      try {
        setItem(key, value);
      } catch {
        // Saklanamadı; seçim uygulama kapanana kadar geçerlidir.
      }
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

function read<Values extends readonly [string, ...string[]]>(
  key: string,
  values: Values,
): Values[number] {
  try {
    const stored = getItem(key);
    return values.find((value) => value === stored) ?? values[0];
  } catch {
    return values[0];
  }
}

export function usePreference<Value extends string>({ get, subscribe }: Preference<Value>): Value {
  return useSyncExternalStore(subscribe, get);
}
