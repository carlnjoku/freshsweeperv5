import React, {
    useState,
    useEffect,
    useCallback,
    useMemo,
    useContext,
    useRef,
  } from 'react';
  
  import {
    View,
    StyleSheet,
    Keyboard,
    StatusBar,
    ScrollView,
    ActivityIndicator,
    TouchableOpacity,
    KeyboardAvoidingView,
    Platform,
    InputAccessoryView,   // ← add
  } from 'react-native';
  
  import { TextInput } from 'react-native-paper';
  import { SafeAreaView } from 'react-native-safe-area-context';
  import { useNavigation } from '@react-navigation/native';
  import { MaterialCommunityIcons } from '@expo/vector-icons';
  
  import { AuthContext } from '../../../context/AuthContext';
  import { useTheme } from '../../../theme';
  
  import { tSafe } from '../../../utils/tSafe';
  
  import AppText from '../../../ui/AppText';
  import AppCard from '../../../ui/AppCard';
  import AppButton from '../../../ui/AppButton';
  
  const CODE_LENGTH = 6;
  const RESEND_INTERVAL = 60;
  
  export default function VerificationCodeScreen({
    type,
    destination,
    title,
    description,
    sendCode,
    verifyCode,
    onVerified,
  }) {
    const navigation = useNavigation();
  
    const { updateUser } = useContext(AuthContext);
  
    const { theme, isDark } = useTheme();
  
    const PHONE_INPUT_ACCESSORY_ID = 'phone-input-accessory';
  

    const styles = useMemo(
      () => createStyles(theme),
      [theme]
    );
  
    const [code, setCode] = useState('');
    const [loading, setLoading] = useState(false);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [countdown, setCountdown] = useState(0);
    const [hasRequestedCode, setHasRequestedCode] = useState(false);
  
    // Prevent duplicate requests while a request is in progress.
    const sendingRef = useRef(false);
  
    // Prevent the initial request effect from firing repeatedly.
    const initialRequestDestinationRef = useRef(null);
  
    // Keep a reference to the latest requestCode callback.
    const requestCodeRef = useRef(null);
  
    // Prevent state updates after the component unmounts.
    const isMountedRef = useRef(true);
  
    // Keep the success navigation timeout available for cleanup.
    const successTimeoutRef = useRef(null);
  
    const isEmail = type === 'email';
  
    const verifiedField = isEmail
      ? 'email_verified'
      : 'phone_verified';
  
    const paperTheme = useMemo(
      () => ({
        roundness: 14,
  
        colors: {
          primary: theme.input.focus,
          onSurface: theme.input.text,
          onSurfaceVariant: theme.text.secondary,
          outline: theme.input.border,
          background: theme.input.background,
          surface: theme.surface.default,
          error: theme.status.error,
        },
      }),
      [theme]
    );
  
    /*
     * ============================================================
     * COMPONENT CLEANUP
     * ============================================================
     */
  
    useEffect(() => {
      isMountedRef.current = true;
  
      return () => {
        isMountedRef.current = false;
  
        if (successTimeoutRef.current) {
          clearTimeout(successTimeoutRef.current);
        }
      };
    }, []);
  
    /*
     * ============================================================
     * SEND VERIFICATION CODE
     * ============================================================
     */
  
    const requestCode = useCallback(async () => {
      // Prevent duplicate requests.
      if (sendingRef.current || countdown > 0) {
        return;
      }
  
      if (!destination) {
        setError(
          isEmail
            ? tSafe(
                'no_email_for_verification',
                'No email address is available for verification.'
              )
            : tSafe(
                'no_phone_for_verification',
                'No phone number is available for verification.'
              )
        );
        return;
      }
  
      try {
        sendingRef.current = true;
  
        setSending(true);
        setError('');
        setSuccess('');
  
        const response = await sendCode();
  
        if (response?.data?.status !== 'success') {
          throw new Error(
            response?.data?.message ||
            tSafe(
              'unable_to_send_verification_code',
              'Unable to send verification code.'
            )
          );
        }
  
        if (!isMountedRef.current) {
          return;
        }
  
        setHasRequestedCode(true);
        setCountdown(RESEND_INTERVAL);
        setCode('');
  
        setSuccess(
          tSafe(
            'verification_code_sent_success',
            'Verification code sent successfully.'
          )
        );
  
      } catch (err) {
        if (!isMountedRef.current) {
          return;
        }
  
        setError(
          err?.response?.data?.detail ||
          err?.response?.data?.message ||
          err?.message ||
          tSafe(
            'unable_to_send_verification_code',
            'Unable to send verification code.'
          )
        );
  
      } finally {
        sendingRef.current = false;
  
        if (isMountedRef.current) {
          setSending(false);
        }
      }
    }, [
      sendCode,
      destination,
      countdown,
      isEmail,
    ]);
  
    /*
     * ============================================================
     * KEEP LATEST REQUEST CALLBACK
     * ============================================================
     *
     * requestCode changes when countdown or sending-related state
     * changes. This ref always points to the latest callback.
     *
     * The initial request effect below does not depend on
     * requestCode, so callback changes cannot trigger a loop.
     */
  
    useEffect(() => {
      requestCodeRef.current = requestCode;
    }, [requestCode]);
  
    /*
     * ============================================================
     * INITIAL CODE REQUEST
     * ============================================================
     *
     * Send one initial request for each destination during this
     * screen instance.
     */
  
    useEffect(() => {
      if (!destination) {
        return;
      }
  
      if (
        initialRequestDestinationRef.current === destination
      ) {
        return;
      }
  
      // Set this before invoking the request to prevent duplicate
      // calls during React development effect replays.
      initialRequestDestinationRef.current = destination;
  
      requestCodeRef.current?.();
  
    }, [destination]);
  
    /*
     * ============================================================
     * RESEND COUNTDOWN
     * ============================================================
     */
  
    useEffect(() => {
      if (countdown <= 0) {
        return;
      }
  
      const timer = setTimeout(() => {
        setCountdown(previous => Math.max(0, previous - 1));
      }, 1000);
  
      return () => clearTimeout(timer);
  
    }, [countdown]);
  
    /*
     * ============================================================
     * VERIFY CODE
     * ============================================================
     */
  
    const handleVerify = async () => {
      Keyboard.dismiss();
  
      if (code.length !== CODE_LENGTH) {
        setError(
          tSafe(
            'enter_complete_six_digit_code',
            'Please enter the complete six-digit code.'
          )
        );
        return;
      }
  
      try {
        setLoading(true);
        setError('');
        setSuccess('');
  
        const response = await verifyCode({
          otp: code,
        });
  
        if (response?.data?.status !== 'success') {
          throw new Error(
            response?.data?.message ||
            tSafe('verification_failed', 'Verification failed.')
          );
        }
  
        /*
         * Update local authentication state.
         *
         * Explicitly set the verified field after merging the
         * server response to avoid stale verification values.
         */
  
        const serverUser = response?.data?.data?.user || {};
  
        await updateUser({
          ...serverUser,
          [verifiedField]: true,
        });
  
        if (!isMountedRef.current) {
          return;
        }
  
        setSuccess(
          isEmail
            ? tSafe(
                'email_verified_success',
                'Your email has been verified!'
              )
            : tSafe(
                'phone_verified_success',
                'Your phone number has been verified!'
              )
        );
  
        successTimeoutRef.current = setTimeout(() => {
          if (onVerified) {
            onVerified();
          } else {
            navigation.goBack();
          }
        }, 1000);
  
      } catch (err) {
        setError(
          err?.response?.data?.detail ||
          err?.response?.data?.message ||
          err?.message ||
          tSafe(
            'invalid_verification_code',
            'Invalid verification code.'
          )
        );
  
      } finally {
        if (isMountedRef.current) {
          setLoading(false);
        }
      }
    };
  
    /*
     * ============================================================
     * CODE INPUT
     * ============================================================
     */
  
    const handleCodeChange = value => {
      const numericValue = value
        .replace(/[^0-9]/g, '')
        .slice(0, CODE_LENGTH);
  
      setCode(numericValue);
      setError('');
      setSuccess('');
    };
  
    /*
     * ============================================================
     * SCREEN
     * ============================================================
     */
  
    return (
      <SafeAreaView
      style={styles.safeArea}
      edges={['bottom']}
    >
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.background.default}
      />
  
      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={
            Platform.OS === 'ios' ? 'interactive' : 'on-drag'
          }
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.container}>
  
            {/* Header Icon */}
  
            <View style={styles.iconContainer}>
              <MaterialCommunityIcons
                name={
                  isEmail
                    ? 'email-check-outline'
                    : 'cellphone-check'
                }
                size={48}
                color={theme.brand.primary}
              />
            </View>
  
            {/* Heading */}
  
            <AppText
              variant="heading"
              weight="bold"
              align="center"
              style={styles.title}
            >
              {title}
            </AppText>
  
            <AppText
              variant="body"
              color={theme.text.secondary}
              align="center"
              style={styles.description}
            >
              {description}
            </AppText>
  
            {/* Destination */}
  
            <AppCard
              padding="medium"
              radius="medium"
              bordered
              style={styles.destinationCard}
            >
              <View style={styles.destinationRow}>
  
                <MaterialCommunityIcons
                  name={
                    isEmail
                      ? 'email-outline'
                      : 'phone-outline'
                  }
                  size={22}
                  color={theme.brand.primary}
                />
  
                <View style={styles.destinationText}>
                  <AppText
                    variant="caption"
                    color={theme.text.secondary}
                  >
                    {tSafe(
                      'verification_destination',
                      'Verification destination'
                    )}
                  </AppText>
  
                  <AppText
                    variant="body"
                    weight="semibold"
                    numberOfLines={2}
                  >
                    {destination ||
                      tSafe('not_available', 'Not available')}
                  </AppText>
                </View>
  
              </View>
            </AppCard>
  
            {/* OTP Input */}
  
            <View style={styles.inputContainer}>
  
              <AppText
                variant="body"
                weight="semibold"
                style={styles.inputLabel}
              >
                {tSafe(
                  'enter_verification_code',
                  'Enter verification code'
                )}
              </AppText>
  
              <TextInput
                mode="outlined"
                keyboardType="phone-pad"
                returnKeyType="done"                                          // ← add
                blurOnSubmit                                                  // ← add
                onSubmitEditing={Keyboard.dismiss}                            // ← add
                inputAccessoryViewID={                                        // ← add
                  Platform.OS === 'ios' ? PHONE_INPUT_ACCESSORY_ID : undefined
                }
                value={code}
                onChangeText={handleCodeChange}
                maxLength={CODE_LENGTH}
                placeholder="000000"
                placeholderTextColor={
                  theme.input.placeholder
                }
                textColor={theme.input.text}
                outlineColor={
                  error
                    ? theme.status.error
                    : theme.input.border
                }
                activeOutlineColor={
                  error
                    ? theme.status.error
                    : theme.input.focus
                }
                error={!!error}
                editable={!loading}
                style={styles.otpInput}
                contentStyle={styles.otpInputContent}
                theme={paperTheme}
              />
  
              <AppText
                variant="caption"
                color={theme.text.muted}
                align="center"
                style={styles.inputHint}
              >
                {tSafe(
                  'enter_six_digit_code_hint',
                  'Enter the six-digit code sent to you.'
                )}
              </AppText>
  
            </View>
  
            {/* Error */}
  
            {!!error && (
              <View style={styles.messageContainer}>
  
                <MaterialCommunityIcons
                  name="alert-circle-outline"
                  size={19}
                  color={theme.status.error}
                />
  
                <AppText
                  variant="caption"
                  color={theme.status.error}
                  style={styles.messageText}
                >
                  {error}
                </AppText>
  
              </View>
            )}
  
            {/* Success */}
  
            {!!success && (
              <View style={styles.messageContainer}>
  
                <MaterialCommunityIcons
                  name="check-circle-outline"
                  size={19}
                  color={theme.status.success}
                />
  
                <AppText
                  variant="caption"
                  color={theme.status.success}
                  style={styles.messageText}
                >
                  {success}
                </AppText>
  
              </View>
            )}
  
            {/* Verify Button */}
  
            <AppButton
              title={tSafe('verify', 'Verify')}
              onPress={handleVerify}
              loading={loading}
  
              disabled={
                loading ||
                sending ||
                code.length !== CODE_LENGTH
              }
              fullWidth
              size="large"
              style={styles.verifyButton}
            />
  
            {/* Resend */}
  
            <View style={styles.resendContainer}>
  
              <AppText
                variant="body"
                color={theme.text.secondary}
              >
                {tSafe(
                  'didnt_receive_code',
                  "Didn't receive the code?"
                )}
              </AppText>
  
              {countdown > 0 ? (
  
                <AppText
                  variant="body"
                  weight="semibold"
                  color={theme.brand.primary}
                >
                  {tSafe(
                    'resend_in_seconds',
                    'Resend in {{seconds}}s'
                  ).replace('{{seconds}}', String(countdown))}
                </AppText>
  
              ) : (
  
                <TouchableOpacity
                  onPress={requestCode}
                  disabled={sending}
                  activeOpacity={0.7}
                >
                  {sending ? (
  
                    <ActivityIndicator
                      color={theme.brand.primary}
                    />
  
                  ) : (
  
                    <AppText
                      variant="body"
                      weight="semibold"
                      color={theme.brand.primary}
                    >
                      {tSafe('resend_code', 'Resend code')}
                    </AppText>
  
                  )}
                </TouchableOpacity>
  
              )}
  
            </View>
  
            {/* Back */}
  
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={styles.backButton}
              disabled={loading}
            >
              <MaterialCommunityIcons
                name="arrow-left"
                size={18}
                color={theme.text.secondary}
              />
  
              <AppText
                variant="body"
                color={theme.text.secondary}
              >
                {tSafe('go_back', 'Go back')}
              </AppText>
            </TouchableOpacity>
          </View>
        </ScrollView>
    </KeyboardAvoidingView>
    {Platform.OS === 'ios' && (
        <InputAccessoryView nativeID={PHONE_INPUT_ACCESSORY_ID}>
          <View
            style={[
              styles.accessoryBar,
              {
                backgroundColor: theme.surface.elevated,
                borderTopColor: theme.border.default,
              },
            ]}
          >
            <TouchableOpacity
              onPress={Keyboard.dismiss}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <AppText
                style={[
                  styles.accessoryDoneText,
                  { color: theme.brand.primary },
                ]}
              >
                {tSafe('done', 'Done')}
              </AppText>
            </TouchableOpacity>
          </View>
        </InputAccessoryView>
      )}
  </SafeAreaView>
    );
  }
  
  /*
   * ================================================================
   * STYLES
   * ================================================================
   */
  
  const createStyles = theme => StyleSheet.create({
  
    safeArea: {
      flex: 1,
      backgroundColor: theme.background.default,
    },
  
    keyboardContainer: {
      flex: 1,
    },
  
    container: {
      flexGrow: 1,
      paddingHorizontal: 22,
      paddingTop: 35,
      paddingBottom: 30,
      alignItems: 'center',
      backgroundColor: theme.background.default,
    },
  
    scrollContent: {
      flexGrow: 1,
    },
    iconContainer: {
      width: 95,
      height: 95,
      borderRadius: 48,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.surface.selected,
      marginBottom: 25,
    },
  
    title: {
      marginBottom: 12,
    },
  
    description: {
      lineHeight: 23,
      marginBottom: 25,
    },
  
    destinationCard: {
      width: '100%',
      marginBottom: 30,
    },
  
    destinationRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
    },
  
    destinationText: {
      flex: 1,
      gap: 4,
    },
  
    inputContainer: {
      width: '100%',
      marginBottom: 15,
    },
  
    inputLabel: {
      marginBottom: 12,
    },
  
    otpInput: {
      backgroundColor: theme.input.background,
    },
  
    otpInputContent: {
      textAlign: 'center',
      fontSize: 25,
      letterSpacing: 12,
      fontWeight: '700',
      minHeight: 65,
    },
  
    inputHint: {
      marginTop: 10,
    },
  
    messageContainer: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginVertical: 10,
    },
  
    messageText: {
      flex: 1,
    },
  
    verifyButton: {
      marginTop: 20,
    },
  
    resendContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      marginTop: 25,
    },
  
    backButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      marginTop: 35,
    },
    accessoryBar: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderTopWidth: StyleSheet.hairlineWidth,
    },
    
    accessoryDoneText: {
      fontSize: 16,
      fontWeight: '600',
    },
  
  });



