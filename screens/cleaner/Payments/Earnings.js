import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Image,
  Modal,
  Animated,
  Dimensions,
  Platform,
} from 'react-native';

import { MaterialCommunityIcons } from '@expo/vector-icons';

import {
  useNavigation,
  useFocusEffect,
} from '@react-navigation/native';

import userService from '../../../services/connection/userService';
import { AuthContext } from '../../../context/AuthContext';
import ROUTES from '../../../constants/routes';

import { formatAmountWithSymbol } from '../../../utils/formatAmountWithSymbol';
import { minutesToDuration } from '../../../utils/minuteToDuration';
import { tSafe } from '../../../utils/tSafe';

import { useTheme } from '../../../theme';
import { AppText } from '../../../ui';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

const Earnings = () => {
  const navigation = useNavigation();

  const {
    currentUserId,
    currency,
    currentUser,
  } = useContext(AuthContext);

  const { theme, isDark } = useTheme();

  const styles = useMemo(
    () => createStyles(theme, isDark),
    [theme, isDark]
  );

  // ------------------------------------------------------------
  // STATE
  // ------------------------------------------------------------

  const [selectedPeriod, setSelectedPeriod] = useState('week');

  const [earningsData, setEarningsData] = useState(null);

  const [loading, setLoading] = useState(true);

  const [refreshing, setRefreshing] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);

  const [selectedPayment, setSelectedPayment] = useState(null);

  const slideAnim = useRef(
    new Animated.Value(SCREEN_HEIGHT)
  ).current;

  const requestIdRef = useRef(0);

  const isMountedRef = useRef(true);

  /*
   * Mirror of earningsData for use inside async callbacks.
   * Reading the ref avoids putting earningsData in the
   * dependency list of fetchEarningsData, which is what
   * previously caused an infinite fetch/render loop.
   */
  const earningsDataRef = useRef(null);

  const setEarnings = useCallback(data => {
    earningsDataRef.current = data;
    setEarningsData(data);
  }, []);

  // ------------------------------------------------------------
  // PERIODS
  // ------------------------------------------------------------

  const periods = useMemo(
    () => [
      {
        id: 'week',
        label: tSafe('this_week', 'This Week'),
      },
      {
        id: 'month',
        label: tSafe('this_month', 'This Month'),
      },
      {
        id: 'quarter',
        label: tSafe('this_quarter', 'This Quarter'),
      },
      {
        id: 'year',
        label: tSafe('this_year', 'This Year'),
      },
    ],
    []
  );

  // ------------------------------------------------------------
  // EARNING TYPE
  // ------------------------------------------------------------

  const getEarningType = useCallback(payment => {
    if (
      payment?.type === 'replacement_compensation' ||
      payment?.service === 'Replacement Compensation'
    ) {
      return 'replacement_compensation';
    }

    return 'completed_cleaning';
  }, []);

  const isReplacementCompensation = useCallback(
    payment => (
      getEarningType(payment) === 'replacement_compensation'
    ),
    [getEarningType]
  );

  const getEarningTypeLabel = useCallback(
    payment => {
      if (isReplacementCompensation(payment)) {
        return tSafe(
          'replacement_compensation',
          'Replacement Compensation'
        );
      }

      return tSafe(
        'completed_cleaning_job',
        'Completed Cleaning Job'
      );
    },
    [isReplacementCompensation]
  );

  const getEarningTypeIcon = useCallback(
    payment => (
      isReplacementCompensation(payment)
        ? 'cash-refund'
        : 'broom'
    ),
    [isReplacementCompensation]
  );

  const getEarningTypeColor = useCallback(
    payment => (
      isReplacementCompensation(payment)
        ? theme.status.info
        : theme.status.success
    ),
    [isReplacementCompensation, theme]
  );

  // ------------------------------------------------------------
  // REPLACEMENT SOURCE
  // ------------------------------------------------------------

  const getReplacementSourceLabel = useCallback(source => {
    switch (String(source || '').toLowerCase()) {
      case 'ical':
      case 'ical_date_change':
        return tSafe('ical_change', 'iCal Change');

      case 'host_manual':
      case 'manual_schedule_change':
      case 'manual':
        return tSafe('manual_change', 'Manual Schedule Change');

      case 'cleaner_cancellation':
        return tSafe(
          'cleaner_cancellation',
          'Cleaner Cancellation'
        );

      case 'host_removal':
        return tSafe('host_removal', 'Host Removal');

      default:
        return tSafe('replacement', 'Replacement');
    }
  }, []);

  // ------------------------------------------------------------
  // PAYMENT IDENTITY
  // ------------------------------------------------------------

  const getPaymentIdentity = useCallback(payment => {
    /*
     * A Stripe PaymentIntent is the strongest transaction
     * identifier when it is available.
     */
    if (payment?.paymentIntentId) {
      return `intent:${payment.paymentIntentId}`;
    }

    /*
     * Otherwise use the payment record ID.
     */
    if (payment?.id) {
      return `payment:${payment.id}`;
    }

    /*
     * Last-resort fallback for records without identifiers.
     */
    return [
      payment?.type || payment?.service || 'payment',
      payment?.replacementRequestId || '',
      payment?.scheduleId || '',
      payment?.date || '',
      payment?.amount ?? '',
    ].join(':');
  }, []);

  // ------------------------------------------------------------
  // NORMALIZE AND DEDUPLICATE
  // ------------------------------------------------------------

  const normalizeEarningsData = useCallback(data => {
    const completedPayments = Array.isArray(data?.recentPayments)
      ? data.recentPayments.map(payment => ({
          ...payment,
          type: payment?.type || 'completed_cleaning',
          service: payment?.service || 'Completed Cleaning Job',
        }))
      : [];

    const replacementPayments = Array.isArray(
      data?.replacementPayments
    )
      ? data.replacementPayments.map(payment => ({
          ...payment,
          type: 'replacement_compensation',
          service: 'Replacement Compensation',
          status: payment?.status || 'paid',
        }))
      : [];

    const combinedPayments = [
      ...completedPayments,
      ...replacementPayments,
    ];

    const seenTransactions = new Set();

    const allPayments = combinedPayments.filter(payment => {
      const identity = getPaymentIdentity(payment);

      if (seenTransactions.has(identity)) {
        console.warn(
          '[EARNINGS] Duplicate transaction excluded:',
          identity
        );

        return false;
      }

      seenTransactions.add(identity);

      return true;
    });

    return {
      ...data,

      recentPayments: completedPayments,

      replacementPayments,

      allEarnings: allPayments,
    };
  }, [getPaymentIdentity]);

  // ------------------------------------------------------------
  // FALLBACK DATA
  // ------------------------------------------------------------

  const getFallbackData = useCallback(() => {
    const cleanerName = currentUser
      ? `${currentUser.firstname || ''} ${
          currentUser.lastname || ''
        }`.trim()
      : tSafe('cleaner', 'Cleaner');

    return {
      totalEarnings: 0,
      cleaningEarnings: 0,
      replacementCompensation: 0,

      completedJobs: 0,
      averageRating: 0,
      averageEarningsPerJob: 0,

      monthlyGrowth: 0,
      upcomingPayout: 0,

      payoutDate: new Date().toISOString().split('T')[0],

      earningsBreakdown: {
        week: 0,
        month: 0,
        quarter: 0,
        year: 0,
      },

      replacementCompensationBreakdown: {
        week: 0,
        month: 0,
        quarter: 0,
        year: 0,
      },

      recentPayments: [],
      replacementPayments: [],
      allEarnings: [],

      performance: {
        jobsCompleted: 0,
        repeatClients: 0,
        cancellationRate: 0,
        responseTime: 0,
        acceptanceRate: 0,
      },

      cleanerInfo: {
        name: cleanerName,
        avatar: currentUser?.avatar || '',
        badges: currentUser?.badges || [],
        rankingScore: currentUser?.ranking_score || 0,
      },
    };
  }, [currentUser]);

  // ------------------------------------------------------------
  // FETCH EARNINGS
  // ------------------------------------------------------------

  const fetchEarningsData = useCallback(
    async ({ refresh = false } = {}) => {
      if (!currentUserId) {
        if (isMountedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }

        return;
      }

      const requestId = ++requestIdRef.current;

      if (refresh) {
        setRefreshing(true);
      } else if (!earningsDataRef.current) {
        setLoading(true);
      }

      try {
        const response = await userService.getCleanerEarnings(
          currentUserId
        );

        /*
         * Ignore responses from older requests.
         */
        if (
          !isMountedRef.current ||
          requestId !== requestIdRef.current
        ) {
          return;
        }

        const responseData = response?.data || response || null;

        if (!responseData || typeof responseData !== 'object') {
          throw new Error('Invalid earnings API response');
        }

        const normalizedData = normalizeEarningsData(responseData);

        setEarnings(normalizedData);
      } catch (error) {
        console.error(
          '[EARNINGS] Failed to fetch earnings:',
          error?.response?.data || error?.message || error
        );

        if (
          isMountedRef.current &&
          requestId === requestIdRef.current
        ) {
          /*
           * Keep previously loaded data if a refresh fails.
           */
          if (!earningsDataRef.current) {
            setEarnings(getFallbackData());
          }
        }
      } finally {
        if (
          isMountedRef.current &&
          requestId === requestIdRef.current
        ) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [
      currentUserId,
      normalizeEarningsData,
      getFallbackData,
      setEarnings,
      // NOTE: earningsData intentionally removed from deps
    ]
  );

  /*
   * Keep a stable ref to the latest fetch function so the
   * focus effect never needs to re-run when the fetch
   * callback changes identity.
   */
  const fetchEarningsDataRef = useRef(fetchEarningsData);

  useEffect(() => {
    fetchEarningsDataRef.current = fetchEarningsData;
  }, [fetchEarningsData]);

  // ------------------------------------------------------------
  // SCREEN FOCUS
  // ------------------------------------------------------------

  useFocusEffect(
    useCallback(() => {
      isMountedRef.current = true;

      fetchEarningsDataRef.current();

      return () => {
        /*
         * Invalidate any request still running when leaving
         * this screen.
         */
        isMountedRef.current = false;
        requestIdRef.current += 1;
      };
    }, [])
  );

  // ------------------------------------------------------------
  // PULL TO REFRESH
  // ------------------------------------------------------------

  const onRefresh = useCallback(() => {
    fetchEarningsData({ refresh: true });
  }, [fetchEarningsData]);

  // ------------------------------------------------------------
  // CURRENCY
  // ------------------------------------------------------------

  const formatCurrency = useCallback(
    amount => formatAmountWithSymbol(
      Number(amount || 0),
      currency
    ),
    [currency]
  );

  // ------------------------------------------------------------
  // DATES
  // ------------------------------------------------------------

  const formatDate = useCallback(dateString => {
    if (!dateString) {
      return tSafe('date_unknown', 'Date unknown');
    }

    const date = new Date(dateString);

    if (Number.isNaN(date.getTime())) {
      return tSafe('invalid_date', 'Invalid date');
    }

    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }, []);

  const formatDateTime = useCallback(dateString => {
    if (!dateString) {
      return tSafe('date_unknown', 'Date unknown');
    }

    const date = new Date(dateString);

    if (Number.isNaN(date.getTime())) {
      return tSafe('invalid_date', 'Invalid date');
    }

    return date.toLocaleString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }, []);

  // ------------------------------------------------------------
  // PERIOD CALCULATIONS
  // ------------------------------------------------------------

  const getPeriodJobEarnings = useCallback(() => {
    return Number(
      earningsData?.earningsBreakdown?.[selectedPeriod] || 0
    );
  }, [earningsData, selectedPeriod]);

  const getPeriodCompensation = useCallback(() => {
    return Number(
      earningsData?.replacementCompensationBreakdown?.[
        selectedPeriod
      ] || 0
    );
  }, [earningsData, selectedPeriod]);

  const getPeriodEarnings = useCallback(() => {
    /*
     * The total is derived from the two breakdowns so the
     * displayed total reconciles with the displayed categories.
     */
    return (
      getPeriodJobEarnings() +
      getPeriodCompensation()
    );
  }, [getPeriodJobEarnings, getPeriodCompensation]);


  console.log('========== EARNINGS DEBUG ==========');

console.log(
  'Selected Period:',
  selectedPeriod
);

console.log(
  'Earnings Breakdown:',
  earningsData?.earningsBreakdown
);

console.log(
  'Period Job Earnings:',
  getPeriodJobEarnings()
);

console.log(
  'Period Compensation:',
  getPeriodCompensation()
);

console.log(
  'Period Total:',
  getPeriodEarnings()
);

console.log('====================================');

  // ------------------------------------------------------------
  // CLEANER INFORMATION
  // ------------------------------------------------------------

  const cleanerInfo = useMemo(() => {
    const fallbackName = currentUser
      ? `${currentUser.firstname || ''} ${
          currentUser.lastname || ''
        }`.trim()
      : tSafe('cleaner', 'Cleaner');

    return {
      name: earningsData?.cleanerInfo?.name || fallbackName,
      avatar:
        earningsData?.cleanerInfo?.avatar ||
        currentUser?.avatar ||
        '',
      badges: earningsData?.cleanerInfo?.badges || [],
      rankingScore:
        earningsData?.cleanerInfo?.rankingScore ??
        currentUser?.ranking_score ??
        0,
    };
  }, [earningsData, currentUser]);

  const recentEarnings = useMemo(
    () => earningsData?.allEarnings || [],
    [earningsData]
  );

  const currentPeriodLabel = useMemo(
    () => periods.find(
      period => period.id === selectedPeriod
    )?.label || '',
    [periods, selectedPeriod]
  );

  // ------------------------------------------------------------
  // PAYMENT MODAL
  // ------------------------------------------------------------

  const openPaymentModal = useCallback(payment => {
    setSelectedPayment(payment);
    setModalVisible(true);

    slideAnim.setValue(SCREEN_HEIGHT);

    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, [slideAnim]);

  const closePaymentModal = useCallback(() => {
    Animated.timing(slideAnim, {
      toValue: SCREEN_HEIGHT,
      duration: 250,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        setModalVisible(false);
        setSelectedPayment(null);
      }
    });
  }, [slideAnim]);

  // ------------------------------------------------------------
  // BADGES
  // ------------------------------------------------------------

  const renderBadges = () => {
    const badges = cleanerInfo.badges || [];

    if (!badges.length) {
      return null;
    }

    return (
      <View style={styles.badgesContainer}>
        {badges.slice(0, 3).map((badge, index) => (
          <View
            key={`badge-${String(badge)}-${index}`}
            style={styles.badge}
          >
            <MaterialCommunityIcons
              name="trophy"
              size={12}
              color={theme.status.warning}
            />

            <AppText
              variant="caption"
              style={styles.badgeText}
            >
              {badge}
            </AppText>
          </View>
        ))}

        {badges.length > 3 && (
          <AppText
            variant="caption"
            style={styles.moreBadgesText}
          >
            {tSafe('more_badges', '+{count} more', {
              count: badges.length - 3,
            })}
          </AppText>
        )}
      </View>
    );
  };

  // ------------------------------------------------------------
  // PAYMENT DETAIL ROW
  // ------------------------------------------------------------

  const renderDetailRow = (icon, label, value, valueStyle) => (
    <View style={styles.detailRow}>
      <MaterialCommunityIcons
        name={icon}
        size={20}
        color={theme.icon.muted}
      />

      <View style={styles.detailTextContainer}>
        <AppText
          variant="caption"
          style={styles.detailLabel}
        >
          {label}
        </AppText>

        <AppText
          variant="body"
          style={[styles.detailValue, valueStyle]}
        >
          {value || '—'}
        </AppText>
      </View>
    </View>
  );

  // ------------------------------------------------------------
  // LOADING
  // ------------------------------------------------------------

  if (loading && !earningsData) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator
          size="large"
          color={theme.brand.primary}
        />

        <AppText
          variant="body"
          style={styles.loadingText}
        >
          {tSafe(
            'loading_earnings',
            'Loading earnings data...'
          )}
        </AppText>
      </View>
    );
  }

  // ------------------------------------------------------------
  // SELECTED PAYMENT TYPE
  // ------------------------------------------------------------

  const selectedIsCompensation = selectedPayment
    ? isReplacementCompensation(selectedPayment)
    : false;

  const selectedPaymentColor = selectedPayment
    ? getEarningTypeColor(selectedPayment)
    : theme.status.success;

  // ------------------------------------------------------------
  // MAIN RENDER
  // ------------------------------------------------------------

  return (
    <View style={styles.container}>

      {/* HEADER */}

      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons
            name="arrow-left"
            size={24}
            color={theme.icon.active}
          />
        </TouchableOpacity>

        <View style={styles.headerUserInfo}>
          {cleanerInfo.avatar ? (
            <Image
              source={{ uri: cleanerInfo.avatar }}
              style={styles.userAvatar}
            />
          ) : (
            <View style={styles.userAvatarPlaceholder}>
              <MaterialCommunityIcons
                name="account"
                size={20}
                color={theme.text.inverse}
              />
            </View>
          )}

          <View style={styles.userTextContainer}>
            <AppText
              variant="body"
              style={styles.userName}
              numberOfLines={1}
            >
              {cleanerInfo.name}
            </AppText>

            <AppText
              variant="caption"
              style={styles.userSubtitle}
            >
              {tSafe('ranking_label', 'Ranking: {score}', {
                score: Number(
                  cleanerInfo.rankingScore || 0
                ).toFixed(1),
              })}
            </AppText>
          </View>
        </View>
      </View>

      {/* CONTENT */}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.brand.primary}
            colors={[theme.brand.primary]}
            progressBackgroundColor={theme.surface.elevated}
          />
        }
      >

        {/* PERIOD SELECTOR */}

        <View style={styles.periodSelector}>
          {periods.map(period => (
            <TouchableOpacity
              key={period.id}
              style={[
                styles.periodButton,
                selectedPeriod === period.id &&
                  styles.periodButtonActive,
              ]}
              onPress={() => setSelectedPeriod(period.id)}
              activeOpacity={0.8}
            >
              <AppText
                variant="caption"
                style={[
                  styles.periodButtonText,
                  selectedPeriod === period.id &&
                    styles.periodButtonTextActive,
                ]}
              >
                {period.label}
              </AppText>
            </TouchableOpacity>
          ))}
        </View>

        {/* EARNINGS SUMMARY */}

        <View style={styles.earningsCard}>
          <AppText
            variant="caption"
            style={styles.earningsLabel}
          >
            {tSafe(
              'total_earnings_label',
              'Total Earnings ({period})',
              { period: currentPeriodLabel }
            )}
          </AppText>

          <AppText
            variant="title"
            style={styles.earningsAmount}
          >
            {formatCurrency(getPeriodEarnings())}
          </AppText>

          <View style={styles.earningsTypeBreakdown}>
            <View style={styles.earningsTypeItem}>
              <View style={[
                styles.earningsTypeIcon,
                { backgroundColor: `${theme.status.success}30` },
              ]}>
                <MaterialCommunityIcons
                  name="broom"
                  size={18}
                  color={theme.status.success}
                />
              </View>

              <View style={styles.earningsTypeInfo}>
                <AppText
                  variant="caption"
                  style={styles.earningsTypeLabel}
                >
                  {tSafe('job_earnings', 'Job Earnings')}
                </AppText>

                <AppText
                  variant="body"
                  style={styles.earningsTypeAmount}
                >
                  {formatCurrency(getPeriodJobEarnings())}
                </AppText>
              </View>
            </View>

            <View style={styles.earningsTypeItem}>
              <View style={[
                styles.earningsTypeIcon,
                { backgroundColor: `${theme.status.info}30` },
              ]}>
                <MaterialCommunityIcons
                  name="cash-refund"
                  size={18}
                  color={theme.status.info}
                />
              </View>

              <View style={styles.earningsTypeInfo}>
                <AppText
                  variant="caption"
                  style={styles.earningsTypeLabel}
                >
                  {tSafe('compensation', 'Compensation')}
                </AppText>

                <AppText
                  variant="body"
                  style={styles.earningsTypeAmount}
                >
                  {formatCurrency(getPeriodCompensation())}
                </AppText>
              </View>
            </View>
          </View>

          <View style={styles.earningsStats}>
            <View style={styles.stat}>
              <MaterialCommunityIcons
                name="check-circle"
                size={16}
                color={theme.status.success}
              />

              <AppText
                variant="caption"
                style={styles.statText}
              >
                {tSafe('jobs_count', '{count} jobs', {
                  count: earningsData?.completedJobs || 0,
                })}
              </AppText>
            </View>

            <View style={styles.stat}>
              <MaterialCommunityIcons
                name="star"
                size={16}
                color={theme.status.warning}
              />

              <AppText
                variant="caption"
                style={styles.statText}
              >
                {tSafe('rating_label', '{rating} rating', {
                  rating: Number(
                    earningsData?.averageRating || 0
                  ).toFixed(1),
                })}
              </AppText>
            </View>

            <View style={styles.stat}>
              <MaterialCommunityIcons
                name="trending-up"
                size={16}
                color={theme.status.success}
              />

              <AppText
                variant="caption"
                style={styles.statText}
              >
                {tSafe('per_job', '{amount}/job', {
                  amount: formatCurrency(
                    earningsData?.averageEarningsPerJob || 0
                  ),
                })}
              </AppText>
            </View>
          </View>

          {renderBadges()}
        </View>

        {/* UPCOMING PAYOUT */}

        <View style={styles.payoutCard}>
          <View style={styles.payoutHeader}>
            <MaterialCommunityIcons
              name="cash-fast"
              size={24}
              color={theme.icon.active}
            />

            <View style={styles.payoutInfo}>
              <AppText
                variant="caption"
                style={styles.payoutLabel}
              >
                {tSafe('next_payout', 'Next Payout')}
              </AppText>

              <AppText
                variant="title"
                style={styles.payoutAmount}
              >
                {formatCurrency(earningsData?.upcomingPayout || 0)}
              </AppText>
            </View>
          </View>

          <View style={styles.payoutDetails}>
            <AppText
              variant="caption"
              style={styles.payoutDate}
            >
              {tSafe('processing_on', 'Processing on {date}', {
                date: formatDate(earningsData?.payoutDate),
              })}
            </AppText>

            {Number(earningsData?.monthlyGrowth || 0) !== 0 && (
              <AppText
                variant="caption"
                style={
                  earningsData.monthlyGrowth > 0
                    ? styles.growthText
                    : styles.growthTextNegative
                }
              >
                {earningsData.monthlyGrowth > 0 ? '↑ ' : '↓ '}
                {Number(
                  earningsData.monthlyGrowth
                ).toFixed(1)}%
              </AppText>
            )}
          </View>
        </View>

        {/* PERFORMANCE */}

        <View style={styles.section}>
          <AppText
            variant="title"
            style={styles.sectionTitle}
          >
            {tSafe('performance_metrics', 'Performance Metrics')}
          </AppText>

          <View style={styles.metricsGrid}>
            {[
              {
                value: earningsData?.performance?.jobsCompleted || 0,
                label: tSafe('jobs_completed', 'Jobs Completed'),
              },
              {
                value: earningsData?.performance?.repeatClients || 0,
                label: tSafe('repeat_clients', 'Repeat Clients'),
              },
              {
                value: `${(
                  Number(
                    earningsData?.performance?.cancellationRate || 0
                  ) * 100
                ).toFixed(1)}%`,
                label: tSafe('cancellation_rate', 'Cancellation Rate'),
              },
              {
                value: minutesToDuration(
                  earningsData?.performance?.responseTime
                ) || '0 min',
                label: tSafe('avg_response', 'Avg. Response'),
              },
              {
                value: `${(
                  Number(
                    earningsData?.performance?.acceptanceRate || 0
                  ) * 100
                ).toFixed(0)}%`,
                label: tSafe(
                  'job_acceptance_rate',
                  'Job Acceptance Rate'
                ),
                fullWidth: true,
              },
            ].map((metric, index) => (
              <View
                key={`metric-${index}`}
                style={[
                  styles.metricCard,
                  metric.fullWidth && styles.fullWidthMetric,
                ]}
              >
                <AppText
                  variant="title"
                  style={styles.metricValue}
                >
                  {metric.value}
                </AppText>

                <AppText
                  variant="caption"
                  style={styles.metricLabel}
                >
                  {metric.label}
                </AppText>
              </View>
            ))}
          </View>
        </View>

        {/* RECENT EARNINGS */}

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <AppText
              variant="title"
              style={styles.sectionTitle}
            >
              {tSafe('recent_earnings', 'Recent Earnings')}
            </AppText>

            <TouchableOpacity
              onPress={() => navigation.navigate(
                ROUTES.cleaner_payment_history
              )}
            >
              <AppText
                variant="caption"
                style={styles.seeAllText}
              >
                {tSafe('see_all', 'See All')}
              </AppText>
            </TouchableOpacity>
          </View>

          {recentEarnings.length > 0 ? (
            recentEarnings.slice(0, 3).map(payment => {
              const compensation =
                isReplacementCompensation(payment);

              const typeColor =
                getEarningTypeColor(payment);

              const identity =
                getPaymentIdentity(payment);

              const paymentKey =
                `${getEarningType(payment)}-${identity}`;

              return (
                <TouchableOpacity
                  key={paymentKey}
                  style={styles.paymentItem}
                  onPress={() => openPaymentModal(payment)}
                  activeOpacity={0.7}
                >
                  <View style={[
                    styles.paymentIcon,
                    { backgroundColor: `${typeColor}18` },
                  ]}>
                    <MaterialCommunityIcons
                      name={getEarningTypeIcon(payment)}
                      size={20}
                      color={typeColor}
                    />
                  </View>

                  <View style={styles.paymentDetails}>
                    <AppText
                      variant="body"
                      style={styles.paymentService}
                      numberOfLines={1}
                    >
                      {getEarningTypeLabel(payment)}
                    </AppText>

                    <AppText
                      variant="caption"
                      style={styles.paymentClient}
                      numberOfLines={1}
                    >
                      {compensation
                        ? getReplacementSourceLabel(payment.source)
                        : payment.apartment_name ||
                          tSafe('cleaning_service', 'Cleaning Service')}
                    </AppText>

                    <AppText
                      variant="caption"
                      style={styles.paymentDate}
                    >
                      {formatDate(payment.date)}
                      {!compensation && payment.duration
                        ? ` • ${minutesToDuration(payment.duration)}`
                        : ''}
                    </AppText>
                  </View>

                  <View style={styles.paymentAmountContainer}>
                    <AppText
                      variant="body"
                      style={[
                        styles.paymentAmount,
                        { color: typeColor },
                      ]}
                    >
                      +{formatCurrency(payment.amount)}
                    </AppText>

                    <MaterialCommunityIcons
                      name="chevron-right"
                      size={20}
                      color={theme.icon.muted}
                    />
                  </View>
                </TouchableOpacity>
              );
            })
          ) : (
            <View style={styles.emptyState}>
              <MaterialCommunityIcons
                name="cash-remove"
                size={48}
                color={theme.icon.muted}
              />

              <AppText
                variant="body"
                style={styles.emptyStateText}
              >
                {tSafe('no_recent_payments', 'No recent earnings')}
              </AppText>

              <AppText
                variant="caption"
                style={styles.emptyStateSubtext}
              >
                {tSafe(
                  'complete_jobs_to_see_earnings',
                  'Complete jobs to see your earnings here'
                )}
              </AppText>
            </View>
          )}
        </View>

        {/* QUICK ACTIONS */}

        <View style={styles.quickActions}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => navigation.navigate(
              ROUTES.cleaner_earning_detail_report
            )}
          >
            <MaterialCommunityIcons
              name="chart-box"
              size={24}
              color={theme.icon.active}
            />

            <AppText
              variant="caption"
              style={styles.actionText}
            >
              {tSafe('detailed_reports', 'Detailed Reports')}
            </AppText>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => navigation.navigate(
              ROUTES.cleaner_payout_settings
            )}
          >
            <MaterialCommunityIcons
              name="bank-outline"
              size={24}
              color={theme.icon.active}
            />

            <AppText
              variant="caption"
              style={styles.actionText}
            >
              {tSafe('payout_settings', 'Payout Settings')}
            </AppText>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => navigation.navigate(
              ROUTES.cleaner_tax_document
            )}
          >
            <MaterialCommunityIcons
              name="file-document"
              size={24}
              color={theme.icon.active}
            />

            <AppText
              variant="caption"
              style={styles.actionText}
            >
              {tSafe('tax_documents', 'Tax Documents')}
            </AppText>
          </TouchableOpacity>
        </View>

        {/* LIFETIME EARNINGS */}

        <View style={styles.lifetimeEarnings}>
          <View style={styles.lifetimeHeader}>
            <MaterialCommunityIcons
              name="trophy"
              size={20}
              color={theme.status.warning}
            />

            <AppText
              variant="body"
              style={styles.lifetimeTitle}
            >
              {tSafe('lifetime_earnings', 'Lifetime Earnings')}
            </AppText>
          </View>

          <AppText
            variant="title"
            style={styles.lifetimeAmount}
          >
            {formatCurrency(earningsData?.totalEarnings || 0)}
          </AppText>

          <AppText
            variant="caption"
            style={styles.lifetimeSubtitle}
          >
            {tSafe(
              'total_from_jobs_and_compensation',
              'Total from completed jobs and replacement compensation'
            )}
          </AppText>

          <View style={styles.lifetimeBreakdown}>
            <View style={styles.lifetimeBreakdownItem}>
              <View style={[
                styles.lifetimeDot,
                { backgroundColor: theme.status.success },
              ]} />

              <AppText
                variant="caption"
                style={styles.lifetimeBreakdownLabel}
              >
                {tSafe('completed_jobs', 'Completed Jobs')}
              </AppText>

              <AppText
                variant="body"
                style={styles.lifetimeBreakdownAmount}
              >
                {formatCurrency(earningsData?.cleaningEarnings || 0)}
              </AppText>
            </View>

            <View style={styles.lifetimeBreakdownItem}>
              <View style={[
                styles.lifetimeDot,
                { backgroundColor: theme.status.info },
              ]} />

              <AppText
                variant="caption"
                style={styles.lifetimeBreakdownLabel}
              >
                {tSafe(
                  'replacement_compensation',
                  'Replacement Compensation'
                )}
              </AppText>

              <AppText
                variant="body"
                style={styles.lifetimeBreakdownAmount}
              >
                {formatCurrency(
                  earningsData?.replacementCompensation || 0
                )}
              </AppText>
            </View>
          </View>
        </View>

      </ScrollView>

      {/* PAYMENT DETAILS MODAL */}

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={closePaymentModal}
        statusBarTranslucent
      >
        <View
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={closePaymentModal}
        >
          <View style={styles.modalOverlay}>
        <Animated.View
          style={[
            styles.modalContainer,
            {
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          <TouchableOpacity
            style={styles.modalCloseButton}
            onPress={closePaymentModal}
            activeOpacity={0.7}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityRole="button"
            accessibilityLabel={tSafe('close', 'Close')}
          >
            <MaterialCommunityIcons
              name="close"
              size={22}
              color={theme.icon.default}
            />
          </TouchableOpacity>

          <View style={styles.dragHandleContainer}>
            <View style={styles.dragHandle} />
          </View>

            <ScrollView
              style={styles.modalContent}
              showsVerticalScrollIndicator={false}
              bounces={false}
            >
              {selectedPayment && (
                <>
                  <View style={styles.modalHeader}>
                    <View style={[
                      styles.modalPaymentIcon,
                      {
                        backgroundColor:
                          `${selectedPaymentColor}18`,
                      },
                    ]}>
                      <MaterialCommunityIcons
                        name={getEarningTypeIcon(selectedPayment)}
                        size={32}
                        color={selectedPaymentColor}
                      />
                    </View>

                    <AppText
                      variant="title"
                      style={styles.modalPaymentAmount}
                    >
                      +{formatCurrency(selectedPayment.amount)}
                    </AppText>

                    <AppText
                      variant="caption"
                      style={[
                        styles.modalPaymentStatus,
                        {
                          color: selectedPaymentColor,
                          backgroundColor:
                            `${selectedPaymentColor}18`,
                        },
                      ]}
                    >
                      {getEarningTypeLabel(selectedPayment)}
                    </AppText>
                  </View>

                  <View style={styles.divider} />

                  <View style={styles.detailsSection}>
                    <AppText
                      variant="body"
                      style={styles.sectionLabel}
                    >
                      {tSafe('earning_details', 'Earning Details')}
                    </AppText>

                    {renderDetailRow(
                      getEarningTypeIcon(selectedPayment),
                      tSafe('earning_type', 'Earning Type'),
                      getEarningTypeLabel(selectedPayment),
                      { color: selectedPaymentColor }
                    )}

                    {selectedIsCompensation && (
                      <>
                        {renderDetailRow(
                          'swap-horizontal',
                          tSafe('reason', 'Reason'),
                          getReplacementSourceLabel(
                            selectedPayment.source
                          )
                        )}

                        <View style={styles.compensationNotice}>
                          <MaterialCommunityIcons
                            name="information-outline"
                            size={20}
                            color={theme.status.info}
                          />

                          <AppText
                            variant="caption"
                            style={styles.compensationNoticeText}
                          >
                            {tSafe(
                              'replacement_compensation_explanation',
                              'This payment is compensation associated with a replacement cleaning event.'
                            )}
                          </AppText>
                        </View>
                      </>
                    )}

                    {renderDetailRow(
                      'home',
                      tSafe('property', 'Property'),
                      selectedPayment.apartment_name ||
                        selectedPayment.property_name ||
                        tSafe('unknown_property', 'Unknown Property')
                    )}

                    {renderDetailRow(
                      'account',
                      tSafe('client', 'Client'),
                      selectedPayment.client ||
                        tSafe('anonymous', 'Anonymous')
                    )}

                    {!selectedIsCompensation && (
                      renderDetailRow(
                        'clock-outline',
                        tSafe('duration', 'Duration'),
                        minutesToDuration(selectedPayment.duration) ||
                          tSafe('two_hours', '2 hours')
                      )
                    )}

                    {renderDetailRow(
                      'calendar',
                      tSafe('date_time', 'Date & Time'),
                      formatDateTime(selectedPayment.date)
                    )}

                    {renderDetailRow(
                      'check-circle',
                      tSafe('status', 'Status'),
                      selectedIsCompensation
                        ? tSafe('paid', 'Paid')
                        : tSafe('completed', 'Completed'),
                      styles.statusCompleted
                    )}

                    {selectedPayment.paymentIntentId &&
                      renderDetailRow(
                        'credit-card-check',
                        'Payment Intent',
                        selectedPayment.paymentIntentId,
                        styles.detailValueSmall
                      )}
                  </View>

                  {selectedIsCompensation && (
                    <View style={styles.detailsSection}>
                      <AppText
                        variant="body"
                        style={styles.sectionLabel}
                      >
                        {tSafe(
                          'replacement_information',
                          'Replacement Information'
                        )}
                      </AppText>

                      {selectedPayment.policyVersion &&
                        renderDetailRow(
                          'shield-check',
                          tSafe('policy_version', 'Policy Version'),
                          selectedPayment.policyVersion,
                          styles.detailValueSmall
                        )}

                      {selectedPayment.policyRuleId &&
                        renderDetailRow(
                          'file-document-outline',
                          tSafe('policy_rule', 'Policy Rule'),
                          selectedPayment.policyRuleId,
                          styles.detailValueSmall
                        )}

                      {selectedPayment.replacementRequestId &&
                        renderDetailRow(
                          'swap-horizontal',
                          tSafe(
                            'replacement_request',
                            'Replacement Request'
                          ),
                          selectedPayment.replacementRequestId,
                          styles.detailValueSmall
                        )}

                      {selectedPayment.scheduleId &&
                        renderDetailRow(
                          'calendar-check',
                          tSafe('schedule_id', 'Schedule ID'),
                          selectedPayment.scheduleId,
                          styles.detailValueSmall
                        )}
                    </View>
                  )}

                  {selectedPayment.notes && (
                    <View style={styles.detailsSection}>
                      <AppText
                        variant="body"
                        style={styles.sectionLabel}
                      >
                        {tSafe('notes', 'Notes')}
                      </AppText>

                      <View style={styles.notesContainer}>
                        <AppText
                          variant="caption"
                          style={styles.notesText}
                        >
                          {selectedPayment.notes}
                        </AppText>
                      </View>
                    </View>
                  )}

                  <View style={styles.modalActions}>
                    <TouchableOpacity
                      style={[
                        styles.modalActionButton,
                        styles.secondaryAction,
                      ]}
                      onPress={closePaymentModal}
                    >
                      <AppText
                        variant="body"
                        style={styles.secondaryActionText}
                      >
                        {tSafe('close', 'Close')}
                      </AppText>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </ScrollView>
          </Animated.View>
          </View>
        </View>
        
      </Modal>
    </View>
  );
};

// ============================================================
// THEME-AWARE STYLES
// ============================================================

const createStyles = (theme, isDark) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background.default,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 60,
    paddingBottom: 16,
    backgroundColor: theme.surface.default,
    borderBottomWidth: 1,
    borderBottomColor: theme.divider,
  },

  backButton: {
    padding: 8,
  },

  headerUserInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 12,
  },

  userTextContainer: {
    flex: 1,
  },

  userAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },

  userAvatarPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.brand.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },

  userName: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.text.primary,
  },

  userSubtitle: {
    fontSize: 12,
    color: theme.text.secondary,
    marginTop: 2,
  },

  scrollView: {
    flex: 1,
  },

  content: {
    padding: 16,
    paddingBottom: 32,
  },

  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.background.default,
  },

  loadingText: {
    marginTop: 16,
    color: theme.text.secondary,
  },

  periodSelector: {
    flexDirection: 'row',
    marginBottom: 20,
    backgroundColor: theme.surface.elevated,
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: theme.border.default,
  },

  periodButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: 10,
    alignItems: 'center',
  },

  periodButtonActive: {
    backgroundColor: theme.brand.primary,
  },

  periodButtonText: {
    fontSize: 12,
    fontWeight: '500',
    color: theme.text.secondary,
    textAlign: 'center',
  },

  periodButtonTextActive: {
    color: theme.text.inverse,
    fontWeight: '600',
  },

  earningsCard: {
    backgroundColor: theme.brand.secondary,
    borderRadius: 18,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: `${theme.brand.primary}60`,
  },

  earningsLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 8,
  },

  earningsAmount: {
    fontSize: 32,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 16,
    lineHeight: 34,
  },

  earningsTypeBreakdown: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },

  earningsTypeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },

  earningsTypeIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
  },

  earningsTypeInfo: {
    marginLeft: 10,
    flex: 1,
  },

  earningsTypeLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },

  earningsTypeAmount: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '800',
    marginTop: 3,
  },

  earningsStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },

  stat: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  statText: {
    fontSize: 12,
    color: '#FFFFFF',
    marginLeft: 4,
    fontWeight: '600',
  },

  badgesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
  },

  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 12,
    marginRight: 8,
    marginBottom: 4,
  },

  badgeText: {
    fontSize: 11,
    color: '#FFFFFF',
    marginLeft: 4,
    fontWeight: '600',
  },

  moreBadgesText: {
    fontSize: 11,
    color: '#FFFFFF',
    fontWeight: '600',
  },

  payoutCard: {
    backgroundColor: theme.card.background,
    borderRadius: 14,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: theme.card.border,
  },

  payoutHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },

  payoutInfo: {
    marginLeft: 12,
    flex: 1,
  },

  payoutLabel: {
    fontSize: 14,
    color: theme.text.secondary,
    marginBottom: 4,
  },

  payoutAmount: {
    fontSize: 24,
    fontWeight: '700',
    color: theme.text.primary,
  },

  payoutDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  payoutDate: {
    fontSize: 12,
    color: theme.text.muted,
  },

  growthText: {
    fontSize: 12,
    color: theme.status.success,
    fontWeight: '600',
  },

  growthTextNegative: {
    fontSize: 12,
    color: theme.status.error,
    fontWeight: '600',
  },

  section: {
    marginBottom: 24,
  },

  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: theme.text.primary,
    marginBottom: 12,
  },

  seeAllText: {
    fontSize: 14,
    color: theme.brand.primary,
    fontWeight: '600',
  },

  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },

  metricCard: {
    flex: 1,
    minWidth: '47%',
    backgroundColor: theme.card.background,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.card.border,
  },

  fullWidthMetric: {
    minWidth: '100%',
  },

  metricValue: {
    fontSize: 20,
    fontWeight: '700',
    color: theme.text.primary,
    marginBottom: 4,
  },

  metricLabel: {
    fontSize: 12,
    color: theme.text.secondary,
    textAlign: 'center',
  },

  paymentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: theme.divider,
  },

  paymentIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },

  paymentDetails: {
    flex: 1,
    minWidth: 0,
  },

  paymentService: {
    fontSize: 15,
    fontWeight: '600',
    color: theme.text.primary,
    marginBottom: 4,
  },

  paymentClient: {
    fontSize: 13,
    color: theme.text.secondary,
    marginBottom: 2,
  },

  paymentDate: {
    fontSize: 12,
    color: theme.text.muted,
  },

  paymentAmountContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
  },

  paymentAmount: {
    fontSize: 15,
    fontWeight: '700',
    marginRight: 8,
  },

  emptyState: {
    alignItems: 'center',
    padding: 40,
    backgroundColor: theme.surface.sunken || theme.background.sunken,
    borderRadius: 14,
    marginTop: 8,
  },

  emptyStateText: {
    fontSize: 16,
    color: theme.text.secondary,
    marginTop: 12,
    fontWeight: '500',
  },

  emptyStateSubtext: {
    fontSize: 14,
    color: theme.text.muted,
    marginTop: 4,
    textAlign: 'center',
  },

  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },

  actionButton: {
    flex: 1,
    alignItems: 'center',
    padding: 12,
    backgroundColor: theme.card.background,
    borderRadius: 14,
    marginHorizontal: 4,
    borderWidth: 1,
    borderColor: theme.card.border,
  },

  actionText: {
    fontSize: 12,
    color: theme.brand.primary,
    marginTop: 8,
    textAlign: 'center',
    fontWeight: '600',
  },

  lifetimeEarnings: {
    backgroundColor: theme.card.background,
    borderRadius: 14,
    padding: 20,
    borderWidth: 1,
    borderColor: theme.card.border,
  },

  lifetimeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },

  lifetimeTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.text.primary,
    marginLeft: 8,
  },

  lifetimeAmount: {
    fontSize: 28,
    fontWeight: '700',
    color: theme.text.primary,
    marginBottom: 4,
    lineHeight: 34,
  },

  lifetimeSubtitle: {
    fontSize: 14,
    color: theme.text.secondary,
    marginBottom: 16,
  },

  lifetimeBreakdown: {
    borderTopWidth: 1,
    borderTopColor: theme.divider,
    paddingTop: 14,
  },

  lifetimeBreakdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },

  lifetimeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },

  lifetimeBreakdownLabel: {
    flex: 1,
    fontSize: 13,
    color: theme.text.secondary,
  },

  lifetimeBreakdownAmount: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.text.primary,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },

  modalContainer: {
    backgroundColor: theme.surface.elevated,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: SCREEN_HEIGHT * 0.85,
    paddingBottom: Platform.OS === 'ios' ? 34 : 24,
  },

  dragHandleContainer: {
    alignItems: 'center',
    paddingVertical: 12,
  },

  dragHandle: {
    width: 40,
    height: 4,
    backgroundColor: theme.border.strong,
    borderRadius: 2,
  },

  modalContent: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },

  modalHeader: {
    alignItems: 'center',
    paddingVertical: 24,
  },

  modalPaymentIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },

  modalPaymentAmount: {
    fontSize: 36,
    fontWeight: '700',
    color: theme.text.primary,
    marginBottom: 8,
    lineHeight:34
  },

  modalPaymentStatus: {
    fontSize: 14,
    fontWeight: '600',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
    overflow: 'hidden',
  },

  divider: {
    height: 1,
    backgroundColor: theme.divider,
    marginVertical: 8,
  },

  detailsSection: {
    marginTop: 24,
  },

  sectionLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.text.primary,
    marginBottom: 16,
  },

  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },

  detailTextContainer: {
    flex: 1,
    marginLeft: 12,
  },

  detailLabel: {
    fontSize: 14,
    color: theme.text.muted,
    marginBottom: 4,
  },

  detailValue: {
    fontSize: 16,
    color: theme.text.primary,
    fontWeight: '500',
  },

  detailValueSmall: {
    fontSize: 12,
    color: theme.text.secondary,
    fontWeight: '400',
  },

  statusCompleted: {
    color: theme.status.success,
  },

  compensationNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: `${theme.status.info}14`,
    borderRadius: 12,
    padding: 14,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: `${theme.status.info}25`,
  },

  compensationNoticeText: {
    flex: 1,
    marginLeft: 10,
    fontSize: 13,
    lineHeight: 19,
    color: theme.text.secondary,
  },

  notesContainer: {
    backgroundColor: theme.surface.selected,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border.default,
  },

  notesText: {
    fontSize: 14,
    color: theme.text.secondary,
    lineHeight: 20,
  },

  modalActions: {
    marginTop: 32,
    gap: 12,
  },

  modalActionButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 14,
    paddingVertical: 16,
    gap: 8,
  },

  secondaryAction: {
    backgroundColor: theme.surface.selected,
    borderWidth: 1,
    borderColor: theme.border.default,
  },

  secondaryActionText: {
    color: theme.text.secondary,
    fontSize: 16,
    fontWeight: '500',
  },

  modalCloseButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.surface.elevated,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
    borderWidth: 1,
    borderColor: theme.border.default,
  },
});

