import * as React from 'react';
import { useState, useEffect, useCallback, useMemo } from 'react';
import {
    StyleSheet,
    Text,
    View,
    TextInput,
    TouchableOpacity,
    ScrollView,
    SafeAreaView,
    Platform,
    LayoutAnimation
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useTranslation } from 'react-i18next';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, SPACING, BORDER_RADIUS, SHADOWS } from '../constants/theme';
import { createOrder, updateOrder, getCustomers, getOrderItems, getSetting } from '../utils/database';
import { sendWhatsAppBill } from '../utils/whatsapp';
import { useCustomAlert } from '../context/AlertContext';
import { scheduleDeliveryNotification, requestNotificationPermissions } from '../services/NotificationService';

const CATEGORIES = [
    { id: 'dress', key: 'dress', icon: 'tshirt-crew' },
    { id: 'blouse', key: 'blouse', icon: 'human-female' },
    { id: 'astar', key: 'astarItem', icon: 'layers' },
    { id: 'other', key: 'other', icon: 'plus-box' }
];

const PREDEFINED_ITEMS: { [key: string]: { nameKey: string; defaultPrice: number }[] } = {
    'dress': [
        { nameKey: 'sadoDress', defaultPrice: 180 },
        { nameKey: 'fullAstar', defaultPrice: 230 },
        { nameKey: 'salwar', defaultPrice: 50 },
        { nameKey: 'plazzo', defaultPrice: 70 },
        { nameKey: 'pant', defaultPrice: 100 },
        { nameKey: 'top', defaultPrice: 130 },
        { nameKey: 'topAstar', defaultPrice: 180 },
    ],
    'blouse': [
        { nameKey: 'astarBlouse', defaultPrice: 150 },
        { nameKey: 'sadoBlouse', defaultPrice: 70 },
        { nameKey: 'patternBlouse', defaultPrice: 180 },
        { nameKey: 'patternBlouse', defaultPrice: 200 },
        { nameKey: 'patternBlouse', defaultPrice: 230 },
        { nameKey: 'padBlouse', defaultPrice: 350 },
    ],
    'astar': [
        { nameKey: 'astarItem', defaultPrice: 30 },
        { nameKey: 'astarItem', defaultPrice: 35 },
        { nameKey: 'astarItem', defaultPrice: 40 },
        { nameKey: 'piece', defaultPrice: 50 },
    ],
    'other': [
        { nameKey: 'sareeFall', defaultPrice: 40 },
        { nameKey: 'sareeBiding', defaultPrice: 10 },
        { nameKey: 'bay', defaultPrice: 40 },
        { nameKey: 'lace', defaultPrice: 10 },
        { nameKey: 'lace', defaultPrice: 20 },
        { nameKey: 'kapad', defaultPrice: 10 },
        { nameKey: 'kapad', defaultPrice: 20 },
        { nameKey: 'chaniyo', defaultPrice: 200 },
        { nameKey: 'chaniyo', defaultPrice: 250 },
        { nameKey: 'latkan', defaultPrice: 40 },
        { nameKey: 'latkan', defaultPrice: 45 },
    ]
};

// Memoized Item Row for better performance
const ItemRow = React.memo(({ item, index, onUpdate, t }: any) => {
    const amt = parseFloat(item.price || '0') * item.quantity;
    const hasQty = item.quantity > 0;

    return (
        <View style={[styles.itemRow, hasQty && styles.itemRowActive]}>
            <View style={styles.itemNameCol}>
                <TextInput
                    style={[styles.itemNameInput, hasQty && styles.activeText]}
                    value={item.isPredefined ? t(item.nameKey) : item.itemName}
                    onChangeText={(val) => onUpdate(index, 'itemName', val)}
                    editable={!item.isPredefined}
                />
            </View>
            <View style={styles.priceCol}>
                <View style={styles.priceInputWrapper}>
                    <Text style={styles.currencySymbol}>₹</Text>
                    <TextInput
                        style={styles.priceInput}
                        value={item.price}
                        keyboardType="numeric"
                        onChangeText={(val) => onUpdate(index, 'price', val)}
                    />
                </View>
            </View>
            <View style={styles.qtyCol}>
                <View style={styles.qtyContainer}>
                    <TouchableOpacity
                        onPress={() => onUpdate(index, 'quantity', Math.max(0, item.quantity - 1))}
                        style={styles.qtyBtn}
                    >
                        <MaterialCommunityIcons name="minus" size={20} color={COLORS.primary} />
                    </TouchableOpacity>
                    <Text style={[styles.qtyText, hasQty && styles.activeQtyText]}>{item.quantity || 0}</Text>
                    <TouchableOpacity
                        onPress={() => onUpdate(index, 'quantity', item.quantity + 1)}
                        style={styles.qtyBtn}
                    >
                        <MaterialCommunityIcons name="plus" size={20} color={COLORS.primary} />
                    </TouchableOpacity>
                </View>
            </View>
            <View style={styles.amtCol}>
                <Text style={[styles.amtText, hasQty && styles.activeText]}>₹{amt}</Text>
            </View>
        </View>
    );
});

