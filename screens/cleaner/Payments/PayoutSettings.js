// screens/cleaner/PayoutSettings.js
import React, {
  useCallback,
  useState,
  useEffect
} from 'react';

import {
  View,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Linking,
  AppState,
} from 'react-native';

import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

import {
  useFocusEffect,
  useNavigation,
} from '@react-navigation/native';

import userService from '../../../services/connection/userService';

import { tSafe } from '../../../utils/tSafe';

import { useTheme } from '../../../theme';
import AppText from '../../../ui/AppText';


const PayoutSettings = () => {

  const navigation = useNavigation();

  const { theme } = useTheme();

  const styles = createStyles(theme);


  // --------------------------------------------------
  // STATE
  // --------------------------------------------------

  const [loading, setLoading] = useState(true);
  const [openingStripe, setOpeningStripe] = useState(false);
  const [payoutData, setPayoutData] = useState(null);
  const [hasStripeAccount, setHasStripeAccount] = useState(false);
  const [loadError, setLoadError] = useState(false);


  // --------------------------------------------------
  // HELPERS
  // --------------------------------------------------

  const getResponseData = (response) => {
    return response?.data || response || {};
  };


  const getErrorDetail = (error) => {
    return (
      error?.response?.data?.detail ||
      error?.response?.data?.message ||
      error?.message ||
      ''
    );
  };


  const isStripeAccountMissingError = (error) => {
    const detail = String(
      getErrorDetail(error)
    ).toLowerCase();

    return (
      detail.includes('stripe connect account not found') ||
      detail.includes('stripe account not found') ||
      detail.includes('no stripe account')
    );
  };


  const openStripeUrl = async (url) => {

    if (!url) {
      throw new Error(
        tSafe(
          'stripe_no_onboarding_url',
          'Stripe did not return an onboarding URL.'
        )
      );
    }

    const supported = await Linking.canOpenURL(url);

    if (!supported) {
      throw new Error(
        tSafe(
          'unable_to_open_stripe_page',
          'Unable to open the Stripe page on this device.'
        )
      );
    }

    await Linking.openURL(url);
  };


  // --------------------------------------------------
  // FETCH PAYOUT SETTINGS
  // --------------------------------------------------

  const fetchPayoutSettings = async (
    showLoader = true
  ) => {

    try {

      if (showLoader) {
        setLoading(true);
      }

      const response =
        await userService.getCleanerPayoutSettings();

      const data = getResponseData(response);

      setPayoutData(data);

      const accountExists =
        data?.hasStripeAccount === true ||
        Boolean(data?.account?.id);

      setHasStripeAccount(accountExists);

    } catch (error) {

      console.error(
        'Payout settings request failed:',
        {
          status: error?.response?.status,
          response: error?.response?.data,
          url: error?.config?.url,
          method: error?.config?.method,
        }
      );
    
      if (isStripeAccountMissingError(error)) {
    
        setHasStripeAccount(false);
        setLoadError(false);
    
        setPayoutData({
          success: true,
          hasStripeAccount: false,
          account: null,
          status: {
            status: 'not_started',
            detailsSubmitted: false,
            payoutsEnabled: false,
            chargesEnabled: false,
            currentlyDue: [],
            pastDue: [],
            eventuallyDue: [],
            disabledReason: null,
          },
          bankAccount: null,
          payoutSchedule: null,
          currency: 'usd',
        });
    
      } else {
        setLoadError(true);
      }

    } finally {

      if (showLoader) {
        setLoading(false);
      }

    }
  };


  // --------------------------------------------------
  // REFRESH WHEN SCREEN OPENS
  // --------------------------------------------------

  useFocusEffect(
    useCallback(() => {

      fetchPayoutSettings();

    }, [])
  );

  // Refresh payout settings when returning from Stripe
  useEffect(() => {
    let wasBackgrounded = false;

    const subscription = AppState.addEventListener(
      'change',
      (nextAppState) => {

        if (
          nextAppState === 'background' ||
          nextAppState === 'inactive'
        ) {
          wasBackgrounded = true;
        }

        if (
          nextAppState === 'active' &&
          wasBackgrounded
        ) {
          wasBackgrounded = false;

          // Refresh only if Payout Settings is currently visible
          if (navigation.isFocused()) {
            fetchPayoutSettings(false);
          }
        }
      }
    );

    return () => subscription.remove();
  }, [navigation]);


  // --------------------------------------------------
  // STRIPE STATUS
  // --------------------------------------------------

  const connectStatus =
    payoutData?.status || {};


  const bankAccount =
    payoutData?.bankAccount || {};


  const payoutSchedule =
    payoutData?.payoutSchedule || {};


  const payoutEnabled =
    connectStatus?.payoutsEnabled === true;


  const chargesEnabled =
    connectStatus?.chargesEnabled === true;


  const detailsSubmitted =
    connectStatus?.detailsSubmitted === true;


  const accountStatus =
    connectStatus?.status || 'not_started';


  const currentlyDue =
    connectStatus?.currentlyDue || [];


  const pastDue =
    connectStatus?.pastDue || [];


  const disabledReason =
    connectStatus?.disabledReason;


  const currency = (
    payoutData?.currency ||
    bankAccount?.currency ||
    'usd'
  ).toUpperCase();


  // --------------------------------------------------
  // STATUS FORMATTING
  // --------------------------------------------------

  const formatPayoutInterval = (interval) => {

    if (!interval) {
      return tSafe(
        'payout_interval_not_configured',
        'Not configured'
      );
    }

    switch (interval.toLowerCase()) {

      case 'daily':
        return tSafe(
          'payout_interval_daily',
          'Daily'
        );

      case 'weekly':
        return tSafe(
          'payout_interval_weekly',
          'Weekly'
        );

      case 'monthly':
        return tSafe(
          'payout_interval_monthly',
          'Monthly'
        );

      case 'manual':
        return tSafe(
          'payout_interval_manual',
          'Manual'
        );

      default:
        return (
          interval.charAt(0).toUpperCase() +
          interval.slice(1)
        );

    }
  };


  const getStatusTitle = () => {

    if (disabledReason) {
      return tSafe(
        'payouts_restricted',
        'Payouts Restricted'
      );
    }

    if (pastDue.length > 0) {
      return tSafe(
        'payout_action_required',
        'Action Required'
      );
    }

    if (payoutEnabled) {
      return tSafe(
        'payouts_enabled',
        'Payouts Enabled'
      );
    }

    if (!detailsSubmitted) {
      return tSafe(
        'payout_setup_incomplete',
        'Payout Setup Incomplete'
      );
    }

    return tSafe(
      'payouts_pending',
      'Payouts Pending'
    );
  };


  const getStatusSubtitle = () => {

    if (disabledReason) {
      return tSafe(
        'payouts_restricted_subtitle',
        'Your Stripe account currently has a restriction. Please review your account.'
      );
    }

    if (pastDue.length > 0) {
      return tSafe(
        'payout_action_required_subtitle',
        'Stripe requires additional information before payouts can continue.'
      );
    }

    if (payoutEnabled) {
      return tSafe(
        'payouts_enabled_subtitle',
        'Your account is ready to receive payouts.'
      );
    }

    if (!detailsSubmitted) {
      return tSafe(
        'payout_setup_incomplete_subtitle',
        'Complete your Stripe onboarding to receive your earnings.'
      );
    }

    return tSafe(
      'payouts_pending_subtitle',
      'Your payout account is being reviewed by Stripe.'
    );
  };


  const getStatusColor = () => {

    if (disabledReason || pastDue.length > 0) {
      return theme.status.error;
    }

    if (payoutEnabled) {
      return theme.status.success;
    }

    return theme.status.warning;
  };


  const getStatusBackground = () => {

    if (disabledReason || pastDue.length > 0) {
      return `${theme.status.error}18`;
    }

    if (payoutEnabled) {
      return `${theme.status.success}18`;
    }

    return `${theme.status.warning}18`;
  };


  // --------------------------------------------------
  // CREATE STRIPE ACCOUNT
  // --------------------------------------------------

  const createStripeAccount = async () => {

    try {

      setOpeningStripe(true);

      /*
       * The backend gets the authenticated cleaner's
       * email and name directly from MongoDB.
       *
       * No identity information is sent here.
       */

      const response =
        await userService.createStripeConnectAccount();

      const data = getResponseData(response);

      if (!data?.account_id) {
        throw new Error(
          tSafe(
            'stripe_missing_account_id',
            'Stripe account creation did not return an account ID.'
          )
        );
      }

      setHasStripeAccount(true);

      /*
       * Account creation is only the first step.
       * We now generate the Stripe onboarding URL.
       */

      const onboardingResponse =
        await userService.createStripeOnboardingLink();

      const onboardingData =
        getResponseData(onboardingResponse);

      const url =
        onboardingData?.url;

      if (!url) {
        throw new Error(
          tSafe(
            'stripe_missing_onboarding_url',
            'Stripe onboarding URL was not returned.'
          )
        );
      }

      await openStripeUrl(url);

    } catch (error) {

      console.error(
        'Stripe account creation error:',
        error
      );

      Alert.alert(
        tSafe(
          'stripe_setup_error_title',
          'Stripe Setup Error'
        ),
        getErrorDetail(error) ||
        tSafe(
          'stripe_setup_error_message',
          'We could not start your Stripe account setup. Please try again.'
        )
      );

    } finally {

      setOpeningStripe(false);

    }
  };


  // --------------------------------------------------
  // CONTINUE STRIPE ONBOARDING
  // --------------------------------------------------

  const continueStripeOnboarding = async () => {

    try {

      setOpeningStripe(true);

      const response =
        await userService.createStripeOnboardingLink();

      const data = getResponseData(response);

      await openStripeUrl(data?.url);

    } catch (error) {

      console.error(
        'Stripe onboarding error:',
        error
      );

      Alert.alert(
        tSafe(
          'unable_to_continue_setup_title',
          'Unable to Continue Setup'
        ),
        getErrorDetail(error) ||
        tSafe(
          'unable_to_continue_setup_message',
          'We could not open your Stripe onboarding page. Please try again.'
        )
      );

    } finally {

      setOpeningStripe(false);

    }
  };


  // --------------------------------------------------
  // STRIPE EXPRESS DASHBOARD
  // --------------------------------------------------

  const handleChangeBankAccount = async () => {

    try {

      setOpeningStripe(true);

      const response =
        await userService.createExpressDashboardLink();

      const data = getResponseData(response);

      await openStripeUrl(data?.url);

    } catch (error) {

      console.error(
        'Stripe dashboard error:',
        error
      );

      Alert.alert(
        tSafe(
          'unable_to_open_stripe_title',
          'Unable to Open Stripe'
        ),
        getErrorDetail(error) ||
        tSafe(
          'unable_to_open_stripe_message',
          'We could not open your Stripe payout account. Please try again.'
        )
      );

    } finally {

      setOpeningStripe(false);

    }
  };


  const handleReviewStripeAccount = async () => {

    if (!detailsSubmitted || pastDue.length > 0) {

      await continueStripeOnboarding();

      return;
    }

    await handleChangeBankAccount();

  };


  // --------------------------------------------------
  // PAYOUT SCHEDULE
  // --------------------------------------------------

  const handlePayoutSchedule = () => {

    Alert.alert(
      tSafe('payout_schedule_title', 'Payout Schedule'),

      tSafe(
        'payout_schedule_message',
        'Your Stripe payout schedule is currently {{interval}}.'
      ).replace(
        '{{interval}}',
        formatPayoutInterval(
          payoutSchedule?.interval
        ).toLowerCase()
      ),

      [
        {
          text: tSafe('open_stripe', 'Open Stripe'),
          onPress: handleChangeBankAccount,
        },

        {
          text: tSafe('cancel', 'Cancel'),
          style: 'cancel',
        },
      ]
    );

  };


  // --------------------------------------------------
  // LOADING SCREEN
  // --------------------------------------------------

  if (loading) {

    return (

      <SafeAreaView style={styles.safeArea}>

        <View style={styles.loading}>

          <ActivityIndicator
            size="large"
            color={theme.brand.primary}
          />

          <AppText style={styles.loadingText}>
            {tSafe(
              'loading_payout_settings',
              'Loading payout settings...'
            )}
          </AppText>

        </View>

      </SafeAreaView>

    );

  }

  const renderLoadError = () => (

    <View style={styles.errorCard}>

      <MaterialCommunityIcons
        name="cloud-alert-outline"
        size={38}
        color={theme.status.warning}
      />

      <AppText style={styles.errorTitle}>
        {tSafe(
          'unable_to_load_payout_info_title',
          'Unable to Load Payout Information'
        )}
      </AppText>

      <AppText style={styles.errorDescription}>
        {tSafe(
          'unable_to_load_payout_info_message',
          "We couldn't retrieve your payout details right now. Your payout information is safe. Please try again."
        )}
      </AppText>

      <TouchableOpacity
        style={styles.primaryButton}
        onPress={() => fetchPayoutSettings()}
      >

        <MaterialCommunityIcons
          name="refresh"
          size={20}
          color="#FFFFFF"
        />

        <AppText style={styles.primaryButtonText}>
          {tSafe('try_again', 'Try Again')}
        </AppText>

      </TouchableOpacity>

    </View>

  );

  // --------------------------------------------------
  // HEADER
  // --------------------------------------------------

  const renderHeader = () => (

    <View style={styles.header}>

      <TouchableOpacity
        style={styles.backButton}
        onPress={() => navigation.goBack()}
      >

        <MaterialCommunityIcons
          name="arrow-left"
          size={24}
          color={theme.icon.default}
        />

      </TouchableOpacity>


      <View style={styles.flex}>

        <AppText style={styles.title}>
          {tSafe(
            'payout_settings_title',
            'Payout Settings'
          )}
        </AppText>

        <AppText style={styles.subtitle}>
          {tSafe(
            'payout_settings_subtitle',
            'Manage how you receive your earnings'
          )}
        </AppText>

      </View>

    </View>

  );


  // --------------------------------------------------
  // FIRST-TIME STRIPE CONNECTION
  // --------------------------------------------------

  const renderStripeConnection = () => (

    <>

      <View style={styles.introCard}>

        <View style={styles.introIcon}>

          <MaterialCommunityIcons
            name="wallet-outline"
            size={42}
            color={theme.brand.primary}
          />

        </View>


        <AppText style={styles.introTitle}>
          {tSafe(
            'payout_intro_title',
            'Your earnings are waiting for you!'
          )}
        </AppText>


        <AppText style={styles.introDescription}>
          {tSafe(
            'payout_intro_description',
            'Connect your Stripe account to receive payments for completed cleaning jobs. Stripe securely manages your banking information and payouts.'
          )}
        </AppText>


        <View style={styles.requirementsBox}>

          <AppText style={styles.requirementsTitle}>
            {tSafe(
              'what_you_may_need',
              'What you may need'
            )}
          </AppText>


          <VerificationRow
            label={tSafe(
              'payout_req_personal_info',
              'Personal information'
            )}
            completed={false}
            theme={theme}
          />


          <VerificationRow
            label={tSafe(
              'payout_req_bank_details',
              'Bank account details'
            )}
            completed={false}
            theme={theme}
          />


          <VerificationRow
            label={tSafe(
              'payout_req_identity_verification',
              'Identity verification, if requested'
            )}
            completed={false}
            theme={theme}
          />

        </View>


        <TouchableOpacity
          style={[
            styles.primaryButton,
            openingStripe && styles.disabledButton,
          ]}
          onPress={createStripeAccount}
          disabled={openingStripe}
        >

          {openingStripe ? (

            <ActivityIndicator
              color="#FFFFFF"
              size="small"
            />

          ) : (

            <>

              <MaterialCommunityIcons
                name="bank-plus"
                size={21}
                color="#FFFFFF"
              />

              <AppText style={styles.primaryButtonText}>
                {tSafe(
                  'connect_stripe_account',
                  'Connect Stripe Account'
                )}
              </AppText>

            </>

          )}

        </TouchableOpacity>


        <View style={styles.poweredByStripe}>

          <MaterialCommunityIcons
            name="shield-check"
            size={17}
            color={theme.status.success}
          />

          <AppText style={styles.poweredByText}>
            {tSafe(
              'powered_by_stripe',
              'Securely powered by Stripe'
            )}
          </AppText>

        </View>

      </View>


      <View style={styles.securityBox}>

        <MaterialCommunityIcons
          name="shield-lock-outline"
          size={24}
          color={theme.brand.primary}
        />

        <AppText style={styles.securityText}>
          {tSafe(
            'payout_security_intro',
            'Your banking and identity information is collected securely through Stripe. Freshsweeper does not store your complete bank account or routing information.'
          )}
        </AppText>

      </View>

    </>

  );


  // --------------------------------------------------
  // CONNECTED STRIPE ACCOUNT
  // --------------------------------------------------

  const renderConnectedAccount = () => {

    const statusColor = getStatusColor();

    const statusBackground = getStatusBackground();


    return (

      <>

        {/* STATUS */}

        <View
          style={[
            styles.statusCard,
            {
              backgroundColor: statusBackground,
            },
          ]}
        >

          <MaterialCommunityIcons
            name={
              payoutEnabled
                ? 'check-circle'
                : pastDue.length > 0 || disabledReason
                  ? 'alert-circle'
                  : 'clock-outline'
            }
            size={28}
            color={statusColor}
          />


          <View style={styles.flex}>

            <AppText style={styles.statusTitle}>
              {getStatusTitle()}
            </AppText>

            <AppText style={styles.statusSubtitle}>
              {getStatusSubtitle()}
            </AppText>

          </View>

        </View>


        {/* ACTION REQUIRED */}

        {(pastDue.length > 0 || disabledReason) && (

          <View style={styles.actionRequiredCard}>

            <MaterialCommunityIcons
              name="alert-circle-outline"
              size={23}
              color={theme.status.error}
            />

            <View style={styles.flex}>

              <AppText style={styles.actionRequiredTitle}>
                {tSafe(
                  'additional_information_required',
                  'Additional Information Required'
                )}
              </AppText>

              <AppText style={styles.actionRequiredText}>
                {tSafe(
                  'additional_information_required_message',
                  'Please review your Stripe account and provide any outstanding information.'
                )}
              </AppText>

            </View>

          </View>

        )}


        {/* INCOMPLETE ONBOARDING */}

        {!detailsSubmitted && (

          <View style={styles.section}>

            <TouchableOpacity
              style={[
                styles.primaryButton,
                openingStripe && styles.disabledButton,
              ]}
              onPress={continueStripeOnboarding}
              disabled={openingStripe}
            >

              {openingStripe ? (

                <ActivityIndicator
                  color="#FFFFFF"
                  size="small"
                />

              ) : (

                <>

                  <MaterialCommunityIcons
                    name="arrow-right-circle"
                    size={21}
                    color="#FFFFFF"
                  />

                  <AppText style={styles.primaryButtonText}>
                    {tSafe(
                      'continue_stripe_setup',
                      'Continue Stripe Setup'
                    )}
                  </AppText>

                </>

              )}

            </TouchableOpacity>

          </View>

        )}


        {/* CONNECTED BANK ACCOUNT */}

        <View style={styles.section}>

          <AppText style={styles.sectionTitle}>
            {tSafe(
              'connected_bank_account',
              'Connected Bank Account'
            )}
          </AppText>


          <View style={styles.card}>

            <View style={styles.accountRow}>

              <View style={styles.bankIcon}>

                <MaterialCommunityIcons
                  name="bank"
                  size={27}
                  color={theme.brand.primary}
                />

              </View>


              <View style={styles.flex}>

                <AppText style={styles.cardTitle}>
                  {bankAccount?.bankName ||
                    tSafe('bank_account', 'Bank Account')}
                </AppText>

                <AppText style={styles.cardSubtitle}>
                  {bankAccount?.last4
                    ? `•••• ${bankAccount.last4}`
                    : tSafe(
                        'no_payout_account_connected',
                        'No payout account connected'
                      )}
                </AppText>


                {bankAccount?.status && (

                  <View style={styles.bankStatusRow}>

                    <MaterialCommunityIcons
                      name={
                        bankAccount.status === 'verified'
                          ? 'check-circle'
                          : 'information-outline'
                      }
                      size={15}
                      color={
                        bankAccount.status === 'verified'
                          ? theme.status.success
                          : theme.status.warning
                      }
                    />

                    <AppText
                      style={[
                        styles.bankStatusText,
                        {
                          color:
                            bankAccount.status === 'verified'
                              ? theme.status.success
                              : theme.status.warning,
                        },
                      ]}
                    >
                      {bankAccount.status === 'verified'
                        ? tSafe('verified', 'Verified')
                        : bankAccount.status}
                    </AppText>

                  </View>

                )}

              </View>


              <MaterialCommunityIcons
                name="chevron-right"
                size={25}
                color={theme.icon.muted}
              />

            </View>


            <TouchableOpacity
              style={[
                styles.outlineButton,
                openingStripe && styles.disabledButton,
              ]}
              onPress={handleChangeBankAccount}
              disabled={openingStripe}
            >

              {openingStripe ? (

                <ActivityIndicator
                  size="small"
                  color={theme.brand.primary}
                />

              ) : (

                <AppText style={styles.outlineButtonText}>
                  {tSafe(
                    'change_bank_account',
                    'Change Bank Account'
                  )}
                </AppText>

              )}

            </TouchableOpacity>

          </View>

        </View>


        {/* VERIFICATION */}

        <View style={styles.section}>

          <AppText style={styles.sectionTitle}>
            {tSafe('verification', 'Verification')}
          </AppText>


          <View style={styles.card}>

            <VerificationRow
              label={tSafe(
                'identity_information',
                'Identity information'
              )}
              completed={detailsSubmitted}
              theme={theme}
            />


            <VerificationRow
              label={tSafe('bank_account', 'Bank account')}
              completed={bankAccount?.status === 'verified'}
              theme={theme}
            />


            <VerificationRow
              label={tSafe(
                'payout_capability',
                'Payout capability'
              )}
              completed={payoutEnabled}
              theme={theme}
            />


            <TouchableOpacity
              style={[
                styles.outlineButton,
                openingStripe && styles.disabledButton,
              ]}
              onPress={handleReviewStripeAccount}
              disabled={openingStripe}
            >

              <AppText style={styles.outlineButtonText}>
                {tSafe(
                  'review_stripe_account',
                  'Review Stripe Account'
                )}
              </AppText>

            </TouchableOpacity>

          </View>

        </View>


        {/* PAYOUT SCHEDULE */}

        <View style={styles.section}>

          <AppText style={styles.sectionTitle}>
            {tSafe(
              'payout_schedule_title',
              'Payout Schedule'
            )}
          </AppText>


          <TouchableOpacity
            style={styles.settingCard}
            onPress={handlePayoutSchedule}
          >

            <View style={styles.settingIcon}>

              <MaterialCommunityIcons
                name="calendar-clock"
                size={24}
                color={theme.brand.primary}
              />

            </View>


            <View style={styles.flex}>

              <AppText style={styles.cardTitle}>
                {tSafe(
                  'payout_frequency',
                  'Payout Frequency'
                )}
              </AppText>

              <AppText style={styles.cardSubtitle}>

                {formatPayoutInterval(
                  payoutSchedule?.interval
                )}

                {payoutSchedule?.delayDays !== undefined &&
                  payoutSchedule?.delayDays !== null &&
                  ' • ' +
                    tSafe(
                      'day_delay_suffix',
                      '{{days}}-day delay'
                    ).replace(
                      '{{days}}',
                      String(payoutSchedule.delayDays)
                    )}

              </AppText>

            </View>


            <MaterialCommunityIcons
              name="chevron-right"
              size={25}
              color={theme.icon.muted}
            />

          </TouchableOpacity>

        </View>


        {/* CURRENCY */}

        <View style={styles.section}>

          <AppText style={styles.sectionTitle}>
            {tSafe('currency', 'Currency')}
          </AppText>


          <View style={styles.settingCard}>

            <View style={styles.settingIcon}>

              <MaterialCommunityIcons
                name="currency-usd"
                size={24}
                color={theme.brand.primary}
              />

            </View>


            <View style={styles.flex}>

              <AppText style={styles.cardTitle}>
                {tSafe(
                  'payout_currency',
                  'Payout Currency'
                )}
              </AppText>

              <AppText style={styles.cardSubtitle}>
                {currency}
              </AppText>

            </View>

          </View>

        </View>


        {/* STRIPE ACCOUNT STATUS */}

        <View style={styles.section}>

          <AppText style={styles.sectionTitle}>
            {tSafe(
              'stripe_account',
              'Stripe Account'
            )}
          </AppText>


          <View style={styles.settingCard}>

            <View style={styles.settingIcon}>

              <MaterialCommunityIcons
                name="shield-check"
                size={24}
                color={
                  payoutEnabled
                    ? theme.status.success
                    : theme.status.warning
                }
              />

            </View>


            <View style={styles.flex}>

              <AppText style={styles.cardTitle}>
                {tSafe(
                  'account_status',
                  'Account Status'
                )}
              </AppText>

              <AppText
                style={[
                  styles.cardSubtitle,
                  {
                    textTransform: 'capitalize',
                  },
                ]}
              >
                {accountStatus.replace(/_/g, ' ')}
              </AppText>

            </View>

          </View>

        </View>


        {/* SECURITY */}

        <View style={styles.securityBox}>

          <MaterialCommunityIcons
            name="shield-check-outline"
            size={24}
            color={theme.brand.primary}
          />

          <AppText style={styles.securityText}>
            {tSafe(
              'payout_security_connected',
              'Your payout information is securely managed through Stripe. Freshsweeper does not display your complete bank account or routing information.'
            )}
          </AppText>

        </View>

      </>

    );

  };


  // --------------------------------------------------
  // MAIN RENDER
  // --------------------------------------------------

  return (

    <SafeAreaView style={styles.safeArea}>

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >

        {renderHeader()}


        {/* {hasStripeAccount
          ? renderConnectedAccount()
          : renderStripeConnection()} */}

        {loadError
          ? renderLoadError()
          : hasStripeAccount
            ? renderConnectedAccount()
            : renderStripeConnection()}

      </ScrollView>

    </SafeAreaView>

  );

};


