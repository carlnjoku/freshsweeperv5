import React, {
  useContext,
  useState,
  useCallback,
  useMemo,
  useEffect,
} from 'react';

import {
  SafeAreaView,
  Text,
  StyleSheet,
  StatusBar,
  FlatList,
  ScrollView,
  View,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Switch,
} from 'react-native';

import { MaterialCommunityIcons } from '@expo/vector-icons';

import CleaningRequestItem from '../../components/cleaner/CleaningRequestItem';
import { AuthContext } from '../../context/AuthContext';
import { tSafe } from '../../utils/tSafe';
import { useTheme } from '../../theme';


// ---------------------------------------------------------------------------
// CONSTANTS
// ---------------------------------------------------------------------------

const PAGE_SIZE = 5;


// ---------------------------------------------------------------------------
// HELPERS
// ---------------------------------------------------------------------------

const categorizeStatus = (status) => {
  if (
    status === 'pending_payment' ||
    status === 'payment_confirmed'
  ) {
    return 'accepted';
  }

  if (status === 'pending_acceptance') {
    return 'pending';
  }

  if (status === 'declined') {
    return 'declined';
  }

  return status;
};

const getStatusDisplayText = (status) => {
  const category = categorizeStatus(status);

  if (category === 'accepted') {
    if (status === 'pending_payment') {
      return tSafe('accepted_pending_payment', 'Accepted (Pending Payment)');
    }
    if (status === 'payment_confirmed') {
      return tSafe(
        'accepted_payment_confirmed',
        'Accepted (Payment Confirmed)'
      );
    }
    return tSafe('accepted', 'Accepted');
  }

  if (category === 'pending') {
    return tSafe('pending_acceptance', 'Pending Acceptance');
  }

  if (category === 'declined') {
    return tSafe('declined', 'Declined');
  }

  return status;
};

const getStatusIcon = (status) => {
  const category = categorizeStatus(status);

  switch (category) {
    case 'accepted':
      return 'check-circle';
    case 'pending':
      return 'clock-outline';
    case 'declined':
      return 'close-circle';
    default:
      return 'help-circle';
  }
};

const getStatusColor = (status, theme) => {
  const category = categorizeStatus(status);

  switch (category) {
    case 'accepted':
      return theme.status.success;
    case 'pending':
      return theme.status.pending;
    case 'declined':
      return theme.status.error;
    default:
      return theme.text.muted;
  }
};

// Extract a comparable timestamp from a request. Handles:
//   • plain ISO string ("2026-12-05T00:00:27.394000")
//   • Date object
//   • MongoDB extended JSON ({ $date: "..." })
//   • missing / invalid → 0 (sorts to bottom)
const getRequestTimestamp = (request) => {
  if (!request) return 0;

  const raw =
    request.created_at ||
    request.createdAt ||
    request.request_created_at ||
    request.schedule?.created_at ||
    request.schedule?.schedule?.created_at ||
    0;

  const value = raw?.$date || raw;

  const ts = new Date(value).getTime();

  return Number.isFinite(ts) ? ts : 0;
};


// Read the schedule's status across the various possible shapes.
// Returns '' if no schedule status exists.
const getRequestScheduleStatus = (request) => {
  if (!request) return '';

  return String(
    request?.schedule?.schedule?.status ||
    request?.schedule?.status ||
    ''
  )
    .trim()
    .toLowerCase();
};

const isOpenSchedule = (request) =>
  getRequestScheduleStatus(request) === 'open';


// ---------------------------------------------------------------------------
// COMPONENT
// ---------------------------------------------------------------------------

