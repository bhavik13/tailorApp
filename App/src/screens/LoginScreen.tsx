import React, { useState } from 'react';
import {
    StyleSheet,
    View,
    Text,
    TextInput,
    TouchableOpacity,
    SafeAreaView,
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform
} from 'react-native';
import { auth } from '../utils/firebase';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { COLORS, SPACING, BORDER_RADIUS, SHADOWS } from '../constants/theme';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import * as Device from 'expo-device';

const DEFAULT_CATALOG = [
    { id: 'sadoDress', name: { en: 'Sado Dress', gu: 'સાદો ડ્રેસ' }, price: 180, category: 'dress' },
    { id: 'fullAstar', name: { en: 'Full Astar', gu: 'ફૂલ અસ્તર' }, price: 230, category: 'dress' },
    { id: 'salwar', name: { en: 'Salwar', gu: 'સલવાર' }, price: 50, category: 'dress' },
    { id: 'plazzo', name: { en: 'Plazzo', gu: 'પ્લાઝો' }, price: 70, category: 'dress' },
    { id: 'pant', name: { en: 'Pant', gu: 'પેન્ટ' }, price: 100, category: 'dress' },
    { id: 'top', name: { en: 'Top', gu: 'ટોપ' }, price: 130, category: 'dress' },
    { id: 'topAstar', name: { en: 'Top Astar', gu: 'ટોપ અસ્તર' }, price: 180, category: 'dress' },
    { id: 'astarBlouse', name: { en: 'Astar Blouse', gu: 'અસ્તર બ્લાઉઝ' }, price: 150, category: 'blouse' },
    { id: 'sadoBlouse', name: { en: 'Sado Blouse', gu: 'સાદુ બ્લાઉઝ' }, price: 70, category: 'blouse' },
    { id: 'patternBlouse', name: { en: 'Pattern Blouse', gu: 'બ્લાઉઝ પેટર્ન' }, price: 180, category: 'blouse' },
    { id: 'padBlouse', name: { en: 'Pad Blouse', gu: 'પેડ બ્લાઉઝ' }, price: 350, category: 'blouse' },
    { id: 'astarItem', name: { en: 'Astar', gu: 'અસ્તર' }, price: 30, category: 'astar' },
    { id: 'piece', name: { en: 'Piece', gu: 'પીસ' }, price: 50, category: 'astar' },
    { id: 'sareeFall', name: { en: 'Saree Fall Biding', gu: 'સાડી ફોલ બિડિંગ' }, price: 40, category: 'other' },
    { id: 'sareeBiding', name: { en: 'Saree Biding', gu: 'સાડી બિડિંગ' }, price: 10, category: 'other' },
    { id: 'bay', name: { en: 'Sleeve', gu: 'બાય' }, price: 40, category: 'other' },
    { id: 'lace', name: { en: 'Lace', gu: 'લેસ' }, price: 10, category: 'other' },
    { id: 'kapad', name: { en: 'Fabric', gu: 'કાપડ' }, price: 10, category: 'other' },
    { id: 'chaniyo', name: { en: 'Chaniyo', gu: 'ચણીયો' }, price: 200, category: 'other' },
    { id: 'latkan', name: { en: 'Latkan', gu: 'લટકણ' }, price: 40, category: 'other' }
];