// import React, {
//     useState,
//     useEffect,
//     useCallback,
//     useMemo,
//     useContext,
//     useRef,
//   } from 'react';
  
//   import {
//     View,
//     StyleSheet,
//     Keyboard,
//     StatusBar,
//     ActivityIndicator,
//     TouchableOpacity,
//     KeyboardAvoidingView,
//     Platform,
//   } from 'react-native';
  
//   import { TextInput } from 'react-native-paper';
//   import { SafeAreaView } from 'react-native-safe-area-context';
//   import { useNavigation } from '@react-navigation/native';
//   import { MaterialCommunityIcons } from '@expo/vector-icons';
  
//   import { AuthContext } from '../../../context/AuthContext';
//   import { useTheme } from '../../../theme';
  
//   import AppText from '../../../ui/AppText';
//   import AppCard from '../../../ui/AppCard';
//   import AppButton from '../../../ui/AppButton';
  
//   const CODE_LENGTH = 6;
//   const RESEND_INTERVAL = 60;
  
//   export default function VerificationCodeScreen({
//     type,
//     destination,
//     title,
//     description,
//     sendCode,
//     verifyCode,
//     onVerified,
//   }) {
//     const navigation = useNavigation();
  
//     const { updateUser } = useContext(AuthContext);
  
//     const { theme, isDark } = useTheme();
  
