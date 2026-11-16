import React, {
  useState,
  useEffect,
  useMemo,
  useCallback,
} from 'react';

import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Pressable,
  ScrollView,
  Linking,
  Alert,
  ActivityIndicator,
} from 'react-native';

import { MaterialIcons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useRoute } from '@react-navigation/native';

import { useTheme } from '../../../theme';
import userService from '../../../services/connection/userService';
import { tSafe } from '../../../utils/tSafe';

// --------------------------------------------------
// Receipt download hook
// --------------------------------------------------
const useReceiptDownload = (paymentIntentId) => {
  const [downloading, setDownloading] = useState(false);

  const downloadReceipt = useCallback(async () => {
    if (!paymentIntentId) return;

    setDownloading(true);

    try {
      const response = await userService.downloadStripeReceipt(
        paymentIntentId,
        { responseType: 'blob' }
      );

      const contentType =
        response.headers?.['content-type'] || '';

      if (contentType.includes('application/json')) {
        const errorText = await response.data.text();
        const errorData = JSON.parse(errorText);

        Alert.alert(
          tSafe('download_failed_title', 'Download failed'),
          errorData.error ||
            tSafe('unknown_error', 'Unknown error')
        );

        return;
      }

      if (!contentType.includes('pdf')) {
        Alert.alert(
          tSafe('error_title', 'Error'),
          tSafe(
            'unexpected_response',
            'Unexpected response type. Expected PDF.'
          )
        );

        return;
      }

      const blob = response.data;

      if (blob.size === 0) {
        Alert.alert(
          tSafe('error_title', 'Error'),
          tSafe(
            'empty_pdf',
            'Received empty PDF file.'
          )
        );

        return;
      }

      const reader = new FileReader();

      reader.onload = async () => {
        const base64Data = reader.result
          ?.toString()
          .split(',')[1];

        if (!base64Data) {
          Alert.alert(
            tSafe('error_title', 'Error'),
            tSafe(
              'pdf_data_extract_failed',
              'Failed to extract PDF data.'
            )
          );

          return;
        }

        const fileUri =
          FileSystem.documentDirectory +
          `receipt_${paymentIntentId}.pdf`;

        try {
          await FileSystem.writeAsStringAsync(
            fileUri,
            base64Data,
            {
              encoding: FileSystem.EncodingType.Base64,
            }
          );

          if (await Sharing.isAvailableAsync()) {
            await Sharing.shareAsync(fileUri, {
              mimeType: 'application/pdf',
              dialogTitle: tSafe(
                'share_receipt_title',
                'Save or Share Receipt'
              ),
            });
          } else {
            Alert.alert(
              tSafe('pdf_saved_title', 'PDF saved'),
              tSafe(
                'pdf_saved_message',
                'File saved at: {path}',
                { path: fileUri }
              )
            );
          }
        } catch (writeError) {
          console.log('File write error:', writeError);

          Alert.alert(
            tSafe('error_title', 'Error'),
            tSafe(
              'pdf_save_failed',
              'Could not save PDF to device.'
            )
          );
        }
      };

      reader.onerror = () => {
        Alert.alert(
          tSafe('error_title', 'Error'),
          tSafe(
            'pdf_read_failed',
            'Could not read PDF data.'
          )
        );
      };

      reader.readAsDataURL(blob);
    } catch (error) {
      console.log('Download error:', error);

      Alert.alert(
        tSafe('error_title', 'Error'),
        tSafe(
          'pdf_download_failed',
          'Could not download receipt.'
        )
      );
    } finally {
      setDownloading(false);
    }
  }, [paymentIntentId]);

  return { downloadReceipt, downloading };
};

// --------------------------------------------------
// Merge cleaner information from receipt and schedule
// --------------------------------------------------
const mergeCleanerData = (
  receiptCleaners,
  scheduleAssignments
) => {
  return receiptCleaners.map((rc, index) => {
    const fromSchedule = scheduleAssignments?.find(
      (assignment) =>
        String(assignment.cleanerId) === String(rc.cleanerId)
    );

    let name = tSafe(
      'unknown_cleaner',
      'Unknown Cleaner'
    );

    if (
      fromSchedule?.firstname ||
      fromSchedule?.lastname
    ) {
      name = [
        fromSchedule.firstname || '',
        fromSchedule.lastname || '',
      ]
        .filter(Boolean)
        .join(' ')
        .trim();
    } else {
      name = tSafe(
        'cleaner_number',
        'Cleaner {number}',
        { number: index + 1 }
      );
    }

    return {
      cleanerId: rc.cleanerId,
      fee: rc.fee,
      name,
    };
  });
};

