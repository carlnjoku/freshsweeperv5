// import React from 'react';
// import { View, Text, StyleSheet, StatusBar, Platform, TouchableOpacity } from 'react-native';
// import { SafeAreaView } from 'react-native-safe-area-context';
// import { MaterialIcons } from '@expo/vector-icons'; // For the close button icon

// const HeaderWithStatusBarAndClose = ({ title, onClose }) => {
//   return (
//     <SafeAreaView style={styles.safeArea}>
//       <View style={styles.headerContainer}>
//         {/* Title */}
//         <Text style={styles.headerText}>{title}</Text>
        
//         {/* Close Button */}
//         <TouchableOpacity style={styles.closeButton} onPress={onClose}>
//           <MaterialIcons name="close" size={24} color="#333" />
//         </TouchableOpacity>
//       </View>
//     </SafeAreaView>
//   );
// };


// const styles = StyleSheet.create({
//   safeArea: {
//     backgroundColor: '#ffffff', // Matches the header's background
//   },
//   // headerContainer: {
//   //   height: 60, // Height of the header below the status bar
//   //   marginTop:0,
//   //   backgroundColor: '#ffffff',
//   //   justifyContent: 'center',
//   //   alignItems: 'center',
//   //   position: 'relative', // Ensures layout elements are positioned relative to the parent
//   //   flexDirection: 'row', // Allows placing the title and button in the same row
//   //   // Shadow for both iOS and Android
//   //   ...Platform.select({
//   //     ios: {
//   //       shadowColor: '#ddd', // Shadow color
//   //       shadowOffset: { width: 0, height: 2 }, // Shadow offset (horizontal and vertical)
//   //       shadowOpacity: 0.6, // Shadow opacity
//   //       shadowRadius: 2, // Shadow spread radius
//   //     },
//   //     android: {
//   //       elevation: 5, // Shadow elevation for Android
//   //     },
//   //   }),
//   // },

//   headerContainer: {
//     height: Platform.select({
//       ios: 40,
//       android: 60,
//     }),
//     marginTop: 0,
//     backgroundColor: '#ffffff',
//     justifyContent: 'center',
//     alignItems: 'center',
//     position: 'relative',
//     flexDirection: 'row',
  
//     ...Platform.select({
//       ios: {
//         shadowColor: '#ddd',
//         shadowOffset: { width: 0, height: 2 },
//         shadowOpacity: 0.6,
//         shadowRadius: 2,
//       },
//       android: {
//         elevation: 5,
//       },
//     }),
//   },
//   headerText: {
//     fontSize: 20,
//     fontWeight: 'bold',
//     color: '#333',
//     flex: 1, // Makes the title take available space
//     textAlign: 'center', // Centers the title text
//   },
//   closeButton: {
//     position: 'absolute',
//     right: 10, // Positions the button to the right
//     top: 10, // Aligns the button vertically in the header
//   },
// });

// export default HeaderWithStatusBarAndClose;



// import React from 'react';
// import { View, Text, StyleSheet, Platform, TouchableOpacity } from 'react-native';
// import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
// import { MaterialIcons } from '@expo/vector-icons';

// const HeaderWithStatusBarAndClose = ({ title, onClose }) => {
//   const insets = useSafeAreaInsets();
  
//   // If you want to avoid using the hook, you can also do:
//   // const topPadding = Platform.OS === 'ios' ? insets.top : StatusBar.currentHeight || 0;
//   // but the hook works inside a SafeAreaProvider context.

//   return (
//     <View style={[styles.headerWrapper, { paddingTop: insets.top }]}>
//       <View style={styles.headerContainer}>
//         <Text style={styles.headerText}>{title}</Text>
//         <TouchableOpacity style={styles.closeButton} onPress={onClose}>
//           <MaterialIcons name="close" size={24} color="#333" />
//         </TouchableOpacity>
//       </View>
//     </View>
//   );
// };

// const styles = StyleSheet.create({
//   headerWrapper: {
//     backgroundColor: '#ffffff',
//   },
//   headerContainer: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     justifyContent: 'center',
//     paddingVertical: 12,
//     paddingHorizontal: 16,
//     backgroundColor: '#ffffff',
//     // Shadow
//     ...Platform.select({
//       ios: {
//         shadowColor: '#ddd',
//         shadowOffset: { width: 0, height: 2 },
//         shadowOpacity: 0.6,
//         shadowRadius: 2,
//       },
//       android: {
//         elevation: 5,
//       },
//     }),
//   },
//   headerText: {
//     fontSize: 20,
//     fontWeight: 'bold',
//     color: '#333',
//     flex: 1,
//     textAlign: 'center',
//   },
//   closeButton: {
//     position: 'absolute',
//     right: 16,
//     top: 12, // matches paddingVertical
//   },
// });

// export default HeaderWithStatusBarAndClose;




import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Platform,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useTheme } from '../../theme';
import { tSafe } from '../../utils/tSafe';

const HeaderWithStatusBarAndClose = ({ title, onClose }) => {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View
      style={[
        styles.headerWrapper,
        { paddingTop: insets.top },
      ]}
    >
      <View style={styles.headerContainer}>
        <Text style={styles.headerText} numberOfLines={1}>
          {title}
        </Text>

        <TouchableOpacity
          style={styles.closeButton}
          onPress={onClose}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={tSafe('close', 'Close')}
        >
          <MaterialIcons
            name="close"
            size={24}
            color={theme.text.primary}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const createStyles = (theme) =>
  StyleSheet.create({
    headerWrapper: {
      backgroundColor: theme.background.gray,
    },

    headerContainer: {
      minHeight: 56,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 12,
      paddingHorizontal: 56,
      // backgroundColor: theme.surface.elevated,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.divider,

      ...Platform.select({
        ios: {
          shadowColor: theme.text.primary,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.08,
          shadowRadius: 3,
        },
        android: {
          elevation: 2,
        },
      }),
    },

    headerText: {
      flex: 1,
      textAlign: 'center',
      fontSize: 18,
      fontWeight: '700',
      color: theme.text.primary,
    },

    closeButton: {
      position: 'absolute',
      right: 16,
      width: 40,
      height: 40,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 20,
      backgroundColor: theme.background.default,
    },
  });

export default HeaderWithStatusBarAndClose;