//     const styles = useMemo(
//       () => createStyles(theme),
//       [theme]
//     );
  
//     const [code, setCode] = useState('');
//     const [loading, setLoading] = useState(false);
//     const [sending, setSending] = useState(false);
//     const [error, setError] = useState('');
//     const [success, setSuccess] = useState('');
//     const [countdown, setCountdown] = useState(0);
//     const [hasRequestedCode, setHasRequestedCode] = useState(false);
  
//     // Prevent duplicate requests while a request is in progress.
//     const sendingRef = useRef(false);
  
//     // Prevent the initial request effect from firing repeatedly.
//     const initialRequestDestinationRef = useRef(null);
  
//     // Keep a reference to the latest requestCode callback.
//     const requestCodeRef = useRef(null);
  
//     // Prevent state updates after the component unmounts.
//     const isMountedRef = useRef(true);
  
//     // Keep the success navigation timeout available for cleanup.
//     const successTimeoutRef = useRef(null);
  
//     const isEmail = type === 'email';
  
//     const verifiedField = isEmail
//       ? 'email_verified'
//       : 'phone_verified';
  
//     const paperTheme = useMemo(
//       () => ({
//         roundness: 14,
  
//         colors: {
//           primary: theme.input.focus,
//           onSurface: theme.input.text,
//           onSurfaceVariant: theme.text.secondary,
//           outline: theme.input.border,
//           background: theme.input.background,
//           surface: theme.surface.default,
//           error: theme.status.error,
//         },
//       }),
//       [theme]
//     );
  