// --------------------------------------------------
// Main Receipt component
// --------------------------------------------------
const Receipt = () => {
  const route = useRoute();

  const {
    payment_intent_id,
    scheduleId,
  } = route.params || {};

  const { theme, isDark } = useTheme();

  const styles = useMemo(
    () => createStyles(theme, isDark),
    [theme, isDark]
  );

  const [modalVisible, setModalVisible] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [cleaners, setCleaners] = useState([]);
  const [schedule, setSchedule] = useState(null);
  const [loadingReceipt, setLoadingReceipt] = useState(false);
  const [loadingSchedule, setLoadingSchedule] = useState(false);

  const {
    downloadReceipt,
    downloading,
  } = useReceiptDownload(payment_intent_id);

  // ----------------------------------------------
  // Fetch receipt
  // ----------------------------------------------
  const fetchReceipt = useCallback(async () => {
    if (!payment_intent_id) return;

    setLoadingReceipt(true);

    try {
      const response =
        await userService.getStripeReceipt(
          payment_intent_id
        );

      const result = response.data;

      setReceipt(result);

      let cleanersArray = [];

      try {
        cleanersArray = Array.isArray(result.cleaners)
          ? result.cleaners
          : JSON.parse(result.cleaners || '[]');

        if (!Array.isArray(cleanersArray)) {
          cleanersArray = [];
        }
      } catch (parseError) {
        console.log(
          'Error parsing receipt cleaners:',
          parseError
        );

        cleanersArray = [];
      }

      setCleaners(cleanersArray);

      if (scheduleId) {
        fetchSchedule(scheduleId);
      }
    } catch (error) {
      console.log('Error fetching receipt:', error);

      Alert.alert(
        tSafe('error_title', 'Error'),
        tSafe(
          'receipt_load_failed',
          'Could not load receipt details.'
        )
      );
    } finally {
      setLoadingReceipt(false);
    }
  }, [payment_intent_id, scheduleId]);

  // ----------------------------------------------
  // Fetch schedule
  // ----------------------------------------------
  const fetchSchedule = async (id) => {
    setLoadingSchedule(true);

    try {
      const response =
        await userService.getScheduleById(id);

      setSchedule(response.data);
    } catch (error) {
      console.log('Error fetching schedule:', error);
    } finally {
      setLoadingSchedule(false);
    }
  };

  useEffect(() => {
    fetchReceipt();
  }, [fetchReceipt]);

  // ----------------------------------------------
  // Cleaner information
  // ----------------------------------------------
  const mergedCleaners = useMemo(
    () => mergeCleanerData(
      cleaners,
      schedule?.assignedTo
    ),
    [cleaners, schedule]
  );

  // ----------------------------------------------
  // Payment calculations
  // ----------------------------------------------
  const subtotal = useMemo(
    () =>
      mergedCleaners.reduce(
        (sum, item) =>
          sum + (Number(item.fee) || 0),
        0
      ),
    [mergedCleaners]
  );

  const serviceFee = useMemo(
    () => subtotal * 0.1,
    [subtotal]
  );

  const total = useMemo(
    () => subtotal + serviceFee,
    [subtotal, serviceFee]
  );

  // ----------------------------------------------
  // Cleaner row
  // ----------------------------------------------
  const renderMergedCleaner = (item, index) => (
    <View
      key={`${item.cleanerId || item.name}-${index}`}
      style={styles.row}
    >
      <Text style={styles.label}>
        {item.name}
      </Text>

      <Text style={styles.value}>
        ${(Number(item.fee) || 0).toFixed(2)}
      </Text>
    </View>
  );

  // ----------------------------------------------
  // Loading state
  // ----------------------------------------------
  if (loadingReceipt) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator
          size="large"
          color={theme.brand.primary}
        />

        <Text style={styles.loadingText}>
          {tSafe('loading_receipt', 'Loading receipt...')}
        </Text>
      </View>
    );
  }

  // ----------------------------------------------
  // Receipt screen
  // ----------------------------------------------
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      {/* Receipt summary */}
      <View style={styles.section}>
        <View style={styles.receiptHeaderRow}>
          <View style={styles.receiptIconContainer}>
            <MaterialIcons
              name="receipt-long"
              size={26}
              color={theme.brand.primary}
            />
          </View>

          <View style={styles.receiptHeaderContent}>
            <Text style={styles.header}>
              {tSafe('receipt_prefix', 'Receipt')}
              {receipt?.receipt_number
                ? ` #${receipt.receipt_number}`
                : ''}
            </Text>

            <Text style={styles.subtitle}>
              {tSafe(
                'receipt_subtitle',
                'Your payment details'
              )}
            </Text>
          </View>
        </View>

        {/* Payment status */}
        <View style={styles.statusRow}>
          <Text style={styles.detailLabel}>
            {tSafe('status_label', 'Status')}
          </Text>

          <View
            style={[
              styles.statusBadge,
              receipt?.status?.toLowerCase() === 'succeeded'
                ? styles.successBadge
                : styles.neutralBadge,
            ]}
          >
            <View
              style={[
                styles.statusDot,
                receipt?.status?.toLowerCase() === 'succeeded'
                  ? styles.successDot
                  : styles.neutralDot,
              ]}
            />

            <Text
              style={[
                styles.statusText,
                receipt?.status?.toLowerCase() === 'succeeded'
                  ? styles.successText
                  : styles.neutralText,
              ]}
            >
              {receipt?.status || tSafe('unknown', 'Unknown')}
            </Text>
          </View>
        </View>

        {/* Total amount */}
        <View style={styles.amountContainer}>
          <Text style={styles.amountLabel}>
            {tSafe('total_amount_label', 'Total Amount')}
          </Text>

          <Text style={styles.amountValue}>
            $
            {(
              (Number(receipt?.amount) || 0) / 100
            ).toFixed(2)}{' '}
            {receipt?.currency?.toUpperCase() || ''}
          </Text>
        </View>

        {/* Cleaner details */}
        {mergedCleaners.length > 0 && (
          <View style={styles.cleanersContainer}>
            <Text style={styles.subheader}>
              {tSafe('cleaners', 'Cleaners')}
            </Text>

            {mergedCleaners.map(renderMergedCleaner)}

            {loadingSchedule && (
              <ActivityIndicator
                size="small"
                color={theme.brand.primary}
                style={styles.inlineLoader}
              />
            )}
          </View>
        )}

        {/* Receipt actions */}
        <View style={styles.buttonRow}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={tSafe(
              'view_online_receipt',
              'View Online Receipt'
            )}
            onPress={async () => {
              if (!receipt?.receipt_url) return;

              try {
                await Linking.openURL(receipt.receipt_url);
              } catch (error) {
                Alert.alert(
                  tSafe('error_title', 'Error'),
                  tSafe(
                    'receipt_link_failed',
                    'Could not open the online receipt.'
                  )
                );
              }
            }}
            style={[
              styles.button,
              styles.onlineButton,
              !receipt?.receipt_url && styles.disabledButton,
            ]}
            disabled={!receipt?.receipt_url}
            activeOpacity={0.8}
          >
            <MaterialIcons
              name="open-in-new"
              size={18}
              color={theme.text.inverse}
            />

            <Text style={styles.buttonText}>
              {tSafe(
                'view_online_receipt',
                'View Online Receipt'
              )}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={tSafe(
              'download_pdf',
              'Download PDF'
            )}
            onPress={downloadReceipt}
            style={[
              styles.button,
              styles.downloadButton,
              downloading && styles.disabledButton,
            ]}
            disabled={downloading || !payment_intent_id}
            activeOpacity={0.8}
          >
            {downloading ? (
              <ActivityIndicator
                size="small"
                color={theme.text.inverse}
              />
            ) : (
              <MaterialIcons
                name="download"
                size={19}
                color={theme.text.inverse}
              />
            )}

            <Text style={styles.buttonText}>
              {downloading
                ? tSafe('downloading', 'Downloading...')
                : tSafe('download_pdf', 'Download PDF')}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Payment breakdown heading */}
      <View style={styles.sectionHeadingContainer}>
        <Text style={styles.sectionTitle}>
          {tSafe(
            'payment_breakdown',
            'Payment Breakdown'
          )}
        </Text>

        <Text style={styles.sectionDescription}>
          {tSafe(
            'payment_breakdown_description',
            'A breakdown of your cleaning payment.'
          )}
        </Text>
      </View>

      {/* Cleaner charges */}
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <MaterialIcons
            name="cleaning-services"
            size={21}
            color={theme.brand.primary}
          />

          <Text style={styles.cardHeader}>
            {tSafe('cleaners', 'Cleaners')}
          </Text>
        </View>

        {mergedCleaners.length > 0 ? (
          mergedCleaners.map(renderMergedCleaner)
        ) : (
          <View style={styles.row}>
            <Text style={styles.label}>
              {tSafe(
                'no_cleaners_data',
                'No cleaners data'
              )}
            </Text>

            <Text style={styles.value}>
              $0.00
            </Text>
          </View>
        )}

        <View style={styles.divider} />

        <View style={styles.row}>
          <Text style={styles.subtotalLabel}>
            {tSafe('subtotal', 'Subtotal')}
          </Text>

          <Text style={styles.subtotalValue}>
            ${subtotal.toFixed(2)}
          </Text>
        </View>
      </View>

      {/* Service fee */}
      <View style={styles.card}>
        <View style={styles.row}>
          <View style={styles.labelWithIcon}>
            <View style={styles.feeIconContainer}>
              <MaterialIcons
                name="receipt"
                size={19}
                color={theme.brand.primary}
              />
            </View>

            <View style={styles.feeLabelContainer}>
              <Text style={styles.label}>
                {tSafe(
                  'service_fee_label',
                  'Service Fee (10%)'
                )}
              </Text>

              <Text style={styles.feeDescription}>
                {tSafe(
                  'service_fee_short_description',
                  'Platform service charge'
                )}
              </Text>
            </View>

            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={tSafe(
                'service_fee_title',
                'Service Fee'
              )}
              onPress={() => setModalVisible(true)}
              style={styles.infoButton}
              activeOpacity={0.7}
            >
              <MaterialIcons
                name="info-outline"
                size={21}
                color={theme.brand.primary}
              />
            </TouchableOpacity>
          </View>

          <Text style={styles.value}>
            ${serviceFee.toFixed(2)}
          </Text>
        </View>
      </View>

      {/* Final total */}
      <View style={styles.totalCard}>
        <View style={styles.totalIconContainer}>
          <MaterialIcons
            name="account-balance-wallet"
            size={25}
            color={theme.text.inverse}
          />
        </View>

        <View style={styles.totalTextContainer}>
          <Text style={styles.totalLabel}>
            {tSafe('total_label', 'Total')}
          </Text>

          <Text style={styles.totalDescription}>
            {tSafe(
              'payment_total_description',
              'Total payment including service fee'
            )}
          </Text>
        </View>

        <Text style={styles.totalValue}>
          ${total.toFixed(2)}
        </Text>
      </View>

      {/* Service fee information modal */}
      <Modal
        animationType="fade"
        transparent
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
        statusBarTranslucent
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setModalVisible(false)}
        >
          <Pressable
            style={styles.modalContent}
            onPress={(event) => event.stopPropagation()}
          >
            <View style={styles.modalIconContainer}>
              <MaterialIcons
                name="info-outline"
                size={30}
                color={theme.brand.primary}
              />
            </View>

            <Text style={styles.modalTitle}>
              {tSafe(
                'service_fee_title',
                'Service Fee'
              )}
            </Text>

            <Text style={styles.modalText}>
              {tSafe(
                'service_fee_description',
                'The 10% service fee covers operational costs, secure payment processing, and platform maintenance to ensure seamless scheduling and support.'
              )}
            </Text>

            <Pressable
              accessibilityRole="button"
              onPress={() => setModalVisible(false)}
              style={({ pressed }) => [
                styles.closeButton,
                pressed && styles.pressedButton,
              ]}
            >
              <Text style={styles.closeButtonText}>
                {tSafe('close', 'Close')}
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
};