export default Earnings;




// import React, {
//   useState,
//   useEffect,
//   useContext,
//   useMemo,
// } from 'react';

// import {
//   View,
//   ScrollView,
//   StyleSheet,
//   TouchableOpacity,
//   ActivityIndicator,
//   RefreshControl,
//   Image,
//   Modal,
//   Animated,
//   Dimensions,
//   Platform,
// } from 'react-native';

// import { MaterialCommunityIcons } from '@expo/vector-icons';

// import {
//   useRoute,
//   useNavigation,
//   useFocusEffect,
// } from '@react-navigation/native';

// import userService from '../../../services/connection/userService';
// import { AuthContext } from '../../../context/AuthContext';
// import ROUTES from '../../../constants/routes';

// import { formatAmountWithSymbol } from '../../../utils/formatAmountWithSymbol';
// import { minutesToDuration } from '../../../utils/minuteToDuration';
// import { tSafe } from '../../../utils/tSafe';

// import { useTheme } from '../../../theme';
// import { AppText } from '../../../ui';

// const { height } = Dimensions.get('window');

// const Earnings = () => {
//   const route = useRoute();
//   const navigation = useNavigation();

//   const {
//     bookingId,
//     notificationId,
//   } = route.params || {};

//   const {
//     currentUserId,
//     currency,
//     currentUser,
//     geolocationData,
//   } = useContext(AuthContext);

