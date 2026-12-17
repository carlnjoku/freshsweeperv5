// import React, { useRef, useState, useEffect, useContext } from 'react';
// import {
//   View,
//   Text,
//   FlatList,
//   ImageBackground,
//   StyleSheet,
//   TouchableOpacity,
//   StatusBar,
//   Platform,
//   Animated,
//   useWindowDimensions, // <-- added
// } from 'react-native';
// import ROUTES from '../../constants/routes';
// import COLORS from '../../constants/colors';
// import { useNavigation } from '@react-navigation/native';
// import AsyncStorage from '@react-native-async-storage/async-storage';
// import { AuthContext } from '../../context/AuthContext';

// const slides = [
//   {
//     image: require('../../assets/images/onboarding1.jpg'),
//     title: 'Welcome to FreshSweeper',
//     subtitle: 'Clean, simple, and reliable Airbnb cleaning',
//   },
//   {
//     image: require('../../assets/images/onboarding2.png'),
//     title: 'Trusted Cleaners',
//     subtitle: 'Only verified cleaners work on your listings',
//   },
//   {
//     image: require('../../assets/images/onboarding3.jpg'),
//     title: 'Track Your Schedule',
//     subtitle: 'Stay updated with live cleaner status and schedules',
//   },
//   {
//     image: require('../../assets/images/onboarding1.jpg'),
//     title: 'Let\'s Get Started!',
//     subtitle: 'Choose your role and create an account',
//   },
// ];

// const Onboarding = () => {
//   const navigation = useNavigation();
//   const [currentIndex, setCurrentIndex] = useState(0);
//   const flatListRef = useRef(null);
//   const { width, height } = useWindowDimensions(); // <-- use dynamic dimensions

//   // Animation values
//   const fadeAnim = useRef(new Animated.Value(0)).current;
//   const slideAnim = useRef(new Animated.Value(50)).current;
//   const scaleAnim = useRef(new Animated.Value(0.9)).current;
//   const progressAnim = useRef(new Animated.Value(0)).current;

//   // useEffect(() => {
//   //   const checkUserStatus = async () => {
//   //     const token = await AsyncStorage.getItem('@auth_token');
//   //     const hasAccount = await AsyncStorage.getItem('@has_account');
      
//   //     if (token) {
//   //       // Logged in → go to main app
//   //       navigation.replace(userType === 'host' ? 'Host' : 'Cleaner');
//   //     } else if (hasAccount === 'true') {
//   //       // Has account but not logged in → go to LoginOptions
//   //       navigation.replace(ROUTES.login_options);
//   //     } else {
//   //       // Brand new user → go to GettingStarted
//   //       navigation.replace(ROUTES.getting_started);
//   //     }
//   //   };
//   //   checkUserStatus();
//   // }, []);

//   const { userToken, userType, isLoading } = useContext(AuthContext);

//   useEffect(() => {
//     if (!isLoading) {
//       if (userToken) {
//         navigation.replace(userType === 'host' ? 'Host' : 'Cleaner');
//       } else {
//         // show onboarding or redirect to login options
//       }
//     }
//   }, [isLoading, userToken, userType]);

//   useEffect(() => {
//     const checkUserStatus = async () => {
//       try {
//         const token = await AsyncStorage.getItem('@auth_token');
//         const hasAccount = await AsyncStorage.getItem('@has_account');
//         const userType = await AsyncStorage.getItem('@user_type');
  
//         if (token) {
//           // If somehow token exists (shouldn't happen in onboarding), go to dashboard.
//           navigation.replace(userType === 'host' ? 'Host' : 'Cleaner');
//         } else if (hasAccount === 'true') {
//           // Returning user, not logged in – show LoginOptions
//           console.log('Returning user – redirecting to LoginOptions');
//           navigation.replace(ROUTES.login_options);
//         } else {
//           // New user – show onboarding slides (stay here)
//           console.log('New user – showing onboarding');
//         }
//       } catch (error) {
//         console.error('Onboarding check error:', error);
//       }
//     };
//     checkUserStatus();
//   }, []);
  

//   // Force Android to draw under the status bar
//   useEffect(() => {
//     if (Platform.OS === 'android') {
//       StatusBar.setTranslucent(true);
//       StatusBar.setBackgroundColor('transparent');
//     }
//   }, []);

//   const handleLogin = () => {
//     navigation.navigate(ROUTES.login_options, { userType: 'host' });
//   };

//   // Reset animations when slide changes
//   useEffect(() => {
//     fadeAnim.setValue(0);
//     slideAnim.setValue(50);
//     scaleAnim.setValue(0.9);

//     Animated.parallel([
//       Animated.timing(fadeAnim, {
//         toValue: 1,
//         duration: 600,
//         useNativeDriver: true,
//       }),
//       Animated.timing(slideAnim, {
//         toValue: 0,
//         duration: 600,
//         useNativeDriver: true,
//       }),
//       Animated.timing(scaleAnim, {
//         toValue: 1,
//         duration: 600,
//         useNativeDriver: true,
//       }),
//     ]).start();

//     Animated.timing(progressAnim, {
//       toValue: (currentIndex + 1) / slides.length,
//       duration: 400,
//       useNativeDriver: false,
//     }).start();
//   }, [currentIndex]);

//   // Auto-slide logic
//   useEffect(() => {
//     const interval = setInterval(() => {
//       const nextIndex = (currentIndex + 1) % slides.length;
//       flatListRef.current?.scrollToIndex({
//         index: nextIndex,
//         animated: true,
//       });
//       setCurrentIndex(nextIndex);
//     }, 4000);

//     return () => clearInterval(interval);
//   }, [currentIndex]);

//   const onViewRef = useRef(({ viewableItems }) => {
//     if (viewableItems.length > 0) {
//       setCurrentIndex(viewableItems[0].index);
//     }
//   });

//   const viewConfigRef = useRef({ viewAreaCoveragePercentThreshold: 50 });

//   const renderItem = ({ item }) => (
//     <ImageBackground
//       source={item.image}
//       style={[styles.imageBackground, { width, height }]} // <-- use dynamic dimensions
//       resizeMode="cover"
//     >
//       <View style={styles.dimBackground} />

//       <Animated.View
//         style={[
//           styles.overlay,
//           {
//             opacity: fadeAnim,
//             transform: [{ translateY: slideAnim }, { scale: scaleAnim }],
//           },
//         ]}
//       >
//         <Text style={styles.title}>{item.title}</Text>
//         <Text style={styles.subtitle}>{item.subtitle}</Text>
//       </Animated.View>
//     </ImageBackground>
//   );

//   const renderPaginationDot = (_, index) => {
//     const isActive = index === currentIndex;
//     const dotScale = fadeAnim.interpolate({
//       inputRange: [0, 1],
//       outputRange: [1, 1.2],
//     });

//     return (
//       <Animated.View
//         key={index}
//         style={[
//           styles.dot,
//           isActive ? styles.activeDot : styles.inactiveDot,
//           {
//             transform: [{ scale: isActive ? dotScale : 1 }],
//           },
//         ]}
//       />
//     );
//   };

//   return (
//     <View style={styles.container}>
//       {/* StatusBar – uncommented and set for translucency */}
//       <StatusBar
//         translucent
//         backgroundColor="transparent"
//         barStyle="light-content"
//       />