// --------------------------------------------------
// VERIFICATION ROW
// --------------------------------------------------

const VerificationRow = ({
  label,
  completed,
  theme,
}) => {

  const styles = createStyles(theme);

  return (

    <View style={styles.verificationRow}>

      <MaterialCommunityIcons
        name={
          completed
            ? 'check-circle'
            : 'clock-outline'
        }
        size={21}
        color={
          completed
            ? theme.status.success
            : theme.status.warning
        }
      />


      <AppText
        style={[
          styles.verificationText,
          {
            color: completed
              ? theme.text.primary
              : theme.text.secondary,
          },
        ]}
      >
        {label}
      </AppText>

    </View>

  );

};


// --------------------------------------------------
// STYLES
// --------------------------------------------------

const createStyles = (theme) =>

  StyleSheet.create({

    safeArea: {
      flex: 1,
      backgroundColor: theme.background.default,
    },

    container: {
      padding: 20,
      paddingBottom: 40,
    },

    loading: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: theme.background.default,
    },

    loadingText: {
      marginTop: 12,
      color: theme.text.secondary,
      fontSize: 14,
    },

    header: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 25,
    },

    backButton: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: theme.surface.elevated,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 14,
      borderWidth: 1,
      borderColor: theme.border.default,
    },

    flex: {
      flex: 1,
    },

    title: {
      fontSize: 26,
      fontWeight: '700',
      color: theme.text.primary,
      lineHeight: 34,
    },

    subtitle: {
      marginTop: 4,
      color: theme.text.secondary,
      fontSize: 14,
    },

    introCard: {
      backgroundColor: theme.card.background,
      borderRadius: 20,
      padding: 22,
      borderWidth: 1,
      borderColor: theme.card.border,
      alignItems: 'center',
      marginBottom: 24,
    },

    introIcon: {
      width: 85,
      height: 85,
      borderRadius: 25,
      backgroundColor: theme.surface.selected,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 18,
    },

    introTitle: {
      fontSize: 21,
      fontWeight: '700',
      color: theme.text.primary,
      textAlign: 'center',
      marginBottom: 12,
    },

    introDescription: {
      fontSize: 14,
      lineHeight: 21,
      color: theme.text.secondary,
      textAlign: 'center',
      marginBottom: 22,
    },

    requirementsBox: {
      width: '100%',
      backgroundColor: theme.surface.selected,
      borderRadius: 15,
      padding: 15,
      marginBottom: 22,
    },

    requirementsTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: theme.text.primary,
      marginBottom: 8,
    },

    primaryButton: {
      width: '100%',
      minHeight: 52,
      backgroundColor: theme.brand.primary,
      borderRadius: 13,
      paddingVertical: 14,
      paddingHorizontal: 18,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
    },

    primaryButtonText: {
      color: '#FFFFFF',
      fontSize: 15,
      fontWeight: '700',
    },

    poweredByStripe: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 17,
      gap: 7,
    },

    poweredByText: {
      fontSize: 12,
      color: theme.text.secondary,
    },

    statusCard: {
      borderRadius: 17,
      padding: 17,
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 25,
      gap: 12,
    },

    statusTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: theme.text.primary,
    },

    statusSubtitle: {
      marginTop: 4,
      color: theme.text.secondary,
      fontSize: 13,
      lineHeight: 18,
    },

    actionRequiredCard: {
      backgroundColor: `${theme.status.error}12`,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: `${theme.status.error}40`,
      padding: 15,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginBottom: 22,
    },

    actionRequiredTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.text.primary,
    },

    actionRequiredText: {
      fontSize: 13,
      lineHeight: 19,
      color: theme.text.secondary,
      marginTop: 4,
    },

    section: {
      marginBottom: 24,
    },

    sectionTitle: {
      fontSize: 19,
      fontWeight: '700',
      marginBottom: 12,
      color: theme.text.primary,
    },

    card: {
      backgroundColor: theme.card.background,
      borderRadius: 18,
      padding: 18,
      borderWidth: 1,
      borderColor: theme.card.border,
    },

    accountRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    bankIcon: {
      width: 50,
      height: 50,
      borderRadius: 15,
      backgroundColor: theme.surface.selected,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 13,
    },

    cardTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: theme.text.primary,
    },

    cardSubtitle: {
      marginTop: 5,
      fontSize: 13,
      color: theme.text.secondary,
    },

    bankStatusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 6,
      gap: 5,
    },

    bankStatusText: {
      fontSize: 12,
      fontWeight: '600',
      textTransform: 'capitalize',
    },

    outlineButton: {
      marginTop: 18,
      borderWidth: 1,
      borderColor: theme.brand.primary,
      borderRadius: 12,
      paddingVertical: 13,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 46,
    },

    disabledButton: {
      opacity: 0.6,
    },

    outlineButtonText: {
      color: theme.brand.primary,
      fontWeight: '700',
    },

    settingCard: {
      backgroundColor: theme.card.background,
      borderRadius: 17,
      padding: 17,
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: theme.card.border,
    },

    settingIcon: {
      width: 46,
      height: 46,
      borderRadius: 14,
      backgroundColor: theme.surface.selected,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 13,
    },

    verificationRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 10,
      gap: 10,
    },

    verificationText: {
      fontSize: 14,
      fontWeight: '600',
    },

    securityBox: {
      backgroundColor: theme.surface.selected,
      borderRadius: 15,
      padding: 15,
      flexDirection: 'row',
      gap: 10,
      borderWidth: 1,
      borderColor: theme.border.default,
    },

    securityText: {
      flex: 1,
      color: theme.text.secondary,
      fontSize: 13,
      lineHeight: 19,
    },

    errorCard: {
      backgroundColor: theme.card.background,
      borderRadius: 18,
      padding: 25,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: theme.card.border,
      marginTop: 20,
    },

    errorTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: theme.text.primary,
      marginTop: 15,
      textAlign: 'center',
    },

    errorDescription: {
      fontSize: 14,
      lineHeight: 21,
      color: theme.text.secondary,
      textAlign: 'center',
      marginTop: 10,
      marginBottom: 20,
    },

  });


