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
  
  import userService from '../../../services/connection/userService';
  
  import { tSafe } from '../../../utils/tSafe';
  
  import VerificationCode from './VerificationCode';
  
  export default function PhoneVerification({ navigation }) {
  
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
  
    const phoneNumber =
      currentUser?.phoneNumber ||
      currentUser?.phone ||
      currentUser?.mobile ||
      '';
  
    return (
      <View style={styles.container}>
  
        <VerificationCode
  
          type="phone"
  
          destination={phoneNumber}
  
          title={tSafe(
            'verify_your_phone',
            'Verify Your Phone'
          )}
  
          description={tSafe(
            'phone_verification_description',
            'We will send a six-digit verification code to your registered phone number through SMS.'
          )}
  
          sendCode={() =>
            userService.sendPhoneVerification()
          }
  
          verifyCode={data =>
            userService.verifyPhoneOTP(data)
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





// // import React, { useContext } from 'react';

// // import { AuthContext } from '../../../context/AuthContext';
// // import userService from '../../../services/connection/userService';

// // import VerificationCode from './VerificationCode';

// // const PhoneVerification = ({ navigation }) => {
// //   const { currentUser } = useContext(AuthContext);

// //   const phoneNumber =
// //     currentUser?.phoneNumber ||
// //     currentUser?.phone ||
// //     currentUser?.mobile ||
// //     '';

// //   return (
// //     <VerificationCode
// //       type="phone"
// //       destination={phoneNumber}
// //       title="Verify Your Phone"
// //       description="We've sent a verification code to your registered mobile number."

// //       sendCode={() =>
// //         userService.sendPhoneVerification()
// //       }

// //       verifyCode={(data) =>
// //         userService.verifyPhoneOTP(data)
// //       }

// //       onVerified={() => navigation.goBack()}
// //     />
// //   );
// // };

// // export default PhoneVerification;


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
  
//   import userService from '../../../services/connection/userService';
  
//   import VerificationCode from './VerificationCode';
  
//   export default function PhoneVerification({ navigation }) {
  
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
  
//     const phoneNumber =
//       currentUser?.phoneNumber ||
//       currentUser?.phone ||
//       currentUser?.mobile ||
//       '';
  
//     return (
//       <View style={styles.container}>
  
//         <VerificationCode
  
//           type="phone"
  
//           destination={phoneNumber}
  
//           title="Verify Your Phone"
  
//           description={
//             'We will send a six-digit verification code to your registered phone number through SMS.'
//           }
  
//           sendCode={() =>
//             userService.sendPhoneVerification()
//           }
  
//           verifyCode={data =>
//             userService.verifyPhoneOTP(data)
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