//       <Animated.FlatList
//         data={slides}
//         ref={flatListRef}
//         keyExtractor={(_, index) => index.toString()}
//         renderItem={renderItem}
//         horizontal
//         pagingEnabled
//         showsHorizontalScrollIndicator={false}
//         onViewableItemsChanged={onViewRef.current}
//         viewabilityConfig={viewConfigRef.current}
//         scrollEventThrottle={16}
//         // Ensure the FlatList also fills the whole screen
//         style={{ flex: 1 }}
//       />

//       <View style={styles.pagination}>
//         {slides.map(renderPaginationDot)}
//       </View>

//       <Animated.View
//         style={[
//           styles.buttonContainer,
//           {
//             opacity: fadeAnim,
//             transform: [{ translateY: slideAnim }],
//           },
//         ]}
//       >
//         <TouchableOpacity
//           style={styles.getStartedButton}
//           onPress={() =>
//             navigation.navigate(ROUTES.getting_started, { userType: 'cleaner' })
//           }
//           activeOpacity={0.8}
//         >
//           <Text style={styles.buttonText}>Get Started</Text>
//         </TouchableOpacity>

//         {/* <View style={styles.loginContainer}>
//           <Text style={styles.login_question}>Already have an account? </Text>
//           <TouchableOpacity onPress={handleLogin}>
//             <Text style={styles.login_text}>Login</Text>
//           </TouchableOpacity>
//         </View> */}
//       </Animated.View>
//     </View>
//   );
// };

// const styles = StyleSheet.create({
//   container: {
//     flex: 1,
//     backgroundColor: '#000',
//   },
 
//   imageBackground: {
//     flex: 1,          // ✅ This is the important fix
//     width: '100%',    // optional but good practice
//     justifyContent: 'flex-end',
//     alignItems: 'center',
//   },
//   dimBackground: {
//     ...StyleSheet.absoluteFillObject,
//     backgroundColor: 'rgba(0, 0, 0, 0.4)',
//   },
//   overlay: {
//     marginBottom: 180,
//     alignItems: 'center',
//     paddingHorizontal: 40,
//   },
//   title: {
//     fontSize: 28,
//     color: '#fff',
//     fontWeight: '700',
//     marginBottom: 16,
//     textAlign: 'center',
//     textShadowColor: 'rgba(0, 0, 0, 0.75)',
//     textShadowOffset: { width: 1, height: 1 },
//     textShadowRadius: 3,
//     letterSpacing: 0.5,
//   },
//   subtitle: {
//     fontSize: 16,
//     color: '#f0f0f0',
//     textAlign: 'center',
//     lineHeight: 22,
//     textShadowColor: 'rgba(0, 0, 0, 0.5)',
//     textShadowOffset: { width: 1, height: 1 },
//     textShadowRadius: 2,
//   },
//   pagination: {
//     position: 'absolute',
//     bottom: 160,
//     flexDirection: 'row',
//     alignSelf: 'center',
//     alignItems: 'center',
//   },
//   dot: {
//     width: 8,
//     height: 8,
//     marginHorizontal: 4,
//     borderRadius: 4,
//   },
//   activeDot: {
//     backgroundColor: '#fff',
//     width: 20,
//   },
//   inactiveDot: {
//     backgroundColor: 'rgba(255, 255, 255, 0.5)',
//   },
//   buttonContainer: {
//     position: 'absolute',
//     bottom: Platform.OS === 'android' ? 40 : 60,
//     left: 0,
//     right: 0,
//     alignItems: 'center',
//   },
//   getStartedButton: {
//     backgroundColor: '#00394c',
//     paddingVertical: 16,
//     paddingHorizontal: 40,
//     borderRadius: 30,
//     minWidth: 200,
//     alignItems: 'center',
//     shadowColor: '#000',
//     shadowOffset: {
//       width: 0,
//       height: 4,
//     },
//     shadowOpacity: 0.3,
//     shadowRadius: 8,
//     elevation: 8,
//   },
//   buttonText: {
//     color: '#fff',
//     fontSize: 16,
//     fontWeight: '600',
//     letterSpacing: 0.5,
//   },
//   loginContainer: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     marginTop: 16,
//   },
//   login_question: {
//     fontSize: 14,
//     color: COLORS.light_gray,
//   },
//   login_text: {
//     fontSize: 14,
//     color: COLORS.primary,
//     fontWeight: '600',
//   },
// });

// export default Onboarding;






// screens/public/Onboarding.js
// Onboarding.js
// import React, { useRef, useState, useEffect } from 'react';
// import {
//   View,
//   Text,
//   FlatList,
//   ImageBackground,
//   StyleSheet,
//   TouchableOpacity,
//   StatusBar,
//   Platform,
//   Animated,
//   useWindowDimensions,
// } from 'react-native';
// import AsyncStorage from '@react-native-async-storage/async-storage'; // <-- IMPORT
// import ROUTES from '../../constants/routes';
// import COLORS from '../../constants/colors';
// import { useNavigation } from '@react-navigation/native';

// const slides = [
//   {
//     image: require('../../assets/images/onboarding1.jpg'),
//     title: 'Welcome to FreshSweeper',
//     subtitle: 'Clean, simple, and reliable Airbnb cleaning',
//   },
//   {
//     image: require('../../assets/images/onboarding2.png'),
//     title: 'Trusted Cleaners',
//     subtitle: 'Only verified cleaners work on your listings',
//   },
//   {
//     image: require('../../assets/images/onboarding3.jpg'),
//     title: 'Track Your Schedule',
//     subtitle: 'Stay updated with live cleaner status and schedules',
//   },
//   {
//     image: require('../../assets/images/onboarding1.jpg'),
//     title: "Let's Get Started!",
//     subtitle: 'Choose your role and create an account',
//   },
// ];

// const Onboarding = () => {
//   const navigation = useNavigation();
//   const [currentIndex, setCurrentIndex] = useState(0);
//   const flatListRef = useRef(null);
//   const { width, height } = useWindowDimensions();

//   const fadeAnim = useRef(new Animated.Value(0)).current;
//   const slideAnim = useRef(new Animated.Value(50)).current;
//   const scaleAnim = useRef(new Animated.Value(0.9)).current;
//   const progressAnim = useRef(new Animated.Value(0)).current;

//   useEffect(() => {
//     if (Platform.OS === 'android') {
//       StatusBar.setTranslucent(true);
//       StatusBar.setBackgroundColor('transparent');
//     }
//   }, []);

//   const handleLogin = () => {
//     navigation.navigate(ROUTES.login_options, { userType: 'host' });
//   };

//   // Reset animations on slide change
//   useEffect(() => {
//     fadeAnim.setValue(0);
//     slideAnim.setValue(50);
//     scaleAnim.setValue(0.9);

//     Animated.parallel([
//       Animated.timing(fadeAnim, {
//         toValue: 1,
//         duration: 600,
//         useNativeDriver: true,
//       }),
//       Animated.timing(slideAnim, {
//         toValue: 0,
//         duration: 600,
//         useNativeDriver: true,
//       }),
//       Animated.timing(scaleAnim, {
//         toValue: 1,
//         duration: 600,
//         useNativeDriver: true,
//       }),
//     ]).start();

//     Animated.timing(progressAnim, {
//       toValue: (currentIndex + 1) / slides.length,
//       duration: 400,
//       useNativeDriver: false,
//     }).start();
//   }, [currentIndex]);

