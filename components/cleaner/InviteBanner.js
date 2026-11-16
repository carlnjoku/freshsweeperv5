// import React, { useState, useEffect } from 'react';
// import {
//   View,
//   Text,
//   StyleSheet,
//   TouchableOpacity,
//   Animated,
//   Dimensions,
// } from 'react-native';
// import { MaterialIcons } from '@expo/vector-icons';
// import COLORS from '../../constants/colors';
// import { tSafe } from '../../utils/tSafe'; // added import

// const { width } = Dimensions.get('window');

// const InviteBanner = ({ onAccept, onDismiss, inviteCount = 1, propertyName }) => {
//   const [slideAnim] = useState(new Animated.Value(-100)); // start hidden above
//   const [opacityAnim] = useState(new Animated.Value(0));

//   useEffect(() => {
//     // slide in when component mounts
//     Animated.parallel([
//       Animated.timing(slideAnim, {
//         toValue: 0,
//         duration: 400,
//         useNativeDriver: true,
//       }),
//       Animated.timing(opacityAnim, {
//         toValue: 1,
//         duration: 400,
//         useNativeDriver: true,
//       }),
//     ]).start();
//   }, []);

//   const handleDismiss = () => {
//     Animated.timing(slideAnim, {
//       toValue: -100,
//       duration: 300,
//       useNativeDriver: true,
//     }).start(() => {
//       onDismiss && onDismiss();
//     });
//   };

//   const handleAccept = () => {
//     onAccept && onAccept();
//   };

//   // Construct message with translation keys
//   const message = inviteCount === 1
//     ? tSafe('pending_invitation_single', `You have a pending invitation to join "${propertyName}".`, { propertyName })
//     : tSafe('pending_invitation_plural', `You have ${inviteCount} pending invitations to join properties.`, { inviteCount });

//   return (
//     <Animated.View
//       style={[
//         styles.container,
//         {
//           transform: [{ translateY: slideAnim }],
//           opacity: opacityAnim,
//         },
//       ]}
//     >
//       <View style={styles.content}>
//         <View style={styles.iconContainer}>
//           <MaterialIcons name="mail-outline" size={28} color={COLORS.primary} />
//         </View>
//         <View style={styles.textContainer}>
//           <Text style={styles.title}>
//             {tSafe('pending_invitation_title', 'Pending Invitation')}
//           </Text>
//           <Text style={styles.message}>{message}</Text>
//         </View>
//         <View style={styles.actions}>
//           <TouchableOpacity style={styles.acceptButton} onPress={handleAccept}>
//             <Text style={styles.acceptText}>
//               {tSafe('accept', 'Accept')}
//             </Text>
//           </TouchableOpacity>
//           <TouchableOpacity style={styles.dismissButton} onPress={handleDismiss}>
//             <MaterialIcons name="close" size={22} color={COLORS.gray} />
//           </TouchableOpacity>
//         </View>
//       </View>
//     </Animated.View>
//   );
// };

// const styles = StyleSheet.create({
//   container: {
//     position: 'absolute',
//     top: 0,
//     left: 0,
//     right: 0,
//     zIndex: 1000,
//     backgroundColor: '#fff',
//     borderBottomWidth: 1,
//     borderBottomColor: '#f0f0f0',
//     shadowColor: '#000',
//     shadowOffset: { width: 0, height: 2 },
//     shadowOpacity: 0.1,
//     shadowRadius: 4,
//     elevation: 5,
//     paddingTop: 10, // extra space for status bar if needed
//   },
//   content: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     paddingHorizontal: 16,
//     paddingVertical: 12,
//     backgroundColor: '#f8fbff', // light blue background
//   },
//   iconContainer: {
//     marginRight: 12,
//     width: 40,
//     alignItems: 'center',
//   },
//   textContainer: {
//     flex: 1,
//     marginRight: 8,
//   },
//   title: {
//     fontSize: 16,
//     fontWeight: '600',
//     color: '#333',
//     marginBottom: 2,
//   },
//   message: {
//     fontSize: 14,
//     color: '#666',
//   },
//   actions: {
//     flexDirection: 'row',
//     alignItems: 'center',
//   },
//   acceptButton: {
//     backgroundColor: COLORS.primary,
//     paddingHorizontal: 14,
//     paddingVertical: 6,
//     borderRadius: 20,
//     marginRight: 8,
//   },
//   acceptText: {
//     color: '#fff',
//     fontWeight: '600',
//     fontSize: 14,
//   },
//   dismissButton: {
//     padding: 4,
//   },
// });

