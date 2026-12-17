import React, {
  useContext,
  useCallback,
  useMemo,
} from 'react';

import {
  View,
  Text,
  FlatList,
  StyleSheet,
} from 'react-native';

import * as Animatable from 'react-native-animatable';

import {
  MaterialCommunityIcons,
} from '@expo/vector-icons';

import CleaningRequestItem from '../../../components/cleaner/CleaningRequestItem';
import { AuthContext } from '../../../context/AuthContext';
import { tSafe } from '../../../utils/tSafe';
import { useTheme } from '../../../theme';


// ---------------------------------------------------------------------------
// EMPTY STATE — matches Upcoming's variant pattern
// ---------------------------------------------------------------------------

const renderEmptyState = (styles, theme, type = 'general') => {
  const messages = {
    general: {
      icon: 'inbox-outline',
      title: tSafe(
        'requests_empty_general_title',
        'No Requests'
      ),
      message: tSafe(
        'requests_empty_general_message',
        "You have no pending cleaning requests at the moment. When hosts send you new jobs, they'll appear here."
      ),
    },

    filtered: {
      icon: 'text-box-search-outline',
      title: tSafe(
        'requests_empty_filtered_title',
        'No Matching Requests'
      ),
      message: tSafe(
        'requests_empty_filtered_message',
        'Try adjusting your filters to see more requests.'
      ),
    },

    error: {
      icon: 'alert-circle-outline',
      title: tSafe(
        'requests_empty_error_title',
        'Unable to Load Requests'
      ),
      message: tSafe(
        'requests_empty_error_message',
        'There was an issue loading your requests. Please pull down to refresh or check your connection.'
      ),
    },
  };

  const { icon, title, message } = messages[type] || messages.general;

  return (
    <Animatable.View
      animation="fadeInUp"
      duration={600}
      delay={100}
      style={styles.emptyState}
    >
      <MaterialCommunityIcons
        name={icon}
        size={80}
        color={theme.icon.muted}
      />

      <Text style={styles.emptyStateTitle}>
        {title}
      </Text>

      <Text style={styles.emptyStateText}>
        {message}
      </Text>
    </Animatable.View>
  );
};


// ---------------------------------------------------------------------------
// COMPONENT
// ---------------------------------------------------------------------------

function Requests({ requests = [] }) {
  const { currency } = useContext(AuthContext);
  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  const keyExtractor = useCallback((item, index) => {
    const id =
      item?.requestId ||
      item?.item?.requestId ||
      item?._id ||
      item?.item?._id;
    return id ? `req-${id}` : `idx-${index}`;
  }, []);

  const renderItem = useCallback(
    ({ item }) => (
      <CleaningRequestItem
        item={item}
        status={item?.status}
        currency={currency}
      />
    ),
    [currency]
  );

  const itemSeparator = useCallback(
    () => <View style={styles.itemSeparator} />,
    [styles]
  );

  const contentContainerStyle = useMemo(
    () => ({
      flexGrow: requests.length === 0 ? 1 : undefined,
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 30,
    }),
    [requests.length]
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={requests}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ItemSeparatorComponent={itemSeparator}
        contentContainerStyle={contentContainerStyle}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            {renderEmptyState(styles, theme, 'general')}
          </View>
        }
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}


// ---------------------------------------------------------------------------
// THEMED STYLES
// ---------------------------------------------------------------------------

const createStyles = (theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.background.default,
      paddingVertical: 15,
    },

    itemSeparator: {
      height: 12,
    },

    // ---------------------------------------------------------------------
    // Empty state — same structure as Upcoming
    // ---------------------------------------------------------------------

    emptyContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },

    emptyState: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 40,
      paddingVertical: 60,
    },

    emptyStateTitle: {
      fontSize: 18,
      fontWeight: '600',
      color: theme.text.primary,
      marginTop: 16,
      marginBottom: 8,
      textAlign: 'center',
    },

    emptyStateText: {
      fontSize: 14,
      color: theme.text.secondary,
      textAlign: 'center',
      lineHeight: 20,
      marginBottom: 20,
    },
  });


export default React.memo(Requests);


// import React,{useContext, useCallback, useMemo} from 'react';
// import {
//   View,
//   Text,
//   FlatList,
//   TouchableOpacity,
//   StyleSheet,
//   Dimensions,
// } from 'react-native';
// import { MaterialCommunityIcons } from '@expo/vector-icons';
// import * as Animatable from 'react-native-animatable';
// import COLORS from '../../../constants/colors';
// import CleaningRequestItem from '../../../components/cleaner/CleaningRequestItem';
// import { AuthContext } from '../../../context/AuthContext';
// import { tSafe } from '../../../utils/tSafe';

// const { width } = Dimensions.get('window');

// // ---------------------------------------------------------------------------
// // EMPTY STATE
// // ---------------------------------------------------------------------------

// const renderEmptyState = (type = 'general') => {
//   const messages = {
//     general: {
//       icon: 'inbox-outline',
//       title: tSafe('requests_empty_general_title', 'No Requests'),
//       message: tSafe(
//         'requests_empty_general_message',
//         "You have no pending cleaning requests at the moment. When hosts send you new jobs, they'll appear here."
//       ),
//     },
//     filtered: {
//       icon: 'text-box-search-outline',
//       title: tSafe('requests_empty_filtered_title', 'No Matching Requests'),
//       message: tSafe(
//         'requests_empty_filtered_message',
//         'Try adjusting your filters to see more requests.'
//       ),
//     },
//     error: {
//       icon: 'alert-circle-outline',
//       title: tSafe('requests_empty_error_title', 'Unable to Load Requests'),
//       message: tSafe(
//         'requests_empty_error_message',
//         'There was an issue loading your requests. Please pull down to refresh or check your connection.'
//       ),
//     },
//   };