//   // Auto-slide
//   useEffect(() => {
//     const interval = setInterval(() => {
//       const nextIndex = (currentIndex + 1) % slides.length;
//       flatListRef.current?.scrollToIndex({
//         index: nextIndex,
//         animated: true,
//       });
//       setCurrentIndex(nextIndex);
//     }, 4000);

//     return () => clearInterval(interval);
//   }, [currentIndex]);

//   const onViewRef = useRef(({ viewableItems }) => {
//     if (viewableItems.length > 0) {
//       setCurrentIndex(viewableItems[0].index);
//     }
//   });

//   const viewConfigRef = useRef({ viewAreaCoveragePercentThreshold: 50 });

//   const renderItem = ({ item }) => (
//     <ImageBackground
//       source={item.image}
//       style={[styles.imageBackground, { width, height }]}
//       resizeMode="cover"
//     >
//       <View style={styles.dimBackground} />

//       <Animated.View
//         style={[
//           styles.overlay,
//           {
//             opacity: fadeAnim,
//             transform: [{ translateY: slideAnim }, { scale: scaleAnim }],
//           },
//         ]}
//       >
//         <Text style={styles.title}>{item.title}</Text>
//         <Text style={styles.subtitle}>{item.subtitle}</Text>
//       </Animated.View>
//     </ImageBackground>
//   );

//   const renderPaginationDot = (_, index) => {
//     const isActive = index === currentIndex;
//     const dotScale = fadeAnim.interpolate({
//       inputRange: [0, 1],
//       outputRange: [1, 1.2],
//     });

//     return (
//       <Animated.View
//         key={index}
//         style={[
//           styles.dot,
//           isActive ? styles.activeDot : styles.inactiveDot,
//           {
//             transform: [{ scale: isActive ? dotScale : 1 }],
//           },
//         ]}
//       />
//     );
//   };

//   return (
//     <View style={styles.container}>
//       <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />

//       <Animated.FlatList
//         data={slides}
//         ref={flatListRef}
//         keyExtractor={(_, index) => index.toString()}
//         renderItem={renderItem}
//         horizontal
//         pagingEnabled
//         showsHorizontalScrollIndicator={false}
//         onViewableItemsChanged={onViewRef.current}
//         viewabilityConfig={viewConfigRef.current}
//         scrollEventThrottle={16}
//         style={{ flex: 1 }}
//       />

//       <View style={styles.pagination}>
//         {slides.map(renderPaginationDot)}
//       </View>

//       <Animated.View
//         style={[
//           styles.buttonContainer,
//           {
//             opacity: fadeAnim,
//             transform: [{ translateY: slideAnim }],
//           },
//         ]}
//       >
//         <TouchableOpacity
//           style={styles.getStartedButton}
//           // onPress={async () => {
//           //   // Set the flag to indicate onboarding has been shown
//           //   await AsyncStorage.setItem('@onboarding_shown', 'true');
//           //   navigation.navigate(ROUTES.getting_started, { userType: 'cleaner' });
//           // }}
//           onPress={async () => {
//             console.log('🔵 Setting onboarding_shown flag...');
//             await AsyncStorage.setItem('@onboarding_shown', 'true');
//             const check = await AsyncStorage.getItem('@onboarding_shown');
//             console.log('🔵 Flag after set:', check);
//             navigation.navigate(ROUTES.getting_started, { userType: 'cleaner' });
//           }}
//           activeOpacity={0.8}
//         >
//           <Text style={styles.buttonText}>Get Started</Text>
//         </TouchableOpacity>

//         <View style={styles.loginContainer}>
//           <Text style={styles.login_question}>Already have an account? </Text>
//           <TouchableOpacity onPress={handleLogin}>
//             <Text style={styles.login_text}>Login</Text>
//           </TouchableOpacity>
//         </View>
//       </Animated.View>
//     </View>
//   );
// };

// const styles = StyleSheet.create({
//   container: {
//     flex: 1,
//     backgroundColor: '#000',
//   },
//   imageBackground: {
//     flex: 1,
//     width: '100%',
//     justifyContent: 'flex-end',
//     alignItems: 'center',
//   },
//   dimBackground: {
//     ...StyleSheet.absoluteFillObject,
//     backgroundColor: 'rgba(0, 0, 0, 0.4)',
//   },
//   overlay: {
//     marginBottom: 180,
//     alignItems: 'center',
//     paddingHorizontal: 40,
//   },
//   title: {
//     fontSize: 28,
//     color: '#fff',
//     fontWeight: '700',
//     marginBottom: 16,
//     textAlign: 'center',
//     textShadowColor: 'rgba(0, 0, 0, 0.75)',
//     textShadowOffset: { width: 1, height: 1 },
//     textShadowRadius: 3,
//     letterSpacing: 0.5,
//   },
//   subtitle: {
//     fontSize: 16,
//     color: '#f0f0f0',
//     textAlign: 'center',
//     lineHeight: 22,
//     textShadowColor: 'rgba(0, 0, 0, 0.5)',
//     textShadowOffset: { width: 1, height: 1 },
//     textShadowRadius: 2,
//   },
//   pagination: {
//     position: 'absolute',
//     bottom: 160,
//     flexDirection: 'row',
//     alignSelf: 'center',
//     alignItems: 'center',
//   },
//   dot: {
//     width: 8,
//     height: 8,
//     marginHorizontal: 4,
//     borderRadius: 4,
//   },
//   activeDot: {
//     backgroundColor: '#fff',
//     width: 20,
//   },
//   inactiveDot: {
//     backgroundColor: 'rgba(255, 255, 255, 0.5)',
//   },
//   buttonContainer: {
//     position: 'absolute',
//     bottom: Platform.OS === 'android' ? 40 : 60,
//     left: 0,
//     right: 0,
//     alignItems: 'center',
//   },
//   getStartedButton: {
//     backgroundColor: '#00394c',
//     paddingVertical: 16,
//     paddingHorizontal: 40,
//     borderRadius: 30,
//     minWidth: 200,
//     alignItems: 'center',
//     shadowColor: '#000',
//     shadowOffset: {
//       width: 0,
//       height: 4,
//     },
//     shadowOpacity: 0.3,
//     shadowRadius: 8,
//     elevation: 8,
//   },
//   buttonText: {
//     color: '#fff',
//     fontSize: 16,
//     fontWeight: '600',
//     letterSpacing: 0.5,
//   },
//   loginContainer: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     marginTop: 16,
//   },
//   login_question: {
//     fontSize: 14,
//     color: COLORS.light_gray,
//   },
//   login_text: {
//     fontSize: 14,
//     color: COLORS.primary,
//     fontWeight: '600',
//   },
// });

// export default Onboarding;






// import React, { useRef, useState, useEffect } from 'react';
// import {
//   View,
//   Text,
//   FlatList,
//   ImageBackground,
//   StyleSheet,
//   TouchableOpacity,
//   StatusBar,
//   Platform,
//   Animated,
//   useWindowDimensions,
// } from 'react-native';
// import AsyncStorage from '@react-native-async-storage/async-storage';
// import ROUTES from '../../constants/routes';
// import COLORS from '../../constants/colors';
// import { useNavigation } from '@react-navigation/native';

