import React, { useState } from 'react';
import {
    StyleSheet,
    Text,
    View,
    TextInput,
    TouchableOpacity,
    ScrollView,
    SafeAreaView,
    Alert
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, SPACING, BORDER_RADIUS, SHADOWS } from '../constants/theme';
import { addMeasurement, updateMeasurement } from '../utils/database';
import { useCustomAlert } from '../context/AlertContext';

const OUTFIT_TYPES = ['blouse', 'kurti', 'dress'];

export default function MeasurementFormScreen({ route, navigation }: any) {
    const { t } = useTranslation();
    const { showAlert } = useCustomAlert();
    const { customerId, customerName, measurement: editData } = route.params || {};

    const [selectedOutfit, setSelectedOutfit] = useState(editData?.outfitType || 'blouse');
    const [measurements, setMeasurements] = useState<any>(editData ? JSON.parse(editData.data) : {
        length: '',
        chest: '',
        waist: '',
        shoulder: '',
        sleeveLength: '',
        sleeveRound: '',
        frontNeck: '',
        backNeck: '',
        hip: '',
    });

    const updateMeasurementField = (field: string, value: string) => {
        setMeasurements((prev: any) => ({ ...prev, [field]: value }));
    };

    const handleSave = () => {
        if (editData) {
            updateMeasurement(editData.id, selectedOutfit, measurements);
            showAlert({
                title: 'Success',
                message: 'Measurements updated successfully!',
                icon: 'check-circle',
                iconColor: '#4CAF50',
                buttons: [{ text: 'OK', onPress: () => navigation.goBack() }]
            });
        } else {
            if (!customerId) {
                showAlert({
                    title: 'Error',
                    message: 'Invalid customer reference',
                    icon: 'alert-circle',
                    iconColor: '#FF5252'
                });
                return;
            }
            addMeasurement(customerId, selectedOutfit, measurements);
            showAlert({
                title: 'Success',
                message: 'Measurements saved successfully!',
                icon: 'tape-measure',
                iconColor: '#4CAF50',
                buttons: [{ text: 'OK', onPress: () => navigation.goBack() }]
            });
        }
    };


    const renderInputField = (field: string) => (
        <View style={styles.inputGroup} key={field}>
            <Text style={styles.label}>{t(field)}</Text>
            <TextInput
                style={styles.input}
                placeholder={`Enter ${t(field).toLowerCase()}`}
                placeholderTextColor={COLORS.textLight}
                keyboardType="numeric"
                value={measurements[field]}
                onChangeText={(val) => updateMeasurementField(field, val)}
            />
        </View>
    );

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.text} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>{t('measurements')}</Text>
                <View style={{ width: 24 }} />
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent}>
                <Text style={styles.customerName}>{customerName || 'New Measurement'}</Text>

                <Text style={styles.sectionTitle}>{t('selectOutfit')}</Text>
                <View style={styles.outfitSelector}>
                    {OUTFIT_TYPES.map((type) => (
                        <TouchableOpacity
                            key={type}
                            style={[
                                styles.outfitButton,
                                selectedOutfit === type && styles.outfitButtonSelected
                            ]}
                            onPress={() => setSelectedOutfit(type)}
                        >
                            <Text style={[
                                styles.outfitButtonText,
                                selectedOutfit === type && styles.outfitButtonTextSelected
                            ]}>
                                {t(type)}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                <View style={styles.formContainer}>
                    {renderInputField('length')}
                    {renderInputField('chest')}
                    {renderInputField('waist')}
                    {(selectedOutfit === 'kurti' || selectedOutfit === 'dress') && renderInputField('hip')}
                    {renderInputField('shoulder')}
                    {renderInputField('sleeveLength')}
                    {renderInputField('sleeveRound')}
                    {renderInputField('frontNeck')}
                    {renderInputField('backNeck')}
                </View>

                <TouchableOpacity
                    style={[styles.saveButton, SHADOWS.soft]}
                    onPress={handleSave}
                >
                    <Text style={styles.saveButtonText}>{t('saveMeasurement')}</Text>
                </TouchableOpacity>
            </ScrollView>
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
    scrollContent: {
        padding: SPACING.lg,
    },
    customerName: {
        fontSize: 18,
        fontWeight: '600',
        color: COLORS.primary,
        marginBottom: SPACING.md,
    },
    sectionTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: COLORS.textLight,
        marginBottom: SPACING.sm,
    },
    outfitSelector: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: SPACING.lg,
    },
    outfitButton: {
        flex: 1,
        backgroundColor: COLORS.surface,
        paddingVertical: SPACING.sm,
        borderRadius: BORDER_RADIUS.md,
        alignItems: 'center',
        marginHorizontal: 4,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    outfitButtonSelected: {
        backgroundColor: COLORS.primary,
        borderColor: COLORS.primary,
    },
    outfitButtonText: {
        color: COLORS.text,
        fontWeight: '600',
    },
    outfitButtonTextSelected: {
        color: COLORS.white,
    },
    formContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
    },
    inputGroup: {
        width: '48%',
        marginBottom: SPACING.md,
    },
    label: {
        fontSize: 14,
        fontWeight: '600',
        color: COLORS.textLight,
        marginBottom: 4,
    },
    input: {
        backgroundColor: COLORS.surface,
        borderRadius: BORDER_RADIUS.sm,
        padding: SPACING.sm,
        fontSize: 16,
        color: COLORS.text,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    saveButton: {
        backgroundColor: COLORS.primary,
        borderRadius: BORDER_RADIUS.md,
        padding: SPACING.md,
        alignItems: 'center',
        marginTop: SPACING.lg,
        marginBottom: SPACING.xl,
    },
    saveButtonText: {
        color: COLORS.white,
        fontSize: 18,
        fontWeight: '700',
    }
});