export default PayoutSettings;








// import React, {
//   useCallback,
//   useState,
//   useEffect
// } from 'react';

// import {
//   View,
//   StyleSheet,
//   SafeAreaView,
//   ScrollView,
//   TouchableOpacity,
//   ActivityIndicator,
//   Alert,
//   Linking,
//   AppState,
// } from 'react-native';

// import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

// import {
//   useFocusEffect,
//   useNavigation,
// } from '@react-navigation/native';

// import userService from '../../../services/connection/userService';

// import { useTheme } from '../../../theme';
// import AppText from '../../../ui/AppText';


// const PayoutSettings = () => {

//   const navigation = useNavigation();

//   const { theme } = useTheme();

//   const styles = createStyles(theme);


//   // --------------------------------------------------
//   // STATE
//   // --------------------------------------------------

//   const [loading, setLoading] = useState(true);
//   const [openingStripe, setOpeningStripe] = useState(false);
//   const [payoutData, setPayoutData] = useState(null);
//   const [hasStripeAccount, setHasStripeAccount] = useState(false);
//   const [loadError, setLoadError] = useState(false);


//   // --------------------------------------------------
//   // HELPERS
//   // --------------------------------------------------

//   const getResponseData = (response) => {
//     return response?.data || response || {};
//   };


//   const getErrorDetail = (error) => {
//     return (
//       error?.response?.data?.detail ||
//       error?.response?.data?.message ||
//       error?.message ||
//       ''
//     );
//   };


//   const isStripeAccountMissingError = (error) => {
//     const detail = String(
//       getErrorDetail(error)
//     ).toLowerCase();

//     return (
//       detail.includes('stripe connect account not found') ||
//       detail.includes('stripe account not found') ||
//       detail.includes('no stripe account')
//     );
//   };


//   const openStripeUrl = async (url) => {

//     if (!url) {
//       throw new Error(
//         'Stripe did not return an onboarding URL.'
//       );
//     }

//     const supported = await Linking.canOpenURL(url);

//     if (!supported) {
//       throw new Error(
//         'Unable to open the Stripe page on this device.'
//       );
//     }

//     await Linking.openURL(url);
//   };


//   // --------------------------------------------------
//   // FETCH PAYOUT SETTINGS
//   // --------------------------------------------------

//   const fetchPayoutSettings = async (
//     showLoader = true
//   ) => {

//     try {

//       if (showLoader) {
//         setLoading(true);
//       }

//       const response =
//         await userService.getCleanerPayoutSettings();

//       const data = getResponseData(response);

//       setPayoutData(data);

//       const accountExists =
//         data?.hasStripeAccount === true ||
//         Boolean(data?.account?.id);

//       setHasStripeAccount(accountExists);

//     } catch (error) {

//       console.error(
//         'Error fetching payout settings:',
//         error
//       );
    
//       if (isStripeAccountMissingError(error)) {
    
//         setHasStripeAccount(false);
//         setLoadError(false);
    
//         setPayoutData({
//           success: true,
//           hasStripeAccount: false,
//           account: null,
//           status: {
//             status: 'not_started',
//             detailsSubmitted: false,
//             payoutsEnabled: false,
//             chargesEnabled: false,
//             currentlyDue: [],
//             pastDue: [],
//             eventuallyDue: [],
//             disabledReason: null,
//           },
//           bankAccount: null,
//           payoutSchedule: null,
//           currency: 'usd',
//         });
    
//       } else {
    
//         setLoadError(true);
    
//       }
    
//     } finally {

//       if (showLoader) {
//         setLoading(false);
//       }

//     }
//   };


//   // --------------------------------------------------
//   // REFRESH WHEN SCREEN OPENS
//   // --------------------------------------------------

//   useFocusEffect(
//     useCallback(() => {

//       fetchPayoutSettings();

//     }, [])
//   );

//   // Refresh payout settings when returning from Stripe
//   useEffect(() => {
//     let wasBackgrounded = false;

//     const subscription = AppState.addEventListener(
//       'change',
//       (nextAppState) => {

//         if (
//           nextAppState === 'background' ||
//           nextAppState === 'inactive'
//         ) {
//           wasBackgrounded = true;
//         }

//         if (
//           nextAppState === 'active' &&
//           wasBackgrounded
//         ) {
//           wasBackgrounded = false;

//           // Refresh only if Payout Settings is currently visible
//           if (navigation.isFocused()) {
//             fetchPayoutSettings(false);
//           }
//         }
//       }
//     );

//     return () => subscription.remove();
//   }, [navigation]);