// const slides = [
//   {
//     image: require('../../assets/images/onboarding1.jpg'),
//     title: 'Welcome to FreshSweeper',
//     subtitle: 'Clean, simple, and reliable Airbnb cleaning',
//   },
//   {
//     image: require('../../assets/images/onboarding2.png'),
//     title: 'Trusted Cleaners',
//     subtitle: 'Only verified cleaners work on your listings',
//   },
//   {
//     image: require('../../assets/images/onboarding3.jpg'),
//     title: 'Track Your Schedule',
//     subtitle: 'Stay updated with live cleaner status and schedules',
//   },
//   {
//     image: require('../../assets/images/onboarding1.jpg'),
//     title: "Let's Get Started!",
//     subtitle: 'Choose your role and create an account',
//   },
// ];

// const Onboarding = () => {
//   const navigation = useNavigation();
//   const [currentIndex, setCurrentIndex] = useState(0);
//   const flatListRef = useRef(null);
//   const { width, height } = useWindowDimensions();

//   const fadeAnim = useRef(new Animated.Value(0)).current;
//   const slideAnim = useRef(new Animated.Value(50)).current;
//   const scaleAnim = useRef(new Animated.Value(0.9)).current;
//   const progressAnim = useRef(new Animated.Value(0)).current;

//   useEffect(() => {
//     if (Platform.OS === 'android') {
//       StatusBar.setTranslucent(true);
//       StatusBar.setBackgroundColor('transparent');
//     }
//   }, []);

//   // Reset animations on slide change
//   useEffect(() => {
//     fadeAnim.setValue(0);
//     slideAnim.setValue(50);
//     scaleAnim.setValue(0.9);

//     Animated.parallel([
//       Animated.timing(fadeAnim, {
//         toValue: 1,
//         duration: 600,
//         useNativeDriver: true,
//       }),
//       Animated.timing(slideAnim, {
//         toValue: 0,
//         duration: 600,
//         useNativeDriver: true,
//       }),
//       Animated.timing(scaleAnim, {
//         toValue: 1,
//         duration: 600,
//         useNativeDriver: true,
//       }),
//     ]).start();

//     Animated.timing(progressAnim, {
//       toValue: (currentIndex + 1) / slides.length,
//       duration: 400,
//       useNativeDriver: false,
//     }).start();
//   }, [currentIndex]);

//   // Auto-slide
//   useEffect(() => {
//     const interval = setInterval(() => {
//       const nextIndex = (currentIndex + 1) % slides.length;
//       flatListRef.current?.scrollToIndex({
//         index: nextIndex,
//         animated: true,
//       });
//       setCurrentIndex(nextIndex);
//     }, 4000);

//     return () => clearInterval(interval);
//   }, [currentIndex]);

//   const onViewRef = useRef(({ viewableItems }) => {
//     if (viewableItems.length > 0) {
//       setCurrentIndex(viewableItems[0].index);
//     }
//   });

//   const viewConfigRef = useRef({ viewAreaCoveragePercentThreshold: 50 });

//   const renderItem = ({ item }) => (
//     <ImageBackground
//       source={item.image}
//       style={[styles.imageBackground, { width, height }]}
//       resizeMode="cover"
//     >
//       <View style={styles.dimBackground} />

//       <Animated.View
//         style={[
//           styles.overlay,
//           {
//             opacity: fadeAnim,
//             transform: [{ translateY: slideAnim }, { scale: scaleAnim }],
//           },
//         ]}
//       >
//         <Text style={styles.title}>{item.title}</Text>
//         <Text style={styles.subtitle}>{item.subtitle}</Text>
//       </Animated.View>
//     </ImageBackground>
//   );

//   const renderPaginationDot = (_, index) => {
//     const isActive = index === currentIndex;
//     const dotScale = fadeAnim.interpolate({
//       inputRange: [0, 1],
//       outputRange: [1, 1.2],
//     });

//     return (
//       <Animated.View
//         key={index}
//         style={[
//           styles.dot,
//           isActive ? styles.activeDot : styles.inactiveDot,
//           {
//             transform: [{ scale: isActive ? dotScale : 1 }],
//           },
//         ]}
//       />
//     );
//   };

//   return (
//     <View style={styles.container}>
//       <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />

//       <Animated.FlatList
//         data={slides}
//         ref={flatListRef}
//         keyExtractor={(_, index) => index.toString()}
//         renderItem={renderItem}
//         horizontal
//         pagingEnabled
//         showsHorizontalScrollIndicator={false}
//         onViewableItemsChanged={onViewRef.current}
//         viewabilityConfig={viewConfigRef.current}
//         scrollEventThrottle={16}
//         style={{ flex: 1 }}
//       />

//       <View style={styles.pagination}>
//         {slides.map(renderPaginationDot)}
//       </View>

//       <Animated.View
//         style={[
//           styles.buttonContainer,
//           {
//             opacity: fadeAnim,
//             transform: [{ translateY: slideAnim }],
//           },
//         ]}
//       >
//         <TouchableOpacity
//           style={styles.getStartedButton}
//           onPress={async () => {
//             await AsyncStorage.setItem('@app_onboarding_shown', 'true');
//             navigation.navigate(ROUTES.getting_started, { userType: 'cleaner' });
//           }}
//           activeOpacity={0.8}
//         >
//           <Text style={styles.buttonText}>Get Started</Text>
//         </TouchableOpacity>
//       </Animated.View>
//     </View>
//   );
// };

// const styles = StyleSheet.create({
//   container: {
//     flex: 1,
//     backgroundColor: '#000',
//   },
//   imageBackground: {
//     flex: 1,
//     width: '100%',
//     justifyContent: 'flex-end',
//     alignItems: 'center',
//   },
//   dimBackground: {
//     ...StyleSheet.absoluteFillObject,
//     backgroundColor: 'rgba(0, 0, 0, 0.4)',
//   },
//   overlay: {
//     marginBottom: 180,
//     alignItems: 'center',
//     paddingHorizontal: 40,
//   },
//   title: {
//     fontSize: 28,
//     color: '#fff',
//     fontWeight: '700',
//     marginBottom: 16,
//     textAlign: 'center',
//     textShadowColor: 'rgba(0, 0, 0, 0.75)',
//     textShadowOffset: { width: 1, height: 1 },
//     textShadowRadius: 3,
//     letterSpacing: 0.5,
//   },
//   subtitle: {
//     fontSize: 16,
//     color: '#f0f0f0',
//     textAlign: 'center',
//     lineHeight: 22,
//     textShadowColor: 'rgba(0, 0, 0, 0.5)',
//     textShadowOffset: { width: 1, height: 1 },
//     textShadowRadius: 2,
//   },
//   pagination: {
//     position: 'absolute',
//     bottom: 160,
//     flexDirection: 'row',
//     alignSelf: 'center',
//     alignItems: 'center',
//   },
//   dot: {
//     width: 8,
//     height: 8,
//     marginHorizontal: 4,
//     borderRadius: 4,
//   },
//   activeDot: {
//     backgroundColor: '#fff',
//     width: 20,
//   },
//   inactiveDot: {
//     backgroundColor: 'rgba(255, 255, 255, 0.5)',
//   },
//   buttonContainer: {
//     position: 'absolute',
//     bottom: Platform.OS === 'android' ? 40 : 60,
//     left: 0,
//     right: 0,
//     alignItems: 'center',
//   },
//   getStartedButton: {
//     backgroundColor: '#00394c',
//     paddingVertical: 16,
//     paddingHorizontal: 40,
//     borderRadius: 30,
//     minWidth: 200,
//     alignItems: 'center',
//     shadowColor: '#000',
//     shadowOffset: {
//       width: 0,
//       height: 4,
//     },
//     shadowOpacity: 0.3,
//     shadowRadius: 8,
//     elevation: 8,
//   },
//   buttonText: {
//     color: '#fff',
//     fontSize: 16,
//     fontWeight: '600',
//     letterSpacing: 0.5,
//   },
// });