//   const config = messages[type] || messages.general;

//   return (
//     <Animatable.View animation="fadeInUp" duration={600} delay={10}>
//       <View style={styles.emptyContainer}>
//         <View style={styles.emptyIconWrapper}>
//           <MaterialCommunityIcons
//             name={config.icon}
//             size={80}
//             color="#ccc"
//           />
//         </View>
//         <Text style={styles.emptyTitle}>{config.title}</Text>
//         <Text style={styles.emptyDescription}>{config.message}</Text>
//       </View>
//     </Animatable.View>
//   );
// };


// function Requests({ requests = [] }) {
  
//   const { currency } = useContext(AuthContext);
  

//   // AFTER — add inside the component
//   const renderItem = useCallback(
//     ({ item }) => (
//       <CleaningRequestItem item={item} status={item?.status} currency={currency} />

//     ),
//     [currency]
//   );

//   const contentContainerStyle = useMemo(
//     () => ({
//       flexGrow: requests.length === 0 ? 1 : undefined,
//       paddingHorizontal: 16,
//       paddingTop: 16,
//       paddingBottom: 30,
//     }),
//     [requests.length]
//   );

//   const keyExtractor = useCallback((item, index) => {
//   const id =
//     item?.requestId ||
//     item?.item?.requestId ||
//     item?._id ||
//     item?.item?._id;
//   return id ? `req-${id}` : `idx-${index}`;
// }, []);

//   return (
    
//     <FlatList
//       data={requests}
      
//       keyExtractor={keyExtractor}
//       renderItem={renderItem}
//       contentContainerStyle={contentContainerStyle}
//       ListEmptyComponent={renderEmptyState}
//       showsVerticalScrollIndicator={false}
//     />


//   );
// }

// const styles = StyleSheet.create({
//   cardWrapper: {
//     marginBottom: 16,
//   },
//   card: {
//     backgroundColor: '#fff',
//     borderRadius: 16,
//     padding: 16,
//     shadowColor: '#000',
//     shadowOffset: { width: 0, height: 4 },
//     shadowOpacity: 0.08,
//     shadowRadius: 12,
//     elevation: 4,
//     borderWidth: 1,
//     borderColor: '#f0f0f0',
//   },
//   header: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     marginBottom: 12,
//   },
//   propertyIcon: {
//     width: 36,
//     height: 36,
//     borderRadius: 18,
//     backgroundColor: COLORS.primary_light || '#E8F0FE',
//     alignItems: 'center',
//     justifyContent: 'center',
//     marginRight: 10,
//   },
//   propertyName: {
//     flex: 1,
//     fontSize: 15,
//     fontWeight: '600',
//     color: '#222',
//   },
//   // ✅ New fee badge style
//   feeBadge: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     backgroundColor: '#E8F5E9',
//     paddingHorizontal: 10,
//     paddingVertical: 4,
//     borderRadius: 12,
//     gap: 4,
//   },
//   feeText: {
//     fontSize: 13,
//     fontWeight: '600',
//     color: '#2E7D32',
//   },
//   detailRow: {
//     flexDirection: 'row',
//     justifyContent: 'space-between',
//     marginBottom: 14,
//     paddingHorizontal: 2,
//   },
//   detailItem: {
//     flexDirection: 'row',
//     alignItems: 'center',
//   },
//   detailText: {
//     marginLeft: 5,
//     fontSize: 13,
//     color: '#555',
//   },
//   actions: {
//     flexDirection: 'row',
//     justifyContent: 'space-between',
//     gap: 10,
//   },
//   actionButton: {
//     flex: 1,
//     flexDirection: 'row',
//     alignItems: 'center',
//     justifyContent: 'center',
//     paddingVertical: 8,
//     paddingHorizontal: 10,
//     borderRadius: 8,
//     gap: 4,
//   },
//   declineButton: {
//     backgroundColor: '#FFF5F5',
//     borderWidth: 1,
//     borderColor: '#FFCDD2',
//   },
//   declineText: {
//     fontSize: 13,
//     fontWeight: '500',
//     color: '#E53935',
//   },
//   acceptButton: {
//     backgroundColor: COLORS.primary,
//   },
//   acceptText: {
//     fontSize: 13,
//     fontWeight: '500',
//     color: '#fff',
//   },
//   emptyContainer: {
//     flex: 1,
//     justifyContent: 'center',
//     alignItems: 'center',
//     paddingHorizontal: 40,
//     marginTop: 40,
//   },
//   emptyIconWrapper: {
//     width: 120,
//     height: 120,
//     borderRadius: 60,
//     backgroundColor: '#F5F5F5',
//     alignItems: 'center',
//     justifyContent: 'center',
//     marginBottom: 20,
//   },
//   emptyTitle: {
//     fontSize: 20,
//     fontWeight: '700',
//     color: COLORS.light_gray,
//     marginBottom: 6,
//   },
//   emptyDescription: {
//     fontSize: 15,
//     color: '#999',
//     textAlign: 'center',
//     lineHeight: 22,
//   },
// });

// export default React.memo(Requests);