//   // --------------------------------------------------
//   // STRIPE STATUS
//   // --------------------------------------------------

//   const connectStatus =
//     payoutData?.status || {};


//   const bankAccount =
//     payoutData?.bankAccount || {};


//   const payoutSchedule =
//     payoutData?.payoutSchedule || {};


//   const payoutEnabled =
//     connectStatus?.payoutsEnabled === true;


//   const chargesEnabled =
//     connectStatus?.chargesEnabled === true;


//   const detailsSubmitted =
//     connectStatus?.detailsSubmitted === true;


//   const accountStatus =
//     connectStatus?.status || 'not_started';


//   const currentlyDue =
//     connectStatus?.currentlyDue || [];


//   const pastDue =
//     connectStatus?.pastDue || [];


//   const disabledReason =
//     connectStatus?.disabledReason;


//   const currency = (
//     payoutData?.currency ||
//     bankAccount?.currency ||
//     'usd'
//   ).toUpperCase();


//   // --------------------------------------------------
//   // STATUS FORMATTING
//   // --------------------------------------------------

//   const formatPayoutInterval = (interval) => {

//     if (!interval) {
//       return 'Not configured';
//     }

//     switch (interval.toLowerCase()) {

//       case 'daily':
//         return 'Daily';

//       case 'weekly':
//         return 'Weekly';

//       case 'monthly':
//         return 'Monthly';

//       case 'manual':
//         return 'Manual';

//       default:
//         return (
//           interval.charAt(0).toUpperCase() +
//           interval.slice(1)
//         );

//     }
//   };


//   const getStatusTitle = () => {

//     if (disabledReason) {
//       return 'Payouts Restricted';
//     }

//     if (pastDue.length > 0) {
//       return 'Action Required';
//     }

//     if (payoutEnabled) {
//       return 'Payouts Enabled';
//     }

//     if (!detailsSubmitted) {
//       return 'Payout Setup Incomplete';
//     }

//     return 'Payouts Pending';
//   };


//   const getStatusSubtitle = () => {

//     if (disabledReason) {
//       return 'Your Stripe account currently has a restriction. Please review your account.';
//     }

//     if (pastDue.length > 0) {
//       return 'Stripe requires additional information before payouts can continue.';
//     }

//     if (payoutEnabled) {
//       return 'Your account is ready to receive payouts.';
//     }

//     if (!detailsSubmitted) {
//       return 'Complete your Stripe onboarding to receive your earnings.';
//     }

//     return 'Your payout account is being reviewed by Stripe.';
//   };


//   const getStatusColor = () => {

//     if (disabledReason || pastDue.length > 0) {
//       return theme.status.error;
//     }

//     if (payoutEnabled) {
//       return theme.status.success;
//     }

//     return theme.status.warning;
//   };


//   const getStatusBackground = () => {

//     if (disabledReason || pastDue.length > 0) {
//       return `${theme.status.error}18`;
//     }

//     if (payoutEnabled) {
//       return `${theme.status.success}18`;
//     }

//     return `${theme.status.warning}18`;
//   };


//   // --------------------------------------------------
//   // CREATE STRIPE ACCOUNT
//   // --------------------------------------------------

//   const createStripeAccount = async () => {

//     try {

//       setOpeningStripe(true);

//       /*
//        * The backend gets the authenticated cleaner's
//        * email and name directly from MongoDB.
//        *
//        * No identity information is sent here.
//        */

//       const response =
//         await userService.createStripeConnectAccount();

//       const data = getResponseData(response);

//       if (!data?.account_id) {
//         throw new Error(
//           'Stripe account creation did not return an account ID.'
//         );
//       }

//       setHasStripeAccount(true);

//       /*
//        * Account creation is only the first step.
//        * We now generate the Stripe onboarding URL.
//        */

//       const onboardingResponse =
//         await userService.createStripeOnboardingLink();

//       const onboardingData =
//         getResponseData(onboardingResponse);

//       const url =
//         onboardingData?.url;

//       if (!url) {
//         throw new Error(
//           'Stripe onboarding URL was not returned.'
//         );
//       }

//       await openStripeUrl(url);

//     } catch (error) {

//       console.error(
//         'Stripe account creation error:',
//         error
//       );

//       Alert.alert(
//         'Stripe Setup Error',
//         getErrorDetail(error) ||
//         'We could not start your Stripe account setup. Please try again.'
//       );

//     } finally {

//       setOpeningStripe(false);

//     }
//   };


//   // --------------------------------------------------
//   // CONTINUE STRIPE ONBOARDING
//   // --------------------------------------------------

//   const continueStripeOnboarding = async () => {

//     try {

//       setOpeningStripe(true);

//       const response =
//         await userService.createStripeOnboardingLink();

//       const data = getResponseData(response);

//       await openStripeUrl(data?.url);

//     } catch (error) {

//       console.error(
//         'Stripe onboarding error:',
//         error
//       );

//       Alert.alert(
//         'Unable to Continue Setup',
//         getErrorDetail(error) ||
//         'We could not open your Stripe onboarding page. Please try again.'
//       );

//     } finally {

//       setOpeningStripe(false);

//     }
//   };


//   // --------------------------------------------------
//   // STRIPE EXPRESS DASHBOARD
//   // --------------------------------------------------

//   const handleChangeBankAccount = async () => {

//     try {

//       setOpeningStripe(true);

//       const response =
//         await userService.createExpressDashboardLink();

//       const data = getResponseData(response);

//       await openStripeUrl(data?.url);

//     } catch (error) {

//       console.error(
//         'Stripe dashboard error:',
//         error
//       );

//       Alert.alert(
//         'Unable to Open Stripe',
//         getErrorDetail(error) ||
//         'We could not open your Stripe payout account. Please try again.'
//       );

//     } finally {

//       setOpeningStripe(false);

//     }
//   };


//   const handleReviewStripeAccount = async () => {

//     if (!detailsSubmitted || pastDue.length > 0) {

//       await continueStripeOnboarding();

//       return;
//     }

//     await handleChangeBankAccount();

//   };


//   // --------------------------------------------------
//   // PAYOUT SCHEDULE
//   // --------------------------------------------------

//   const handlePayoutSchedule = () => {

//     Alert.alert(
//       'Payout Schedule',

//       `Your Stripe payout schedule is currently ${formatPayoutInterval(
//         payoutSchedule?.interval
//       ).toLowerCase()}.`,

//       [
//         {
//           text: 'Open Stripe',
//           onPress: handleChangeBankAccount,
//         },

//         {
//           text: 'Cancel',
//           style: 'cancel',
//         },
//       ]
//     );

//   };


//   // --------------------------------------------------
//   // LOADING SCREEN
//   // --------------------------------------------------

//   if (loading) {

//     return (

//       <SafeAreaView style={styles.safeArea}>

//         <View style={styles.loading}>

//           <ActivityIndicator
//             size="large"
//             color={theme.brand.primary}
//           />

//           <AppText style={styles.loadingText}>
//             Loading payout settings...
//           </AppText>

//         </View>

//       </SafeAreaView>

//     );

//   }

//   const renderLoadError = () => (

//     <View style={styles.errorCard}>
  
//       <MaterialCommunityIcons
//         name="cloud-alert-outline"
//         size={38}
//         color={theme.status.warning}
//       />
  
//       <AppText style={styles.errorTitle}>
//         Unable to Load Payout Information
//       </AppText>
  
//       <AppText style={styles.errorDescription}>
//         We couldn't retrieve your payout details
//         right now. Your payout information is safe.
//         Please try again.
//       </AppText>
  
//       <TouchableOpacity
//         style={styles.primaryButton}
//         onPress={() => fetchPayoutSettings()}
//       >
  
//         <MaterialCommunityIcons
//           name="refresh"
//           size={20}
//           color="#FFFFFF"
//         />
  
//         <AppText style={styles.primaryButtonText}>
//           Try Again
//         </AppText>
  
//       </TouchableOpacity>
  
//     </View>
  
//   );

//   // --------------------------------------------------
//   // HEADER
//   // --------------------------------------------------

//   const renderHeader = () => (

//     <View style={styles.header}>

//       <TouchableOpacity
//         style={styles.backButton}
//         onPress={() => navigation.goBack()}
//       >

//         <MaterialCommunityIcons
//           name="arrow-left"
//           size={24}
//           color={theme.icon.default}
//         />

//       </TouchableOpacity>


//       <View style={styles.flex}>

//         <AppText style={styles.title}>
//           Payout Settings
//         </AppText>

//         <AppText style={styles.subtitle}>
//           Manage how you receive your earnings
//         </AppText>

//       </View>

//     </View>

//   );


//   // --------------------------------------------------
//   // FIRST-TIME STRIPE CONNECTION
//   // --------------------------------------------------

//   const renderStripeConnection = () => (

//     <>

//       <View style={styles.introCard}>

//         <View style={styles.introIcon}>

//           <MaterialCommunityIcons
//             name="wallet-outline"
//             size={42}
//             color={theme.brand.primary}
//           />

//         </View>


//         <AppText style={styles.introTitle}>
//           Your earnings are waiting for you!
//         </AppText>


//         <AppText style={styles.introDescription}>
//           Connect your Stripe account to receive
//           payments for completed cleaning jobs.
//           Stripe securely manages your banking
//           information and payouts.
//         </AppText>


//         <View style={styles.requirementsBox}>

//           <AppText style={styles.requirementsTitle}>
//             What you may need
//           </AppText>


//           <VerificationRow
//             label="Personal information"
//             completed={false}
//             theme={theme}
//           />


//           <VerificationRow
//             label="Bank account details"
//             completed={false}
//             theme={theme}
//           />


//           <VerificationRow
//             label="Identity verification, if requested"
//             completed={false}
//             theme={theme}
//           />

//         </View>


//         <TouchableOpacity
//           style={[
//             styles.primaryButton,
//             openingStripe && styles.disabledButton,
//           ]}
//           onPress={createStripeAccount}
//           disabled={openingStripe}
//         >

//           {openingStripe ? (

//             <ActivityIndicator
//               color="#FFFFFF"
//               size="small"
//             />

//           ) : (

//             <>

//               <MaterialCommunityIcons
//                 name="bank-plus"
//                 size={21}
//                 color="#FFFFFF"
//               />

//               <AppText style={styles.primaryButtonText}>
//                 Connect Stripe Account
//               </AppText>

//             </>

//           )}

//         </TouchableOpacity>


//         <View style={styles.poweredByStripe}>

//           <MaterialCommunityIcons
//             name="shield-check"
//             size={17}
//             color={theme.status.success}
//           />

//           <AppText style={styles.poweredByText}>
//             Securely powered by Stripe
//           </AppText>

//         </View>

//       </View>


//       <View style={styles.securityBox}>

//         <MaterialCommunityIcons
//           name="shield-lock-outline"
//           size={24}
//           color={theme.brand.primary}
//         />

//         <AppText style={styles.securityText}>
//           Your banking and identity information
//           is collected securely through Stripe.
//           Freshsweeper does not store your complete
//           bank account or routing information.
//         </AppText>

//       </View>

//     </>

//   );


//   // --------------------------------------------------
//   // CONNECTED STRIPE ACCOUNT
//   // --------------------------------------------------

//   const renderConnectedAccount = () => {

//     const statusColor = getStatusColor();

//     const statusBackground = getStatusBackground();


//     return (

//       <>

//         {/* STATUS */}

//         <View
//           style={[
//             styles.statusCard,
//             {
//               backgroundColor: statusBackground,
//             },
//           ]}
//         >

//           <MaterialCommunityIcons
//             name={
//               payoutEnabled
//                 ? 'check-circle'
//                 : pastDue.length > 0 || disabledReason
//                   ? 'alert-circle'
//                   : 'clock-outline'
//             }
//             size={28}
//             color={statusColor}
//           />


//           <View style={styles.flex}>

//             <AppText style={styles.statusTitle}>
//               {getStatusTitle()}
//             </AppText>

//             <AppText style={styles.statusSubtitle}>
//               {getStatusSubtitle()}
//             </AppText>

//           </View>

//         </View>


//         {/* ACTION REQUIRED */}

//         {(pastDue.length > 0 || disabledReason) && (

//           <View style={styles.actionRequiredCard}>

//             <MaterialCommunityIcons
//               name="alert-circle-outline"
//               size={23}
//               color={theme.status.error}
//             />

