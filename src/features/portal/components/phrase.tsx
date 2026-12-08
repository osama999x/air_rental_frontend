"use client";

import { createContext, useCallback, useContext, type ReactNode } from "react";
import { translateForm } from "./form-phrases";

const PhraseContext = createContext<(text: string) => string>((text) => text);

export function FormLanguage({ language, children }: { language: string; children: ReactNode }) {
  const phrase = useCallback((text: string) => translateForm(language, text), [language]);
  return <PhraseContext.Provider value={phrase}>{children}</PhraseContext.Provider>;
}

export function usePhrase() {
  return useContext(PhraseContext);
}

export function Phrase({ text }: { text: string }) {
  return <>{usePhrase()(text)}</>;
}
