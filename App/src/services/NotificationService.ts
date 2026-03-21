import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../utils/firebase';

// Configure notification behavior
Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
    }),
});

export const requestNotificationPermissions = async () => {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
    }

    if (finalStatus !== 'granted') {
        return false;
    }

    if (Platform.OS === 'android') {
        Notifications.setNotificationChannelAsync('default', {
            name: 'default',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#FF231F7C',
        });
    }

    return true;
};

export const scheduleDeliveryNotification = async (orderId: number, customerName: string, deliveryDate: string) => {
    try {
        const delivery = new Date(deliveryDate);

        // 1. One day before
        const oneDayBefore = new Date(delivery);
        oneDayBefore.setDate(oneDayBefore.getDate() - 1);
        oneDayBefore.setHours(9, 0, 0, 0); // 9 AM

        if (oneDayBefore > new Date()) {
            await Notifications.scheduleNotificationAsync({
                content: {
                    title: 'Delivery Reminder',
                    body: `Order #${orderId} for ${customerName} is due tomorrow!`,
                    data: { orderId },
                },
                trigger: oneDayBefore as any,
            });
        }

        // 2. On delivery date
        const onDeliveryDay = new Date(delivery);
        onDeliveryDay.setHours(8, 30, 0, 0); // 8:30 AM

        if (onDeliveryDay > new Date()) {
            await Notifications.scheduleNotificationAsync({
                content: {
                    title: 'Delivery Today',
                    body: `Order #${orderId} for ${customerName} is due today.`,
                    data: { orderId },
                },
                trigger: onDeliveryDay as any,
            });
        }

        // 3. Immediate Confirmation Notification
        await Notifications.scheduleNotificationAsync({
            content: {
                title: 'Order Scheduled! ✂️',
                body: `Your order #${orderId} for ${customerName} has been saved and reminders are set.`,
                data: { orderId },
            },
            trigger: null, // triggers immediately
        });
    } catch (error) {
        console.error('Error scheduling notification:', error);
    }
};

export const cancelOrderNotifications = async (orderId: number) => {
    // This is tricky with local notifications without storing IDs, 
    // but we can filter scheduled ones if needed.
    // For now we just schedule. 
};

export const listenForBroadcasts = () => {
    const now = new Date().toISOString();
    const qGlobal = query(collection(db, 'global_notifications'), where('timestamp', '>=', now));
    
    const unsubGlobal = onSnapshot(qGlobal, (snapshot) => {
        snapshot.docChanges().forEach((change) => {
            if (change.type === 'added') {
                const data = change.doc.data();
                // Avoid spam on initial load if query is imprecise
                if (data.timestamp >= now) {
                    Notifications.scheduleNotificationAsync({
                        content: {
                            title: `📢 ${data.title || 'Broadcast'}`,
                            body: data.message,
                            sound: true,
                        },
                        trigger: null,
                    });
                }
            }
        });
    });

    return unsubGlobal;
};