// --------------------------------------------------
// Theme-aware styles
// --------------------------------------------------
const createStyles = (theme, isDark) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.background.default,
    },

    container: {
      padding: 16,
      paddingBottom: 40,
      backgroundColor: theme.background.default,
    },

    centered: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: theme.background.default,
      padding: 24,
    },

    loadingText: {
      marginTop: 12,
      fontSize: 14,
      color: theme.text.secondary,
    },

    // Receipt summary

    section: {
      padding: 18,
      backgroundColor: theme.card.background,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.card.border,
      marginBottom: 22,
      shadowColor: theme.shadow?.color || '#000000',
      shadowOpacity: isDark ? 0.18 : 0.045,
      shadowOffset: { width: 0, height: 3 },
      shadowRadius: 10,
      elevation: isDark ? 1 : 2,
    },

    receiptHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 20,
    },

    receiptIconContainer: {
      width: 52,
      height: 52,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.surface.selected,
      marginRight: 13,
    },

    receiptHeaderContent: {
      flex: 1,
    },

    header: {
      fontSize: 21,
      fontWeight: '700',
      color: theme.text.primary,
      marginBottom: 4,
    },

    subtitle: {
      fontSize: 13,
      color: theme.text.secondary,
    },

    statusRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16,
    },

    detailLabel: {
      fontSize: 14,
      color: theme.text.secondary,
    },

    statusBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 20,
      borderWidth: 1,
    },

    successBadge: {
      backgroundColor: theme.status.success + '18',
      borderColor: theme.status.success + '55',
    },

    neutralBadge: {
      backgroundColor: theme.surface.selected,
      borderColor: theme.border.default,
    },

    statusDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      marginRight: 7,
    },

    successDot: {
      backgroundColor: theme.status.success,
    },

    neutralDot: {
      backgroundColor: theme.icon.muted,
    },

    statusText: {
      fontSize: 12,
      fontWeight: '600',
      textTransform: 'capitalize',
    },

    successText: {
      color: theme.status.success,
    },

    neutralText: {
      color: theme.text.secondary,
    },

    amountContainer: {
      padding: 16,
      borderRadius: 12,
      backgroundColor: theme.background.sunken,
      borderWidth: 1,
      borderColor: theme.border.default,
    },

    amountLabel: {
      fontSize: 13,
      color: theme.text.secondary,
      marginBottom: 7,
    },

    amountValue: {
      fontSize: 25,
      fontWeight: '800',
      color: theme.text.primary,
    },

    cleanersContainer: {
      marginTop: 22,
    },

    subheader: {
      fontSize: 16,
      fontWeight: '700',
      color: theme.text.primary,
      marginBottom: 14,
    },

    row: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
      gap: 12,
    },

    label: {
      fontSize: 14,
      color: theme.text.secondary,
      flex: 1,
      lineHeight: 20,
    },

    value: {
      fontSize: 14,
      fontWeight: '600',
      color: theme.text.primary,
      flexShrink: 0,
    },

    inlineLoader: {
      marginVertical: 8,
    },

    // Buttons

    buttonRow: {
      marginTop: 22,
      flexDirection: 'row',
      alignItems: 'stretch',
      gap: 10,
    },

    button: {
      flex: 1,
      minHeight: 48,
      paddingHorizontal: 10,
      paddingVertical: 11,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: 7,
    },

    onlineButton: {
      backgroundColor: theme.brand.primary,
    },

    downloadButton: {
      backgroundColor: theme.status.success,
    },

    disabledButton: {
      opacity: 0.5,
    },

    buttonText: {
      color: theme.text.inverse,
      fontWeight: '600',
      fontSize: 12,
      flexShrink: 1,
      textAlign: 'center',
    },

    // Payment breakdown

    sectionHeadingContainer: {
      marginBottom: 14,
    },

    sectionTitle: {
      fontSize: 21,
      fontWeight: '700',
      color: theme.text.primary,
      marginBottom: 5,
    },

    sectionDescription: {
      fontSize: 13,
      lineHeight: 19,
      color: theme.text.secondary,
    },

    card: {
      backgroundColor: theme.card.background,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.card.border,
      padding: 17,
      marginBottom: 13,
      shadowColor: theme.shadow?.color || '#000000',
      shadowOpacity: isDark ? 0.14 : 0.035,
      shadowOffset: { width: 0, height: 2 },
      shadowRadius: 7,
      elevation: isDark ? 1 : 1,
    },

    cardHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 17,
      gap: 9,
    },

    cardHeader: {
      fontSize: 16,
      fontWeight: '700',
      color: theme.text.primary,
    },

    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.divider,
      marginTop: 2,
      marginBottom: 14,
    },

    subtotalLabel: {
      flex: 1,
      fontSize: 14,
      fontWeight: '600',
      color: theme.text.secondary,
    },

    subtotalValue: {
      fontSize: 15,
      fontWeight: '700',
      color: theme.text.primary,
    },

    // Service fee

    labelWithIcon: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
    },

    feeIconContainer: {
      width: 36,
      height: 36,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.surface.selected,
    },

    feeLabelContainer: {
      flex: 1,
    },

    feeDescription: {
      marginTop: 3,
      fontSize: 11,
      color: theme.text.muted,
    },

    infoButton: {
      padding: 4,
      alignItems: 'center',
      justifyContent: 'center',
    },

    // Total

    totalCard: {
      backgroundColor: theme.brand.primary,
      borderRadius: 15,
      padding: 18,
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 3,
      marginBottom: 20,
      gap: 12,
      shadowColor: theme.shadow?.color || '#000000',
      shadowOpacity: isDark ? 0.2 : 0.08,
      shadowOffset: { width: 0, height: 3 },
      shadowRadius: 8,
      elevation: 3,
    },

    totalIconContainer: {
      width: 44,
      height: 44,
      borderRadius: 12,
      backgroundColor: 'rgba(255,255,255,0.18)',
      alignItems: 'center',
      justifyContent: 'center',
    },

    totalTextContainer: {
      flex: 1,
    },

    totalLabel: {
      fontSize: 17,
      fontWeight: '700',
      color: theme.text.inverse,
    },

    totalDescription: {
      fontSize: 11,
      color: theme.text.inverse,
      opacity: 0.85,
      marginTop: 4,
      lineHeight: 15,
    },

    totalValue: {
      fontSize: 19,
      fontWeight: '800',
      color: theme.text.inverse,
      flexShrink: 0,
    },

    // Modal

    modalOverlay: {
      flex: 1,
      backgroundColor:
        theme.overlay || 'rgba(0,0,0,0.55)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 22,
    },

    modalContent: {
      width: '100%',
      maxWidth: 420,
      backgroundColor: theme.surface.elevated,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: theme.card.border,
      padding: 24,
      alignItems: 'center',
      shadowColor: theme.shadow?.color || '#000000',
      shadowOpacity: 0.2,
      shadowOffset: { width: 0, height: 5 },
      shadowRadius: 15,
      elevation: 8,
    },

    modalIconContainer: {
      width: 58,
      height: 58,
      borderRadius: 18,
      backgroundColor: theme.surface.selected,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 16,
    },

    modalTitle: {
      fontSize: 21,
      fontWeight: '700',
      color: theme.text.primary,
      textAlign: 'center',
      marginBottom: 12,
    },

    modalText: {
      fontSize: 14,
      lineHeight: 22,
      color: theme.text.secondary,
      textAlign: 'center',
      marginBottom: 24,
    },

    closeButton: {
      width: '100%',
      backgroundColor: theme.brand.primary,
      borderRadius: 11,
      paddingVertical: 14,
      paddingHorizontal: 24,
      alignItems: 'center',
      justifyContent: 'center',
    },

    closeButtonText: {
      color: theme.text.inverse,
      fontSize: 15,
      fontWeight: '700',
    },

    pressedButton: {
      opacity: 0.8,
    },
  });

