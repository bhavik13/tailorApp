import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { COLORS, SPACING, SHADOWS, BORDER_RADIUS } from '../constants/theme';

interface DashboardCardProps {
    title: string;
    value: string | number;
    subtitle?: string;
    icon?: React.ReactNode;
    style?: ViewStyle;
    color?: string;
}

export const DashboardCard: React.FC<DashboardCardProps> = ({
    title,
    value,
    subtitle,
    icon,
    style,
    color = COLORS.primary
}) => {
    return (
        <View style={[styles.card, SHADOWS.soft, style]}>
            <View style={styles.header}>
                <Text style={styles.title}>{title}</Text>
                <View style={[styles.iconContainer, { backgroundColor: color + '20' }]}>
                    {icon}
                </View>
            </View>
            <Text style={[styles.value, { color }]}>{value}</Text>
            {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
        </View>
    );
};

const styles = StyleSheet.create({
    card: {
        backgroundColor: COLORS.surface,
        borderRadius: BORDER_RADIUS.md,
        padding: SPACING.md,
        width: '47%',
        marginBottom: SPACING.md,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: SPACING.xs,
    },
    title: {
        fontSize: 14,
        color: COLORS.textLight,
        fontWeight: '500',
        flex: 1,
    },
    iconContainer: {
        padding: SPACING.xs,
        borderRadius: BORDER_RADIUS.sm,
    },
    value: {
        fontSize: 22,
        fontWeight: '700',
        marginTop: SPACING.xs,
    },
    subtitle: {
        fontSize: 12,
        color: COLORS.textLight,
        marginTop: 4,
    },
});