//   const { theme, isDark } = useTheme();

//   const styles = createStyles(theme, isDark);

//   const [selectedPeriod, setSelectedPeriod] =
//     useState('week');

//   const [earningsData, setEarningsData] =
//     useState(null);

//   const [loading, setLoading] =
//     useState(true);

//   const [refreshing, setRefreshing] =
//     useState(false);

//   const [modalVisible, setModalVisible] =
//     useState(false);

//   const [selectedPayment, setSelectedPayment] =
//     useState(null);

//   const [slideAnim] =
//     useState(
//       new Animated.Value(height)
//     );

//   // ============================================================
//   // PERIODS
//   // ============================================================

//   const periods = useMemo(
//     () => [
//       {
//         id: 'week',
//         label: tSafe(
//           'this_week',
//           'This Week'
//         ),
//       },
//       {
//         id: 'month',
//         label: tSafe(
//           'this_month',
//           'This Month'
//         ),
//       },
//       {
//         id: 'quarter',
//         label: tSafe(
//           'this_quarter',
//           'This Quarter'
//         ),
//       },
//       {
//         id: 'year',
//         label: tSafe(
//           'this_year',
//           'This Year'
//         ),
//       },
//     ],
//     []
//   );

//   // ============================================================
//   // EARNING TYPE HELPERS
//   // ============================================================