//     /*
//      * ============================================================
//      * COMPONENT CLEANUP
//      * ============================================================
//      */
  
//     useEffect(() => {
//       isMountedRef.current = true;
  
//       return () => {
//         isMountedRef.current = false;
  
//         if (successTimeoutRef.current) {
//           clearTimeout(successTimeoutRef.current);
//         }
//       };
//     }, []);
  
//     /*
//      * ============================================================
//      * SEND VERIFICATION CODE
//      * ============================================================
//      */
  
//     const requestCode = useCallback(async () => {
//       // Prevent duplicate requests.
//       if (sendingRef.current || countdown > 0) {
//         return;
//       }
  
//       if (!destination) {
//         setError(
//           isEmail
//             ? 'No email address is available for verification.'
//             : 'No phone number is available for verification.'
//         );
//         return;
//       }
  
//       try {
//         sendingRef.current = true;
  
//         setSending(true);
//         setError('');
//         setSuccess('');
  
//         const response = await sendCode();
  
//         if (response?.data?.status !== 'success') {
//           throw new Error(
//             response?.data?.message ||
//             'Unable to send verification code.'
//           );
//         }
  
//         if (!isMountedRef.current) {
//           return;
//         }
  
//         setHasRequestedCode(true);
//         setCountdown(RESEND_INTERVAL);
//         setCode('');
  
