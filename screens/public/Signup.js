// Signup.js
import React, {
  useContext,
  useState,
  useEffect,
} from 'react';

import {
  SafeAreaView,
  StyleSheet,
  ScrollView,
  Keyboard,
  Text,
  Alert,
  StatusBar,
  View,
  TouchableOpacity,
  KeyboardAvoidingView,   // ← add
  Platform,               // ← add
  InputAccessoryView,   // ← add
} from 'react-native';

import Button from '../../components/shared/Button';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Animatable from 'react-native-animatable';
import { AuthContext } from '../../context/AuthContext';
import ROUTES from '../../constants/routes';
import userService from '../../services/connection/userService';
import { TextInput } from 'react-native-paper';
import { languages } from '../../data';
import i18n from '../../i18n';
import fetchIPGeolocation from '../../services/geolocation';
import { getCompleteUserLocation } from '../../services/geolocation';
import FloatingLabelPickerSelect from '../../components/shared/FloatingLabelPicker';
import { LanguageContext } from '../../context/LanguageContext';
import { useNotification } from '../../hooks/useNotification';
import { useTheme } from '../../theme';
import { tSafe } from '../../utils/tSafe';
import {
  MaterialCommunityIcons,
} from '@expo/vector-icons';


export default function Signup({
  navigation,
  route,
}) {
  const {
    language,
    changeLanguage,
  } = useContext(LanguageContext);

  const {
    theme,
    isDark,
  } = useTheme();

  const userType =
    route?.params?.userType ||
    'guest';

  const inviteToken =
    route?.params?.inviteToken;

  console.log(
    'Invite Token:',
    inviteToken
  );

  console.log(
    'User Type:',
    userType
  );

  const {
    registerForPushNotificationsAsync,
    handleNotificationResponse,
  } = useNotification();


  const PHONE_INPUT_ACCESSORY_ID = 'phone-input-accessory';
  // ---------------------------------------------------------------------------
  // STATE
  // ---------------------------------------------------------------------------

  const [
    geolocationData,
    setGeolocationData,
  ] = useState(null);

  const [
    countryCallingCode,
    setCountryCallingCode,
  ] = useState('');

  const [
    phoneNumber,
    setPhoneNumber,
  ] = useState('');

  const [
    inputs,
    setInputs,
  ] = useState({
    email: '',
    firstname: '',
    lastname: '',
    password: '',
    userType,
    phone: '',
    auth_methods: ['password'],
    location: null,
    aboutme: null,
    availability: null,
    certification: [],
  });

  const [
    smsConsent,
    setSmsConsent,
  ] = useState(false);

  const [
    errors,
    setErrors,
  ] = useState({});

  const [
    loading,
    setLoading,
  ] = useState(false);

  const [
    secureTextEntry,
    setSecureTextEntry,
  ] = useState(true);


  // ---------------------------------------------------------------------------
  // PHONE FORMATTING
  // ---------------------------------------------------------------------------

  const formatPhoneNumber = (input) => {
    const cleaned = String(input || '').replace(/\D/g, '');

    // US formatting only
    if (countryCallingCode === '+1' && cleaned.length === 10) {
      return (
        '(' +
        cleaned.slice(0, 3) +
        ') ' +
        cleaned.slice(3, 6) +
        '-' +
        cleaned.slice(6, 10)
      );
    }

    return cleaned;
  };

  const handlePhoneChange = (text) => {
    const cleaned = String(text || '').replace(/\D/g, '');

    const callingCodeDigits =
      String(countryCallingCode || '').replace(/\D/g, '');

    // E.164 allows a maximum of 15 digits including country code.
    const maxNationalDigits =
      countryCallingCode === '+1'
        ? 10
        : Math.max(1, 15 - callingCodeDigits.length);

    const limited = cleaned.slice(0, maxNationalDigits);

    setPhoneNumber(formatPhoneNumber(limited));

    setInputs((prev) => ({
      ...prev,
      phone: limited,
    }));
  };

  // ---------------------------------------------------------------------------
  // INPUT HANDLERS
  // ---------------------------------------------------------------------------

  const handleOnchange = (
    text,
    input
  ) => {
    setInputs((prevState) => ({
      ...prevState,
      [input]: text,
    }));
  };


  const handleError = (
    error,
    input
  ) => {
    setErrors((prevState) => ({
      ...prevState,
      [input]: error,
    }));
  };


  const togglePasswordVisibility =
    () => {
      setSecureTextEntry(
        (previous) => !previous
      );
    };


  // ---------------------------------------------------------------------------
  // VALIDATION
  // ---------------------------------------------------------------------------

  const validate = () => {
    Keyboard.dismiss();

    let isValid = true;


    // Email
    if (!inputs.email?.trim()) {
      handleError(
        <Animatable.View animation="fadeInUpBig">
          <Text
            style={{
              color:
                theme.status.error,
            }}
          >
            {tSafe(
              'please_enter_email',
              'Please enter email'
            )}
          </Text>
        </Animatable.View>,
        'email'
      );

      isValid = false;
    } else if (
      !inputs.email
        .trim()
        .match(/\S+@\S+\.\S+/)
    ) {
      handleError(
        <Animatable.View animation="fadeInUpBig">
          <Text
            style={{
              color:
                theme.status.error,
            }}
          >
            {tSafe(
              'please_enter_valid_email',
              'Please enter a valid email'
            )}
          </Text>
        </Animatable.View>,
        'email'
      );

      isValid = false;
    }


    // First name
    if (!inputs.firstname?.trim()) {
      handleError(
        <Animatable.View animation="fadeInUpBig">
          <Text
            style={{
              color:
                theme.status.error,
            }}
          >
            {tSafe(
              'please_enter_first_name',
              'Please enter first name'
            )}
          </Text>
        </Animatable.View>,
        'firstname'
      );

      isValid = false;
    }


    // Last name
    if (!inputs.lastname?.trim()) {
      handleError(
        <Animatable.View animation="fadeInUpBig">
          <Text
            style={{
              color:
                theme.status.error,
            }}
          >
            {tSafe(
              'please_enter_last_name',
              'Please enter last name'
            )}
          </Text>
        </Animatable.View>,
        'lastname'
      );

      isValid = false;
    }


    // Phone
    if (
      inputs.phone &&
      inputs.phone.length < 10
    ) {
      handleError(
        <Animatable.View animation="fadeInUpBig">
          <Text
            style={{
              color:
                theme.status.error,
            }}
          >
            {tSafe(
              'please_enter_valid_phone',
              'Please enter a valid 10-digit phone number'
            )}
          </Text>
        </Animatable.View>,
        'phone'
      );

      isValid = false;
    }


    // Password
    if (!inputs.password) {
      handleError(
        <Animatable.View animation="fadeInUpBig">
          <Text
            style={{
              color:
                theme.status.error,
            }}
          >
            {tSafe(
              'please_input_password',
              'Please input password'
            )}
          </Text>
        </Animatable.View>,
        'password'
      );

      isValid = false;
    } else if (
      inputs.password.length < 5
    ) {
      handleError(
        <Animatable.View animation="fadeInUpBig">
          <Text
            style={{
              color:
                theme.status.error,
            }}
          >
            {tSafe(
              'min_password_length',
              'Min password length of 5'
            )}
          </Text>
        </Animatable.View>,
        'password'
      );

      isValid = false;
    }


    if (isValid) {
      setLoading(true);
      register();
    }
  };


  // ---------------------------------------------------------------------------
  // PHONE VALIDATION
  // ---------------------------------------------------------------------------

  const validatePhoneNumber = () => {
    if (!inputs.phone) {
      return true;
    }

    const nationalNumber = String(inputs.phone).replace(/\D/g, '');

    const callingCodeDigits =
      String(countryCallingCode || '').replace(/\D/g, '');

    const totalDigits =
      callingCodeDigits.length + nationalNumber.length;

    return totalDigits >= 7 && totalDigits <= 15;
  };


  // ---------------------------------------------------------------------------
  // REGISTER
  // ---------------------------------------------------------------------------

  const register = async () => {
    console.log(
      'Location data:',
      geolocationData
    );

    console.log(
      'User inputs to send:',
      inputs
    );


    if (!validatePhoneNumber()) {
      Alert.alert(
        tSafe('invalid_phone_title', 'Invalid Phone'),
        tSafe(
          'invalid_phone_message',
          'Please enter a valid 10-digit phone number or leave it blank'
        )
      );

      setLoading(false);

      return;
    }


    const userData = {
      email:
        inputs.email.trim(),

      firstname:
        inputs.firstname.trim(),

      lastname:
        inputs.lastname.trim(),

      password:
        inputs.password,

      userType:
        inputs.userType,

      phone:
        inputs.phone || '',

      auth_methods: [
        'password',
      ],

      location:
        geolocationData,

      aboutme:
        null,

      availability:
        null,

      certification:
        [],
    };


    if (
      inputs.aboutme &&
      inputs.aboutme.trim() !== ''
    ) {
      userData.aboutme =
        inputs.aboutme.trim();
    }


    console.log(
      'Sending user data to backend:',
      JSON.stringify(
        userData,
        null,
        2
      )
    );


    try {
      const response =
        await userService.createUser(
          userData
        );

      console.log(
        'Response status:',
        response.status
      );

      console.log(
        'Response data:',
        response.data
      );


      if (
        response.status !== 200 &&
        response.status !== 201
      ) {
        throw new Error(
          tSafe(
            'unable_to_create_account',
            'Unable to create account.'
          )
        );
      }


      const user =
        response.data;


      if (!user?._id) {
        throw new Error(
          tSafe(
            'account_created_no_user',
            'Account was created but the user information was not returned.'
          )
        );
      }


      /*
       * Firebase has intentionally been removed.
       *
       * Auth/session data is handled by the backend
       * and AuthContext. Chat/unread state is also
       * handled by the Freshsweeper backend.
       */


      await AsyncStorage.setItem(
        '@has_account',
        'true'
      );


      /*
       * If the backend returns tokens during
       * registration, preserve them.
       */
      if (user.token) {
        await AsyncStorage.setItem(
          '@auth_token',
          user.token
        );
      }

      if (user.refresh_token) {
        await AsyncStorage.setItem(
          '@refresh_token',
          user.refresh_token
        );
      }


      /*
       * Store the newly-created user locally.
       */
      await AsyncStorage.setItem(
        '@user_data',
        JSON.stringify(user)
      );


      await AsyncStorage.setItem(
        '@user_id',
        String(user._id)
      );


      if (user.userType) {
        await AsyncStorage.setItem(
          '@user_type',
          user.userType
        );
      }


      /*
       * Push registration should never block
       * successful account creation.
       */
      try {
        await registerForPushNotificationsAsync(
          user._id
        );
      } catch (pushError) {
        console.warn(
          'Push registration failed after signup:',
          pushError
        );
      }


      /*
       * Accept invite after account creation.
       *
       * This remains backend-based and does
       * not use Firebase.
       */
      if (inviteToken) {
        const payload = {
          token: inviteToken,
          cleanerId: user._id,
        };

        try {
          await userService.acceptInviteOnSignup(
            payload
          );

          console.log(
            '✅ Invite accepted successfully'
          );
        } catch (inviteError) {
          console.error(
            'Failed to accept invite:',
            inviteError
          );
        }
      }


      /*
       * Keep existing signup behavior:
       * send the user to Sign In after
       * account creation.
       */
      navigation.navigate(
        ROUTES.signin,
        {
          email: user.email,

          message: tSafe(
            'account_created_success_message',
            'Account created successfully. Please login.'
          ),
        }
      );

    } catch (err) {
      console.error(
        'Signup error:',
        err
      );

      console.error(
        'Signup error details:',
        err?.response?.data
      );


      let errorMessage = tSafe(
        'signup_generic_error',
        'Something went wrong. Please try again.'
      );


      if (
        err?.response?.data?.detail
      ) {
        errorMessage =
          err.response.data.detail;

      } else if (
        err?.response?.data?.message
      ) {
        errorMessage =
          err.response.data.message;

      } else if (
        err?.response?.data?.errors
      ) {
        const backendErrors =
          err.response.data.errors;

        errorMessage =
          Object.entries(
            backendErrors
          )
            .map(
              ([field, message]) =>
                `${field}: ${message}`
            )
            .join('\n');
      } else if (
        err?.message
      ) {
        errorMessage =
          err.message;
      }


      Alert.alert(
        tSafe('signup_failed_title', 'Signup Failed'),
        errorMessage
      );

    } finally {
      setLoading(false);
    }
  };


  // ---------------------------------------------------------------------------
  // GEOLOCATION
  // ---------------------------------------------------------------------------

  const fetchGeolocation = async () => {
    try {
      console.log('🌍 Fetching complete user location...');

      const data = await getCompleteUserLocation();

      console.log('🌍 Signup geolocation:', data);

      setGeolocationData(data);

      // Set international calling code
      const callingCode =
        data?.country_calling_code ||
        (data?.calling_code
          ? `+${data.calling_code}`
          : '');

      setCountryCallingCode(callingCode);

      // Save complete location in signup inputs
      setInputs((prev) => ({
        ...prev,
        location: data,
      }));

    } catch (error) {
      console.error(
        'Error fetching signup geolocation:',
        error
      );

      setGeolocationData(null);
      setCountryCallingCode('');
    }
  };

  useEffect(() => {
    fetchGeolocation();
  }, []);


  // ---------------------------------------------------------------------------
  // LANGUAGE
  // ---------------------------------------------------------------------------

  const handleLanguageChange =
    (langCode) => {
      setInputs((prev) => ({
        ...prev,
        language: langCode,
      }));

      i18n.changeLanguage(
        langCode
      );

      changeLanguage(
        langCode
      );
    };


  // ---------------------------------------------------------------------------
  // RENDER
  // ---------------------------------------------------------------------------

  const roleLabel =
    userType === 'host'
      ? tSafe('host_role', 'Host')
      : tSafe('cleaner_role', 'Cleaner');


  return (
    <SafeAreaView
    style={[
      styles.container,
      {
        backgroundColor: theme.background.default,
      },
    ]}
  >
    <StatusBar
      translucent
      backgroundColor="transparent"
      barStyle={isDark ? 'light-content' : 'dark-content'}
    />

    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={0}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
        automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
      >

        {/* --------------------------------------------------------------- */}
        {/* HEADER                                                          */}
        {/* --------------------------------------------------------------- */}

        <View style={styles.header}>

          <View
            style={[
              styles.headerIcon,
              {
                backgroundColor:
                  theme.brand.primaryLight,
              },
            ]}
          >
            <MaterialCommunityIcons
              name={
                userType === 'host'
                  ? 'home-account'
                  : 'broom'
              }
              size={30}
              color={
                theme.brand.primary
              }
            />
          </View>


          <Text
            style={[
              styles.textHeader,
              {
                color:
                  theme.text.primary,
              },
            ]}
          >
            {userType === 'host'
              ? tSafe(
                  'create_host_account',
                  'Create Host Account'
                )
              : tSafe(
                  'create_cleaner_account',
                  'Create Cleaner Account'
                )}
          </Text>


          <Text
            style={[
              styles.subtitle,
              {
                color:
                  theme.text.secondary,
              },
            ]}
          >
            {tSafe(
              'get_started_with_freshsweeper',
              'Get started with Freshsweeper'
            )}
          </Text>

        </View>


        {/* --------------------------------------------------------------- */}
        {/* FORM                                                            */}
        {/* --------------------------------------------------------------- */}

        <View style={styles.formContainer}>

          {/* Language */}
          <View
            style={
              styles.languagePicker
            }
          >
            <FloatingLabelPickerSelect
              label={tSafe(
                'select_language',
                'Select Language'
              )}
              items={languages.map(
                (lang) => ({
                  label:
                    lang.label,
                  value:
                    lang.value,
                })
              )}
              value={
                inputs.language
              }
              onValueChange={
                handleLanguageChange
              }
            />
          </View>


          {/* First Name */}
          <TextInput
            mode="outlined"
            label={tSafe(
              'first_name',
              'First Name'
            )}
            placeholder={tSafe(
              'enter_first_name',
              'Enter your first name'
            )}
            outlineColor={
              errors.firstname
                ? theme.status.error
                : theme.input.border
            }
            activeOutlineColor={
              errors.firstname
                ? theme.status.error
                : theme.input.focus
            }
            value={
              inputs.firstname
            }
            textColor={
              theme.input.text
            }
            placeholderTextColor={
              theme.input.placeholder
            }
            style={[
              styles.input,
              {
                backgroundColor:
                  theme.input.background,
              },
            ]}
            onChangeText={(text) =>
              handleOnchange(
                text,
                'firstname'
              )
            }
            onFocus={() =>
              handleError(
                null,
                'firstname'
              )
            }
            error={
              !!errors.firstname
            }
            theme={{
              roundness: 16,
              colors: {
                primary:
                  theme.input.focus,
                onSurface:
                  theme.input.text,
                onSurfaceVariant:
                  theme.text.secondary,
                outline:
                  theme.input.border,
                background:
                  theme.input.background,
              },
            }}
            left={
              <TextInput.Icon
                icon="account-outline"
                color={
                  theme.icon.muted
                }
              />
            }
          />


          {/* Last Name */}
          <TextInput
            mode="outlined"
            label={tSafe(
              'last_name',
              'Last Name'
            )}
            placeholder={tSafe(
              'enter_last_name',
              'Enter your last name'
            )}
            outlineColor={
              errors.lastname
                ? theme.status.error
                : theme.input.border
            }
            activeOutlineColor={
              errors.lastname
                ? theme.status.error
                : theme.input.focus
            }
            value={
              inputs.lastname
            }
            textColor={
              theme.input.text
            }
            placeholderTextColor={
              theme.input.placeholder
            }
            style={[
              styles.input,
              {
                backgroundColor:
                  theme.input.background,
              },
            ]}
            onChangeText={(text) =>
              handleOnchange(
                text,
                'lastname'
              )
            }
            onFocus={() =>
              handleError(
                null,
                'lastname'
              )
            }
            error={
              !!errors.lastname
            }
            theme={{
              roundness: 16,
              colors: {
                primary:
                  theme.input.focus,
                onSurface:
                  theme.input.text,
                onSurfaceVariant:
                  theme.text.secondary,
                outline:
                  theme.input.border,
                background:
                  theme.input.background,
              },
            }}
            left={
              <TextInput.Icon
                icon="account-outline"
                color={
                  theme.icon.muted
                }
              />
            }
          />


          {/* Email */}
          <TextInput
            mode="outlined"
            label={tSafe(
              'email',
              'Email'
            )}
            placeholder={tSafe(
              'enter_email_address',
              'Enter your email address'
            )}
            outlineColor={
              errors.email
                ? theme.status.error
                : theme.input.border
            }
            activeOutlineColor={
              errors.email
                ? theme.status.error
                : theme.input.focus
            }
            value={
              inputs.email
            }
            textColor={
              theme.input.text
            }
            placeholderTextColor={
              theme.input.placeholder
            }
            style={[
              styles.input,
              {
                backgroundColor:
                  theme.input.background,
              },
            ]}
            onChangeText={(text) =>
              handleOnchange(
                text,
                'email'
              )
            }
            onFocus={() =>
              handleError(
                null,
                'email'
              )
            }
            error={
              !!errors.email
            }
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            theme={{
              roundness: 16,
              colors: {
                primary:
                  theme.input.focus,
                onSurface:
                  theme.input.text,
                onSurfaceVariant:
                  theme.text.secondary,
                outline:
                  theme.input.border,
                background:
                  theme.input.background,
              },
            }}
            left={
              <TextInput.Icon
                icon="email-outline"
                color={
                  theme.icon.muted
                }
              />
            }
          />


          {/* Password */}
          <TextInput
            mode="outlined"
            label={tSafe(
              'password',
              'Password'
            )}
            placeholder={tSafe(
              'create_password',
              'Create your password'
            )}
            outlineColor={
              errors.password
                ? theme.status.error
                : theme.input.border
            }
            activeOutlineColor={
              errors.password
                ? theme.status.error
                : theme.input.focus
            }
            value={
              inputs.password
            }
            textColor={
              theme.input.text
            }
            placeholderTextColor={
              theme.input.placeholder
            }
            style={[
              styles.input,
              {
                backgroundColor:
                  theme.input.background,
              },
            ]}
            onChangeText={(text) =>
              handleOnchange(
                text,
                'password'
              )
            }
            onFocus={() =>
              handleError(
                null,
                'password'
              )
            }
            error={
              !!errors.password
            }
            secureTextEntry={
              secureTextEntry
            }
            autoCapitalize="none"
            autoCorrect={false}
            theme={{
              roundness: 16,
              colors: {
                primary:
                  theme.input.focus,
                onSurface:
                  theme.input.text,
                onSurfaceVariant:
                  theme.text.secondary,
                outline:
                  theme.input.border,
                background:
                  theme.input.background,
              },
            }}
            left={
              <TextInput.Icon
                icon="lock-outline"
                color={
                  theme.icon.muted
                }
              />
            }
            right={
              <TextInput.Icon
                icon={
                  secureTextEntry
                    ? 'eye-off-outline'
                    : 'eye-outline'
                }
                color={
                  theme.icon.muted
                }
                onPress={
                  togglePasswordVisibility
                }
              />
            }
          />


          {/* Phone */}
          <TextInput
            label={tSafe(
              'mobile_phone_number',
              'Mobile Phone Number'
            )}
            placeholder={tSafe(
              'phone_placeholder',
              '(123) 456-7890'
            )}
            mode="outlined"
            keyboardType="phone-pad"
            returnKeyType="done"                                          // ← add
            blurOnSubmit                                                  // ← add
            onSubmitEditing={Keyboard.dismiss}                            // ← add
            inputAccessoryViewID={                                        // ← add
              Platform.OS === 'ios' ? PHONE_INPUT_ACCESSORY_ID : undefined
            }
            outlineColor={
              errors.phone
                ? theme.status.error
                : theme.input.border
            }
            activeOutlineColor={
              errors.phone
                ? theme.status.error
                : theme.input.focus
            }
            value={phoneNumber}
            textColor={
              theme.input.text
            }
            placeholderTextColor={
              theme.input.placeholder
            }
            left={
              <TextInput.Affix
                text={countryCallingCode || '+--'}
              />
            }
            onChangeText={
              handlePhoneChange
            }
          
            style={[
              styles.input,
              {
                backgroundColor:
                  theme.input.background,
              },
            ]}
            onFocus={() =>
              handleError(
                null,
                'phone'
              )
            }
            error={
              !!errors.phone
            }
            maxLength={18}
            theme={{
              roundness: 16,
              colors: {
                primary:
                  theme.input.focus,
                onSurface:
                  theme.input.text,
                onSurfaceVariant:
                  theme.text.secondary,
                outline:
                  theme.input.border,
                background:
                  theme.input.background,
              },
            }}
          />


          {/* Phone helper */}
          <Text
            style={[
              styles.phoneHelperText,
              {
                color:
                  theme.text.muted,
              },
            ]}
          >
            {/* Phone verification information can
                be displayed here when enabled. */}
          </Text>


          {/* Reserved checkbox area */}
          <View
            style={
              styles.checkboxContainer
            }
          >
            {/* SMS consent intentionally
                remains disabled for now. */}
          </View>


          {/* Continue */}
          <Button
            title={tSafe(
              'continue',
              'Continue'
            )}
            loading={loading}
            onPress={validate}
          />


          {/* Login */}
          <TouchableOpacity
            onPress={() =>
              navigation.navigate(
                ROUTES.signin
              )
            }
            style={
              styles.loginLink
            }
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.loginText,
                {
                  color:
                    theme.text.secondary,
                },
              ]}
            >
              {tSafe(
                'already_have_account',
                'Already have an account?'
              )}{' '}
              <Text
                style={[
                  styles.loginLinkText,
                  {
                    color:
                      theme.brand.primary,
                  },
                ]}
              >
                {tSafe(
                  'login',
                  'Login'
                )}
              </Text>
            </Text>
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
              <Text
                style={[
                  styles.accessoryDoneText,
                  { color: theme.brand.primary },
                ]}
              >
                {tSafe('done', 'Done')}
              </Text>
            </TouchableOpacity>
          </View>
        </InputAccessoryView>
      )}
    </SafeAreaView>
  );
}