export default function LoginScreen({ navigation }: any) {
    const { t } = useTranslation();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [tailorName, setTailorName] = useState('');
    const [loading, setLoading] = useState(false);
    const [isLogin, setIsLogin] = useState(true);
    const [showPassword, setShowPassword] = useState(false);

    const handleAuth = async () => {
        if (!email || !password) return;
        if (!isLogin && !tailorName) {
            alert(t('namePlaceholder'));
            return;
        }
        setLoading(true);
        try {
            let userCredential;
            if (isLogin) {
                userCredential = await signInWithEmailAndPassword(auth, email, password);
            } else {
                userCredential = await createUserWithEmailAndPassword(auth, email, password);
                // Save user profile to Firestore
                const { setDoc, getDoc, doc: fsDoc } = await import('firebase/firestore');
                const { db } = await import('../utils/firebase');

                await setDoc(fsDoc(db, 'users', userCredential.user.uid), {
                    email: email,
                    name: tailorName || email.split('@')[0],
                    status: 'pending', // Requires admin approval
                    createdAt: new Date().toISOString()
                }, { merge: true });

                // Initialize default config for this user
                let initialItems = DEFAULT_CATALOG;
                try {
                    const globalConfig = await getDoc(fsDoc(db, 'global_settings', 'default_config'));
                    if (globalConfig.exists()) {
                        initialItems = globalConfig.data().items;
                    }
                } catch (e) {
                    console.log('Using local defaults');
                }

                await setDoc(fsDoc(db, 'users', userCredential.user.uid, 'config', 'default_config'), {
                    items: initialItems,
                    updatedAt: new Date().toISOString()
                });
            }

            // Always save device info on successful login/signup
            if (userCredential) {
                const { setDoc, doc: fsDoc } = await import('firebase/firestore');
                const { db } = await import('../utils/firebase');

                // Construct a somewhat unique ID for this device in this user's context
                const deviceId = `${Device.brand}-${Device.modelName}-${Device.osInternalBuildId || 'unknown'}`.replace(/\s+/g, '-').toLowerCase();

                await setDoc(fsDoc(db, 'users', userCredential.user.uid, 'devices', deviceId), {
                    brand: Device.brand,
                    designName: Device.designName,
                    deviceName: Device.deviceName,
                    deviceType: Device.deviceType,
                    isDevice: Device.isDevice,
                    manufacturer: Device.manufacturer,
                    modelId: Device.modelId,
                    modelName: Device.modelName,
                    osBuildId: Device.osBuildId,
                    osInternalBuildId: Device.osInternalBuildId,
                    osName: Device.osName,
                    osVersion: Device.osVersion,
                    platformApiLevel: Device.platformApiLevel,
                    totalMemory: Device.totalMemory,
                    lastLogin: new Date().toISOString()
                }, { merge: true });
            }

        } catch (error: any) {
            alert(error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.inner}
            >
                <View style={styles.header}>
                    <MaterialCommunityIcons name="tshirt-crew" size={80} color={COLORS.primary} />
                    <Text style={styles.title}>{t('appName')}</Text>
                    <Text style={styles.subtitle}>{isLogin ? t('loginToSync') : t('createAccount')}</Text>
                </View>

                <View style={styles.form}>
                    {!isLogin && (
                        <View style={styles.inputContainer}>
                            <MaterialCommunityIcons name="account-outline" size={20} color={COLORS.textLight} />
                            <TextInput
                                style={styles.input}
                                placeholder={t('namePlaceholder')}
                                placeholderTextColor={COLORS.textLight}
                                value={tailorName}
                                onChangeText={setTailorName}
                                autoCapitalize="words"
                            />
                        </View>
                    )}

                    <View style={styles.inputContainer}>
                        <MaterialCommunityIcons name="email-outline" size={20} color={COLORS.textLight} />
                        <TextInput
                            style={styles.input}
                            placeholder={t('emailPlaceholder')}
                            placeholderTextColor={COLORS.textLight}
                            value={email}
                            onChangeText={setEmail}
                            autoCapitalize="none"
                            keyboardType="email-address"
                        />
                    </View>

                    <View style={styles.inputContainer}>
                        <MaterialCommunityIcons name="lock-outline" size={20} color={COLORS.textLight} />
                        <TextInput
                            style={styles.input}
                            placeholder={t('passwordPlaceholder')}
                            placeholderTextColor={COLORS.textLight}
                            value={password}
                            onChangeText={setPassword}
                            secureTextEntry={!showPassword}
                        />
                        <TouchableOpacity
                            onPress={() => setShowPassword(!showPassword)}
                            style={{ padding: SPACING.xs }}
                        >
                            <MaterialCommunityIcons
                                name={showPassword ? "eye-off-outline" : "eye-outline"}
                                size={20}
                                color={COLORS.textLight}
                            />
                        </TouchableOpacity>
                    </View>

                    <TouchableOpacity
                        style={[styles.button, loading && styles.buttonDisabled]}
                        onPress={handleAuth}
                        disabled={loading}
                    >
                        {loading ? (
                            <ActivityIndicator color={COLORS.white} />
                        ) : (
                            <Text style={styles.buttonText}>{isLogin ? t('login') : t('signup')}</Text>
                        )}
                    </TouchableOpacity>

                    <TouchableOpacity onPress={() => setIsLogin(!isLogin)} style={styles.toggleContainer}>
                        <Text style={styles.toggleText}>
                            {isLogin ? t('dontHaveAccount') : t('alreadyHaveAccount')}
                        </Text>
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.background,
    },
    inner: {
        flex: 1,
        padding: SPACING.xl,
        justifyContent: 'center',
    },
    header: {
        alignItems: 'center',
        marginBottom: SPACING.xl * 2,
    },
    title: {
        fontSize: 28,
        fontWeight: 'bold',
        color: COLORS.primary,
        marginTop: SPACING.md,
    },
    subtitle: {
        fontSize: 16,
        color: COLORS.textLight,
        marginTop: SPACING.xs,
    },
    form: {
        gap: SPACING.md,
    },
    inputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.surface,
        borderRadius: BORDER_RADIUS.md,
        paddingHorizontal: SPACING.md,
        borderWidth: 1,
        borderColor: COLORS.border,
        height: 55,
    },
    input: {
        flex: 1,
        marginLeft: SPACING.sm,
        fontSize: 16,
        color: COLORS.text,
    },
    button: {
        backgroundColor: COLORS.primary,
        height: 55,
        borderRadius: BORDER_RADIUS.md,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: SPACING.md,
        ...SHADOWS.medium,
    },
    buttonDisabled: {
        opacity: 0.7,
    },
    buttonText: {
        color: COLORS.white,
        fontSize: 18,
        fontWeight: 'bold',
    },
    toggleContainer: {
        alignItems: 'center',
        marginTop: SPACING.lg,
    },
    toggleText: {
        color: COLORS.primary,
        fontSize: 14,
        fontWeight: '600',
    },
    skipContainer: {
        alignItems: 'center',
        marginTop: SPACING.xl,
    },
    skipText: {
        color: COLORS.textLight,
        fontSize: 14,
        textDecorationLine: 'underline',
    }
});