//         setSuccess('Verification code sent successfully.');
  
//       } catch (err) {
//         if (!isMountedRef.current) {
//           return;
//         }
  
//         setError(
//           err?.response?.data?.detail ||
//           err?.response?.data?.message ||
//           err?.message ||
//           'Unable to send verification code.'
//         );
  
//       } finally {
//         sendingRef.current = false;
  
//         if (isMountedRef.current) {
//           setSending(false);
//         }
//       }
//     }, [
//       sendCode,
//       destination,
//       countdown,
//       isEmail,
//     ]);
  
//     /*
//      * ============================================================
//      * KEEP LATEST REQUEST CALLBACK
//      * ============================================================
//      *
//      * requestCode changes when countdown or sending-related state
//      * changes. This ref always points to the latest callback.
//      *
//      * The initial request effect below does not depend on
//      * requestCode, so callback changes cannot trigger a loop.
//      */
  
//     useEffect(() => {
//       requestCodeRef.current = requestCode;
//     }, [requestCode]);
  
//     /*
//      * ============================================================
//      * INITIAL CODE REQUEST
//      * ============================================================
//      *
//      * Send one initial request for each destination during this
//      * screen instance.
//      */
  
//     useEffect(() => {
//       if (!destination) {
//         return;
//       }
  
//       if (
//         initialRequestDestinationRef.current === destination
//       ) {
//         return;
//       }
  
