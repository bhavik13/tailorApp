import * as Linking from 'expo-linking';
import i18n from '../i18n';

export const sendWhatsAppBill = (customerName: string, contact: string, orderDetails: any) => {
    const { id, totalAmount, advanceAmount, orderDate, dueDate, items = [] } = orderDetails;
    const balanceAmount = totalAmount - advanceAmount;

    const isGujarati = i18n.language === 'gu';
    const dateStr = orderDate ? new Date(orderDate).toLocaleDateString() : new Date().toLocaleDateString();

    let itemsList = '';
    if (items && items.length > 0) {
        itemsList = items.map((item: any) =>
            `- ${item.itemName} (${item.quantity} x ${item.price}) = ₹${item.quantity * item.price}`
        ).join('\n');
        itemsList = '\n*Items:*\n' + itemsList + '\n';
    }

    const appName = i18n.t('appName');
    const headerSub = isGujarati ? '(પ્રીમિયમ લેડીઝ ટેઈલર)' : '(Premium Ladies Tailoring)';

    const message = isGujarati
        ? `*${appName}* ${headerSub}\n--------------------------\n*બિલ વિગતો*\n--------------------------\nઇન્વોઇસ નં: #ORD${id}\nતારીખ: ${dateStr}\nગ્રાહક: ${customerName}\n${itemsList}\nકુલ રકમ: ₹${totalAmount}\nએડવાન્સ: ₹${advanceAmount}\nબાકી રકમ: *₹${balanceAmount}*\nડિલિવરી તારીખ: *${dueDate}*\n--------------------------\nમુલાકાત લેવા બદલ આભાર! 🙏`
        : `*${appName}* ${headerSub}\n--------------------------\n*INVOICE DETAILS*\n--------------------------\nInvoice No: #ORD${id}\nDate: ${dateStr}\nCustomer: ${customerName}\n${itemsList}\nTotal Amount: ₹${totalAmount}\nAdvance: ₹${advanceAmount}\nBalance: *₹${balanceAmount}*\nDue Date: *${dueDate}*\n--------------------------\nThank you for choosing us! 🙏`;

    const url = `whatsapp://send?phone=91${contact}&text=${encodeURIComponent(message)}`;

    Linking.canOpenURL(url).then((supported) => {
        if (supported) {
            Linking.openURL(url);
        } else {
            const webUrl = `https://wa.me/91${contact}?text=${encodeURIComponent(message)}`;
            Linking.openURL(webUrl);
        }
    });
};

export const sendWhatsAppDeliveryAlert = (customerName: string, contact: string) => {
    const isGujarati = i18n.language === 'gu';

    const appName = i18n.t('appName');
    const message = isGujarati
        ? `नमस्ते ${customerName},\n\nતમારા કપડાં તૈયાર છે! ✨\nતમે ગમે ત્યારે *${appName}* આવીને લઈ જઈ શકો છો.\n\nઆભાર! 🙏`
        : `Hello ${customerName},\n\nYour clothes are ready! ✨\nYou can pick them up from *${appName}* anytime.\n\nThank you! 🙏`;

    const url = `whatsapp://send?phone=91${contact}&text=${encodeURIComponent(message)}`;
    Linking.openURL(url);
};