// export default Onboarding;





// import React, { useRef, useState, useEffect } from 'react';
// import {
//   View,
//   Text,
//   FlatList,
//   ImageBackground,
//   StyleSheet,
//   TouchableOpacity,
//   StatusBar,
//   Platform,
//   Animated,
//   useWindowDimensions,
// } from 'react-native';
// import AsyncStorage from '@react-native-async-storage/async-storage';
// import ROUTES from '../../constants/routes';
// import { useNavigation } from '@react-navigation/native';

// const slides = [
//   {
//     image: require('../../assets/images/onboarding1.jpg'),
//     eyebrow: 'WELCOME TO FRESHSWEEPER',
//     title: 'A Cleaner Home.',
//     highlight: 'A Better Stay.',
//     subtitle:
//       'Clean, simple, and reliable Airbnb cleaning. Manage your properties and cleaning services with confidence.',
//   },
//   {
//     image: require('../../assets/images/onboarding2.png'),
//     eyebrow: 'QUALITY YOU CAN TRUST',
//     title: 'Trusted Cleaners.',
//     highlight: 'Every Time.',
//     subtitle:
//       'Only verified cleaning professionals work on your listings. Quality cleaning starts with the right people.',
//   },
//   {
//     image: require('../../assets/images/onboarding3.jpg'),
//     eyebrow: 'STAY IN CONTROL',
//     title: 'Your Schedule.',
//     highlight: 'Your Way.',
//     subtitle:
//       'Manage cleaning schedules, follow job progress, and stay updated every step of the way.',
//   },
//   {
//     image: require('../../assets/images/onboarding1.jpg'),
//     eyebrow: 'READY WHEN YOU ARE',
//     title: 'A Fresh Start',
//     highlight: 'Begins Here.',
//     subtitle:
//       'Join Fresh Sweeper today and experience a smarter way to manage property cleaning.',
//   },
// ];

// const Onboarding = () => {
//   const navigation = useNavigation();
//   const [currentIndex, setCurrentIndex] = useState(0);

//   const flatListRef = useRef(null);
//   const { width, height } = useWindowDimensions();

//   const fadeAnim = useRef(new Animated.Value(0)).current;
//   const slideAnim = useRef(new Animated.Value(40)).current;
//   const scaleAnim = useRef(new Animated.Value(0.96)).current;
//   const progressAnim = useRef(new Animated.Value(0)).current;

//   useEffect(() => {
//     if (Platform.OS === 'android') {
//       StatusBar.setTranslucent(true);
//       StatusBar.setBackgroundColor('transparent');
//     }

//     return () => {
//       if (Platform.OS === 'android') {
//         StatusBar.setTranslucent(false);
//         StatusBar.setBackgroundColor('#087CC1');
//       }
//     };
//   }, []);

//   // --------------------------------------------------
//   // Slide animations
//   // --------------------------------------------------

//   useEffect(() => {
//     fadeAnim.setValue(0);
//     slideAnim.setValue(40);
//     scaleAnim.setValue(0.96);

//     Animated.parallel([
//       Animated.timing(fadeAnim, {
//         toValue: 1,
//         duration: 600,
//         useNativeDriver: true,
//       }),

//       Animated.timing(slideAnim, {
//         toValue: 0,
//         duration: 600,
//         useNativeDriver: true,
//       }),

//       Animated.timing(scaleAnim, {
//         toValue: 1,
//         duration: 600,
//         useNativeDriver: true,
//       }),
//     ]).start();

//     Animated.timing(progressAnim, {
//       toValue: (currentIndex + 1) / slides.length,
//       duration: 400,
//       useNativeDriver: false,
//     }).start();
//   }, [currentIndex]);

//   // --------------------------------------------------
//   // Auto-slide
//   // --------------------------------------------------

//   useEffect(() => {
//     const interval = setInterval(() => {
//       const nextIndex =
//         (currentIndex + 1) % slides.length;

//       flatListRef.current?.scrollToIndex({
//         index: nextIndex,
//         animated: true,
//       });

//       setCurrentIndex(nextIndex);
//     }, 4000);

//     return () => clearInterval(interval);
//   }, [currentIndex]);

//   // --------------------------------------------------
//   // Pagination tracking
//   // --------------------------------------------------

//   const onViewRef = useRef(({ viewableItems }) => {
//     if (viewableItems.length > 0) {
//       setCurrentIndex(viewableItems[0].index);
//     }
//   });

//   const viewConfigRef = useRef({
//     viewAreaCoveragePercentThreshold: 50,
//   });

//   // --------------------------------------------------
//   // Slide renderer
//   // --------------------------------------------------

//   const renderItem = ({ item }) => (
//     <View
//       style={[
//         styles.slide,
//         { width, height },
//       ]}
//     >
//       {/* Full-screen background image */}
//       <ImageBackground
//         source={item.image}
//         style={styles.imageBackground}
//         resizeMode="cover"
//       >
//         <View style={styles.imageOverlay} />
  
//         {/* Brand */}
//         <View style={styles.brandContainer}>
//           <Text style={styles.eyebrow}>
//             {item.eyebrow}
//           </Text>

//           <Text style={styles.brandName}>
//             FreshSweeper
//           </Text>
//         </View>
  
//         {/* Image label */}
//         <Animated.View
//           style={[
//             styles.imageLabel,
//             {
//               opacity: fadeAnim,
//               transform: [{ translateY: slideAnim }],
//             },
//           ]}
//         >
//           <Text style={styles.imageLabelText}>
//             {item.eyebrow}
//           </Text>
//         </Animated.View>
//       </ImageBackground>
  
//       {/* Blue panel over the image */}
//       <View style={styles.bottomPanel}>
//         <Animated.View
//           style={[
//             styles.content,
//             {
//               opacity: fadeAnim,
//               transform: [
//                 { translateY: slideAnim },
//                 { scale: scaleAnim },
//               ],
//             },
//           ]}
//         >
//           <Text style={styles.title}>
//             {item.title}
//           </Text>
  
//           <Text style={styles.highlight}>
//             {item.highlight}
//           </Text>
  
//           <Text style={styles.subtitle}>
//             {item.subtitle}
//           </Text>
//         </Animated.View>
//       </View>
//     </View>
//   );

//   // --------------------------------------------------
//   // Pagination dots
//   // --------------------------------------------------

//   const renderPaginationDot = (_, index) => {
//     const isActive = index === currentIndex;

//     return (
//       <TouchableOpacity
//         key={index}
//         activeOpacity={0.8}
//         onPress={() => {
//           flatListRef.current?.scrollToIndex({
//             index,
//             animated: true,
//           });
//           setCurrentIndex(index);
//         }}
//         style={styles.dotTouchable}
//       >
//         <Animated.View
//           style={[
//             styles.dot,
//             isActive
//               ? styles.activeDot
//               : styles.inactiveDot,
//           ]}
//         />
//       </TouchableOpacity>
//     );
//   };

//   // --------------------------------------------------
//   // Get started
//   // --------------------------------------------------

//   const handleGetStarted = async () => {
//     await AsyncStorage.setItem(
//       '@app_onboarding_shown',
//       'true'
//     );

//     navigation.navigate(
//       ROUTES.getting_started,
//       {
//         userType: 'cleaner',
//       }
//     );
//   };