//             <View style={styles.flex}>

//               <AppText style={styles.actionRequiredTitle}>
//                 Additional Information Required
//               </AppText>

//               <AppText style={styles.actionRequiredText}>
//                 Please review your Stripe account and
//                 provide any outstanding information.
//               </AppText>

//             </View>

//           </View>

//         )}


//         {/* INCOMPLETE ONBOARDING */}

//         {!detailsSubmitted && (

//           <View style={styles.section}>

//             <TouchableOpacity
//               style={[
//                 styles.primaryButton,
//                 openingStripe && styles.disabledButton,
//               ]}
//               onPress={continueStripeOnboarding}
//               disabled={openingStripe}
//             >

//               {openingStripe ? (

//                 <ActivityIndicator
//                   color="#FFFFFF"
//                   size="small"
//                 />

//               ) : (

//                 <>

//                   <MaterialCommunityIcons
//                     name="arrow-right-circle"
//                     size={21}
//                     color="#FFFFFF"
//                   />

//                   <AppText style={styles.primaryButtonText}>
//                     Continue Stripe Setup
//                   </AppText>

//                 </>

//               )}

//             </TouchableOpacity>

//           </View>

//         )}


//         {/* CONNECTED BANK ACCOUNT */}

//         <View style={styles.section}>

//           <AppText style={styles.sectionTitle}>
//             Connected Bank Account
//           </AppText>


//           <View style={styles.card}>

//             <View style={styles.accountRow}>

//               <View style={styles.bankIcon}>

//                 <MaterialCommunityIcons
//                   name="bank"
//                   size={27}
//                   color={theme.brand.primary}
//                 />

//               </View>


//               <View style={styles.flex}>

//                 <AppText style={styles.cardTitle}>
//                   {bankAccount?.bankName || 'Bank Account'}
//                 </AppText>

//                 <AppText style={styles.cardSubtitle}>
//                   {bankAccount?.last4
//                     ? `•••• ${bankAccount.last4}`
//                     : 'No payout account connected'}
//                 </AppText>


//                 {bankAccount?.status && (

//                   <View style={styles.bankStatusRow}>

//                     <MaterialCommunityIcons
//                       name={
//                         bankAccount.status === 'verified'
//                           ? 'check-circle'
//                           : 'information-outline'
//                       }
//                       size={15}
//                       color={
//                         bankAccount.status === 'verified'
//                           ? theme.status.success
//                           : theme.status.warning
//                       }
//                     />

//                     <AppText
//                       style={[
//                         styles.bankStatusText,
//                         {
//                           color:
//                             bankAccount.status === 'verified'
//                               ? theme.status.success
//                               : theme.status.warning,
//                         },
//                       ]}
//                     >
//                       {bankAccount.status === 'verified'
//                         ? 'Verified'
//                         : bankAccount.status}
//                     </AppText>

//                   </View>

//                 )}

//               </View>


//               <MaterialCommunityIcons
//                 name="chevron-right"
//                 size={25}
//                 color={theme.icon.muted}
//               />

//             </View>


//             <TouchableOpacity
//               style={[
//                 styles.outlineButton,
//                 openingStripe && styles.disabledButton,
//               ]}
//               onPress={handleChangeBankAccount}
//               disabled={openingStripe}
//             >

//               {openingStripe ? (

//                 <ActivityIndicator
//                   size="small"
//                   color={theme.brand.primary}
//                 />

//               ) : (

//                 <AppText style={styles.outlineButtonText}>
//                   Change Bank Account
//                 </AppText>

//               )}

//             </TouchableOpacity>

//           </View>

//         </View>


//         {/* VERIFICATION */}

//         <View style={styles.section}>

//           <AppText style={styles.sectionTitle}>
//             Verification
//           </AppText>


//           <View style={styles.card}>

//             <VerificationRow
//               label="Identity information"
//               completed={detailsSubmitted}
//               theme={theme}
//             />


//             <VerificationRow
//               label="Bank account"
//               completed={bankAccount?.status === 'verified'}
//               theme={theme}
//             />


//             <VerificationRow
//               label="Payout capability"
//               completed={payoutEnabled}
//               theme={theme}
//             />


//             <TouchableOpacity
//               style={[
//                 styles.outlineButton,
//                 openingStripe && styles.disabledButton,
//               ]}
//               onPress={handleReviewStripeAccount}
//               disabled={openingStripe}
//             >

//               <AppText style={styles.outlineButtonText}>
//                 Review Stripe Account
//               </AppText>

//             </TouchableOpacity>

//           </View>

//         </View>


//         {/* PAYOUT SCHEDULE */}

//         <View style={styles.section}>

//           <AppText style={styles.sectionTitle}>
//             Payout Schedule
//           </AppText>


//           <TouchableOpacity
//             style={styles.settingCard}
//             onPress={handlePayoutSchedule}
//           >

//             <View style={styles.settingIcon}>

//               <MaterialCommunityIcons
//                 name="calendar-clock"
//                 size={24}
//                 color={theme.brand.primary}
//               />

//             </View>


//             <View style={styles.flex}>

//               <AppText style={styles.cardTitle}>
//                 Payout Frequency
//               </AppText>

//               <AppText style={styles.cardSubtitle}>

//                 {formatPayoutInterval(
//                   payoutSchedule?.interval
//                 )}

//                 {payoutSchedule?.delayDays !== undefined &&
//                   payoutSchedule?.delayDays !== null &&
//                   ` • ${payoutSchedule.delayDays}-day delay`}

//               </AppText>

//             </View>


//             <MaterialCommunityIcons
//               name="chevron-right"
//               size={25}
//               color={theme.icon.muted}
//             />

//           </TouchableOpacity>

//         </View>


//         {/* CURRENCY */}

//         <View style={styles.section}>

//           <AppText style={styles.sectionTitle}>
//             Currency
//           </AppText>


//           <View style={styles.settingCard}>

//             <View style={styles.settingIcon}>

//               <MaterialCommunityIcons
//                 name="currency-usd"
//                 size={24}
//                 color={theme.brand.primary}
//               />

//             </View>


//             <View style={styles.flex}>

//               <AppText style={styles.cardTitle}>
//                 Payout Currency
//               </AppText>

//               <AppText style={styles.cardSubtitle}>
//                 {currency}
//               </AppText>

//             </View>

//           </View>

//         </View>


//         {/* STRIPE ACCOUNT STATUS */}

//         <View style={styles.section}>

//           <AppText style={styles.sectionTitle}>
//             Stripe Account
//           </AppText>


//           <View style={styles.settingCard}>

//             <View style={styles.settingIcon}>

//               <MaterialCommunityIcons
//                 name="shield-check"
//                 size={24}
//                 color={
//                   payoutEnabled
//                     ? theme.status.success
//                     : theme.status.warning
//                 }
//               />

//             </View>


//             <View style={styles.flex}>

//               <AppText style={styles.cardTitle}>
//                 Account Status
//               </AppText>

//               <AppText
//                 style={[
//                   styles.cardSubtitle,
//                   {
//                     textTransform: 'capitalize',
//                   },
//                 ]}
//               >
//                 {accountStatus.replace(/_/g, ' ')}
//               </AppText>

//             </View>

//           </View>

//         </View>


//         {/* SECURITY */}

//         <View style={styles.securityBox}>

//           <MaterialCommunityIcons
//             name="shield-check-outline"
//             size={24}
//             color={theme.brand.primary}
//           />

//           <AppText style={styles.securityText}>
//             Your payout information is securely
//             managed through Stripe. Freshsweeper
//             does not display your complete bank
//             account or routing information.
//           </AppText>

//         </View>

//       </>

//     );

//   };


//   // --------------------------------------------------
//   // MAIN RENDER
//   // --------------------------------------------------

//   return (

//     <SafeAreaView style={styles.safeArea}>

//       <ScrollView
//         contentContainerStyle={styles.container}
//         showsVerticalScrollIndicator={false}
//       >

//         {renderHeader()}


//         {hasStripeAccount
//           ? renderConnectedAccount()
//           : renderStripeConnection()}

//       </ScrollView>

//     </SafeAreaView>

//   );

// };


// // --------------------------------------------------
// // VERIFICATION ROW
// // --------------------------------------------------

// const VerificationRow = ({
//   label,
//   completed,
//   theme,
// }) => {

//   const styles = createStyles(theme);

//   return (

//     <View style={styles.verificationRow}>

//       <MaterialCommunityIcons
//         name={
//           completed
//             ? 'check-circle'
//             : 'clock-outline'
//         }
//         size={21}
//         color={
//           completed
//             ? theme.status.success
//             : theme.status.warning
//         }
//       />


//       <AppText
//         style={[
//           styles.verificationText,
//           {
//             color: completed
//               ? theme.text.primary
//               : theme.text.secondary,
//           },
//         ]}
//       >
//         {label}
//       </AppText>

//     </View>

//   );

// };


// // --------------------------------------------------
// // STYLES
// // --------------------------------------------------

// const createStyles = (theme) =>

//   StyleSheet.create({

//     safeArea: {
//       flex: 1,
//       backgroundColor: theme.background.default,
//     },

//     container: {
//       padding: 20,
//       paddingBottom: 40,
//     },

//     loading: {
//       flex: 1,
//       justifyContent: 'center',
//       alignItems: 'center',
//       backgroundColor: theme.background.default,
//     },

//     loadingText: {
//       marginTop: 12,
//       color: theme.text.secondary,
//       fontSize: 14,
//     },

//     header: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       marginBottom: 25,
//     },

//     backButton: {
//       width: 42,
//       height: 42,
//       borderRadius: 21,
//       backgroundColor: theme.surface.elevated,
//       justifyContent: 'center',
//       alignItems: 'center',
//       marginRight: 14,
//       borderWidth: 1,
//       borderColor: theme.border.default,
//     },

//     flex: {
//       flex: 1,
//     },

//     title: {
//       fontSize: 26,
//       fontWeight: '700',
//       color: theme.text.primary,
//       lineHeight: 34,
//     },

//     subtitle: {
//       marginTop: 4,
//       color: theme.text.secondary,
//       fontSize: 14,
//     },

//     introCard: {
//       backgroundColor: theme.card.background,
//       borderRadius: 20,
//       padding: 22,
//       borderWidth: 1,
//       borderColor: theme.card.border,
//       alignItems: 'center',
//       marginBottom: 24,
//     },

//     introIcon: {
//       width: 85,
//       height: 85,
//       borderRadius: 25,
//       backgroundColor: theme.surface.selected,
//       justifyContent: 'center',
//       alignItems: 'center',
//       marginBottom: 18,
//     },

//     introTitle: {
//       fontSize: 21,
//       fontWeight: '700',
//       color: theme.text.primary,
//       textAlign: 'center',
//       marginBottom: 12,
//     },

//     introDescription: {
//       fontSize: 14,
//       lineHeight: 21,
//       color: theme.text.secondary,
//       textAlign: 'center',
//       marginBottom: 22,
//     },

//     requirementsBox: {
//       width: '100%',
//       backgroundColor: theme.surface.selected,
//       borderRadius: 15,
//       padding: 15,
//       marginBottom: 22,
//     },

//     requirementsTitle: {
//       fontSize: 15,
//       fontWeight: '700',
//       color: theme.text.primary,
//       marginBottom: 8,
//     },

//     primaryButton: {
//       width: '100%',
//       minHeight: 52,
//       backgroundColor: theme.brand.primary,
//       borderRadius: 13,
//       paddingVertical: 14,
//       paddingHorizontal: 18,
//       flexDirection: 'row',
//       alignItems: 'center',
//       justifyContent: 'center',
//       gap: 10,
//     },

//     primaryButtonText: {
//       color: '#FFFFFF',
//       fontSize: 15,
//       fontWeight: '700',
//     },

//     poweredByStripe: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       marginTop: 17,
//       gap: 7,
//     },

//     poweredByText: {
//       fontSize: 12,
//       color: theme.text.secondary,
//     },

//     statusCard: {
//       borderRadius: 17,
//       padding: 17,
//       flexDirection: 'row',
//       alignItems: 'center',
//       marginBottom: 25,
//       gap: 12,
//     },

//     statusTitle: {
//       fontSize: 16,
//       fontWeight: '700',
//       color: theme.text.primary,
//     },