//   const getEarningType = payment => {
//     if (
//       payment?.type ===
//         'replacement_compensation' ||
//       payment?.service ===
//         'Replacement Compensation'
//     ) {
//       return 'replacement_compensation';
//     }

//     return 'completed_cleaning';
//   };

//   const isReplacementCompensation =
//     payment => {
//       return (
//         getEarningType(payment) ===
//         'replacement_compensation'
//       );
//     };

//   const getEarningTypeLabel = payment => {
//     if (
//       isReplacementCompensation(
//         payment
//       )
//     ) {
//       return tSafe(
//         'replacement_compensation',
//         'Replacement Compensation'
//       );
//     }

//     return tSafe(
//       'completed_cleaning_job',
//       'Completed Cleaning Job'
//     );
//   };

//   const getEarningTypeIcon = payment => {
//     if (
//       isReplacementCompensation(
//         payment
//       )
//     ) {
//       return 'cash-refund';
//     }

//     return 'broom';
//   };

//   const getEarningTypeColor = payment => {
//     if (
//       isReplacementCompensation(
//         payment
//       )
//     ) {
//       return theme.status.info;
//     }

//     return theme.status.success;
//   };

//   // ============================================================
//   // REPLACEMENT SOURCE
//   // ============================================================

//   const getReplacementSourceLabel =
//     source => {
//       switch (
//         String(source || '')
//           .toLowerCase()
//       ) {
//         case 'ical':
//         case 'ical_date_change':
//           return tSafe(
//             'ical_change',
//             'iCal Change'
//           );

//         case 'host_manual':
//         case 'manual_schedule_change':
//         case 'manual':
//           return tSafe(
//             'manual_change',
//             'Manual Schedule Change'
//           );

//         case 'cleaner_cancellation':
//           return tSafe(
//             'cleaner_cancellation',
//             'Cleaner Cancellation'
//           );

//         case 'host_removal':
//           return tSafe(
//             'host_removal',
//             'Host Removal'
//           );

//         default:
//           return tSafe(
//             'replacement',
//             'Replacement'
//           );
//       }
//     };

//   // ============================================================
//   // NORMALIZE EARNINGS
//   // ============================================================

//   const normalizeEarningsData =
//     data => {
//       const completedPayments =
//         Array.isArray(
//           data?.recentPayments
//         )
//           ? data.recentPayments.map(
//               payment => ({
//                 ...payment,

//                 type:
//                   payment?.type ||
//                   'completed_cleaning',

//                 service:
//                   payment?.service ||
//                   'Completed Cleaning Job',
//               })
//             )
//           : [];

//       const replacementPayments =
//         Array.isArray(
//           data?.replacementPayments
//         )
//           ? data.replacementPayments.map(
//               payment => ({
//                 ...payment,

//                 type:
//                   'replacement_compensation',

//                 service:
//                   'Replacement Compensation',

//                 status:
//                   payment?.status ||
//                   'paid',
//               })
//             )
//           : [];

//       // const allPayments = [
//       //   ...completedPayments,
//       //   ...replacementPayments,
//       // ];

//       const seenPaymentIds = new Set();

//         const allPayments = [
//           ...completedPayments,
//           ...replacementPayments,
//         ].filter(payment => {
//           // Keep records without an ID rather than accidentally
//           // treating unrelated records as duplicates.
//           if (!payment?.id) {
//             return true;
//           }

//           const uniqueKey = `${payment.type || 'payment'}-${payment.id}`;

//           if (seenPaymentIds.has(uniqueKey)) {
//             console.warn(
//               '[EARNINGS] Duplicate payment removed:',
//               uniqueKey
//             );

//             return false;
//           }

//           seenPaymentIds.add(uniqueKey);
//           return true;
//         });

//       const replacementIdCounts = {};

//       replacementPayments.forEach(payment => {
//         const id = payment?.id;

//         replacementIdCounts[id] = (replacementIdCounts[id] || 0) + 1;
//       });

//       console.log(
//         '[EARNINGS DEBUG] Replacement payment duplicates:',
//         Object.entries(replacementIdCounts).filter(([id, count]) => count > 1)
//       );

//       console.log(
//         '[EARNINGS DEBUG] Replacement payment records:',
//         replacementPayments.filter(
//           payment => payment?.id === '6aecf9efa6be903a87235071'
//         )
//       );

//       return {
//         ...data,

//         recentPayments:
//           completedPayments,

//         replacementPayments:
//           replacementPayments,

//         allEarnings:
//           allPayments,
//       };
//     };

//   // ============================================================
//   // FALLBACK DATA
//   // ============================================================

//   const getFallbackData = () => {
//     const cleanerName =
//       currentUser
//         ? `${currentUser.firstname || ''} ${
//             currentUser.lastname || ''
//           }`.trim()
//         : tSafe(
//             'cleaner',
//             'Cleaner'
//           );

//     return {
//       totalEarnings: 0,
//       cleaningEarnings: 0,
//       replacementCompensation: 0,
//       completedJobs: 0,
//       averageRating: 0,
//       averageEarningsPerJob: 0,
//       monthlyGrowth: 0,
//       upcomingPayout: 0,

//       payoutDate:
//         new Date()
//           .toISOString()
//           .split('T')[0],

//       earningsBreakdown: {
//         week: 0,
//         month: 0,
//         quarter: 0,
//         year: 0,
//       },

//       replacementCompensationBreakdown: {
//         week: 0,
//         month: 0,
//         quarter: 0,
//         year: 0,
//       },

//       recentPayments: [],

//       replacementPayments: [],

//       allEarnings: [],

//       performance: {
//         jobsCompleted: 0,
//         repeatClients: 0,
//         cancellationRate: 0,
//         responseTime: 0,
//         acceptanceRate: 0,
//       },

//       cleanerInfo: {
//         name: cleanerName,
//         avatar:
//           currentUser?.avatar ||
//           '',
//         badges:
//           currentUser?.badges ||
//           [],
//         rankingScore:
//           currentUser?.ranking_score ||
//           0,
//       },
//     };
//   };

//   // ============================================================
//   // FETCH EARNINGS
//   // ============================================================

//   const fetchEarningsData =
//     async () => {
//       if (!currentUserId) {
//         return;
//       }

//       try {
//         setLoading(true);

//         const response =
//           await userService.getCleanerEarnings(
//             currentUserId
//           );

//         console.log(
//           'Earnings API Response:',
//           response
//         );

//         const responseData =
//           response?.data ||
//           response ||
//           null;

//         if (!responseData) {
//           throw new Error(
//             'No data received from API'
//           );
//         }

//         const normalizedData =
//           normalizeEarningsData(
//             responseData
//           );

//         setEarningsData(
//           normalizedData
//         );
//       } catch (error) {
//         console.error(
//           'Error fetching earnings data:',
//           error
//         );

//         setEarningsData(
//           getFallbackData()
//         );
//       } finally {
//         setLoading(false);
//         setRefreshing(false);
//       }
//     };

//   // ============================================================
//   // INITIAL LOAD
//   // ============================================================

//   // useEffect(() => {
//   //   if (currentUserId) {
//   //     fetchEarningsData();
//   //   }
//   // }, [currentUserId]);

//   // ============================================================
//   // REFRESH WHEN SCREEN FOCUSES
//   // ============================================================

//   useFocusEffect(
//     React.useCallback(
//       () => {
//         if (currentUserId) {
//           fetchEarningsData();
//         }
//       },
//       [currentUserId]
//     )
//   );

//   // ============================================================
//   // PULL TO REFRESH
//   // ============================================================

//   const onRefresh =
//     React.useCallback(
//       () => {
//         setRefreshing(true);
//         fetchEarningsData();
//       },
//       [currentUserId]
//     );

//   // ============================================================
//   // PERIOD EARNINGS
//   // ============================================================

//   const getPeriodEarnings =
//     () => {
//       return (
//         Number(
//           earningsData
//             ?.earningsBreakdown?.[
//             selectedPeriod
//           ]
//         ) || 0
//       );
//     };

//   // ============================================================
//   // PERIOD JOB EARNINGS
//   // ============================================================

//   const getPeriodJobEarnings =
//     () => {
//       const breakdown =
//         earningsData
//           ?.earningsBreakdown;

//       return Number(
//         breakdown?.[
//           selectedPeriod
//         ] || 0
//       );
//     };

//   // ============================================================
//   // PERIOD COMPENSATION
//   // ============================================================

//   const getPeriodCompensation =
//     () => {
//       const breakdown =
//         earningsData
//           ?.replacementCompensationBreakdown;

//       return Number(
//         breakdown?.[
//           selectedPeriod
//         ] || 0
//       );
//     };

//   // ============================================================
//   // CURRENCY
//   // ============================================================

//   const formatCurrency =
//     amount => {
//       return formatAmountWithSymbol(
//         Number(amount || 0),
//         currency
//       );
//     };

//   // ============================================================
//   // DATE
//   // ============================================================

//   const formatDate =
//     dateString => {
//       try {
//         if (!dateString) {
//           return tSafe(
//             'date_unknown',
//             'Date unknown'
//           );
//         }

//         const date =
//           new Date(
//             dateString
//           );

//         if (
//           Number.isNaN(
//             date.getTime()
//           )
//         ) {
//           return tSafe(
//             'invalid_date',
//             'Invalid date'
//           );
//         }

//         return date.toLocaleDateString(
//           'en-US',
//           {
//             month: 'short',
//             day: 'numeric',
//             year: 'numeric',
//           }
//         );
//       } catch (error) {
//         return tSafe(
//           'invalid_date',
//           'Invalid date'
//         );
//       }
//     };

//   // ============================================================
//   // DATE + TIME
//   // ============================================================

//   const formatDateTime =
//     dateString => {
//       try {
//         if (!dateString) {
//           return tSafe(
//             'date_unknown',
//             'Date unknown'
//           );
//         }

//         const date =
//           new Date(
//             dateString
//           );

//         if (
//           Number.isNaN(
//             date.getTime()
//           )
//         ) {
//           return tSafe(
//             'invalid_date',
//             'Invalid date'
//           );
//         }

//         return date.toLocaleString(
//           'en-US',
//           {
//             month: 'long',
//             day: 'numeric',
//             year: 'numeric',
//             hour: '2-digit',
//             minute: '2-digit',
//           }
//         );
//       } catch (error) {
//         return tSafe(
//           'invalid_date',
//           'Invalid date'
//         );
//       }
//     };

//   // ============================================================
//   // BADGES
//   // ============================================================

//   const renderBadges =
//     () => {
//       const badges =
//         earningsData
//           ?.cleanerInfo?.badges ||
//         [];

//       if (!badges.length) {
//         return null;
//       }

//       return (
//         <View
//           style={
//             styles.badgesContainer
//           }
//         >
//           {badges
//             .slice(0, 3)
//             .map(
//               (
//                 badge,
//                 index
//               ) => (
//                 <View
//                   key={index}
//                   style={
//                     styles.badge
//                   }
//                 >
//                   <MaterialCommunityIcons
//                     name="trophy"
//                     size={12}
//                     color={
//                       theme.status.warning
//                     }
//                   />

//                   <AppText
//                     variant="caption"
//                     style={
//                       styles.badgeText
//                     }
//                   >
//                     {badge}
//                   </AppText>
//                 </View>
//               )
//             )}

//           {badges.length >
//             3 && (
//             <AppText
//               variant="caption"
//               style={
//                 styles.moreBadgesText
//               }
//             >
//               {tSafe(
//                 'more_badges',
//                 '+{count} more',
//                 {
//                   count:
//                     badges.length -
//                     3,
//                 }
//               )}
//             </AppText>
//           )}
//         </View>
//       );
//     };

//   // ============================================================
//   // OPEN PAYMENT MODAL
//   // ============================================================

//   const openPaymentModal =
//     payment => {
//       setSelectedPayment(
//         payment
//       );

//       setModalVisible(
//         true
//       );

//       Animated.timing(
//         slideAnim,
//         {
//           toValue: 0,
//           duration: 300,
//           useNativeDriver: true,
//         }
//       ).start();
//     };

//   // ============================================================
//   // CLOSE PAYMENT MODAL
//   // ============================================================

//   const closePaymentModal =
//     () => {
//       Animated.timing(
//         slideAnim,
//         {
//           toValue: height,
//           duration: 250,
//           useNativeDriver: true,
//         }
//       ).start(
//         () => {
//           setModalVisible(
//             false
//           );

//           setSelectedPayment(
//             null
//           );
//         }
//       );
//     };