export default Receipt;



// import React, { useState, useEffect, useMemo, useCallback } from 'react';
// import {
//   View,
//   Text,
//   StyleSheet,
//   TouchableOpacity,
//   Modal,
//   Pressable,
//   ScrollView,
//   Linking,
//   Alert,
//   ActivityIndicator,
// } from 'react-native';
// import { MaterialIcons } from '@expo/vector-icons';
// import * as FileSystem from 'expo-file-system';
// import * as Sharing from 'expo-sharing';
// import { useRoute } from '@react-navigation/native';

// import COLORS from '../../../constants/colors';
// import userService from '../../../services/connection/userService';
// import { tSafe } from '../../../utils/tSafe'; // added import

// // --- Custom hook for PDF download ---
// const useReceiptDownload = (paymentIntentId) => {
//   const [downloading, setDownloading] = useState(false);

//   const downloadReceipt = useCallback(async () => {
//     if (!paymentIntentId) return;

//     setDownloading(true);
//     try {
//       const response = await userService.downloadStripeReceipt(paymentIntentId, {
//         responseType: 'blob',
//       });

//       const contentType = response.headers?.['content-type'] || '';

//       if (contentType.includes('application/json')) {
//         const errorText = await response.data.text();
//         const errorData = JSON.parse(errorText);
//         Alert.alert(
//           tSafe('download_failed_title', 'Download failed'),
//           errorData.error || tSafe('unknown_error', 'Unknown error')
//         );
//         return;
//       }

