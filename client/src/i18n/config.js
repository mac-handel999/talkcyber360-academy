import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

import en from './locales/en/translation.json'
import fr from './locales/fr/translation.json'
import es from './locales/es/translation.json'
import ha from './locales/ha/translation.json'
import yo from './locales/yo/translation.json'
import ig from './locales/ig/translation.json'
import pcm from './locales/pcm/translation.json'
import sw from './locales/sw/translation.json'

const savedLang = (() => {
  try { return localStorage.getItem('academy-language') } catch { return null }
})()

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    fr: { translation: fr },
    es: { translation: es },
    ha: { translation: ha },
    yo: { translation: yo },
    ig: { translation: ig },
    pcm: { translation: pcm },
    sw: { translation: sw },
  },
  fallbackLng: 'en',
  lng: savedLang || 'en',
  interpolation: { escapeValue: false },
  supportedLngs: ['en', 'fr', 'es', 'ha', 'yo', 'ig', 'pcm', 'sw'],
})

export default i18n