//   // ============================================================
//   // LOADING
//   // ============================================================

//   if (
//     loading &&
//     !refreshing
//   ) {
//     return (
//       <View
//         style={
//           styles.loadingContainer
//         }
//       >
//         <ActivityIndicator
//           size="large"
//           color={
//             theme.brand.primary
//           }
//         />

//         <AppText
//           variant="body"
//           style={
//             styles.loadingText
//           }
//         >
//           {tSafe(
//             'loading_earnings',
//             'Loading earnings data...'
//           )}
//         </AppText>
//       </View>
//     );
//   }

//   // ============================================================
//   // CLEANER INFO
//   // ============================================================

//   const cleanerInfo =
//     earningsData
//       ?.cleanerInfo || {
//       name: currentUser
//         ? `${currentUser.firstname || ''} ${
//             currentUser.lastname || ''
//           }`.trim()
//         : tSafe(
//             'cleaner',
//             'Cleaner'
//           ),

//       avatar:
//         currentUser?.avatar ||
//         '',

//       rankingScore:
//         currentUser?.ranking_score ||
//         0,
//     };

//   const currentPeriodLabel =
//     periods.find(
//       period =>
//         period.id ===
//         selectedPeriod
//     )?.label || '';

//   const recentEarnings =
//     earningsData
//       ?.allEarnings || [];
  
//       const earningsKeyCounts = {};

//       recentEarnings.forEach((payment, index) => {
//         const key = `${getEarningType(payment)}-${payment.id || index}`;
      
//         earningsKeyCounts[key] = (earningsKeyCounts[key] || 0) + 1;
//       });
      
//       const duplicateEarningKeys = Object.entries(earningsKeyCounts)
//         .filter(([key, count]) => count > 1);
      
//       if (duplicateEarningKeys.length > 0) {
//         console.log('[EARNINGS] Duplicate keys:', duplicateEarningKeys);
      
//         duplicateEarningKeys.forEach(([key]) => {
//           console.log(
//             `[EARNINGS] Records for ${key}:`,
//             recentEarnings.filter(
//               payment =>
//                 `${getEarningType(payment)}-${payment.id}` === key
//             )
//           );
//         });
//       }
      
//   const selectedIsCompensation =
//     selectedPayment &&
//     isReplacementCompensation(
//       selectedPayment
//     );

//   // ============================================================
//   // RENDER
//   // ============================================================

//   return (
//     <View
//       style={
//         styles.container
//       }
//     >
//       {/* ======================================================
//           HEADER
//           ====================================================== */}

//       <View
//         style={
//           styles.header
//         }
//       >
//         <TouchableOpacity
//           style={
//             styles.backButton
//           }
//           onPress={() =>
//             navigation.goBack()
//           }
//           activeOpacity={0.7}
//         >
//           <MaterialCommunityIcons
//             name="arrow-left"
//             size={24}
//             color={
//               theme.icon.active
//             }
//           />
//         </TouchableOpacity>

//         <View
//           style={
//             styles.headerUserInfo
//           }
//         >
//           {cleanerInfo?.avatar ? (
//             <Image
//               source={{
//                 uri:
//                   cleanerInfo.avatar,
//               }}
//               style={
//                 styles.userAvatar
//               }
//             />
//           ) : (
//             <View
//               style={
//                 styles.userAvatarPlaceholder
//               }
//             >
//               <MaterialCommunityIcons
//                 name="account"
//                 size={20}
//                 color={
//                   theme.text.inverse
//                 }
//               />
//             </View>
//           )}

//           <View>
//             <AppText
//               variant="body"
//               style={
//                 styles.userName
//               }
//             >
//               {cleanerInfo?.name ||
//                 tSafe(
//                   'cleaner',
//                   'Cleaner'
//                 )}
//             </AppText>

//             <AppText
//               variant="caption"
//               style={
//                 styles.userSubtitle
//               }
//             >
//               {tSafe(
//                 'ranking_label',
//                 'Ranking: {score}',
//                 {
//                   score:
//                     Number(
//                       cleanerInfo?.rankingScore ||
//                         0
//                     ).toFixed(1),
//                 }
//               )}
//             </AppText>
//           </View>
//         </View>

//         <TouchableOpacity
//           style={
//             styles.helpButton
//           }
//           activeOpacity={0.7}
//         >
//           <MaterialCommunityIcons
//             name="help-circle-outline"
//             size={24}
//             color={
//               theme.icon.active
//             }
//           />
//         </TouchableOpacity>
//       </View>

//       {/* ======================================================
//           SCROLL CONTENT
//           ====================================================== */}

//       <ScrollView
//         style={
//           styles.scrollView
//         }
//         showsVerticalScrollIndicator={
//           false
//         }
//         refreshControl={
//           <RefreshControl
//             refreshing={
//               refreshing
//             }
//             onRefresh={
//               onRefresh
//             }
//             tintColor={
//               theme.brand.primary
//             }
//             colors={[
//               theme.brand.primary,
//             ]}
//             progressBackgroundColor={
//               theme.surface.elevated
//             }
//           />
//         }
//       >
//         <View
//           style={
//             styles.content
//           }
//         >
//           {/* ==================================================
//               PERIOD SELECTOR
//               ================================================== */}

//           <View
//             style={
//               styles.periodSelector
//             }
//           >
//             {periods.map(
//               period => (
//                 <TouchableOpacity
//                   key={
//                     period.id
//                   }
//                   style={[
//                     styles.periodButton,
//                     selectedPeriod ===
//                       period.id &&
//                       styles.periodButtonActive,
//                   ]}
//                   onPress={() =>
//                     setSelectedPeriod(
//                       period.id
//                     )
//                   }
//                   activeOpacity={0.8}
//                 >
//                   <AppText
//                     variant="caption"
//                     style={[
//                       styles.periodButtonText,
//                       selectedPeriod ===
//                         period.id &&
//                         styles.periodButtonTextActive,
//                     ]}
//                   >
//                     {
//                       period.label
//                     }
//                   </AppText>
//                 </TouchableOpacity>
//               )
//             )}
//           </View>

//           {/* ==================================================
//               EARNINGS SUMMARY
//               ================================================== */}

//           <View
//             style={
//               styles.earningsCard
//             }
//           >
//             <AppText
//               variant="caption"
//               style={
//                 styles.earningsLabel
//               }
//             >
//               {tSafe(
//                 'total_earnings_label',
//                 'Total Earnings ({period})',
//                 {
//                   period:
//                     currentPeriodLabel,
//                 }
//               )}
//             </AppText>

//             <AppText
//               variant="title"
//               style={
//                 styles.earningsAmount
//               }
//             >
//               {formatCurrency(
//                 getPeriodEarnings()
//               )}
//             </AppText>

//             <View
//               style={
//                 styles.earningsTypeBreakdown
//               }
//             >
//               <View
//                 style={
//                   styles.earningsTypeItem
//                 }
//               >
//                 <View
//                   style={[
//                     styles.earningsTypeIcon,
//                     {
//                       backgroundColor:
//                         `${theme.status.success}30`,
//                     },
//                   ]}
//                 >
//                   <MaterialCommunityIcons
//                     name="broom"
//                     size={18}
//                     color={
//                       theme.status.success
//                     }
//                   />
//                 </View>

//                 <View
//                   style={
//                     styles.earningsTypeInfo
//                   }
//                 >
//                   <AppText
//                     variant="caption"
//                     style={
//                       styles.earningsTypeLabel
//                     }
//                   >
//                     {tSafe(
//                       'job_earnings',
//                       'Job Earnings'
//                     )}
//                   </AppText>

//                   <AppText
//                     variant="body"
//                     style={
//                       styles.earningsTypeAmount
//                     }
//                   >
//                     {formatCurrency(
//                       getPeriodJobEarnings()
//                     )}
//                   </AppText>
//                 </View>
//               </View>

//               <View
//                 style={
//                   styles.earningsTypeItemLast
//                 }
//               >
//                 <View
//                   style={[
//                     styles.earningsTypeIcon,
//                     {
//                       backgroundColor:
//                         `${theme.status.info}30`,
//                     },
//                   ]}
//                 >
//                   <MaterialCommunityIcons
//                     name="cash-refund"
//                     size={18}
//                     color={
//                       theme.status.info
//                     }
//                   />
//                 </View>

//                 <View
//                   style={
//                     styles.earningsTypeInfo
//                   }
//                 >
//                   <AppText
//                     variant="caption"
//                     style={
//                       styles.earningsTypeLabel
//                     }
//                   >
//                     {tSafe(
//                       'compensation',
//                       'Compensation'
//                     )}
//                   </AppText>

//                   <AppText
//                     variant="body"
//                     style={
//                       styles.earningsTypeAmount
//                     }
//                   >
//                     {formatCurrency(
//                       getPeriodCompensation()
//                     )}
//                   </AppText>
//                 </View>
//               </View>
//             </View>

//             <View
//               style={
//                 styles.earningsStats
//               }
//             >
//               <View
//                 style={
//                   styles.stat
//                 }
//               >
//                 <MaterialCommunityIcons
//                   name="check-circle"
//                   size={16}
//                   color={
//                     theme.status.success
//                   }
//                 />

//                 <AppText
//                   variant="caption"
//                   style={
//                     styles.statText
//                   }
//                 >
//                   {tSafe(
//                     'jobs_count',
//                     '{count} jobs',
//                     {
//                       count:
//                         earningsData?.completedJobs ||
//                         0,
//                     }
//                   )}
//                 </AppText>
//               </View>

//               <View
//                 style={
//                   styles.stat
//                 }
//               >
//                 <MaterialCommunityIcons
//                   name="star"
//                   size={16}
//                   color={
//                     theme.status.warning
//                   }
//                 />

//                 <AppText
//                   variant="caption"
//                   style={
//                     styles.statText
//                   }
//                 >
//                   {tSafe(
//                     'rating_label',
//                     '{rating} rating',
//                     {
//                       rating:
//                         Number(
//                           earningsData?.averageRating ||
//                             0
//                         ).toFixed(1),
//                     }
//                   )}
//                 </AppText>
//               </View>

//               <View
//                 style={
//                   styles.stat
//                 }
//               >
//                 <MaterialCommunityIcons
//                   name="trending-up"
//                   size={16}
//                   color={
//                     theme.status.success
//                   }
//                 />

//                 <AppText
//                   variant="caption"
//                   style={
//                     styles.statText
//                   }
//                 >
//                   {earningsData
//                     ?.averageEarningsPerJob
//                     ? tSafe(
//                         'per_job',
//                         '{amount}/job',
//                         {
//                           amount:
//                             formatCurrency(
//                               earningsData.averageEarningsPerJob
//                             ),
//                         }
//                       )
//                     : tSafe(
//                         'zero_per_job',
//                         '$0.00/job'
//                       )}
//                 </AppText>
//               </View>
//             </View>

//             {renderBadges()}
//           </View>

//           {/* ==================================================
//               UPCOMING PAYOUT
//               ================================================== */}

//           <View
//             style={
//               styles.payoutCard
//             }
//           >
//             <View
//               style={
//                 styles.payoutHeader
//               }
//             >
//               <MaterialCommunityIcons
//                 name="cash-fast"
//                 size={24}
//                 color={
//                   theme.icon.active
//                 }
//               />

//               <View
//                 style={
//                   styles.payoutInfo
//                 }
//               >
//                 <AppText
//                   variant="caption"
//                   style={
//                     styles.payoutLabel
//                   }
//                 >
//                   {tSafe(
//                     'next_payout',
//                     'Next Payout'
//                   )}
//                 </AppText>

//                 <AppText
//                   variant="title"
//                   style={
//                     styles.payoutAmount
//                   }
//                 >
//                   {formatCurrency(
//                     earningsData?.upcomingPayout ||
//                       0
//                   )}
//                 </AppText>
//               </View>
//             </View>

//             <View
//               style={
//                 styles.payoutDetails
//               }
//             >
//               <AppText
//                 variant="caption"
//                 style={
//                   styles.payoutDate
//                 }
//               >
//                 {tSafe(
//                   'processing_on',
//                   'Processing on {date}',
//                   {
//                     date:
//                       formatDate(
//                         earningsData?.payoutDate
//                       ),
//                   }
//                 )}
//               </AppText>

//               {earningsData?.monthlyGrowth >
//               0 ? (
//                 <AppText
//                   variant="caption"
//                   style={
//                     styles.growthText
//                   }
//                 >
//                   ↑{' '}
//                   {tSafe(
//                     'growth_positive',
//                     '+{percent}% this month',
//                     {
//                       percent:
//                         Number(
//                           earningsData.monthlyGrowth ||
//                             0
//                         ).toFixed(1),
//                     }
//                   )}
//                 </AppText>
//               ) : earningsData?.monthlyGrowth <
//                 0 ? (
//                 <AppText
//                   variant="caption"
//                   style={
//                     styles.growthTextNegative
//                   }
//                 >
//                   ↓{' '}
//                   {tSafe(
//                     'growth_negative',
//                     '{percent}% this month',
//                     {
//                       percent:
//                         Number(
//                           earningsData.monthlyGrowth ||
//                             0
//                         ).toFixed(1),
//                     }
//                   )}
//                 </AppText>
//               ) : null}
//             </View>
//           </View>

//           {/* ==================================================
//               PERFORMANCE
//               ================================================== */}

//           <View
//             style={
//               styles.section
//             }
//           >
//             <AppText
//               variant="title"
//               style={
//                 styles.sectionTitle
//               }
//             >
//               {tSafe(
//                 'performance_metrics',
//                 'Performance Metrics'
//               )}
//             </AppText>

//             <View
//               style={
//                 styles.metricsGrid
//               }
//             >
//               <View
//                 style={
//                   styles.metricCard
//                 }
//               >
//                 <AppText
//                   variant="title"
//                   style={
//                     styles.metricValue
//                   }
//                 >
//                   {earningsData
//                     ?.performance
//                     ?.jobsCompleted ||
//                     0}
//                 </AppText>

//                 <AppText
//                   variant="caption"
//                   style={
//                     styles.metricLabel
//                   }
//                 >
//                   {tSafe(
//                     'jobs_completed',
//                     'Jobs Completed'
//                   )}
//                 </AppText>
//               </View>

//               <View
//                 style={
//                   styles.metricCard
//                 }
//               >
//                 <AppText
//                   variant="title"
//                   style={
//                     styles.metricValue
//                   }
//                 >
//                   {earningsData
//                     ?.performance
//                     ?.repeatClients ||
//                     0}
//                 </AppText>

//                 <AppText
//                   variant="caption"
//                   style={
//                     styles.metricLabel
//                   }
//                 >
//                   {tSafe(
//                     'repeat_clients',
//                     'Repeat Clients'
//                   )}
//                 </AppText>
//               </View>

//               <View
//                 style={
//                   styles.metricCard
//                 }
//               >
//                 <AppText
//                   variant="title"
//                   style={
//                     styles.metricValue
//                   }
//                 >
//                   {(
//                     Number(
//                       earningsData
//                         ?.performance
//                         ?.cancellationRate ||
//                         0
//                     ) * 100
//                   ).toFixed(1)}
//                   %
//                 </AppText>

