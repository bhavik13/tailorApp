import { collection, doc, setDoc, getDocs, getDoc, query, where } from 'firebase/firestore';
import { db as firestore, auth } from '../utils/firebase';
import { getDb } from '../utils/database';

export const syncData = async () => {
    const user = auth.currentUser;
    if (!user) return;

    const localDb = getDb();

    try {
        console.log('Starting Sync...');
        
        // 0. Update User Profile & Stats (Metadata for Superadmin)
        const customersCount = localDb.getFirstSync('SELECT COUNT(*) as count FROM customers').count;
        const ordersCount = localDb.getFirstSync('SELECT COUNT(*) as count FROM orders').count;
        const measurementsCount = localDb.getFirstSync('SELECT COUNT(*) as count FROM measurements').count;
        const totalEarnings = localDb.getFirstSync('SELECT SUM(totalAmount) as sum FROM orders').sum || 0;
        
        let currentTailorName = user.email.split('@')[0];
        
        // 20. Update User Profile & Stats (Metadata for Superadmin)
        const userDocRef = doc(firestore, 'users', user.uid);
        
        // Check if user is active before updating
        const userSnap = await getDoc(userDocRef);
        if (userSnap.exists()) {
            const userData = userSnap.data();
            currentTailorName = userData.name || currentTailorName;
            const status = userData.status || 'active';
            if (status !== 'active') {
                const message = status === 'pending' 
                    ? 'Account pending approval. Sync disabled.' 
                    : 'Account suspended by administrator.';
                console.error(message);
                throw new Error(message);
            }
        }

        // Save name localy
        localDb.runSync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', ['tailor_name', JSON.stringify(currentTailorName)]);

        await setDoc(userDocRef, {
            email: user.email,
            name: currentTailorName,
            stats: {
                totalCustomers: customersCount,
                totalOrders: ordersCount,
                totalMeasurements: measurementsCount,
                totalEarnings: totalEarnings,
                lastSync: new Date().toISOString()
            }
        }, { merge: true });

        // 1. Sync Customers
        const unsyncedCustomers = localDb.getAllSync('SELECT * FROM customers WHERE isSynced = 0');
        for (const customer of unsyncedCustomers) {
            await setDoc(doc(firestore, `users/${user.uid}/customers`, customer.id.toString()), {
                ...customer,
                isSynced: 1, // Store as synced in cloud
                updatedAt: new Date().toISOString()
            });
            localDb.runSync('UPDATE customers SET isSynced = 1 WHERE id = ?', [customer.id]);
        }

        // 2. Sync Measurements
        const unsyncedMeasurements = localDb.getAllSync('SELECT * FROM measurements WHERE isSynced = 0');
        for (const measurement of unsyncedMeasurements) {
            await setDoc(doc(firestore, `users/${user.uid}/measurements`, measurement.id.toString()), {
                ...measurement,
                data: JSON.parse(measurement.data), // Parse local JSON string
                isSynced: 1,
                updatedAt: new Date().toISOString()
            });
            localDb.runSync('UPDATE measurements SET isSynced = 1 WHERE id = ?', [measurement.id]);
        }

        // 3. Sync Orders
        const unsyncedOrders = localDb.getAllSync('SELECT * FROM orders WHERE isSynced = 0');
        for (const order of unsyncedOrders) {
            // Get order items for this order
            const items = localDb.getAllSync('SELECT * FROM order_items WHERE orderId = ?', [order.id]);
            
            await setDoc(doc(firestore, `users/${user.uid}/orders`, order.id.toString()), {
                ...order,
                items,
                isSynced: 1,
                updatedAt: new Date().toISOString()
            });
            localDb.runSync('UPDATE orders SET isSynced = 1 WHERE id = ?', [order.id]);
        }

        // 4. Sync Payments
        const unsyncedPayments = localDb.getAllSync('SELECT * FROM payment_history WHERE isSynced = 0');
        for (const payment of unsyncedPayments) {
            await setDoc(doc(firestore, `users/${user.uid}/payments`, payment.id.toString()), {
                ...payment,
                isSynced: 1,
                updatedAt: new Date().toISOString()
            });
            localDb.runSync('UPDATE payment_history SET isSynced = 1 WHERE id = ?', [payment.id]);
        }

        // 4. Fetch Config (User specific first, then global)
        const userConfigSnap = await getDoc(doc(firestore, 'users', user.uid, 'config', 'default_config'));
        if (userConfigSnap.exists()) {
            const remoteItems = userConfigSnap.data().items;
            localDb.runSync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', ['global_items', JSON.stringify(remoteItems)]);
            console.log('User-specific items synced!');
        } else {
            const configSnap = await getDoc(doc(firestore, 'global_settings', 'default_config'));
            if (configSnap.exists()) {
                const remoteItems = configSnap.data().items;
                localDb.runSync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', ['global_items', JSON.stringify(remoteItems)]);
                console.log('Global items synced!');
            }
        }

        console.log('Sync Complete!');
    } catch (error) {
        console.error('Sync Error:', error);
    }
};

export const downloadData = async () => {
    const user = auth.currentUser;
    if (!user) return;

    const localDb = getDb();

    try {
        // This would be for full recovery if user loses phone
        // Implementation omitted for brevity but can be added if needed
    } catch (error) {
        console.error('Download Error:', error);
    }
};
