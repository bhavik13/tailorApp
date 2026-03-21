import * as Linking from 'expo-linking';
import i18n from '../i18n';

export const sendWhatsAppBill = (customerName: string, contact: string, orderDetails: any) => {
    const { id, totalAmount, advanceAmount, orderDate, dueDate, items = [] } = orderDetails;
    const balanceAmount = totalAmount - advanceAmount;

    const isGujarati = i18n.language === 'gu';
    const dateStr = orderDate ? new Date(orderDate).toLocaleDateString() : new Date().toLocaleDateString();

    let itemsList = '';
    if (items && items.length > 0) {
        itemsList = items.map((item: any) => {
            const catInfo = item.category || (item.categoryKey ? i18n.t(item.categoryKey) : '');
            const parsedCat = catInfo ? `[${catInfo}] ` : '';
            return `- ${parsedCat}${item.itemName} (${item.quantity} x ₹${item.price}) = ₹${item.quantity * item.price}`;
        }).join('\n');
        itemsList = '\n*Items:*\n' + itemsList + '\n';
    }

    let partialInfo = '';
    if (advanceAmount > 0 && advanceAmount < totalAmount) {
        partialInfo = isGujarati ? `આંશિક ચુકવણી: ₹${advanceAmount}\n` : `Partial Payment: ₹${advanceAmount}\n`;
    } else if (advanceAmount >= totalAmount && totalAmount > 0) {
        partialInfo = isGujarati ? `પૂર્ણ ચુકવણી મળી ગઈ છે.\n` : `Full Payment Received.\n`;
    }

    const appName = i18n.t('appName');
    const headerSub = isGujarati ? '(પ્રીમિયમ લેડીઝ ટેઈલર)' : '(Premium Ladies Tailoring)';

    // UPI Link Generation
    // Note: Since shop owner's UPI is not available in settings, using a generic parameter placeholder.
    const upiLink = `upi://pay?pa=dhaval.jethava9898-2@okhdfcbank&pn=${encodeURIComponent(appName)}&am=${balanceAmount}&cu=INR`;
    let paymentLinkText = '';
    if (balanceAmount > 0) {
        paymentLinkText = isGujarati
            ? `\n*યુપીઆઇ દ્વારા ચૂકવો (Pay via UPI):*\n${upiLink}\n`
            : `\n*Pay via UPI:*\n${upiLink}\n`;
    }

    const message = isGujarati
        ? `*${appName}* ${headerSub}\n--------------------------\n*બિલ વિગતો*\n--------------------------\nઇન્વોઇસ નં: #ORD${id}\nતારીખ: ${dateStr}\nગ્રાહક: ${customerName}\n${itemsList}\nકુલ રકમ: ₹${totalAmount}\n${partialInfo}બાકી રકમ: *₹${balanceAmount}*\nડિલિવરી તારીખ: *${dueDate}*\n--------------------------${paymentLinkText}\nમુલાકાત લેવા બદલ આભાર! 🙏`
        : `*${appName}* ${headerSub}\n--------------------------\n*INVOICE DETAILS*\n--------------------------\nInvoice No: #ORD${id}\nDate: ${dateStr}\nCustomer: ${customerName}\n${itemsList}\nTotal Amount: ₹${totalAmount}\n${partialInfo}Balance: *₹${balanceAmount}*\nDue Date: *${dueDate}*\n--------------------------${paymentLinkText}\nThank you for choosing us! 🙏`;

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