function AllRequests({ route }) {
  const { currency } = useContext(AuthContext);
  const { active_requests = [] } = route.params || {};

  const { theme, isDark } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  const [refreshing, setRefreshing] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState('all');
  const [showClosed, setShowClosed] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [loadingMore, setLoadingMore] = useState(false);

  // -------------------------------------------------------------------------
  // RESET PAGINATION WHEN FILTER CHANGES
  // -------------------------------------------------------------------------

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [selectedFilter]);

  // -------------------------------------------------------------------------
  // REFRESH
  // -------------------------------------------------------------------------

  const handleRefresh = useCallback(() => {
    setRefreshing(true);

    setTimeout(() => {
      setRefreshing(false);
    }, 1500);
  }, []);

  // -------------------------------------------------------------------------
  // FILTER + SORT (latest first)
  // -------------------------------------------------------------------------

  const filteredRequests = useMemo(() => {
    if (!Array.isArray(active_requests)) {
      return [];
    }
  
    // Optional: limit to open schedules (default) or include all (toggle on).
    const source = showClosed
      ? active_requests
      : active_requests.filter(isOpenSchedule);
  
    // Filter by status tab
    const base =
      selectedFilter === 'all'
        ? [...source]
        : source.filter(
            (request) =>
              categorizeStatus(request.status) === selectedFilter
          );
  
    // Latest created_at on top.
    base.sort(
      (a, b) => getRequestTimestamp(b) - getRequestTimestamp(a)
    );
  
    return base;
  }, [active_requests, selectedFilter, showClosed]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [selectedFilter, showClosed]);

  // -------------------------------------------------------------------------
  // PAGINATED SLICE
  // -------------------------------------------------------------------------

  const displayedRequests = useMemo(
    () => filteredRequests.slice(0, visibleCount),
    [filteredRequests, visibleCount]
  );

  const hasMore = visibleCount < filteredRequests.length;

  const loadMore = useCallback(() => {
    if (loadingMore || !hasMore) return;

    setLoadingMore(true);

    // Defer so the spinner can paint before the list grows.
    requestAnimationFrame(() => {
      setVisibleCount((prev) =>
        Math.min(prev + PAGE_SIZE, filteredRequests.length)
      );
      setLoadingMore(false);
    });
  }, [loadingMore, hasMore, filteredRequests.length]);

  const handleEndReached = useCallback(() => {
    loadMore();
  }, [loadMore]);

  // -------------------------------------------------------------------------
  // STATUS COUNTS (all-time, not page-scoped)
  // -------------------------------------------------------------------------

  const statusCounts = useMemo(() => {
    if (!Array.isArray(active_requests)) {
      return { pending: 0, accepted: 0, declined: 0, total: 0 };
    }
  
    const source = showClosed
      ? active_requests
      : active_requests.filter(isOpenSchedule);
  
    let pendingCount = 0;
    let acceptedCount = 0;
    let declinedCount = 0;
  
    source.forEach((request) => {
      const category = categorizeStatus(request.status);
  
      switch (category) {
        case 'pending':
          pendingCount++;
          break;
        case 'accepted':
          acceptedCount++;
          break;
        case 'declined':
          declinedCount++;
          break;
        default:
          break;
      }
    });
  
    return {
      pending: pendingCount,
      accepted: acceptedCount,
      declined: declinedCount,
      total: source.length,
    };
  }, [active_requests, showClosed]);

  // -------------------------------------------------------------------------
  // LIST HANDLERS
  // -------------------------------------------------------------------------

  const keyExtractor = useCallback((item, index) => {
    return String(item?._id || `req-idx-${index}`);
  }, []);

  const renderItem = useCallback(
    ({ item }) => {
      const category = categorizeStatus(item.status);
      const statusDisplayText = getStatusDisplayText(item.status);
      const statusColor = getStatusColor(item.status, theme);
      const statusIcon = getStatusIcon(item.status);

      return (
        <CleaningRequestItem
          item={item}
          status={item.status}
          category={category}
          statusDisplayText={statusDisplayText}
          statusColor={statusColor}
          statusIcon={statusIcon}
          currency={currency}
        />
      );
    },
    [currency, theme]
  );

  const itemSeparatorComponent = useCallback(
    () => <View style={styles.separator} />,
    [styles]
  );

  // -------------------------------------------------------------------------
  // HEADER (stable element)
  // -------------------------------------------------------------------------

  const listHeaderComponent = useMemo(
    () => (
      <View style={styles.headerContainer}>
        <Text style={styles.title}>
          {tSafe('all_cleaning_requests', 'All Cleaning Requests')}
        </Text>

        <Text style={styles.subtitle}>
          {tSafe(
            'review_manage_requests',
            "Review and manage all cleaning requests you've received"
          )}
        </Text>

        <View style={styles.archiveToggleRow}>
          <View style={styles.archiveToggleTextContainer}>
            <Text style={styles.archiveToggleLabel}>
              {showClosed
                ? tSafe('showing_all_requests', 'Showing all requests')
                : tSafe('showing_open_requests', 'Showing open requests only')}
            </Text>
            <Text style={styles.archiveToggleHint}>
              {showClosed
                ? tSafe(
                    'archive_included_hint',
                    'Including accepted, completed, and cancelled'
                  )
                : tSafe(
                    'archive_excluded_hint',
                    'Turn on to see past requests'
                  )}
            </Text>
          </View>
          <Switch
            value={showClosed}
            onValueChange={setShowClosed}
            trackColor={{
              false: theme.border.default,
              true: theme.brand.primary,
            }}
            thumbColor={theme.button.primaryText}
          />
        </View>

        {/* Filter tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterTabsContainer}
          contentContainerStyle={styles.filterTabsContent}
        >
          {/* ALL */}
          <TouchableOpacity
            activeOpacity={0.8}
            style={[
              styles.filterTab,
              selectedFilter === 'all' && styles.filterTabActive,
            ]}
            onPress={() => setSelectedFilter('all')}
          >
            <Text
              style={[
                styles.filterTabText,
                selectedFilter === 'all' && styles.filterTabTextActive,
              ]}
            >
              {tSafe('all', 'All')}
            </Text>
          </TouchableOpacity>

          {/* PENDING */}
          <TouchableOpacity
            activeOpacity={0.8}
            style={[
              styles.filterTab,
              selectedFilter === 'pending' && styles.filterTabActive,
            ]}
            onPress={() => setSelectedFilter('pending')}
          >
            <View style={styles.filterTabContent}>
              <MaterialCommunityIcons
                name="clock-outline"
                size={14}
                color={
                  selectedFilter === 'pending'
                    ? theme.icon.inverse
                    : theme.status.pending
                }
              />
              <Text
                style={[
                  styles.filterTabText,
                  selectedFilter === 'pending' &&
                    styles.filterTabTextActive,
                ]}
              >
                {tSafe('pending_filter', 'Pending')} ({statusCounts.pending})
              </Text>
            </View>
          </TouchableOpacity>

          {/* ACCEPTED */}
          <TouchableOpacity
            activeOpacity={0.8}
            style={[
              styles.filterTab,
              selectedFilter === 'accepted' && styles.filterTabActive,
            ]}
            onPress={() => setSelectedFilter('accepted')}
          >
            <View style={styles.filterTabContent}>
              <MaterialCommunityIcons
                name="check-circle"
                size={14}
                color={
                  selectedFilter === 'accepted'
                    ? theme.icon.inverse
                    : theme.status.success
                }
              />
              <Text
                style={[
                  styles.filterTabText,
                  selectedFilter === 'accepted' &&
                    styles.filterTabTextActive,
                ]}
              >
                {tSafe('accepted_filter', 'Accepted')} ({statusCounts.accepted})
              </Text>
            </View>
          </TouchableOpacity>

          {/* DECLINED */}
          <TouchableOpacity
            activeOpacity={0.8}
            style={[
              styles.filterTab,
              selectedFilter === 'declined' && styles.filterTabActive,
            ]}
            onPress={() => setSelectedFilter('declined')}
          >
            <View style={styles.filterTabContent}>
              <MaterialCommunityIcons
                name="close-circle"
                size={14}
                color={
                  selectedFilter === 'declined'
                    ? theme.icon.inverse
                    : theme.status.error
                }
              />
              <Text
                style={[
                  styles.filterTabText,
                  selectedFilter === 'declined' &&
                    styles.filterTabTextActive,
                ]}
              >
                {tSafe('declined_filter', 'Declined')} ({statusCounts.declined})
              </Text>
            </View>
          </TouchableOpacity>
        </ScrollView>

        {/* Results summary */}
        <View style={styles.resultsContainer}>
          <View style={styles.resultsHeader}>
            <Text style={styles.resultsText}>
              {tSafe(
                'showing_x_requests',
                'Showing {count} request{s}',
                {
                  count: filteredRequests.length,
                  s: filteredRequests.length !== 1 ? 's' : '',
                }
              )}
            </Text>

            {selectedFilter !== 'all' && (
              <View
                style={[
                  styles.filterBadge,
                  {
                    backgroundColor:
                      getStatusColor(selectedFilter, theme) + '20',
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name={getStatusIcon(selectedFilter)}
                  size={12}
                  color={getStatusColor(selectedFilter, theme)}
                />
                <Text
                  style={[
                    styles.filterBadgeText,
                    { color: getStatusColor(selectedFilter, theme) },
                  ]}
                >
                  {selectedFilter === 'pending'
                    ? tSafe('awaiting_response', 'Awaiting Response')
                    : selectedFilter === 'accepted'
                    ? tSafe('in_progress_paid', 'In Progress / Paid')
                    : tSafe('not_available', 'Not Available')}
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>
    ),
    [styles, theme, selectedFilter, statusCounts, filteredRequests.length]
  );

  // -------------------------------------------------------------------------
  // FOOTER — "Load More" + "Showing X of Y"
  // -------------------------------------------------------------------------

  const listFooterComponent = useMemo(() => {
    if (filteredRequests.length === 0) {
      return null;
    }

    if (!hasMore) {
      return (
        <View style={styles.endOfListContainer}>
          <Text style={styles.endOfListText}>
            {tSafe('no_more_requests', "You've seen all requests")}
          </Text>
        </View>
      );
    }

    return (
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.loadMoreButton, loadingMore && styles.loadMoreDisabled]}
          onPress={loadMore}
          disabled={loadingMore}
          activeOpacity={0.85}
        >
          {loadingMore ? (
            <ActivityIndicator size="small" color={theme.brand.primary} />
          ) : (
            <Text style={styles.loadMoreButtonText}>
              {tSafe('load_more', 'Load More')}
            </Text>
          )}
        </TouchableOpacity>

        <Text style={styles.footerHint}>
          {tSafe(
            'showing_x_of_y',
            'Showing {shown} of {total}',
            {
              shown: Math.min(visibleCount, filteredRequests.length),
              total: filteredRequests.length,
            }
          )}
        </Text>
      </View>
    );
  }, [
    hasMore,
    loadingMore,
    visibleCount,
    filteredRequests.length,
    styles,
    theme,
    loadMore,
  ]);

  // -------------------------------------------------------------------------
  // EMPTY STATE
  // -------------------------------------------------------------------------

  // const listEmptyComponent = useMemo(() => {
  //   const emptyIcon =
  //     selectedFilter === 'accepted'
  //       ? 'check-circle'
  //       : selectedFilter === 'declined'
  //       ? 'close-circle'
  //       : selectedFilter === 'pending'
  //       ? 'clock-outline'
  //       : 'calendar-search';

  //   return (
  //     <View style={styles.emptyContainer}>
  //       <View style={styles.emptyIconContainer}>
  //         <MaterialCommunityIcons
  //           name={emptyIcon}
  //           size={52}
  //           color={theme.icon.muted}
  //         />
  //       </View>

  //       <Text style={styles.emptyTitle}>
  //         {selectedFilter === 'all'
  //           ? tSafe('no_cleaning_requests', 'No Cleaning Requests')
  //           : tSafe('no_filter_requests', 'No {filter} requests', {
  //               filter: tSafe(selectedFilter, selectedFilter),
  //             })}
  //       </Text>

  //       <Text style={styles.emptyText}>
  //         {selectedFilter === 'all'
  //           ? tSafe(
  //               'no_requests_yet',
  //               "You haven't received any cleaning requests yet."
  //             )
  //           : selectedFilter === 'pending'
  //           ? tSafe(
  //               'no_pending_requests',
  //               "You don't have any pending acceptance requests."
  //             )
  //           : selectedFilter === 'accepted'
  //           ? tSafe(
  //               'no_accepted_requests',
  //               "You don't have any accepted requests."
  //             )
  //           : tSafe(
  //               'no_declined_requests',
  //               "You don't have any declined requests."
  //             )}
  //       </Text>

  //       {selectedFilter !== 'all' && (
  //         <TouchableOpacity
  //           activeOpacity={0.85}
  //           style={styles.viewAllButton}
  //           onPress={() => setSelectedFilter('all')}
  //         >
  //           <Text style={styles.viewAllButtonText}>
  //             {tSafe('view_all_requests', 'View All Requests')}
  //           </Text>
  //         </TouchableOpacity>
  //       )}
  //     </View>
  //   );
  // }, [styles, theme, selectedFilter]);

  const listEmptyComponent = useMemo(() => {
    const isEmptyDueToArchive =
      !showClosed &&
      Array.isArray(active_requests) &&
      active_requests.length > 0 &&
      !active_requests.some(isOpenSchedule);
  
    const emptyIcon =
      selectedFilter === 'accepted'
        ? 'check-circle'
        : selectedFilter === 'declined'
        ? 'close-circle'
        : selectedFilter === 'pending'
        ? 'clock-outline'
        : isEmptyDueToArchive
        ? 'archive-outline'
        : 'calendar-search';
  
    return (
      <View style={styles.emptyContainer}>
        <View style={styles.emptyIconContainer}>
          <MaterialCommunityIcons
            name={emptyIcon}
            size={52}
            color={theme.icon.muted}
          />
        </View>
  
        <Text style={styles.emptyTitle}>
          {isEmptyDueToArchive
            ? tSafe('no_open_requests', 'No Open Requests')
            : selectedFilter === 'all'
            ? tSafe('no_cleaning_requests', 'No Cleaning Requests')
            : tSafe('no_filter_requests', 'No {filter} requests', {
                filter: tSafe(selectedFilter, selectedFilter),
              })}
        </Text>
  
        <Text style={styles.emptyText}>
          {isEmptyDueToArchive
            ? tSafe(
                'no_open_requests_hint',
                "There are no open requests right now. Toggle on the switch above to see past requests."
              )
            : selectedFilter === 'all'
            ? tSafe(
                'no_requests_yet',
                "You haven't received any cleaning requests yet."
              )
            : selectedFilter === 'pending'
            ? tSafe(
                'no_pending_requests',
                "You don't have any pending acceptance requests."
              )
            : selectedFilter === 'accepted'
            ? tSafe(
                'no_accepted_requests',
                "You don't have any accepted requests."
              )
            : tSafe(
                'no_declined_requests',
                "You don't have any declined requests."
              )}
        </Text>
  
        {!isEmptyDueToArchive && selectedFilter !== 'all' && (
          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.viewAllButton}
            onPress={() => setSelectedFilter('all')}
          >
            <Text style={styles.viewAllButtonText}>
              {tSafe('view_all_requests', 'View All Requests')}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }, [styles, theme, selectedFilter, showClosed, active_requests]);

  // -------------------------------------------------------------------------
  // RENDER
  // -------------------------------------------------------------------------

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.background.default}
      />

      <FlatList
        data={displayedRequests}
        renderItem={renderItem}
        ListHeaderComponent={listHeaderComponent}
        ListEmptyComponent={listEmptyComponent}
        ListFooterComponent={listFooterComponent}
        // ItemSeparatorComponent={itemSeparatorComponent}
        keyExtractor={keyExtractor}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.contentContainer}
        // onEndReached={handleEndReached}
        // onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[theme.brand.primary]}
            tintColor={theme.brand.primary}
            progressBackgroundColor={theme.surface.elevated}
          />
        }
      />
    </SafeAreaView>
  );
}