//       // Set this before invoking the request to prevent duplicate
//       // calls during React development effect replays.
//       initialRequestDestinationRef.current = destination;
  
//       requestCodeRef.current?.();
  
//     }, [destination]);
  
//     /*
//      * ============================================================
//      * RESEND COUNTDOWN
//      * ============================================================
//      */
  
//     useEffect(() => {
//       if (countdown <= 0) {
//         return;
//       }
  
//       const timer = setTimeout(() => {
//         setCountdown(previous => Math.max(0, previous - 1));
//       }, 1000);
  
//       return () => clearTimeout(timer);
  
//     }, [countdown]);
  
//     /*
//      * ============================================================
//      * VERIFY CODE
//      * ============================================================
//      */
  
//     const handleVerify = async () => {
//       Keyboard.dismiss();
  
//       if (code.length !== CODE_LENGTH) {
//         setError('Please enter the complete six-digit code.');
//         return;
//       }
  
//       try {
//         setLoading(true);
//         setError('');
//         setSuccess('');
  
//         const response = await verifyCode({
//           otp: code,
//         });
  
//         if (response?.data?.status !== 'success') {
//           throw new Error(
//             response?.data?.message ||
//             'Verification failed.'
//           );
//         }
  
//         /*
//          * Update local authentication state.
//          *
//          * Explicitly set the verified field after merging the
//          * server response to avoid stale verification values.
//          */
  
//         const serverUser = response?.data?.data?.user || {};
  
//         await updateUser({
//           ...serverUser,
//           [verifiedField]: true,
//         });
  
//         if (!isMountedRef.current) {
//           return;
//         }
  
//         setSuccess(
//           isEmail
//             ? 'Your email has been verified!'
//             : 'Your phone number has been verified!'
//         );
  
//         successTimeoutRef.current = setTimeout(() => {
//           if (onVerified) {
//             onVerified();
//           } else {
//             navigation.goBack();
//           }
//         }, 1000);
  
//       } catch (err) {
//         setError(
//           err?.response?.data?.detail ||
//           err?.response?.data?.message ||
//           err?.message ||
//           'Invalid verification code.'
//         );
  
//       } finally {
//         if (isMountedRef.current) {
//           setLoading(false);
//         }
//       }
//     };
  
//     /*
//      * ============================================================
//      * CODE INPUT
//      * ============================================================
//      */
  
//     const handleCodeChange = value => {
//       const numericValue = value
//         .replace(/[^0-9]/g, '')
//         .slice(0, CODE_LENGTH);
  
//       setCode(numericValue);
//       setError('');
//       setSuccess('');
//     };
  
//     /*
//      * ============================================================
//      * SCREEN
//      * ============================================================
//      */
  
