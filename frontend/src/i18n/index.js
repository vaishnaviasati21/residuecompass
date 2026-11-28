import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

const resources = {
  en: {
    translation: {
      appTitle: 'RESIDUE COMPASS EXCHANGE',
      subtitle1: 'AI-Powered Agricultural Sustainability & Crop-Residue Management',
      subtitle2: 'IIT Indore MFSS SUSTAIN-AI 2026',
      officer: 'Officer',
      farmer: 'Farmer',
      buyer: 'Buyer',
      email: 'Email',
      enterEmail: 'Enter email',
      password: 'Password',
      enterPassword: 'Enter password',
      login: 'Log In',
      signInWithGoogle: 'Sign in with OTP / Google',
      fillDemo: 'Fill demo account',
      activeDistricts: 'Active Districts',
      predictedBiomass: 'Predicted Biomass',
      commandCenter: 'Officer Command Center',
      villageIntelligence: 'Village Intelligence',
      burnMonitoring: 'Burn Monitoring',
      matchOperations: 'Match Operations',
    },
  },
  hi: {
    translation: {
      appTitle: 'RESIDUE COMPASS EXCHANGE',
      subtitle1: 'एआई-संचालित कृषि स्थिरता और फसल-अवशेष प्रबंधन',
      subtitle2: 'IIT Indore MFSS SUSTAIN-AI 2026',
      officer: 'अधिकारी',
      farmer: 'किसान',
      buyer: 'खरीदार',
      email: 'ईमेल',
      enterEmail: 'ईमेल दर्ज करें',
      password: 'पासवर्ड',
      enterPassword: 'पासवर्ड दर्ज करें',
      login: 'लॉग इन',
      signInWithGoogle: 'OTP / Google से साइन इन करें',
      fillDemo: 'डेमो खाता भरें',
      activeDistricts: 'सक्रिय जिले',
      predictedBiomass: 'अनुमानित बायोमास',
      commandCenter: 'अधिकारी कमांड सेंटर',
      villageIntelligence: 'ग्राम बुद्धिमत्ता',
      burnMonitoring: 'पराली दहन निगरानी',
      matchOperations: 'मिलान संचालन',
    },
  },
  pa: {
    translation: {
      appTitle: 'RESIDUE COMPASS EXCHANGE',
      subtitle1: 'ਏਆਈ-ਆਧਾਰਿਤ ਖੇਤੀਬਾੜੀ ਟਿਕਾਊਪਣ ਅਤੇ ਪਰਾਲੀ ਪ੍ਰਬੰਧਨ',
      subtitle2: 'IIT Indore MFSS SUSTAIN-AI 2026',
      officer: 'ਅਧਿਕਾਰੀ',
      farmer: 'ਕਿਸਾਨ',
      buyer: 'ਖਰੀਦਦਾਰ',
      email: 'ਈਮੇਲ',
      enterEmail: 'ਈਮੇਲ ਦਰਜ ਕਰੋ',
      password: 'ਪਾਸਵਰਡ',
      enterPassword: 'ਪਾਸਵਰਡ ਦਰਜ ਕਰੋ',
      login: 'ਲਾਗ ਇਨ',
      signInWithGoogle: 'OTP / Google ਨਾਲ ਸਾਈਨ ਇਨ ਕਰੋ',
      fillDemo: 'ਡੈਮੋ ਖਾਤਾ ਭਰੋ',
      activeDistricts: 'ਸਰਗਰਮ ਜ਼ਿਲ੍ਹੇ',
      predictedBiomass: 'ਅਨੁਮਾਨਿਤ ਬਾਇਓਮਾਸ',
      commandCenter: 'ਅਧਿਕਾਰੀ ਕਮਾਂਡ ਸੈਂਟਰ',
      villageIntelligence: 'ਪਿੰਡ ਜਾਣਕਾਰੀ',
      burnMonitoring: 'ਅੱਗ ਨਿਗਰਾਨੀ',
      matchOperations: 'ਮੇਲ ਸੰਚਾਲਨ',
    },
  },
}

i18n.use(initReactI18next).init({
  resources,
  lng: localStorage.getItem('rcx_lang') || 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
})

export default i18n
