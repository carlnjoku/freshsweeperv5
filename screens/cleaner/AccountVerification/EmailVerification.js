import React, {
    useContext,
    useMemo,
  } from 'react';
  
  import {
    View,
    StyleSheet,
  } from 'react-native';
  
  import { AuthContext } from '../../../context/AuthContext';
  import { useTheme } from '../../../theme';
  
  import AppText from '../../../ui/AppText';
  
  import userService from '../../../services/connection/userService';
  
  import { tSafe } from '../../../utils/tSafe';
  
  import VerificationCode from './VerificationCode';
  
  export default function EmailVerification({ navigation }) {
  
    const {
      currentUser,
    } = useContext(AuthContext);
  
    const {
      theme,
    } = useTheme();
  
    const styles = useMemo(
      () => createStyles(theme),
      [theme]
    );
  
    const email = currentUser?.email || '';
  
    return (
      <View style={styles.container}>
  
        <VerificationCode
          type="email"
          destination={email}
  
          title={tSafe(
            'verify_your_email',
            'Verify Your Email'
          )}
  
          description={tSafe(
            'email_verification_description',
            'We will send a verification code to your registered email address.'
          )}
  
          sendCode={() =>
            userService.sendEmailVerification()
          }
  
          verifyCode={data =>
            userService.verifyEmailOTP(data)
          }
  
          onVerified={() =>
            navigation.goBack()
          }
  
        />
  
      </View>
    );
  }
  
  const createStyles = theme => StyleSheet.create({
  
    container: {
      flex: 1,
      backgroundColor: theme.background.default,
    },
  
  });

  
// import React, {
//     useContext,
//     useMemo,
//   } from 'react';
  
//   import {
//     View,
//     StyleSheet,
//   } from 'react-native';
  
//   import { AuthContext } from '../../../context/AuthContext';
//   import { useTheme } from '../../../theme';
  
//   import AppText from '../../../ui/AppText';
  
//   import userService from '../../../services/connection/userService';
  
//   import VerificationCode from './VerificationCode';
  
//   export default function EmailVerification({ navigation }) {
  
//     const {
//       currentUser,
//     } = useContext(AuthContext);
  
//     const {
//       theme,
//     } = useTheme();
  
//     const styles = useMemo(
//       () => createStyles(theme),
//       [theme]
//     );
  
//     const email = currentUser?.email || '';
  
//     return (
//       <View style={styles.container}>
  
//         <VerificationCode
//           type="email"
//           destination={email}
//           title="Verify Your Email"
//           description={
//             'We will send a verification code to your registered email address.'
//           }
  
//           sendCode={() =>
//             userService.sendEmailVerification()
//           }
  
//           verifyCode={data =>
//             userService.verifyEmailOTP(data)
//           }
  
//           onVerified={() =>
//             navigation.goBack()
//           }
  
//         />
  
//       </View>
//     );
//   }
  
//   const createStyles = theme => StyleSheet.create({
  
//     container: {
//       flex: 1,
//       backgroundColor: theme.background.default,
//     },
  
//   });