//     return (
//       <SafeAreaView
//         style={styles.safeArea}
//         edges={['bottom']}
//       >
//         <StatusBar
//           barStyle={
//             isDark
//               ? 'light-content'
//               : 'dark-content'
//           }
//           backgroundColor={theme.background.default}
//         />
  
//         <KeyboardAvoidingView
//           style={styles.keyboardContainer}
//           behavior={
//             Platform.OS === 'ios'
//               ? 'padding'
//               : undefined
//           }
//         >
//           <View style={styles.container}>
  
//             {/* Header Icon */}
  
//             <View style={styles.iconContainer}>
//               <MaterialCommunityIcons
//                 name={
//                   isEmail
//                     ? 'email-check-outline'
//                     : 'cellphone-check'
//                 }
//                 size={48}
//                 color={theme.brand.primary}
//               />
//             </View>
  
//             {/* Heading */}
  
//             <AppText
//               variant="heading"
//               weight="bold"
//               align="center"
//               style={styles.title}
//             >
//               {title}
//             </AppText>
  
//             <AppText
//               variant="body"
//               color={theme.text.secondary}
//               align="center"
//               style={styles.description}
//             >
//               {description}
//             </AppText>
  
//             {/* Destination */}
  
//             <AppCard
//               padding="medium"
//               radius="medium"
//               bordered
//               style={styles.destinationCard}
//             >
//               <View style={styles.destinationRow}>
  
//                 <MaterialCommunityIcons
//                   name={
//                     isEmail
//                       ? 'email-outline'
//                       : 'phone-outline'
//                   }
//                   size={22}
//                   color={theme.brand.primary}
//                 />
  
//                 <View style={styles.destinationText}>
//                   <AppText
//                     variant="caption"
//                     color={theme.text.secondary}
//                   >
//                     Verification destination
//                   </AppText>
  
//                   <AppText
//                     variant="body"
//                     weight="semibold"
//                     numberOfLines={2}
//                   >
//                     {destination || 'Not available'}
//                   </AppText>
//                 </View>
  
//               </View>
//             </AppCard>
  
//             {/* OTP Input */}
  
//             <View style={styles.inputContainer}>
  
//               <AppText
//                 variant="body"
//                 weight="semibold"
//                 style={styles.inputLabel}
//               >
//                 Enter verification code
//               </AppText>
  
//               <TextInput
//                 mode="outlined"
//                 value={code}
//                 onChangeText={handleCodeChange}
//                 keyboardType="number-pad"
//                 maxLength={CODE_LENGTH}
//                 placeholder="000000"
//                 placeholderTextColor={
//                   theme.input.placeholder
//                 }
//                 textColor={theme.input.text}
//                 outlineColor={
//                   error
//                     ? theme.status.error
//                     : theme.input.border
//                 }
//                 activeOutlineColor={
//                   error
//                     ? theme.status.error
//                     : theme.input.focus
//                 }
//                 error={!!error}
//                 editable={!loading}
//                 style={styles.otpInput}
//                 contentStyle={styles.otpInputContent}
//                 theme={paperTheme}
//               />
  
//               <AppText
//                 variant="caption"
//                 color={theme.text.muted}
//                 align="center"
//                 style={styles.inputHint}
//               >
//                 Enter the six-digit code sent to you.
//               </AppText>
  
//             </View>
  
//             {/* Error */}
  
//             {!!error && (
//               <View style={styles.messageContainer}>
  
//                 <MaterialCommunityIcons
//                   name="alert-circle-outline"
//                   size={19}
//                   color={theme.status.error}
//                 />
  
//                 <AppText
//                   variant="caption"
//                   color={theme.status.error}
//                   style={styles.messageText}
//                 >
//                   {error}
//                 </AppText>
  
//               </View>
//             )}
  
//             {/* Success */}
  
//             {!!success && (
//               <View style={styles.messageContainer}>
  
//                 <MaterialCommunityIcons
//                   name="check-circle-outline"
//                   size={19}
//                   color={theme.status.success}
//                 />
  
//                 <AppText
//                   variant="caption"
//                   color={theme.status.success}
//                   style={styles.messageText}
//                 >
//                   {success}
//                 </AppText>
  
