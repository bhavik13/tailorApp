import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import HomeScreen from './src/screens/HomeScreen';
import CustomerListScreen from './src/screens/CustomerListScreen';
import OrderScreen from './src/screens/OrderScreen';
import AddCustomerScreen from './src/screens/AddCustomerScreen';
import MeasurementFormScreen from './src/screens/MeasurementFormScreen';
import AddOrderScreen from './src/screens/AddOrderScreen';
import PaymentScreen from './src/screens/PaymentScreen';
import CustomerProfileScreen from './src/screens/CustomerProfileScreen';
import MeasurementListScreen from './src/screens/MeasurementListScreen';
import LoginScreen from './src/screens/LoginScreen';
import { initDb, closeDb } from './src/utils/database';
import { listenForBroadcasts, requestNotificationPermissions } from './src/services/NotificationService';
import { auth, db } from './src/utils/firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';

import './src/i18n'; // Initialize i18n

import { AlertProvider } from './src/context/AlertContext';
import { Platform, UIManager, LogBox, View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaProvider, SafeAreaView as RNSafeAreaView } from 'react-native-safe-area-context';
import { COLORS, SPACING, BORDER_RADIUS } from './src/constants/theme';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

LogBox.ignoreLogs(['InteractionManager has been deprecated']);

const Stack = createStackNavigator();

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [initializing, setInitializing] = useState(true);
  const [accountStatus, setAccountStatus] = useState<'active' | 'suspended' | 'pending'>('active');

  useEffect(() => {
    let statusUnsubscribe: () => void;
    let broadcastUnsubscribe: () => void;

    // Ask for permissions
    requestNotificationPermissions();

    const authUnsubscribe = onAuthStateChanged(auth, (u) => {
      if (u) {
        // Initialize User Specific Database
        initDb(u.uid);
        
        // Start listening to global notifications
        broadcastUnsubscribe = listenForBroadcasts();

        // Real-time status check (Firestore might fail offline)
        statusUnsubscribe = onSnapshot(doc(db, 'users', u.uid), (docSnap) => {
          if (docSnap.exists()) {
            const status = docSnap.data().status || 'active';
            setAccountStatus(status);
          } else {
            setAccountStatus('active');
          }
        }, (error) => {
          console.log('Online status check skipped (Offline mode):', error.message);
          // If offline, assume 'active' to let user in with cached data
          setAccountStatus('active');
        });
      } else {
        if (statusUnsubscribe) statusUnsubscribe();
        if (broadcastUnsubscribe) broadcastUnsubscribe();
        closeDb();
        setAccountStatus('active');
      }
      setUser(u);
      setInitializing(false);
    });

    return () => {
      authUnsubscribe();
      if (statusUnsubscribe) statusUnsubscribe();
      if (broadcastUnsubscribe) broadcastUnsubscribe();
    };
  }, []);

  if (initializing) return null;

  if (accountStatus !== 'active') {
    const isPending = accountStatus === 'pending';
    return (
      <View style={styles.suspendedContainer}>
        <MaterialCommunityIcons
          name={isPending ? "clock-outline" : "account-off"}
          size={80}
          color={isPending ? COLORS.primary : COLORS.error}
        />
        <Text style={styles.suspendedTitle}>
          {isPending ? 'Waiting for Approval' : 'Account Suspended'}
        </Text>
        <Text style={styles.suspendedText}>
          {isPending
            ? 'Your registration is currently under review. The administrator will approve your account shortly. Please check back later.'
            : 'Your account has been suspended by the administrator. Please contact support to resolve this issue.'}
        </Text>
        <TouchableOpacity
          style={styles.logoutButton}
          onPress={() => {
            signOut(auth);
            setAccountStatus('active');
          }}
        >
          <Text style={styles.logoutButtonText}>Log Out</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <AlertProvider>
        <RNSafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }}>
          <ExpoStatusBar style="dark" translucent={true} />
          <NavigationContainer>
            <Stack.Navigator screenOptions={{ headerShown: false }}>
              {user ? (
                <>
                  <Stack.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
                  <Stack.Screen name="Customers" component={CustomerListScreen} />
                  <Stack.Screen name="AddCustomer" component={AddCustomerScreen} />
                  <Stack.Screen name="MeasurementForm" component={MeasurementFormScreen} />
                  <Stack.Screen name="AddOrder" component={AddOrderScreen} />
                  <Stack.Screen name="Orders" component={OrderScreen} />
                  <Stack.Screen name="Payments" component={PaymentScreen} />
                  <Stack.Screen name="CustomerProfile" component={CustomerProfileScreen} />
                  <Stack.Screen name="Measurements" component={MeasurementListScreen} />
                </>
              ) : (
                <Stack.Screen name="Login" component={LoginScreen} />
              )}
            </Stack.Navigator>
          </NavigationContainer>
        </RNSafeAreaView>
      </AlertProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  suspendedContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  suspendedTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.text,
    marginTop: SPACING.lg,
    marginBottom: SPACING.md,
  },
  suspendedText: {
    fontSize: 16,
    color: COLORS.textLight,
    textAlign: 'center',
    marginBottom: SPACING.xl,
    lineHeight: 24,
  },
  logoutButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
  },
  logoutButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: 'bold',
  },
});
