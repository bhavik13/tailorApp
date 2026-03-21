import * as SQLite from 'expo-sqlite';

let db = null;

export const initDb = (uid) => {
  const dbName = uid ? `tailor_${uid}.db` : 'tailor.db';
  if (db) {
    try {
        // We don't necessarily need to close() as SQLite manages this well in Expo, 
        // but re-setting the pointer is crucial.
        console.log('Switching database to:', dbName);
        db.closeSync();
    } catch (e) {}
  }
  db = SQLite.openDatabaseSync(dbName, { useNewConnection: true });
  createTables();
};

export const closeDb = () => {
    if (db) {
        try {
            db.closeSync();
        } catch (e) {}
    }
    db = null;
};

export const getDb = () => {
    if (!db) {
        db = SQLite.openDatabaseSync('tailor.db', { useNewConnection: true });
        createTables();
    }
    return db;
};

export const createTables = () => {
  const database = getDb();
  database.withTransactionSync(() => {
    // Customers Table
    database.execSync(`
      CREATE TABLE IF NOT EXISTS customers (
        id INTEGER PRIMARY KEY AUTOINCREMENT, 
        name TEXT NOT NULL, 
        contact TEXT NOT NULL,
        address TEXT,
        notes TEXT,
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        isSynced INTEGER DEFAULT 0
      );
    `);

    // Measurements Table
    database.execSync(`
      CREATE TABLE IF NOT EXISTS measurements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customerId INTEGER,
        outfitType TEXT, -- blouse, dress, kurti, etc.
        data TEXT, -- JSON string of measurements
        photoUri TEXT,
        measuredBy TEXT,
        date TEXT,
        FOREIGN KEY (customerId) REFERENCES customers(id)
      );
    `);

    // Orders Table
    database.execSync(`
      CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT, 
        customerId INTEGER, 
        orderDate TEXT,
        deliveryDate TEXT,
        totalAmount REAL,
        advanceAmount REAL,
        status TEXT DEFAULT 'pending', -- pending, stitching, ready, delivered
        paymentStatus TEXT DEFAULT 'unpaid', -- unpaid, partial, paid
        paymentType TEXT DEFAULT 'baki', -- baki (due), jama (deposited)
        notes TEXT,
        isSynced INTEGER DEFAULT 0,
        FOREIGN KEY (customerId) REFERENCES customers(id)
      );
    `);

    // Migration: Add missing columns if they don't exist
    const ordersColumns = [
      { name: 'orderDate', type: 'TEXT' },
      { name: 'deliveryDate', type: 'TEXT' },
      { name: 'totalAmount', type: 'REAL' },
      { name: 'advanceAmount', type: 'REAL' },
      { name: 'status', type: "TEXT DEFAULT 'pending'" },
      { name: 'paymentStatus', type: "TEXT DEFAULT 'unpaid'" },
      { name: 'paymentType', type: "TEXT DEFAULT 'baki'" },
      { name: 'notes', type: 'TEXT' }
    ];

    ordersColumns.forEach(col => {
      try {
        database.execSync(`ALTER TABLE orders ADD COLUMN ${col.name} ${col.type};`);
      } catch (e) {
        // Column probably exists
      }
    });

    const customersColumns = [
      { name: 'address', type: 'TEXT' },
      { name: 'notes', type: 'TEXT' },
      { name: 'createdAt', type: 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP' }
    ];

    customersColumns.forEach(col => {
      try {
        database.execSync(`ALTER TABLE customers ADD COLUMN ${col.name} ${col.type};`);
      } catch (e) {
        // Column probably exists
      }
    });

    // Sync Migrations
    const syncTableCols = ['customers', 'orders', 'payment_history', 'measurements'];
    syncTableCols.forEach(table => {
      try {
        database.execSync(`ALTER TABLE ${table} ADD COLUMN isSynced INTEGER DEFAULT 0;`);
      } catch (e) {}
    });

    // Order Items Table
    database.execSync(`
      CREATE TABLE IF NOT EXISTS order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        orderId INTEGER,
        category TEXT,
        itemName TEXT,
        itemNameKey TEXT,
        categoryKey TEXT,
        price REAL,
        quantity INTEGER,
        FOREIGN KEY (orderId) REFERENCES orders(id)
      );
    `);

    // Migration for order_items
    const orderItemsColumns = [
      { name: 'category', type: 'TEXT' },
      { name: 'itemName', type: 'TEXT' },
      { name: 'itemNameKey', type: 'TEXT' },
      { name: 'categoryKey', type: 'TEXT' },
      { name: 'price', type: 'REAL' },
      { name: 'quantity', type: 'INTEGER' }
    ];

    orderItemsColumns.forEach(col => {
      try {
        database.execSync(`ALTER TABLE order_items ADD COLUMN ${col.name} ${col.type};`);
      } catch (e) {
        // Column probably exists
      }
    });

    // Payment History Table
    database.execSync(`
      CREATE TABLE IF NOT EXISTS payment_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        orderId INTEGER,
        amount REAL,
        date TEXT,
        isSynced INTEGER DEFAULT 0,
        FOREIGN KEY (orderId) REFERENCES orders(id)
      );
    `);

    // Settings/Config Table
    database.execSync(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT
      );
    `);
  });
};

export const addPaymentRecord = (orderId, amount, date) => {
  const database = getDb();
  
  // 1. Get current order state
  const order = database.getFirstSync('SELECT totalAmount FROM orders WHERE id = ?;', [orderId]);
  if (!order) return;

  const parsedAmount = parseFloat(amount || 0);

  // 2. Record the transaction first
  database.runSync(
    'INSERT INTO payment_history (orderId, amount, date, isSynced) VALUES (?, ?, ?, 0);',
    [orderId, parsedAmount, date || new Date().toISOString().split('T')[0]]
  );

  // 3. Sum up the real advance amount from history to fix any past corruption or desyncs!
  const historySum = database.getFirstSync('SELECT SUM(amount) as totalPaid FROM payment_history WHERE orderId = ?;', [orderId]);
  const newAdvance = parseFloat(historySum?.totalPaid || 0);
  const currentTotal = parseFloat(order.totalAmount || 0);
  const newStatus = newAdvance >= currentTotal ? 'paid' : (newAdvance > 0 ? 'partial' : 'unpaid');

  // 4. Force Update order's advanceAmount and status
  try {
    database.runSync(
      'UPDATE orders SET advanceAmount = ?, paymentStatus = ?, isSynced = 0 WHERE id = ?;',
      [newAdvance, newStatus, orderId]
    );
  } catch (e) {
    console.warn("Fallback update: isSynced column may be missing on orders table", e);
    database.runSync(
      'UPDATE orders SET advanceAmount = ?, paymentStatus = ? WHERE id = ?;',
      [newAdvance, newStatus, orderId]
    );
  }
};

export const getPaymentHistory = (orderId, callback) => {
  const database = getDb();
  const allRows = database.getAllSync('SELECT * FROM payment_history WHERE orderId = ? ORDER BY id DESC;', [orderId]);
  callback(allRows);
};

export const addCustomer = (name, contact, address = '', notes = '') => {
  const database = getDb();
  database.runSync(
    'INSERT INTO customers (name, contact, address, notes) VALUES (?, ?, ?, ?);',
    [name, contact, address, notes]
  );
};


export const addMeasurement = (customerId, outfitType, data, measuredBy = '', photoUri = '') => {
  const database = getDb();
  database.runSync(
    'INSERT INTO measurements (customerId, outfitType, data, measuredBy, photoUri, date) VALUES (?, ?, ?, ?, ?, ?);',
    [customerId, outfitType, JSON.stringify(data), measuredBy, photoUri, new Date().toISOString()]
  );
};

export const getMeasurements = (callback) => {
  const database = getDb();
  try {
    const results = database.getAllSync(`
      SELECT m.*, c.name as customerName 
      FROM measurements m 
      JOIN customers c ON m.customerId = c.id 
      ORDER BY m.id DESC;
    `);
    callback(results);
  } catch (error) {
    console.error('Error fetching measurements:', error);
    callback([]);
  }
};

export const updateMeasurement = (id, outfitType, data, measuredBy = '', photoUri = '') => {
  const database = getDb();
  database.runSync(
    'UPDATE measurements SET outfitType = ?, data = ?, measuredBy = ?, photoUri = ? WHERE id = ?;',
    [outfitType, JSON.stringify(data), measuredBy, photoUri, id]
  );
};

export const deleteMeasurement = (id) => {
  const database = getDb();
  database.runSync('DELETE FROM measurements WHERE id = ?;', [id]);
};

export const createOrder = (customerId, totalAmount, advanceAmount, deliveryDate, status = 'pending', paymentStatus = 'unpaid', notes = '', paymentType = 'baki', items = []) => {
  const database = getDb();
  const result = database.runSync(
    'INSERT INTO orders (customerId, totalAmount, advanceAmount, deliveryDate, status, paymentStatus, notes, paymentType, orderDate) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);',
    [customerId, totalAmount, advanceAmount, deliveryDate, status, paymentStatus, notes, paymentType, new Date().toISOString()]
  );
  
  const orderId = result.lastInsertRowId;
  
  // Record initial advance in payment history
  if (advanceAmount > 0) {
    database.runSync(
      'INSERT INTO payment_history (orderId, amount, date) VALUES (?, ?, ?);',
      [orderId, advanceAmount, new Date().toISOString().split('T')[0]]
    );
  }
  
  // Add order items
  if (items && items.length > 0) {
    items.forEach(item => {
      database.runSync(
        'INSERT INTO order_items (orderId, category, itemName, itemNameKey, categoryKey, price, quantity) VALUES (?, ?, ?, ?, ?, ?, ?);',
        [orderId, item.category, item.itemName, item.itemNameKey || item.nameKey, item.categoryKey || item.catKey, item.price, item.quantity]
      );
    });
  }
  
  return result;
};

export const updateOrderStatus = (orderId, status) => {
  const database = getDb();
  database.runSync(
    'UPDATE orders SET status = ? WHERE id = ?;',
    [status, orderId]
  );
};

export const updatePaymentStatus = (orderId, paymentStatus) => {
  const database = getDb();
  database.runSync(
    'UPDATE orders SET paymentStatus = ? WHERE id = ?;',
    [paymentStatus, orderId]
  );
};

export const markOrderAsPaid = (orderId, totalAmount) => {
  const database = getDb();

  // Reconcile payment history sum
  const historySum = database.getFirstSync('SELECT SUM(amount) as totalPaid FROM payment_history WHERE orderId = ?;', [orderId]);
  const currentTotalPaid = parseFloat(historySum?.totalPaid || 0);
  const diff = totalAmount - currentTotalPaid;

  if (diff > 0) {
    database.runSync(
      'INSERT INTO payment_history (orderId, amount, date, isSynced) VALUES (?, ?, ?, 0);',
      [orderId, diff, new Date().toISOString().split('T')[0]]
    );
  }

  try {
    database.runSync(
      'UPDATE orders SET advanceAmount = ?, paymentStatus = ?, isSynced = 0 WHERE id = ?;',
      [totalAmount, 'paid', orderId]
    );
  } catch(e) {
    database.runSync(
      'UPDATE orders SET advanceAmount = ?, paymentStatus = ? WHERE id = ?;',
      [totalAmount, 'paid', orderId]
    );
  }
};

export const getCustomerOrders = (customerId, callback) => {
  const database = getDb();
  const allRows = database.getAllSync('SELECT * FROM orders WHERE customerId = ? ORDER BY id DESC;', [customerId]);
  callback(allRows);
};

export const getCustomerMeasurements = (customerId, callback) => {
  const database = getDb();
  const allRows = database.getAllSync('SELECT * FROM measurements WHERE customerId = ? ORDER BY id DESC;', [customerId]);
  callback(allRows);
};

export const getPayments = (callback) => {
  const database = getDb();
  const allRows = database.getAllSync(`
    SELECT orders.*, customers.name as customerName 
    FROM orders 
    JOIN customers ON orders.customerId = customers.id 
    ORDER BY orders.id DESC;
  `);
  callback(allRows);
};

export const updateOrder = (orderId, totalAmount, advanceAmount, deliveryDate, status, paymentStatus, notes, paymentType, items = []) => {
  const database = getDb();
  
  // Reconcile payment history sum for edits where type was changed (jama <-> baki)
  const historySum = database.getFirstSync('SELECT SUM(amount) as totalPaid FROM payment_history WHERE orderId = ?;', [orderId]);
  const currentTotalPaid = parseFloat(historySum?.totalPaid || 0);
  const diff = advanceAmount - currentTotalPaid;

  if (diff !== 0) {
    database.runSync(
      'INSERT INTO payment_history (orderId, amount, date, isSynced) VALUES (?, ?, ?, 0);',
      [orderId, diff, new Date().toISOString().split('T')[0]]
    );
  }

  try {
    database.runSync(
      'UPDATE orders SET totalAmount = ?, advanceAmount = ?, deliveryDate = ?, status = ?, paymentStatus = ?, notes = ?, paymentType = ?, isSynced = 0 WHERE id = ?;',
      [totalAmount, advanceAmount, deliveryDate, status, paymentStatus, notes, paymentType, orderId]
    );
  } catch(e) {
    database.runSync(
      'UPDATE orders SET totalAmount = ?, advanceAmount = ?, deliveryDate = ?, status = ?, paymentStatus = ?, notes = ?, paymentType = ? WHERE id = ?;',
      [totalAmount, advanceAmount, deliveryDate, status, paymentStatus, notes, paymentType, orderId]
    );
  }
  
  // Update order items: simpler to delete and re-insert for now
  database.runSync('DELETE FROM order_items WHERE orderId = ?;', [orderId]);
  
  if (items && items.length > 0) {
    items.forEach(item => {
      database.runSync(
        'INSERT INTO order_items (orderId, category, itemName, itemNameKey, categoryKey, price, quantity) VALUES (?, ?, ?, ?, ?, ?, ?);',
        [orderId, item.category, item.itemName, item.itemNameKey || item.nameKey, item.categoryKey || item.catKey, item.price, item.quantity]
      );
    });
  }
};

export const updateCustomer = (customerId, name, contact, address, notes) => {
  const database = getDb();
  database.runSync(
    'UPDATE customers SET name = ?, contact = ?, address = ?, notes = ? WHERE id = ?;',
    [name, contact, address, notes, customerId]
  );
};

export const getCustomerById = (id, callback) => {
  const database = getDb();
  const row = database.getFirstSync('SELECT * FROM customers WHERE id = ?;', [id]);
  callback(row);
};

export const getCustomers = (callback) => {
  const database = getDb();
  const allRows = database.getAllSync('SELECT * FROM customers;');
  callback(allRows);
};

export const getOrders = (callback) => {
  const database = getDb();
  const allRows = database.getAllSync(`
    SELECT orders.*, customers.name as customerName, customers.contact as customerContact
    FROM orders
    JOIN customers ON orders.customerId = customers.id
    ORDER BY orders.id DESC;
  `);
  callback(allRows);
};

export const getOrderItems = (orderId, callback) => {
  const database = getDb();
  const allRows = database.getAllSync('SELECT * FROM order_items WHERE orderId = ?;', [orderId]);
  callback(allRows);
};

export const getStats = (callback) => {
  const database = getDb();
  const today = new Date().toISOString().split('T')[0];
  const stats = {
    todayOrders: database.getFirstSync("SELECT COUNT(*) as count FROM orders WHERE orderDate LIKE ?;", [today + '%']).count,
    pendingDeliveries: database.getFirstSync("SELECT COUNT(*) as count FROM orders WHERE status != 'delivered';").count,
    totalEarnings: database.getFirstSync("SELECT SUM(totalAmount) as sum FROM orders;").sum || 0,
    totalCustomers: database.getFirstSync("SELECT COUNT(*) as count FROM customers;").count,
    totalMeasurements: database.getFirstSync("SELECT COUNT(*) as count FROM measurements;").count
  };
  callback(stats);
};

export const getRecentActivity = (callback) => {
  const database = getDb();
  try {
    const activities = database.getAllSync(`
      SELECT * FROM (
        SELECT 
          'order' as type,
          o.id as id,
          c.name as customerName,
          o.totalAmount as amount,
          o.orderDate as date,
          o.status as status
        FROM orders o
        JOIN customers c ON o.customerId = c.id
        UNION ALL
        SELECT 
          'payment' as type,
          ph.id as id,
          c.name as customerName,
          ph.amount as amount,
          ph.date as date,
          'paid' as status
        FROM payment_history ph
        JOIN orders o ON ph.orderId = o.id
        JOIN customers c ON o.customerId = c.id
      )
      ORDER BY date DESC
      LIMIT 10;
    `);
    callback(activities);
  } catch (error) {
    console.error('Error fetching recent activity:', error);
    callback([]);
  }
};

export const getSetting = (key, callback) => {
  const database = getDb();
  try {
    const row = database.getFirstSync('SELECT value FROM settings WHERE key = ?;', [key]);
    callback(row ? JSON.parse(row.value) : null);
  } catch (e) {
    console.error('Error getting setting:', e);
    callback(null);
  }
};

export const setSetting = (key, value) => {
  const database = getDb();
  try {
    database.runSync(
      'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?);',
      [key, JSON.stringify(value)]
    );
  } catch (e) {
    console.error('Error setting setting:', e);
  }
};

export const hasUnsyncedData = () => {
  const database = getDb();
  try {
    const c = database.getFirstSync('SELECT COUNT(*) as count FROM customers WHERE isSynced = 0').count;
    const o = database.getFirstSync('SELECT COUNT(*) as count FROM orders WHERE isSynced = 0').count;
    const m = database.getFirstSync('SELECT COUNT(*) as count FROM measurements WHERE isSynced = 0').count;
    const p = database.getFirstSync('SELECT COUNT(*) as count FROM payment_history WHERE isSynced = 0').count;
    return (c + o + m + p) > 0;
  } catch (error) {
    console.error('Error checking unsynced data:', error);
    return false;
  }
};