//               </View>
//             )}
  
//             {/* Verify Button */}
  
//             <AppButton
//               title="Verify"
//               onPress={handleVerify}
//               loading={loading}
  
//               disabled={
//                 loading ||
//                 sending ||
//                 code.length !== CODE_LENGTH
//               }
//               fullWidth
//               size="large"
//               style={styles.verifyButton}
//             />
  
//             {/* Resend */}
  
//             <View style={styles.resendContainer}>
  
//               <AppText
//                 variant="body"
//                 color={theme.text.secondary}
//               >
//                 Didn't receive the code?
//               </AppText>
  
//               {countdown > 0 ? (
  
//                 <AppText
//                   variant="body"
//                   weight="semibold"
//                   color={theme.brand.primary}
//                 >
//                   Resend in {countdown}s
//                 </AppText>
  
//               ) : (
  
//                 <TouchableOpacity
//                   onPress={requestCode}
//                   disabled={sending}
//                   activeOpacity={0.7}
//                 >
//                   {sending ? (
  
//                     <ActivityIndicator
//                       color={theme.brand.primary}
//                     />
  
//                   ) : (
  
//                     <AppText
//                       variant="body"
//                       weight="semibold"
//                       color={theme.brand.primary}
//                     >
//                       Resend code
//                     </AppText>
  
//                   )}
//                 </TouchableOpacity>
  
//               )}
  
//             </View>
  
//             {/* Back */}
  
//             <TouchableOpacity
//               onPress={() => navigation.goBack()}
//               style={styles.backButton}
//               disabled={loading}
//             >
//               <MaterialCommunityIcons
//                 name="arrow-left"
//                 size={18}
//                 color={theme.text.secondary}
//               />
  
//               <AppText
//                 variant="body"
//                 color={theme.text.secondary}
//               >
//                 Go back
//               </AppText>
//             </TouchableOpacity>
  
//           </View>
//         </KeyboardAvoidingView>
//       </SafeAreaView>
//     );
//   }
  
//   /*
//    * ================================================================
//    * STYLES
//    * ================================================================
//    */
  
//   const createStyles = theme => StyleSheet.create({
  
//     safeArea: {
//       flex: 1,
//       backgroundColor: theme.background.default,
//     },
  
//     keyboardContainer: {
//       flex: 1,
//     },
  
//     container: {
//       flex: 1,
//       paddingHorizontal: 22,
//       paddingTop: 35,
//       alignItems: 'center',
//       backgroundColor: theme.background.default,
//     },
  
//     iconContainer: {
//       width: 95,
//       height: 95,
//       borderRadius: 48,
//       alignItems: 'center',
//       justifyContent: 'center',
//       backgroundColor: theme.surface.selected,
//       marginBottom: 25,
//     },
  
//     title: {
//       marginBottom: 12,
//     },
  
//     description: {
//       lineHeight: 23,
//       marginBottom: 25,
//     },
  
//     destinationCard: {
//       width: '100%',
//       marginBottom: 30,
//     },
  
//     destinationRow: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       gap: 14,
//     },
  
//     destinationText: {
//       flex: 1,
//       gap: 4,
//     },
  
//     inputContainer: {
//       width: '100%',
//       marginBottom: 15,
//     },
  
//     inputLabel: {
//       marginBottom: 12,
//     },
  
//     otpInput: {
//       backgroundColor: theme.input.background,
//     },
  
//     otpInputContent: {
//       textAlign: 'center',
//       fontSize: 25,
//       letterSpacing: 12,
//       fontWeight: '700',
//       minHeight: 65,
//     },
  
//     inputHint: {
//       marginTop: 10,
//     },
  
//     messageContainer: {
//       width: '100%',
//       flexDirection: 'row',
//       alignItems: 'center',
//       gap: 8,
//       marginVertical: 10,
//     },
  
//     messageText: {
//       flex: 1,
//     },
  
//     verifyButton: {
//       marginTop: 20,
//     },
  
//     resendContainer: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       justifyContent: 'center',
//       gap: 7,
//       marginTop: 25,
//     },
  
//     backButton: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       justifyContent: 'center',
//       gap: 8,
//       marginTop: 35,
//     },
  
//   });