// =============================================================================
// STYLES
// =============================================================================

const createStyles = (theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.background.default,
    },

    contentContainer: {
      paddingHorizontal: 16,
      paddingBottom: 24,
    },

    // HEADER

    headerContainer: {
      paddingTop: 20,
      paddingBottom: 8,
      backgroundColor: theme.background.default,
    },

    title: {
      fontSize: 24,
      fontWeight: '700',
      color: theme.text.primary,
      marginBottom: 8,
      letterSpacing: -0.3,
    },

    subtitle: {
      fontSize: 14,
      lineHeight: 20,
      color: theme.text.secondary,
      marginBottom: 20,
    },

    // FILTERS

    filterTabsContainer: {
      marginBottom: 16,
    },

    filterTabsContent: {
      paddingRight: 4,
    },

    filterTab: {
      minHeight: 40,
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderRadius: 10,
      marginRight: 8,
      justifyContent: 'center',
      backgroundColor: theme.surface.elevated,
      borderWidth: 1,
      borderColor: theme.border.default,
    },

    filterTabActive: {
      backgroundColor: theme.brand.primary,
      borderColor: theme.brand.primary,
    },

    filterTabContent: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
    },

    filterTabText: {
      fontSize: 12,
      fontWeight: '500',
      color: theme.text.secondary,
    },

    filterTabTextActive: {
      color: theme.text.inverse,
      fontWeight: '600',
    },

    // RESULTS SUMMARY

    resultsContainer: {
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: theme.divider,
      marginBottom: 16,
    },

    resultsHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 10,
    },

    resultsText: {
      flex: 1,
      fontSize: 13,
      fontWeight: '500',
      color: theme.text.secondary,
    },

    filterBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: 12,
      gap: 4,
    },

    filterBadgeText: {
      fontSize: 11,
      fontWeight: '600',
    },

    // EMPTY STATE

    emptyContainer: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 56,
      paddingHorizontal: 24,
      backgroundColor: theme.card.background,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: theme.card.border,
      marginTop: 8,
    },

    emptyIconContainer: {
      width: 84,
      height: 84,
      borderRadius: 42,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.background.sunken,
      marginBottom: 4,
    },

    emptyTitle: {
      fontSize: 19,
      fontWeight: '700',
      color: theme.text.primary,
      marginTop: 16,
      marginBottom: 8,
      textAlign: 'center',
    },

    emptyText: {
      fontSize: 14,
      lineHeight: 20,
      color: theme.text.secondary,
      textAlign: 'center',
      marginBottom: 20,
      maxWidth: 320,
    },

    viewAllButton: {
      paddingHorizontal: 20,
      paddingVertical: 11,
      backgroundColor: theme.button.primaryBackground,
      borderRadius: 10,
    },

    viewAllButtonText: {
      fontSize: 14,
      fontWeight: '600',
      color: theme.button.primaryText,
    },

    // LIST

    separator: {
      height: 1,
      backgroundColor: theme.divider,
      marginVertical: 8,
    },

    // PAGINATION FOOTER

    footer: {
      paddingTop: 20,
      paddingBottom: 12,
      alignItems: 'center',
      gap: 10,
    },

    loadMoreButton: {
      minHeight: 42,
      paddingHorizontal: 24,
      paddingVertical: 10,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.surface.elevated,
      borderWidth: 1,
      borderColor: theme.brand.primary,
      minWidth: 160,
    },

    loadMoreDisabled: {
      opacity: 0.6,
    },

    loadMoreButtonText: {
      fontSize: 14,
      fontWeight: '600',
      color: theme.brand.primary,
    },

    footerHint: {
      fontSize: 12,
      color: theme.text.muted,
      textAlign: 'center',
    },

    endOfListContainer: {
      paddingVertical: 20,
      alignItems: 'center',
    },

    endOfListText: {
      fontSize: 12,
      color: theme.text.muted,
      fontStyle: 'italic',
    },

    archiveToggleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 12,
      paddingHorizontal: 14,
      borderRadius: 12,
      backgroundColor: theme.surface.elevated,
      borderWidth: 1,
      borderColor: theme.border.default,
      marginBottom: 16,
    },
    
    archiveToggleTextContainer: {
      flex: 1,
      paddingRight: 12,
    },
    
    archiveToggleLabel: {
      fontSize: 13,
      fontWeight: '600',
      color: theme.text.primary,
      marginBottom: 2,
    },
    
    archiveToggleHint: {
      fontSize: 11,
      color: theme.text.muted,
      lineHeight: 15,
    },
  });


export default React.memo(AllRequests);