//     statusSubtitle: {
//       marginTop: 4,
//       color: theme.text.secondary,
//       fontSize: 13,
//       lineHeight: 18,
//     },

//     actionRequiredCard: {
//       backgroundColor: `${theme.status.error}12`,
//       borderRadius: 15,
//       borderWidth: 1,
//       borderColor: `${theme.status.error}40`,
//       padding: 15,
//       flexDirection: 'row',
//       alignItems: 'center',
//       gap: 10,
//       marginBottom: 22,
//     },

//     actionRequiredTitle: {
//       fontSize: 14,
//       fontWeight: '700',
//       color: theme.text.primary,
//     },

//     actionRequiredText: {
//       fontSize: 13,
//       lineHeight: 19,
//       color: theme.text.secondary,
//       marginTop: 4,
//     },

//     section: {
//       marginBottom: 24,
//     },

//     sectionTitle: {
//       fontSize: 19,
//       fontWeight: '700',
//       marginBottom: 12,
//       color: theme.text.primary,
//     },

//     card: {
//       backgroundColor: theme.card.background,
//       borderRadius: 18,
//       padding: 18,
//       borderWidth: 1,
//       borderColor: theme.card.border,
//     },

//     accountRow: {
//       flexDirection: 'row',
//       alignItems: 'center',
//     },

//     bankIcon: {
//       width: 50,
//       height: 50,
//       borderRadius: 15,
//       backgroundColor: theme.surface.selected,
//       justifyContent: 'center',
//       alignItems: 'center',
//       marginRight: 13,
//     },

//     cardTitle: {
//       fontSize: 16,
//       fontWeight: '700',
//       color: theme.text.primary,
//     },

//     cardSubtitle: {
//       marginTop: 5,
//       fontSize: 13,
//       color: theme.text.secondary,
//     },

//     bankStatusRow: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       marginTop: 6,
//       gap: 5,
//     },

//     bankStatusText: {
//       fontSize: 12,
//       fontWeight: '600',
//       textTransform: 'capitalize',
//     },

//     outlineButton: {
//       marginTop: 18,
//       borderWidth: 1,
//       borderColor: theme.brand.primary,
//       borderRadius: 12,
//       paddingVertical: 13,
//       alignItems: 'center',
//       justifyContent: 'center',
//       minHeight: 46,
//     },

//     disabledButton: {
//       opacity: 0.6,
//     },

//     outlineButtonText: {
//       color: theme.brand.primary,
//       fontWeight: '700',
//     },

//     settingCard: {
//       backgroundColor: theme.card.background,
//       borderRadius: 17,
//       padding: 17,
//       flexDirection: 'row',
//       alignItems: 'center',
//       borderWidth: 1,
//       borderColor: theme.card.border,
//     },

//     settingIcon: {
//       width: 46,
//       height: 46,
//       borderRadius: 14,
//       backgroundColor: theme.surface.selected,
//       justifyContent: 'center',
//       alignItems: 'center',
//       marginRight: 13,
//     },

//     verificationRow: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       paddingVertical: 10,
//       gap: 10,
//     },

//     verificationText: {
//       fontSize: 14,
//       fontWeight: '600',
//     },

//     securityBox: {
//       backgroundColor: theme.surface.selected,
//       borderRadius: 15,
//       padding: 15,
//       flexDirection: 'row',
//       gap: 10,
//       borderWidth: 1,
//       borderColor: theme.border.default,
//     },

//     securityText: {
//       flex: 1,
//       color: theme.text.secondary,
//       fontSize: 13,
//       lineHeight: 19,
//     },

//     errorCard: {
//       backgroundColor: theme.card.background,
//       borderRadius: 18,
//       padding: 25,
//       alignItems: 'center',
//       borderWidth: 1,
//       borderColor: theme.card.border,
//       marginTop: 20,
//     },
    
//     errorTitle: {
//       fontSize: 17,
//       fontWeight: '700',
//       color: theme.text.primary,
//       marginTop: 15,
//       textAlign: 'center',
//     },
    
//     errorDescription: {
//       fontSize: 14,
//       lineHeight: 21,
//       color: theme.text.secondary,
//       textAlign: 'center',
//       marginTop: 10,
//       marginBottom: 20,
//     },

//   });


// export default PayoutSettings;




// import React, {
//   useCallback,
//   useState,
// } from 'react';

// import {
//   View,
//   StyleSheet,
//   SafeAreaView,
//   ScrollView,
//   TouchableOpacity,
//   ActivityIndicator,
//   Alert,
//   Linking,
// } from 'react-native';

// import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

// import {
//   useFocusEffect,
//   useNavigation,
// } from '@react-navigation/native';

// import userService from '../../../services/connection/userService';

// import { useTheme } from '../../../theme';
// import AppText from '../../../ui/AppText';

// const PayoutSettings = () => {
//   const navigation = useNavigation();
//   const { theme, isDark } = useTheme();

//   const styles = createStyles(theme);

//   const [loading, setLoading] = useState(true);
//   const [openingStripe, setOpeningStripe] = useState(false);
//   const [payoutData, setPayoutData] = useState(null);

//   const fetchPayoutSettings = async () => {
//     try {
//       setLoading(true);

//       const response =
//         await userService.getCleanerPayoutSettings();

//       const data =
//         response?.data || response || {};

//       setPayoutData(data);
//     } catch (error) {
//       console.error(
//         'Error fetching payout settings:',
//         error
//       );

//       setPayoutData({});
//     } finally {
//       setLoading(false);
//     }
//   };

//   useFocusEffect(
//     useCallback(() => {
//       fetchPayoutSettings();
//     }, [])
//   );

//   /*
//    * Backend response:
//    *
//    * {
//    *   success: true,
//    *   account: {...},
//    *   status: {
//    *      status: "verified",
//    *      detailsSubmitted: true,
//    *      payoutsEnabled: true,
//    *      chargesEnabled: true,
//    *      currentlyDue: [],
//    *      pastDue: [],
//    *      eventuallyDue: [],
//    *      disabledReason: null
//    *   },
//    *   bankAccount: {
//    *      bankName: "...",
//    *      last4: "1113",
//    *      currency: "usd",
//    *      country: "US",
//    *      status: "verified"
//    *   },
//    *   payoutSchedule: {
//    *      interval: "daily",
//    *      delayDays: 2
//    *   },
//    *   currency: "usd"
//    * }
//    */

//   const connectStatus =
//     payoutData?.status || {};

//   const bankAccount =
//     payoutData?.bankAccount || {};

//   const payoutSchedule =
//     payoutData?.payoutSchedule || {};

//   const payoutEnabled =
//     connectStatus?.payoutsEnabled === true;

//   const chargesEnabled =
//     connectStatus?.chargesEnabled === true;

//   const detailsSubmitted =
//     connectStatus?.detailsSubmitted === true;

//   const accountStatus =
//     connectStatus?.status || 'not_started';

//   const currentlyDue =
//     connectStatus?.currentlyDue || [];

//   const pastDue =
//     connectStatus?.pastDue || [];

//   const disabledReason =
//     connectStatus?.disabledReason;

//   const currency =
//     (
//       payoutData?.currency ||
//       bankAccount?.currency ||
//       'usd'
//     ).toUpperCase();

//   const formatPayoutInterval = (
//     interval
//   ) => {
//     if (!interval) {
//       return 'Not configured';
//     }

//     switch (interval.toLowerCase()) {
//       case 'daily':
//         return 'Daily';

//       case 'weekly':
//         return 'Weekly';

//       case 'monthly':
//         return 'Monthly';

//       case 'manual':
//         return 'Manual';

//       default:
//         return (
//           interval.charAt(0).toUpperCase() +
//           interval.slice(1)
//         );
//     }
//   };

//   const getStatusTitle = () => {
//     if (payoutEnabled) {
//       return 'Payouts Enabled';
//     }

//     if (pastDue.length > 0) {
//       return 'Action Required';
//     }

//     if (disabledReason) {
//       return 'Payouts Restricted';
//     }

//     if (!detailsSubmitted) {
//       return 'Payout Setup Required';
//     }

//     return 'Payouts Pending';
//   };

//   const getStatusSubtitle = () => {
//     if (payoutEnabled) {
//       return 'Your account is ready to receive payouts.';
//     }

//     if (pastDue.length > 0) {
//       return 'Stripe requires additional information before payouts can continue.';
//     }

//     if (disabledReason) {
//       return 'Your Stripe payout account currently has a restriction.';
//     }

//     if (!detailsSubmitted) {
//       return 'Complete your Stripe payout account setup.';
//     }

//     return 'Your payout account is being reviewed.';
//   };

//   const getStatusColor = () => {
//     if (payoutEnabled) {
//       return theme.status.success;
//     }

//     if (
//       pastDue.length > 0 ||
//       disabledReason
//     ) {
//       return theme.status.error;
//     }

//     return theme.status.warning;
//   };

//   const getStatusBackground = () => {
//     if (payoutEnabled) {
//       return `${theme.status.success}18`;
//     }

//     if (
//       pastDue.length > 0 ||
//       disabledReason
//     ) {
//       return `${theme.status.error}18`;
//     }

//     return `${theme.status.warning}18`;
//   };

//   const handleChangeBankAccount = async () => {
//     try {
//       setOpeningStripe(true);

//       const response =
//         await userService.createExpressDashboardLink();

//       const url =
//         response?.data?.url ||
//         response?.url;

//       if (!url) {
//         throw new Error(
//           'Stripe dashboard URL was not returned'
//         );
//       }

//       const supported =
//         await Linking.canOpenURL(url);

//       if (!supported) {
//         throw new Error(
//           'Unable to open Stripe dashboard'
//         );
//       }

//       await Linking.openURL(url);
//     } catch (error) {
//       console.error(
//         'Stripe Express dashboard error:',
//         error
//       );

//       Alert.alert(
//         'Unable to Open Stripe',
//         'We could not open your Stripe payout account. Please try again.'
//       );
//     } finally {
//       setOpeningStripe(false);
//     }
//   };

//   const handleReviewStripeAccount =
//     async () => {
//       await handleChangeBankAccount();
//     };

//   const handlePayoutSchedule = () => {
//     Alert.alert(
//       'Payout Schedule',
//       `Your Stripe payout schedule is currently ${formatPayoutInterval(
//         payoutSchedule?.interval
//       ).toLowerCase()}.`,
//       [
//         {
//           text: 'Open Stripe',
//           onPress:
//             handleChangeBankAccount,
//         },
//         {
//           text: 'Cancel',
//           style: 'cancel',
//         },
//       ]
//     );
//   };

//   if (loading) {
//     return (
//       <SafeAreaView style={styles.safeArea}>
//         <View style={styles.loading}>
//           <ActivityIndicator
//             size="large"
//             color={theme.brand.primary}
//           />

//           <AppText style={styles.loadingText}>
//             Loading payout settings...
//           </AppText>
//         </View>
//       </SafeAreaView>
//     );
//   }

//   const statusColor =
//     getStatusColor();

//   const statusBackground =
//     getStatusBackground();

//   return (
//     <SafeAreaView style={styles.safeArea}>
//       <ScrollView
//         contentContainerStyle={
//           styles.container
//         }
//         showsVerticalScrollIndicator={false}
//       >

//         {/* HEADER */}

//         <View style={styles.header}>
//           <TouchableOpacity
//             style={styles.backButton}
//             onPress={() =>
//               navigation.goBack()
//             }
//           >
//             <MaterialCommunityIcons
//               name="arrow-left"
//               size={24}
//               color={theme.icon.default}
//             />
//           </TouchableOpacity>

//           <View style={styles.flex}>
//             <AppText style={styles.title}>
//               Payout Settings
//             </AppText>

//             <AppText style={styles.subtitle}>
//               Manage how you receive your earnings
//             </AppText>
//           </View>
//         </View>


//         {/* STATUS */}

//         <View
//           style={[
//             styles.statusCard,
//             {
//               backgroundColor:
//                 statusBackground,
//             },
//           ]}
//         >
//           <MaterialCommunityIcons
//             name={
//               payoutEnabled
//                 ? 'check-circle'
//                 : pastDue.length > 0 ||
//                   disabledReason
//                   ? 'alert-circle'
//                   : 'clock-outline'
//             }
//             size={28}
//             color={statusColor}
//           />

//           <View style={styles.flex}>
//             <AppText style={styles.statusTitle}>
//               {getStatusTitle()}
//             </AppText>