// export default InviteBanner;



import React, { useState, useEffect } from 'react';

import {
  View,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from 'react-native';

import { MaterialIcons } from '@expo/vector-icons';

import { useTheme } from '../../theme';
import AppText from '../../ui/AppText';
import { tSafe } from '../../utils/tSafe';

const InviteBanner = ({
  onAccept,
  onDismiss,
  inviteCount = 1,
  propertyName,
}) => {
  const { theme } = useTheme();
  const styles = createStyles(theme);

  const [slideAnim] = useState(new Animated.Value(-100));
  const [opacityAnim] = useState(new Animated.Value(0));

  useEffect(() => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const handleDismiss = () => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: -100,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onDismiss?.();
    });
  };

  const handleAccept = () => {
    onAccept?.();
  };

  const message =
    inviteCount === 1
      ? tSafe(
          'pending_invitation_single',
          `You have a pending invitation to join "${propertyName}".`,
          { propertyName }
        )
      : tSafe(
          'pending_invitation_plural',
          `You have ${inviteCount} pending invitations to join properties.`,
          { inviteCount }
        );

  return (
    <Animated.View
      style={[
        styles.container,
        {
          transform: [{ translateY: slideAnim }],
          opacity: opacityAnim,
        },
      ]}
    >
      <View style={styles.content}>
        <View style={styles.iconContainer}>
          <MaterialIcons
            name="mail-outline"
            size={28}
            color={theme.brand.primary}
          />
        </View>

        <View style={styles.textContainer}>
          <AppText
            variant="body"
            style={styles.title}
          >
            {tSafe('pending_invitation_title', 'Pending Invitation')}
          </AppText>

          <AppText
            variant="caption"
            style={styles.message}
          >
            {message}
          </AppText>
        </View>

        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.acceptButton}
            onPress={handleAccept}
            activeOpacity={0.8}
          >
            <AppText style={styles.acceptText}>
              {tSafe('accept', 'Accept')}
            </AppText>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.dismissButton}
            onPress={handleDismiss}
            activeOpacity={0.7}
          >
            <MaterialIcons
              name="close"
              size={22}
              color={theme.icon.muted}
            />
          </TouchableOpacity>
        </View>
      </View>
    </Animated.View>
  );
};

const createStyles = (theme) =>
  StyleSheet.create({
    // container: {
    //   position: 'absolute',
    //   top: 0,
    //   left: 0,
    //   right: 0,
    //   zIndex: 1000,
    //   backgroundColor: theme.surface.elevated,
    //   borderBottomWidth: 1,
    //   borderBottomColor: theme.border.default,

    //   shadowColor: '#000',
    //   shadowOffset: {
    //     width: 0,
    //     height: 2,
    //   },
    //   shadowOpacity: 0.1,
    //   shadowRadius: 4,
    //   elevation: 5,

    //   paddingTop: 10,
    // },
    container: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      zIndex: 9999,
      elevation: 20,
      backgroundColor: theme.surface.elevated,
      borderBottomWidth: 1,
      borderBottomColor: theme.border.default,
    
      shadowColor: '#000',
      shadowOffset: {
        width: 0,
        height: 3,
      },
      shadowOpacity: 0.12,
      shadowRadius: 5,
    
      paddingTop: 10,
    },

    content: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 12,
      backgroundColor: theme.surface.elevated,
    },

    iconContainer: {
      marginRight: 12,
      width: 40,
      alignItems: 'center',
      justifyContent: 'center',
    },

    textContainer: {
      flex: 1,
      marginRight: 8,
    },

    title: {
      fontSize: 16,
      fontWeight: '600',
      color: theme.text.primary,
      marginBottom: 3,
    },

    message: {
      fontSize: 13,
      color: theme.text.muted,
      lineHeight: 19,
    },

    actions: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    acceptButton: {
      backgroundColor: theme.brand.primary,
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: 20,
      marginRight: 8,
    },

    acceptText: {
      color: '#FFFFFF',
      fontWeight: '600',
      fontSize: 13,
    },

    dismissButton: {
      padding: 5,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });

export default InviteBanner;