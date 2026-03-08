import React, { useState, useCallback } from 'react';
import {
    StyleSheet,
    Text,
    View,
    FlatList,
    TouchableOpacity,
    SafeAreaView,
    ActivityIndicator,
    Modal,
    TextInput,
    ScrollView
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, SPACING, BORDER_RADIUS, SHADOWS } from '../constants/theme';
import { getPayments, markOrderAsPaid, addPaymentRecord, getPaymentHistory } from '../utils/database';
import { useCustomAlert } from '../context/AlertContext';
import DateTimePicker from '@react-native-community/datetimepicker';

export default function PaymentScreen({ navigation }: any) {
    const { t } = useTranslation();
    const { showAlert } = useCustomAlert();
    const [payments, setPayments] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('all'); // all, paid, unpaid, partial

    // Partial Payment State
    const [showModal, setShowModal] = useState(false);
    const [selectedOrder, setSelectedOrder] = useState<any>(null);
    const [paymentAmount, setPaymentAmount] = useState('');
    const [paymentDate, setPaymentDate] = useState(new Date());
    const [showDatePicker, setShowDatePicker] = useState(false);

    // History View State
    const [showHistoryModal, setShowHistoryModal] = useState(false);
    const [orderHistory, setOrderHistory] = useState<any[]>([]);

    const loadPayments = useCallback(() => {
        setLoading(true);
        getPayments((data) => {
            setPayments(data);
            setLoading(false);
        });
    }, []);

    useFocusEffect(
        useCallback(() => {
            loadPayments();
        }, [loadPayments])
    );

    const handleMarkAsPaid = (item: any) => {
        const balance = item.totalAmount - item.advanceAmount;
        showAlert({
            title: t('markAsPaid'),
            message: `${t('confirmFullPayment')} ₹${balance} ${t('for')} ${item.customerName}?`,
            icon: 'cash-check',
            iconColor: COLORS.success,
            buttons: [
                { text: t('cancel'), style: 'cancel' },
                {
                    text: t('confirm'),
                    onPress: () => {
                        addPaymentRecord(item.id, balance, new Date().toISOString().split('T')[0]);
                        loadPayments();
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

        const balance = selectedOrder.totalAmount - selectedOrder.advanceAmount;
        if (amount > balance) {
            showAlert({ title: t('error'), message: 'Amount exceeds balance' });
            return;
        }

        addPaymentRecord(selectedOrder.id, amount, paymentDate.toISOString().split('T')[0]);
        setShowModal(false);
        loadPayments();
    };

    const viewHistory = (item: any) => {
        getPaymentHistory(item.id, (data) => {
            setOrderHistory(data);
            setSelectedOrder(item);
            setShowHistoryModal(true);
        });
    };

    const filteredPayments = payments.filter((p) => {
        if (filter === 'all') return true;
        const balance = p.totalAmount - p.advanceAmount;
        const currentStatus = balance <= 0 ? 'paid' : (p.advanceAmount > 0 ? 'partial' : 'unpaid');
        return currentStatus === filter;
    });

    const getPaymentStatusColor = (item: any) => {
        const balance = item.totalAmount - item.advanceAmount;
        if (balance <= 0) return COLORS.success;
        if (item.advanceAmount > 0) return COLORS.warning;
        return COLORS.error;
    };

    const renderPaymentItem = ({ item }: { item: any }) => {
        const balance = item.totalAmount - item.advanceAmount;
        const status = balance <= 0 ? 'paid' : (item.advanceAmount > 0 ? 'partial' : 'unpaid');

        return (
            <View style={[styles.card, SHADOWS.soft]}>
                <View style={styles.cardHeader}>
                    <TouchableOpacity onPress={() => viewHistory(item)} style={styles.customerHeader}>
                        <Text style={styles.customerName}>{item.customerName}</Text>
                        <MaterialCommunityIcons name="history" size={20} color={COLORS.primary} style={{ marginLeft: 8 }} />
                    </TouchableOpacity>
                    <View style={[styles.badge, { backgroundColor: getPaymentStatusColor(item) + '20' }]}>
                        <Text style={[styles.badgeText, { color: getPaymentStatusColor(item) }]}>
                            {t(status)}
                        </Text>
                    </View>
                </View>

                <View style={styles.paymentInfo}>
                    <View style={styles.infoRow}>
                        <Text style={styles.infoLabel}>{t('totalAmount')}:</Text>
                        <Text style={styles.infoValue}>₹{item.totalAmount}</Text>
                    </View>
                    <View style={styles.infoRow}>
                        <Text style={styles.infoLabel}>{t('advancePaid')}:</Text>
                        <Text style={styles.infoValue}>₹{item.advanceAmount}</Text>
                    </View>
                    <View style={[styles.infoRow, styles.balanceRow]}>
                        <Text style={styles.balanceLabel}>{t('balanceAmount')}:</Text>
                        <Text style={styles.balanceValue}>₹{balance}</Text>
                    </View>
                </View>

                <View style={styles.footer}>
                    <Text style={styles.orderId}>#ORD{item.id}</Text>
                    <View style={styles.actions}>
                        {balance > 0 && (
                            <>
                                <TouchableOpacity
                                    style={[styles.payButton, { backgroundColor: COLORS.warning }]}
                                    onPress={() => openPartialPayment(item)}
                                >
                                    <MaterialCommunityIcons name="cash-plus" size={16} color={COLORS.white} />
                                    <Text style={styles.payButtonText}>{t('partial')}</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={styles.payButton}
                                    onPress={() => handleMarkAsPaid(item)}
                                >
                                    <MaterialCommunityIcons name="cash-check" size={16} color={COLORS.white} />
                                    <Text style={styles.payButtonText}>{t('full')}</Text>
                                </TouchableOpacity>
                            </>
                        )}
                        <TouchableOpacity onPress={() => navigation.navigate('AddOrder', { order: item })}>
                            <Text style={styles.updateLink}>{t('edit')}</Text>
                        </TouchableOpacity>
                    </View>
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
                <Text style={styles.headerTitle}>{t('payments')}</Text>
                <View style={{ width: 24 }} />
            </View>

            <View style={styles.filterBar}>
                <TouchableOpacity
                    style={[styles.filterChip, filter === 'all' && styles.activeFilter]}
                    onPress={() => setFilter('all')}
                >
                    <Text style={[styles.filterText, filter === 'all' && styles.activeFilterText]}>{t('all')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.filterChip, filter === 'paid' && styles.activeFilter]}
                    onPress={() => setFilter('paid')}
                >
                    <Text style={[styles.filterText, filter === 'paid' && styles.activeFilterText]}>{t('paid')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.filterChip, filter === 'unpaid' && styles.activeFilter]}
                    onPress={() => setFilter('unpaid')}
                >
                    <Text style={[styles.filterText, filter === 'unpaid' && styles.activeFilterText]}>{t('unpaid')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.filterChip, filter === 'partial' && styles.activeFilter]}
                    onPress={() => setFilter('partial')}
                >
                    <Text style={[styles.filterText, filter === 'partial' && styles.activeFilterText]}>{t('partial')}</Text>
                </TouchableOpacity>
            </View>

            <View style={styles.statsOverview}>
                <View style={[styles.statBox, { backgroundColor: COLORS.success + '10', borderColor: COLORS.success + '30' }]}>
                    <Text style={[styles.statLabel, { color: COLORS.success }]}>{t('totalDues')}</Text>
                    <Text style={[styles.statValue, { color: COLORS.success }]}>₹{payments.reduce((acc, curr) => acc + (curr.totalAmount - curr.advanceAmount), 0)}</Text>
                </View>
            </View>

            {loading ? (
                <View style={styles.loader}>
                    <ActivityIndicator size="large" color={COLORS.primary} />
                </View>
            ) : (
                <FlatList
                    data={filteredPayments}
                    renderItem={renderPaymentItem}
                    keyExtractor={(item) => item.id.toString()}
                    contentContainerStyle={styles.listContent}
                    ListEmptyComponent={<Text style={styles.emptyText}>{t('noOrders')}</Text>}
                />
            )}

            {/* Partial Payment Modal */}
            <Modal visible={showModal} transparent animationType="slide">
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>{t('addPayment')}</Text>
                        <Text style={styles.customerSubText}>{selectedOrder?.customerName}</Text>

                        <Text style={styles.inputLabel}>{t('amount')}</Text>
                        <TextInput
                            style={styles.modalInput}
                            placeholder={t('enterAmount')}
                            placeholderTextColor={COLORS.textLight}
                            keyboardType="numeric"
                            value={paymentAmount}
                            onChangeText={setPaymentAmount}
                            autoFocus
                        />

                        <Text style={styles.inputLabel}>{t('date')}</Text>
                        <TouchableOpacity style={styles.modalInput} onPress={() => setShowDatePicker(true)}>
                            <Text>{paymentDate.toLocaleDateString()}</Text>
                        </TouchableOpacity>

                        {showDatePicker && (
                            <DateTimePicker
                                value={paymentDate}
                                mode="date"
                                onChange={(e, d) => {
                                    setShowDatePicker(false);
                                    if (d) setPaymentDate(d);
                                }}
                            />
                        )}

                        <View style={styles.modalActions}>
                            <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowModal(false)}>
                                <Text style={styles.cancelBtnText}>{t('cancel')}</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.saveBtn} onPress={handleSavePartial}>
                                <Text style={styles.saveBtnText}>{t('save')}</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Payment History Modal */}
            <Modal visible={showHistoryModal} transparent animationType="fade">
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { maxHeight: '80%' }]}>
                        <Text style={styles.modalTitle}>{t('paymentHistory')}</Text>
                        <Text style={styles.customerSubText}>{selectedOrder?.customerName}</Text>

                        <ScrollView style={styles.historyList}>
                            {orderHistory.map(h => (
                                <View key={h.id} style={styles.historyRow}>
                                    <View>
                                        <Text style={styles.historyDate}>{h.date}</Text>
                                        <Text style={styles.historyRef}>#REF-{h.id}</Text>
                                    </View>
                                    <Text style={styles.historyAmount}>₹{h.amount}</Text>
                                </View>
                            ))}
                            {orderHistory.length === 0 && <Text style={styles.emptyText}>{t('noPayments')}</Text>}
                        </ScrollView>

                        <TouchableOpacity style={styles.closeBtn} onPress={() => setShowHistoryModal(false)}>
                            <Text style={styles.closeBtnText}>{t('close')}</Text>
                        </TouchableOpacity>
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
    filterBar: {
        flexDirection: 'row',
        paddingHorizontal: SPACING.lg,
        paddingVertical: SPACING.md,
        backgroundColor: COLORS.surface,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
    },
    filterChip: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: BORDER_RADIUS.round,
        borderWidth: 1,
        borderColor: COLORS.border,
        marginRight: 8,
    },
    activeFilter: {
        backgroundColor: COLORS.primary,
        borderColor: COLORS.primary,
    },
    filterText: {
        fontSize: 12,
        fontWeight: '600',
        color: COLORS.textLight,
    },
    activeFilterText: {
        color: COLORS.white,
    },
    statsOverview: {
        padding: SPACING.lg,
        backgroundColor: COLORS.surface,
        marginBottom: SPACING.md,
    },
    statBox: {
        padding: SPACING.md,
        borderRadius: BORDER_RADIUS.md,
        alignItems: 'center',
        borderWidth: 1,
    },
    statLabel: {
        fontSize: 12,
        fontWeight: '600',
    },
    statValue: {
        fontSize: 24,
        fontWeight: '700',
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
        marginBottom: SPACING.md,
    },
    customerHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    customerName: {
        fontSize: 18,
        fontWeight: '700',
        color: COLORS.text,
    },
    badge: {
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 6,
    },
    badgeText: {
        fontSize: 12,
        fontWeight: '700',
    },
    paymentInfo: {
        marginBottom: SPACING.md,
    },
    infoRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 4,
    },
    infoLabel: {
        fontSize: 14,
        color: COLORS.textLight,
    },
    infoValue: {
        fontSize: 14,
        fontWeight: '600',
        color: COLORS.text,
    },
    balanceRow: {
        marginTop: 8,
        paddingTop: 8,
        borderTopWidth: 1,
        borderTopColor: COLORS.border,
    },
    balanceLabel: {
        fontSize: 14,
        fontWeight: '700',
        color: COLORS.text,
    },
    balanceValue: {
        fontSize: 16,
        fontWeight: '800',
        color: COLORS.error,
    },
    footer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingTop: 8,
    },
    orderId: {
        fontSize: 12,
        fontWeight: '600',
        color: COLORS.textLight,
    },
    actions: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    payButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.success,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: BORDER_RADIUS.sm,
        marginRight: 8,
    },
    payButtonText: {
        color: COLORS.white,
        fontSize: 10,
        fontWeight: '700',
        marginLeft: 4,
    },
    updateLink: {
        fontSize: 14,
        fontWeight: '700',
        color: COLORS.primary,
    },
    loader: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    emptyText: {
        textAlign: 'center',
        marginVertical: 20,
        color: COLORS.textLight,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        padding: SPACING.lg,
    },
    modalContent: {
        backgroundColor: COLORS.surface,
        borderRadius: BORDER_RADIUS.lg,
        padding: SPACING.lg,
        ...SHADOWS.medium,
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: '800',
        color: COLORS.text,
        textAlign: 'center',
    },
    customerSubText: {
        textAlign: 'center',
        color: COLORS.primary,
        fontWeight: '700',
        marginBottom: SPACING.lg,
    },
    inputLabel: {
        fontSize: 12,
        fontWeight: '700',
        color: COLORS.textLight,
        marginBottom: 4,
    },
    modalInput: {
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: BORDER_RADIUS.sm,
        padding: SPACING.md,
        marginBottom: SPACING.md,
        fontSize: 16,
        color: COLORS.text,
    },
    modalActions: {
        flexDirection: 'row',
        marginTop: SPACING.md,
    },
    cancelBtn: {
        flex: 1,
        paddingVertical: 12,
        alignItems: 'center',
    },
    cancelBtnText: {
        fontWeight: '700',
        color: COLORS.textLight,
    },
    saveBtn: {
        flex: 1,
        backgroundColor: COLORS.primary,
        paddingVertical: 12,
        borderRadius: BORDER_RADIUS.sm,
        alignItems: 'center',
    },
    saveBtnText: {
        color: COLORS.white,
        fontWeight: '800',
    },
    historyList: {
        marginVertical: SPACING.md,
    },
    historyRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
    },
    historyDate: {
        fontSize: 14,
        fontWeight: '700',
        color: COLORS.text,
    },
    historyRef: {
        fontSize: 10,
        color: COLORS.textLight,
    },
    historyAmount: {
        fontSize: 16,
        fontWeight: '800',
        color: COLORS.success,
    },
    closeBtn: {
        marginTop: SPACING.md,
        alignItems: 'center',
        padding: SPACING.md,
    },
    closeBtnText: {
        color: COLORS.primary,
        fontWeight: '800',
    }
});
