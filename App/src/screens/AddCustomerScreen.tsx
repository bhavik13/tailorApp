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
import { addCustomer, updateCustomer } from '../utils/database';
import { useCustomAlert } from '../context/AlertContext';

export default function AddCustomerScreen({ route, navigation }: any) {
    const { t } = useTranslation();
    const { showAlert } = useCustomAlert();
    const editData = route.params?.customer || null;

    const [name, setName] = useState(editData?.name || '');
    const [contact, setContact] = useState(editData?.contact || '');
    const [address, setAddress] = useState(editData?.address || '');
    const [notes, setNotes] = useState(editData?.notes || '');
    const [errors, setErrors] = useState<any>({});

    const handleSave = () => {
        const newErrors: any = {};
        if (!name.trim()) {
            newErrors.name = 'Name is required';
        }

        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            return;
        }

        if (editData?.id) {
            updateCustomer(editData.id, name, contact, address, notes);
            showAlert({
                title: 'Success',
                message: 'Customer updated successfully!',
                icon: 'check-circle',
                iconColor: '#4CAF50',
                buttons: [{ text: 'OK', onPress: () => navigation.goBack() }]
            });
        } else {
            addCustomer(name, contact, address, notes);
            showAlert({
                title: 'Success',
                message: 'Customer added successfully!',
                icon: 'account-check',
                iconColor: '#4CAF50',
                buttons: [{ text: 'OK', onPress: () => navigation.goBack() }]
            });
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.text} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>{editData ? t('editCustomer') : t('addCustomer')}</Text>
                <View style={{ width: 24 }} />
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent}>
                <View style={styles.inputGroup}>
                    <Text style={styles.label}>{t('name')} *</Text>
                    <TextInput
                        style={[styles.input, errors.name && styles.inputError]}
                        placeholder={t('name')}
                        placeholderTextColor={COLORS.textLight}
                        value={name}
                        onChangeText={(text) => {
                            setName(text);
                            if (errors.name) setErrors({ ...errors, name: null });
                        }}
                    />
                    {errors.name && <Text style={styles.errorText}>{errors.name}</Text>}
                </View>

                <View style={styles.inputGroup}>
                    <Text style={styles.label}>{t('contact')}</Text>
                    <TextInput
                        style={styles.input}
                        placeholder={t('contact')}
                        placeholderTextColor={COLORS.textLight}
                        keyboardType="phone-pad"
                        value={contact}
                        onChangeText={setContact}
                    />
                </View>

                <View style={styles.inputGroup}>
                    <Text style={styles.label}>Address</Text>
                    <TextInput
                        style={[styles.input, styles.textArea]}
                        placeholder={t('address')}
                        placeholderTextColor={COLORS.textLight}
                        multiline
                        numberOfLines={3}
                        value={address}
                        onChangeText={setAddress}
                    />
                </View>

                <View style={styles.inputGroup}>
                    <Text style={styles.label}>Notes</Text>
                    <TextInput
                        style={[styles.input, styles.textArea]}
                        placeholder={t('notesPlaceholder')}
                        placeholderTextColor={COLORS.textLight}
                        multiline
                        numberOfLines={3}
                        value={notes}
                        onChangeText={setNotes}
                    />
                </View>

                <TouchableOpacity
                    style={[styles.saveButton, SHADOWS.soft]}
                    onPress={handleSave}
                >
                    <Text style={styles.saveButtonText}>Save Customer</Text>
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
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: COLORS.text,
    },
    scrollContent: {
        padding: SPACING.lg,
    },
    inputGroup: {
        marginBottom: SPACING.lg,
    },
    label: {
        fontSize: 14,
        fontWeight: '600',
        color: COLORS.textLight,
        marginBottom: SPACING.sm,
    },
    input: {
        backgroundColor: COLORS.surface,
        borderRadius: BORDER_RADIUS.md,
        padding: SPACING.md,
        fontSize: 16,
        color: COLORS.text,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    inputError: {
        borderColor: '#FF5252',
    },
    errorText: {
        color: '#FF5252',
        fontSize: 12,
        marginTop: 4,
        fontWeight: '500',
    },
    textArea: {
        height: 100,
        textAlignVertical: 'top',
    },
    saveButton: {
        backgroundColor: COLORS.primary,
        borderRadius: BORDER_RADIUS.md,
        padding: SPACING.md,
        alignItems: 'center',
        marginTop: SPACING.lg,
    },
    saveButtonText: {
        color: COLORS.white,
        fontSize: 18,
        fontWeight: '700',
    }
});
