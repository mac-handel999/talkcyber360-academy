import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

import en from './locales/en/translation.json'

const savedLang = (() => {
  try { return localStorage.getItem('academy-language') } catch { return null }
})()

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
  },
  fallbackLng: 'en',
  lng: savedLang || 'en',
  interpolation: { escapeValue: false },
  supportedLngs: ['en', 'fr', 'es', 'ha', 'yo', 'ig', 'pcm', 'sw'],
})

export default i18n