//       if (!contentType.includes('pdf')) {
//         Alert.alert(
//           tSafe('error_title', 'Error'),
//           tSafe('unexpected_response', 'Unexpected response type. Expected PDF.')
//         );
//         return;
//       }

//       const blob = response.data;
//       if (blob.size === 0) {
//         Alert.alert(
//           tSafe('error_title', 'Error'),
//           tSafe('empty_pdf', 'Received empty PDF file.')
//         );
//         return;
//       }

//       const reader = new FileReader();
//       reader.onload = async () => {
//         const base64Data = reader.result?.toString().split(',')[1];
//         if (!base64Data) {
//           Alert.alert(
//             tSafe('error_title', 'Error'),
//             tSafe('pdf_data_extract_failed', 'Failed to extract PDF data.')
//           );
//           return;
//         }

//         const fileUri = FileSystem.documentDirectory + `receipt_${paymentIntentId}.pdf`;

//         try {
//           await FileSystem.writeAsStringAsync(fileUri, base64Data, {
//             encoding: FileSystem.EncodingType.Base64,
//           });

//           if (await Sharing.isAvailableAsync()) {
//             await Sharing.shareAsync(fileUri, {
//               mimeType: 'application/pdf',
//               dialogTitle: tSafe('share_receipt_title', 'Save or Share Receipt'),
//             });
//           } else {
//             Alert.alert(
//               tSafe('pdf_saved_title', 'PDF saved'),
//               tSafe('pdf_saved_message', 'File saved at: {path}', { path: fileUri })
//             );
//           }
//         } catch (writeError) {
//           console.log('File write error:', writeError);
//           Alert.alert(
//             tSafe('error_title', 'Error'),
//             tSafe('pdf_save_failed', 'Could not save PDF to device.')
//           );
//         }
//       };

