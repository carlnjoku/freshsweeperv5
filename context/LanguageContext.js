


import React, { createContext, useState, useEffect, useContext } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import i18n from '../i18n';
import { updateUserLanguage } from '../services/connection/chatApi';
import { AuthContext } from './AuthContext';

export const LanguageContext = createContext();

export const LanguageProvider = ({ children }) => {
  const {currentUserId} = useContext(AuthContext)
  const [language, setLanguage] = useState('en');

  useEffect(() => {
    const loadLanguage = async () => {
      const storedLang = await AsyncStorage.getItem('appLanguage');
      if (storedLang) {
        setLanguage(storedLang);
        i18n.changeLanguage(storedLang);
      }
    };
    loadLanguage();
  }, []);

  // const changeLanguage = async (langCode) => {
  //   setLanguage(langCode);
  //   i18n.changeLanguage(langCode);
  //   await AsyncStorage.setItem('appLanguage', langCode);

  //   // Retry up to 3 times to get the token
  //   let token = null;
  //   for (let i = 0; i < 3; i++) {
  //     token = await AsyncStorage.getItem('accessToken');
  //     if (token) break;
  //     await new Promise(resolve => setTimeout(resolve, 500));
  //   }

  //   if (token) {
  //     try {
  //       await updateUserLanguage(langCode, token);
  //       console.log('Language updated on server:', langCode);
  //     } catch (error) {
  //       console.error('Failed to update language on server:', error);
  //     }
  //   } else {
  //     console.warn('No access token found after retries');
  //   }
  // };

  const changeLanguage = async (langCode) => {
    setLanguage(langCode);
    i18n.changeLanguage(langCode);
    await AsyncStorage.setItem('appLanguage', langCode);

    console.log('Selected language:', langCode);
    console.log('Before change:', i18n.language);
    await i18n.changeLanguage(langCode);
    console.log('After change:', i18n.language);

    console.log('Current language:', i18n.language);

    console.log('Apartment translation:', i18n.t('apartment_title'));

    console.log('Arabic resource:', i18n.getResource('ar', 'translation', 'apartment_title'));

    console.log('English resource:', i18n.getResource('en', 'translation', 'apartment_title'));
    
    if (currentUserId) {
      try {
        await updateUserLanguage(currentUserId, langCode);
        console.log('Language updated on server:', langCode);
      } catch (error) {
        console.error('Failed to update language on server:', error);
      }
    }
  };

  return (
    <LanguageContext.Provider value={{ language, changeLanguage }}>
      {children}
    </LanguageContext.Provider>
  );
};



// import React, {
//   createContext,
//   useState,
//   useEffect,
//   useContext,
// } from 'react';

// import AsyncStorage from '@react-native-async-storage/async-storage';
// import i18n from '../i18n';
// import { updateUserLanguage } from '../services/connection/chatApi';
// import { AuthContext } from './AuthContext';

// export const LanguageContext = createContext();

// export const LanguageProvider = ({ children }) => {
//   const { currentUserId } = useContext(AuthContext);

//   const [language, setLanguage] = useState('en');
//   const [languageLoaded, setLanguageLoaded] = useState(false);

//   // Restore saved language
//   useEffect(() => {
//     let mounted = true;

//     const loadLanguage = async () => {
//       try {
//         const storedLang = await AsyncStorage.getItem('appLanguage');

//         const langCode = storedLang || 'en';

//         await i18n.changeLanguage(langCode);

//         if (mounted) {
//           setLanguage(langCode);
//           console.log('Loaded application language:', langCode);
//         }
//       } catch (error) {
//         console.error('Failed to load application language:', error);
//       } finally {
//         if (mounted) {
//           setLanguageLoaded(true);
//         }
//       }
//     };

//     loadLanguage();

//     return () => {
//       mounted = false;
//     };
//   }, []);

//   // Change language
//   const changeLanguage = async (langCode) => {
//     try {
//       console.log('Changing application language to:', langCode);

//       await AsyncStorage.setItem('appLanguage', langCode);

//       await i18n.changeLanguage(langCode);

//       setLanguage(langCode);

//       console.log('Frontend language successfully changed:', i18n.language);

//       // Synchronize with backend independently
//       if (currentUserId) {
//         try {
//           await updateUserLanguage(currentUserId, langCode);

//           console.log('Language updated on server:', langCode);
//         } catch (error) {
//           console.error(
//             'Failed to update language on server:',
//             error.response?.data || error.message
//           );
//         }
//       }

//       return true;

//     } catch (error) {
//       console.error('Language change failed:', error);
//       return false;
//     }
//   };

//   return (
//     <LanguageContext.Provider
//       value={{
//         language,
//         changeLanguage,
//         languageLoaded,
//       }}
//     >
//       {children}
//     </LanguageContext.Provider>
//   );
// };