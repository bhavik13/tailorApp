import React, { createContext, useContext, useState, useCallback } from 'react';
import {
    Modal,
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    Animated,
    Dimensions
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, SPACING, BORDER_RADIUS, SHADOWS } from '../constants/theme';

interface AlertButton {
    text: string;
    onPress?: () => void;
    style?: 'default' | 'cancel' | 'destructive';
}

interface AlertOptions {
    title: string;
    message: string;
    buttons?: AlertButton[];
    icon?: string;
    iconColor?: string;
}

interface AlertContextType {
    showAlert: (options: AlertOptions) => void;
    hideAlert: () => void;
}

const AlertContext = createContext<AlertContextType | undefined>(undefined);

export const AlertProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [visible, setVisible] = useState(false);
    const [options, setOptions] = useState<AlertOptions | null>(null);
    const [fadeAnim] = useState(new Animated.Value(0));

    const showAlert = useCallback((newOptions: AlertOptions) => {
        setOptions(newOptions);
        setVisible(true);
        Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 200,
            useNativeDriver: true,
        }).start();
    }, [fadeAnim]);

    const hideAlert = useCallback(() => {
        Animated.timing(fadeAnim, {
            toValue: 0,
            duration: 150,
            useNativeDriver: true,
        }).start(() => {
            setVisible(false);
            setOptions(null);
        });
    }, [fadeAnim]);

    const handleButtonPress = (onPress?: () => void) => {
        hideAlert();
        if (onPress) {
            setTimeout(onPress, 200);
        }
    };

    return (
        <AlertContext.Provider value={{ showAlert, hideAlert }}>
            {children}
            <Modal
                transparent
                visible={visible}
                animationType="none"
                onRequestClose={hideAlert}
            >
                <View style={styles.overlay}>
                    <Animated.View style={[styles.alertContainer, { opacity: fadeAnim, transform: [{ scale: fadeAnim.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }] }]}>
                        {options?.icon && (
                            <View style={styles.iconContainer}>
                                <MaterialCommunityIcons
                                    name={options.icon as any}
                                    size={40}
                                    color={options.iconColor || COLORS.primary}
                                />
                            </View>
                        )}
                        <Text style={styles.title}>{options?.title}</Text>
                        <Text style={styles.message}>{options?.message}</Text>

                        <View style={styles.buttonRow}>
                            {options?.buttons?.map((button, index) => (
                                <TouchableOpacity
                                    key={index}
                                    style={[
                                        styles.button,
                                        button.style === 'cancel' && styles.cancelButton,
                                        button.style === 'destructive' && styles.destructiveButton,
                                        options.buttons!.length > 2 && styles.buttonStacked
                                    ]}
                                    onPress={() => handleButtonPress(button.onPress)}
                                >
                                    <Text style={[
                                        styles.buttonText,
                                        button.style === 'cancel' && styles.cancelButtonText,
                                        button.style === 'destructive' && styles.destructiveButtonText
                                    ]}>
                                        {button.text}
                                    </Text>
                                </TouchableOpacity>
                            )) || (
                                    <TouchableOpacity
                                        style={styles.button}
                                        onPress={() => handleButtonPress()}
                                    >
                                        <Text style={styles.buttonText}>OK</Text>
                                    </TouchableOpacity>
                                )}
                        </View>
                    </Animated.View>
                </View>
            </Modal>
        </AlertContext.Provider>
    );
};

export const useCustomAlert = () => {
    const context = useContext(AlertContext);
    if (!context) {
        throw new Error('useCustomAlert must be used within an AlertProvider');
    }
    return context;
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: SPACING.xl,
    },
    alertContainer: {
        width: '100%',
        backgroundColor: COLORS.surface,
        borderRadius: BORDER_RADIUS.lg,
        padding: SPACING.lg,
        alignItems: 'center',
        ...SHADOWS.medium,
    },
    iconContainer: {
        marginBottom: SPACING.md,
    },
    title: {
        fontSize: 20,
        fontWeight: '700',
        color: COLORS.text,
        marginBottom: SPACING.sm,
        textAlign: 'center',
    },
    message: {
        fontSize: 16,
        color: COLORS.textLight,
        marginBottom: SPACING.xl,
        textAlign: 'center',
        lineHeight: 22,
    },
    buttonRow: {
        flexDirection: 'row',
        width: '100%',
        justifyContent: 'center',
        gap: SPACING.md,
    },
    button: {
        flex: 1,
        backgroundColor: COLORS.primary,
        paddingVertical: SPACING.md,
        borderRadius: BORDER_RADIUS.md,
        alignItems: 'center',
    },
    buttonStacked: {
        width: '100%',
    },
    cancelButton: {
        backgroundColor: COLORS.background,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    destructiveButton: {
        backgroundColor: '#FF5252',
    },
    buttonText: {
        color: COLORS.white,
        fontSize: 16,
        fontWeight: '600',
    },
    cancelButtonText: {
        color: COLORS.text,
    },
    destructiveButtonText: {
        color: COLORS.white,
    },
});