//       reader.onerror = () => {
//         Alert.alert(
//           tSafe('error_title', 'Error'),
//           tSafe('pdf_read_failed', 'Could not read PDF data.')
//         );
//       };

//       reader.readAsDataURL(blob);
//     } catch (error) {
//       console.log('Download error:', error);
//       Alert.alert(
//         tSafe('error_title', 'Error'),
//         tSafe('pdf_download_failed', 'Could not download receipt.')
//       );
//     } finally {
//       setDownloading(false);
//     }
//   }, [paymentIntentId]);

//   return { downloadReceipt, downloading };
// };

// // --- Helper to merge cleaner data ---
// const mergeCleanerData = (receiptCleaners, scheduleAssignments) => {
//   // receiptCleaners: [{ cleanerId, fee }] from receipt.cleaners (parsed JSON)
//   // scheduleAssignments: assignedTo array from schedule (contains cleanerId, firstname, lastname)

//   return receiptCleaners.map((rc, index) => {
//     const fromSchedule = scheduleAssignments?.find(a => a.cleanerId === rc.cleanerId);

//     // Prefer schedule for name, otherwise generate a generic one
//     let name = tSafe('unknown_cleaner', 'Unknown Cleaner');
//     if (fromSchedule?.firstname || fromSchedule?.lastname) {
//       const firstName = fromSchedule.firstname || '';
//       const lastName = fromSchedule.lastname || '';
//       name = [firstName, lastName].filter(Boolean).join(' ').trim();
//     } else {
//       name = tSafe('cleaner_number', 'Cleaner {number}', { number: index + 1 });
//     }

//     return {
//       cleanerId: rc.cleanerId,
//       fee: rc.fee,
//       name,
//     };
//   });
// };

// // --- Main Component ---
// const Receipt = () => {
//   const route = useRoute();
//   const { payment_intent_id, scheduleId } = route.params;

//   const [modalVisible, setModalVisible] = useState(false);
//   const [receipt, setReceipt] = useState(null);
//   const [cleaners, setCleaners] = useState([]); // receipt.cleaners parsed (id+fee)
//   const [schedule, setSchedule] = useState(null);
//   const [loadingReceipt, setLoadingReceipt] = useState(false);
//   const [loadingSchedule, setLoadingSchedule] = useState(false);

//   const { downloadReceipt, downloading } = useReceiptDownload(payment_intent_id);

//   // Fetch receipt data
//   useEffect(() => {
//     if (payment_intent_id) {
//       fetchReceipt();
//     }
//   }, [payment_intent_id]);

//   const fetchReceipt = async () => {
//     setLoadingReceipt(true);
//     try {
//       const response = await userService.getStripeReceipt(payment_intent_id);
//       const res = response.data;
//       setReceipt(res);

//       // Parse cleaners JSON string from receipt
//       const cleanersArray = JSON.parse(res.cleaners || '[]');
//       setCleaners(cleanersArray);

