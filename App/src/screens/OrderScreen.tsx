import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  Alert
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, SPACING, SHADOWS, BORDER_RADIUS } from '../constants/theme';
import { getOrders, updateOrderStatus, getOrderItems } from '../utils/database';
import { sendWhatsAppBill } from '../utils/whatsapp';
import { generateInvoicePDF } from '../utils/pdf';
import { useCustomAlert } from '../context/AlertContext';

export default function OrderScreen({ navigation }: any) {
  const { t } = useTranslation();
  const { showAlert } = useCustomAlert();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOrders = useCallback(() => {
    setLoading(true);
    getOrders((data) => {
      setOrders(data);
      setLoading(false);
    });
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadOrders();
    }, [loadOrders])
  );

  const handleShareBill = (item: any) => {
    getOrderItems(item.id, (orderItems) => {
      const orderData = {
        id: item.id,
        totalAmount: item.totalAmount,
        advanceAmount: item.advanceAmount,
        balanceAmount: item.totalAmount - item.advanceAmount,
        dueDate: item.deliveryDate,
        orderDate: item.orderDate,
        paymentType: item.paymentType,
        items: orderItems
      };
      sendWhatsAppBill(item.customerName, item.customerContact, orderData);
    });
  };

  const handlePrintPDF = (item: any) => {
    getOrderItems(item.id, (orderItems) => {
      const customer = { name: item.customerName, contact: item.customerContact };
      const orderData = { ...item, items: orderItems };
      generateInvoicePDF(customer, orderData);
    });
  };

  const handleUpdateStatus = (item: any) => {
    const statuses = ['pending', 'stitching', 'ready', 'delivered'];
    const currentIndex = statuses.indexOf(item.status);
    const nextStatus = statuses[(currentIndex + 1) % statuses.length];
    const balance = item.totalAmount - item.advanceAmount;

    showAlert({
      title: t('updateStatus'),
      message: `${t('currentStatus')}: ${t(item.status?.toLowerCase())}\n${t('payment')}: ${item.paymentStatus === 'paid' ? t('paid') : `₹${balance} ${t('pending')}`}\n\n${t('changeTo')}: ${t(nextStatus)}?`,
      icon: 'clock-check-outline',
      buttons: [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t('update'),
          onPress: () => {
            updateOrderStatus(item.id, nextStatus);
            loadOrders();
          }
        }
      ]
    });
  };

  const renderOrderItem = ({ item }: { item: any }) => (
    <View style={[styles.card, SHADOWS.soft]}>
      <View style={styles.cardHeader}>
        <View>
          <Text style={styles.orderId}>#ORD{item.id}</Text>
          <PaymentBadge item={item} />
        </View>
        <TouchableOpacity onPress={() => handleUpdateStatus(item)}>
          <StatusBadge status={item.status} />
        </TouchableOpacity>
      </View>

      <TouchableOpacity onPress={() => navigation.navigate('CustomerProfile', {
        customerId: item.customerId,
        customerName: item.customerName,
        customerContact: item.customerContact
      })}>
        <Text style={styles.customerName}>{item.customerName}</Text>
      </TouchableOpacity>

      <View style={styles.cardFooter}>
        <View style={styles.infoColumn}>
          <View style={styles.infoRow}>
            <MaterialCommunityIcons name="calendar-clock" size={16} color={COLORS.textLight} />
            <Text style={styles.infoText}>{item.deliveryDate}</Text>
          </View>
          <View style={[styles.infoRow, { marginTop: 4 }]}>
            <MaterialCommunityIcons name="cash" size={16} color={COLORS.textLight} />
            <Text style={styles.infoText}>₹{item.totalAmount}</Text>
          </View>
        </View>

        <View style={styles.actionRow}>
          <TouchableOpacity
            style={styles.actionIcon}
            onPress={() => handleShareBill(item)}
          >
            <MaterialCommunityIcons name="whatsapp" size={24} color="#25D366" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionIcon}
            onPress={() => handlePrintPDF(item)}
          >
            <MaterialCommunityIcons name="printer" size={24} color="#616161" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionIcon}
            onPress={() => navigation.navigate('AddOrder', { order: item })}
          >
            <MaterialCommunityIcons name="pencil" size={24} color={COLORS.primary} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.navigate('Home')}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('orders')}</Text>
        <TouchableOpacity onPress={() => navigation.navigate('AddOrder')}>
          <MaterialCommunityIcons name="plus" size={28} color={COLORS.primary} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderOrderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <MaterialCommunityIcons name="clipboard-text-outline" size={80} color={COLORS.border} />
              <Text style={styles.emptyTitle}>No Orders Yet</Text>
              <Text style={styles.emptySubText}>Start by adding your first stitching order.</Text>
              <TouchableOpacity
                style={[styles.addButton, SHADOWS.soft]}
                onPress={() => navigation.navigate('AddOrder')}
              >
                <Text style={styles.addButtonText}>{t('addOrder')}</Text>
              </TouchableOpacity>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const StatusBadge = ({ status }: { status: string }) => {
  const { t } = useTranslation();
  const getColors = () => {
    switch (status?.toLowerCase()) {
      case 'delivered': return { bg: '#E8F5E9', text: '#2E7D32' };
      case 'ready': return { bg: '#E3F2FD', text: '#1565C0' };
      case 'stitching': return { bg: '#FFF3E0', text: '#EF6C00' };
      default: return { bg: '#F5F5F5', text: '#616161' };
    }
  };
  const colors = getColors();
  return (
    <View style={[styles.badge, { backgroundColor: colors.bg }]}>
      <Text style={[styles.badgeText, { color: colors.text }]}>{t(status?.toLowerCase() || 'pending').toUpperCase()}</Text>
    </View>
  );
};

const PaymentBadge = ({ item }: { item: any }) => {
  const { t } = useTranslation();
  const balance = item.totalAmount - item.advanceAmount;

  let label = 'unpaid';
  let color = COLORS.error;

  if (balance <= 0) {
    label = 'paid';
    color = COLORS.success;
  } else if (item.advanceAmount > 0) {
    label = 'partial';
    color = COLORS.warning;
  }

  return (
    <View style={[styles.paymentBadge, { borderColor: color }]}>
      <Text style={[styles.paymentBadgeText, { color: color }]}>{t(label).toUpperCase()}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: SPACING.lg,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
  },
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: SPACING.lg,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  orderId: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textLight,
  },
  customerName: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 12,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 12,
  },
  infoColumn: {
    flex: 1,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoText: {
    fontSize: 14,
    color: COLORS.textLight,
    marginLeft: 6,
    fontWeight: '500',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionIcon: {
    marginLeft: 16,
    padding: 4,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BORDER_RADIUS.sm,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  paymentBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    marginTop: 4,
    alignSelf: 'flex-start',
  },
  paymentBadgeText: {
    fontSize: 9,
    fontWeight: '700',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 80,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 20,
  },
  emptySubText: {
    fontSize: 14,
    color: COLORS.textLight,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 30,
  },
  addButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: BORDER_RADIUS.md,
  },
  addButtonText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 16,
  }
});
