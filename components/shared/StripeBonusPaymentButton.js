
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
} from 'react-native';
import { useStripe } from '@stripe/stripe-react-native';
import userService from '../../services/userService';

const StripeBonusPaymentButton = ({
  scheduleId,
  cleanerId,
  amount,
  buttonLabel = 'Give Bonus',
  onSuccess,
  onError,
  disabled = false,
}) => {
  const { initPaymentSheet, presentPaymentSheet } = useStripe();

  const [loading, setLoading] = useState(false);

  // Reuse the same request key if the user retries while this component
  // remains mounted. The backend also enforces idempotency.
  const requestKey = useRef(
    `bonus_${Date.now()}_${Math.random().toString(36).slice(2)}`
  );

  const handleBonusPayment = async () => {
    if (loading || disabled) return;

    const numericAmount = Number(amount);

    if (
      !scheduleId ||
      !cleanerId ||
      !Number.isFinite(numericAmount) ||
      numericAmount <= 0
    ) {
      Alert.alert(
        'Invalid bonus',
        'Enter a valid bonus amount before continuing.'
      );
      return;
    }

    try {
      setLoading(true);

      const response = await userService.createBonusPaymentIntent({
        scheduleId,
        cleanerId,
        amount: numericAmount,
        requestKey: requestKey.current,
      });

      const paymentData = response?.data || response;

      const clientSecret =
        paymentData?.clientSecret ||
        paymentData?.client_secret;

      const paymentIntentId = paymentData?.paymentIntentId;

      if (!clientSecret || !paymentIntentId) {
        throw new Error(
          'The server did not return the required Stripe payment details.'
        );
      }

      const { error: initError } = await initPaymentSheet({
        paymentIntentClientSecret: clientSecret,
        merchantDisplayName: 'Freshsweeper',
        returnURL: 'freshsweeper://payment-complete',
      });

      if (initError) {
        throw new Error(initError.message);
      }

      const { error: paymentError } = await presentPaymentSheet();

      if (paymentError) {
        if (paymentError.code === 'Canceled') {
          return;
        }

        throw new Error(paymentError.message);
      }

      onSuccess?.({
        status: 'payment_submitted',
        amount: numericAmount,
        paymentIntentId,
        message:
          'Bonus payment submitted. The cleaner earning will be funded after Stripe confirms the payment.',
      });
    } catch (error) {
      const message =
        error?.response?.data?.detail ||
        error?.message ||
        'Unable to process the bonus payment.';

      onError?.({
        status: 'error',
        message,
      });

      Alert.alert('Bonus payment failed', message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <TouchableOpacity
      style={[
        styles.button,
        (loading || disabled) && styles.disabledButton,
      ]}
      onPress={handleBonusPayment}
      disabled={loading || disabled}
      activeOpacity={0.8}
    >
      {loading ? (
        <ActivityIndicator color="#FFFFFF" />
      ) : (
        <Text style={styles.buttonText}>{buttonLabel}</Text>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    backgroundColor: '#168A55',
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledButton: {
    opacity: 0.55,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
});

export default StripeBonusPaymentButton;