//             <AppText style={styles.statusSubtitle}>
//               {getStatusSubtitle()}
//             </AppText>
//           </View>
//         </View>


//         {/* CONNECTED BANK ACCOUNT */}

//         <View style={styles.section}>
//           <AppText style={styles.sectionTitle}>
//             Connected Bank Account
//           </AppText>

//           <View style={styles.card}>

//             <View style={styles.accountRow}>

//               <View style={styles.bankIcon}>
//                 <MaterialCommunityIcons
//                   name="bank"
//                   size={27}
//                   color={theme.brand.primary}
//                 />
//               </View>

//               <View style={styles.flex}>

//                 <AppText style={styles.cardTitle}>
//                   {bankAccount?.bankName ||
//                     'Bank Account'}
//                 </AppText>

//                 <AppText style={styles.cardSubtitle}>
//                   {bankAccount?.last4
//                     ? `•••• ${bankAccount.last4}`
//                     : 'No payout account connected'}
//                 </AppText>

//                 {bankAccount?.status && (
//                   <View
//                     style={
//                       styles.bankStatusRow
//                     }
//                   >
//                     <MaterialCommunityIcons
//                       name={
//                         bankAccount.status ===
//                         'verified'
//                           ? 'check-circle'
//                           : 'information-outline'
//                       }
//                       size={15}
//                       color={
//                         bankAccount.status ===
//                         'verified'
//                           ? theme.status.success
//                           : theme.status.warning
//                       }
//                     />

//                     <AppText
//                       style={[
//                         styles.bankStatusText,
//                         {
//                           color:
//                             bankAccount.status ===
//                             'verified'
//                               ? theme.status.success
//                               : theme.status.warning,
//                         },
//                       ]}
//                     >
//                       {bankAccount.status ===
//                       'verified'
//                         ? 'Verified'
//                         : bankAccount.status}
//                     </AppText>
//                   </View>
//                 )}

//               </View>

//               <MaterialCommunityIcons
//                 name="chevron-right"
//                 size={25}
//                 color={theme.icon.muted}
//               />

//             </View>


//             <TouchableOpacity
//               style={[
//                 styles.outlineButton,
//                 openingStripe &&
//                   styles.disabledButton,
//               ]}
//               onPress={
//                 handleChangeBankAccount
//               }
//               disabled={openingStripe}
//             >
//               {openingStripe ? (
//                 <ActivityIndicator
//                   size="small"
//                   color={theme.brand.primary}
//                 />
//               ) : (
//                 <AppText
//                   style={
//                     styles.outlineButtonText
//                   }
//                 >
//                   Change Bank Account
//                 </AppText>
//               )}
//             </TouchableOpacity>

//           </View>
//         </View>


//         {/* VERIFICATION */}

//         <View style={styles.section}>
//           <AppText style={styles.sectionTitle}>
//             Verification
//           </AppText>

//           <View style={styles.card}>

//             <VerificationRow
//               label="Identity information"
//               completed={detailsSubmitted}
//               theme={theme}
//             />

//             <VerificationRow
//               label="Bank account"
//               completed={
//                 bankAccount?.status ===
//                 'verified'
//               }
//               theme={theme}
//             />

//             <VerificationRow
//               label="Payout capability"
//               completed={payoutEnabled}
//               theme={theme}
//             />

//             <TouchableOpacity
//               style={styles.outlineButton}
//               onPress={
//                 handleReviewStripeAccount
//               }
//               disabled={openingStripe}
//             >
//               <AppText
//                 style={
//                   styles.outlineButtonText
//                 }
//               >
//                 Review Stripe Account
//               </AppText>
//             </TouchableOpacity>

//           </View>
//         </View>


//         {/* PAYOUT SCHEDULE */}

//         <View style={styles.section}>
//           <AppText style={styles.sectionTitle}>
//             Payout Schedule
//           </AppText>

//           <TouchableOpacity
//             style={styles.settingCard}
//             onPress={handlePayoutSchedule}
//           >

//             <View style={styles.settingIcon}>
//               <MaterialCommunityIcons
//                 name="calendar-clock"
//                 size={24}
//                 color={theme.brand.primary}
//               />
//             </View>

//             <View style={styles.flex}>

//               <AppText style={styles.cardTitle}>
//                 Payout Frequency
//               </AppText>

//               <AppText style={styles.cardSubtitle}>
//                 {formatPayoutInterval(
//                   payoutSchedule?.interval
//                 )}

//                 {payoutSchedule?.delayDays !==
//                   undefined &&
//                   payoutSchedule?.delayDays !==
//                     null &&
//                   ` • ${payoutSchedule.delayDays}-day delay`}
//               </AppText>

//             </View>

//             <MaterialCommunityIcons
//               name="chevron-right"
//               size={25}
//               color={theme.icon.muted}
//             />

//           </TouchableOpacity>
//         </View>


//         {/* CURRENCY */}

//         <View style={styles.section}>
//           <AppText style={styles.sectionTitle}>
//             Currency
//           </AppText>

//           <View style={styles.settingCard}>

//             <View style={styles.settingIcon}>
//               <MaterialCommunityIcons
//                 name="currency-usd"
//                 size={24}
//                 color={theme.brand.primary}
//               />
//             </View>

//             <View style={styles.flex}>

//               <AppText style={styles.cardTitle}>
//                 Payout Currency
//               </AppText>

//               <AppText style={styles.cardSubtitle}>
//                 {currency}
//               </AppText>

//             </View>

//           </View>
//         </View>


//         {/* STRIPE ACCOUNT STATUS */}

//         <View style={styles.section}>
//           <AppText style={styles.sectionTitle}>
//             Stripe Account
//           </AppText>

//           <View style={styles.settingCard}>

//             <View style={styles.settingIcon}>
//               <MaterialCommunityIcons
//                 name="shield-check"
//                 size={24}
//                 color={
//                   payoutEnabled
//                     ? theme.status.success
//                     : theme.status.warning
//                 }
//               />
//             </View>

//             <View style={styles.flex}>

//               <AppText style={styles.cardTitle}>
//                 Account Status
//               </AppText>

//               <AppText
//                 style={[
//                   styles.cardSubtitle,
//                   {
//                     textTransform:
//                       'capitalize',
//                   },
//                 ]}
//               >
//                 {accountStatus.replace(
//                   /_/g,
//                   ' '
//                 )}
//               </AppText>

//             </View>

//           </View>
//         </View>


//         {/* SECURITY */}

//         <View style={styles.securityBox}>

//           <MaterialCommunityIcons
//             name="shield-check-outline"
//             size={24}
//             color={theme.brand.primary}
//           />

//           <AppText style={styles.securityText}>
//             Your payout information is securely
//             managed through Stripe. Freshsweeper
//             does not display your complete bank
//             account or routing information.
//           </AppText>

//         </View>

//       </ScrollView>
//     </SafeAreaView>
//   );
// };


// /*
//  * Verification row
//  */

// const VerificationRow = ({
//   label,
//   completed,
//   theme,
// }) => {
//   const styles = createStyles(theme);

//   return (
//     <View style={styles.verificationRow}>

//       <MaterialCommunityIcons
//         name={
//           completed
//             ? 'check-circle'
//             : 'clock-outline'
//         }
//         size={21}
//         color={
//           completed
//             ? theme.status.success
//             : theme.status.warning
//         }
//       />

//       <AppText
//         style={[
//           styles.verificationText,
//           {
//             color: completed
//               ? theme.text.primary
//               : theme.text.secondary,
//           },
//         ]}
//       >
//         {label}
//       </AppText>

//     </View>
//   );
// };


// const createStyles = (theme) =>
//   StyleSheet.create({
//     safeArea: {
//       flex: 1,
//       backgroundColor:
//         theme.background.default,
//     },

//     container: {
//       padding: 20,
//       paddingBottom: 40,
//     },

//     loading: {
//       flex: 1,
//       justifyContent: 'center',
//       alignItems: 'center',
//       backgroundColor:
//         theme.background.default,
//     },

//     loadingText: {
//       marginTop: 12,
//       color: theme.text.secondary,
//       fontSize: 14,
//     },

//     header: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       marginBottom: 25,
//     },

//     backButton: {
//       width: 42,
//       height: 42,
//       borderRadius: 21,
//       backgroundColor:
//         theme.surface.elevated,
//       justifyContent: 'center',
//       alignItems: 'center',
//       marginRight: 14,
//       borderWidth: 1,
//       borderColor:
//         theme.border.default,
//     },

//     title: {
//       fontSize: 26,
//       fontWeight: '700',
//       color: theme.text.primary,
//     },

//     subtitle: {
//       marginTop: 4,
//       color: theme.text.secondary,
//       fontSize: 14,
//     },

//     statusCard: {
//       borderRadius: 17,
//       padding: 17,
//       flexDirection: 'row',
//       alignItems: 'center',
//       marginBottom: 25,
//       gap: 12,
//     },

//     statusTitle: {
//       fontSize: 16,
//       fontWeight: '700',
//       color: theme.text.primary,
//     },

//     statusSubtitle: {
//       marginTop: 4,
//       color: theme.text.secondary,
//       fontSize: 13,
//       lineHeight: 18,
//     },

//     section: {
//       marginBottom: 24,
//     },

//     sectionTitle: {
//       fontSize: 19,
//       fontWeight: '700',
//       marginBottom: 12,
//       color: theme.text.primary,
//     },

//     card: {
//       backgroundColor:
//         theme.card.background,
//       borderRadius: 18,
//       padding: 18,
//       borderWidth: 1,
//       borderColor:
//         theme.card.border,
//     },

//     accountRow: {
//       flexDirection: 'row',
//       alignItems: 'center',
//     },

//     bankIcon: {
//       width: 50,
//       height: 50,
//       borderRadius: 15,
//       backgroundColor:
//         theme.surface.selected,
//       justifyContent: 'center',
//       alignItems: 'center',
//       marginRight: 13,
//     },

//     flex: {
//       flex: 1,
//     },

//     cardTitle: {
//       fontSize: 16,
//       fontWeight: '700',
//       color: theme.text.primary,
//     },

//     cardSubtitle: {
//       marginTop: 5,
//       fontSize: 13,
//       color: theme.text.secondary,
//     },

//     bankStatusRow: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       marginTop: 6,
//       gap: 5,
//     },

//     bankStatusText: {
//       fontSize: 12,
//       fontWeight: '600',
//       textTransform: 'capitalize',
//     },

//     outlineButton: {
//       marginTop: 18,
//       borderWidth: 1,
//       borderColor:
//         theme.brand.primary,
//       borderRadius: 12,
//       paddingVertical: 13,
//       alignItems: 'center',
//       justifyContent: 'center',
//       minHeight: 46,
//     },

//     disabledButton: {
//       opacity: 0.6,
//     },

//     outlineButtonText: {
//       color: theme.brand.primary,
//       fontWeight: '700',
//     },

//     settingCard: {
//       backgroundColor:
//         theme.card.background,
//       borderRadius: 17,
//       padding: 17,
//       flexDirection: 'row',
//       alignItems: 'center',
//       borderWidth: 1,
//       borderColor:
//         theme.card.border,
//     },

//     settingIcon: {
//       width: 46,
//       height: 46,
//       borderRadius: 14,
//       backgroundColor:
//         theme.surface.selected,
//       justifyContent: 'center',
//       alignItems: 'center',
//       marginRight: 13,
//     },

//     verificationRow: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       paddingVertical: 10,
//       gap: 10,
//     },

//     verificationText: {
//       fontSize: 14,
//       fontWeight: '600',
//     },

//     securityBox: {
//       backgroundColor:
//         theme.surface.selected,
//       borderRadius: 15,
//       padding: 15,
//       flexDirection: 'row',
//       gap: 10,
//       borderWidth: 1,
//       borderColor:
//         theme.border.default,
//     },

//     securityText: {
//       flex: 1,
//       color: theme.text.secondary,
//       fontSize: 13,
//       lineHeight: 19,
//     },
//   });

// export default PayoutSettings;



// import React, { useCallback, useState } from 'react';
// import {
//   View,
//   Text,
//   StyleSheet,
//   SafeAreaView,
//   ScrollView,
//   TouchableOpacity,
//   ActivityIndicator,
//   Alert,
// } from 'react-native';

