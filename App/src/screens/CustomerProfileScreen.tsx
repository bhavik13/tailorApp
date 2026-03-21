import React, { useState, useCallback } from 'react';
import {
    StyleSheet,
    Text,
    View,
    TouchableOpacity,
    SafeAreaView,
    FlatList,
    Modal,
    TextInput,
    ScrollView as RNScrollView
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, SPACING, BORDER_RADIUS, SHADOWS } from '../constants/theme';
import { getCustomerOrders, getCustomerMeasurements, getCustomerById, addPaymentRecord, getPaymentHistory } from '../utils/database';
import { sendWhatsAppBill } from '../utils/whatsapp';
import { generateInvoicePDF } from '../utils/pdf';
import { useCustomAlert } from '../context/AlertContext';
import DateTimePicker from '@react-native-community/datetimepicker';

export default function CustomerProfileScreen({ route, navigation }: any) {
    const { t } = useTranslation();
    const { showAlert } = useCustomAlert();
    const { customerId } = route.params || {};

    const [customer, setCustomer] = useState<any>(route.params);
    const [orders, setOrders] = useState<any[]>([]);
    const [measurements, setMeasurements] = useState<any[]>([]);
    const [activeTab, setActiveTab] = useState('orders');

    // Partial Payment State
    const [showModal, setShowModal] = useState(false);
    const [selectedOrder, setSelectedOrder] = useState<any>(null);
    const [paymentAmount, setPaymentAmount] = useState('');
    const [paymentDate, setPaymentDate] = useState(new Date());
    const [showDatePicker, setShowDatePicker] = useState(false);

    // History View State
    const [showHistoryModal, setShowHistoryModal] = useState(false);
    const [orderHistory, setOrderHistory] = useState<any[]>([]);

    const loadData = useCallback(() => {
        getCustomerById(customerId, (data) => setCustomer(data));
        getCustomerOrders(customerId, (data) => setOrders(data));
        getCustomerMeasurements(customerId, (data) => setMeasurements(data));
    }, [customerId]);

    useFocusEffect(
        useCallback(() => {
            loadData();
        }, [loadData])
    );

    const handleMarkAsPaid = (item: any) => {
        const total = parseFloat(item.totalAmount || 0);
        const advance = parseFloat(item.advanceAmount || 0);
        const balance = total - advance;
        showAlert({
            title: t('markAsPaid'),
            message: `${t('confirmFullPayment')} ₹${balance} ${t('for')} ${customer?.name}?`,
            icon: 'cash-check',
            iconColor: COLORS.success,
            buttons: [
                { text: t('cancel'), style: 'cancel' },
                {
                    text: t('confirm'),
                    onPress: () => {
                        addPaymentRecord(item.id, balance, new Date().toISOString().split('T')[0]);
                        loadData();
                    }
                }
            ]
        });
    };

    const openPartialPayment = (item: any) => {
        setSelectedOrder(item);
        setPaymentAmount('');
        setPaymentDate(new Date());
        setShowModal(true);
    };

    const handleSavePartial = () => {
        const amount = parseFloat(paymentAmount);
        if (isNaN(amount) || amount <= 0) {
            showAlert({ title: t('error'), message: 'Please enter a valid amount' });
            return;
        }

        const total = parseFloat(selectedOrder.totalAmount || 0);
        const advance = parseFloat(selectedOrder.advanceAmount || 0);
        const balance = total - advance;
        if (amount > balance) {
            showAlert({ title: t('error'), message: 'Amount exceeds balance' });
            return;
        }

        addPaymentRecord(selectedOrder.id, amount, paymentDate.toISOString().split('T')[0]);
        setShowModal(false);
        loadData();
    };

    const viewHistory = (item: any) => {
        getPaymentHistory(item.id, (data) => {
            const totalPaid = data.reduce((sum: number, h: any) => sum + parseFloat(h.amount || 0), 0);
            setOrderHistory(data);
            setSelectedOrder({ 
                ...item, 
                advanceAmount: totalPaid > 0 ? totalPaid : parseFloat(item.advanceAmount || 0)
            });
            setShowHistoryModal(true);
        });
    };

    const getStatusColor = (status: string) => {
        switch (status?.toLowerCase()) {
            case 'delivered': return COLORS.success;
            case 'ready': return COLORS.secondary;
            case 'stitching': return COLORS.warning;
            default: return COLORS.textLight;
        }
    };

    const PaymentBadge = ({ item }: { item: any }) => {
        const status = item.paymentStatus || 'unpaid';
        
        let color = COLORS.error;
        if (status === 'paid') color = COLORS.success;
        else if (status === 'partial') color = COLORS.warning;

        return (
            <View style={[styles.paymentBadge, { borderColor: color }]}>
                <Text style={[styles.paymentBadgeText, { color: color }]}>{t(status).toUpperCase()}</Text>
            </View>
        );
    };

    const renderOrderItem = ({ item }: { item: any }) => {
        const total = parseFloat(item.totalAmount || 0);
        const advance = parseFloat(item.advanceAmount || 0);
        const balance = total - advance;

        return (
            <View style={[styles.card, SHADOWS.soft]}>
                <View style={styles.cardHeader}>
                    <TouchableOpacity onPress={() => viewHistory(item)} style={styles.orderTitleContainer}>
                        <Text style={styles.orderId}>#ORD{item.id}</Text>
                        <MaterialCommunityIcons name="history" size={16} color={COLORS.primary} style={{ marginLeft: 4 }} />
                    </TouchableOpacity>
                    <View style={styles.cardHeaderActions}>
                        <TouchableOpacity
                            onPress={() => {
                                showAlert({
                                    title: t('share'),
                                    message: t('sharingPdfNote'),
                                    icon: 'share-variant',
                                    iconColor: '#E91E63',
                                    buttons: [
                                        { text: t('cancel'), style: 'cancel' },
                                        { 
                                            text: t('ok'), 
                                            onPress: () => {
                                                import('../utils/database').then(({ getOrderItems }) => {
                                                    getOrderItems(item.id, (orderItems) => {
                                                        const orderData = { ...item, items: orderItems };
                                                        generateInvoicePDF(customer, orderData);
                                                    });
                                                });
                                            } 
                                        }
                                    ]
                                });
                            }}
                            style={styles.editIconSmall}
                        >
                            <MaterialCommunityIcons name="file-pdf-box" size={20} color="#E91E63" />
                        </TouchableOpacity>
                        <TouchableOpacity
                            onPress={() => sendWhatsAppBill(customer?.name, customer?.contact, item)}
                            style={styles.editIconSmall}
                        >
                            <MaterialCommunityIcons name="whatsapp" size={18} color="#25D366" />
                        </TouchableOpacity>
                        <TouchableOpacity
                            onPress={() => navigation.navigate('AddOrder', { order: item, customerName: customer?.name })}
                            style={styles.editIconSmall}
                        >
                            <MaterialCommunityIcons name="pencil" size={18} color={COLORS.primary} />
                        </TouchableOpacity>
                        <View style={[styles.badge, { backgroundColor: getStatusColor(item.status) + '20' }]}>
                            <Text style={[styles.badgeText, { color: getStatusColor(item.status) }]}>{t(item.status?.toLowerCase() || 'pending')}</Text>
                        </View>
                    </View>
                </View>

                <View style={styles.cardContent}>
                    <View style={styles.paymentInfoMini}>
                        <Text style={styles.miniLabel}>{t('total')}: ₹{item.totalAmount}</Text>
                        <Text style={styles.miniLabel}>{t('paid')}: ₹{item.advanceAmount}</Text>
                        <Text style={[styles.miniLabel, { color: balance > 0 ? COLORS.error : COLORS.success }]}>{t('due')}: ₹{balance}</Text>
                    </View>
                    <View style={styles.orderFooterProfile}>
                        <View style={styles.orderDates}>
                            <Text style={styles.dateText}>{item.deliveryDate}</Text>
                            <PaymentBadge item={item} />
                        </View>
                        {balance > 0 && (
                            <View style={styles.quickPayActions}>
                                <TouchableOpacity
                                    style={[styles.miniPayButton, { backgroundColor: COLORS.warning }]}
                                    onPress={() => openPartialPayment(item)}
                                >
                                    <Text style={styles.miniPayText}>{t('partial')}</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={styles.miniPayButton}
                                    onPress={() => handleMarkAsPaid(item)}
                                >
                                    <Text style={styles.miniPayText}>{t('full')}</Text>
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>
                </View>
            </View>
        );
    };

    const renderMeasurementItem = ({ item }: { item: any }) => {
        const data = JSON.parse(item.data);
        return (
            <View style={[styles.card, SHADOWS.soft]}>
                <View style={styles.cardHeader}>
                    <Text style={styles.outfitTitle}>{t(item.outfitType)}</Text>
                    <View style={styles.cardHeaderActions}>
                        <TouchableOpacity
                            onPress={() => navigation.navigate('MeasurementForm', { measurement: item, customerName: customer?.name })}
                            style={styles.editIconSmall}
                        >
                            <MaterialCommunityIcons name="pencil" size={18} color={COLORS.primary} />
                        </TouchableOpacity>
                        <Text style={styles.dateSmall}>{new Date(item.date).toLocaleDateString()}</Text>
                    </View>
                </View>
                <View style={styles.measurementGrid}>
                    {Object.entries(data).map(([key, value]: any) => (
                        value ? (
                            <View key={key} style={styles.measureItem}>
                                <Text style={styles.measureLabel}>{t(key)}:</Text>
                                <Text style={styles.measureValue}>{value}</Text>
                            </View>
                        ) : null
                    ))}
                </View>
            </View>
        );
    };

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.text} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>{t('customerProfile')}</Text>
                <TouchableOpacity onPress={() => navigation.navigate('AddCustomer', { customer })}>
                    <MaterialCommunityIcons name="pencil" size={24} color={COLORS.primary} />
                </TouchableOpacity>
            </View>

            <View style={styles.profileSection}>
                <View style={styles.profileMainRow}>
                    <View style={styles.avatar}>
                        <Text style={styles.avatarText}>{customer?.name?.charAt(0)}</Text>
                    </View>
                    <View style={styles.profileDetailsRow}>
                        <Text style={styles.profileName}>{customer?.name}</Text>
                        <Text style={styles.profileContact}>{customer?.contact}</Text>
                    </View>
                </View>

                <View style={styles.profileActions}>
                    <TouchableOpacity
                        style={styles.profileActionButtonCompact}
                        onPress={() => navigation.navigate('MeasurementForm', { customerId: customer?.id, customerName: customer?.name })}
                    >
                        <MaterialCommunityIcons name="tape-measure" size={20} color={COLORS.primary} />
                        <Text style={styles.iconButtonTextCompact}>{t('measurements')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={styles.profileActionButtonCompact}
                        onPress={() => navigation.navigate('AddOrder', { customerId: customer?.id, customerName: customer?.name, customerContact: customer?.contact })}
                    >
                        <MaterialCommunityIcons name="plus-circle" size={20} color={COLORS.success} />
                        <Text style={styles.iconButtonTextCompact}>{t('addOrder')}</Text>
                    </TouchableOpacity>
                </View>
            </View>

            <View style={styles.tabBar}>
                <TouchableOpacity
                    style={[styles.tab, activeTab === 'orders' && styles.activeTab]}
                    onPress={() => setActiveTab('orders')}
                >
                    <Text style={[styles.tabText, activeTab === 'orders' && styles.activeTabText]}>{t('orders')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.tab, activeTab === 'measurements' && styles.activeTab]}
                    onPress={() => setActiveTab('measurements')}
                >
                    <Text style={[styles.tabText, activeTab === 'measurements' && styles.activeTabText]}>{t('measurements')}</Text>
                </TouchableOpacity>
            </View>

            <View style={styles.listContainer}>
                {activeTab === 'orders' ? (
                    <FlatList
                        data={orders}
                        renderItem={renderOrderItem}
                        keyExtractor={(item) => item.id.toString()}
                        contentContainerStyle={styles.listContent}
                        ListEmptyComponent={<Text style={styles.emptyText}>{t('noOrders')}</Text>}
                    />
                ) : (
                    <FlatList
                        data={measurements}
                        renderItem={renderMeasurementItem}
                        keyExtractor={(item) => item.id.toString()}
                        contentContainerStyle={styles.listContent}
                        ListEmptyComponent={<Text style={styles.emptyText}>{t('noMeasurements')}</Text>}
                    />
                )}
            </View>

            {/* Partial Payment Modal */}
            <Modal visible={showModal} transparent animationType="slide">
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>{t('addPayment')}</Text>
                        <Text style={styles.customerSubText}>{customer?.name}</Text>

                        <Text style={styles.inputLabel}>{t('amount')}</Text>
                        <TextInput
                            style={styles.input}
                            placeholder={t('enterAmount')}
                            placeholderTextColor={COLORS.textLight}
                            keyboardType="numeric"
                            value={paymentAmount}
                            onChangeText={setPaymentAmount}
                        />

                        <Text style={styles.inputLabel}>{t('date')}</Text>
                        <TouchableOpacity
                            style={styles.dateSelector}
                            onPress={() => setShowDatePicker(true)}
                        >
                            <Text>{paymentDate.toLocaleDateString()}</Text>
                            <MaterialCommunityIcons name="calendar" size={20} color={COLORS.primary} />
                        </TouchableOpacity>

                        {showDatePicker && (
                            <DateTimePicker
                                value={paymentDate}
                                mode="date"
                                display="default"
                                onChange={(event, selectedDate) => {
                                    setShowDatePicker(false);
                                    if (selectedDate) setPaymentDate(selectedDate);
                                }}
                            />
                        )}

                        <View style={styles.modalActions}>
                            <TouchableOpacity
                                style={[styles.modalButton, styles.cancelButton]}
                                onPress={() => setShowModal(false)}
                            >
                                <Text style={styles.cancelButtonText}>{t('cancel')}</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.modalButton, styles.saveButton]}
                                onPress={handleSavePartial}
                            >
                                <Text style={styles.saveButtonText}>{t('save')}</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* History Modal */}
            <Modal visible={showHistoryModal} transparent animationType="fade">
                <View style={styles.modalOverlay}>
                    <View style={styles.historyModalContent}>
                        <View style={styles.historyHeader}>
                            <Text style={styles.modalTitle}>{t('paymentHistory')}</Text>
                            <TouchableOpacity onPress={() => setShowHistoryModal(false)}>
                                <MaterialCommunityIcons name="close" size={24} color={COLORS.text} />
                            </TouchableOpacity>
                        </View>

                        <Text style={styles.historyCustomer}>{customer?.name}</Text>
                        <Text style={styles.historyOrder}>#ORD{selectedOrder?.id}</Text>

                        <RNScrollView style={styles.historyList}>
                            {orderHistory.map((item, index) => (
                                <View key={item.id} style={styles.historyItem}>
                                    <View style={styles.historyInfo}>
                                        <Text style={styles.historyDate}>{item.date}</Text>
                                        <Text style={styles.historyRef}>Ref: #{item.id}</Text>
                                    </View>
                                    <Text style={styles.historyAmount}>₹{item.amount}</Text>
                                </View>
                            ))}
                            {orderHistory.length === 0 && (
                                <Text style={styles.noHistory}>{t('noHistory')}</Text>
                            )}
                        </RNScrollView>

                        <View style={styles.historySummary}>
                            <View style={styles.summaryRow}>
                                <Text>{t('total')}:</Text>
                                <Text style={styles.summaryValue}>₹{selectedOrder?.totalAmount}</Text>
                            </View>
                            <View style={styles.summaryRow}>
                                <Text>{t('paid')}:</Text>
                                <Text style={[styles.summaryValue, { color: COLORS.success }]}>₹{selectedOrder?.advanceAmount}</Text>
                            </View>
                            <View style={styles.summaryRow}>
                                <Text>{t('due')}:</Text>
                                <Text style={[styles.summaryValue, { color: COLORS.error }]}>₹{parseFloat(selectedOrder?.totalAmount || 0) - parseFloat(selectedOrder?.advanceAmount || 0)}</Text>
                            </View>
                        </View>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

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
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: COLORS.text,
    },
    profileSection: {
        padding: SPACING.md,
        backgroundColor: COLORS.surface,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
    },
    profileMainRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    profileDetailsRow: {
        marginLeft: SPACING.lg,
        flex: 1,
    },
    avatar: {
        width: 60,
        height: 60,
        borderRadius: 30,
        backgroundColor: COLORS.primary,
        justifyContent: 'center',
        alignItems: 'center',
    },
    avatarText: {
        fontSize: 24,
        fontWeight: '700',
        color: COLORS.white,
    },
    profileName: {
        fontSize: 18,
        fontWeight: '700',
        color: COLORS.text,
    },
    profileContact: {
        fontSize: 14,
        color: COLORS.textLight,
        marginTop: 2,
    },
    profileActions: {
        flexDirection: 'row',
        marginTop: SPACING.md,
        justifyContent: 'space-around',
    },
    profileActionButtonCompact: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.background,
        paddingHorizontal: SPACING.lg,
        paddingVertical: 8,
        borderRadius: BORDER_RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    iconButtonTextCompact: {
        fontSize: 12,
        color: COLORS.text,
        marginLeft: 8,
        fontWeight: '600',
    },
    tabBar: {
        flexDirection: 'row',
        backgroundColor: COLORS.surface,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
    },
    tab: {
        flex: 1,
        paddingVertical: SPACING.md,
        alignItems: 'center',
    },
    activeTab: {
        borderBottomWidth: 3,
        borderBottomColor: COLORS.primary,
    },
    tabText: {
        fontSize: 14,
        fontWeight: '600',
        color: COLORS.textLight,
    },
    activeTabText: {
        color: COLORS.primary,
    },
    listContainer: {
        flex: 1,
    },
    listContent: {
        padding: SPACING.lg,
    },
    card: {
        backgroundColor: COLORS.surface,
        borderRadius: BORDER_RADIUS.md,
        padding: SPACING.md,
        marginBottom: SPACING.md,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: SPACING.sm,
    },
    orderTitleContainer: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    orderId: {
        fontSize: 14,
        fontWeight: '700',
        color: COLORS.textLight,
    },
    cardContent: {
        marginTop: SPACING.xs,
        borderTopWidth: 1,
        borderTopColor: COLORS.border,
        paddingTop: SPACING.sm,
    },
    paymentInfoMini: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: SPACING.sm,
    },
    miniLabel: {
        fontSize: 12,
        fontWeight: '600',
        color: COLORS.textLight,
    },
    orderFooterProfile: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    orderDates: {
        flex: 1,
    },
    quickPayActions: {
        flexDirection: 'row',
    },
    miniPayButton: {
        backgroundColor: COLORS.primary,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 4,
        marginLeft: 8,
    },
    miniPayText: {
        color: COLORS.white,
        fontSize: 11,
        fontWeight: '700',
    },
    dateText: {
        fontSize: 13,
        color: COLORS.textLight,
        marginBottom: 2,
    },
    outfitTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: COLORS.text,
        textTransform: 'capitalize',
    },
    badge: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 4,
    },
    badgeText: {
        fontSize: 10,
        fontWeight: '700',
        textTransform: 'uppercase',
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
    cardInfo: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    dateSmall: {
        fontSize: 12,
        color: COLORS.textLight,
    },
    amountText: {
        fontSize: 16,
        fontWeight: '700',
        color: COLORS.primary,
    },
    measurementGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
    },
    measureItem: {
        width: '33%',
        flexDirection: 'row',
        marginBottom: 4,
    },
    measureLabel: {
        fontSize: 12,
        color: COLORS.textLight,
    },
    measureValue: {
        fontSize: 12,
        fontWeight: '600',
        color: COLORS.text,
        marginLeft: 4,
    },
    emptyText: {
        textAlign: 'center',
        marginTop: 40,
        color: COLORS.textLight,
    },
    cardHeaderActions: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    editIconSmall: {
        marginRight: SPACING.md,
        padding: 4,
    },
    // Modal Styles
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    modalContent: {
        backgroundColor: COLORS.white,
        borderTopLeftRadius: BORDER_RADIUS.lg,
        borderTopRightRadius: BORDER_RADIUS.lg,
        padding: SPACING.xl,
    },
    historyModalContent: {
        backgroundColor: COLORS.white,
        borderTopLeftRadius: BORDER_RADIUS.lg,
        borderTopRightRadius: BORDER_RADIUS.lg,
        padding: SPACING.xl,
        height: '70%',
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: COLORS.text,
        marginBottom: 4,
    },
    customerSubText: {
        fontSize: 16,
        color: COLORS.textLight,
        marginBottom: SPACING.lg,
    },
    inputLabel: {
        fontSize: 14,
        fontWeight: '600',
        color: COLORS.text,
        marginBottom: SPACING.xs,
        marginTop: SPACING.md,
    },
    input: {
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: BORDER_RADIUS.md,
        padding: SPACING.md,
        fontSize: 16,
    },
    dateSelector: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: BORDER_RADIUS.md,
        padding: SPACING.md,
    },
    modalActions: {
        flexDirection: 'row',
        marginTop: SPACING.xl,
        gap: SPACING.md,
    },
    modalButton: {
        flex: 1,
        padding: SPACING.md,
        borderRadius: BORDER_RADIUS.md,
        alignItems: 'center',
    },
    cancelButton: {
        backgroundColor: COLORS.background,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    saveButton: {
        backgroundColor: COLORS.primary,
    },
    cancelButtonText: {
        color: COLORS.text,
        fontWeight: '600',
    },
    saveButtonText: {
        color: COLORS.white,
        fontWeight: '600',
    },
    historyHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
    },
    historyCustomer: {
        fontSize: 18,
        fontWeight: '700',
        color: COLORS.primary,
    },
    historyOrder: {
        fontSize: 14,
        color: COLORS.textLight,
        marginBottom: SPACING.lg,
    },
    historyList: {
        flex: 1,
    },
    historyItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: SPACING.md,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
    },
    historyInfo: {
        flex: 1,
    },
    historyDate: {
        fontSize: 15,
        color: COLORS.text,
        fontWeight: '600',
    },
    historyRef: {
        fontSize: 12,
        color: COLORS.textLight,
    },
    historyAmount: {
        fontSize: 16,
        fontWeight: '700',
        color: COLORS.success,
    },
    noHistory: {
        textAlign: 'center',
        color: COLORS.textLight,
        marginTop: SPACING.xl,
    },
    historySummary: {
        marginTop: SPACING.lg,
        padding: SPACING.md,
        backgroundColor: COLORS.background,
        borderRadius: BORDER_RADIUS.md,
    },
    summaryRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 4,
    },
    summaryValue: {
        fontWeight: '700',
    },
});