export default function AddOrderScreen({ route, navigation }: any) {
    const { t, i18n } = useTranslation();
    const { showAlert } = useCustomAlert();
    const editData = route.params?.order || null;
    const { customerId: initialCustomerId, customerName: initialCustomerName, customerContact: initialContact } = route.params || {};

    const [customerId, setCustomerId] = useState(editData?.customerId || initialCustomerId || '');
    const [customerName, setCustomerName] = useState(editData?.customerName || initialCustomerName || '');
    const [customerContact, setCustomerContact] = useState(editData?.customerContact || initialContact || '');
    const [paymentType, setPaymentType] = useState<any>(editData?.paymentType || 'baki'); // baki or jama
    const [showNotes, setShowNotes] = useState(!!editData?.notes);
    const [notes, setNotes] = useState(editData?.notes || '');
    const [dueDate, setDueDate] = useState(editData?.deliveryDate || new Date().toISOString().split('T')[0]);
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [date, setDate] = useState(editData?.deliveryDate ? new Date(editData.deliveryDate) : new Date());

    const [customers, setCustomers] = useState<any[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [orderItems, setOrderItems] = useState<any[]>([]);
    const [expandedCategories, setExpandedCategories] = useState<string[]>([]);

    // Initialize items - Wrapped in setTimeout to allow transition to finish
    // Initialize items
    useEffect(() => {
        const initTask = setTimeout(() => {
            getSetting('global_items', (dynamicItems: any) => {
                const lang = i18n.language === 'en' ? 'en' : 'gu';

                const getItemName = (preItem: any) => {
                    if (preItem.isDynamic) {
                        return preItem.name[lang] || preItem.name['en'] || preItem.nameKey;
                    }
                    return t(preItem.nameKey);
                };

                // Use dynamic items if available, otherwise fallback to hardcoded
                let sourceItems: any = {};
                if (dynamicItems && dynamicItems.length > 0) {
                    dynamicItems.forEach((item: any) => {
                        const cat = item.category.toLowerCase();
                        if (!sourceItems[cat]) sourceItems[cat] = [];
                        sourceItems[cat].push({
                            id: item.id,
                            nameKey: item.id,
                            defaultPrice: item.price,
                            isDynamic: true,
                            name: item.name
                        });
                    });
                } else {
                    sourceItems = PREDEFINED_ITEMS;
                }

                if (editData?.id) {
                    getOrderItems(editData.id, (items: any[]) => {
                        const fullList: any[] = [];
                        Object.keys(sourceItems).forEach(catId => {
                            const catKey = CATEGORIES.find(c => c.id === catId)?.key || catId;
                            sourceItems[catId].forEach((preItem: any) => {
                                const dbItem = items.find((i: any) =>
                                    (i.itemNameKey && i.itemNameKey === (preItem.id || preItem.nameKey)) ||
                                    (i.itemName === getItemName(preItem))
                                );

                                fullList.push({
                                    category: catKey,
                                    nameKey: preItem.id || preItem.nameKey,
                                    itemName: getItemName(preItem),
                                    price: dbItem ? dbItem.price.toString() : preItem.defaultPrice.toString(),
                                    quantity: dbItem ? dbItem.quantity : 0,
                                    isPredefined: true
                                });
                            });
                        });

                        items.forEach((item: any) => {
                            const isPre = fullList.some(p =>
                                (item.itemNameKey && p.nameKey === item.itemNameKey) ||
                                (p.itemName === item.itemName && p.category === (item.categoryKey || item.category))
                            );
                            if (!isPre) {
                                fullList.push({
                                    category: item.categoryKey || 'other',
                                    itemName: item.itemName,
                                    price: item.price.toString(),
                                    quantity: item.quantity,
                                    isPredefined: false
                                });
                            }
                        });
                        setOrderItems(fullList);
                    });
                } else {
                    const initialList: any[] = [];
                    Object.keys(sourceItems).forEach(catId => {
                        const catKey = CATEGORIES.find(c => c.id === catId)?.key || catId;
                        sourceItems[catId].forEach((preItem: any) => {
                            initialList.push({
                                category: catKey,
                                nameKey: preItem.id || preItem.nameKey,
                                itemName: getItemName(preItem),
                                price: preItem.defaultPrice.toString(),
                                quantity: 0,
                                isPredefined: true
                            });
                        });
                    });
                    setOrderItems(initialList);
                }
            });
        }, 0);
        return () => clearTimeout(initTask);
    }, [editData, t, i18n.language]);

    useEffect(() => {
        getCustomers((data: any[]) => setCustomers(data));
        requestNotificationPermissions();
    }, []);

    const filteredCustomers = useMemo(() => {
        return customers.filter(c =>
            c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            c.contact.includes(searchQuery)
        ).slice(0, 10);
    }, [customers, searchQuery]);

    const updateItem = useCallback((index: number, field: string, value: any) => {
        setOrderItems(prev => {
            const newList = [...prev];
            newList[index] = { ...newList[index], [field]: value };
            return newList;
        });
    }, []);

    const totalAmount = useMemo(() => {
        return orderItems.reduce((sum, item) => sum + (parseFloat(item.price || '0') * item.quantity), 0);
    }, [orderItems]);

    const handleSave = useCallback(() => {
        if (!customerId || !customerName) {
            showAlert({
                title: t('error'),
                message: t('selectCustomer'),
                icon: 'alert-circle',
                iconColor: COLORS.error
            });
            return;
        }

        const activeItems = orderItems.filter(item => item.quantity > 0).map(item => ({
            ...item,
            category: t(item.category),
            categoryKey: item.category,
            itemName: item.isPredefined ? t(item.nameKey) : item.itemName,
            itemNameKey: item.isPredefined ? item.nameKey : null
        }));

        if (activeItems.length === 0) {
            showAlert({
                title: t('error'),
                message: 'Please add at least one item',
                icon: 'alert-circle',
                iconColor: COLORS.error
            });
            return;
        }

        let advanceAmount = paymentType === 'jama' ? totalAmount : (editData ? parseFloat(editData.advanceAmount || 0) : 0);
        const paymentStatus = (advanceAmount >= totalAmount) ? 'paid' : (advanceAmount > 0 ? 'partial' : 'unpaid');

        const onSaveSuccess = (orderId: number) => {
            // Schedule Notification
            scheduleDeliveryNotification(orderId, customerName, dueDate);

            showAlert({
                title: 'Success',
                message: 'Order saved successfully!',
                icon: 'check-circle',
                iconColor: COLORS.success,
                buttons: [
                    {
                        text: 'WhatsApp',
                        onPress: () => {
                            const orderData = {
                                id: orderId,
                                totalAmount,
                                advanceAmount,
                                balanceAmount: totalAmount - advanceAmount,
                                dueDate,
                                orderDate: new Date().toISOString(),
                                paymentType,
                                items: activeItems
                            };
                            sendWhatsAppBill(customerName, customerContact, orderData);
                            navigation.navigate('Home');
                        }
                    },
                    {
                        text: 'OK',
                        onPress: () => navigation.navigate('Home')
                    }
                ]
            });
        };

        if (editData?.id) {
            updateOrder(
                editData.id,
                totalAmount,
                advanceAmount,
                dueDate,
                editData.status,
                paymentStatus,
                notes,
                paymentType,
                activeItems
            );
            onSaveSuccess(editData.id);
        } else {
            const result = createOrder(
                customerId,
                totalAmount,
                advanceAmount,
                dueDate,
                'pending',
                paymentStatus,
                notes,
                paymentType,
                activeItems
            );
            onSaveSuccess(result.lastInsertRowId);
        }
    }, [customerId, customerName, orderItems, totalAmount, paymentType, dueDate, notes, editData, navigation, showAlert, t, customerContact]);

    const onDateChange = useCallback((event: any, selectedDate?: Date) => {
        const currentDate = selectedDate || date;
        setShowDatePicker(Platform.OS === 'ios');
        if (event.type === 'set' || Platform.OS === 'ios') {
            setDate(currentDate);
            setDueDate(currentDate.toISOString().split('T')[0]);
        }
    }, [date]);

    const toggleCategory = useCallback((catId: string) => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setExpandedCategories(prev =>
            prev.includes(catId)
                ? prev.filter(c => c !== catId)
                : [...prev, catId]
        );
    }, []);

    const groupedItems = useMemo(() => {
        const groups: { [key: string]: any[] } = {};
        CATEGORIES.forEach(cat => {
            groups[cat.key] = orderItems.filter(i => i.category === cat.key);
        });
        return groups;
    }, [orderItems]);

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.text} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>{editData ? t('editOrder') : t('addOrder')}</Text>
                <View style={{ width: 24 }} />
            </View>

            <ScrollView style={styles.scrollView} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                <View style={styles.topSection}>
                    <View style={styles.card}>
                        <View style={styles.fieldGroup}>
                            <Text style={styles.fieldLabel}>{t('selectCustomer')}</Text>
                            {customerId ? (
                                <View style={styles.selectedCustomerBox}>
                                    <View style={styles.customerInfo}>
                                        <MaterialCommunityIcons name="account-check" size={24} color={COLORS.primary} />
                                        <View style={styles.customerTextContainer}>
                                            <Text style={styles.customerNameText}>{customerName}</Text>
                                            <Text style={styles.customerContactText}>{customerContact}</Text>
                                        </View>
                                    </View>
                                    {!editData && (
                                        <TouchableOpacity style={styles.removeBtn} onPress={() => {
                                            setCustomerId('');
                                            setCustomerName('');
                                            setCustomerContact('');
                                        }}>
                                            <MaterialCommunityIcons name="close" size={20} color={COLORS.error} />
                                        </TouchableOpacity>
                                    )}
                                </View>
                            ) : (
                                <View>
                                    <View style={styles.searchContainer}>
                                        <MaterialCommunityIcons name="magnify" size={20} color={COLORS.textLight} />
                                        <TextInput
                                            placeholder={t('search')}
                                            placeholderTextColor={COLORS.textLight}
                                            style={styles.searchTextInput}
                                            value={searchQuery}
                                            onChangeText={setSearchQuery}
                                        />
                                    </View>
                                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.customerSuggestions}>
                                        {filteredCustomers.map((c) => (
                                            <TouchableOpacity
                                                key={c.id}
                                                style={styles.suggestionItem}
                                                onPress={() => {
                                                    setCustomerId(c.id);
                                                    setCustomerName(c.name);
                                                    setCustomerContact(c.contact);
                                                }}
                                            >
                                                <Text style={styles.suggestionText}>{c.name}</Text>
                                            </TouchableOpacity>
                                        ))}
                                    </ScrollView>
                                </View>
                            )}
                        </View>

                        <View style={styles.fieldGroup}>
                            <Text style={styles.fieldLabel}>{t('deliveryDate')}</Text>
                            <TouchableOpacity
                                style={styles.datePickerBtn}
                                onPress={() => setShowDatePicker(true)}
                            >
                                <MaterialCommunityIcons name="calendar-clock" size={22} color={COLORS.primary} />
                                <Text style={styles.datePickerText}>{dueDate}</Text>
                                <MaterialCommunityIcons name="chevron-down" size={20} color={COLORS.textLight} />
                            </TouchableOpacity>
                        </View>

                        {showDatePicker && (
                            <DateTimePicker
                                value={date}
                                mode="date"
                                display="default"
                                onChange={onDateChange}
                                minimumDate={new Date()}
                            />
                        )}

                        <View style={styles.paymentSelection}>
                            <Text style={styles.fieldLabel}>{t('paymentType')}</Text>
                            <View style={styles.radioRow}>
                                <TouchableOpacity
                                    style={[styles.radioButton, paymentType === 'baki' && styles.radioButtonActive]}
                                    onPress={() => setPaymentType('baki')}
                                >
                                    <MaterialCommunityIcons
                                        name={paymentType === 'baki' ? 'checkbox-marked-circle' : 'circle-outline'}
                                        size={22}
                                        color={paymentType === 'baki' ? COLORS.primary : COLORS.textLight}
                                    />
                                    <Text style={[styles.radioLabel, paymentType === 'baki' && styles.radioLabelActive]}>{t('baki')}</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[styles.radioButton, paymentType === 'jama' && styles.radioButtonActive]}
                                    onPress={() => setPaymentType('jama')}
                                >
                                    <MaterialCommunityIcons
                                        name={paymentType === 'jama' ? 'checkbox-marked-circle' : 'circle-outline'}
                                        size={22}
                                        color={paymentType === 'jama' ? COLORS.primary : COLORS.textLight}
                                    />
                                    <Text style={[styles.radioLabel, paymentType === 'jama' && styles.radioLabelActive]}>{t('jama')}</Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={[styles.notesToggle, showNotes && styles.notesToggleActive]}
                                    onPress={() => setShowNotes(!showNotes)}
                                >
                                    <MaterialCommunityIcons name="note-text-outline" size={20} color={showNotes ? COLORS.white : COLORS.primary} />
                                </TouchableOpacity>
                            </View>
                        </View>

                        {showNotes && (
                            <TextInput
                                style={styles.textArea}
                                placeholder={t('notesPlaceholder')}
                                placeholderTextColor={COLORS.textLight}
                                multiline
                                numberOfLines={3}
                                value={notes}
                                onChangeText={setNotes}
                            />
                        )}
                    </View>
                </View>

                {/* Table Header - Modern Look */}
                <View style={styles.listHeader}>
                    <View style={styles.itemNameCol}>
                        <View style={styles.headerLabelWrapper}>
                            <MaterialCommunityIcons name="tag-outline" size={14} color={COLORS.white} style={{ marginRight: 4 }} />
                            <Text style={styles.listHeaderCol}>{t('itemName')}</Text>
                        </View>
                    </View>
                    <View style={styles.priceCol}>
                        <View style={styles.headerLabelWrapper}>
                            <MaterialCommunityIcons name="currency-inr" size={14} color={COLORS.white} style={{ marginRight: 2 }} />
                            <Text style={styles.listHeaderCol}>{t('price')}</Text>
                        </View>
                    </View>
                    <View style={styles.qtyColHeader}>
                        <View style={styles.headerLabelWrapper}>
                            <MaterialCommunityIcons name="plus-box-outline" size={14} color={COLORS.white} style={{ marginRight: 4 }} />
                            <Text style={styles.listHeaderCol}>{t('qty')}</Text>
                        </View>
                    </View>
                    <View style={styles.amtCol}>
                        <View style={styles.headerLabelWrapper}>
                            <MaterialCommunityIcons name="calculator-variant-outline" size={14} color={COLORS.white} style={{ marginRight: 4 }} />
                            <Text style={styles.listHeaderCol}>{t('amt')}</Text>
                        </View>
                    </View>
                </View>

                {/* Categories and Items */}
                <View style={styles.itemsWrapper}>
                    {CATEGORIES.map(cat => {
                        const itemsInCat = groupedItems[cat.key] || [];
                        const isExpanded = expandedCategories.includes(cat.key);
                        const activeCount = itemsInCat.filter(i => i.quantity > 0).length;

                        if (itemsInCat.length === 0) return null;

                        return (
                            <View key={cat.id} style={styles.catCard}>
                                <TouchableOpacity
                                    style={[styles.catHeader, isExpanded && styles.catHeaderActive]}
                                    onPress={() => toggleCategory(cat.key)}
                                    activeOpacity={0.7}
                                >
                                    <View style={styles.catTitleContainer}>
                                        <View style={[styles.catIconBox, isExpanded && styles.catIconBoxActive]}>
                                            <MaterialCommunityIcons
                                                name={cat.icon as any}
                                                size={20}
                                                color={isExpanded ? COLORS.white : COLORS.primary}
                                            />
                                        </View>
                                        <Text style={[styles.catTitle, isExpanded && styles.catTitleActive]}>{t(cat.key)}</Text>
                                        {activeCount > 0 && (
                                            <View style={styles.countBadge}>
                                                <Text style={styles.countBadgeText}>{activeCount}</Text>
                                            </View>
                                        )}
                                    </View>
                                    <MaterialCommunityIcons
                                        name={isExpanded ? "chevron-up" : "chevron-down"}
                                        size={24}
                                        color={isExpanded ? COLORS.primary : COLORS.textLight}
                                    />
                                </TouchableOpacity>

                                {isExpanded && (
                                    <View style={styles.catContent}>
                                        {itemsInCat.map((item) => {
                                            const globalIndex = orderItems.findIndex(i => i === item);
                                            return (
                                                <ItemRow
                                                    key={`${item.category}-${item.nameKey || item.itemName}-${globalIndex}`}
                                                    item={item}
                                                    index={globalIndex}
                                                    onUpdate={updateItem}
                                                    t={t}
                                                />
                                            );
                                        })}
                                    </View>
                                )}
                            </View>
                        );
                    })}
                </View>
                <View style={{ height: 160 }} />
            </ScrollView>

            <View style={styles.footer}>
                <View style={styles.totalBox}>
                    <Text style={styles.totalLabel}>{t('total')}</Text>
                    <Text style={styles.totalAmount}>₹{totalAmount}</Text>
                </View>
                <TouchableOpacity style={styles.saveActionButton} onPress={handleSave}>
                    <MaterialCommunityIcons name="content-save-check" size={24} color={COLORS.white} style={{ marginRight: 8 }} />
                    <Text style={styles.saveActionText}>{t('savePrint')}</Text>
                </TouchableOpacity>
            </View>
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
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: COLORS.text,
    },
    scrollView: {
        flex: 1,
    },
    topSection: {
        padding: SPACING.md,
    },
    card: {
        backgroundColor: COLORS.surface,
        borderRadius: BORDER_RADIUS.md,
        padding: SPACING.md,
        ...SHADOWS.soft,
    },
    fieldGroup: {
        marginBottom: SPACING.md,
    },
    fieldLabel: {
        fontSize: 13,
        fontWeight: '600',
        color: COLORS.textLight,
        marginBottom: 8,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    selectedCustomerBox: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: SPACING.sm,
        backgroundColor: '#F3E5F5',
        borderRadius: BORDER_RADIUS.sm,
        borderWidth: 1,
        borderColor: '#E1BEE7',
    },
    customerInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    customerTextContainer: {
        marginLeft: 12,
    },
    customerNameText: {
        fontSize: 16,
        fontWeight: 'bold',
        color: COLORS.primary,
    },
    customerContactText: {
        fontSize: 13,
        color: COLORS.textLight,
        marginTop: 2,
    },
    removeBtn: {
        padding: 8,
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.background,
        borderRadius: BORDER_RADIUS.sm,
        paddingHorizontal: 12,
        height: 48,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    searchTextInput: {
        flex: 1,
        marginLeft: 8,
        fontSize: 15,
        color: COLORS.text,
    },
    customerSuggestions: {
        marginTop: 10,
    },
    suggestionItem: {
        backgroundColor: '#F5F5F5',
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: BORDER_RADIUS.round,
        marginRight: 8,
        borderWidth: 1,
        borderColor: '#E0E0E0',
    },
    suggestionText: {
        fontSize: 13,
        color: COLORS.text,
        fontWeight: '500',
    },
    datePickerBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.background,
        borderRadius: BORDER_RADIUS.sm,
        paddingHorizontal: 16,
        height: 48,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    datePickerText: {
        flex: 1,
        fontSize: 16,
        marginLeft: 12,
        color: COLORS.text,
        fontWeight: '500',
    },
    paymentSelection: {
        marginTop: 4,
    },
    radioRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    radioButton: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: BORDER_RADIUS.sm,
        backgroundColor: COLORS.background,
        marginRight: 10,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    radioButtonActive: {
        backgroundColor: '#F3E5F5',
        borderColor: COLORS.primary,
    },
    radioLabel: {
        fontSize: 14,
        marginLeft: 6,
        color: COLORS.textLight,
        fontWeight: '600',
    },
    radioLabelActive: {
        color: COLORS.primary,
    },
    notesToggle: {
        width: 40,
        height: 40,
        borderRadius: BORDER_RADIUS.sm,
        backgroundColor: COLORS.background,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: COLORS.border,
        marginLeft: 'auto',
    },
    notesToggleActive: {
        backgroundColor: COLORS.primary,
        borderColor: COLORS.primary,
    },
    textArea: {
        marginTop: 12,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: BORDER_RADIUS.sm,
        padding: 12,
        height: 80,
        backgroundColor: COLORS.background,
        textAlignVertical: 'top',
        fontSize: 14,
    },
    listHeader: {
        flexDirection: 'row',
        backgroundColor: '#4527A0', // Deep Indigo-Purple
        paddingVertical: 12,
        paddingHorizontal: SPACING.md,
        marginHorizontal: SPACING.md,
        marginTop: SPACING.md,
        borderTopLeftRadius: BORDER_RADIUS.md,
        borderTopRightRadius: BORDER_RADIUS.md,
        ...SHADOWS.soft,
    },
    headerLabelWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
    },
    listHeaderCol: {
        color: COLORS.white,
        fontWeight: 'bold',
        fontSize: 11,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    itemsWrapper: {
        paddingHorizontal: SPACING.md,
        marginTop: SPACING.md,
    },
    catCard: {
        backgroundColor: COLORS.surface,
        borderRadius: BORDER_RADIUS.md,
        overflow: 'hidden',
        marginBottom: 12,
        ...SHADOWS.soft,
    },
    catHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: SPACING.md,
        backgroundColor: COLORS.surface,
    },
    catHeaderActive: {
        borderBottomWidth: 1,
        borderBottomColor: '#F5F5F5',
    },
    catTitleContainer: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    catIconBox: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: '#F3E5F5',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    catIconBoxActive: {
        backgroundColor: COLORS.primary,
    },
    catTitle: {
        fontSize: 17,
        fontWeight: 'bold',
        color: COLORS.text,
    },
    catTitleActive: {
        color: COLORS.primary,
    },
    countBadge: {
        backgroundColor: COLORS.secondary,
        borderRadius: 10,
        minWidth: 20,
        height: 20,
        justifyContent: 'center',
        alignItems: 'center',
        marginLeft: 10,
        paddingHorizontal: 6,
    },
    countBadgeText: {
        color: COLORS.white,
        fontSize: 11,
        fontWeight: 'bold',
    },
    catContent: {
        backgroundColor: COLORS.white,
    },
    itemRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: SPACING.md,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#FAFAFA',
    },
    itemRowActive: {
        backgroundColor: '#FFF8E1',
    },
    itemNameCol: {
        flex: 3,
    },
    itemNameInput: {
        fontSize: 15,
        color: COLORS.text,
        fontWeight: '500',
    },
    activeText: {
        fontWeight: 'bold',
        color: COLORS.primary,
    },
    priceCol: {
        flex: 1.8,
        alignItems: 'center',
    },
    priceInputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        borderBottomWidth: 1,
        borderBottomColor: '#E0E0E0',
        paddingBottom: 2,
    },
    currencySymbol: {
        fontSize: 14,
        color: COLORS.textLight,
        marginRight: 2,
    },
    priceInput: {
        fontSize: 15,
        textAlign: 'center',
        color: COLORS.text,
        width: 40,
        padding: 0,
    },
    qtyCol: {
        flex: 2.2,
        alignItems: 'center',
    },
    qtyColHeader: {
        flex: 2.2,
        alignItems: 'center',
    },
    qtyContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F5F5F5',
        borderRadius: 20,
        padding: 2,
    },
    qtyBtn: {
        width: 25,
        height: 25,
        borderRadius: 13,
        backgroundColor: COLORS.white,
        justifyContent: 'center',
        alignItems: 'center',
        ...SHADOWS.soft,
    },
    qtyText: {
        fontSize: 14,
        fontWeight: 'bold',
        marginHorizontal: 6,
        minWidth: 16,
        textAlign: 'center',
        color: COLORS.text,
    },
    activeQtyText: {
        color: COLORS.primary,
    },
    amtCol: {
        flex: 1.5,
        alignItems: 'flex-end',
    },
    amtText: {
        fontSize: 15,
        fontWeight: '600',
        color: COLORS.textLight,
    },
    footer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: COLORS.white,
        padding: SPACING.md,
        flexDirection: 'row',
        alignItems: 'center',
        borderTopWidth: 1,
        borderTopColor: COLORS.border,
        ...SHADOWS.medium,
    },
    totalBox: {
        flex: 1.2,
    },
    totalLabel: {
        fontSize: 12,
        color: COLORS.textLight,
        textTransform: 'uppercase',
    },
    totalAmount: {
        fontSize: 22,
        fontWeight: 'bold',
        color: COLORS.primary,
    },
    saveActionButton: {
        flex: 2,
        backgroundColor: COLORS.primary,
        borderRadius: BORDER_RADIUS.md,
        height: 54,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        ...SHADOWS.medium,
    },
    saveActionText: {
        color: COLORS.white,
        fontSize: 18,
        fontWeight: 'bold',
    }
});
