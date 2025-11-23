// context/language-context.tsx
'use client';

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import en from '@/locales/en.json';
import hi from '@/locales/hi.json';
import kn from '@/locales/kn.json';
/*
  Uploaded logo (for reference):
  /mnt/data/c918caa3-e790-4f7c-b362-649d54f23baf.png
*/

type Language = 'en' | 'hi' | 'kn';

interface LanguageContextType {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: string, vars?: Record<string, any>, fallback?: string) => string;
  ready: boolean;
}


const translations: Record<string, any> = {
  en,
  hi,
  kn,
};

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const STORAGE_KEY = 'ag_language';

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    if (typeof window === 'undefined') return 'en';
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'en' || stored === 'hi' || stored === 'kn') return stored;
    const nav = navigator.language?.split?.('-')?.[0];
    if (nav === 'hi' || nav === 'kn') return nav as Language;
    return 'en';
  });

  const [messages, setMessages] = useState<Record<string, any>>(translations[language] || {});
  const [ready, setReady] = useState<boolean>(true); // since we're importing JSON, ready is immediate

  useEffect(() => {
    // If you later switch to dynamic loading, you can set ready=false while loading.
    setMessages(translations[language] || translations['en']);
    setReady(true);
    if (typeof window !== 'undefined') localStorage.setItem(STORAGE_KEY, language);
  }, [language]);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
  };

  const t = (key: string, vars?: Record<string, any>, fallback = ''): string => {
    if (!messages) return fallback || key;
  
    // Find the translation value using dot notation
    const keys = key.split('.');
    let cur: any = messages;
    for (const k of keys) {
      if (cur && typeof cur === 'object' && k in cur) {
        cur = cur[k];
      } else {
        return fallback || key;
      }
    }
  
    // If value is not a string, return fallback
    if (typeof cur !== 'string') return fallback || key;
  
    // Interpolate variables
    if (vars && typeof vars === 'object') {
      Object.entries(vars).forEach(([vKey, vVal]) => {
        cur = cur.replaceAll(`{${vKey}}`, String(vVal));
      });
    }
  
    return cur;
  };
  

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, ready }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}

/**
 * LanguageSwitcher - dropdown select for en / hi / kn
 *
 * Minimal styling provided; replace classes with your design system classes as needed.
 */
export function LanguageSwitcher() {
  const { language, setLanguage } = useLanguage();

  const onChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value as Language;
    setLanguage(val);
  };

  return (
    <div>
      <label htmlFor="language-select" className="sr-only">
        Select language
      </label>
      <select
        id="language-select"
        value={language}
        onChange={onChange}
        className="border rounded px-3 py-2 bg-white text-sm"
        aria-label="Select language"
      >
        <option value="en">English</option>
        <option value="hi">हिंदी</option>
        <option value="kn">ಕನ್ನಡ</option>
      </select>
    </div>
  );
}
