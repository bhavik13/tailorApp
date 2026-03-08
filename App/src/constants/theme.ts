export const COLORS = {
    primary: '#8E24AA', // Deep Purple
    secondary: '#E91E63', // Pink
    accent: '#FFD700', // Gold
    background: '#F8F9FA',
    surface: '#FFFFFF',
    text: '#212121',
    textLight: '#757575',
    success: '#4CAF50',
    error: '#F44336',
    warning: '#FF9800',
    border: '#EEEEEE',
    white: '#FFFFFF',
    black: '#000000',
    shadow: '#0000001A',
};

export const SPACING = {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
};

export const SHADOWS = {
    soft: {
        shadowColor: COLORS.black,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
    },
    medium: {
        shadowColor: COLORS.black,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
        elevation: 6,
    },
};

export const BORDER_RADIUS = {
    sm: 8,
    md: 12,
    lg: 20,
    round: 50,
};
