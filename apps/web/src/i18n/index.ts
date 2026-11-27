import i18n from "i18next"
import { initReactI18next } from "react-i18next"

import { en } from "@/i18n/locales/en"
import { ru } from "@/i18n/locales/ru"

export const LANGUAGES = ["ru", "en"] as const
export type Language = (typeof LANGUAGES)[number]

const STORAGE_KEY = "language"

function isLanguage(value: string | null): value is Language {
  return LANGUAGES.includes(value as Language)
}

function getInitialLanguage(): Language {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (isLanguage(stored)) {
    return stored
  }

  return navigator.language.toLowerCase().startsWith("ru") ? "ru" : "en"
}

export function setLanguage(language: Language) {
  localStorage.setItem(STORAGE_KEY, language)
  void i18n.changeLanguage(language)
}

void i18n.use(initReactI18next).init({
  resources: {
    ru: { translation: ru },
    en: { translation: en },
  },
  lng: getInitialLanguage(),
  fallbackLng: "ru",
  interpolation: { escapeValue: false },
})

document.documentElement.lang = i18n.language
i18n.on("languageChanged", (language) => {
  document.documentElement.lang = language
})

export default i18n