//                 <AppText
//                   variant="caption"
//                   style={
//                     styles.metricLabel
//                   }
//                 >
//                   {tSafe(
//                     'cancellation_rate',
//                     'Cancellation Rate'
//                   )}
//                 </AppText>
//               </View>

//               <View
//                 style={
//                   styles.metricCard
//                 }
//               >
//                 <AppText
//                   variant="title"
//                   style={
//                     styles.metricValue
//                   }
//                 >
//                   {minutesToDuration(
//                     earningsData
//                       ?.performance
//                       ?.responseTime
//                   ) ||
//                     '0 min'}
//                 </AppText>

//                 <AppText
//                   variant="caption"
//                   style={
//                     styles.metricLabel
//                   }
//                 >
//                   {tSafe(
//                     'avg_response',
//                     'Avg. Response'
//                   )}
//                 </AppText>
//               </View>

//               <View
//                 style={[
//                   styles.metricCard,
//                   styles.fullWidthMetric,
//                 ]}
//               >
//                 <AppText
//                   variant="title"
//                   style={
//                     styles.metricValue
//                   }
//                 >
//                   {(
//                     Number(
//                       earningsData
//                         ?.performance
//                         ?.acceptanceRate ||
//                         0
//                     ) * 100
//                   ).toFixed(0)}
//                   %
//                 </AppText>

//                 <AppText
//                   variant="caption"
//                   style={
//                     styles.metricLabel
//                   }
//                 >
//                   {tSafe(
//                     'job_acceptance_rate',
//                     'Job Acceptance Rate'
//                   )}
//                 </AppText>
//               </View>
//             </View>
//           </View>

//           {/* ==================================================
//               RECENT EARNINGS
//               ================================================== */}

//           <View
//             style={
//               styles.section
//             }
//           >
//             <View
//               style={
//                 styles.sectionHeader
//               }
//             >
//               <AppText
//                 variant="title"
//                 style={
//                   styles.sectionTitle
//                 }
//               >
//                 {tSafe(
//                   'recent_earnings',
//                   'Recent Earnings'
//                 )}
//               </AppText>

//               <TouchableOpacity
//                 onPress={() =>
//                   navigation.navigate(
//                     ROUTES.cleaner_payment_history
//                   )
//                 }
//               >
//                 <AppText
//                   variant="caption"
//                   style={
//                     styles.seeAllText
//                   }
//                 >
//                   {tSafe(
//                     'see_all',
//                     'See All'
//                   )}
//                 </AppText>
//               </TouchableOpacity>
//             </View>

//             {recentEarnings.length >
//             0 ? (
//               recentEarnings
//                 .slice(0, 3)
//                 .map(
//                   (
//                     payment,
//                     index
//                   ) => {
//                     const compensation =
//                       isReplacementCompensation(
//                         payment
//                       );

//                     const typeColor =
//                       getEarningTypeColor(
//                         payment
//                       );

//                     return (
//                       <TouchableOpacity
//                         key={`${getEarningType(payment)}-${payment.id || index}`}
//                         style={
//                           styles.paymentItem
//                         }
//                         onPress={() =>
//                           openPaymentModal(
//                             payment
//                           )
//                         }
//                         activeOpacity={
//                           0.7
//                         }
//                       >
//                         <View
//                           style={[
//                             styles.paymentIcon,
//                             {
//                               backgroundColor:
//                                 `${typeColor}18`,
//                             },
//                           ]}
//                         >
//                           <MaterialCommunityIcons
//                             name={getEarningTypeIcon(
//                               payment
//                             )}
//                             size={20}
//                             color={
//                               typeColor
//                             }
//                           />
//                         </View>

//                         <View
//                           style={
//                             styles.paymentDetails
//                           }
//                         >
//                           <View
//                             style={
//                               styles.paymentTitleRow
//                             }
//                           >
//                             <AppText
//                               variant="body"
//                               style={
//                                 styles.paymentService
//                               }
//                               numberOfLines={
//                                 1
//                               }
//                             >
//                               {getEarningTypeLabel(
//                                 payment
//                               )}
//                             </AppText>
//                           </View>

//                           <AppText
//                             variant="caption"
//                             style={
//                               styles.paymentClient
//                             }
//                             numberOfLines={
//                               1
//                             }
//                           >
//                             {compensation
//                               ? getReplacementSourceLabel(
//                                   payment.source
//                                 )
//                               : payment.apartment_name ||
//                                 tSafe(
//                                   'cleaning_service',
//                                   'Cleaning Service'
//                                 )}
//                           </AppText>

//                           <AppText
//                             variant="caption"
//                             style={
//                               styles.paymentDate
//                             }
//                           >
//                             {payment.date
//                               ? formatDate(
//                                   payment.date
//                                 )
//                               : tSafe(
//                                   'date_unknown',
//                                   'Date unknown'
//                                 )}

//                             {!compensation &&
//                             payment.duration
//                               ? ` • ${minutesToDuration(
//                                   payment.duration
//                                 )}`
//                               : ''}
//                           </AppText>
//                         </View>

//                         <View
//                           style={
//                             styles.paymentAmountContainer
//                           }
//                         >
//                           <AppText
//                             variant="body"
//                             style={[
//                               styles.paymentAmount,
//                               {
//                                 color:
//                                   typeColor,
//                               },
//                             ]}
//                           >
//                             +
//                             {formatAmountWithSymbol(
//                               payment.amount,
//                               currency
//                             )}
//                           </AppText>

//                           <MaterialCommunityIcons
//                             name="chevron-right"
//                             size={20}
//                             color={
//                               theme.icon.muted
//                             }
//                           />
//                         </View>
//                       </TouchableOpacity>
//                     );
//                   }
//                 )
//             ) : (
//               <View
//                 style={
//                   styles.emptyState
//                 }
//               >
//                 <MaterialCommunityIcons
//                   name="cash-remove"
//                   size={48}
//                   color={
//                     theme.icon.muted
//                   }
//                 />

//                 <AppText
//                   variant="body"
//                   style={
//                     styles.emptyStateText
//                   }
//                 >
//                   {tSafe(
//                     'no_recent_payments',
//                     'No recent earnings'
//                   )}
//                 </AppText>

//                 <AppText
//                   variant="caption"
//                   style={
//                     styles.emptyStateSubtext
//                   }
//                 >
//                   {tSafe(
//                     'complete_jobs_to_see_earnings',
//                     'Complete jobs to see your earnings here'
//                   )}
//                 </AppText>
//               </View>
//             )}
//           </View>

//           {/* ==================================================
//               QUICK ACTIONS
//               ================================================== */}

//           <View
//             style={
//               styles.quickActions
//             }
//           >
//             <TouchableOpacity
//               style={
//                 styles.actionButton
//               }
//               onPress={() =>
//                 navigation.navigate(
//                   ROUTES.cleaner_earning_detail_report
//                 )
//               }
//             >
//               <MaterialCommunityIcons
//                 name="chart-box"
//                 size={24}
//                 color={
//                   theme.icon.active
//                 }
//               />

//               <AppText
//                 variant="caption"
//                 style={
//                   styles.actionText
//                 }
//               >
//                 {tSafe(
//                   'detailed_reports',
//                   'Detailed Reports'
//                 )}
//               </AppText>
//             </TouchableOpacity>

//             <TouchableOpacity
//               style={
//                 styles.actionButton
//               }
//               onPress={() =>
//                 navigation.navigate(
//                   ROUTES.cleaner_payout_settings
//                 )
//               }
//             >
//               <MaterialCommunityIcons
//                 name="bank-outline"
//                 size={24}
//                 color={
//                   theme.icon.active
//                 }
//               />

//               <AppText
//                 variant="caption"
//                 style={
//                   styles.actionText
//                 }
//               >
//                 {tSafe(
//                   'payout_settings',
//                   'Payout Settings'
//                 )}
//               </AppText>
//             </TouchableOpacity>

//             <TouchableOpacity
//               style={
//                 styles.actionButton
//               }
//               onPress={() =>
//                 navigation.navigate(
//                   ROUTES.cleaner_tax_document
//                 )
//               }
//             >
//               <MaterialCommunityIcons
//                 name="file-document"
//                 size={24}
//                 color={
//                   theme.icon.active
//                 }
//               />

//               <AppText
//                 variant="caption"
//                 style={
//                   styles.actionText
//                 }
//               >
//                 {tSafe(
//                   'tax_documents',
//                   'Tax Documents'
//                 )}
//               </AppText>
//             </TouchableOpacity>
//           </View>

//           {/* ==================================================
//               LIFETIME EARNINGS
//               ================================================== */}

//           <View
//             style={
//               styles.lifetimeEarnings
//             }
//           >
//             <View
//               style={
//                 styles.lifetimeHeader
//               }
//             >
//               <MaterialCommunityIcons
//                 name="trophy"
//                 size={20}
//                 color={
//                   theme.status.warning
//                 }
//               />

//               <AppText
//                 variant="body"
//                 style={
//                   styles.lifetimeTitle
//                 }
//               >
//                 {tSafe(
//                   'lifetime_earnings',
//                   'Lifetime Earnings'
//                 )}
//               </AppText>
//             </View>

//             <AppText
//               variant="title"
//               style={
//                 styles.lifetimeAmount
//               }
//             >
//               {formatCurrency(
//                 earningsData?.totalEarnings ||
//                   0
//               )}
//             </AppText>

//             <AppText
//               variant="caption"
//               style={
//                 styles.lifetimeSubtitle
//               }
//             >
//               {tSafe(
//                 'total_from_jobs_and_compensation',
//                 'Total from completed jobs and replacement compensation'
//               )}
//             </AppText>

//             <View
//               style={
//                 styles.lifetimeBreakdown
//               }
//             >
//               <View
//                 style={
//                   styles.lifetimeBreakdownItem
//                 }
//               >
//                 <View
//                   style={[
//                     styles.lifetimeDot,
//                     {
//                       backgroundColor:
//                         theme.status.success,
//                     },
//                   ]}
//                 />

//                 <AppText
//                   variant="caption"
//                   style={
//                     styles.lifetimeBreakdownLabel
//                   }
//                 >
//                   {tSafe(
//                     'completed_jobs',
//                     'Completed Jobs'
//                   )}
//                 </AppText>

//                 <AppText
//                   variant="body"
//                   style={
//                     styles.lifetimeBreakdownAmount
//                   }
//                 >
//                   {formatCurrency(
//                     earningsData?.cleaningEarnings ||
//                       0
//                   )}
//                 </AppText>
//               </View>

//               <View
//                 style={
//                   styles.lifetimeBreakdownItem
//                 }
//               >
//                 <View
//                   style={[
//                     styles.lifetimeDot,
//                     {
//                       backgroundColor:
//                         theme.status.info,
//                     },
//                   ]}
//                 />

//                 <AppText
//                   variant="caption"
//                   style={
//                     styles.lifetimeBreakdownLabel
//                   }
//                 >
//                   {tSafe(
//                     'replacement_compensation',
//                     'Replacement Compensation'
//                   )}
//                 </AppText>

//                 <AppText
//                   variant="body"
//                   style={
//                     styles.lifetimeBreakdownAmount
//                   }
//                 >
//                   {formatCurrency(
//                     earningsData?.replacementCompensation ||
//                       0
//                   )}
//                 </AppText>
//               </View>
//             </View>
//           </View>
//         </View>
//       </ScrollView>

//       {/* ======================================================
//           PAYMENT / COMPENSATION DETAILS MODAL
//           ====================================================== */}

//       <Modal
//         visible={
//           modalVisible
//         }
//         transparent
//         animationType="fade"
//         onRequestClose={
//           closePaymentModal
//         }
//         statusBarTranslucent
//       >
//         <TouchableOpacity
//           style={
//             styles.modalOverlay
//           }
//           activeOpacity={1}
//           onPress={
//             closePaymentModal
//           }
//         >
//           <Animated.View
//             style={[
//               styles.modalContainer,
//               {
//                 transform: [
//                   {
//                     translateY:
//                       slideAnim,
//                   },
//                 ],
//               },
//             ]}
//           >
//             <View
//               style={
//                 styles.dragHandleContainer
//               }
//             >
//               <View
//                 style={
//                   styles.dragHandle
//                 }
//               />
//             </View>

//             <ScrollView
//               style={
//                 styles.modalContent
//               }
//               showsVerticalScrollIndicator={
//                 false
//               }
//               bounces={false}
//             >
//               {selectedPayment && (
//                 <>
//                   {/* ==================================================
//                       MODAL HEADER
//                       ================================================== */}

//                   <View
//                     style={
//                       styles.modalHeader
//                     }
//                   >
//                     <View
//                       style={[
//                         styles.modalPaymentIcon,
//                         {
//                           backgroundColor:
//                             `${getEarningTypeColor(
//                               selectedPayment
//                             )}18`,
//                         },
//                       ]}
//                     >
//                       <MaterialCommunityIcons
//                         name={getEarningTypeIcon(
//                           selectedPayment
//                         )}
//                         size={32}
//                         color={getEarningTypeColor(
//                           selectedPayment
//                         )}
//                       />
//                     </View>

//                     <AppText
//                       variant="title"
//                       style={
//                         styles.modalPaymentAmount
//                       }
//                     >
//                       +
//                       {formatCurrency(
//                         selectedPayment.amount
//                       )}
//                     </AppText>

//                     <AppText
//                       variant="caption"
//                       style={[
//                         styles.modalPaymentStatus,
//                         {
//                           color:
//                             getEarningTypeColor(
//                               selectedPayment
//                             ),
//                           backgroundColor:
//                             `${getEarningTypeColor(
//                               selectedPayment
//                             )}18`,
//                         },
//                       ]}
//                     >
//                       {getEarningTypeLabel(
//                         selectedPayment
//                       )}
//                     </AppText>
//                   </View>

//                   <View
//                     style={
//                       styles.divider
//                     }
//                   />

//                   {/* ==================================================
//                       EARNING DETAILS
//                       ================================================== */}

//                   <View
//                     style={
//                       styles.detailsSection
//                     }
//                   >
//                     <AppText
//                       variant="body"
//                       style={
//                         styles.sectionLabel
//                       }
//                     >
//                       {tSafe(
//                         'earning_details',
//                         'Earning Details'
//                       )}
//                     </AppText>

//                     <View
//                       style={
//                         styles.detailRow
//                       }
//                     >
//                       <MaterialCommunityIcons
//                         name={getEarningTypeIcon(
//                           selectedPayment
//                         )}
//                         size={20}
//                         color={getEarningTypeColor(
//                           selectedPayment
//                         )}
//                       />

//                       <View
//                         style={
//                           styles.detailTextContainer
//                         }
//                       >
//                         <AppText
//                           variant="caption"
//                           style={
//                             styles.detailLabel
//                           }
//                         >
//                           {tSafe(
//                             'earning_type',
//                             'Earning Type'
//                           )}
//                         </AppText>

//                         <AppText
//                           variant="body"
//                           style={[
//                             styles.detailValue,
//                             {
//                               color:
//                                 getEarningTypeColor(
//                                   selectedPayment
//                                 ),
//                             },
//                           ]}
//                         >
//                           {getEarningTypeLabel(
//                             selectedPayment
//                           )}
//                         </AppText>
//                       </View>
//                     </View>

//                     {/* ==================================================
//                         COMPENSATION
//                         ================================================== */}

