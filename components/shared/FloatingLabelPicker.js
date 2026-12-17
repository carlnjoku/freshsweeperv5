import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Platform,
} from 'react-native';
import RNPickerSelect from 'react-native-picker-select';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '../../theme';

const FloatingLabelPickerSelect = ({
  label,
  items,
  value,
  onValueChange,
  placeholder = {
    label: '',
    value: null,
  },
  styleOverrides = {},
}) => {
  const { theme, isDark } = useTheme();

  const styles = createStyles(theme);
  const pickerStyles = createPickerStyles(theme);

  const [isFocused, setIsFocused] = useState(false);

  const hasValue =
    value !== null &&
    value !== undefined &&
    value !== '';

  const isActive = isFocused || hasValue;

  return (
    <View style={styles.container}>
      {isActive ? (
        <Text style={styles.floatingLabel}>
          {label}
        </Text>
      ) : (
        <Text style={styles.placeholderLabel}>
          {label}
        </Text>
      )}

      <RNPickerSelect
        onValueChange={(val) => {
          onValueChange(val);
          setIsFocused(
            val !== null &&
              val !== undefined &&
              val !== ''
          );
        }}
        items={items}
        value={value}
        placeholder={placeholder}
        useNativeAndroidPickerStyle={false}
        darkTheme={isDark}
        pickerProps={{
          // iOS: colors inside the UIPickerView wheel
          itemStyle: {
            color: theme.text.primary,
            backgroundColor:
              theme.surface.elevated,
            fontSize: 18,
          },
          // iOS only – matches the UIPickerView backdrop
          themeVariant: isDark ? 'dark' : 'light',
        }}
        modalProps={{
          // Android: backdrop dimming when the dialog opens
          overlayStyle: {
            backgroundColor: isDark
              ? 'rgba(0,0,0,0.65)'
              : 'rgba(0,0,0,0.35)',
          },
        }}
        style={{
          ...pickerStyles,
          ...styleOverrides,
        }}
        Icon={() => (
          <Ionicons
            name="chevron-down"
            size={20}
            color={theme.icon.muted}
          />
        )}
      />
    </View>
  );
};

const createStyles = (theme) =>
  StyleSheet.create({
    container: {
      borderWidth: 1,
      borderColor: theme.input.border,
      borderRadius: 8,
      paddingHorizontal: 10,
      marginTop: 15,
      backgroundColor:
        theme.input.background,
    },

    floatingLabel: {
      position: 'absolute',
      top: -10,
      left: 10,
      backgroundColor:
        theme.input.background,
      paddingHorizontal: 4,
      fontSize: 12,
      color: theme.text.secondary,
      zIndex: 1,
    },

    placeholderLabel: {
      position: 'absolute',
      top: Platform.OS === 'ios' ? 12 : 14,
      left: 10,
      fontSize: 16,
      color: theme.input.placeholder,
      zIndex: 1,
    },
  });

const createPickerStyles = (theme) =>
  StyleSheet.create({
    // Wrapper around the touchable input
    viewContainer: {
      minHeight: 45,
      justifyContent: 'center',
    },

    inputIOS: {
      height: 45,
      fontSize: 14,
      paddingTop: 0,
      paddingRight: 32,
      color: theme.input.text,
      backgroundColor: 'transparent',
    },

    inputAndroid: {
      height: 45,
      fontSize: 16,
      paddingRight: 32,
      color: theme.input.text,
      backgroundColor: 'transparent',
    },

    iconContainer: {
      top: Platform.OS === 'ios' ? 12 : 10,
      right: 10,
    },

    placeholder: {
      color: theme.input.placeholder,
    },
  });

export default FloatingLabelPickerSelect;

// import React, { useState } from 'react';
// import {
//   View,
//   Text,
//   StyleSheet,
//   Platform,
// } from 'react-native';
// import RNPickerSelect from 'react-native-picker-select';
// import { Ionicons } from '@expo/vector-icons';

// import { useTheme } from '../../theme';

// const FloatingLabelPickerSelect = ({
//   label,
//   items,
//   value,
//   onValueChange,
//   placeholder = {
//     label: '',
//     value: null,
//   },
//   styleOverrides = {},
// }) => {
//   const { theme } = useTheme();

//   const styles = createStyles(theme);
//   const pickerStyles = createPickerStyles(theme);

//   const [isFocused, setIsFocused] =
//     useState(false);

//   const isActive =
//     isFocused ||
//     value !== null &&
//     value !== undefined &&
//     value !== '';

//   return (
//     <View style={styles.container}>
//       {isActive ? (
//         <Text style={styles.floatingLabel}>
//           {label}
//         </Text>
//       ) : (
//         <Text style={styles.placeholderLabel}>
//           {label}
//         </Text>
//       )}

//       <RNPickerSelect
//         onValueChange={(val) => {
//           onValueChange(val);
//           setIsFocused(
//             val !== null &&
//               val !== undefined &&
//               val !== ''
//           );
//         }}
//         items={items}
//         value={value}
//         placeholder={placeholder}
//         useNativeAndroidPickerStyle={false}
//         style={{
//           ...pickerStyles,
//           ...styleOverrides,
//         }}
//         Icon={() => (
//           <Ionicons
//             name="chevron-down"
//             size={20}
//             color={theme.icon.muted}
//           />
//         )}
//       />
//     </View>
//   );
// };

// const createStyles = (theme) =>
//   StyleSheet.create({
//     container: {
//       borderWidth: 1,
//       borderColor: theme.input.border,
//       borderRadius: 8,
//       paddingHorizontal: 10,
//       marginTop: 15,
//       backgroundColor:
//         theme.input.background,
//     },

//     floatingLabel: {
//       position: 'absolute',
//       top: -10,
//       left: 10,
//       backgroundColor:
//         theme.input.background,
//       paddingHorizontal: 4,
//       fontSize: 12,
//       color: theme.text.secondary,
//       zIndex: 1,
//     },

//     placeholderLabel: {
//       position: 'absolute',
//       top:
//         Platform.OS === 'ios'
//           ? 12
//           : 14,
//       left: 10,
//       fontSize: 16,
//       color: theme.input.placeholder,
//       zIndex: 1,
//     },
//   });

// const createPickerStyles = (theme) =>
//   StyleSheet.create({
//     inputIOS: {
//       height: 45,
//       fontSize: 14,
//       paddingTop: 0,
//       paddingRight: 32,
//       color: theme.input.text,
//       backgroundColor:
//         'transparent',
//     },

//     inputAndroid: {
//       height: 45,
//       fontSize: 16,
//       paddingRight: 32,
//       color: theme.input.text,
//       backgroundColor:
//         'transparent',
//     },

//     iconContainer: {
//       top:
//         Platform.OS === 'ios'
//           ? 12
//           : 10,
//       right: 10,
//     },

//     placeholder: {
//       color: theme.input.placeholder,
//     },
//   });

// export default FloatingLabelPickerSelect;
