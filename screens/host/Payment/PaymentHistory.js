import React, {
  useState,
  useEffect,
  useContext,
  useCallback,
} from 'react';

import {
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';

import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  useRoute,
  useNavigation,
} from '@react-navigation/native';

import ROUTES from '../../../constants/routes';
import userService from '../../../services/connection/userService';
import { AuthContext } from '../../../context/AuthContext';
import { minutesToDuration } from '../../../utils/minuteToDuration';
import { tSafe } from '../../../utils/tSafe';

import { useTheme } from '../../../theme';
import AppText from '../../../ui/AppText';
import AppCard from '../../../ui/AppCard';

const PaymentHistory = () => {
  const route = useRoute();
  const navigation = useNavigation();
  const { theme } = useTheme();

  const styles = createStyles(theme);

  const {
    scheduleId,
    notificationId,
  } = route.params || {};

  const {
    currentUserId,
    fbaseUser,
    currentUser,
  } = useContext(AuthContext);

  // ---------------------------------------------------------
  // Existing schedule/payment history state
  // ---------------------------------------------------------

  const [selectedFilter, setSelectedFilter] =
    useState('all');

  const [schedules, setSchedules] =
    useState([]);

  const [loading, setLoading] =
    useState(true);

  // ---------------------------------------------------------
  // Transaction / balance state
  // ---------------------------------------------------------

  const [balance, setBalance] =
    useState(0);

  const [currency, setCurrency] =
    useState('USD');

  const [transactions, setTransactions] =
    useState([]);

  const [transactionsLoading, setTransactionsLoading] =
    useState(true);

  const [transactionsError, setTransactionsError] =
    useState(false);

  const [refreshing, setRefreshing] =
    useState(false);

  const filters = [
    {
      id: 'all',
      label: tSafe(
        'filter_all_schedules',
        'All Schedules'
      ),
    },
    {
      id: 'completed',
      label: tSafe(
        'filter_completed',
        'Completed'
      ),
    },
    {
      id: 'in_progress',
      label: tSafe(
        'filter_in_progress',
        'In Progress'
      ),
    },
    {
      id: 'pending_payment',
      label: tSafe(
        'filter_pending_payment',
        'Pending Payment'
      ),
    },
    {
      id: 'cancelled',
      label: tSafe(
        'filter_cancelled',
        'Cancelled'
      ),
    },
  ];

  // ---------------------------------------------------------
  // Format currency
  // ---------------------------------------------------------

  const formatCurrency = amount => {
    const numericAmount =
      Number(amount || 0);

    return new Intl.NumberFormat(
      'en-US',
      {
        style: 'currency',
        currency:
          currency || 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }
    ).format(numericAmount);
  };

  // ---------------------------------------------------------
  // Fetch schedules
  // ---------------------------------------------------------

  const fetchSchedules =
    useCallback(async () => {
      try {
        if (!currentUserId) {
          setSchedules([]);
          return;
        }

        const response =
          await userService.getSchedulesByHostId(
            currentUserId
          );

        const res =
          response?.data;

        setSchedules(
          Array.isArray(res)
            ? res
            : []
        );
      } catch (error) {
        console.error(
          'Error fetching schedule history:',
          error
        );

        setSchedules([]);

        throw error;
      }
    }, [currentUserId]);

  // ---------------------------------------------------------
  // Fetch transaction balance
  // ---------------------------------------------------------

  const fetchTransactionBalance =
    useCallback(async () => {
      try {
        if (!currentUserId) {
          setBalance(0);
          return;
        }

        const response =
          await userService.getTransactionBalance(
            'USD'
          );

        const data =
          response?.data || {};

        if (
          data.success === false
        ) {
          throw new Error(
            data.message ||
              'Failed to load balance'
          );
        }

        setBalance(
          Number(
            data.balance || 0
          )
        );

        setCurrency(
          data.currency ||
            'USD'
        );
      } catch (error) {
        console.error(
          'Error fetching transaction balance:',
          error
        );

        setBalance(0);

        throw error;
      }
    }, [currentUserId]);

  // ---------------------------------------------------------
  // Fetch transaction history
  // ---------------------------------------------------------

  const fetchTransactions =
    useCallback(async () => {
      try {
        setTransactionsLoading(
          true
        );

        setTransactionsError(
          false
        );

        if (!currentUserId) {
          setTransactions([]);
          return;
        }

        const response =
          await userService.getTransactions(
            'USD',
            20
          );

        const data =
          response?.data || {};

        if (
          data.success === false
        ) {
          throw new Error(
            data.message ||
              'Failed to load transactions'
          );
        }

        setTransactions(
          Array.isArray(
            data.transactions
          )
            ? data.transactions
            : []
        );

        if (data.currency) {
          setCurrency(
            data.currency
          );
        }

        if (
          data.balance !==
          undefined
        ) {
          setBalance(
            Number(
              data.balance || 0
            )
          );
        }
      } catch (error) {
        console.error(
          'Error fetching transactions:',
          error
        );

        setTransactions([]);
        setTransactionsError(
          true
        );

        throw error;
      } finally {
        setTransactionsLoading(
          false
        );
      }
    }, [currentUserId]);

  // ---------------------------------------------------------
  // Initial load
  // ---------------------------------------------------------

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);

        if (!currentUserId) {
          Alert.alert(
            tSafe(
              'error_title',
              'Error'
            ),
            tSafe(
              'user_not_authenticated',
              'User not authenticated'
            )
          );

          return;
        }

        await Promise.allSettled([
          fetchSchedules(),
          fetchTransactionBalance(),
          fetchTransactions(),
        ]);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [
    currentUserId,
    fetchSchedules,
    fetchTransactionBalance,
    fetchTransactions,
  ]);

  // ---------------------------------------------------------
  // Pull to refresh
  // ---------------------------------------------------------

  const handleRefresh =
    async () => {
      try {
        setRefreshing(true);

        await Promise.allSettled([
          fetchSchedules(),
          fetchTransactionBalance(),
          fetchTransactions(),
        ]);
      } finally {
        setRefreshing(false);
      }
    };

  // ---------------------------------------------------------
  // Schedule filtering
  // ---------------------------------------------------------

  const filteredSchedules =
    schedules.filter(
      schedule => {
        if (
          selectedFilter ===
          'all'
        ) {
          return true;
        }

        return (
          schedule.status ===
          selectedFilter
        );
      }
    );

  // ---------------------------------------------------------
  // Schedule helpers
  // ---------------------------------------------------------

  const getStatusColor =
    status => {
      const colorMap = {
        completed:
          theme.status.success,

        in_progress:
          theme.brand.primary,

        pending_payment:
          theme.status.warning,

        assigned:
          theme.status.info,

        scheduled:
          theme.status.info,

        cancelled:
          theme.status.error,
      };

      return (
        colorMap[status] ||
        theme.text.muted
      );
    };

  const getStatusIcon =
    status => {
      const iconMap = {
        completed:
          'check-circle',

        in_progress:
          'progress-clock',

        pending_payment:
          'clock-outline',

        assigned:
          'account-check',

        scheduled:
          'calendar-clock',

        cancelled:
          'close-circle',
      };

      return (
        iconMap[status] ||
        'help-circle'
      );
    };

  const getStatusLabel =
    status => {
      const labelMap = {
        completed: tSafe(
          'status_completed',
          'Completed'
        ),

        in_progress: tSafe(
          'status_in_progress',
          'In Progress'
        ),

        pending_payment: tSafe(
          'status_pending_payment',
          'Pending Payment'
        ),

        assigned: tSafe(
          'status_assigned',
          'Assigned'
        ),

        scheduled: tSafe(
          'status_scheduled',
          'Scheduled'
        ),

        cancelled: tSafe(
          'status_cancelled',
          'Cancelled'
        ),
      };

      return (
        labelMap[status] ||
        status
      );
    };

  const formatDate =
    dateString => {
      if (!dateString) {
        return tSafe(
          'na',
          'N/A'
        );
      }

      const date =
        new Date(dateString);

      if (
        Number.isNaN(
          date.getTime()
        )
      ) {
        return tSafe(
          'na',
          'N/A'
        );
      }

      return date.toLocaleDateString(
        'en-US',
        {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }
      );
    };

  const formatTime =
    timeString => {
      if (!timeString) {
        return '';
      }

      const time =
        timeString.split(':');

      const hours =
        parseInt(
          time[0],
          10
        );

      const minutes =
        time[1];

      if (
        Number.isNaN(hours)
      ) {
        return timeString;
      }

      const ampm =
        hours >= 12
          ? 'PM'
          : 'AM';

      const formattedHours =
        hours % 12 || 12;

      return `${formattedHours}:${minutes} ${ampm}`;
    };

  const getCleaningDate =
    schedule => {
      const date =
        schedule?.cleaning_date;

      const time =
        schedule?.cleaning_time;

      if (!date) {
        return tSafe(
          'no_date_set',
          'No date set'
        );
      }

      const formattedDate =
        formatDate(date);

      const formattedTime =
        formatTime(time);

      return `${formattedDate}${
        formattedTime
          ? ` • ${formattedTime}`
          : ''
      }`;
    };

  // ---------------------------------------------------------
  // Transaction helpers
  // ---------------------------------------------------------

  const getTransactionIcon =
    transaction => {
      const transactionType =
        transaction?.transaction_type;

      const direction =
        transaction?.direction;

      if (
        transactionType ===
        'cancellation_refund'
      ) {
        return 'cash-refund';
      }

      if (
        direction ===
        'credit'
      ) {
        return 'arrow-down-circle';
      }

      if (
        direction ===
        'debit'
      ) {
        return 'arrow-up-circle';
      }

      return 'cash';
    };

  const getTransactionColor =
    transaction => {
      if (
        transaction?.direction ===
        'credit'
      ) {
        return (
          theme.status.success
        );
      }

      if (
        transaction?.direction ===
        'debit'
      ) {
        return (
          theme.status.error
        );
      }

      return theme.text.muted;
    };

  const getTransactionTitle =
    transaction => {
      if (
        transaction?.transaction_type ===
        'cancellation_refund'
      ) {
        return tSafe(
          'cancellation_refund',
          'Cancellation Refund'
        );
      }

      if (
        transaction?.transaction_type
      ) {
        return transaction.transaction_type
          .replace(
            /_/g,
            ' '
          )
          .replace(
            /\b\w/g,
            char =>
              char.toUpperCase()
          );
      }

      return tSafe(
        'transaction',
        'Transaction'
      );
    };

  const getTransactionAmount =
    transaction => {
      const amount =
        Number(
          transaction?.amount ||
            0
        );

      if (
        transaction?.direction ===
        'debit'
      ) {
        return `-${formatCurrency(
          amount
        )}`;
      }

      return `+${formatCurrency(
        amount
      )}`;
    };

  const getTransactionStatusLabel =
    transaction => {
      const status =
        transaction?.status;

      if (!status) {
        return '';
      }

      return status
        .replace(
          /_/g,
          ' '
        )
        .replace(
          /\b\w/g,
          char =>
            char.toUpperCase()
        );
    };

  const getTransactionDate =
    transaction =>
      formatDate(
        transaction?.created_at
      );

  // ---------------------------------------------------------
  // Existing navigation
  // ---------------------------------------------------------

  const handleViewSchedule =
    scheduleId => {
      navigation.navigate(
        ROUTES.host_schedule_details,
        {
          scheduleId,
          fromHistory: true,
        }
      );
    };

  const handleViewReceipt =
    schedule => {
      navigation.navigate(
        ROUTES.host_receipt_details,
        {
          scheduleId:
            schedule._id,

          payment_intent_id:
            schedule.payment_intent_id,
        }
      );
    };

  const handleExportData =
    () => {
      Alert.alert(
        tSafe(
          'export',
          'Export'
        ),
        tSafe(
          'export_coming_soon',
          'Export functionality to be implemented'
        )
      );
    };

  const calculateTotalSpent =
    () => {
      return schedules
        .filter(
          s =>
            s.status ===
            'completed'
        )
        .reduce(
          (
            sum,
            schedule
          ) =>
            sum +
            Number(
              schedule
                .overall_checklist
                ?.totalFee ||
                schedule
                  .schedule
                  ?.total_cleaning_fee ||
                0
            ),
          0
        );
    };

  // ---------------------------------------------------------
  // Loading
  // ---------------------------------------------------------

  if (loading) {
    return (
      <View
        style={
          styles.loadingContainer
        }
      >
        <ActivityIndicator
          size="large"
          color={
            theme.brand.primary
          }
        />

        <AppText
          variant="body1"
          style={
            styles.loadingText
          }
        >
          {tSafe(
            'loading_schedule_history',
            'Loading schedule history...'
          )}
        </AppText>
      </View>
    );
  }

  // ---------------------------------------------------------
  // Render
  // ---------------------------------------------------------

  return (
    <View
      style={
        styles.container
      }
    >
      {/* Header */}
      <View
        style={
          styles.header
        }
      >
        <TouchableOpacity
          style={
            styles.headerIconButton
          }
          onPress={() =>
            navigation.goBack()
          }
          accessibilityRole="button"
          accessibilityLabel={tSafe(
            'go_back',
            'Go back'
          )}
        >
          <MaterialCommunityIcons
            name="arrow-left"
            size={24}
            color={
              theme.icon.default
            }
          />
        </TouchableOpacity>

        <AppText
          variant="h6"
          style={
            styles.headerTitle
          }
        >
          {tSafe(
            'schedule_history_title',
            'Schedule History'
          )}
        </AppText>

        <TouchableOpacity
          style={
            styles.headerIconButton
          }
          onPress={
            handleExportData
          }
          accessibilityRole="button"
          accessibilityLabel={tSafe(
            'export',
            'Export'
          )}
        >
          <MaterialCommunityIcons
            name="download"
            size={24}
            color={
              theme.icon.default
            }
          />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={
          styles.scrollView
        }
        contentContainerStyle={
          styles.scrollContent
        }
        showsVerticalScrollIndicator={
          false
        }
        refreshControl={
          <RefreshControl
            refreshing={
              refreshing
            }
            onRefresh={
              handleRefresh
            }
            colors={[
              theme.brand.primary,
            ]}
            tintColor={
              theme.brand.primary
            }
          />
        }
      >
        <View
          style={
            styles.content
          }
        >
          {/* =================================================
              AVAILABLE BALANCE
          ================================================= */}

          <View
            style={
              styles.balanceCard
            }
          >
            <View
              style={
                styles.balanceHeader
              }
            >
              <View>
                <AppText
                  variant="caption"
                  style={
                    styles.balanceLabel
                  }
                >
                  {tSafe(
                    'available_balance',
                    'Available Balance'
                  )}
                </AppText>

                <AppText
                  variant="h4"
                  style={
                    styles.balanceAmount
                  }
                >
                  {formatCurrency(
                    balance
                  )}
                </AppText>

                <AppText
                  variant="caption"
                  style={
                    styles.balanceSubtext
                  }
                >
                  {tSafe(
                    'available_credits',
                    'Available credits'
                  )}
                </AppText>
              </View>

              <View
                style={
                  styles.balanceIconContainer
                }
              >
                <MaterialCommunityIcons
                  name="wallet"
                  size={30}
                  color={
                    theme.text.inverse
                  }
                />
              </View>
            </View>

            <View
              style={
                styles.balanceDivider
              }
            />

            <View
              style={
                styles.balanceFooter
              }
            >
              <View
                style={
                  styles.balanceFooterItem
                }
              >
                <MaterialCommunityIcons
                  name="shield-check"
                  size={16}
                  color={
                    theme.text.inverse
                  }
                />

                <AppText
                  variant="caption"
                  style={
                    styles.balanceFooterText
                  }
                >
                  {tSafe(
                    'secure_balance',
                    'Secure balance'
                  )}
                </AppText>
              </View>

              <AppText
                variant="caption"
                style={
                  styles.balanceCurrency
                }
              >
                {currency}
              </AppText>
            </View>
          </View>

          {/* =================================================
              RECENT TRANSACTIONS
          ================================================= */}

          <View
            style={
              styles.transactionsSection
            }
          >
            <View
              style={
                styles.sectionHeader
              }
            >
              <View>
                <AppText
                  variant="h6"
                  style={
                    styles.sectionTitle
                  }
                >
                  {tSafe(
                    'recent_transactions',
                    'Recent Transactions'
                  )}
                </AppText>

                <AppText
                  variant="caption"
                  style={
                    styles.sectionSubtitle
                  }
                >
                  {tSafe(
                    'recent_transaction_activity',
                    'Recent balance activity'
                  )}
                </AppText>
              </View>

              {transactions.length >
                0 && (
                <View
                  style={
                    styles.transactionCount
                  }
                >
                  <AppText
                    variant="caption"
                    style={
                      styles.transactionCountText
                    }
                  >
                    {
                      transactions.length
                    }
                  </AppText>
                </View>
              )}
            </View>

            {transactionsLoading ? (
              <View
                style={
                  styles.transactionLoading
                }
              >
                <ActivityIndicator
                  size="small"
                  color={
                    theme.brand.primary
                  }
                />

                <AppText
                  variant="caption"
                  style={
                    styles.transactionLoadingText
                  }
                >
                  {tSafe(
                    'loading_transactions',
                    'Loading transactions...'
                  )}
                </AppText>
              </View>
            ) : transactionsError ? (
              <View
                style={
                  styles.transactionEmpty
                }
              >
                <MaterialCommunityIcons
                  name="alert-circle-outline"
                  size={40}
                  color={
                    theme.status.warning
                  }
                />

                <AppText
                  variant="body1"
                  style={
                    styles.transactionEmptyTitle
                  }
                >
                  {tSafe(
                    'transactions_unavailable',
                    'Transactions unavailable'
                  )}
                </AppText>

                <AppText
                  variant="caption"
                  style={
                    styles.transactionEmptyText
                  }
                >
                  {tSafe(
                    'transactions_try_again',
                    'Pull down to try again.'
                  )}
                </AppText>
              </View>
            ) : transactions.length >
              0 ? (
              <AppCard
                style={
                  styles.transactionCard
                }
              >
                {transactions.map(
                  (
                    transaction,
                    index
                  ) => {
                    const transactionColor =
                      getTransactionColor(
                        transaction
                      );

                    const isLast =
                      index ===
                      transactions.length -
                        1;

                    return (
                      <View
                        key={
                          transaction._id ||
                          transaction.reference ||
                          index
                        }
                        style={[
                          styles.transactionRow,
                          !isLast &&
                            styles.transactionRowBorder,
                        ]}
                      >
                        <View
                          style={[
                            styles.transactionIcon,
                            {
                              backgroundColor:
                                withAlpha(
                                  transactionColor,
                                  '15'
                                ),
                            },
                          ]}
                        >
                          <MaterialCommunityIcons
                            name={getTransactionIcon(
                              transaction
                            )}
                            size={22}
                            color={
                              transactionColor
                            }
                          />
                        </View>

                        <View
                          style={
                            styles.transactionInfo
                          }
                        >
                          <AppText
                            variant="body2"
                            numberOfLines={
                              1
                            }
                            style={
                              styles.transactionTitle
                            }
                          >
                            {getTransactionTitle(
                              transaction
                            )}
                          </AppText>

                          <AppText
                            variant="caption"
                            style={
                              styles.transactionDate
                            }
                          >
                            {getTransactionDate(
                              transaction
                            )}

                            {transaction?.schedule_id
                              ? ` • ${tSafe(
                                  'schedule',
                                  'Schedule'
                                )} ${String(
                                  transaction.schedule_id
                                ).substring(
                                  0,
                                  8
                                )}...`
                              : ''}
                          </AppText>

                          {transaction?.description ? (
                            <AppText
                              variant="caption"
                              numberOfLines={
                                1
                              }
                              style={
                                styles.transactionDescription
                              }
                            >
                              {
                                transaction.description
                              }
                            </AppText>
                          ) : null}
                        </View>

                        <View
                          style={
                            styles.transactionAmountContainer
                          }
                        >
                          <AppText
                            variant="body2"
                            style={[
                              styles.transactionAmount,
                              {
                                color:
                                  transactionColor,
                              },
                            ]}
                          >
                            {getTransactionAmount(
                              transaction
                            )}
                          </AppText>

                          {getTransactionStatusLabel(
                            transaction
                          ) ? (
                            <AppText
                              variant="caption"
                              style={
                                styles.transactionStatus
                              }
                            >
                              {getTransactionStatusLabel(
                                transaction
                              )}
                            </AppText>
                          ) : null}
                        </View>
                      </View>
                    );
                  }
                )}
              </AppCard>
            ) : (
              <View
                style={
                  styles.transactionEmpty
                }
              >
                <MaterialCommunityIcons
                  name="cash-remove"
                  size={40}
                  color={
                    theme.icon.muted
                  }
                />

                <AppText
                  variant="body1"
                  style={
                    styles.transactionEmptyTitle
                  }
                >
                  {tSafe(
                    'no_transactions',
                    'No transactions yet'
                  )}
                </AppText>

                <AppText
                  variant="caption"
                  style={
                    styles.transactionEmptyText
                  }
                >
                  {tSafe(
                    'no_transactions_description',
                    'Your balance activity will appear here.'
                  )}
                </AppText>
              </View>
            )}
          </View>

          {/* =================================================
              PAYMENT / SCHEDULE SUMMARY
          ================================================= */}

          <View
            style={
              styles.summaryCards
            }
          >
            <AppCard
              style={
                styles.summaryCard
              }
            >
              <AppText
                variant="caption"
                style={
                  styles.summaryLabel
                }
              >
                {tSafe(
                  'total_spent',
                  'Total Spent'
                )}
              </AppText>

              <AppText
                variant="h4"
                style={
                  styles.summaryAmount
                }
              >
                {formatCurrency(
                  calculateTotalSpent()
                )}
              </AppText>

              <AppText
                variant="caption"
                style={
                  styles.summarySubtext
                }
              >
                {tSafe(
                  'completed_schedules',
                  'Completed schedules'
                )}
              </AppText>
            </AppCard>

            <AppCard
              style={
                styles.summaryCard
              }
            >
              <AppText
                variant="caption"
                style={
                  styles.summaryLabel
                }
              >
                {tSafe(
                  'total_bookings',
                  'Total Bookings'
                )}
              </AppText>

              <AppText
                variant="h4"
                style={
                  styles.summaryAmount
                }
              >
                {schedules.length}
              </AppText>

              <AppText
                variant="caption"
                style={
                  styles.summarySubtext
                }
              >
                {tSafe(
                  'all_schedules',
                  'All schedules'
                )}
              </AppText>
            </AppCard>
          </View>

          {/* =================================================
              FILTER TABS
          ================================================= */}

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={
              false
            }
            style={
              styles.filterTabsContainer
            }
            contentContainerStyle={
              styles.filterTabs
            }
          >
            {filters.map(
              filter => {
                const active =
                  selectedFilter ===
                  filter.id;

                return (
                  <TouchableOpacity
                    key={
                      filter.id
                    }
                    style={[
                      styles.filterTab,
                      active &&
                        styles.filterTabActive,
                    ]}
                    onPress={() =>
                      setSelectedFilter(
                        filter.id
                      )
                    }
                  >
                    <AppText
                      variant="caption"
                      style={[
                        styles.filterTabText,
                        active &&
                          styles.filterTabTextActive,
                      ]}
                    >
                      {
                        filter.label
                      }
                    </AppText>
                  </TouchableOpacity>
                );
              }
            )}
          </ScrollView>

          {/* =================================================
              SCHEDULE LIST
          ================================================= */}

          <View
            style={
              styles.scheduleList
            }
          >
            {filteredSchedules.length >
            0 ? (
              filteredSchedules.map(
                schedule => {
                  const statusColor =
                    getStatusColor(
                      schedule.status
                    );

                  return (
                    <AppCard
                      key={
                        schedule._id
                      }
                      style={
                        styles.scheduleCard
                      }
                    >
                      <View
                        style={
                          styles.scheduleHeader
                        }
                      >
                        <View
                          style={
                            styles.scheduleInfo
                          }
                        >
                          <View
                            style={
                              styles.scheduleTitleRow
                            }
                          >
                            <MaterialCommunityIcons
                              name="office-building"
                              size={20}
                              color={
                                theme.icon.default
                              }
                            />

                            <AppText
                              variant="body1"
                              style={
                                styles.scheduleApartment
                              }
                            >
                              {schedule
                                .schedule
                                ?.apartment_name ||
                                tSafe(
                                  'unnamed_apartment',
                                  'Unnamed Apartment'
                                )}
                            </AppText>
                          </View>

                          <AppText
                            variant="body2"
                            numberOfLines={
                              1
                            }
                            style={
                              styles.scheduleAddress
                            }
                          >
                            {schedule
                              .schedule
                              ?.address ||
                              tSafe(
                                'no_address_provided',
                                'No address provided'
                              )}
                          </AppText>

                          <View
                            style={
                              styles.scheduleMeta
                            }
                          >
                            <View
                              style={
                                styles.metaItem
                              }
                            >
                              <MaterialCommunityIcons
                                name="calendar"
                                size={14}
                                color={
                                  theme.icon.muted
                                }
                              />

                              <AppText
                                variant="caption"
                                style={
                                  styles.metaText
                                }
                              >
                                {getCleaningDate(
                                  schedule.schedule
                                )}
                              </AppText>
                            </View>

                            {schedule
                              .assignedTo
                              ?.length >
                              0 && (
                              <View
                                style={
                                  styles.metaItem
                                }
                              >
                                <MaterialCommunityIcons
                                  name="account-group"
                                  size={14}
                                  color={
                                    theme.icon.muted
                                  }
                                />

                                <AppText
                                  variant="caption"
                                  style={
                                    styles.metaText
                                  }
                                >
                                  {
                                    schedule
                                      .assignedTo
                                      .length
                                  }{' '}
                                  {tSafe(
                                    'cleaner_plural',
                                    'cleaners'
                                  )}
                                </AppText>
                              </View>
                            )}
                          </View>
                        </View>

                        <View
                          style={
                            styles.scheduleAmountContainer
                          }
                        >
                          <AppText
                            variant="body1"
                            style={
                              styles.scheduleAmount
                            }
                          >
                            {formatCurrency(
                              schedule
                                .overall_checklist
                                ?.totalFee ||
                                schedule
                                  .schedule
                                  ?.total_cleaning_fee ||
                                0
                            )}
                          </AppText>

                          <View
                            style={[
                              styles.statusBadge,
                              {
                                backgroundColor:
                                  withAlpha(
                                    statusColor,
                                    '20'
                                  ),
                              },
                            ]}
                          >
                            <MaterialCommunityIcons
                              name={getStatusIcon(
                                schedule.status
                              )}
                              size={12}
                              color={
                                statusColor
                              }
                            />

                            <AppText
                              variant="caption"
                              style={[
                                styles.statusText,
                                {
                                  color:
                                    statusColor,
                                },
                              ]}
                            >
                              {getStatusLabel(
                                schedule.status
                              )}
                            </AppText>
                          </View>
                        </View>
                      </View>

                      <View
                        style={
                          styles.scheduleDetails
                        }
                      >
                        <View
                          style={
                            styles.detailRow
                          }
                        >
                          <AppText
                            variant="caption"
                            style={
                              styles.detailLabel
                            }
                          >
                            {tSafe(
                              'booking_id',
                              'Booking ID:'
                            )}
                          </AppText>

                          <AppText
                            variant="caption"
                            style={
                              styles.bookingId
                            }
                          >
                            {schedule._id?.substring(
                              0,
                              8
                            )}
                            ...
                          </AppText>
                        </View>

                        <View
                          style={
                            styles.detailRow
                          }
                        >
                          <AppText
                            variant="caption"
                            style={
                              styles.detailLabel
                            }
                          >
                            {tSafe(
                              'created',
                              'Created:'
                            )}
                          </AppText>

                          <AppText
                            variant="caption"
                            style={
                              styles.detailValue
                            }
                          >
                            {formatDate(
                              schedule
                                .created_at
                                ?.$date ||
                                schedule.created_at
                            )}
                          </AppText>
                        </View>

                        <View
                          style={
                            styles.detailRow
                          }
                        >
                          <AppText
                            variant="caption"
                            style={
                              styles.detailLabel
                            }
                          >
                            {tSafe(
                              'duration',
                              'Duration:'
                            )}
                          </AppText>

                          <AppText
                            variant="caption"
                            style={
                              styles.detailValue
                            }
                          >
                            {minutesToDuration(
                              schedule
                                .schedule
                                ?.total_cleaning_time
                            )}
                          </AppText>
                        </View>
                      </View>

                      <View
                        style={
                          styles.scheduleActions
                        }
                      >
                        <TouchableOpacity
                          style={[
                            styles.viewButton,
                            {
                              borderColor:
                                theme.button
                                  .secondaryText,
                            },
                          ]}
                          onPress={() =>
                            handleViewSchedule(
                              schedule._id
                            )
                          }
                        >
                          <MaterialCommunityIcons
                            name="eye"
                            size={16}
                            color={
                              theme.brand.primary
                            }
                          />

                          <AppText
                            variant="caption"
                            style={[
                              styles.viewButtonText,
                              {
                                color:
                                  theme.brand.primary,
                              },
                            ]}
                          >
                            {tSafe(
                              'view_details',
                              'View Details'
                            )}
                          </AppText>
                        </TouchableOpacity>

                        {schedule.status ===
                          'payment_confirmed' && (
                          <TouchableOpacity
                            style={
                              styles.receiptButton
                            }
                            onPress={() =>
                              handleViewReceipt(
                                schedule
                              )
                            }
                          >
                            <MaterialCommunityIcons
                              name="file-document"
                              size={16}
                              color={
                                theme.status.success
                              }
                            />

                            <AppText
                              variant="caption"
                              style={
                                styles.receiptButtonText
                              }
                            >
                              {tSafe(
                                'receipt',
                                'Receipt'
                              )}
                            </AppText>
                          </TouchableOpacity>
                        )}

                        {schedule.status ===
                          'pending_payment' && (
                          <TouchableOpacity
                            onPress={() =>
                              navigation.navigate(
                                ROUTES.host_schedule_request,
                                {
                                  scheduleId:
                                    schedule?._id,
                                }
                              )
                            }
                            style={
                              styles.payButton
                            }
                          >
                            <MaterialCommunityIcons
                              name="credit-card"
                              size={16}
                              color={
                                theme.button
                                  .primaryText
                              }
                            />

                            <AppText
                              variant="caption"
                              style={
                                styles.payButtonText
                              }
                            >
                              {tSafe(
                                'pay_now',
                                'Pay Now'
                              )}
                            </AppText>
                          </TouchableOpacity>
                        )}
                      </View>
                    </AppCard>
                  );
                }
              )
            ) : (
              <View
                style={
                  styles.emptyState
                }
              >
                <MaterialCommunityIcons
                  name="calendar-blank"
                  size={64}
                  color={
                    theme.icon.muted
                  }
                />

                <AppText
                  variant="h6"
                  style={
                    styles.emptyStateText
                  }
                >
                  {tSafe(
                    'no_schedules_found',
                    'No schedules found'
                  )}
                </AppText>

                <AppText
                  variant="body2"
                  style={
                    styles.emptyStateSubtext
                  }
                >
                  {selectedFilter ===
                  'all'
                    ? tSafe(
                        'empty_all_schedules',
                        "You haven't booked any cleaning schedules yet"
                      )
                    : tSafe(
                        'empty_filtered_schedules',
                        'No {status} schedules',
                        {
                          status:
                            getStatusLabel(
                              selectedFilter
                            ).toLowerCase(),
                        }
                      )}
                </AppText>
              </View>
            )}
          </View>

          {/* =================================================
              HELP SECTION
          ================================================= */}

          <View
            style={
              styles.helpSection
            }
          >
            <View
              style={
                styles.helpHeader
              }
            >
              <MaterialCommunityIcons
                name="help-circle"
                size={24}
                color={
                  theme.text.inverse
                }
              />

              <AppText
                variant="body1"
                style={
                  styles.helpTitle
                }
              >
                {tSafe(
                  'need_help',
                  'Need help with a booking?'
                )}
              </AppText>
            </View>

            <AppText
              variant="body2"
              style={
                styles.helpText
              }
            >
              {tSafe(
                'help_support_text',
                'If you have questions about a schedule or need to make changes, our support team is available 24/7.'
              )}
            </AppText>

            <TouchableOpacity
              style={
                styles.contactSupportButton
              }
            >
              <MaterialCommunityIcons
                name="headset"
                size={20}
                color={
                  theme.brand.primary
                }
              />

              <AppText
                variant="body2"
                style={
                  styles.contactSupportText
                }
              >
                {tSafe(
                  'contact_support',
                  'Contact Support'
                )}
              </AppText>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

// =============================================================
// Theme helpers
// =============================================================

const withAlpha = (
  color,
  alpha = '20',
  fallback = 'rgba(0,0,0,0.08)'
) => {
  if (
    typeof color === 'string' &&
    /^#[0-9a-fA-F]{6}$/.test(
      color
    )
  ) {
    return `${color}${alpha}`;
  }

  return fallback;
};