//   // --------------------------------------------------
//   // UI
//   // --------------------------------------------------

//   return (
//     <View style={styles.container}>
//       <StatusBar
//         translucent
//         backgroundColor="transparent"
//         barStyle="light-content"
//       />

//       <Animated.FlatList
//         data={slides}
//         ref={flatListRef}
//         keyExtractor={(_, index) =>
//           index.toString()
//         }
//         renderItem={renderItem}
//         horizontal
//         pagingEnabled
//         showsHorizontalScrollIndicator={false}
//         onViewableItemsChanged={onViewRef.current}
//         viewabilityConfig={viewConfigRef.current}
//         scrollEventThrottle={16}
//         style={styles.flatList}
//         getItemLayout={(_, index) => ({
//           length: width,
//           offset: width * index,
//           index,
//         })}
//       />

//       {/* Bottom controls */}
//       <View style={styles.controls}>
//         {/* Pagination */}
//         <View style={styles.pagination}>
//           {slides.map(renderPaginationDot)}
//         </View>

//         {/* Progress bar */}
//         <View style={styles.progressTrack}>
//           <Animated.View
//             style={[
//               styles.progressFill,
//               {
//                 width: progressAnim.interpolate({
//                   inputRange: [0, 1],
//                   outputRange: ['0%', '100%'],
//                 }),
//               },
//             ]}
//           />
//         </View>

//         {/* Get started */}
//         <Animated.View
//           style={[
//             styles.buttonContainer,
//             {
//               opacity: fadeAnim,
//             },
//           ]}
//         >
//           <TouchableOpacity
//             style={styles.getStartedButton}
//             onPress={handleGetStarted}
//             activeOpacity={0.85}
//           >
//             <Text style={styles.buttonText}>
//               Get Started
//             </Text>

//             <Text style={styles.buttonArrow}>
//               →
//             </Text>
//           </TouchableOpacity>
//         </Animated.View>

//         <Text style={styles.footerText}>
//           Your property deserves a fresh start.
//         </Text>
//       </View>
//     </View>
//   );
// };

// // --------------------------------------------------
// // Styles
// // --------------------------------------------------

// const styles = StyleSheet.create({
//   container: {
//     flex: 1,
//     backgroundColor: '#087CC1',
//   },

//   flatList: {
//     flex: 1,
//   },

//   slide: {
//     flex: 1,
//     width: '100%',
//     backgroundColor: '#087CC1',
//     overflow: 'hidden',
//   },
  
//   imageBackground: {
//     ...StyleSheet.absoluteFillObject,
//     width: '100%',
//     height: '100%',
//   },

// imageOverlay: {
//   ...StyleSheet.absoluteFillObject,
//   backgroundColor: 'rgba(0,0,0,0.20)',
// },

// bottomPanel: {
//   position: 'absolute',
//   bottom: 0,
//   left: 0,
//   right: 0,
//   height: '40%',
//   backgroundColor: '#087CC1',
//   paddingHorizontal: 27,
//   paddingTop: 24,
//   paddingBottom: 130,
//   justifyContent: 'flex-start',
//   borderTopLeftRadius: 28,
//   borderTopRightRadius: 28,
// },
//   brandIcon: {
//     width: 38,
//     height: 38,
//     borderRadius: 12,
//     backgroundColor: '#FFFFFF',
//     alignItems: 'center',
//     justifyContent: 'center',
//     marginRight: 10,
//   },

//   brandIconText: {
//     color: '#087CC1',
//     fontSize: 23,
//     fontWeight: '900',
//   },

//   brandContainer: {
//     position: 'absolute',
//     top: Platform.OS === 'android' ? 85 : 100,
//     left: 24,
//     right: 24,
//     zIndex: 5,
//   },
  
//   eyebrow: {
//     color: '#FFFFFF',
//     fontSize: 11,
//     fontWeight: '800',
//     letterSpacing: 2.5,
//     marginBottom: 10,
//     textShadowColor: 'rgba(0,0,0,0.5)',
//     textShadowOffset: { width: 0, height: 1 },
//     textShadowRadius: 4,
//   },
  
//   brandName: {
//     color: '#FFFFFF',
//     fontSize: 30,
//     fontWeight: '900',
//     letterSpacing: -0.8,
//     textShadowColor: 'rgba(0,0,0,0.5)',
//     textShadowOffset: { width: 0, height: 2 },
//     textShadowRadius: 5,
//   },
  

//   imageLabel: {
//     alignSelf: 'flex-start',
//     marginBottom: 35,
//     backgroundColor: 'rgba(0,0,0,0.35)',
//     paddingHorizontal: 13,
//     paddingVertical: 8,
//     borderRadius: 20,
//   },

//   imageLabelText: {
//     color: '#FFFFFF',
//     fontSize: 10,
//     fontWeight: '800',
//     letterSpacing: 1.5,
//   },

  

//   content: {
//     width: '100%',
//   },

//   title: {
//     color: '#FFFFFF',
//     fontSize: 31,
//     fontWeight: '800',
//     letterSpacing: -0.7,
//     lineHeight: 38,
//   },

//   highlight: {
//     color: '#FFFFFF',
//     fontSize: 31,
//     fontWeight: '800',
//     letterSpacing: -0.7,
//     lineHeight: 38,
//   },

//   subtitle: {
//     color: 'rgba(255,255,255,0.88)',
//     fontSize: 14,
//     lineHeight: 22,
//     marginTop: 13,
//     maxWidth: 340,
//   },

//   controls: {
//     position: 'absolute',
//     bottom: Platform.OS === 'android' ? 22 : 35,
//     left: 0,
//     right: 0,
//     alignItems: 'center',
//     paddingHorizontal: 27,
//   },

//   pagination: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     justifyContent: 'center',
//     marginBottom: 13,
//   },

//   dotTouchable: {
//     paddingHorizontal: 4,
//     paddingVertical: 6,
//   },

//   dot: {
//     height: 7,
//     borderRadius: 5,
//   },

//   activeDot: {
//     width: 24,
//     backgroundColor: '#FFFFFF',
//   },

//   inactiveDot: {
//     width: 7,
//     backgroundColor: 'rgba(255,255,255,0.45)',
//   },

//   progressTrack: {
//     width: '100%',
//     height: 3,
//     borderRadius: 3,
//     backgroundColor: 'rgba(255,255,255,0.25)',
//     overflow: 'hidden',
//     marginBottom: 17,
//   },

//   progressFill: {
//     height: '100%',
//     borderRadius: 3,
//     backgroundColor: '#FFFFFF',
//   },

//   buttonContainer: {
//     width: '100%',
//   },

//   getStartedButton: {
//     width: '100%',
//     minHeight: 54,
//     borderRadius: 14,
//     backgroundColor: '#FFFFFF',
//     flexDirection: 'row',
//     alignItems: 'center',
//     justifyContent: 'center',
//     paddingHorizontal: 20,
//     elevation: 5,
//     shadowColor: '#000000',
//     shadowOffset: {
//       width: 0,
//       height: 3,
//     },
//     shadowOpacity: 0.18,
//     shadowRadius: 6,
//   },

//   buttonText: {
//     color: '#087CC1',
//     fontSize: 16,
//     fontWeight: '800',
//     letterSpacing: 0.3,
//   },

//   buttonArrow: {
//     color: '#087CC1',
//     fontSize: 23,
//     fontWeight: '700',
//     marginLeft: 10,
//     marginTop: -2,
//   },