//                     {selectedIsCompensation && (
//                       <>
//                         <View
//                           style={
//                             styles.detailRow
//                           }
//                         >
//                           <MaterialCommunityIcons
//                             name="swap-horizontal"
//                             size={20}
//                             color={
//                               theme.icon.muted
//                             }
//                           />

//                           <View
//                             style={
//                               styles.detailTextContainer
//                             }
//                           >
//                             <AppText
//                               variant="caption"
//                               style={
//                                 styles.detailLabel
//                               }
//                             >
//                               {tSafe(
//                                 'reason',
//                                 'Reason'
//                               )}
//                             </AppText>

//                             <AppText
//                               variant="body"
//                               style={
//                                 styles.detailValue
//                               }
//                             >
//                               {getReplacementSourceLabel(
//                                 selectedPayment.source
//                               )}
//                             </AppText>
//                           </View>
//                         </View>

//                         <View
//                           style={
//                             styles.compensationNotice
//                           }
//                         >
//                           <MaterialCommunityIcons
//                             name="information-outline"
//                             size={20}
//                             color={
//                               theme.status.info
//                             }
//                           />

//                           <AppText
//                             variant="caption"
//                             style={
//                               styles.compensationNoticeText
//                             }
//                           >
//                             {tSafe(
//                               'replacement_compensation_explanation',
//                               'This payment is compensation associated with a replacement cleaning event.'
//                             )}
//                           </AppText>
//                         </View>
//                       </>
//                     )}

//                     {/* Property */}

//                     <View
//                       style={
//                         styles.detailRow
//                       }
//                     >
//                       <MaterialCommunityIcons
//                         name="home"
//                         size={20}
//                         color={
//                           theme.icon.muted
//                         }
//                       />

//                       <View
//                         style={
//                           styles.detailTextContainer
//                         }
//                       >
//                         <AppText
//                           variant="caption"
//                           style={
//                             styles.detailLabel
//                           }
//                         >
//                           {tSafe(
//                             'property',
//                             'Property'
//                           )}
//                         </AppText>

//                         <AppText
//                           variant="body"
//                           style={
//                             styles.detailValue
//                           }
//                         >
//                           {selectedPayment.apartment_name ||
//                             selectedPayment.property_name ||
//                             tSafe(
//                               'unknown_property',
//                               'Unknown Property'
//                             )}
//                         </AppText>
//                       </View>
//                     </View>

//                     {/* Client */}

//                     <View
//                       style={
//                         styles.detailRow
//                       }
//                     >
//                       <MaterialCommunityIcons
//                         name="account"
//                         size={20}
//                         color={
//                           theme.icon.muted
//                         }
//                       />

//                       <View
//                         style={
//                           styles.detailTextContainer
//                         }
//                       >
//                         <AppText
//                           variant="caption"
//                           style={
//                             styles.detailLabel
//                           }
//                         >
//                           {tSafe(
//                             'client',
//                             'Client'
//                           )}
//                         </AppText>

//                         <AppText
//                           variant="body"
//                           style={
//                             styles.detailValue
//                           }
//                         >
//                           {selectedPayment.client ||
//                             tSafe(
//                               'anonymous',
//                               'Anonymous'
//                             )}
//                         </AppText>
//                       </View>
//                     </View>

//                     {/* Duration */}

//                     {!selectedIsCompensation && (
//                       <View
//                         style={
//                           styles.detailRow
//                         }
//                       >
//                         <MaterialCommunityIcons
//                           name="clock-outline"
//                           size={20}
//                           color={
//                             theme.icon.muted
//                           }
//                         />

//                         <View
//                           style={
//                             styles.detailTextContainer
//                           }
//                         >
//                           <AppText
//                             variant="caption"
//                             style={
//                               styles.detailLabel
//                             }
//                           >
//                             {tSafe(
//                               'duration',
//                               'Duration'
//                             )}
//                           </AppText>

//                           <AppText
//                             variant="body"
//                             style={
//                               styles.detailValue
//                             }
//                           >
//                             {minutesToDuration(
//                               selectedPayment.duration
//                             ) ||
//                               tSafe(
//                                 'two_hours',
//                                 '2 hours'
//                               )}
//                           </AppText>
//                         </View>
//                       </View>
//                     )}

//                     {/* Date */}

//                     <View
//                       style={
//                         styles.detailRow
//                       }
//                     >
//                       <MaterialCommunityIcons
//                         name="calendar"
//                         size={20}
//                         color={
//                           theme.icon.muted
//                         }
//                       />

//                       <View
//                         style={
//                           styles.detailTextContainer
//                         }
//                       >
//                         <AppText
//                           variant="caption"
//                           style={
//                             styles.detailLabel
//                           }
//                         >
//                           {tSafe(
//                             'date_time',
//                             'Date & Time'
//                           )}
//                         </AppText>

//                         <AppText
//                           variant="body"
//                           style={
//                             styles.detailValue
//                           }
//                         >
//                           {formatDateTime(
//                             selectedPayment.date
//                           )}
//                         </AppText>
//                       </View>
//                     </View>

//                     {/* Status */}

//                     <View
//                       style={
//                         styles.detailRow
//                       }
//                     >
//                       <MaterialCommunityIcons
//                         name="check-circle"
//                         size={20}
//                         color={
//                           theme.status.success
//                         }
//                       />

//                       <View
//                         style={
//                           styles.detailTextContainer
//                         }
//                       >
//                         <AppText
//                           variant="caption"
//                           style={
//                             styles.detailLabel
//                           }
//                         >
//                           {tSafe(
//                             'status',
//                             'Status'
//                           )}
//                         </AppText>

//                         <AppText
//                           variant="body"
//                           style={[
//                             styles.detailValue,
//                             styles.statusCompleted,
//                           ]}
//                         >
//                           {selectedIsCompensation
//                             ? tSafe(
//                                 'paid',
//                                 'Paid'
//                               )
//                             : tSafe(
//                                 'completed',
//                                 'Completed'
//                               )}
//                         </AppText>
//                       </View>
//                     </View>
//                   </View>

//                   {/* ==================================================
//                       REPLACEMENT INFORMATION
//                       ================================================== */}

//                   {selectedIsCompensation && (
//                     <View
//                       style={
//                         styles.detailsSection
//                       }
//                     >
//                       <AppText
//                         variant="body"
//                         style={
//                           styles.sectionLabel
//                         }
//                       >
//                         {tSafe(
//                           'replacement_information',
//                           'Replacement Information'
//                         )}
//                       </AppText>

//                       {selectedPayment.policyVersion && (
//                         <View
//                           style={
//                             styles.detailRow
//                           }
//                         >
//                           <MaterialCommunityIcons
//                             name="shield-check"
//                             size={20}
//                             color={
//                               theme.icon.muted
//                             }
//                           />

//                           <View
//                             style={
//                               styles.detailTextContainer
//                             }
//                           >
//                             <AppText
//                               variant="caption"
//                               style={
//                                 styles.detailLabel
//                               }
//                             >
//                               {tSafe(
//                                 'policy_version',
//                                 'Policy Version'
//                               )}
//                             </AppText>

//                             <AppText
//                               variant="caption"
//                               style={
//                                 styles.detailValueSmall
//                               }
//                             >
//                               {
//                                 selectedPayment.policyVersion
//                               }
//                             </AppText>
//                           </View>
//                         </View>
//                       )}

//                       {selectedPayment.policyRuleId && (
//                         <View
//                           style={
//                             styles.detailRow
//                           }
//                         >
//                           <MaterialCommunityIcons
//                             name="file-document-outline"
//                             size={20}
//                             color={
//                               theme.icon.muted
//                             }
//                           />

//                           <View
//                             style={
//                               styles.detailTextContainer
//                             }
//                           >
//                             <AppText
//                               variant="caption"
//                               style={
//                                 styles.detailLabel
//                               }
//                             >
//                               {tSafe(
//                                 'policy_rule',
//                                 'Policy Rule'
//                               )}
//                             </AppText>

//                             <AppText
//                               variant="caption"
//                               style={
//                                 styles.detailValueSmall
//                               }
//                             >
//                               {
//                                 selectedPayment.policyRuleId
//                               }
//                             </AppText>
//                           </View>
//                         </View>
//                       )}

//                       {selectedPayment.paymentIntentId && (
//                         <View
//                           style={
//                             styles.detailRow
//                           }
//                         >
//                           <MaterialCommunityIcons
//                             name="credit-card-check"
//                             size={20}
//                             color={
//                               theme.icon.muted
//                             }
//                           />

//                           <View
//                             style={
//                               styles.detailTextContainer
//                             }
//                           >
//                             <AppText
//                               variant="caption"
//                               style={
//                                 styles.detailLabel
//                               }
//                             >
//                               {tSafe(
//                                 'payment_intent',
//                                 'Payment Intent'
//                               )}
//                             </AppText>

//                             <AppText
//                               variant="caption"
//                               style={
//                                 styles.detailValueSmall
//                               }
//                             >
//                               {
//                                 selectedPayment.paymentIntentId
//                               }
//                             </AppText>
//                           </View>
//                         </View>
//                       )}
//                     </View>
//                   )}

//                   {/* ==================================================
//                       PAYMENT INFORMATION
//                       ================================================== */}

//                   <View
//                     style={
//                       styles.detailsSection
//                     }
//                   >
//                     <AppText
//                       variant="body"
//                       style={
//                         styles.sectionLabel
//                       }
//                     >
//                       {tSafe(
//                         'payment_information',
//                         'Payment Information'
//                       )}
//                     </AppText>

//                     <View
//                       style={
//                         styles.detailRow
//                       }
//                     >
//                       <MaterialCommunityIcons
//                         name="identifier"
//                         size={20}
//                         color={
//                           theme.icon.muted
//                         }
//                       />

//                       <View
//                         style={
//                           styles.detailTextContainer
//                         }
//                       >
//                         <AppText
//                           variant="caption"
//                           style={
//                             styles.detailLabel
//                           }
//                         >
//                           {tSafe(
//                             'payment_id',
//                             'Payment ID'
//                           )}
//                         </AppText>

//                         <AppText
//                           variant="caption"
//                           style={
//                             styles.detailValueSmall
//                           }
//                         >
//                           {selectedPayment.id ||
//                             'N/A'}
//                         </AppText>
//                       </View>
//                     </View>

//                     {selectedPayment.scheduleId && (
//                       <View
//                         style={
//                           styles.detailRow
//                         }
//                       >
//                         <MaterialCommunityIcons
//                           name="calendar-check"
//                           size={20}
//                           color={
//                             theme.icon.muted
//                           }
//                         />

//                         <View
//                           style={
//                             styles.detailTextContainer
//                           }
//                         >
//                           <AppText
//                             variant="caption"
//                             style={
//                               styles.detailLabel
//                             }
//                           >
//                             {tSafe(
//                               'schedule_id',
//                               'Schedule ID'
//                             )}
//                           </AppText>

//                           <AppText
//                             variant="caption"
//                             style={
//                               styles.detailValueSmall
//                             }
//                           >
//                             {
//                               selectedPayment.scheduleId
//                             }
//                           </AppText>
//                         </View>
//                       </View>
//                     )}

//                     {selectedPayment.approval_type && (
//                       <View
//                         style={
//                           styles.detailRow
//                         }
//                       >
//                         <MaterialCommunityIcons
//                           name="check-decagram"
//                           size={20}
//                           color={
//                             theme.icon.muted
//                           }
//                         />

//                         <View
//                           style={
//                             styles.detailTextContainer
//                           }
//                         >
//                           <AppText
//                             variant="caption"
//                             style={
//                               styles.detailLabel
//                             }
//                           >
//                             {tSafe(
//                               'approval_type',
//                               'Approval Type'
//                             )}
//                           </AppText>

//                           <AppText
//                             variant="body"
//                             style={
//                               styles.detailValue
//                             }
//                           >
//                             {selectedPayment.approval_type ===
//                             'manual'
//                               ? tSafe(
//                                   'manual_approval',
//                                   'Manual Approval'
//                                 )
//                               : tSafe(
//                                   'automatic',
//                                   'Automatic'
//                                 )}
//                           </AppText>
//                         </View>
//                       </View>
//                     )}
//                   </View>

//                   {/* Notes */}

//                   {selectedPayment.notes && (
//                     <View
//                       style={
//                         styles.detailsSection
//                       }
//                     >
//                       <AppText
//                         variant="body"
//                         style={
//                           styles.sectionLabel
//                         }
//                       >
//                         {tSafe(
//                           'notes',
//                           'Notes'
//                         )}
//                       </AppText>

//                       <View
//                         style={
//                           styles.notesContainer
//                         }
//                       >
//                         <AppText
//                           variant="caption"
//                           style={
//                             styles.notesText
//                           }
//                         >
//                           {
//                             selectedPayment.notes
//                           }
//                         </AppText>
//                       </View>
//                     </View>
//                   )}

//                   {/* ==================================================
//                       ACTION BUTTONS
//                       ================================================== */}

//                   <View
//                     style={
//                       styles.modalActions
//                     }
//                   >
//                     <TouchableOpacity
//                       style={[
//                         styles.modalActionButton,
//                         styles.primaryAction,
//                       ]}
//                       onPress={() => {
//                         closePaymentModal();
//                       }}
//                     >
//                       <MaterialCommunityIcons
//                         name="download"
//                         size={20}
//                         color={
//                           theme.text.inverse
//                         }
//                       />

//                       <AppText
//                         variant="body"
//                         style={
//                           styles.primaryActionText
//                         }
//                       >
//                         {tSafe(
//                           'download_receipt',
//                           'Download Receipt'
//                         )}
//                       </AppText>
//                     </TouchableOpacity>

//                     <TouchableOpacity
//                       style={[
//                         styles.modalActionButton,
//                         styles.secondaryAction,
//                       ]}
//                       onPress={
//                         closePaymentModal
//                       }
//                     >
//                       <AppText
//                         variant="body"
//                         style={
//                           styles.secondaryActionText
//                         }
//                       >
//                         {tSafe(
//                           'close',
//                           'Close'
//                         )}
//                       </AppText>
//                     </TouchableOpacity>
//                   </View>
//                 </>
//               )}
//             </ScrollView>
//           </Animated.View>
//         </TouchableOpacity>
//       </Modal>
//     </View>
//   );
// };

// // ============================================================
// // THEME-AWARE STYLES
// // ============================================================

// const createStyles = (
//   theme,
//   isDark
// ) =>
//   StyleSheet.create({
//     container: {
//       flex: 1,
//       backgroundColor:
//         theme.background.default,
//     },

//     header: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       justifyContent: 'space-between',
//       paddingHorizontal: 16,
//       paddingTop: 60,
//       paddingBottom: 16,
//       backgroundColor:
//         theme.surface.default,
//       borderBottomWidth: 1,
//       borderBottomColor:
//         theme.divider,
//     },

//     headerUserInfo: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       flex: 1,
//       marginLeft: 12,
//     },

//     userAvatar: {
//       width: 40,
//       height: 40,
//       borderRadius: 20,
//       marginRight: 12,
//     },

//     userAvatarPlaceholder: {
//       width: 40,
//       height: 40,
//       borderRadius: 20,
//       backgroundColor:
//         theme.brand.primary,
//       justifyContent: 'center',
//       alignItems: 'center',
//       marginRight: 12,
//     },