// =============================================================
// STYLES
// =============================================================

const createStyles = theme =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor:
        theme.background.default,
    },

    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent:
        'space-between',
      paddingHorizontal: 16,
      paddingTop: 52,
      paddingBottom: 14,
      backgroundColor:
        theme.surface.default,
      borderBottomWidth: 1,
      borderBottomColor:
        theme.border.default,
    },

    headerIconButton: {
      width: 42,
      height: 42,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor:
        theme.surface.sunken ||
        theme.background.sunken,
    },

    headerTitle: {
      color:
        theme.text.primary,
      fontWeight: '700',
    },

    scrollView: {
      flex: 1,
    },

    scrollContent: {
      paddingBottom: 32,
    },

    content: {
      padding: 16,
    },

    loadingContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor:
        theme.background.default,
    },

    loadingText: {
      marginTop: 16,
      color:
        theme.text.secondary,
    },

    // =========================================================
    // BALANCE
    // =========================================================

    balanceCard: {
      backgroundColor:
        theme.brand.primary,
      borderRadius: 18,
      padding: 20,
      marginBottom: 20,
      shadowColor:
        theme.shadow?.color ||
        '#000000',
      shadowOffset: {
        width: 0,
        height: 3,
      },
      shadowOpacity:
        theme.shadow?.opacity ||
        0.12,
      shadowRadius: 8,
      elevation: 4,
    },

    balanceHeader: {
      flexDirection: 'row',
      justifyContent:
        'space-between',
      alignItems: 'center',
    },

    balanceLabel: {
      color:
        theme.text.inverse,
      opacity: 0.9,
      marginBottom: 6,
      fontWeight: '600',
    },

    balanceAmount: {
      color:
        theme.text.inverse,
      marginBottom: 4,
      fontWeight: '800',
    },

    balanceSubtext: {
      color:
        theme.text.inverse,
      opacity: 0.8,
    },

    balanceIconContainer: {
      width: 58,
      height: 58,
      borderRadius: 29,
      backgroundColor:
        'rgba(255,255,255,0.18)',
      alignItems: 'center',
      justifyContent: 'center',
    },

    balanceDivider: {
      height: 1,
      backgroundColor:
        'rgba(255,255,255,0.2)',
      marginVertical: 18,
    },

    balanceFooter: {
      flexDirection: 'row',
      justifyContent:
        'space-between',
      alignItems: 'center',
    },

    balanceFooterItem: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    balanceFooterText: {
      color:
        theme.text.inverse,
      marginLeft: 6,
      opacity: 0.9,
    },

    balanceCurrency: {
      color:
        theme.text.inverse,
      fontWeight: '700',
      opacity: 0.9,
    },

    // =========================================================
    // TRANSACTIONS
    // =========================================================

    transactionsSection: {
      marginBottom: 24,
    },

    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent:
        'space-between',
      marginBottom: 12,
    },

    sectionTitle: {
      color:
        theme.text.primary,
      fontWeight: '700',
    },

    sectionSubtitle: {
      color:
        theme.text.muted,
      marginTop: 3,
    },

    transactionCount: {
      minWidth: 28,
      height: 28,
      paddingHorizontal: 8,
      borderRadius: 14,
      backgroundColor:
        theme.surface.sunken ||
        theme.background.sunken,
      alignItems: 'center',
      justifyContent: 'center',
    },

    transactionCountText: {
      color:
        theme.text.secondary,
      fontWeight: '700',
    },

    transactionCard: {
      paddingHorizontal: 16,
      paddingVertical: 0,
      backgroundColor:
        theme.card.background ||
        theme.surface.default,
    },

    transactionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 16,
    },

    transactionRowBorder: {
      borderBottomWidth: 1,
      borderBottomColor:
        theme.divider,
    },

    transactionIcon: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },

    transactionInfo: {
      flex: 1,
      marginRight: 8,
    },

    transactionTitle: {
      color:
        theme.text.primary,
      fontWeight: '700',
      marginBottom: 4,
    },

    transactionDate: {
      color:
        theme.text.muted,
    },

    transactionDescription: {
      color:
        theme.text.muted,
      marginTop: 3,
    },

    transactionAmountContainer: {
      alignItems: 'flex-end',
    },

    transactionAmount: {
      fontWeight: '800',
    },

    transactionStatus: {
      color:
        theme.text.muted,
      marginTop: 4,
      textTransform:
        'capitalize',
    },

    transactionLoading: {
      backgroundColor:
        theme.card.background ||
        theme.surface.default,
      borderRadius: 16,
      paddingVertical: 30,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor:
        theme.card.border ||
        theme.border.default,
    },

    transactionLoadingText: {
      marginTop: 10,
      color:
        theme.text.muted,
    },

    transactionEmpty: {
      backgroundColor:
        theme.card.background ||
        theme.surface.default,
      borderRadius: 16,
      paddingVertical: 30,
      paddingHorizontal: 20,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor:
        theme.card.border ||
        theme.border.default,
    },

    transactionEmptyTitle: {
      color:
        theme.text.secondary,
      marginTop: 10,
      marginBottom: 4,
      fontWeight: '700',
    },

    transactionEmptyText: {
      color:
        theme.text.muted,
      textAlign: 'center',
    },

    // =========================================================
    // SUMMARY
    // =========================================================

    summaryCards: {
      flexDirection: 'row',
      gap: 12,
      marginBottom: 24,
    },

    summaryCard: {
      flex: 1,
      padding: 20,
      backgroundColor:
        theme.card.background ||
        theme.surface.default,
    },

    summaryLabel: {
      color:
        theme.text.muted,
      marginBottom: 8,
      fontWeight: '500',
    },

    summaryAmount: {
      color:
        theme.text.primary,
      marginBottom: 4,
      fontWeight: '800',
    },

    summarySubtext: {
      color:
        theme.text.muted,
    },

    // =========================================================
    // FILTERS
    // =========================================================

    filterTabsContainer: {
      marginBottom: 24,
    },

    filterTabs: {
      flexDirection: 'row',
      backgroundColor:
        theme.surface.default,
      borderRadius: 12,
      padding: 4,
      borderWidth: 1,
      borderColor:
        theme.border.default,
    },

    filterTab: {
      paddingVertical: 10,
      paddingHorizontal: 16,
      borderRadius: 8,
      alignItems: 'center',
      minWidth: 100,
    },

    filterTabActive: {
      backgroundColor:
        theme.brand.primary,
    },

    filterTabText: {
      color:
        theme.text.secondary,
      fontWeight: '500',
    },

    filterTabTextActive: {
      color:
        theme.button.primaryText,
      fontWeight: '600',
    },

    // =========================================================
    // SCHEDULE LIST
    // =========================================================

    scheduleList: {
      marginBottom: 24,
    },

    scheduleCard: {
      padding: 16,
      marginBottom: 12,
      backgroundColor:
        theme.card.background ||
        theme.surface.default,
    },

    scheduleHeader: {
      flexDirection: 'row',
      justifyContent:
        'space-between',
      alignItems: 'flex-start',
      marginBottom: 16,
    },

    scheduleInfo: {
      flex: 1,
      marginRight: 12,
    },

    scheduleTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 6,
    },

    scheduleApartment: {
      color:
        theme.text.primary,
      marginLeft: 8,
      fontWeight: '700',
    },

    scheduleAddress: {
      color:
        theme.text.secondary,
      marginBottom: 12,
    },

    scheduleMeta: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 12,
    },

    metaItem: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    metaText: {
      color:
        theme.text.muted,
      marginLeft: 4,
    },

    scheduleAmountContainer: {
      alignItems: 'flex-end',
    },

    scheduleAmount: {
      color:
        theme.text.primary,
      marginBottom: 8,
      fontWeight: '800',
    },

    statusBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 20,
    },

    statusText: {
      fontWeight: '700',
      marginLeft: 4,
      textTransform:
        'uppercase',
    },

    scheduleDetails: {
      backgroundColor:
        theme.surface.sunken ||
        theme.background.sunken,
      borderRadius: 12,
      padding: 12,
      marginBottom: 16,
      borderWidth: 1,
      borderColor:
        theme.border.default,
    },

    detailRow: {
      flexDirection: 'row',
      justifyContent:
        'space-between',
      alignItems: 'center',
      marginBottom: 6,
    },

    detailLabel: {
      color:
        theme.text.muted,
    },

    detailValue: {
      color:
        theme.text.primary,
      fontWeight: '500',
    },

    bookingId: {
      color:
        theme.brand.primary,
      fontWeight: '600',
    },

    scheduleActions: {
      flexDirection: 'row',
      gap: 10,
    },

    viewButton: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent:
        'center',
      paddingVertical: 12,
      backgroundColor:
        theme.surface.default,
      borderRadius: 12,
      borderWidth: 1.5,
    },

    viewButtonText: {
      fontWeight: '600',
      marginLeft: 6,
    },

    receiptButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent:
        'center',
      paddingVertical: 12,
      paddingHorizontal: 16,
      backgroundColor:
        theme.surface.default,
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor:
        theme.status.success,
    },

    receiptButtonText: {
      color:
        theme.status.success,
      fontWeight: '600',
      marginLeft: 6,
    },

    payButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent:
        'center',
      paddingVertical: 12,
      paddingHorizontal: 20,
      borderRadius: 12,
      backgroundColor:
        theme.button
          .primaryBackground,
    },

    payButtonText: {
      color:
        theme.button.primaryText,
      fontWeight: '600',
      marginLeft: 6,
    },

    // =========================================================
    // EMPTY STATE
    // =========================================================

    emptyState: {
      alignItems: 'center',
      justifyContent:
        'center',
      paddingVertical: 60,
      backgroundColor:
        theme.card.background ||
        theme.surface.default,
      borderRadius: 16,
      paddingHorizontal: 20,
      borderWidth: 1,
      borderColor:
        theme.card.border ||
        theme.border.default,
    },

    emptyStateText: {
      color:
        theme.text.secondary,
      marginTop: 20,
      marginBottom: 8,
      fontWeight: '700',
    },

    emptyStateSubtext: {
      color:
        theme.text.muted,
      textAlign: 'center',
      lineHeight: 22,
    },

    // =========================================================
    // HELP
    // =========================================================

    helpSection: {
      borderRadius: 16,
      padding: 20,
      backgroundColor:
        theme.brand.primary,
    },

    helpHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 12,
    },

    helpTitle: {
      color:
        theme.text.inverse,
      marginLeft: 10,
      fontWeight: '700',
    },

    helpText: {
      color:
        theme.text.inverse,
      lineHeight: 20,
      marginBottom: 20,
      opacity: 0.9,
    },

    contactSupportButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent:
        'center',
      paddingVertical: 14,
      backgroundColor:
        theme.surface.default,
      borderRadius: 12,
    },

    contactSupportText: {
      color:
        theme.brand.primary,
      fontWeight: '600',
      marginLeft: 8,
    },
  });

export default PaymentHistory;