//   footerText: {
//     color: 'rgba(255,255,255,0.75)',
//     fontSize: 11,
//     marginTop: 12,
//     textAlign: 'center',
//   },
// });

// export default Onboarding;





import React, { useRef, useState, useEffect } from 'react';

import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  Platform,
  Animated,
  FlatList,
  useWindowDimensions,
} from 'react-native';

import { VideoView, useVideoPlayer } from 'expo-video';

import AsyncStorage from '@react-native-async-storage/async-storage';
import ROUTES from '../../constants/routes';
import { useNavigation } from '@react-navigation/native';
import * as NavigationBar from 'expo-navigation-bar';

// --------------------------------------------------
// Onboarding slides
// --------------------------------------------------

const slides = [
  {
    eyebrow: 'WELCOME TO FRESHSWEEPER',
    title: 'A Cleaner Home.',
    highlight: 'A Better Stay.',
    subtitle:
      'Clean, simple, and reliable Airbnb cleaning. Manage your properties and cleaning services with confidence.',
  },
  {
    eyebrow: 'QUALITY YOU CAN TRUST',
    title: 'Trusted Cleaners.',
    highlight: 'Every Time.',
    subtitle:
      'Only verified cleaning professionals work on your listings. Quality cleaning starts with the right people.',
  },
  {
    eyebrow: 'STAY IN CONTROL',
    title: 'Your Schedule.',
    highlight: 'Your Way.',
    subtitle:
      'Manage cleaning schedules, follow job progress, and stay updated every step of the way.',
  },
  {
    eyebrow: 'READY WHEN YOU ARE',
    title: 'A Fresh Start',
    highlight: 'Begins Here.',
    subtitle:
      'Join Fresh Sweeper today and experience a smarter way to manage property cleaning.',
  },
];

// --------------------------------------------------
// Main onboarding component
// --------------------------------------------------