//       // Fetch schedule using scheduleId from params
//       if (scheduleId) {
//         fetchSchedule(scheduleId);
//       }
//     } catch (error) {
//       console.log('Error fetching receipt:', error);
//       Alert.alert(
//         tSafe('error_title', 'Error'),
//         tSafe('receipt_load_failed', 'Could not load receipt details.')
//       );
//     } finally {
//       setLoadingReceipt(false);
//     }
//   };

//   const fetchSchedule = async (id) => {
//     setLoadingSchedule(true);
//     try {
//       const response = await userService.getScheduleById(id); // adjust to your service
//       setSchedule(response.data);
//     } catch (error) {
//       console.log('Error fetching schedule:', error);
//       // Non-critical, continue without schedule data
//     } finally {
//       setLoadingSchedule(false);
//     }
//   };

//   // Merge cleaner data for display
//   const mergedCleaners = useMemo(() => {
//     return mergeCleanerData(cleaners, schedule?.assignedTo);
//   }, [cleaners, schedule]);

//   // Computed values for totals
//   const subtotal = useMemo(() => {
//     return mergedCleaners.reduce((sum, item) => sum + (Number(item.fee) || 0), 0);
//   }, [mergedCleaners]);

//   const serviceFee = useMemo(() => subtotal * 0.1, [subtotal]);
//   const total = useMemo(() => subtotal + serviceFee, [subtotal, serviceFee]);

//   // Render each merged cleaner (used in both receipt section and breakdown card)
//   const renderMergedCleaner = (item, index) => (
//     <View key={index} style={styles.row}>
//       <Text style={styles.label}>{item.name}</Text>
//       <Text style={styles.value}>${Number(item.fee).toFixed(2)}</Text>
//     </View>
//   );

//   if (loadingReceipt) {
//     return (
//       <View style={styles.centered}>
//         <ActivityIndicator size="large" color={COLORS.primary} />
//       </View>
//     );
//   }

//   return (
//     <ScrollView contentContainerStyle={styles.container}>
//       {/* Receipt Section */}
//       <View style={styles.section}>
//         <Text style={styles.header}>
//           {tSafe('receipt_prefix', 'Receipt')} #{receipt?.receipt_number}
//         </Text>
//         <Text style={styles.detail}>
//           {tSafe('status_label', 'Status:')} {receipt?.status}
//         </Text>
//         <Text style={styles.detail}>
//           {tSafe('total_amount_label', 'Total Amount:')} ${(receipt?.amount / 100).toFixed(2)} {receipt?.currency?.toUpperCase()}
//         </Text>

//         {/* Cleaners List with Names and Fees */}
//         {mergedCleaners.length > 0 && (
//           <View style={styles.cleanersContainer}>
//             <Text style={styles.subheader}>{tSafe('cleaners', 'Cleaners')}</Text>
//             {mergedCleaners.map(renderMergedCleaner)}
//             {loadingSchedule && <ActivityIndicator size="small" color={COLORS.primary} />}
//           </View>
//         )}

//         <View style={styles.buttonRow}>
//           <TouchableOpacity
//             onPress={() => Linking.openURL(receipt?.receipt_url || '')}
//             style={[styles.button, styles.onlineButton]}
//             disabled={!receipt?.receipt_url}
//           >
//             <Text style={styles.buttonText}>{tSafe('view_online_receipt', 'View Online Receipt')}</Text>
//           </TouchableOpacity>

//           <TouchableOpacity
//             onPress={downloadReceipt}
//             style={[styles.button, styles.downloadButton]}
//             disabled={downloading}
//           >
//             {downloading ? (
//               <ActivityIndicator size="small" color="#fff" />
//             ) : (
//               <Text style={styles.buttonText}>{tSafe('download_pdf', 'Download PDF')}</Text>
//             )}
//           </TouchableOpacity>
//         </View>
//       </View>

//       {/* Payment Breakdown (now using mergedCleaners) */}
//       <Text style={styles.sectionTitle}>{tSafe('payment_breakdown', 'Payment Breakdown')}</Text>

//       <View style={styles.card}>
//         <Text style={styles.cardHeader}>{tSafe('cleaners', 'Cleaners')}</Text>
//         {mergedCleaners.length > 0 ? (
//           mergedCleaners.map(renderMergedCleaner)
//         ) : (
//           <View style={styles.row}>
//             <Text style={styles.label}>{tSafe('no_cleaners_data', 'No cleaners data')}</Text>
//             <Text style={styles.value}>$0.00</Text>
//           </View>
//         )}
//       </View>

//       <View style={styles.card}>
//         <View style={styles.row}>
//           <View style={styles.labelWithIcon}>
//             <Text style={styles.label}>{tSafe('service_fee_label', 'Service Fee (10%)')}</Text>
//             <TouchableOpacity onPress={() => setModalVisible(true)}>
//               <MaterialIcons name="info-outline" size={18} color={COLORS.primary} />
//             </TouchableOpacity>
//           </View>
//           <Text style={styles.value}>${serviceFee.toFixed(2)}</Text>
//         </View>
//       </View>

