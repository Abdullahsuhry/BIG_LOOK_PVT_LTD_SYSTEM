import re
import urllib.parse
from decimal import Decimal
from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session

from backend.app.models.invoice import Invoice
from backend.app.models.order import Order


def normalize_sri_lanka_phone(raw_phone: Optional[str]) -> Optional[str]:
    """
    Normalizes Sri Lankan phone numbers into international WhatsApp digit format (94XXXXXXXXX).
    Returns None if no valid digits are present.
    """
    if not raw_phone:
        return None
    digits = re.sub(r"\D", "", raw_phone.strip())
    if not digits:
        return None
    if digits.startswith("00"):
        digits = digits[2:]
    if digits.startswith("0") and len(digits) == 10:
        digits = "94" + digits[1:]
    elif len(digits) == 9 and digits.startswith("7"):
        digits = "94" + digits
    return digits if len(digits) >= 9 else None


class BillService:
    @staticmethod
    def build_order_bill(db: Session, order: Order) -> Dict[str, Any]:
        """
        Builds a complete itemized bill / tax invoice dictionary for online delivery
        (Email & WhatsApp) as well as offline printing (A4 Invoice & 80mm Receipt).
        """
        invoice = db.query(Invoice).filter(Invoice.order_id == order.id).first()

        customer = order.customer
        customer_user = customer.user if customer else None
        address = order.shipping_address

        customer_name = (
            (customer.business_name if customer and customer.business_name else None)
            or (customer_user.full_name if customer_user else None)
            or (address.recipient_name if address else None)
            or "Walk-in Retail Customer"
        )
        customer_email = customer_user.email if customer_user else None
        raw_phone = (
            (customer_user.phone if customer_user and customer_user.phone else None)
            or (address.phone if address else None)
        )
        whatsapp_phone = normalize_sri_lanka_phone(raw_phone)

        items_list: List[Dict[str, Any]] = []
        for idx, it in enumerate(order.items, start=1):
            items_list.append({
                "line_no": idx,
                "product_id": it.product_id,
                "product_name": it.product_name,
                "sku": it.sku,
                "quantity": int(it.quantity),
                "unit_price": float(it.unit_price),
                "total_price": float(it.total_price),
            })

        subtotal = float(order.subtotal or 0)
        discount = float(order.discount or 0)
        tax_amount = float(order.tax_amount or 0)
        delivery_fee = float(order.delivery_fee or 0)
        total_amount = float(order.total_amount or 0)

        amount_paid = float(invoice.amount_paid) if invoice else (total_amount if order.payment_status == "PAID" else 0.0)
        balance_due = float(invoice.balance_due) if invoice else max(0.0, total_amount - amount_paid)
        invoice_number = invoice.invoice_number if invoice else f"INV-{order.order_number}"

        address_text = (
            f"{address.street_address}, {address.city}, {address.district}"
            if address
            else "Shop Counter"
        )

        bill_data = {
            "order_id": order.id,
            "order_number": order.order_number,
            "invoice_number": invoice_number,
            "created_at": order.created_at.isoformat() if order.created_at else None,
            "order_type": order.order_type,
            "order_status": order.order_status,
            "payment_status": order.payment_status,
            "payment_method": order.payment_method,
            "company": {
                "name": "BIG LOOK (PVT) LTD",
                "tagline": "Manufacturing, Retail Stationery & Apparel Distribution",
                "address": "124 Industrial Zone, Biyagama, Sri Lanka",
                "phone": "+94 11 211 1222 / +94 77 123 4567",
                "email": "abdullah10411abd@gmail.com",
                "vat_reg": "LK-928172630",
            },
            "customer": {
                "customer_id": order.customer_id,
                "name": customer_name,
                "email": customer_email,
                "phone": raw_phone,
                "whatsapp_phone": whatsapp_phone,
                "address": address_text,
            },
            "items": items_list,
            "financials": {
                "subtotal": subtotal,
                "discount": discount,
                "tax_amount": tax_amount,
                "delivery_fee": delivery_fee,
                "total_amount": total_amount,
                "amount_paid": amount_paid,
                "balance_due": balance_due,
                "currency": "LKR",
            },
            "notes": order.notes,
        }

        wa_text = BillService.format_whatsapp_message(bill_data)
        encoded_msg = urllib.parse.quote(wa_text)
        wa_link = (
            f"https://wa.me/{whatsapp_phone}?text={encoded_msg}"
            if whatsapp_phone
            else f"https://wa.me/?text={encoded_msg}"
        )

        bill_data["whatsapp_message"] = wa_text
        bill_data["whatsapp_link"] = wa_link
        return bill_data

    @staticmethod
    def format_whatsapp_message(bill: Dict[str, Any]) -> str:
        """Formats a clean, itemized WhatsApp bill receipt in LKR."""
        fin = bill["financials"]
        cust = bill["customer"]
        lines = [
            f"*{bill['company']['name']}*",
            f"Official Digital Bill / Tax Invoice",
            f"--------------------------------",
            f"*Bill / Invoice:* {bill['invoice_number']}",
            f"*Order Ref:* #{bill['order_number']}",
            f"*Customer:* {cust['name']}",
            f"*Status:* {bill['order_status']} ({bill['payment_status']})",
            f"*Method:* {str(bill['payment_method']).replace('_', ' ')}",
            f"--------------------------------",
            f"*Items:*",
        ]
        for it in bill["items"]:
            lines.append(
                f"{it['line_no']}. {it['product_name']} x{it['quantity']} — Rs. {it['total_price']:,.2f}"
            )
        lines.append("--------------------------------")
        lines.append(f"Subtotal: Rs. {fin['subtotal']:,.2f}")
        if fin["discount"] > 0:
            lines.append(f"Discount: -Rs. {fin['discount']:,.2f}")
        if fin["tax_amount"] > 0:
            lines.append(f"VAT / Tax: Rs. {fin['tax_amount']:,.2f}")
        if fin["delivery_fee"] > 0:
            lines.append(f"Delivery Fee: Rs. {fin['delivery_fee']:,.2f}")
        lines.append(f"*TOTAL BILL: Rs. {fin['total_amount']:,.2f}*")
        lines.append(f"Amount Paid: Rs. {fin['amount_paid']:,.2f}")
        if fin["balance_due"] > 0.01:
            lines.append(f"*Balance Due: Rs. {fin['balance_due']:,.2f}*")
        lines.append("--------------------------------")
        lines.append("Thank you for choosing BIG LOOK PVT LTD!")
        lines.append(f"Support: {bill['company']['phone']}")
        return "\n".join(lines)
