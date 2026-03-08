import React, { useState, useEffect } from 'react';
import {
    StyleSheet,
    Text,
    View,
    FlatList,
    TouchableOpacity,
    SafeAreaView,
    TextInput
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, SPACING, BORDER_RADIUS, SHADOWS } from '../constants/theme';
import { getMeasurements, deleteMeasurement } from '../utils/database';
import { useCustomAlert } from '../context/AlertContext';

export default function MeasurementListScreen({ navigation }: any) {
    const { t } = useTranslation();
    const { showAlert } = useCustomAlert();
    const [measurements, setMeasurements] = useState<any[]>([]);
    const [searchQuery, setSearchQuery] = useState('');

    const fetchMeasurements = () => {
        getMeasurements((data: any) => {
            setMeasurements(data);
        });
    };

    useFocusEffect(
        React.useCallback(() => {
            fetchMeasurements();
        }, [])
    );

    const handleDelete = (id: number) => {
        showAlert({
            title: t('delete') || 'Delete',
            message: 'Are you sure you want to delete this record?',
            icon: 'delete',
            iconColor: COLORS.error,
            buttons: [
                { text: t('cancel'), style: 'cancel' },
                {
                    text: t('delete'),
                    onPress: () => {
                        deleteMeasurement(id);
                        fetchMeasurements();
                    }
                }
            ]
        });
    };

    const filteredMeasurements = measurements.filter(m =>
        m.customerName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.outfitType?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const renderItem = ({ item }: { item: any }) => (
        <TouchableOpacity
            style={[styles.card, SHADOWS.soft]}
            onPress={() => navigation.navigate('MeasurementForm', {
                customerId: item.customerId,
                customerName: item.customerName,
                measurement: item
            })}
        >
            <View style={styles.cardHeader}>
                <View style={[styles.avatar, { backgroundColor: COLORS.primary + '15' }]}>
                    <MaterialCommunityIcons name="tape-measure" size={24} color={COLORS.primary} />
                </View>
                <View style={styles.cardInfo}>
                    <Text style={styles.customerName}>{item.customerName}</Text>
                    <Text style={styles.outfitType}>{t(item.outfitType)}</Text>
                </View>
                <TouchableOpacity onPress={() => handleDelete(item.id)} style={styles.deleteButton}>
                    <MaterialCommunityIcons name="trash-can-outline" size={20} color={COLORS.error} />
                </TouchableOpacity>
            </View>
            <View style={styles.cardFooter}>
                <View style={styles.tag}>
                    <MaterialCommunityIcons name="calendar" size={14} color={COLORS.textLight} />
                    <Text style={styles.date}>{new Date(item.updatedAt || Date.now()).toLocaleDateString()}</Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={20} color={COLORS.textLight} />
            </View>
        </TouchableOpacity>
    );

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
                    <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.text} />
                </TouchableOpacity>
                <View style={styles.headerTitleContainer}>
                    <Text style={styles.headerTitle}>{t('measurements')}</Text>
                </View>
            </View>

            <View style={styles.searchContainer}>
                <View style={styles.searchBar}>
                    <MaterialCommunityIcons name="magnify" size={20} color={COLORS.textLight} />
                    <TextInput
                        style={styles.searchInput}
                        placeholder={t('search')}
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                    />
                    {searchQuery !== '' && (
                        <TouchableOpacity onPress={() => setSearchQuery('')}>
                            <MaterialCommunityIcons name="close-circle" size={18} color={COLORS.textLight} />
                        </TouchableOpacity>
                    )}
                </View>
            </View>

            <FlatList
                data={filteredMeasurements}
                renderItem={renderItem}
                keyExtractor={(item) => item.id.toString()}
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={
                    <View style={styles.emptyState}>
                        <MaterialCommunityIcons name="ruler" size={60} color={COLORS.textLight} opacity={0.5} />
                        <Text style={styles.emptyText}>{t('noMeasurements')}</Text>
                    </View>
                }
            />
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
        alignItems: 'center',
        padding: SPACING.lg,
        backgroundColor: COLORS.surface,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
    },
    backButton: {
        padding: SPACING.xs,
    },
    headerTitleContainer: {
        flex: 1,
        marginLeft: SPACING.md,
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: COLORS.text,
    },
    searchContainer: {
        padding: SPACING.lg,
        backgroundColor: COLORS.surface,
    },
    searchBar: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.background,
        borderRadius: BORDER_RADIUS.md,
        paddingHorizontal: SPACING.md,
        height: 50,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    searchInput: {
        flex: 1,
        marginLeft: SPACING.sm,
        fontSize: 16,
        color: COLORS.text,
    },
    listContent: {
        padding: SPACING.lg,
        paddingBottom: 100,
    },
    card: {
        backgroundColor: COLORS.surface,
        borderRadius: BORDER_RADIUS.lg,
        padding: SPACING.md,
        marginBottom: SPACING.md,
    },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: SPACING.sm,
    },
    avatar: {
        width: 48,
        height: 48,
        borderRadius: 24,
        justifyContent: 'center',
        alignItems: 'center',
    },
    cardInfo: {
        flex: 1,
        marginLeft: SPACING.md,
    },
    customerName: {
        fontSize: 16,
        fontWeight: '700',
        color: COLORS.text,
    },
    outfitType: {
        fontSize: 14,
        color: COLORS.primary,
        fontWeight: '600',
        textTransform: 'capitalize',
        marginTop: 2,
    },
    deleteButton: {
        padding: SPACING.sm,
    },
    cardFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderTopWidth: 1,
        borderTopColor: COLORS.border,
        paddingTop: SPACING.sm,
        marginTop: SPACING.xs,
    },
    tag: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.background,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 4,
    },
    date: {
        fontSize: 12,
        color: COLORS.textLight,
        marginLeft: 4,
    },
    emptyState: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingTop: 100,
    },
    emptyText: {
        fontSize: 16,
        color: COLORS.textLight,
        marginTop: SPACING.md,
    },
});
