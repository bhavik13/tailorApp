"use client";

import { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import { collection, getDocs, doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import {
    Bell,
    MessageSquare,
    Users,
    Settings,
    Trash2,
    Plus,
    Save,
    Globe,
    Package,
    ChevronRight,
    TrendingUp,
    LogOut,
    LayoutDashboard,
    ShieldAlert,
    ShieldCheck,
    Ban,
    UserCheck,
    X,
    Activity,
    Ruler,
    CreditCard,
    Smartphone
} from "lucide-react";
import { auth } from "@/lib/firebase";
import { signOut } from "firebase/auth";
import { useRouter } from "next/navigation";

// Types
interface MultiLangText {
    en: string;
    gu: string;
}

interface ItemConfig {
    id: string;
    name: MultiLangText;
    price: number;
    category: string;
}

interface Tailor {
    id: string;
    name: string;
    email: string;
    status: 'active' | 'suspended' | 'pending';
    upiId?: string;
    stats?: {
        totalCustomers: number;
        totalOrders: number;
        totalMeasurements?: number;
        totalEarnings: number;
        lastSync: string;
    };
}

const DEFAULT_GLOBAL = [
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

const ActivityIndicatorIcon = () => (
    <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
);

export default function Dashboard() {
    const [activeTab, setActiveTab] = useState<"tailors" | "global" | "global-notifications" | "customer-notifications">("tailors");
    const [globalItems, setGlobalItems] = useState<ItemConfig[]>([]);
    const [tailors, setTailors] = useState<Tailor[]>([]);
    const [selectedTailor, setSelectedTailor] = useState<Tailor | null>(null);
    const [tailorConfig, setTailorConfig] = useState<ItemConfig[]>([]);
    const [tailorCustomers, setTailorCustomers] = useState<any[]>([]);
    const [tailorOrders, setTailorOrders] = useState<any[]>([]);
    const [tailorMeasurements, setTailorMeasurements] = useState<any[]>([]);
    const [tailorPayments, setTailorPayments] = useState<any[]>([]);
    const [tailorDevices, setTailorDevices] = useState<any[]>([]);
    const [globalNotifications, setGlobalNotifications] = useState<any[]>([]);
    const [customerNotifications, setCustomerNotifications] = useState<any[]>([]);
    const [globalTitle, setGlobalTitle] = useState("");
    const [globalMsg, setGlobalMsg] = useState("");
    const [customerTitle, setCustomerTitle] = useState("");
    const [customerMsg, setCustomerMsg] = useState("");
    const [sendingNotice, setSendingNotice] = useState(false);
    const [loading, setLoading] = useState(true);
    const [savingConfig, setSavingConfig] = useState(false);
    const [detailTab, setDetailTab] = useState<'overview' | 'catalog' | 'customers' | 'orders' | 'measurements' | 'payments' | 'devices'>("overview");
    const [modalConfig, setModalConfig] = useState<{
        isOpen: boolean;
        type: "customer" | "order" | "measurement" | "payment" | null;
        mode: "add" | "edit";
        data: any;
    }>({ isOpen: false, type: null, mode: "add", data: null });
    const router = useRouter();

    // Utility Component for Forms
    const InputField = ({ label, value, onChange, type = "text" }: { label: string, value: any, onChange: (v: any) => void, type?: string }) => (
        <div className="space-y-2">
            <label className="text-[10px] font-black text-indigo-400/60 uppercase tracking-widest pl-1">{label}</label>
            <input
                type={type}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className="w-full bg-white/5 border border-white/5 rounded-2xl px-5 py-4 text-white text-sm font-bold focus:outline-none focus:border-indigo-500/50 focus:bg-indigo-500/[0.03] transition-all"
            />
        </div>
    );

    useEffect(() => {
        fetchGlobalConfig();
        fetchTailors();
        fetchNotifications();
    }, []);

    const fetchNotifications = async () => {
        const globalSnap = await getDocs(collection(db, "global_notifications"));
        setGlobalNotifications(globalSnap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a: any, b: any) => (b.timestamp || "").localeCompare(a.timestamp || "")));

        const customerSnap = await getDocs(collection(db, "customer_notifications"));
        setCustomerNotifications(customerSnap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a: any, b: any) => (b.timestamp || "").localeCompare(a.timestamp || "")));
    };

    const sendGlobalNotice = async (title: string, message: string) => {
        if (!title || !message) return;
        setSendingNotice(true);
        try {
            const docId = `notice_${Date.now()}`;
            const payload = {
                id: docId,
                title,
                message,
                timestamp: new Date().toISOString()
            };
            await setDoc(doc(db, "global_notifications", docId), payload);
            setGlobalNotifications(prev => [payload, ...prev]);
            setGlobalTitle("");
            setGlobalMsg("");
            alert("Broadcast sent to all tailors!");
        } catch (e) {
            alert("Failed to send broadcast");
        } finally {
            setSendingNotice(false);
        }
    };

    const sendCustomerNotice = async (title: string, message: string) => {
        if (!title || !message) return;
        setSendingNotice(true);
        try {
            const docId = `cust_notice_${Date.now()}`;
            const payload = {
                id: docId,
                title,
                message,
                timestamp: new Date().toISOString()
            };
            await setDoc(doc(db, "customer_notifications", docId), payload);
            setCustomerNotifications(prev => [payload, ...prev]);
            setCustomerTitle("");
            setCustomerMsg("");
            alert("Broadcast sent to all customers across tailors!");
        } catch (e) {
            alert("Failed to send broadcast");
        } finally {
            setSendingNotice(false);
        }
    };

    const deleteNotice = async (type: 'global' | 'customer', id: string) => {
        if (!confirm("Are you sure?")) return;
        try {
            const collName = type === 'global' ? "global_notifications" : "customer_notifications";
            // No import needed as we have doc, deleteDoc (wait, where is deleteDoc?)
            // I'll check my imports.
            const { deleteDoc, doc: fsDoc } = await import('firebase/firestore');
            await deleteDoc(fsDoc(db, collName, id));

            if (type === 'global') {
                setGlobalNotifications(prev => prev.filter(n => n.id !== id));
            } else {
                setCustomerNotifications(prev => prev.filter(n => n.id !== id));
            }
        } catch (e) {
            alert("Delete failed");
        }
    };

    const fetchGlobalConfig = async () => {
        const docRef = doc(db, "global_settings", "default_config");
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
            setGlobalItems(docSnap.data().items || []);
        }
    };

    const seedGlobalDefaults = async () => {
        if (!confirm("Seed global defaults? This will overwrite existing defaults.")) return;
        setSavingConfig(true);
        try {
            await setDoc(doc(db, "global_settings", "default_config"), { items: DEFAULT_GLOBAL });
            setGlobalItems(DEFAULT_GLOBAL);
            alert("Global defaults seeded!");
        } finally {
            setSavingConfig(false);
        }
    };

    const fetchTailors = async () => {
        try {
            const querySnapshot = await getDocs(collection(db, "users"));
            const list: Tailor[] = [];
            querySnapshot.forEach((doc) => {
                const data = doc.data();
                list.push({
                    id: doc.id,
                    status: (data.status || 'active') as Tailor['status'],
                    name: data.name || data.email?.split('@')[0] || 'Unknown',
                    email: data.email || 'No email',
                    upiId: data.upiId || '',
                    stats: data.stats || { totalCustomers: 0, totalOrders: 0, totalEarnings: 0, totalMeasurements: 0 }
                });
            });
            setTailors(list);
        } catch (error) {
            console.error("Error fetching tailors:", error);
        } finally {
            setLoading(false);
        }
    };

    const fetchTailorDetails = async (tailor: Tailor) => {
        setLoading(true);
        setDetailTab("overview");

        // Clear previous tailor data to prevent ghosting
        setTailorConfig([]);
        setTailorCustomers([]);
        setTailorOrders([]);
        setTailorMeasurements([]);
        setTailorPayments([]);
        setTailorDevices([]);

        try {
            // 1. Fetch Fresh User Profile & Stats first
            const userRef = doc(db, "users", tailor.id);
            const userSnap = await getDoc(userRef);

            if (userSnap.exists()) {
                const freshData = userSnap.data();
                const freshTailor = {
                    ...tailor,
                    status: (freshData.status || 'active') as Tailor['status'],
                    name: freshData.name || freshData.email?.split('@')[0] || 'Unknown',
                    upiId: freshData.upiId || '',
                    stats: freshData.stats || { totalCustomers: 0, totalOrders: 0, totalEarnings: 0, totalMeasurements: 0 }
                };
                setSelectedTailor(freshTailor);
            } else {
                setSelectedTailor(tailor);
            }

            // 2. Fetch Config
            const configSnap = await getDoc(doc(db, "users", tailor.id, "config", "default_config"));
            if (configSnap.exists()) {
                setTailorConfig(configSnap.data().items || []);
            } else {
                const globalSnap = await getDoc(doc(db, "global_settings", "default_config"));
                setTailorConfig(globalSnap.exists() ? globalSnap.data().items : []);
            }

            // 3. Fetch Customers (full list for admin)
            const customersSnap = await getDocs(collection(db, "users", tailor.id, "customers"));
            const customers: any[] = [];
            customersSnap.forEach(d => customers.push({ id: d.id, ...d.data() }));
            setTailorCustomers(customers);

            // 4. Fetch Orders
            const ordersSnap = await getDocs(collection(db, "users", tailor.id, "orders"));
            const orders: any[] = [];
            ordersSnap.forEach(d => orders.push({ id: d.id, ...d.data() }));
            setTailorOrders(orders);

            // 5. Fetch Measurements
            const measurementsSnap = await getDocs(collection(db, "users", tailor.id, "measurements"));
            const measurements: any[] = [];
            measurementsSnap.forEach(d => measurements.push({ id: d.id, ...d.data() }));
            setTailorMeasurements(measurements);

            // 6. Fetch Payments
            const paymentsSnap = await getDocs(collection(db, "users", tailor.id, "payments"));
            const payments: any[] = [];
            paymentsSnap.forEach(d => payments.push({ id: d.id, ...d.data() }));
            setTailorPayments(payments);

            // 7. Fetch Devices
            const devicesSnap = await getDocs(collection(db, "users", tailor.id, "devices"));
            const devices: any[] = [];
            devicesSnap.forEach(d => devices.push({ id: d.id, ...d.data() }));
            setTailorDevices(devices);

        } catch (error) {
            console.error("Error fetching tailor details:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleSaveData = async () => {
        if (!selectedTailor || !modalConfig.type) return;
        setSavingConfig(true);
        try {
            const { setDoc, doc: fsDoc, collection: fsColl } = await import('firebase/firestore');
            const typeKey = modalConfig.type + 's' as any; // customers, orders, etc.
            const collectionRef = fsColl(db, "users", selectedTailor.id, typeKey);
            const docId = modalConfig.mode === 'edit' ? modalConfig.data.id : Math.random().toString(36).substr(2, 9);
            const docRef = fsDoc(collectionRef, docId);

            const payload = {
                ...modalConfig.data,
                id: docId,
                updatedAt: new Date().toISOString()
            };

            await setDoc(docRef, payload, { merge: true });

            // Update local state
            const stateSetters: any = {
                customer: setTailorCustomers,
                order: setTailorOrders,
                measurement: setTailorMeasurements,
                payment: setTailorPayments
            };

            const setter = stateSetters[modalConfig.type];
            if (setter) {
                setter((prev: any[]) => {
                    if (modalConfig.mode === 'edit') {
                        return prev.map(item => item.id === docId ? payload : item);
                    } else {
                        return [payload, ...prev];
                    }
                });
            }

            setModalConfig({ ...modalConfig, isOpen: false });
            alert(`${modalConfig.type.charAt(0).toUpperCase() + modalConfig.type.slice(1)} saved successfully.`);
        } catch (e) {
            console.error("Save failed:", e);
            alert("Failed to save data.");
        } finally {
            setSavingConfig(false);
        }
    };
    const saveTailorConfig = async () => {
        if (!selectedTailor) return;
        setSavingConfig(true);
        try {
            const { setDoc, doc: fsDoc } = await import('firebase/firestore');
            await setDoc(fsDoc(db, "users", selectedTailor.id, "config", "default_config"), { items: tailorConfig });
            alert("Tailor-specific config saved!");
        } catch (e) {
            alert("Error saving config");
        } finally {
            setSavingConfig(false);
        }
    };

    const deleteTailorData = async (type: 'customers' | 'orders' | 'measurements' | 'payments' | 'devices', id: string) => {
        if (!selectedTailor || !confirm(`Delete this ${type.slice(0, -1)}? This is permanent.`)) return;
        try {
            const { deleteDoc, doc: fsDoc } = await import('firebase/firestore');
            await deleteDoc(fsDoc(db, "users", selectedTailor.id, type, id));

            if (type === 'customers') setTailorCustomers(prev => prev.filter(c => c.id !== id));
            else if (type === 'orders') setTailorOrders(prev => prev.filter(o => o.id !== id));
            else if (type === 'measurements') setTailorMeasurements(prev => prev.filter(m => m.id !== id));
            else if (type === 'payments') setTailorPayments(prev => prev.filter(p => p.id !== id));
            else if (type === 'devices') setTailorDevices(prev => prev.filter(d => d.id !== id));

            alert(`${type.slice(0, -1)} deleted.`);
        } catch (e) {
            alert("Deletion failed");
        }
    };

    const approveTailor = async (tailor: Tailor) => {
        try {
            const { updateDoc, doc: fsDoc } = await import('firebase/firestore');
            await updateDoc(fsDoc(db, "users", tailor.id), { status: 'active' });
            setTailors((prev: Tailor[]) => prev.map((t: Tailor) => t.id === tailor.id ? { ...t, status: 'active' } : t));
            alert("Tailor account approved!");
        } catch (e) {
            alert("Approval failed");
        }
    };

    const toggleTailorStatus = async (tailor: Tailor) => {
        const newStatus: 'active' | 'suspended' = tailor.status === 'suspended' ? 'active' : 'suspended';
        try {
            const { updateDoc, doc: fsDoc } = await import('firebase/firestore');
            await updateDoc(fsDoc(db, "users", tailor.id), { status: newStatus });

            // Update local state
            setTailors((prev: Tailor[]) => prev.map((t: Tailor) => t.id === tailor.id ? { ...t, status: newStatus } : t));
            if (selectedTailor?.id === tailor.id) {
                setSelectedTailor({ ...selectedTailor, status: newStatus });
            }
            alert(`Tailor ${newStatus === 'active' ? 'Activated' : 'Suspended'} Successfully!`);
        } catch (e) {
            alert("Error updating status");
        }
    };

    const networkStats = {
        totalTailors: tailors.length,
        totalRevenue: tailors.reduce((acc, t) => acc + (t.stats?.totalEarnings || 0), 0),
        totalOrdersCount: tailors.reduce((acc, t) => acc + (t.stats?.totalOrders || 0), 0)
    };

    const saveGlobalConfig = async () => {
        try {
            const { setDoc, doc: fsDoc } = await import('firebase/firestore');
            await setDoc(fsDoc(db, "global_settings", "default_config"), { items: globalItems });
            alert("Settings saved globally!");
        } catch (e) {
            alert("Error saving settings");
        }
    };

    const handleLogout = async () => {
        const { signOut } = await import('firebase/auth');
        await signOut(auth);
        router.push("/login");
    };

    // Modal Form Component
    const TailorDataForm = () => {
        const [formData, setFormData] = useState(modalConfig.data || {});

        const renderFields = () => {
            switch (modalConfig.type) {
                case 'customer':
                    return (
                        <div className="space-y-6">
                            <InputField label="Name" value={formData.name} onChange={(v) => setFormData({ ...formData, name: v })} />
                            <InputField label="Contact" value={formData.contact} onChange={(v) => setFormData({ ...formData, contact: v })} />
                            <InputField label="Address" value={formData.address} onChange={(v) => setFormData({ ...formData, address: v })} />
                            <InputField label="Notes" value={formData.notes} onChange={(v) => setFormData({ ...formData, notes: v })} />
                        </div>
                    );
                case 'order':
                    return (
                        <div className="space-y-6">
                            <InputField label="Customer Name" value={formData.customerName} onChange={(v) => setFormData({ ...formData, customerName: v })} />
                            <div className="grid grid-cols-2 gap-4">
                                <InputField label="Total" type="number" value={formData.totalAmount} onChange={(v) => setFormData({ ...formData, totalAmount: v })} />
                                <InputField label="Advance" type="number" value={formData.advanceAmount} onChange={(v) => setFormData({ ...formData, advanceAmount: v })} />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-indigo-400/60 uppercase tracking-widest pl-1">Process Status</label>
                                    <select
                                        value={formData.status}
                                        onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                                        className="w-full bg-[#1e293b] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none"
                                    >
                                        <option value="pending">Pending</option>
                                        <option value="processing">Processing</option>
                                        <option value="completed">Completed</option>
                                        <option value="delivered">Delivered</option>
                                    </select>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-indigo-400/60 uppercase tracking-widest pl-1">Payment Status</label>
                                    <select
                                        value={formData.paymentStatus || 'unpaid'}
                                        onChange={(e) => setFormData({ ...formData, paymentStatus: e.target.value })}
                                        className="w-full bg-[#1e293b] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none"
                                    >
                                        <option value="unpaid">Unpaid</option>
                                        <option value="partial">Partial</option>
                                        <option value="paid">Paid</option>
                                    </select>
                                </div>
                            </div>
                            <InputField label="Delivery Date" type="date" value={formData.deliveryDate} onChange={(v) => setFormData({ ...formData, deliveryDate: v })} />
                        </div>
                    );
                case 'measurement':
                    return (
                        <div className="space-y-6">
                            <InputField label="Customer Name" value={formData.customerName} onChange={(v) => setFormData({ ...formData, customerName: v })} />
                            <InputField label="Outfit Type" value={formData.outfitType} onChange={(v) => setFormData({ ...formData, outfitType: v })} />
                            <div className="grid grid-cols-3 gap-4">
                                {['Length', 'Chest', 'Waist', 'Hip', 'Shoulder', 'Sleeve'].map(field => (
                                    <InputField
                                        key={field}
                                        label={field}
                                        value={formData.data?.[field] || ""}
                                        onChange={(v) => setFormData({ ...formData, data: { ...(formData.data || {}), [field]: v } })}
                                    />
                                ))}
                            </div>
                        </div>
                    );
                case 'payment':
                    return (
                        <div className="space-y-6">
                            <InputField label="Order ID" value={formData.orderId} onChange={(v) => setFormData({ ...formData, orderId: v })} />
                            <InputField label="Amount" type="number" value={formData.amount} onChange={(v) => setFormData({ ...formData, amount: v })} />
                            <InputField label="Date" type="date" value={formData.date} onChange={(v) => setFormData({ ...formData, date: v })} />
                        </div>
                    );
                default: return null;
            }
        };

        return (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 backdrop-blur-xl bg-black/40">
                <div className="bg-[#0f172a] border border-white/10 w-full max-w-2xl rounded-[3rem] p-12 shadow-[0_0_100px_rgba(79,70,229,0.2)]">
                    <div className="flex justify-between items-center mb-10">
                        <h3 className="text-3xl font-black text-white tracking-tighter">
                            {modalConfig.mode === 'add' ? 'New' : 'Edit'} {modalConfig.type}
                        </h3>
                        <button onClick={() => setModalConfig({ ...modalConfig, isOpen: false })} className="p-3 bg-white/5 rounded-2xl hover:bg-white/10 transition-colors">
                            <X size={24} />
                        </button>
                    </div>
                    {renderFields()}
                    <div className="mt-12 flex space-x-6">
                        <button
                            onClick={() => setModalConfig({ ...modalConfig, isOpen: false })}
                            className="flex-1 px-8 py-4 bg-white/5 hover:bg-white/10 rounded-2xl transition-all text-sm font-black text-gray-400"
                        >
                            CANCEL
                        </button>
                        <button
                            onClick={() => {
                                setModalConfig({ ...modalConfig, data: formData });
                                // We need to trigger the save with the *fresh* formData
                                // Since state updates are async, we'll pass it directly or use a better pattern
                                // For simplicity here, let's just use the current handleSaveData but modified to take data
                                saveDataImmediate(formData);
                            }}
                            className="flex-3 px-12 py-4 bg-indigo-600 hover:bg-indigo-500 shadow-xl shadow-indigo-600/20 rounded-2xl transition-all text-sm font-black text-white"
                        >
                            {savingConfig ? 'SAVING...' : 'SAVE RECORD'}
                        </button>
                    </div>
                </div>
            </div>
        );
    };

    const saveDataImmediate = async (data: any) => {
        if (!selectedTailor || !modalConfig.type) return;
        setSavingConfig(true);
        try {
            const { setDoc, doc: fsDoc, collection: fsColl } = await import('firebase/firestore');
            const typeKey = modalConfig.type + 's' as any;
            const collectionRef = fsColl(db, "users", selectedTailor.id, typeKey);
            const docId = modalConfig.mode === 'edit' ? data.id : Math.random().toString(36).substr(2, 9);
            const docRef = fsDoc(collectionRef, docId);

            const payload = {
                ...data,
                id: docId,
                updatedAt: new Date().toISOString()
            };

            await setDoc(docRef, payload, { merge: true });

            const setterMap: any = {
                customer: setTailorCustomers,
                order: setTailorOrders,
                measurement: setTailorMeasurements,
                payment: setTailorPayments
            };

            const setter = setterMap[modalConfig.type];
            if (setter) {
                setter((prev: any[]) => {
                    if (modalConfig.mode === 'edit') {
                        return prev.map(item => item.id === docId ? payload : item);
                    } else {
                        return [payload, ...prev];
                    }
                });
            }

            setModalConfig({ ...modalConfig, isOpen: false });
            alert("Record saved successfully.");
        } catch (e) {
            console.error("Save failed:", e);
            alert("Failed to save data.");
        } finally {
            setSavingConfig(false);
        }
    };

    return (
        <div className="flex min-h-screen bg-[#020617] text-gray-200 font-sans">
            {/* Sidebar */}
            <aside className="w-80 bg-[#0f172a] border-r border-white/5 flex flex-col p-8 space-y-10">
                <div className="flex items-center space-x-4 px-2">
                    <div className="w-12 h-12 bg-gradient-to-tr from-indigo-600 to-violet-600 rounded-2xl flex items-center justify-center shadow-2xl shadow-indigo-500/20 transform -rotate-3">
                        <LayoutDashboard className="w-7 h-7 text-white" />
                    </div>
                    <div className="flex flex-col">
                        <span className="text-xl font-black text-white tracking-tight">SUPERADMIN</span>
                        <span className="text-[10px] text-indigo-400 font-bold uppercase tracking-[0.2em]">Network Control</span>
                    </div>
                </div>

                <nav className="flex-1 space-y-3">
                    <button
                        onClick={() => { setActiveTab("tailors"); setSelectedTailor(null); }}
                        className={`w-full flex items-center space-x-4 px-5 py-4 rounded-2xl transition-all ${activeTab === 'tailors' ? 'bg-indigo-600/15 text-indigo-400 border border-indigo-600/20' : 'text-gray-500 hover:text-gray-300 hover:bg-white/5'}`}
                    >
                        <Users size={20} />
                        <span className="font-bold text-sm">Tailor Network</span>
                    </button>
                    <button
                        onClick={() => { setActiveTab("global"); setSelectedTailor(null); }}
                        className={`w-full flex items-center space-x-4 px-5 py-4 rounded-2xl transition-all ${activeTab === 'global' ? 'bg-indigo-600/15 text-indigo-400 border border-indigo-600/20' : 'text-gray-500 hover:text-gray-300 hover:bg-white/5'}`}
                    >
                        <Settings size={20} />
                        <span className="font-bold text-sm">Global Catalog</span>
                    </button>
                    <button
                        onClick={() => { setActiveTab("global-notifications"); setSelectedTailor(null); }}
                        className={`w-full flex items-center space-x-4 px-5 py-4 rounded-2xl transition-all ${activeTab === 'global-notifications' ? 'bg-indigo-600/15 text-indigo-400 border border-indigo-600/20' : 'text-gray-500 hover:text-gray-300 hover:bg-white/5'}`}
                    >
                        <Bell size={20} />
                        <span className="font-bold text-sm">Global Notifications</span>
                    </button>
                    <button
                        onClick={() => { setActiveTab("customer-notifications"); setSelectedTailor(null); }}
                        className={`w-full flex items-center space-x-4 px-5 py-4 rounded-2xl transition-all ${activeTab === 'customer-notifications' ? 'bg-indigo-600/15 text-indigo-400 border border-indigo-600/20' : 'text-gray-500 hover:text-gray-300 hover:bg-white/5'}`}
                    >
                        <MessageSquare size={20} />
                        <span className="font-bold text-sm">Customer Broadcaster</span>
                    </button>
                </nav>

                <div className="pt-8 border-t border-white/5">
                    <button onClick={handleLogout} className="flex items-center space-x-4 px-5 py-4 text-red-400/60 hover:text-red-400 transition-colors w-full group">
                        <LogOut size={20} className="group-hover:-translate-x-1 transition-transform" />
                        <span className="text-sm font-bold">Sign Out</span>
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 p-12 overflow-y-auto bg-gradient-to-br from-[#0f172a]/20 via-transparent to-transparent relative">
                {modalConfig.isOpen && <TailorDataForm />}
                {selectedTailor ? (
                    <div className="max-w-6xl mx-auto space-y-10 animate-in fade-in slide-in-from-bottom-8 duration-500">
                        <div className="flex justify-between items-center">
                            <button
                                onClick={() => setSelectedTailor(null)}
                                className="flex items-center text-gray-400 hover:text-white transition-all group"
                            >
                                <div className="p-2 bg-white/5 rounded-xl mr-4 group-hover:bg-white/10">
                                    <ChevronRight className="rotate-180" size={18} />
                                </div>
                                <span className="font-bold uppercase tracking-widest text-[10px]">Return to Network</span>
                            </button>

                            <div className="flex space-x-4">
                                {selectedTailor.status === 'pending' && (
                                    <button
                                        onClick={() => approveTailor(selectedTailor)}
                                        className="flex items-center space-x-3 px-6 py-3 rounded-2xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-500 transition-all shadow-xl shadow-emerald-600/20"
                                    >
                                        <UserCheck size={18} />
                                        <span>Approve Registration</span>
                                    </button>
                                )}
                                <button
                                    onClick={() => toggleTailorStatus(selectedTailor)}
                                    className={`flex items-center space-x-3 px-6 py-3 rounded-2xl font-bold text-sm border transition-all ${selectedTailor.status === 'suspended'
                                        ? 'bg-indigo-500/10 text-indigo-500 border-indigo-500/20 hover:bg-indigo-500 hover:text-white'
                                        : 'bg-red-500/10 text-red-500 border-red-500/20 hover:bg-red-500 hover:text-white'
                                        }`}
                                >
                                    {selectedTailor.status === 'suspended' ? (
                                        <><UserCheck size={18} /><span>Re-Activate Tailor</span></>
                                    ) : (
                                        <><Ban size={18} /><span>Ban/Suspend Tailor</span></>
                                    )}
                                </button>
                            </div>
                        </div>

                        <div className="bg-[#1e293b]/50 backdrop-blur-3xl border border-white/10 rounded-[3rem] p-12 flex items-center space-x-12 shadow-[0_0_80px_rgba(79,70,229,0.05)] relative overflow-hidden">
                            <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-indigo-600/5 rounded-full blur-[120px] -mr-64 -mt-64" />
                            <div className={`w-32 h-32 bg-gradient-to-tr ${selectedTailor.status === 'suspended' ? 'from-red-500 to-orange-600' : 'from-indigo-500 to-violet-600'} rounded-[2.5rem] flex items-center justify-center text-white text-5xl font-black shadow-2xl shadow-indigo-600/20`}>
                                {selectedTailor.name?.[0]?.toUpperCase()}
                            </div>
                            <div className="flex-1">
                                <div className="flex items-center space-x-4 mb-3">
                                    <h1 className="text-5xl font-black text-white tracking-tighter">{selectedTailor.name}</h1>
                                    <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${selectedTailor.status === 'suspended'
                                        ? 'bg-red-500/10 text-red-400 border-red-500/20'
                                        : 'bg-green-500/10 text-green-400 border-green-500/20'
                                        }`}>
                                        {selectedTailor.status === 'suspended' ? 'SUSPENDED' : 'ACTIVE'}
                                    </span>
                                </div>
                                <p className="text-indigo-400 text-lg font-bold mb-2 opacity-80">{selectedTailor.email}</p>
                                <div className="flex items-center text-gray-500 text-xs font-bold space-x-4">
                                    <span className="flex items-center"><Package size={14} className="mr-2" /> ID: {String(selectedTailor.id).slice(0, 8)}</span>
                                    <span className="flex items-center"><Globe size={14} className="mr-2" /> Last Sync: {selectedTailor.stats?.lastSync ? new Date(selectedTailor.stats.lastSync).toLocaleString() : 'Never'}</span>
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                            {[
                                { label: "Total Revenue", value: `₹${selectedTailor.stats?.totalEarnings?.toLocaleString() || 0}`, icon: TrendingUp, color: "emerald", desc: "Lifetime gross earnings" },
                                { label: "Client Base", value: selectedTailor.stats?.totalCustomers || 0, icon: Users, color: "blue", desc: "Total unique customers" },
                                { label: "Order Volume", value: selectedTailor.stats?.totalOrders || 0, icon: Package, color: "indigo", desc: "Total orders processed" }
                            ].map((stat, i) => (
                                <div key={i} className="bg-[#0f172a] border border-white/5 p-10 rounded-[2.5rem] shadow-2xl group hover:border-indigo-500/30 transition-all">
                                    <div className={`w-14 h-14 bg-${stat.color}-500/10 rounded-2xl flex items-center justify-center text-${stat.color}-400 mb-8`}>
                                        <stat.icon size={28} />
                                    </div>
                                    <p className="text-gray-500 text-xs font-black mb-1 uppercase tracking-widest">{stat.label}</p>
                                    <p className="text-4xl font-black text-white mb-2">{stat.value}</p>
                                    <p className="text-gray-600 text-xs font-medium">{stat.desc}</p>
                                </div>
                            ))}
                        </div>

                        {/* Sub-Tab Bar */}
                        <div className="flex space-x-2 bg-white/5 p-2 rounded-2xl border border-white/5 overflow-x-auto no-scrollbar">
                            {[
                                { id: 'overview', label: 'Network Node', icon: Activity },
                                { id: 'catalog', label: 'Catalog', icon: Settings },
                                { id: 'customers', label: 'Clients', icon: Users },
                                { id: 'orders', label: 'Process', icon: Package },
                                { id: 'measurements', label: 'Archive', icon: Ruler },
                                { id: 'payments', label: 'Ledger', icon: CreditCard },
                                { id: 'devices', label: 'Terminals', icon: Smartphone }
                            ].map((tab) => (
                                <button
                                    key={tab.id}
                                    onClick={() => setDetailTab(tab.id as any)}
                                    className={`flex items-center space-x-3 px-6 py-3 rounded-xl font-bold text-xs transition-all whitespace-nowrap ${detailTab === tab.id ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30' : 'text-gray-500 hover:text-gray-300 hover:bg-white/5'}`}
                                >
                                    <tab.icon size={16} />
                                    <span>{tab.label}</span>
                                </button>
                            ))}
                        </div>

                        {detailTab === 'overview' && (
                            <div className="space-y-10 animate-in fade-in duration-500">
                                {selectedTailor.status === 'suspended' && (
                                    <div className="bg-red-500/5 border border-red-500/10 rounded-[2.5rem] p-12 flex items-center space-x-8">
                                        <div className="p-4 bg-red-500/10 rounded-2xl text-red-500">
                                            <ShieldAlert size={32} />
                                        </div>
                                        <div>
                                            <h3 className="text-xl font-black text-red-400 mb-2 underline">Restriction Notice</h3>
                                            <p className="text-gray-500 font-medium">This tailor is currently barred from syncing data or accessing the cloud. Local data on their device remains preserved but isolated from the network.</p>
                                        </div>
                                    </div>
                                )}
                                
                                <div className="bg-[#0f172a] border border-white/5 rounded-[3rem] p-10 shadow-2xl">
                                    <h3 className="text-xl font-black text-white mb-6 flex items-center">
                                        <Activity size={20} className="mr-3 text-indigo-400" />
                                        Tailor Configuration
                                    </h3>
                                    <div className="flex items-end space-x-4">
                                        <div className="flex-1">
                                            <InputField 
                                                label="UPI ID (for payments)" 
                                                value={selectedTailor.upiId || ""} 
                                                onChange={(v) => setSelectedTailor({...selectedTailor, upiId: v})} 
                                            />
                                        </div>
                                        <button
                                            disabled={savingConfig}
                                            onClick={async () => {
                                                setSavingConfig(true);
                                                try {
                                                    const { updateDoc, doc: fsDoc } = await import('firebase/firestore');
                                                    await updateDoc(fsDoc(db, "users", selectedTailor.id), { upiId: selectedTailor.upiId || "" });
                                                    alert("UPI ID updated successfully!");
                                                } catch(e) {
                                                    alert("Error updating UPI ID");
                                                } finally {
                                                    setSavingConfig(false);
                                                }
                                            }}
                                            className="px-6 py-4 bg-indigo-600 hover:bg-indigo-500 rounded-2xl text-xs font-black text-white transition-all shadow-xl"
                                        >
                                            {savingConfig ? 'SAVING...' : 'SAVE UPI'}
                                        </button>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                                    <div className="bg-[#0f172a] border border-white/5 rounded-[3rem] p-10 shadow-2xl">
                                        <h3 className="text-xl font-black text-white mb-6 flex items-center">
                                            <Users size={20} className="mr-3 text-indigo-400" />
                                            Tailor's Customer Base
                                        </h3>
                                        <div className="space-y-4">
                                            {tailorCustomers.slice(0, 5).map((c, i) => (
                                                <div key={i} className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/5 group">
                                                    <div>
                                                        <p className="font-bold text-white text-sm">{c.name}</p>
                                                        <p className="text-gray-500 text-[10px] font-medium tracking-widest uppercase">{c.contact}</p>
                                                    </div>
                                                    <div className="flex items-center space-x-4">
                                                        <div className="text-right">
                                                            <p className="text-[10px] text-gray-500 uppercase tracking-widest font-black">Registered</p>
                                                            <p className="text-xs font-bold text-indigo-400">{new Date(c.createdAt).toLocaleDateString()}</p>
                                                        </div>
                                                        <button
                                                            onClick={() => deleteTailorData('customers', c.id)}
                                                            className="p-2 bg-red-500/5 text-red-500/40 hover:text-red-500 hover:bg-red-500/10 rounded-xl opacity-0 group-hover:opacity-100 transition-all"
                                                        >
                                                            <Trash2 size={14} />
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                            {tailorCustomers.length === 0 && <p className="text-gray-600 text-sm text-center py-4">No customers synced yet.</p>}
                                        </div>
                                    </div>

                                    <div className="bg-[#0f172a] border border-white/5 rounded-[3rem] p-10 shadow-2xl">
                                        <h3 className="text-xl font-black text-white mb-6 flex items-center">
                                            <Package size={20} className="mr-3 text-violet-400" />
                                            Active Processings
                                        </h3>
                                        <div className="space-y-4">
                                            {tailorOrders.slice(0, 5).map((o, i) => (
                                                <div key={i} className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/5 group">
                                                    <div>
                                                        <p className="font-bold text-white text-sm">Order #{o.id}</p>
                                                        <p className="text-gray-500 text-[10px] font-medium tracking-widest uppercase">{o.status}</p>
                                                    </div>
                                                    <div className="flex items-center space-x-4">
                                                        <div className="text-right">
                                                            <p className="text-lg font-black text-emerald-400">₹{o.totalAmount}</p>
                                                            <p className="text-[10px] text-gray-500 uppercase tracking-widest font-black">Value</p>
                                                        </div>
                                                        <button
                                                            onClick={() => deleteTailorData('orders', o.id)}
                                                            className="p-2 bg-red-500/5 text-red-500/40 hover:text-red-500 hover:bg-red-500/10 rounded-xl opacity-0 group-hover:opacity-100 transition-all"
                                                        >
                                                            <Trash2 size={14} />
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                            {tailorOrders.length === 0 && <p className="text-gray-600 text-sm text-center py-4">No orders synced yet.</p>}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {detailTab === 'catalog' && (
                            <div className="space-y-8 bg-[#0f172a] border border-white/5 rounded-[3rem] p-12 shadow-2xl animate-in fade-in duration-500">
                                <div className="flex justify-between items-center">
                                    <div>
                                        <h2 className="text-3xl font-black text-white tracking-tighter mb-2">Tailor Catalog Overrides</h2>
                                        <p className="text-gray-500 text-sm font-medium">Add, Remove or Edit specific services for this user.</p>
                                    </div>
                                    <div className="flex space-x-4">
                                        <button
                                            onClick={() => {
                                                const newItem = {
                                                    id: `svc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
                                                    name: { en: "New Service", gu: "નવી સેવા" },
                                                    price: 0,
                                                    category: "dress"
                                                };
                                                setTailorConfig(prev => [newItem, ...prev]);
                                            }}
                                            className="flex items-center space-x-3 px-6 py-3 bg-white/5 hover:bg-white/10 rounded-2xl transition-all text-xs font-black text-gray-300 border border-white/5"
                                        >
                                            <Plus size={16} />
                                            <span>ADD SERVICE</span>
                                        </button>
                                        <button
                                            onClick={saveTailorConfig}
                                            disabled={savingConfig}
                                            className="flex items-center space-x-3 px-8 py-4 bg-indigo-600 hover:bg-indigo-500 shadow-xl shadow-indigo-600/20 rounded-2xl transition-all text-sm font-black text-white"
                                        >
                                            {savingConfig ? <ActivityIndicatorIcon /> : <Save size={18} />}
                                            <span>{savingConfig ? 'SAVING...' : 'SAVE CHANGES'}</span>
                                        </button>
                                    </div>
                                </div>
                                {/* ... Catalog Table ... */}
                                <div className="bg-white/5 rounded-2xl overflow-hidden">
                                    <table className="w-full text-left">
                                        <thead>
                                            <tr className="bg-white/5 text-gray-500 text-[10px] font-black uppercase tracking-widest border-b border-white/5">
                                                <th className="px-8 py-4">Service</th>
                                                <th className="px-8 py-4">Price (₹)</th>
                                                <th className="px-8 py-4">Category</th>
                                                <th className="px-8 py-4"></th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-white/5">
                                            {tailorConfig.map((item, idx) => (
                                                <tr key={item.id} className="hover:bg-white/5 transition-colors group">
                                                    <td className="px-8 py-4">
                                                        <div className="flex flex-col">
                                                            <input
                                                                type="text"
                                                                value={item.name.en}
                                                                onChange={(e) => {
                                                                    const newVal = e.target.value;
                                                                    setTailorConfig(prev => prev.map((it, i) =>
                                                                        i === idx ? { ...it, name: { ...it.name, en: newVal } } : it
                                                                    ));
                                                                }}
                                                                className="bg-transparent border-none focus:outline-none focus:text-indigo-400 font-bold text-gray-300 text-sm py-0.5"
                                                            />
                                                            <input
                                                                type="text"
                                                                value={item.name.gu}
                                                                onChange={(e) => {
                                                                    const newVal = e.target.value;
                                                                    setTailorConfig(prev => prev.map((it, i) =>
                                                                        i === idx ? { ...it, name: { ...it.name, gu: newVal } } : it
                                                                    ));
                                                                }}
                                                                className="bg-transparent border-none focus:outline-none focus:text-indigo-400 text-xs text-gray-500 py-0.5"
                                                            />
                                                        </div>
                                                    </td>
                                                    <td className="px-8 py-4 text-indigo-400 font-black">
                                                        ₹<input
                                                            type="number"
                                                            value={item.price}
                                                            onChange={(e) => {
                                                                const newVal = parseInt(e.target.value) || 0;
                                                                setTailorConfig(prev => prev.map((it, i) =>
                                                                    i === idx ? { ...it, price: newVal } : it
                                                                ));
                                                            }}
                                                            className="bg-[#1e293b] border border-white/10 rounded-lg px-3 py-1.5 ml-1 w-24"
                                                        />
                                                    </td>
                                                    <td className="px-8 py-4">
                                                        <select
                                                            value={item.category}
                                                            onChange={(e) => {
                                                                const newVal = e.target.value;
                                                                setTailorConfig(prev => prev.map((it, i) =>
                                                                    i === idx ? { ...it, category: newVal } : it
                                                                ));
                                                            }}
                                                            className="bg-transparent border-none focus:outline-none text-xs font-bold text-gray-500 uppercase"
                                                        >
                                                            <option value="dress">Dress</option>
                                                            <option value="blouse">Blouse</option>
                                                            <option value="astar">Astar</option>
                                                            <option value="other">Other</option>
                                                        </select>
                                                    </td>
                                                    <td className="px-8 py-4 text-right">
                                                        <button
                                                            onClick={() => setTailorConfig(prev => prev.filter((_, i) => i !== idx))}
                                                            className="p-3 bg-red-500/5 text-red-500/40 hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-all"
                                                        >
                                                            <Trash2 size={18} />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}

                        {detailTab === 'customers' && (
                            <div className="space-y-8 animate-in fade-in duration-500">
                                <div className="flex justify-between items-center">
                                    <h2 className="text-3xl font-black text-white tracking-tighter">Customer Management</h2>
                                    <button
                                        onClick={() => setModalConfig({ isOpen: true, type: "customer", mode: "add", data: { name: "", contact: "", address: "", notes: "", createdAt: new Date().toISOString() } })}
                                        className="flex items-center space-x-3 px-6 py-3 bg-indigo-600 rounded-2xl text-xs font-black text-white hover:bg-indigo-500 transition-all"
                                    >
                                        <Plus size={16} />
                                        <span>ADD CUSTOMER</span>
                                    </button>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                                    {tailorCustomers.map(c => (
                                        <div key={c.id} className="bg-[#0f172a] border border-white/5 p-8 rounded-[2.5rem] group hover:border-indigo-500/40 transition-all">
                                            <div className="flex justify-between items-start mb-6">
                                                <div className="w-12 h-12 bg-indigo-500/10 rounded-xl flex items-center justify-center text-indigo-400 text-xl font-black">
                                                    {c.name[0]}
                                                </div>
                                                <div className="flex space-x-2 opacity-0 group-hover:opacity-100 transition-all">
                                                    <button onClick={() => setModalConfig({ isOpen: true, type: "customer", mode: "edit", data: c })} className="p-2 text-gray-500 hover:text-indigo-400">
                                                        <Settings size={14} />
                                                    </button>
                                                    <button onClick={() => deleteTailorData('customers', c.id)} className="p-2 text-gray-500 hover:text-red-400">
                                                        <Trash2 size={14} />
                                                    </button>
                                                </div>
                                            </div>
                                            <h4 className="text-lg font-black text-white mb-1">{c.name}</h4>
                                            <p className="text-gray-500 text-xs font-bold mb-4 uppercase tracking-widest">{c.contact}</p>
                                            <div className="pt-4 border-t border-white/5 flex justify-between text-[10px] font-black text-gray-600 uppercase tracking-tighter">
                                                <span>Added {new Date(c.createdAt).toLocaleDateString()}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {detailTab === 'orders' && (
                            <div className="space-y-8 animate-in fade-in duration-500">
                                <div className="flex justify-between items-center">
                                    <h2 className="text-3xl font-black text-white tracking-tighter">Order Processing</h2>
                                    <button
                                        onClick={() => setModalConfig({ isOpen: true, type: "order", mode: "add", data: { customerId: "", customerName: "", totalAmount: 0, advanceAmount: 0, status: 'pending', deliveryDate: new Date().toISOString(), items: [] } })}
                                        className="flex items-center space-x-3 px-6 py-3 bg-indigo-600 rounded-2xl text-xs font-black text-white hover:bg-indigo-500 transition-all"
                                    >
                                        <Plus size={16} />
                                        <span>CREATE ORDER</span>
                                    </button>
                                </div>
                                <div className="bg-[#0f172a] border border-white/5 rounded-[2.5rem] overflow-hidden">
                                    <table className="w-full text-left">
                                        <thead className="bg-white/5 text-gray-500 text-[10px] font-black uppercase tracking-widest">
                                            <tr>
                                                <th className="px-10 py-6">Order ID</th>
                                                <th className="px-10 py-6">Customer</th>
                                                <th className="px-10 py-6">Value</th>
                                                <th className="px-10 py-6">Status</th>
                                                <th className="px-10 py-6">Payment</th>
                                                <th className="px-10 py-6">Delivery</th>
                                                <th className="px-10 py-6 text-right">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-white/5">
                                            {tailorOrders.map(o => (
                                                <tr key={o.id} className="hover:bg-white/5 transition-colors group">
                                                    <td className="px-10 py-6 font-mono text-[10px] text-gray-500">#{String(o.id || '').slice(-8)}</td>
                                                    <td className="px-10 py-6 font-bold text-white text-sm">
                                                        {o.customerName || tailorCustomers.find(c => String(c.id) === String(o.customerId))?.name || "Guest"}
                                                    </td>
                                                    <td className="px-10 py-6 font-black text-emerald-400">₹{o.totalAmount}</td>
                                                    <td className="px-10 py-6">
                                                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase border ${o.status === 'delivered' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-amber-500/10 text-amber-400 border-amber-500/20'}`}>
                                                            {o.status}
                                                        </span>
                                                    </td>
                                                    <td className="px-10 py-6">
                                                        {(() => {
                                                            const balance = (o.totalAmount || 0) - (o.advanceAmount || 0);
                                                            const status = balance <= 0 ? 'paid' : (o.advanceAmount > 0 ? 'partial' : 'unpaid');
                                                            const colorClass = status === 'paid' ? 'bg-green-500/10 text-green-400 border-green-500/20' :
                                                                status === 'partial' ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' :
                                                                    'bg-red-500/10 text-red-400 border-red-500/20';
                                                            return (
                                                                <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase border ${colorClass}`}>
                                                                    {status}
                                                                </span>
                                                            );
                                                        })()}
                                                    </td>
                                                    <td className="px-10 py-6 text-xs text-gray-400 font-bold">{o.deliveryDate}</td>
                                                    <td className="px-10 py-6 text-right">
                                                        <div className="flex justify-end space-x-3 opacity-0 group-hover:opacity-100 transition-all">
                                                            <button onClick={() => setModalConfig({ isOpen: true, type: "order", mode: "edit", data: o })} className="p-2 text-indigo-400 hover:bg-indigo-400/10 rounded-lg"><Settings size={14} /></button>
                                                            <button onClick={() => deleteTailorData('orders', o.id)} className="p-2 text-red-500 hover:bg-red-500/10 rounded-lg"><Trash2 size={14} /></button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}

                        {detailTab === 'measurements' && (
                            <div className="space-y-8 animate-in fade-in duration-500">
                                <div className="flex justify-between items-center">
                                    <h2 className="text-3xl font-black text-white tracking-tighter">Measurement Archive</h2>
                                    <button
                                        onClick={() => setModalConfig({ isOpen: true, type: "measurement", mode: "add", data: { customerId: "", customerName: "", outfitType: "blouse", data: {}, date: new Date().toISOString() } })}
                                        className="flex items-center space-x-3 px-6 py-3 bg-indigo-600 rounded-2xl text-xs font-black text-white hover:bg-indigo-500 transition-all"
                                    >
                                        <Plus size={16} />
                                        <span>NEW RECORD</span>
                                    </button>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                    {tailorMeasurements.map(m => (
                                        <div key={m.id} className="bg-[#0f172a] border border-white/5 p-10 rounded-[2.5rem] group hover:border-indigo-500/40 transition-all box-border">
                                            <div className="flex justify-between items-start mb-8">
                                                <div>
                                                    <h4 className="text-xl font-black text-white mb-1 uppercase tracking-tighter">{m.outfitType}</h4>
                                                    <p className="text-gray-500 text-xs font-medium">Customer: <span className="text-indigo-400 font-bold">{m.customerName || (tailorCustomers.find(c => String(c.id) === String(m.customerId))?.name) || "Guest"}</span></p>
                                                </div>
                                                <div className="flex space-x-2 text-gray-500 opacity-0 group-hover:opacity-100 transition-all">
                                                    <button onClick={() => setModalConfig({ isOpen: true, type: "measurement", mode: "edit", data: m })}><Settings size={16} /></button>
                                                    <button onClick={() => deleteTailorData('measurements', m.id)} className="text-red-400"><Trash2 size={16} /></button>
                                                </div>
                                            </div>
                                            <div className="grid grid-cols-3 gap-6">
                                                {Object.entries(m.data || {}).map(([key, val]: any) => (
                                                    <div key={key} className="space-y-1">
                                                        <p className="text-[10px] text-gray-600 font-black uppercase tracking-widest">{key}</p>
                                                        <p className="text-sm font-black text-gray-300">{val || '-'}</p>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {detailTab === 'payments' && (
                            <div className="space-y-8 animate-in fade-in duration-500">
                                <div className="flex justify-between items-center">
                                    <h2 className="text-3xl font-black text-white tracking-tighter">Ledger & Payments</h2>
                                    <button
                                        onClick={() => setModalConfig({ isOpen: true, type: "payment", mode: "add", data: { orderId: "", amount: 0, date: new Date().toISOString() } })}
                                        className="flex items-center space-x-3 px-6 py-3 bg-indigo-600 rounded-2xl text-xs font-black text-white hover:bg-indigo-500 transition-all"
                                    >
                                        <Plus size={16} />
                                        <span>POST PAYMENT</span>
                                    </button>
                                </div>
                                <div className="bg-[#0f172a] border border-white/5 rounded-[2.5rem] overflow-hidden">
                                    <table className="w-full text-left">
                                        <thead className="bg-white/5 text-gray-500 text-[10px] font-black uppercase tracking-widest">
                                            <tr>
                                                <th className="px-10 py-6">Ref ID</th>
                                                <th className="px-10 py-6">Order ID</th>
                                                <th className="px-10 py-6">Amount</th>
                                                <th className="px-10 py-6">Status</th>
                                                <th className="px-10 py-6">Date</th>
                                                <th className="px-10 py-6 text-right">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-white/5">
                                            {tailorPayments.map(p => {
                                                const order = tailorOrders.find(o => String(o.id) === String(p.orderId));
                                                const customer = tailorCustomers.find(c => String(c.id) === String(order?.customerId));
                                                return (
                                                    <tr key={p.id} className="hover:bg-white/5 transition-colors group">
                                                        <td className="px-10 py-6 font-mono text-[10px] text-gray-600">#{String(p.id || '').slice(-6)}</td>
                                                        <td className="px-10 py-6">
                                                            <p className="text-sm font-bold text-gray-400">#ORD{String(p.orderId || '').slice(-6)}</p>
                                                            <p className="text-[10px] text-indigo-400/60 uppercase font-black">{customer?.name || "Unknown client"}</p>
                                                        </td>
                                                        <td className="px-10 py-6 text-lg font-black text-emerald-400">₹{p.amount}</td>
                                                        <td className="px-10 py-6">
                                                            {(() => {
                                                                const balance = (order?.totalAmount || 0) - (order?.advanceAmount || 0);
                                                                const status = balance <= 0 ? 'paid' : (order?.advanceAmount > 0 ? 'partial' : 'unpaid');
                                                                const colorClass = status === 'paid' ? 'bg-green-500/10 text-green-400 border-green-500/20' :
                                                                    status === 'partial' ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' :
                                                                        'bg-red-500/10 text-red-400 border-red-500/20';
                                                                return (
                                                                    <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase border ${colorClass}`}>
                                                                        {status}
                                                                    </span>
                                                                );
                                                            })()}
                                                        </td>
                                                        <td className="px-10 py-6 text-xs text-gray-500 font-bold">{p.date}</td>
                                                        <td className="px-10 py-6 text-right">
                                                            <button onClick={() => deleteTailorData('payments', p.id)} className="p-2 text-red-500 opacity-0 group-hover:opacity-100 transition-all">
                                                                <Trash2 size={16} />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                        {detailTab === 'devices' && (
                            <div className="space-y-8 animate-in fade-in duration-500">
                                <div className="flex justify-between items-center">
                                    <h2 className="text-3xl font-black text-white tracking-tighter">Login Terminals</h2>
                                    <p className="text-gray-500 text-sm font-medium">Logged history of devices used by {selectedTailor.name}</p>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                                    {tailorDevices.map(d => (
                                        <div key={d.id} className="bg-[#0f172a] border border-white/5 p-8 rounded-[2.5rem] group hover:border-indigo-500/40 transition-all">
                                            <div className="flex justify-between items-start mb-6">
                                                <div className="w-12 h-12 bg-indigo-500/10 rounded-xl flex items-center justify-center text-indigo-400">
                                                    <Smartphone size={24} />
                                                </div>
                                                <div className="bg-emerald-500/10 text-emerald-500 text-[10px] font-black px-3 py-1 rounded-full border border-emerald-500/20">
                                                    VERIFIED
                                                </div>
                                            </div>
                                            <h4 className="text-lg font-black text-white mb-1">{d.deviceName || d.modelName}</h4>
                                            <p className="text-gray-500 text-[10px] font-bold mb-4 uppercase tracking-widest">{d.manufacturer} {d.brand}</p>

                                            <div className="space-y-4 pt-4 border-t border-white/5">
                                                <div className="flex justify-between text-[10px] font-black uppercase tracking-tighter">
                                                    <span className="text-gray-600">OS Platform</span>
                                                    <span className="text-gray-400">{d.osName} {d.osVersion}</span>
                                                </div>
                                                <div className="flex justify-between text-[10px] font-black uppercase tracking-tighter">
                                                    <span className="text-gray-600">Memory</span>
                                                    <span className="text-gray-400">{Math.round((d.totalMemory || 0) / (1024 * 1024 * 1024))} GB RAM</span>
                                                </div>
                                                <div className="flex justify-between text-[10px] font-black uppercase tracking-tighter">
                                                    <span className="text-gray-600">Last Active</span>
                                                    <span className="text-indigo-400">{new Date(d.lastLogin).toLocaleString()}</span>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                    {tailorDevices.length === 0 && (
                                        <div className="col-span-full py-20 bg-white/5 rounded-[2.5rem] border border-dashed border-white/10 flex flex-col items-center justify-center text-gray-500">
                                            <Smartphone size={40} className="mb-4 opacity-20" />
                                            <p className="font-bold text-sm">No device data captured yet.</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                ) : activeTab === "global" ? (
                    <div className="max-w-6xl mx-auto space-y-12 animate-in fade-in duration-700">
                        <div className="flex justify-between items-center">
                            <div>
                                <h1 className="text-5xl font-black text-white tracking-tighter mb-4">Service Catalog</h1>
                                <p className="text-gray-500 text-lg font-medium">Define default items and tier-1 pricing for the entire tailor network.</p>
                            </div>
                            <div className="flex space-x-4">
                                <button
                                    onClick={seedGlobalDefaults}
                                    className="flex items-center space-x-3 px-8 py-5 bg-violet-600 hover:bg-violet-500 shadow-3xl shadow-violet-600/30 rounded-2xl transition-all text-sm font-black text-white"
                                >
                                    <Globe size={20} />
                                    <span>SEED DEFAULTS</span>
                                </button>
                                <button
                                    onClick={saveGlobalConfig}
                                    className="flex items-center space-x-3 px-8 py-5 bg-emerald-600 hover:bg-emerald-500 shadow-3xl shadow-emerald-600/30 rounded-2xl transition-all text-sm font-black text-white"
                                >
                                    <Save size={20} />
                                    <span>SAVE CATALOG</span>
                                </button>
                                <button
                                    onClick={() => {
                                        const newItem: ItemConfig = {
                                            id: `svc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
                                            name: { en: "New Service", gu: "નવી સેવા" },
                                            price: 0,
                                            category: "dress"
                                        };
                                        setGlobalItems(prev => [newItem, ...prev]);
                                    }}
                                    className="flex items-center space-x-3 px-8 py-5 bg-indigo-600 hover:bg-indigo-500 shadow-3xl shadow-indigo-600/30 rounded-2xl transition-all text-sm font-black text-white group"
                                >
                                    <Plus size={20} className="group-hover:rotate-90 transition-transform" />
                                    <span>ADD SERVICE</span>
                                </button>
                            </div>
                        </div>

                        <div className="bg-[#0f172a] border border-white/5 rounded-[2.5rem] overflow-hidden shadow-2xl">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-white/5 border-b border-white/5 text-gray-500 text-[10px] font-black uppercase tracking-[0.2em]">
                                        <th className="px-10 py-6">ID</th>
                                        <th className="px-10 py-6">Identity (EN)</th>
                                        <th className="px-10 py-6">Identity (GU)</th>
                                        <th className="px-10 py-6">Base Price</th>
                                        <th className="px-10 py-6">Segment</th>
                                        <th className="px-10 py-6"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5">
                                    {globalItems.map((item, idx) => (
                                        <tr key={item.id} className="hover:bg-white/5 transition-colors group">
                                            <td className="px-10 py-6 font-mono text-[10px] text-gray-600">#{String(item.id || '').slice(-6)}</td>
                                            <td className="px-10 py-6">
                                                <input
                                                    type="text"
                                                    value={item.name.en}
                                                    onChange={(e) => {
                                                        const newVal = e.target.value;
                                                        setGlobalItems(prev => prev.map((it, i) =>
                                                            i === idx ? { ...it, name: { ...it.name, en: newVal } } : it
                                                        ));
                                                    }}
                                                    className="bg-transparent border-b border-transparent hover:border-white/20 focus:border-indigo-500 focus:outline-none py-1 transition-all text-gray-300 font-bold"
                                                />
                                            </td>
                                            <td className="px-10 py-6 py-1">
                                                <input
                                                    type="text"
                                                    value={item.name.gu}
                                                    onChange={(e) => {
                                                        const newVal = e.target.value;
                                                        setGlobalItems(prev => prev.map((it, i) =>
                                                            i === idx ? { ...it, name: { ...it.name, gu: newVal } } : it
                                                        ));
                                                    }}
                                                    className="bg-transparent border-b border-transparent hover:border-white/20 focus:border-indigo-500 focus:outline-none py-1 transition-all text-gray-300 font-bold font-sans"
                                                />
                                            </td>
                                            <td className="px-10 py-6">
                                                <div className="flex items-center text-indigo-400 font-black">
                                                    <span>₹</span>
                                                    <input
                                                        type="number"
                                                        value={item.price}
                                                        onChange={(e) => {
                                                            const newVal = parseInt(e.target.value) || 0;
                                                            setGlobalItems(prev => prev.map((it, i) =>
                                                                i === idx ? { ...it, price: newVal } : it
                                                            ));
                                                        }}
                                                        className="bg-transparent border-b border-transparent hover:border-white/20 focus:border-indigo-500 focus:outline-none py-1 transition-all w-20 ml-1 text-lg"
                                                    />
                                                </div>
                                            </td>
                                            <td className="px-10 py-6">
                                                <select
                                                    value={item.category}
                                                    onChange={(e) => {
                                                        const newVal = e.target.value;
                                                        setGlobalItems(prev => prev.map((it, i) =>
                                                            i === idx ? { ...it, category: newVal } : it
                                                        ));
                                                    }}
                                                    className="bg-white/5 text-xs font-bold px-4 py-1.5 rounded-full text-gray-500 border-none focus:outline-none cursor-pointer"
                                                >
                                                    <option value="dress">DRESS</option>
                                                    <option value="blouse">BLOUSE</option>
                                                    <option value="astar">ASTAR</option>
                                                    <option value="other">OTHER</option>
                                                </select>
                                            </td>
                                            <td className="px-10 py-6 text-right">
                                                <button
                                                    onClick={() => {
                                                        setGlobalItems(prev => prev.filter(i => i.id !== item.id));
                                                    }}
                                                    className="p-3 bg-red-500/5 text-red-500/40 hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-all"
                                                >
                                                    <Trash2 size={18} />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                ) : activeTab === "global-notifications" ? (
                    <div className="max-w-6xl mx-auto space-y-12 animate-in fade-in duration-700">
                        <div>
                            <h1 className="text-5xl font-black text-white tracking-tighter mb-4">Tailor Network Broadcasts</h1>
                            <p className="text-gray-500 text-lg font-medium">Send notifications and alerts to all tailors registered on the network.</p>
                        </div>

                        <div className="bg-[#0f172a] border border-white/5 p-12 rounded-[3.5rem] shadow-2xl space-y-8">
                            <h2 className="text-2xl font-black text-white">Create Broadcast</h2>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <InputField label="Broadcast Title" value={globalTitle} onChange={setGlobalTitle} />
                                <InputField label="Urgency" value="Standard" onChange={() => { }} />
                            </div>
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-indigo-400/60 uppercase tracking-widest pl-1">Message Body</label>
                                <textarea
                                    className="w-full bg-white/5 border border-white/5 rounded-2xl px-5 py-4 text-white text-sm font-bold focus:outline-none focus:border-indigo-500/50 focus:bg-indigo-500/[0.03] transition-all h-32 resize-none"
                                    placeholder="Type your message here..."
                                    value={globalMsg}
                                    onChange={(e) => setGlobalMsg(e.target.value)}
                                />
                            </div>
                            <button
                                onClick={() => sendGlobalNotice(globalTitle, globalMsg)}
                                disabled={sendingNotice || !globalTitle || !globalMsg}
                                className={`w-full py-5 bg-indigo-600 hover:bg-indigo-500 rounded-2xl text-white font-black text-sm transition-all shadow-xl shadow-indigo-600/20 flex items-center justify-center space-x-3 ${sendingNotice ? 'opacity-50' : ''}`}
                            >
                                {sendingNotice ? <ActivityIndicatorIcon /> : <Bell size={20} />}
                                <span>SEND BROADCAST</span>
                            </button>
                        </div>

                        <div className="space-y-6">
                            <h2 className="text-2xl font-black text-white px-4">Broadcast History</h2>
                            <div className="space-y-4">
                                {globalNotifications.map(n => (
                                    <div key={n.id} className="bg-white/5 border border-white/5 p-8 rounded-[2rem] flex justify-between items-start group hover:bg-white/[0.07] transition-all">
                                        <div className="space-y-2">
                                            <div className="flex items-center space-x-3">
                                                <span className="p-1.5 bg-indigo-500/20 rounded-lg text-indigo-400"><Bell size={14} /></span>
                                                <h3 className="text-lg font-black text-white">{n.title}</h3>
                                            </div>
                                            <p className="text-gray-500 text-sm font-medium">{n.message}</p>
                                            <p className="text-[10px] text-gray-600 font-bold uppercase tracking-widest">{n.timestamp ? new Date(n.timestamp).toLocaleString() : 'Just now'}</p>
                                        </div>
                                        <button
                                            onClick={() => deleteNotice('global', n.id)}
                                            className="p-3 text-red-500/40 hover:text-red-500 transition-all opacity-0 group-hover:opacity-100"
                                        >
                                            <Trash2 size={18} />
                                        </button>
                                    </div>
                                ))}
                                {globalNotifications.length === 0 && (
                                    <div className="py-20 bg-white/5 rounded-[2.5rem] border border-dashed border-white/10 text-center text-gray-600 font-bold">
                                        No broadcast history available.
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                ) : activeTab === "customer-notifications" ? (
                    <div className="max-w-6xl mx-auto space-y-12 animate-in fade-in duration-700">
                        <div>
                            <h1 className="text-5xl font-black text-white tracking-tighter mb-4">Customer Network Broadcaster</h1>
                            <p className="text-gray-500 text-lg font-medium">Communicate directly with all customers across the entire tailor network.</p>
                        </div>

                        <div className="bg-[#0f172a] border border-white/5 p-12 rounded-[3.5rem] shadow-2xl space-y-8">
                            <h2 className="text-2xl font-black text-white">Create Announcement</h2>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <InputField label="Announcement Subject" value={customerTitle} onChange={setCustomerTitle} />
                                <InputField label="Recipient Group" value="All Customers" onChange={() => { }} />
                            </div>
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-indigo-400/60 uppercase tracking-widest pl-1">Message Body</label>
                                <textarea
                                    className="w-full bg-white/5 border border-white/5 rounded-2xl px-5 py-4 text-white text-sm font-bold focus:outline-none focus:border-indigo-500/50 focus:bg-indigo-500/[0.03] transition-all h-32 resize-none"
                                    placeholder="Type your message here..."
                                    value={customerMsg}
                                    onChange={(e) => setCustomerMsg(e.target.value)}
                                />
                            </div>
                            <button
                                onClick={() => sendCustomerNotice(customerTitle, customerMsg)}
                                disabled={sendingNotice || !customerTitle || !customerMsg}
                                className={`w-full py-5 bg-emerald-600 hover:bg-emerald-500 rounded-2xl text-white font-black text-sm transition-all shadow-xl shadow-emerald-600/20 flex items-center justify-center space-x-3 ${sendingNotice ? 'opacity-50' : ''}`}
                            >
                                {sendingNotice ? <ActivityIndicatorIcon /> : <MessageSquare size={20} />}
                                <span>SEND ANNOUNCEMENT</span>
                            </button>
                        </div>

                        <div className="space-y-6">
                            <h2 className="text-2xl font-black text-white px-4">Announcement History</h2>
                            <div className="space-y-4">
                                {customerNotifications.map(n => (
                                    <div key={n.id} className="bg-white/5 border border-white/5 p-8 rounded-[2rem] flex justify-between items-start group hover:bg-white/[0.07] transition-all">
                                        <div className="space-y-2">
                                            <div className="flex items-center space-x-3">
                                                <span className="p-1.5 bg-emerald-500/20 rounded-lg text-emerald-400"><MessageSquare size={14} /></span>
                                                <h3 className="text-lg font-black text-white">{n.title}</h3>
                                            </div>
                                            <p className="text-gray-500 text-sm font-medium">{n.message}</p>
                                            <p className="text-[10px] text-gray-600 font-bold uppercase tracking-widest">{n.timestamp ? new Date(n.timestamp).toLocaleString() : 'Just now'}</p>
                                        </div>
                                        <button
                                            onClick={() => deleteNotice('customer', n.id)}
                                            className="p-3 text-red-500/40 hover:text-red-500 transition-all opacity-0 group-hover:opacity-100"
                                        >
                                            <Trash2 size={18} />
                                        </button>
                                    </div>
                                ))}
                                {customerNotifications.length === 0 && (
                                    <div className="py-20 bg-white/5 rounded-[2.5rem] border border-dashed border-white/10 text-center text-gray-600 font-bold">
                                        No announcement history available.
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="max-w-6xl mx-auto space-y-16 duration-700 animate-in fade-in">
                        {/* Master Network Stats */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
                            <div className="bg-gradient-to-br from-indigo-600 to-indigo-800 p-10 rounded-[3rem] shadow-3xl shadow-indigo-600/20 border border-white/10 relative overflow-hidden group">
                                <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:scale-110 transition-transform duration-700"><TrendingUp size={120} /></div>
                                <p className="text-indigo-200 text-xs font-black uppercase tracking-[0.2em] mb-2">Network Revenue</p>
                                <p className="text-5xl font-black text-white tracking-tighter">₹{networkStats.totalRevenue.toLocaleString()}</p>
                                <div className="mt-6 flex items-center text-indigo-200 text-xs font-bold">
                                    <span className="bg-white/20 px-3 py-1 rounded-full mr-3">+12.5%</span>
                                    <span>Vs last month</span>
                                </div>
                            </div>
                            <div className="bg-[#0f172a]/80 backdrop-blur-xl p-10 rounded-[3rem] border border-white/5 shadow-2xl flex flex-col justify-center">
                                <p className="text-gray-500 text-xs font-black uppercase tracking-[0.2em] mb-2">Tailor Fleet</p>
                                <p className="text-5xl font-black text-white tracking-tighter">{networkStats.totalTailors}</p>
                                <p className="text-gray-600 text-xs mt-4 font-bold uppercase tracking-widest">Nodes across project</p>
                            </div>
                            <div className="bg-[#0f172a]/80 backdrop-blur-xl p-10 rounded-[3rem] border border-white/5 shadow-2xl flex flex-col justify-center">
                                <p className="text-gray-500 text-xs font-black uppercase tracking-[0.2em] mb-2">Order Volume</p>
                                <p className="text-5xl font-black text-white tracking-tighter">{networkStats.totalOrdersCount}</p>
                                <p className="text-gray-600 text-xs mt-4 font-bold uppercase tracking-widest">Total orders across network</p>
                            </div>
                        </div>

                        <div className="space-y-10">
                            {/* Pending Approvals Section */}
                            {tailors.some(t => t.status === 'pending') && (
                                <div className="space-y-6">
                                    <div className="flex items-center space-x-4">
                                        <div className="p-3 bg-amber-500/10 rounded-2xl text-amber-500">
                                            <ShieldAlert size={28} />
                                        </div>
                                        <div>
                                            <h3 className="text-2xl font-black text-white tracking-tight">Pending Approval Requests</h3>
                                            <p className="text-gray-500 text-sm font-medium">New tailors waiting for network access permission.</p>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                                        {tailors.filter(t => t.status === 'pending').map(tailor => (
                                            <div
                                                key={tailor.id}
                                                className="bg-amber-500/5 border border-amber-500/20 p-10 rounded-[2.5rem] relative overflow-hidden"
                                            >
                                                <p className="text-amber-500 text-[10px] font-black uppercase tracking-widest mb-4">Pending Review</p>
                                                <h3 className="text-2xl font-black text-white mb-2">{tailor.name}</h3>
                                                <p className="text-gray-500 text-xs font-bold mb-8">{tailor.email}</p>
                                                <div className="flex space-x-4">
                                                    <button
                                                        onClick={() => approveTailor(tailor)}
                                                        className="flex-1 bg-amber-500 text-black font-black text-xs py-4 rounded-2xl hover:bg-amber-400 transition-colors shadow-xl shadow-amber-500/20"
                                                    >
                                                        APPROVE ACCESS
                                                    </button>
                                                    <button
                                                        onClick={() => deleteTailorData('customers', tailor.id)} // In logic, this would be delete user
                                                        className="px-4 py-4 border border-red-500/20 text-red-500 rounded-2xl hover:bg-red-500/10 transition-colors"
                                                    >
                                                        <Trash2 size={18} />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="flex justify-between items-center px-4">
                                <h2 className="text-4xl font-black text-white tracking-tighter">Network Node Directory</h2>
                                <div className="flex space-x-2 text-indigo-500 font-black text-[10px] tracking-widest">
                                    <span>LIVE</span>
                                    <span className="animate-pulse">●</span>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                                {tailors.filter(t => t.status !== 'pending').map(tailor => (
                                    <div
                                        key={tailor.id}
                                        onClick={() => fetchTailorDetails(tailor)}
                                        className={`bg-[#1e293b]/40 backdrop-blur-md border ${tailor.status === 'suspended' ? 'border-red-500/20' : 'border-white/5'} p-10 rounded-[2.5rem] hover:border-indigo-500/40 hover:bg-indigo-600/[0.03] transition-all shadow-2xl group cursor-pointer relative overflow-hidden`}
                                    >
                                        <div className={`absolute top-0 right-0 w-32 h-32 ${tailor.status === 'suspended' ? 'bg-red-500/5' : 'bg-indigo-600/5'} rounded-full blur-3xl -mr-16 -mt-16 transition-colors`} />

                                        <div className="flex items-start justify-between mb-8">
                                            <div className={`w-16 h-16 bg-gradient-to-tr ${tailor.status === 'suspended' ? 'from-red-500 to-orange-600 opacity-80' : 'from-indigo-500 to-indigo-600'} rounded-2xl flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform duration-500`}>
                                                <span className="text-white font-black text-2xl">{tailor.name?.[0]?.toUpperCase()}</span>
                                            </div>
                                            <div className={`px-3 py-1 rounded-lg text-[8px] font-black tracking-widest border ${tailor.status === 'suspended' ? 'bg-red-500/10 text-red-500 border-red-500/20' : 'bg-green-500/10 text-green-500 border-green-500/20'
                                                }`}>
                                                {tailor.status?.toUpperCase() || 'ACTIVE'}
                                            </div>
                                        </div>

                                        <h3 className="text-2xl font-black text-white mb-2 tracking-tight group-hover:text-indigo-400 transition-colors">{tailor.name}</h3>
                                        <p className="text-gray-500 text-xs font-bold mb-10 overflow-hidden text-ellipsis whitespace-nowrap">{tailor.email}</p>

                                        <div className="grid grid-cols-2 gap-8 pt-8 border-t border-white/10">
                                            <div className="space-y-1">
                                                <p className="text-[10px] uppercase tracking-widest text-gray-600 font-black">Revenue</p>
                                                <p className="text-lg font-black text-indigo-400">₹{tailor.stats?.totalEarnings?.toLocaleString() || 0}</p>
                                            </div>
                                            <div className="space-y-1">
                                                <p className="text-[10px] uppercase tracking-widest text-gray-600 font-black">Volume</p>
                                                <p className="text-lg font-black text-gray-300">{tailor.stats?.totalOrders || 0}</p>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}