//       <View style={styles.totalCard}>
//         <Text style={styles.totalLabel}>{tSafe('total_label', 'Total')}</Text>
//         <Text style={styles.totalValue}>${total.toFixed(2)}</Text>
//       </View>

//       {/* Info Modal */}
//       <Modal
//         animationType="slide"
//         transparent
//         visible={modalVisible}
//         onRequestClose={() => setModalVisible(false)}
//       >
//         <View style={styles.modalOverlay}>
//           <View style={styles.modalContent}>
//             <Text style={styles.modalTitle}>{tSafe('service_fee_title', 'Service Fee')}</Text>
//             <Text style={styles.modalText}>
//               {tSafe(
//                 'service_fee_description',
//                 'The 10% service fee covers operational costs, secure payment processing, and platform maintenance to ensure seamless scheduling and support.'
//               )}
//             </Text>
//             <Pressable style={styles.closeButton} onPress={() => setModalVisible(false)}>
//               <Text style={styles.closeButtonText}>{tSafe('close', 'Close')}</Text>
//             </Pressable>
//           </View>
//         </View>
//       </Modal>
//     </ScrollView>
//   );
// };

// const styles = StyleSheet.create({
//   container: {
//     padding: 16,
//     paddingBottom: 40,
//     backgroundColor: '#f9f9f9',
//   },
//   centered: {
//     flex: 1,
//     justifyContent: 'center',
//     alignItems: 'center',
//   },
//   section: {
//     padding: 16,
//     backgroundColor: '#fff',
//     borderRadius: 12,
//     marginBottom: 16,
//     shadowColor: '#000',
//     shadowOpacity: 0.05,
//     shadowOffset: { width: 0, height: 2 },
//     shadowRadius: 8,
//     elevation: 2,
//   },
//   header: {
//     fontSize: 22,
//     fontWeight: '700',
//     marginBottom: 12,
//     color: '#111',
//   },
//   subheader: {
//     fontWeight: '600',
//     marginBottom: 8,
//     fontSize: 16,
//     color: '#333',
//   },
//   detail: {
//     fontSize: 15,
//     color: '#555',
//     marginBottom: 4,
//   },
//   cleanersContainer: {
//     marginTop: 16,
//   },
//   row: {
//     flexDirection: 'row',
//     justifyContent: 'space-between',
//     marginBottom: 10,
//   },
//   label: {
//     fontSize: 15,
//     color: '#555',
//     flex: 1,
//   },
//   value: {
//     fontSize: 15,
//     fontWeight: '600',
//     color: '#111',
//   },
//   labelWithIcon: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     gap: 6,
//   },
//   buttonRow: {
//     marginTop: 20,
//     flexDirection: 'row',
//     justifyContent: 'space-between',
//     gap: 12,
//   },
//   button: {
//     flex: 1,
//     paddingVertical: 12,
//     borderRadius: 8,
//     alignItems: 'center',
//   },
//   onlineButton: {
//     backgroundColor: COLORS.primary,
//   },
//   downloadButton: {
//     backgroundColor: '#4caf50',
//   },
//   buttonText: {
//     color: '#fff',
//     fontWeight: '600',
//     fontSize: 15,
//   },
//   sectionTitle: {
//     fontSize: 20,
//     fontWeight: '700',
//     marginVertical: 12,
//     color: '#111',
//   },
//   card: {
//     backgroundColor: '#fff',
//     borderRadius: 12,
//     padding: 16,
//     marginBottom: 12,
//     shadowColor: '#000',
//     shadowOpacity: 0.08,
//     shadowOffset: { width: 0, height: 4 },
//     shadowRadius: 12,
//     elevation: 3,
//   },
//   cardHeader: {
//     fontSize: 16,
//     fontWeight: '600',
//     marginBottom: 12,
//     color: COLORS.primary,
//   },
//   totalCard: {
//     backgroundColor: COLORS.primary,
//     borderRadius: 12,
//     padding: 20,
//     flexDirection: 'row',
//     justifyContent: 'space-between',
//     marginTop: 12,
//     elevation: 2,
//   },
//   totalLabel: {
//     fontSize: 18,
//     fontWeight: '700',
//     color: '#fff',
//   },
//   totalValue: {
//     fontSize: 18,
//     fontWeight: '700',
//     color: '#fff',
//   },
//   modalOverlay: {
//     flex: 1,
//     backgroundColor: 'rgba(0,0,0,0.5)',
//     justifyContent: 'center',
//     alignItems: 'center',
//   },
//   modalContent: {
//     width: '85%',
//     backgroundColor: '#fff',
//     borderRadius: 12,
//     padding: 22,
//     alignItems: 'center',
//   },
//   modalTitle: {
//     fontSize: 20,
//     fontWeight: '700',
//     marginBottom: 12,
//   },
//   modalText: {
//     fontSize: 16,
//     color: '#555',
//     textAlign: 'center',
//     marginBottom: 20,
//   },
//   closeButton: {
//     backgroundColor: COLORS.primary,
//     borderRadius: 8,
//     paddingVertical: 12,
//     paddingHorizontal: 30,
//   },
//   closeButtonText: {
//     color: '#fff',
//     fontWeight: '600',
//     fontSize: 16,
//   },
// });

// export default Receipt;