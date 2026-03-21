import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Platform,
  ActivityIndicator
} from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { useTranslation } from 'react-i18next';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, SPACING, SHADOWS, BORDER_RADIUS } from '../constants/theme';
import { DashboardCard } from '../components/DashboardCard';
import { getStats, getRecentActivity, getSetting, hasUnsyncedData } from '../utils/database';
import { syncData, downloadData } from '../services/SyncService';
import { auth } from '../utils/firebase';
import { signOut } from 'firebase/auth';
import { useCustomAlert } from '../context/AlertContext';

export default function HomeScreen({ navigation }: any) {
  const { t, i18n } = useTranslation();
  const { showAlert } = useCustomAlert();

  const [tailorName, setTailorName] = useState(t('appName'));
  const [stats, setStats] = useState({
    todayOrders: 0,
    pendingDeliveries: 0,
    totalEarnings: 0,
    totalCustomers: 0,
    totalMeasurements: 0
  });

  const [recentActivities, setRecentActivities] = useState<any[]>([]);
  const [showEarnings, setShowEarnings] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const user = auth.currentUser;

  useEffect(() => {
    getSetting('tailor_name', (name: any) => {
      if (name) setTailorName(name);
    });

    const unsubscribe = NetInfo.addEventListener(state => {
      setIsOffline(!state.isConnected);
    });
    return () => unsubscribe();
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      getStats((data: any) => {
        setStats(data);
      });
      getRecentActivity((data: any) => {
        setRecentActivities(data);
      });
      if (user) {
         import('../utils/database').then(({ getSetting }) => {
            getSetting('has_synced_once', (val: any) => {
                if (val !== true && val !== 'true') {
                    handleSync(true);
                } else {
                    // Do background sync without blocking UI
                    handleSync(false);
                }
            });
         });
      }
    }, [user])
  );

  const handleSync = async (showUI: boolean = true) => {
    if (!user || isOffline) return;
    if (showUI) setSyncing(true);
    try {
      // First sync any local changes back to Firebase (preserve offline work)
      await syncData();
      // Then download any data from Firebase
      await downloadData();
      
      if (showUI) {
        // Mark initial sync complete
        import('../utils/database').then(({ setSetting }) => {
            setSetting('has_synced_once', true);
        });
      }

      // Refresh stats after syncing
      import('../utils/database').then(({ getStats, getRecentActivity }) => {
         getStats((data: any) => setStats(data));
         getRecentActivity((data: any) => setRecentActivities(data));
      });
    } finally {
      if (showUI) setSyncing(false);
    }
  };

  const handleLogout = () => {
    const unsynced = hasUnsyncedData();
    if (unsynced) {
      showAlert({
        title: t('unsyncedData') || 'Unsynced Data!',
        message: t('unsyncedWarning') || 'You have unsynced data. If you logout now, this data will be lost. Do you want to sync first or logout anyway?',
        icon: 'alert',
        iconColor: COLORS.warning,
        buttons: [
          { text: t('syncNow') || 'Sync Now', onPress: () => handleSync(true) },
          {
            text: t('logoutAnyway') || 'Logout Anyway',
            style: 'destructive',
            onPress: () => signOut(auth)
          },
          { text: t('cancel') || 'Cancel', style: 'cancel' }
        ]
      });
      return;
    }

    showAlert({
      title: t('logout') || 'Logout',
      message: t('logoutConfirm') || 'Are you sure you want to logout? Cloud backup will be disabled.',
      icon: 'logout',
      iconColor: COLORS.error,
      buttons: [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t('logout'),
          onPress: () => signOut(auth)
        }
      ]
    });
  };

  const toggleLanguage = () => {
    const newLang = i18n.language === 'en' ? 'gu' : 'en';
    i18n.changeLanguage(newLang);
  };

  return (
    <View style={styles.container}>
      {/* Offline Indicator */}
      {isOffline && (
        <View style={styles.offlineBanner}>
          <MaterialCommunityIcons name="cloud-off-outline" size={14} color={COLORS.white} />
          <Text style={styles.offlineText}>{t('offlineMode') || 'Offline Mode: Sync Disabled'}</Text>
        </View>
      )}

      {/* Syncing Banner */}
      {syncing && (
        <View style={styles.syncBanner}>
          <ActivityIndicator size="small" color={COLORS.primary} style={{ marginRight: 8 }} />
          <Text style={styles.syncText}>{t('syncingData') || 'Syncing cloud data...'}</Text>
        </View>
      )}

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.greeting} numberOfLines={1}>{tailorName}</Text>
          <View style={styles.userBadge}>
            <MaterialCommunityIcons name="account-circle" size={14} color={COLORS.primary} />
            <Text style={styles.userEmail} numberOfLines={1}>{user?.email}</Text>
          </View>
        </View>
        <View style={styles.headerRight}>
          {user && (
            <>
              <TouchableOpacity
                style={[styles.syncButton, syncing && styles.syncing]}
                onPress={() => handleSync(true)}
                disabled={syncing}
              >
                <MaterialCommunityIcons
                  name={syncing ? "sync" : "cloud-sync"}
                  size={24}
                  color={COLORS.primary}
                />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.syncButton}
                onPress={handleLogout}
              >
                <MaterialCommunityIcons
                  name="logout-variant"
                  size={24}
                  color={COLORS.error}
                />
              </TouchableOpacity>
            </>
          )}
          <TouchableOpacity style={styles.langButton} onPress={toggleLanguage}>
            <MaterialCommunityIcons name="translate" size={24} color={COLORS.primary} />
            <Text style={styles.langText}>{i18n.language === 'en' ? 'GU' : 'EN'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          <TouchableOpacity
            style={styles.statsSmallCard}
            onPress={() => navigation.navigate('Orders')}
          >
            <DashboardCard
              title={t('todayOrders')}
              value={stats.todayOrders}
              icon={<MaterialCommunityIcons name="calendar-today" size={20} color={COLORS.primary} />}
              color={COLORS.primary}
              style={{ width: '100%' }}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.statsSmallCard}
            onPress={() => navigation.navigate('Orders')}
          >
            <DashboardCard
              title={t('pendingDeliveries')}
              value={stats.pendingDeliveries}
              icon={<MaterialCommunityIcons name="truck-delivery" size={20} color={COLORS.secondary} />}
              color={COLORS.secondary}
              style={{ width: '100%' }}
            />
          </TouchableOpacity>
          {/* New Customers Card */}
          <TouchableOpacity
            style={styles.statsSmallCard}
            onPress={() => navigation.navigate('Customers')}
          >
            <DashboardCard
              title={t('totalCustomers')}
              value={stats.totalCustomers}
              icon={<MaterialCommunityIcons name="account-group" size={20} color={COLORS.accent} />}
              color={COLORS.accent}
              style={{ width: '100%' }}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.statsSmallCard}
            onPress={() => navigation.navigate('Measurements')}
          >
            <DashboardCard
              title={t('measurements')}
              value={stats.totalMeasurements || 0}
              icon={<MaterialCommunityIcons name="ruler" size={20} color={COLORS.secondary} />}
              color={COLORS.secondary}
              style={{ width: '100%' }}
            />
          </TouchableOpacity>

          <View style={styles.earningsCardFull}>
            <DashboardCard
              title={t('totalEarnings')}
              value={showEarnings ? `₹${stats.totalEarnings?.toLocaleString('en-IN')}` : '••••••'}
              icon={
                <TouchableOpacity onPress={() => setShowEarnings(!showEarnings)}>
                  <MaterialCommunityIcons
                    name={showEarnings ? "eye-off" : "eye"}
                    size={22}
                    color={COLORS.success}
                  />
                </TouchableOpacity>
              }
              color={COLORS.success}
              style={{ width: '100%' }}
            />
          </View>
        </View>

        {/* Quick Actions */}
        <Text style={styles.sectionTitle}>{t('quickActions') || 'Quick Actions'}</Text>
        <View style={styles.actionGrid}>
          <ActionButton
            title={t('addOrder')}
            icon="plus-circle"
            color={COLORS.primary}
            onPress={() => navigation.navigate('AddOrder')}
          />
          <ActionButton
            title={t('addCustomer')}
            icon="account-plus"
            color="#4CAF50"
            onPress={() => navigation.navigate('AddCustomer')}
          />
          <ActionButton
            title={t('customers')}
            icon="account-group"
            color="#2196F3"
            onPress={() => navigation.navigate('Customers')}
          />
          <ActionButton
            title={t('payments')}
            icon="currency-inr"
            color="#FF9800"
            onPress={() => navigation.navigate('Payments')}
          />
        </View>


        {/* Recent Section */}
        <View style={styles.recentSection}>
          <Text style={styles.sectionTitle}>{t('recentActivity')}</Text>
          {recentActivities.length > 0 ? (
            recentActivities.map((item, index) => (
              <View key={`${item.type}-${item.id}`} style={[styles.activityItem, SHADOWS.soft]}>
                <View style={[styles.activityIcon, { backgroundColor: item.type === 'order' ? COLORS.primary + '15' : COLORS.success + '15' }]}>
                  <MaterialCommunityIcons
                    name={item.type === 'order' ? 'tshirt-crew' : 'cash-check'}
                    size={22}
                    color={item.type === 'order' ? COLORS.primary : COLORS.success}
                  />
                </View>
                <View style={styles.activityDetails}>
                  <Text style={styles.activityName}>{item.customerName}</Text>
                  <Text style={styles.activitySubText}>
                    {item.type === 'order' ? t('newOrder') : t('paymentReceived')}
                  </Text>
                </View>
                <View style={styles.activityRight}>
                  <Text style={[styles.activityAmount, { color: item.type === 'order' ? COLORS.text : COLORS.success }]}>
                    ₹{item.amount}
                  </Text>
                  <Text style={styles.activityDate}>
                    {new Date(item.date).toLocaleDateString()}
                  </Text>
                </View>
              </View>
            ))
          ) : (
            <View style={[styles.emptyState, SHADOWS.soft]}>
              <MaterialCommunityIcons name="history" size={40} color={COLORS.textLight} />
              <Text style={styles.emptyText}>{t('noRecentActivity')}</Text>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const ActionButton = ({ title, icon, color, onPress }: any) => (
  <TouchableOpacity style={[styles.actionButton, SHADOWS.soft]} onPress={onPress}>
    <View style={[styles.actionIcon, { backgroundColor: color + '15' }]}>
      <MaterialCommunityIcons name={icon} size={28} color={color} />
    </View>
    <Text style={styles.actionTitle} numberOfLines={1}>{title}</Text>
  </TouchableOpacity>
);


const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  offlineBanner: {
    backgroundColor: COLORS.textLight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    gap: 6,
  },
  offlineText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '600',
  },
  syncBanner: {
    backgroundColor: COLORS.primary + '15',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  syncText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.lg, // Increased padding
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  greeting: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.primary,
  },
  subGreeting: {
    fontSize: 14,
    color: COLORS.textLight,
  },
  langButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 6,
    borderRadius: BORDER_RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  langText: {
    marginLeft: 4,
    fontWeight: '600',
    color: COLORS.primary,
  },
  headerLeft: {
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  userBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  userEmail: {
    fontSize: 12,
    color: COLORS.textLight,
    marginLeft: 4,
  },
  loginLink: {
    marginTop: 2,
  },
  loginLinkText: {
    fontSize: 12,
    color: COLORS.primary,
    textDecorationLine: 'underline',
  },
  syncButton: {
    padding: 8,
  },
  syncing: {
    opacity: 0.5,
  },
  scrollContent: {
    padding: SPACING.lg,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  statsSmallCard: {
    width: '48.5%',
  },
  earningsCardFull: {
    width: '100%',
    marginTop: -SPACING.xs,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
    marginVertical: SPACING.md,
  },
  actionGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.lg,
  },
  actionButton: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.sm,
    width: '23%',
    alignItems: 'center',
  },
  actionIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  actionTitle: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.text,
    textAlign: 'center',
  },
  recentSection: {
    marginTop: SPACING.md,
  },
  emptyState: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.xl,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.sm,
  },
  emptyText: {
    marginTop: SPACING.md,
    color: COLORS.textLight,
    fontSize: 14,
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    marginBottom: SPACING.sm,
  },
  activityIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  activityDetails: {
    flex: 1,
    marginLeft: SPACING.md,
  },
  activityName: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  activitySubText: {
    fontSize: 12,
    color: COLORS.textLight,
    marginTop: 2,
  },
  activityRight: {
    alignItems: 'flex-end',
  },
  activityAmount: {
    fontSize: 15,
    fontWeight: '700',
  },
  activityDate: {
    fontSize: 10,
    color: COLORS.textLight,
    marginTop: 4,
  },
});
