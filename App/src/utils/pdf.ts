import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { COLORS } from '../constants/theme';
import i18n from '../i18n';

export const generateInvoicePDF = async (customer: any, order: any) => {
  const balance = order.totalAmount - order.advanceAmount;
  const appName = i18n.t('appName').toUpperCase();

  const html = `
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no" />
        <style>
          body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; padding: 40px; color: #333; }
          .header { border-bottom: 2px solid ${COLORS.primary}; padding-bottom: 20px; margin-bottom: 30px; text-align: center; }
          .shop-name { font-size: 32px; font-weight: bold; color: ${COLORS.primary}; margin-bottom: 5px; }
          .shop-sub { font-size: 14px; color: #666; }
          .invoice-box { width: 100%; }
          .row { display: flex; justify-content: space-between; margin-bottom: 15px; }
          .label { font-weight: bold; color: #555; width: 140px; }
          .value { flex: 1; text-align: right; }
          .total-section { border-top: 1px solid #eee; padding-top: 20px; margin-top: 30px; }
          .total-row { font-size: 20px; font-weight: bold; color: ${COLORS.primary}; }
          .footer { margin-top: 50px; text-align: center; font-size: 12px; color: #999; }
          .gujarati { font-family: Arial; } /* Fallback for local characters */
        </style>
      </head>
      <body>
        <div class="header">
          <div class="shop-name">${appName}</div>
          <div class="shop-sub">Premium Ladies Tailoring & Boutique</div>
          <div style="font-size: 12px; margin-top: 5px;">Specialists in: Blouse, Kurti, Dress</div>
        </div>

        <div class="invoice-box">
          <div class="row">
            <div class="label">Invoice No:</div>
            <div class="value">#ORD${order.id}</div>
          </div>
          <div class="row">
            <div class="label">Date:</div>
            <div class="value">${new Date(order.orderDate).toLocaleDateString()}</div>
          </div>
          <div class="row">
            <div class="label">Delivery Date:</div>
            <div class="value"><b>${order.deliveryDate}</b></div>
          </div>
          
          <hr style="border: 0; border-top: 1px solid #eee; margin: 25px 0;" />
          
          <div class="row">
            <div class="label">Customer:</div>
            <div class="value">${customer.name}</div>
          </div>
          <div class="row">
            <div class="label">Contact:</div>
            <div class="value">${customer.contact}</div>
          </div>

          ${order.items && order.items.length > 0 ? `
          <div style="margin-top: 30px;">
            <table style="width: 100%; border-collapse: collapse;">
              <thead>
                <tr style="background-color: #f8f9fa; border-bottom: 2px solid ${COLORS.primary};">
                  <th style="padding: 10px; text-align: left;">Item</th>
                  <th style="padding: 10px; text-align: center;">Price</th>
                  <th style="padding: 10px; text-align: center;">Qty</th>
                  <th style="padding: 10px; text-align: right;">Amount</th>
                </tr>
              </thead>
              <tbody>
                ${order.items.map((item: any) => `
                  <tr style="border-bottom: 1px solid #eee;">
                    <td style="padding: 10px;">${item.itemName}</td>
                    <td style="padding: 10px; text-align: center;">₹${item.price}</td>
                    <td style="padding: 10px; text-align: center;">${item.quantity}</td>
                    <td style="padding: 10px; text-align: right;">₹${(item.price * item.quantity).toFixed(2)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
          ` : ''}

          <div class="total-section">
            <div class="row">
              <div class="label">Total Amount:</div>
              <div class="value">₹${order.totalAmount.toFixed(2)}</div>
            </div>
            <div class="row">
              <div class="label">Payment Type:</div>
              <div class="value">${order.paymentType === 'jama' ? 'Paid / Deposited' : 'Pending'}</div>
            </div>
            <div class="row">
              <div class="label">Advance Paid:</div>
              <div class="value">₹${order.advanceAmount.toFixed(2)}</div>
            </div>
            <div class="row total-row">
              <div class="label" style="color: ${COLORS.primary}">Balance Due:</div>
              <div class="value">₹${balance.toFixed(2)}</div>
            </div>
          </div>
        </div>

        <div class="footer">
          Thank you for choosing ${appName}!<br/>
          <i>Please bring this receipt at the time of delivery.</i>
        </div>
      </body>
    </html>
  `;

  try {
    const { uri } = await Print.printToFileAsync({ html });
    await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf' });
  } catch (error) {
    console.error("PDF generation failed:", error);
  }
};