//     userName: {
//       fontSize: 16,
//       fontWeight: '600',
//       color: theme.text.primary,
//     },

//     userSubtitle: {
//       fontSize: 12,
//       color: theme.text.secondary,
//       marginTop: 2,
//     },

//     backButton: {
//       padding: 8,
//     },

//     helpButton: {
//       padding: 8,
//     },

//     scrollView: {
//       flex: 1,
//       backgroundColor:
//         theme.background.default,
//     },

//     content: {
//       padding: 16,
//     },

//     loadingContainer: {
//       flex: 1,
//       justifyContent: 'center',
//       alignItems: 'center',
//       backgroundColor:
//         theme.background.default,
//     },

//     loadingText: {
//       marginTop: 16,
//       color: theme.text.secondary,
//     },

//     // ==========================================================
//     // PERIOD SELECTOR
//     // ==========================================================

//     periodSelector: {
//       flexDirection: 'row',
//       marginBottom: 20,
//       backgroundColor:
//         theme.surface.elevated,
//       borderRadius: 14,
//       padding: 4,
//       borderWidth: 1,
//       borderColor:
//         theme.border.default,
//     },

//     periodButton: {
//       flex: 1,
//       paddingVertical: 10,
//       paddingHorizontal: 4,
//       borderRadius: 10,
//       alignItems: 'center',
//     },

//     periodButtonActive: {
//       backgroundColor:
//         theme.brand.primary,
//     },

//     periodButtonText: {
//       fontSize: 12,
//       fontWeight: '500',
//       color: theme.text.secondary,
//       textAlign: 'center',
//     },

//     periodButtonTextActive: {
//       color: theme.text.inverse,
//       fontWeight: '600',
//     },

//     // ==========================================================
//     // EARNINGS CARD — IMPROVED DARK MODE CONTRAST
//     // ==========================================================

//     earningsCard: {
//       backgroundColor: theme.brand.secondary,
//       borderRadius: 18,
//       padding: 20,
//       marginBottom: 16,
//       borderWidth: 1,
//       borderColor: `${theme.brand.primary}60`,
//     },

//     earningsLabel: {
//       fontSize: 14,
//       fontWeight: '600',
//       color: '#FFFFFF',
//       opacity: 1,
//       marginBottom: 8,
//     },

//     earningsAmount: {
//       fontSize: 32,
//       fontWeight: '800',
//       color: '#FFFFFF',
//       marginBottom: 16,
//       lineHeight: 40,
//     },

//     earningsTypeBreakdown: {
//       backgroundColor: isDark
//         ? 'rgba(255,255,255,0.12)'
//         : 'rgba(255,255,255,0.10)',
//       borderRadius: 12,
//       padding: 12,
//       marginBottom: 16,
//       borderWidth: isDark ? 1 : 0,
//       borderColor: 'rgba(255,255,255,0.16)',
//     },

//     earningsTypeItem: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       marginBottom: 10,
//     },

//     earningsTypeItemLast: {
//       flexDirection: 'row',
//       alignItems: 'center',
//     },

//     earningsTypeIcon: {
//       width: 34,
//       height: 34,
//       borderRadius: 17,
//       justifyContent: 'center',
//       alignItems: 'center',
//     },

//     earningsTypeInfo: {
//       marginLeft: 10,
//       flex: 1,
//     },

//     earningsTypeLabel: {
//       fontSize: 12,
//       fontWeight: '600',
//       color: '#FFFFFF',
//       opacity: 1,
//     },

//     earningsTypeAmount: {
//       fontSize: 16,
//       color: '#FFFFFF',
//       fontWeight: '800',
//       marginTop: 3,
//     },

//     earningsStats: {
//       flexDirection: 'row',
//       justifyContent: 'space-between',
//       marginBottom: 12,
//       flexWrap: 'wrap',
//       gap: 8,
//     },

//     stat: {
//       flexDirection: 'row',
//       alignItems: 'center',
//     },

//     statText: {
//       fontSize: 12,
//       color: '#FFFFFF',
//       marginLeft: 4,
//       fontWeight: '600',
//     },

//     badgesContainer: {
//       flexDirection: 'row',
//       flexWrap: 'wrap',
//       marginTop: 8,
//     },

//     badge: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       backgroundColor: 'rgba(255,255,255,0.18)',
//       paddingHorizontal: 8,
//       paddingVertical: 5,
//       borderRadius: 12,
//       marginRight: 8,
//       marginBottom: 4,
//     },

//     badgeText: {
//       fontSize: 11,
//       color: '#FFFFFF',
//       marginLeft: 4,
//       fontWeight: '600',
//     },

//     moreBadgesText: {
//       fontSize: 11,
//       color: '#FFFFFF',
//       fontWeight: '600',
//     },

//     // ==========================================================
//     // PAYOUT
//     // ==========================================================

//     payoutCard: {
//       backgroundColor:
//         theme.card.background,
//       borderRadius: 14,
//       padding: 16,
//       marginBottom: 20,
//       borderWidth: 1,
//       borderColor:
//         theme.card.border,
//     },

//     payoutHeader: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       marginBottom: 12,
//     },

//     payoutInfo: {
//       marginLeft: 12,
//       flex: 1,
//     },

//     payoutLabel: {
//       fontSize: 14,
//       color: theme.text.secondary,
//       marginBottom: 4,
//     },

//     payoutAmount: {
//       fontSize: 24,
//       fontWeight: '700',
//       color: theme.text.primary,
//     },

//     payoutDetails: {
//       flexDirection: 'row',
//       justifyContent: 'space-between',
//       alignItems: 'center',
//     },

//     payoutDate: {
//       fontSize: 12,
//       color: theme.text.muted,
//     },

//     growthText: {
//       fontSize: 12,
//       color: theme.status.success,
//       fontWeight: '500',
//     },

//     growthTextNegative: {
//       fontSize: 12,
//       color: theme.status.error,
//       fontWeight: '500',
//     },

//     // ==========================================================
//     // SECTIONS
//     // ==========================================================

//     section: {
//       marginBottom: 24,
//     },

//     sectionHeader: {
//       flexDirection: 'row',
//       justifyContent: 'space-between',
//       alignItems: 'center',
//       marginBottom: 16,
//     },

//     sectionTitle: {
//       fontSize: 18,
//       fontWeight: '600',
//       color: theme.text.primary,
//     },

//     seeAllText: {
//       fontSize: 14,
//       color: theme.brand.primary,
//       fontWeight: '600',
//     },

//     // ==========================================================
//     // METRICS
//     // ==========================================================

//     metricsGrid: {
//       flexDirection: 'row',
//       flexWrap: 'wrap',
//       gap: 12,
//     },

//     metricCard: {
//       flex: 1,
//       minWidth: '47%',
//       backgroundColor:
//         theme.card.background,
//       borderRadius: 14,
//       padding: 16,
//       alignItems: 'center',
//       borderWidth: 1,
//       borderColor:
//         theme.card.border,
//     },

//     fullWidthMetric: {
//       minWidth: '100%',
//     },

//     metricValue: {
//       fontSize: 20,
//       fontWeight: '700',
//       color: theme.text.primary,
//       marginBottom: 4,
//     },

//     metricLabel: {
//       fontSize: 12,
//       color: theme.text.secondary,
//       textAlign: 'center',
//     },

//     // ==========================================================
//     // PAYMENTS
//     // ==========================================================

//     paymentItem: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       paddingVertical: 16,
//       borderBottomWidth: 1,
//       borderBottomColor:
//         theme.divider,
//     },

//     paymentIcon: {
//       width: 40,
//       height: 40,
//       borderRadius: 20,
//       justifyContent: 'center',
//       alignItems: 'center',
//       marginRight: 12,
//     },

//     paymentDetails: {
//       flex: 1,
//       minWidth: 0,
//     },

//     paymentTitleRow: {
//       flexDirection: 'row',
//       alignItems: 'center',
//     },

//     paymentService: {
//       fontSize: 15,
//       fontWeight: '600',
//       color: theme.text.primary,
//       marginBottom: 4,
//       flexShrink: 1,
//     },

//     paymentClient: {
//       fontSize: 13,
//       color: theme.text.secondary,
//       marginBottom: 2,
//     },

//     paymentDate: {
//       fontSize: 12,
//       color: theme.text.muted,
//     },

//     paymentAmountContainer: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       marginLeft: 8,
//     },

//     paymentAmount: {
//       fontSize: 15,
//       fontWeight: '700',
//       marginRight: 8,
//     },

//     emptyState: {
//       alignItems: 'center',
//       padding: 40,
//       backgroundColor:
//         theme.surface.sunken ||
//         theme.background.sunken,
//       borderRadius: 14,
//       marginTop: 8,
//     },

//     emptyStateText: {
//       fontSize: 16,
//       color: theme.text.secondary,
//       marginTop: 12,
//       fontWeight: '500',
//     },

//     emptyStateSubtext: {
//       fontSize: 14,
//       color: theme.text.muted,
//       marginTop: 4,
//       textAlign: 'center',
//     },

//     // ==========================================================
//     // QUICK ACTIONS
//     // ==========================================================

//     quickActions: {
//       flexDirection: 'row',
//       justifyContent: 'space-between',
//       marginBottom: 24,
//     },

//     actionButton: {
//       flex: 1,
//       alignItems: 'center',
//       padding: 16,
//       backgroundColor:
//         theme.card.background,
//       borderRadius: 14,
//       marginHorizontal: 4,
//       borderWidth: 1,
//       borderColor:
//         theme.card.border,
//     },

//     actionText: {
//       fontSize: 12,
//       color: theme.brand.primary,
//       marginTop: 8,
//       textAlign: 'center',
//       fontWeight: '600',
//     },

//     // ==========================================================
//     // LIFETIME
//     // ==========================================================

//     lifetimeEarnings: {
//       backgroundColor:
//         theme.card.background,
//       borderRadius: 14,
//       padding: 20,
//       borderWidth: 1,
//       borderColor:
//         theme.card.border,
//     },

//     lifetimeHeader: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       marginBottom: 8,
//     },

//     lifetimeTitle: {
//       fontSize: 16,
//       fontWeight: '600',
//       color: theme.text.primary,
//       marginLeft: 8,
//     },

//     lifetimeAmount: {
//       fontSize: 28,
//       fontWeight: '700',
//       color: theme.text.primary,
//       marginBottom: 4,
//     },

//     lifetimeSubtitle: {
//       fontSize: 14,
//       color: theme.text.secondary,
//       marginBottom: 16,
//     },

//     lifetimeBreakdown: {
//       borderTopWidth: 1,
//       borderTopColor:
//         theme.divider,
//       paddingTop: 14,
//     },

//     lifetimeBreakdownItem: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       marginBottom: 10,
//     },

//     lifetimeDot: {
//       width: 8,
//       height: 8,
//       borderRadius: 4,
//       marginRight: 8,
//     },

//     lifetimeBreakdownLabel: {
//       flex: 1,
//       fontSize: 13,
//       color: theme.text.secondary,
//     },

//     lifetimeBreakdownAmount: {
//       fontSize: 14,
//       fontWeight: '600',
//       color: theme.text.primary,
//     },

//     // ==========================================================
//     // MODAL
//     // ==========================================================

//     modalOverlay: {
//       flex: 1,
//       backgroundColor:
//         'rgba(0,0,0,0.55)',
//       justifyContent: 'flex-end',
//     },

//     modalContainer: {
//       backgroundColor:
//         theme.surface.elevated,
//       borderTopLeftRadius: 24,
//       borderTopRightRadius: 24,
//       maxHeight:
//         height * 0.85,
//       paddingBottom:
//         Platform.OS === 'ios'
//           ? 34
//           : 24,
//     },

//     dragHandleContainer: {
//       alignItems: 'center',
//       paddingVertical: 12,
//     },

//     dragHandle: {
//       width: 40,
//       height: 4,
//       backgroundColor:
//         theme.border.strong,
//       borderRadius: 2,
//     },

//     modalContent: {
//       paddingHorizontal: 24,
//       paddingBottom: 24,
//     },

//     modalHeader: {
//       alignItems: 'center',
//       paddingVertical: 24,
//     },

//     modalPaymentIcon: {
//       width: 64,
//       height: 64,
//       borderRadius: 32,
//       justifyContent: 'center',
//       alignItems: 'center',
//       marginBottom: 16,
//     },

//     modalPaymentAmount: {
//       fontSize: 36,
//       fontWeight: '700',
//       color: theme.text.primary,
//       marginBottom: 8,
//     },

//     modalPaymentStatus: {
//       fontSize: 14,
//       fontWeight: '600',
//       paddingHorizontal: 12,
//       paddingVertical: 5,
//       borderRadius: 12,
//       overflow: 'hidden',
//     },

//     divider: {
//       height: 1,
//       backgroundColor:
//         theme.divider,
//       marginVertical: 8,
//     },

//     detailsSection: {
//       marginTop: 24,
//     },

//     sectionLabel: {
//       fontSize: 16,
//       fontWeight: '600',
//       color: theme.text.primary,
//       marginBottom: 16,
//     },

//     detailRow: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       marginBottom: 20,
//     },

//     detailTextContainer: {
//       flex: 1,
//       marginLeft: 12,
//     },

//     detailLabel: {
//       fontSize: 14,
//       color: theme.text.muted,
//       marginBottom: 4,
//     },

//     detailValue: {
//       fontSize: 16,
//       color: theme.text.primary,
//       fontWeight: '500',
//     },

//     detailValueSmall: {
//       fontSize: 14,
//       color: theme.text.secondary,
//       fontWeight: '400',
//     },

//     statusCompleted: {
//       color: theme.status.success,
//     },

//     compensationNotice: {
//       flexDirection: 'row',
//       alignItems: 'flex-start',
//       backgroundColor:
//         `${theme.status.info}14`,
//       borderRadius: 12,
//       padding: 14,
//       marginBottom: 20,
//       borderWidth: 1,
//       borderColor:
//         `${theme.status.info}25`,
//     },

//     compensationNoticeText: {
//       flex: 1,
//       marginLeft: 10,
//       fontSize: 13,
//       lineHeight: 19,
//       color: theme.text.secondary,
//     },

//     notesContainer: {
//       backgroundColor:
//         theme.surface.selected,
//       padding: 16,
//       borderRadius: 12,
//       borderWidth: 1,
//       borderColor:
//         theme.border.default,
//     },

//     notesText: {
//       fontSize: 14,
//       color: theme.text.secondary,
//       lineHeight: 20,
//     },

//     modalActions: {
//       marginTop: 32,
//       gap: 12,
//     },

//     modalActionButton: {
//       flexDirection: 'row',
//       justifyContent: 'center',
//       alignItems: 'center',
//       borderRadius: 14,
//       paddingVertical: 16,
//       gap: 8,
//     },

//     primaryAction: {
//       backgroundColor:
//         theme.brand.primary,
//       borderWidth: 0,
//     },

//     primaryActionText: {
//       color: theme.text.inverse,
//       fontSize: 16,
//       fontWeight: '600',
//     },

//     secondaryAction: {
//       backgroundColor:
//         theme.surface.selected,
//       borderWidth: 1,
//       borderColor:
//         theme.border.default,
//     },

//     secondaryActionText: {
//       color: theme.text.secondary,
//       fontSize: 16,
//       fontWeight: '500',
//     },
//   });

// export default Earnings;