// -----------------------------------------------------------------------------
// STYLES
// -----------------------------------------------------------------------------

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  scrollContent: {
    flexGrow: 1,
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 40,
  },

  header: {
    alignItems: 'center',
    marginBottom: 25,
    paddingTop: 10,
  },

  headerIcon: {
    width: 62,
    height: 62,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },

  textHeader: {
    fontSize: 25,
    lineHeight: 31,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 2,
  },

  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 7,
  },

  formContainer: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },

  languagePicker: {
    marginBottom: 15,
  },

  input: {
    marginBottom: 12,
    fontSize: 14,
    height: 56,
  },

  phoneHelperText: {
    fontSize: 12,
    lineHeight: 18,
    marginTop: -5,
    marginBottom: 10,
    fontStyle: 'italic',
  },

  checkboxContainer: {
    marginVertical: 8,
  },

  loginLink: {
    marginTop: 22,
    alignItems: 'center',
    paddingVertical: 10,
  },

  loginText: {
    fontSize: 14,
    textAlign: 'center',
  },

  loginLinkText: {
    fontWeight: '700',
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
//   useContext,
//   useState,
//   useEffect,
// } from 'react';

// import {
//   SafeAreaView,
//   StyleSheet,
//   ScrollView,
//   Keyboard,
//   Text,
//   Alert,
//   StatusBar,
//   View,
//   TouchableOpacity,
// } from 'react-native';

// import Button from '../../components/shared/Button';
// import AsyncStorage from '@react-native-async-storage/async-storage';
// import * as Animatable from 'react-native-animatable';
// import { AuthContext } from '../../context/AuthContext';
// import ROUTES from '../../constants/routes';
// import userService from '../../services/connection/userService';
// import { TextInput } from 'react-native-paper';
// import { languages } from '../../data';
// import i18n from '../../i18n';
// import fetchIPGeolocation from '../../services/geolocation';
// import { getCompleteUserLocation } from '../../services/geolocation';
// import FloatingLabelPickerSelect from '../../components/shared/FloatingLabelPicker';
// import { LanguageContext } from '../../context/LanguageContext';
// import { useNotification } from '../../hooks/useNotification';
// import { useTheme } from '../../theme';
// import {
//   MaterialCommunityIcons,
// } from '@expo/vector-icons';


// export default function Signup({
//   navigation,
//   route,
// }) {
//   const {
//     language,
//     changeLanguage,
//   } = useContext(LanguageContext);

//   const {
//     theme,
//     isDark,
//   } = useTheme();

//   const userType =
//     route?.params?.userType ||
//     'guest';

//   const inviteToken =
//     route?.params?.inviteToken;

//   console.log(
//     'Invite Token:',
//     inviteToken
//   );

//   console.log(
//     'User Type:',
//     userType
//   );

//   const {
//     registerForPushNotificationsAsync,
//     handleNotificationResponse,
//   } = useNotification();


//   // ---------------------------------------------------------------------------
//   // STATE
//   // ---------------------------------------------------------------------------

//   const [
//     geolocationData,
//     setGeolocationData,
//   ] = useState(null);

//   const [
//     countryCallingCode,
//     setCountryCallingCode,
//   ] = useState('');

//   const [
//     phoneNumber,
//     setPhoneNumber,
//   ] = useState('');

//   const [
//     inputs,
//     setInputs,
//   ] = useState({
//     email: '',
//     firstname: '',
//     lastname: '',
//     password: '',
//     userType,
//     phone: '',
//     auth_methods: ['password'],
//     location: null,
//     aboutme: null,
//     availability: null,
//     certification: [],
//   });

//   const [
//     smsConsent,
//     setSmsConsent,
//   ] = useState(false);

//   const [
//     errors,
//     setErrors,
//   ] = useState({});

//   const [
//     loading,
//     setLoading,
//   ] = useState(false);

//   const [
//     secureTextEntry,
//     setSecureTextEntry,
//   ] = useState(true);


//   // // ---------------------------------------------------------------------------
//   // // PHONE FORMATTING
//   // // ---------------------------------------------------------------------------

//   // const formatPhoneNumber = (
//   //   input
//   // ) => {
//   //   const cleaned =
//   //     String(input || '').replace(
//   //       /\D/g,
//   //       ''
//   //     );

//   //   if (cleaned.length === 10) {
//   //     return (
//   //       '(' +
//   //       cleaned.slice(0, 3) +
//   //       ') ' +
//   //       cleaned.slice(3, 6) +
//   //       '-' +
//   //       cleaned.slice(6, 10)
//   //     );
//   //   }

//   //   return cleaned;
//   // };


//   // const handlePhoneChange = (
//   //   text
//   // ) => {
//   //   const cleaned =
//   //     String(text || '').replace(
//   //       /\D/g,
//   //       ''
//   //     );

//   //   const limited =
//   //     cleaned.slice(0, 10);

//   //   const formatted =
//   //     formatPhoneNumber(limited);

//   //   setPhoneNumber(formatted);

//   //   setInputs((prev) => ({
//   //     ...prev,
//   //     phone: limited,
//   //   }));
//   // };


//   // ---------------------------------------------------------------------------
// // PHONE FORMATTING
// // ---------------------------------------------------------------------------

// const formatPhoneNumber = (input) => {
//   const cleaned = String(input || '').replace(/\D/g, '');

//   // US formatting only
//   if (countryCallingCode === '+1' && cleaned.length === 10) {
//     return (
//       '(' +
//       cleaned.slice(0, 3) +
//       ') ' +
//       cleaned.slice(3, 6) +
//       '-' +
//       cleaned.slice(6, 10)
//     );
//   }

//   return cleaned;
// };

// const handlePhoneChange = (text) => {
//   const cleaned = String(text || '').replace(/\D/g, '');

//   const callingCodeDigits =
//     String(countryCallingCode || '').replace(/\D/g, '');

//   // E.164 allows a maximum of 15 digits including country code.
//   const maxNationalDigits =
//     countryCallingCode === '+1'
//       ? 10
//       : Math.max(1, 15 - callingCodeDigits.length);

//   const limited = cleaned.slice(0, maxNationalDigits);

//   setPhoneNumber(formatPhoneNumber(limited));

//   setInputs((prev) => ({
//     ...prev,
//     phone: limited,
//   }));
// };

//   // ---------------------------------------------------------------------------
//   // INPUT HANDLERS
//   // ---------------------------------------------------------------------------

//   const handleOnchange = (
//     text,
//     input
//   ) => {
//     setInputs((prevState) => ({
//       ...prevState,
//       [input]: text,
//     }));
//   };


//   const handleError = (
//     error,
//     input
//   ) => {
//     setErrors((prevState) => ({
//       ...prevState,
//       [input]: error,
//     }));
//   };


//   const togglePasswordVisibility =
//     () => {
//       setSecureTextEntry(
//         (previous) => !previous
//       );
//     };


//   // ---------------------------------------------------------------------------
//   // VALIDATION
//   // ---------------------------------------------------------------------------

//   const validate = () => {
//     Keyboard.dismiss();

//     let isValid = true;


//     // Email
//     if (!inputs.email?.trim()) {
//       handleError(
//         <Animatable.View animation="fadeInUpBig">
//           <Text
//             style={{
//               color:
//                 theme.status.error,
//             }}
//           >
//             Please enter email
//           </Text>
//         </Animatable.View>,
//         'email'
//       );

//       isValid = false;
//     } else if (
//       !inputs.email
//         .trim()
//         .match(/\S+@\S+\.\S+/)
//     ) {
//       handleError(
//         <Animatable.View animation="fadeInUpBig">
//           <Text
//             style={{
//               color:
//                 theme.status.error,
//             }}
//           >
//             Please enter a valid email
//           </Text>
//         </Animatable.View>,
//         'email'
//       );

//       isValid = false;
//     }


//     // First name
//     if (!inputs.firstname?.trim()) {
//       handleError(
//         <Animatable.View animation="fadeInUpBig">
//           <Text
//             style={{
//               color:
//                 theme.status.error,
//             }}
//           >
//             Please enter first name
//           </Text>
//         </Animatable.View>,
//         'firstname'
//       );

//       isValid = false;
//     }


//     // Last name
//     if (!inputs.lastname?.trim()) {
//       handleError(
//         <Animatable.View animation="fadeInUpBig">
//           <Text
//             style={{
//               color:
//                 theme.status.error,
//             }}
//           >
//             Please enter last name
//           </Text>
//         </Animatable.View>,
//         'lastname'
//       );

//       isValid = false;
//     }


//     // Phone
//     if (
//       inputs.phone &&
//       inputs.phone.length < 10
//     ) {
//       handleError(
//         <Animatable.View animation="fadeInUpBig">
//           <Text
//             style={{
//               color:
//                 theme.status.error,
//             }}
//           >
//             Please enter a valid 10-digit
//             phone number
//           </Text>
//         </Animatable.View>,
//         'phone'
//       );

//       isValid = false;
//     }


//     // Password
//     if (!inputs.password) {
//       handleError(
//         <Animatable.View animation="fadeInUpBig">
//           <Text
//             style={{
//               color:
//                 theme.status.error,
//             }}
//           >
//             Please input password
//           </Text>
//         </Animatable.View>,
//         'password'
//       );

//       isValid = false;
//     } else if (
//       inputs.password.length < 5
//     ) {
//       handleError(
//         <Animatable.View animation="fadeInUpBig">
//           <Text
//             style={{
//               color:
//                 theme.status.error,
//             }}
//           >
//             Min password length of 5
//           </Text>
//         </Animatable.View>,
//         'password'
//       );

//       isValid = false;
//     }


//     if (isValid) {
//       setLoading(true);
//       register();
//     }
//   };


//   // ---------------------------------------------------------------------------
//   // PHONE VALIDATION
//   // ---------------------------------------------------------------------------

//   const validatePhoneNumber = () => {
//     if (!inputs.phone) {
//       return true;
//     }
  
//     const nationalNumber = String(inputs.phone).replace(/\D/g, '');
  
//     const callingCodeDigits =
//       String(countryCallingCode || '').replace(/\D/g, '');
  
//     const totalDigits =
//       callingCodeDigits.length + nationalNumber.length;
  
//     return totalDigits >= 7 && totalDigits <= 15;
//   };


//   // ---------------------------------------------------------------------------
//   // REGISTER
//   // ---------------------------------------------------------------------------

//   const register = async () => {
//     console.log(
//       'Location data:',
//       geolocationData
//     );

//     console.log(
//       'User inputs to send:',
//       inputs
//     );


//     if (!validatePhoneNumber()) {
//       Alert.alert(
//         'Invalid Phone',
//         'Please enter a valid 10-digit phone number or leave it blank'
//       );

//       setLoading(false);

//       return;
//     }


//     const userData = {
//       email:
//         inputs.email.trim(),

//       firstname:
//         inputs.firstname.trim(),

//       lastname:
//         inputs.lastname.trim(),

//       password:
//         inputs.password,

//       userType:
//         inputs.userType,

//       phone:
//         inputs.phone || '',

//       auth_methods: [
//         'password',
//       ],

//       location:
//         geolocationData,

//       aboutme:
//         null,

//       availability:
//         null,

//       certification:
//         [],
//     };


//     if (
//       inputs.aboutme &&
//       inputs.aboutme.trim() !== ''
//     ) {
//       userData.aboutme =
//         inputs.aboutme.trim();
//     }


//     console.log(
//       'Sending user data to backend:',
//       JSON.stringify(
//         userData,
//         null,
//         2
//       )
//     );


//     try {
//       const response =
//         await userService.createUser(
//           userData
//         );

//       console.log(
//         'Response status:',
//         response.status
//       );

//       console.log(
//         'Response data:',
//         response.data
//       );


//       if (
//         response.status !== 200 &&
//         response.status !== 201
//       ) {
//         throw new Error(
//           'Unable to create account.'
//         );
//       }


//       const user =
//         response.data;


//       if (!user?._id) {
//         throw new Error(
//           'Account was created but the user information was not returned.'
//         );
//       }


//       /*
//        * Firebase has intentionally been removed.
//        *
//        * Auth/session data is handled by the backend
//        * and AuthContext. Chat/unread state is also
//        * handled by the Freshsweeper backend.
//        */


//       await AsyncStorage.setItem(
//         '@has_account',
//         'true'
//       );


//       /*
//        * If the backend returns tokens during
//        * registration, preserve them.
//        */
//       if (user.token) {
//         await AsyncStorage.setItem(
//           '@auth_token',
//           user.token
//         );
//       }

//       if (user.refresh_token) {
//         await AsyncStorage.setItem(
//           '@refresh_token',
//           user.refresh_token
//         );
//       }


//       /*
//        * Store the newly-created user locally.
//        */
//       await AsyncStorage.setItem(
//         '@user_data',
//         JSON.stringify(user)
//       );


//       await AsyncStorage.setItem(
//         '@user_id',
//         String(user._id)
//       );


//       if (user.userType) {
//         await AsyncStorage.setItem(
//           '@user_type',
//           user.userType
//         );
//       }


//       /*
//        * Push registration should never block
//        * successful account creation.
//        */
//       try {
//         await registerForPushNotificationsAsync(
//           user._id
//         );
//       } catch (pushError) {
//         console.warn(
//           'Push registration failed after signup:',
//           pushError
//         );
//       }


//       /*
//        * Accept invite after account creation.
//        *
//        * This remains backend-based and does
//        * not use Firebase.
//        */
//       if (inviteToken) {
//         const payload = {
//           token: inviteToken,
//           cleanerId: user._id,
//         };

//         try {
//           await userService.acceptInviteOnSignup(
//             payload
//           );

//           console.log(
//             '✅ Invite accepted successfully'
//           );
//         } catch (inviteError) {
//           console.error(
//             'Failed to accept invite:',
//             inviteError
//           );
//         }
//       }


//       /*
//        * Keep existing signup behavior:
//        * send the user to Sign In after
//        * account creation.
//        */
//       navigation.navigate(
//         ROUTES.signin,
//         {
//           email: user.email,

//           message:
//             'Account created successfully. Please login.',
//         }
//       );

//     } catch (err) {
//       console.error(
//         'Signup error:',
//         err
//       );

//       console.error(
//         'Signup error details:',
//         err?.response?.data
//       );


//       let errorMessage =
//         'Something went wrong. Please try again.';


//       if (
//         err?.response?.data?.detail
//       ) {
//         errorMessage =
//           err.response.data.detail;

//       } else if (
//         err?.response?.data?.message
//       ) {
//         errorMessage =
//           err.response.data.message;

//       } else if (
//         err?.response?.data?.errors
//       ) {
//         const backendErrors =
//           err.response.data.errors;

//         errorMessage =
//           Object.entries(
//             backendErrors
//           )
//             .map(
//               ([field, message]) =>
//                 `${field}: ${message}`
//             )
//             .join('\n');
//       } else if (
//         err?.message
//       ) {
//         errorMessage =
//           err.message;
//       }


//       Alert.alert(
//         'Signup Failed',
//         errorMessage
//       );

//     } finally {
//       setLoading(false);
//     }
//   };


//   // ---------------------------------------------------------------------------
//   // GEOLOCATION
//   // ---------------------------------------------------------------------------

//   const fetchGeolocation = async () => {
//     try {
//       console.log('🌍 Fetching complete user location...');

//       const data = await getCompleteUserLocation();

//       console.log('🌍 Signup geolocation:', data);

//       setGeolocationData(data);

//       // Set international calling code
//       const callingCode =
//         data?.country_calling_code ||
//         (data?.calling_code
//           ? `+${data.calling_code}`
//           : '');

//       setCountryCallingCode(callingCode);

//       // Save complete location in signup inputs
//       setInputs((prev) => ({
//         ...prev,
//         location: data,
//       }));

//     } catch (error) {
//       console.error(
//         'Error fetching signup geolocation:',
//         error
//       );

//       setGeolocationData(null);
//       setCountryCallingCode('');
//     }
//   };

//   useEffect(() => {
//     fetchGeolocation();
//   }, []);


//   // ---------------------------------------------------------------------------
//   // LANGUAGE
//   // ---------------------------------------------------------------------------

//   const handleLanguageChange =
//     (langCode) => {
//       setInputs((prev) => ({
//         ...prev,
//         language: langCode,
//       }));

//       i18n.changeLanguage(
//         langCode
//       );

//       changeLanguage(
//         langCode
//       );
//     };


//   // ---------------------------------------------------------------------------
//   // RENDER
//   // ---------------------------------------------------------------------------

//   const roleLabel =
//     userType === 'host'
//       ? 'Host'
//       : 'Cleaner';


//   return (
//     <SafeAreaView
//       style={[
//         styles.container,
//         {
//           backgroundColor:
//             theme.background.default,
//         },
//       ]}
//     >
//       <StatusBar
//         translucent
//         backgroundColor="transparent"
//         barStyle={
//           isDark
//             ? 'light-content'
//             : 'dark-content'
//         }
//       />


//       <ScrollView
//         showsVerticalScrollIndicator={false}
//         keyboardShouldPersistTaps="handled"
//         contentContainerStyle={
//           styles.scrollContent
//         }
//       >

//         {/* --------------------------------------------------------------- */}
//         {/* HEADER                                                          */}
//         {/* --------------------------------------------------------------- */}

//         <View style={styles.header}>

//           <View
//             style={[
//               styles.headerIcon,
//               {
//                 backgroundColor:
//                   theme.brand.primaryLight,
//               },
//             ]}
//           >
//             <MaterialCommunityIcons
//               name={
//                 userType === 'host'
//                   ? 'home-account'
//                   : 'broom'
//               }
//               size={30}
//               color={
//                 theme.brand.primary
//               }
//             />
//           </View>


//           <Text
//             style={[
//               styles.textHeader,
//               {
//                 color:
//                   theme.text.primary,
//               },
//             ]}
//           >
//             Create {roleLabel} Account
//           </Text>


//           <Text
//             style={[
//               styles.subtitle,
//               {
//                 color:
//                   theme.text.secondary,
//               },
//             ]}
//           >
//             Get started with
//             Freshsweeper
//           </Text>

//         </View>


//         {/* --------------------------------------------------------------- */}
//         {/* FORM                                                            */}
//         {/* --------------------------------------------------------------- */}

//         <View style={styles.formContainer}>

//           {/* Language */}
//           <View
//             style={
//               styles.languagePicker
//             }
//           >
//             <FloatingLabelPickerSelect
//               label="Select Language"
//               items={languages.map(
//                 (lang) => ({
//                   label:
//                     lang.label,
//                   value:
//                     lang.value,
//                 })
//               )}
//               value={
//                 inputs.language
//               }
//               onValueChange={
//                 handleLanguageChange
//               }
//             />
//           </View>


//           {/* First Name */}
//           <TextInput
//             mode="outlined"
//             label="First Name"
//             placeholder="Enter your first name"
//             outlineColor={
//               errors.firstname
//                 ? theme.status.error
//                 : theme.input.border
//             }
//             activeOutlineColor={
//               errors.firstname
//                 ? theme.status.error
//                 : theme.input.focus
//             }
//             value={
//               inputs.firstname
//             }
//             textColor={
//               theme.input.text
//             }
//             placeholderTextColor={
//               theme.input.placeholder
//             }
//             style={[
//               styles.input,
//               {
//                 backgroundColor:
//                   theme.input.background,
//               },
//             ]}
//             onChangeText={(text) =>
//               handleOnchange(
//                 text,
//                 'firstname'
//               )
//             }
//             onFocus={() =>
//               handleError(
//                 null,
//                 'firstname'
//               )
//             }
//             error={
//               !!errors.firstname
//             }
//             theme={{
//               roundness: 16,
//               colors: {
//                 primary:
//                   theme.input.focus,
//                 onSurface:
//                   theme.input.text,
//                 onSurfaceVariant:
//                   theme.text.secondary,
//                 outline:
//                   theme.input.border,
//                 background:
//                   theme.input.background,
//               },
//             }}
//             left={
//               <TextInput.Icon
//                 icon="account-outline"
//                 color={
//                   theme.icon.muted
//                 }
//               />
//             }
//           />


//           {/* Last Name */}
//           <TextInput
//             mode="outlined"
//             label="Last Name"
//             placeholder="Enter your last name"
//             outlineColor={
//               errors.lastname
//                 ? theme.status.error
//                 : theme.input.border
//             }
//             activeOutlineColor={
//               errors.lastname
//                 ? theme.status.error
//                 : theme.input.focus
//             }
//             value={
//               inputs.lastname
//             }
//             textColor={
//               theme.input.text
//             }
//             placeholderTextColor={
//               theme.input.placeholder
//             }
//             style={[
//               styles.input,
//               {
//                 backgroundColor:
//                   theme.input.background,
//               },
//             ]}
//             onChangeText={(text) =>
//               handleOnchange(
//                 text,
//                 'lastname'
//               )
//             }
//             onFocus={() =>
//               handleError(
//                 null,
//                 'lastname'
//               )
//             }
//             error={
//               !!errors.lastname
//             }
//             theme={{
//               roundness: 16,
//               colors: {
//                 primary:
//                   theme.input.focus,
//                 onSurface:
//                   theme.input.text,
//                 onSurfaceVariant:
//                   theme.text.secondary,
//                 outline:
//                   theme.input.border,
//                 background:
//                   theme.input.background,
//               },
//             }}
//             left={
//               <TextInput.Icon
//                 icon="account-outline"
//                 color={
//                   theme.icon.muted
//                 }
//               />
//             }
//           />


//           {/* Email */}
//           <TextInput
//             mode="outlined"
//             label="Email"
//             placeholder="Enter your email address"
//             outlineColor={
//               errors.email
//                 ? theme.status.error
//                 : theme.input.border
//             }
//             activeOutlineColor={
//               errors.email
//                 ? theme.status.error
//                 : theme.input.focus
//             }
//             value={
//               inputs.email
//             }
//             textColor={
//               theme.input.text
//             }
//             placeholderTextColor={
//               theme.input.placeholder
//             }
//             style={[
//               styles.input,
//               {
//                 backgroundColor:
//                   theme.input.background,
//               },
//             ]}
//             onChangeText={(text) =>
//               handleOnchange(
//                 text,
//                 'email'
//               )
//             }
//             onFocus={() =>
//               handleError(
//                 null,
//                 'email'
//               )
//             }
//             error={
//               !!errors.email
//             }
//             autoCapitalize="none"
//             autoCorrect={false}
//             keyboardType="email-address"
//             theme={{
//               roundness: 16,
//               colors: {
//                 primary:
//                   theme.input.focus,
//                 onSurface:
//                   theme.input.text,
//                 onSurfaceVariant:
//                   theme.text.secondary,
//                 outline:
//                   theme.input.border,
//                 background:
//                   theme.input.background,
//               },
//             }}
//             left={
//               <TextInput.Icon
//                 icon="email-outline"
//                 color={
//                   theme.icon.muted
//                 }
//               />
//             }
//           />


//           {/* Password */}
//           <TextInput
//             mode="outlined"
//             label="Password"
//             placeholder="Create your password"
//             outlineColor={
//               errors.password
//                 ? theme.status.error
//                 : theme.input.border
//             }
//             activeOutlineColor={
//               errors.password
//                 ? theme.status.error
//                 : theme.input.focus
//             }
//             value={
//               inputs.password
//             }
//             textColor={
//               theme.input.text
//             }
//             placeholderTextColor={
//               theme.input.placeholder
//             }
//             style={[
//               styles.input,
//               {
//                 backgroundColor:
//                   theme.input.background,
//               },
//             ]}
//             onChangeText={(text) =>
//               handleOnchange(
//                 text,
//                 'password'
//               )
//             }
//             onFocus={() =>
//               handleError(
//                 null,
//                 'password'
//               )
//             }
//             error={
//               !!errors.password
//             }
//             secureTextEntry={
//               secureTextEntry
//             }
//             autoCapitalize="none"
//             autoCorrect={false}
//             theme={{
//               roundness: 16,
//               colors: {
//                 primary:
//                   theme.input.focus,
//                 onSurface:
//                   theme.input.text,
//                 onSurfaceVariant:
//                   theme.text.secondary,
//                 outline:
//                   theme.input.border,
//                 background:
//                   theme.input.background,
//               },
//             }}
//             left={
//               <TextInput.Icon
//                 icon="lock-outline"
//                 color={
//                   theme.icon.muted
//                 }
//               />
//             }
//             right={
//               <TextInput.Icon
//                 icon={
//                   secureTextEntry
//                     ? 'eye-off-outline'
//                     : 'eye-outline'
//                 }
//                 color={
//                   theme.icon.muted
//                 }
//                 onPress={
//                   togglePasswordVisibility
//                 }
//               />
//             }
//           />


//           {/* Phone */}
//           <TextInput
//             label="Mobile Phone Number"
//             placeholder="(123) 456-7890"
//             mode="outlined"
//             outlineColor={
//               errors.phone
//                 ? theme.status.error
//                 : theme.input.border
//             }
//             activeOutlineColor={
//               errors.phone
//                 ? theme.status.error
//                 : theme.input.focus
//             }
//             value={phoneNumber}
//             textColor={
//               theme.input.text
//             }
//             placeholderTextColor={
//               theme.input.placeholder
//             }
//             left={
//               <TextInput.Affix
//                 text={countryCallingCode || '+--'}
//               />
//             }
//             onChangeText={
//               handlePhoneChange
//             }
//             keyboardType="phone-pad"
//             style={[
//               styles.input,
//               {
//                 backgroundColor:
//                   theme.input.background,
//               },
//             ]}
//             onFocus={() =>
//               handleError(
//                 null,
//                 'phone'
//               )
//             }
//             error={
//               !!errors.phone
//             }
//             maxLength={18}
//             theme={{
//               roundness: 16,
//               colors: {
//                 primary:
//                   theme.input.focus,
//                 onSurface:
//                   theme.input.text,
//                 onSurfaceVariant:
//                   theme.text.secondary,
//                 outline:
//                   theme.input.border,
//                 background:
//                   theme.input.background,
//               },
//             }}
//           />


//           {/* Phone helper */}
//           <Text
//             style={[
//               styles.phoneHelperText,
//               {
//                 color:
//                   theme.text.muted,
//               },
//             ]}
//           >
//             {/* Phone verification information can
//                 be displayed here when enabled. */}
//           </Text>


//           {/* Reserved checkbox area */}
//           <View
//             style={
//               styles.checkboxContainer
//             }
//           >
//             {/* SMS consent intentionally
//                 remains disabled for now. */}
//           </View>


//           {/* Continue */}
//           <Button
//             title="Continue"
//             loading={loading}
//             onPress={validate}
//           />


//           {/* Login */}
//           <TouchableOpacity
//             onPress={() =>
//               navigation.navigate(
//                 ROUTES.signin
//               )
//             }
//             style={
//               styles.loginLink
//             }
//             activeOpacity={0.7}
//           >
//             <Text
//               style={[
//                 styles.loginText,
//                 {
//                   color:
//                     theme.text.secondary,
//                 },
//               ]}
//             >
//               Already have an account?{' '}
//               <Text
//                 style={[
//                   styles.loginLinkText,
//                   {
//                     color:
//                       theme.brand.primary,
//                   },
//                 ]}
//               >
//                 Login
//               </Text>
//             </Text>
//           </TouchableOpacity>

//         </View>

//       </ScrollView>
//     </SafeAreaView>
//   );
// }


// // -----------------------------------------------------------------------------
// // STYLES
// // -----------------------------------------------------------------------------

// const styles = StyleSheet.create({
//   container: {
//     flex: 1,
//   },

//   scrollContent: {
//     flexGrow: 1,
//     paddingTop: 20,
//     paddingHorizontal: 20,
//     paddingBottom: 40,
//   },

//   header: {
//     alignItems: 'center',
//     marginBottom: 25,
//     paddingTop: 10,
//   },

//   headerIcon: {
//     width: 62,
//     height: 62,
//     borderRadius: 20,
//     justifyContent: 'center',
//     alignItems: 'center',
//     marginBottom: 14,
//   },

//   textHeader: {
//     fontSize: 25,
//     lineHeight: 31,
//     fontWeight: '800',
//     textAlign: 'center',
//     marginTop: 2,
//   },

//   subtitle: {
//     fontSize: 14,
//     lineHeight: 20,
//     textAlign: 'center',
//     marginTop: 7,
//   },

//   formContainer: {
//     width: '100%',
//     maxWidth: 520,
//     alignSelf: 'center',
//   },

//   languagePicker: {
//     marginBottom: 15,
//   },

//   input: {
//     marginBottom: 12,
//     fontSize: 14,
//     height: 56,
//   },

//   phoneHelperText: {
//     fontSize: 12,
//     lineHeight: 18,
//     marginTop: -5,
//     marginBottom: 10,
//     fontStyle: 'italic',
//   },

//   checkboxContainer: {
//     marginVertical: 8,
//   },

//   loginLink: {
//     marginTop: 22,
//     alignItems: 'center',
//     paddingVertical: 10,
//   },

//   loginText: {
//     fontSize: 14,
//     textAlign: 'center',
//   },

//   loginLinkText: {
//     fontWeight: '700',
//   },
// });