// import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
// import { useFocusEffect, useNavigation } from '@react-navigation/native';


// import userService from '../../../services/connection/userService';
// import COLORS from '../../../constants/colors';
// import { Linking } from 'react-native';
// const PayoutSettings = () => {
//   const navigation = useNavigation();

//   const [loading, setLoading] = useState(true);
//   const [payoutData, setPayoutData] = useState(null);

//   const fetchPayoutSettings = async () => {
//     try {
//       setLoading(true);

//       /*
//        * Backend endpoint:
//        *
//        * GET /api/users/payout-settings/{cleanerId}
//        *
//        * Expected:
//        * {
//        *   stripeAccountId: "...",
//        *   status: "enabled",
//        *   payoutsEnabled: true,
//        *   chargesEnabled: true,
//        *   bankAccount: {
//        *      bankName: "...",
//        *      last4: "1234"
//        *   },
//        *   schedule: "weekly",
//        *   currency: "USD"
//        * }
//        */

//       const response =
//         await userService.getCleanerPayoutSettings();

//       setPayoutData(
//         response?.data || response || {}
//       );
//     } catch (error) {
//       console.error(
//         'Error fetching payout settings:',
//         error
//       );

//       setPayoutData({});
//     } finally {
//       setLoading(false);
//     }
//   };

//   useFocusEffect(
//     useCallback(() => {
//       fetchPayoutSettings();
//     }, [])
//   );

//   const payoutEnabled =
//     payoutData?.payoutsEnabled === true;

//   const bankAccount =
//     payoutData?.bankAccount || {};

//   const payoutSchedule =
//     payoutData?.schedule || 'weekly';

//   const handleUpdatePayoutAccount = () => {
//     navigation.navigate('CleanerPayment');
//   };
  

//   const handleChangeBankAccount = async () => {
//     try {
//       setLoading(true);
  
//       const response =
//         await userService.createExpressDashboardLink();
  
//       const url = response?.data?.url;
  
//       if (!url) {
//         throw new Error(
//           'Stripe dashboard URL was not returned'
//         );
//       }
  
//       await Linking.openURL(url);
  
//     } catch (error) {
//       console.error(
//         'Stripe Express dashboard error:',
//         error
//       );
  
//       Alert.alert(
//         'Unable to Open Stripe',
//         'Please try again.'
//       );
//     } finally {
//       setLoading(false);
//     }
//   };

  

//   const handleChangeSchedule = () => {
//     Alert.alert(
//       'Payout Schedule',
//       'Choose your preferred payout frequency.',
//       [
//         {
//           text: 'Weekly',
//           onPress: () =>
//             updateSchedule('weekly'),
//         },
//         {
//           text: 'Biweekly',
//           onPress: () =>
//             updateSchedule('biweekly'),
//         },
//         {
//           text: 'Cancel',
//           style: 'cancel',
//         },
//       ]
//     );
//   };

//   const updateSchedule = async (schedule) => {
//     try {
//       /*
//        * Backend:
//        *
//        * PUT /api/users/payout-settings
//        *
//        * {
//        *   schedule: "weekly"
//        * }
//        */

//       await userService.updatePayoutSettings({
//         schedule,
//       });

//       setPayoutData((prev) => ({
//         ...prev,
//         schedule,
//       }));

//       Alert.alert(
//         'Updated',
//         'Your payout schedule has been updated.'
//       );
//     } catch (error) {
//       Alert.alert(
//         'Unable to Update',
//         'We could not update your payout schedule.'
//       );
//     }
//   };

//   if (loading) {
//     return (
//       <SafeAreaView style={styles.safeArea}>
//         <View style={styles.loading}>
//           <ActivityIndicator
//             size="large"
//             color={COLORS.primary}
//           />

//           <Text style={styles.loadingText}>
//             Loading payout settings...
//           </Text>
//         </View>
//       </SafeAreaView>
//     );
//   }

//   return (
//     <SafeAreaView style={styles.safeArea}>
//       <ScrollView
//         contentContainerStyle={styles.container}
//       >
//         {/* HEADER */}
//         <View style={styles.header}>
//           <TouchableOpacity
//             style={styles.backButton}
//             onPress={() => navigation.goBack()}
//           >
//             <MaterialCommunityIcons
//               name="arrow-left"
//               size={24}
//               color="#222"
//             />
//           </TouchableOpacity>

//           <View>
//             <Text style={styles.title}>
//               Payout Settings
//             </Text>

//             <Text style={styles.subtitle}>
//               Manage how you receive your earnings
//             </Text>
//           </View>
//         </View>

//         {/* STATUS */}
//         <View
//           style={[
//             styles.statusCard,
//             {
//               backgroundColor: payoutEnabled
//                 ? '#EAF8EF'
//                 : '#FFF5E6',
//             },
//           ]}
//         >
//           <MaterialCommunityIcons
//             name={
//               payoutEnabled
//                 ? 'check-circle'
//                 : 'alert-circle'
//             }
//             size={28}
//             color={
//               payoutEnabled
//                 ? '#34C759'
//                 : '#FF9500'
//             }
//           />

//           <View style={styles.flex}>
//             <Text style={styles.statusTitle}>
//               {payoutEnabled
//                 ? 'Payouts Enabled'
//                 : 'Payout Setup Required'}
//             </Text>

//             <Text style={styles.statusSubtitle}>
//               {payoutEnabled
//                 ? 'Your account is ready to receive payouts.'
//                 : 'Complete your payout account setup.'}
//             </Text>
//           </View>
//         </View>

//         {/* PAYOUT ACCOUNT */}
//         <View style={styles.section}>
//           <Text style={styles.sectionTitle}>
//             Payout Account
//           </Text>

//           <View style={styles.card}>
//             <View style={styles.accountRow}>
//               <View style={styles.bankIcon}>
//                 <MaterialCommunityIcons
//                   name="bank"
//                   size={27}
//                   color={COLORS.primary}
//                 />
//               </View>

//               <View style={styles.flex}>
//                 <Text style={styles.cardTitle}>
//                   {bankAccount.bankName ||
//                     'Bank Account'}
//                 </Text>

//                 <Text style={styles.cardSubtitle}>
//                   {bankAccount.last4
//                     ? `•••• ${bankAccount.last4}`
//                     : 'No payout account connected'}
//                 </Text>
//               </View>

//               <MaterialCommunityIcons
//                 name="chevron-right"
//                 size={25}
//                 color="#999"
//               />
//             </View>

//             <TouchableOpacity
//               style={styles.outlineButton}
//               onPress={handleUpdatePayoutAccount}
//             >
//               <Text style={styles.outlineButtonText}>
//                 Manage Payout Account
//               </Text>
//             </TouchableOpacity>

//             <TouchableOpacity
//               style={styles.outlineButton}
//               onPress={handleChangeBankAccount}
//             >
//               <Text style={styles.outlineButtonText}>
//                 Change Bank Account
//               </Text>
//             </TouchableOpacity>

//           </View>
//         </View>

//         {/* PAYOUT SCHEDULE */}
//         <View style={styles.section}>
//           <Text style={styles.sectionTitle}>
//             Payout Schedule
//           </Text>

//           <TouchableOpacity
//             style={styles.settingCard}
//             onPress={handleChangeSchedule}
//           >
//             <View style={styles.settingIcon}>
//               <MaterialCommunityIcons
//                 name="calendar-clock"
//                 size={24}
//                 color={COLORS.primary}
//               />
//             </View>

//             <View style={styles.flex}>
//               <Text style={styles.cardTitle}>
//                 Payout Frequency
//               </Text>

//               <Text style={styles.cardSubtitle}>
//                 {payoutSchedule === 'biweekly'
//                   ? 'Every two weeks'
//                   : 'Weekly'}
//               </Text>
//             </View>

//             <MaterialCommunityIcons
//               name="chevron-right"
//               size={25}
//               color="#999"
//             />
//           </TouchableOpacity>
//         </View>

//         {/* CURRENCY */}
//         <View style={styles.section}>
//           <Text style={styles.sectionTitle}>
//             Currency
//           </Text>

//           <View style={styles.settingCard}>
//             <View style={styles.settingIcon}>
//               <MaterialCommunityIcons
//                 name="currency-usd"
//                 size={24}
//                 color={COLORS.primary}
//               />
//             </View>

//             <View style={styles.flex}>
//               <Text style={styles.cardTitle}>
//                 Payout Currency
//               </Text>

//               <Text style={styles.cardSubtitle}>
//                 {payoutData?.currency || 'USD'}
//               </Text>
//             </View>
//           </View>
//         </View>

//         {/* SECURITY */}
//         <View style={styles.securityBox}>
//           <MaterialCommunityIcons
//             name="shield-check-outline"
//             size={24}
//             color={COLORS.primary}
//           />

//           <Text style={styles.securityText}>
//             Your payout information is securely managed
//             through the payment system. Freshsweeper does
//             not display your complete bank account
//             information.
//           </Text>
//         </View>
//       </ScrollView>
//     </SafeAreaView>
//   );
// };

// const styles = StyleSheet.create({
//   safeArea: {
//     flex: 1,
//     backgroundColor: '#F7F7F7',
//   },

//   container: {
//     padding: 20,
//     paddingBottom: 40,
//   },

//   loading: {
//     flex: 1,
//     justifyContent: 'center',
//     alignItems: 'center',
//   },

//   loadingText: {
//     marginTop: 12,
//     color: '#777',
//   },

//   header: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     marginBottom: 25,
//   },

//   backButton: {
//     width: 42,
//     height: 42,
//     borderRadius: 21,
//     backgroundColor: '#FFF',
//     justifyContent: 'center',
//     alignItems: 'center',
//     marginRight: 14,
//   },

//   title: {
//     fontSize: 26,
//     fontWeight: '700',
//     color: '#222',
//   },

//   subtitle: {
//     marginTop: 4,
//     color: '#777',
//     fontSize: 14,
//   },

//   statusCard: {
//     borderRadius: 17,
//     padding: 17,
//     flexDirection: 'row',
//     alignItems: 'center',
//     marginBottom: 25,
//     gap: 12,
//   },

//   statusTitle: {
//     fontSize: 16,
//     fontWeight: '700',
//     color: '#222',
//   },

//   statusSubtitle: {
//     marginTop: 4,
//     color: '#666',
//     fontSize: 13,
//   },

//   section: {
//     marginBottom: 24,
//   },

//   sectionTitle: {
//     fontSize: 19,
//     fontWeight: '700',
//     marginBottom: 12,
//     color: '#222',
//   },

//   card: {
//     backgroundColor: '#FFF',
//     borderRadius: 18,
//     padding: 18,
//   },

//   accountRow: {
//     flexDirection: 'row',
//     alignItems: 'center',
//   },

//   bankIcon: {
//     width: 50,
//     height: 50,
//     borderRadius: 15,
//     backgroundColor: '#F0F4FF',
//     justifyContent: 'center',
//     alignItems: 'center',
//     marginRight: 13,
//   },

//   flex: {
//     flex: 1,
//   },

//   cardTitle: {
//     fontSize: 16,
//     fontWeight: '700',
//     color: '#222',
//   },

//   cardSubtitle: {
//     marginTop: 5,
//     fontSize: 13,
//     color: '#777',
//   },

//   outlineButton: {
//     marginTop: 18,
//     borderWidth: 1,
//     borderColor: COLORS.primary,
//     borderRadius: 12,
//     paddingVertical: 13,
//     alignItems: 'center',
//   },

//   outlineButtonText: {
//     color: COLORS.primary,
//     fontWeight: '700',
//   },

//   settingCard: {
//     backgroundColor: '#FFF',
//     borderRadius: 17,
//     padding: 17,
//     flexDirection: 'row',
//     alignItems: 'center',
//   },

//   settingIcon: {
//     width: 46,
//     height: 46,
//     borderRadius: 14,
//     backgroundColor: '#F0F4FF',
//     justifyContent: 'center',
//     alignItems: 'center',
//     marginRight: 13,
//   },

//   securityBox: {
//     backgroundColor: '#F0F4FF',
//     borderRadius: 15,
//     padding: 15,
//     flexDirection: 'row',
//     gap: 10,
//   },

//   securityText: {
//     flex: 1,
//     color: '#555',
//     fontSize: 13,
//     lineHeight: 19,
//   },
// });

// export default PayoutSettings;