const Onboarding = () => {
  const navigation = useNavigation();

  const [currentIndex, setCurrentIndex] = useState(0);

  const flatListRef = useRef(null);

  const { width, height } = useWindowDimensions();

  // --------------------------------------------------
  // Video background
  // --------------------------------------------------

  // This player is created ONCE for the entire onboarding
  // screen. It is not inside the FlatList or slide renderer.

  const videoPlayer = useVideoPlayer(
    require('../../assets/videos/onboarding.mp4'),
    (player) => {
      player.loop = true;
      player.muted = true;
      player.play();
    }
  );

  // --------------------------------------------------
  // Animations
  // --------------------------------------------------

  const fadeAnim = useRef(new Animated.Value(0)).current;

  const slideAnim = useRef(new Animated.Value(40)).current;

  const scaleAnim = useRef(new Animated.Value(0.96)).current;

  const progressAnim = useRef(new Animated.Value(0)).current;

  // --------------------------------------------------
  // Status bar
  // --------------------------------------------------

  useEffect(() => {
    if (Platform.OS === 'android') {
      StatusBar.setTranslucent(true);
      StatusBar.setBackgroundColor('transparent');
    }

    return () => {
      if (Platform.OS === 'android') {
        StatusBar.setTranslucent(false);
        StatusBar.setBackgroundColor('#087CC1');
      }
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === 'android') {
      NavigationBar.setBackgroundColorAsync('#087CC1');
      NavigationBar.setButtonStyleAsync('light');
      NavigationBar.setBorderColorAsync('#087CC1');
      NavigationBar.setBehaviorAsync('inset-swipe');
    }
  
    return () => {
      if (Platform.OS === 'android') {
        NavigationBar.setBackgroundColorAsync('#FFFFFF');
        NavigationBar.setButtonStyleAsync('dark');
      }
    };
  }, []);

  // --------------------------------------------------
  // Slide animations
  // --------------------------------------------------

  useEffect(() => {
    fadeAnim.setValue(0);
    slideAnim.setValue(40);
    scaleAnim.setValue(0.96);

    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),

      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      }),

      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
    ]).start();

    Animated.timing(progressAnim, {
      toValue: (currentIndex + 1) / slides.length,
      duration: 400,
      useNativeDriver: false,
    }).start();
  }, [currentIndex]);

  // --------------------------------------------------
  // Auto-slide
  // --------------------------------------------------

  useEffect(() => {
    const interval = setInterval(() => {
      const nextIndex = (currentIndex + 1) % slides.length;

      flatListRef.current?.scrollToIndex({
        index: nextIndex,
        animated: true,
      });

      setCurrentIndex(nextIndex);
    }, 4000);

    return () => clearInterval(interval);
  }, [currentIndex]);

  // --------------------------------------------------
  // Pagination tracking
  // --------------------------------------------------

  const onViewRef = useRef(({ viewableItems }) => {
    if (viewableItems.length > 0) {
      const index = viewableItems[0].index;

      if (index !== null && index !== undefined) {
        setCurrentIndex(index);
      }
    }
  });

  const viewConfigRef = useRef({
    viewAreaCoveragePercentThreshold: 50,
  });

  // --------------------------------------------------
  // Slide renderer
  // --------------------------------------------------

  const renderItem = ({ item }) => (
    <View
      style={[
        styles.slide,
        {
          width,
          height,
        },
      ]}
    >
      {/* Brand and eyebrow */}

      <Animated.View
        style={[
          styles.brandContainer,
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        <Text style={styles.eyebrow}>
          {item.eyebrow}
        </Text>

        <Text style={styles.brandName}>
          Freshsweeper
        </Text>
      </Animated.View>

      {/* Blue content panel */}

      <View style={styles.bottomPanel}>
        <Animated.View
          style={[
            styles.content,
            {
              opacity: fadeAnim,
              transform: [
                { translateY: slideAnim },
                { scale: scaleAnim },
              ],
            },
          ]}
        >
          <Text style={styles.title}>
            {item.title}
          </Text>

          <Text style={styles.highlight}>
            {item.highlight}
          </Text>

          <Text style={styles.subtitle}>
            {item.subtitle}
          </Text>
        </Animated.View>
      </View>
    </View>
  );

  // --------------------------------------------------
  // Pagination dots
  // --------------------------------------------------

  const renderPaginationDot = (_, index) => {
    const isActive = index === currentIndex;

    return (
      <TouchableOpacity
        key={index}
        activeOpacity={0.8}
        onPress={() => {
          flatListRef.current?.scrollToIndex({
            index,
            animated: true,
          });

          setCurrentIndex(index);
        }}
        style={styles.dotTouchable}
      >
        <Animated.View
          style={[
            styles.dot,
            isActive
              ? styles.activeDot
              : styles.inactiveDot,
          ]}
        />
      </TouchableOpacity>
    );
  };

  // --------------------------------------------------
  // Get started
  // --------------------------------------------------

  const handleGetStarted = async () => {
    try {
      await AsyncStorage.setItem(
        '@app_onboarding_shown',
        'true'
      );

      navigation.navigate(
        ROUTES.getting_started,
        {
          userType: 'cleaner',
        }
      );
    } catch (error) {
      console.error(
        'Error completing onboarding:',
        error
      );
    }
  };

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  return (
    <View style={styles.container}>

      <StatusBar
        translucent
        backgroundColor="transparent"
        barStyle="light-content"
      />

      {Platform.OS === 'android' && (
        <View
          pointerEvents="none"
          style={styles.androidBottomFill}
        />
      )}
      {/* ==========================================
          FIXED VIDEO BACKGROUND

          This video does not slide when the user
          moves between onboarding pages.
      ========================================== */}

      <View
        pointerEvents="none"
        style={styles.videoContainer}
      >
        <VideoView
          player={videoPlayer}
          style={styles.video}
          contentFit="cover"
          nativeControls={false}
          allowsPictureInPicture={false}
        />

        {/* Dark overlay for branding readability */}

        <View style={styles.videoOverlay} />
      </View>

      {/* ==========================================
          SLIDING ONBOARDING CONTENT

          Only this FlatList moves horizontally.
      ========================================== */}

      <Animated.FlatList
        ref={flatListRef}
        data={slides}
        keyExtractor={(_, index) => index.toString()}
        renderItem={renderItem}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onViewableItemsChanged={onViewRef.current}
        viewabilityConfig={viewConfigRef.current}
        scrollEventThrottle={16}
        style={styles.flatList}
        getItemLayout={(_, index) => ({
          length: width,
          offset: width * index,
          index,
        })}
        onScrollToIndexFailed={(info) => {
          setTimeout(() => {
            flatListRef.current?.scrollToIndex({
              index: info.index,
              animated: true,
            });
          }, 300);
        }}
      />

      {/* ==========================================
          FIXED BOTTOM CONTROLS
      ========================================== */}

      <View style={styles.controls}>

        {/* Pagination */}

        <View style={styles.pagination}>
          {slides.map(renderPaginationDot)}
        </View>

        {/* Progress bar */}

        {/* <View style={styles.progressTrack}>
          <Animated.View
            style={[
              styles.progressFill,
              {
                width: progressAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0%', '100%'],
                }),
              },
            ]}
          />
        </View> */}

        {/* Get started */}

        <Animated.View
          style={[
            styles.buttonContainer,
            {
              opacity: fadeAnim,
            },
          ]}
        >
          <TouchableOpacity
            style={styles.getStartedButton}
            onPress={handleGetStarted}
            activeOpacity={0.85}
          >
            <Text style={styles.buttonText}>
              Get Started
            </Text>

            <Text style={styles.buttonArrow}>
              →
            </Text>
          </TouchableOpacity>
        </Animated.View>

        <Text style={styles.footerText}>
          Your property deserves a fresh start.
        </Text>

      </View>
      
    </View>
    
  );
};

// --------------------------------------------------
// Styles
// --------------------------------------------------

const styles = StyleSheet.create({

  container: {
    flex: 1,
    backgroundColor: '#087CC1',
    overflow: 'hidden',
  },

  // -----------------------------------------------
  // Video background
  // -----------------------------------------------

  videoContainer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000000',
    overflow: 'hidden',
  },

  video: {
    width: '100%',
    height: '100%',
  },

  videoOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },

  // -----------------------------------------------
  // FlatList
  // -----------------------------------------------

  flatList: {
    flex: 1,
    backgroundColor: 'transparent',
  },

  // -----------------------------------------------
  // Slides
  // -----------------------------------------------

  slide: {
    backgroundColor: 'transparent',
    overflow: 'hidden',
  },

  // -----------------------------------------------
  // Branding
  // -----------------------------------------------

  brandContainer: {
    position: 'absolute',
    top: Platform.OS === 'android' ? 85 : 100,
    left: 24,
    right: 24,
    zIndex: 5,
  },

  eyebrow: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2.5,
    marginBottom: 10,
    textShadowColor: 'rgba(0,0,0,0.65)',
    textShadowOffset: {
      width: 0,
      height: 1,
    },
    textShadowRadius: 5,
  },

  brandName: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: -0.8,
    textShadowColor: 'rgba(0,0,0,0.14)',
    textShadowOffset: {
      width: 0,
      height: 2,
    },
    textShadowRadius: 1,
  },

  // -----------------------------------------------
  // Blue bottom panel
  // -----------------------------------------------

  // bottomPanel: {
  //   position: 'absolute',
  //   bottom: 0,
  //   left: 0,
  //   right: 0,
  //   height: '40%',
  //   backgroundColor: '#087CC1',
  //   paddingHorizontal: 27,
  //   paddingTop: 24,
  //   paddingBottom: 130,
  //   justifyContent: 'flex-start',
  //   borderTopLeftRadius: 28,
  //   borderTopRightRadius: 28,
  // },


  bottomPanel: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '40%',
    backgroundColor: '#087CC1',
    paddingHorizontal: 27,
    paddingTop: 24,
    paddingBottom: 130,
    justifyContent: 'flex-start',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    zIndex: 1,
  },

  androidBottomFill: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: Platform.OS === 'android' ? 35 : 0,
    backgroundColor: '#087CC1',
    zIndex: 10,
  },

  // -----------------------------------------------
  // Slide content
  // -----------------------------------------------

  content: {
    width: '100%',
  },

  title: {
    color: '#FFFFFF',
    fontSize: 31,
    fontWeight: '800',
    letterSpacing: -0.7,
    lineHeight: 38,
  },

  highlight: {
    color: '#FFFFFF',
    fontSize: 31,
    fontWeight: '800',
    letterSpacing: -0.7,
    lineHeight: 38,
  },

  subtitle: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 14,
    lineHeight: 22,
    marginTop: 13,
    maxWidth: 340,
  },

  // -----------------------------------------------
  // Bottom controls
  // -----------------------------------------------

  controls: {
    position: 'absolute',

    bottom: Platform.OS === 'android' ? 22 : 35,

    left: 0,
    right: 0,

    alignItems: 'center',
    paddingHorizontal: 27,
  },

  // -----------------------------------------------
  // Pagination
  // -----------------------------------------------

  pagination: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 13,
  },

  dotTouchable: {
    paddingHorizontal: 4,
    paddingVertical: 6,
  },

  dot: {
    height: 7,
    borderRadius: 5,
  },

  activeDot: {
    width: 24,
    backgroundColor: '#FFFFFF',
  },

  inactiveDot: {
    width: 7,
    backgroundColor: 'rgba(255,255,255,0.45)',
  },

  // -----------------------------------------------
  // Progress bar
  // -----------------------------------------------

  progressTrack: {
    width: '100%',
    height: 3,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.25)',
    overflow: 'hidden',
    marginBottom: 17,
  },

  progressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
  },

  // -----------------------------------------------
  // Get Started button
  // -----------------------------------------------

  buttonContainer: {
    width: '100%',
  },

  getStartedButton: {
    width: '100%',
    minHeight: 54,
    borderRadius: 14,

    backgroundColor: '#FFFFFF',

    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',

    paddingHorizontal: 20,

    elevation: 5,

    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.18,
    shadowRadius: 6,
  },

  buttonText: {
    color: '#087CC1',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.3,
  },

  buttonArrow: {
    color: '#087CC1',
    fontSize: 23,
    fontWeight: '700',
    marginLeft: 10,
    marginTop: -2,
  },

  // -----------------------------------------------
  // Footer
  // -----------------------------------------------

  // footerText: {
  //   color: 'rgba(255,255,255,0.75)',
  //   fontSize: 11,
  //   marginTop: 12,
  //   textAlign: 'center',
  // },
  footerText: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 11,
    fontWeight: '500',
    marginTop: 12,
    marginBottom: Platform.OS === 'android' ? 18 : 0,
    textAlign: 'center',
    includeFontPadding: false,
    zIndex: 20,
  },

});

export default Onboarding;

