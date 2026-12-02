import logging
import os
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import Any, Dict, List, Optional
from backend.app.core.config import settings

logger = logging.getLogger("email_service")
logger.setLevel(logging.INFO)

# In-memory dev email log for quick inspection and automated tests
DEV_SENT_EMAILS: List[Dict[str, Any]] = []


class EmailService:
    def __init__(self):
        self.smtp_host = settings.SMTP_HOST
        self.smtp_port = settings.SMTP_PORT
        self.smtp_user = settings.SMTP_USER
        self.smtp_password = settings.SMTP_PASSWORD
        self.smtp_tls = settings.SMTP_TLS
        self.smtp_ssl = settings.SMTP_SSL
        self.from_email = settings.EMAILS_FROM_EMAIL
        self.from_name = settings.EMAILS_FROM_NAME
        self.dev_capture = settings.DEV_EMAIL_CAPTURE

    def _send_email(self, to_email: str, subject: str, html_body: str, text_body: Optional[str] = None) -> bool:
        """Sends an email via SMTP or captures it locally in development mode."""
        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"] = f"{self.from_name} <{self.from_email}>"
        msg["To"] = to_email

        if text_body:
            msg.attach(MIMEText(text_body, "plain"))
        msg.attach(MIMEText(html_body, "html"))

        # In dev mode, always record in memory and local file for verification
        record = {
            "to": to_email,
            "subject": subject,
            "html": html_body,
            "text": text_body,
            "status": "CAPTURED_DEV"
        }
        DEV_SENT_EMAILS.append(record)

        try:
            os.makedirs("logs", exist_ok=True)
            with open("logs/dev_emails.log", "a", encoding="utf-8") as f:
                f.write(f"\n--- [EMAIL TO: {to_email}] SUBJECT: {subject} ---\n{html_body}\n")
        except Exception as e:
            logger.warning(f"Could not write dev email log: {e}")

        # Print dispatch log prominently to backend console
        print(f"\n=======================================================", flush=True)
        print(f"[BIG LOOK EMAIL DISPATCH]", flush=True)
        print(f"Target:  {to_email}", flush=True)
        print(f"Subject: {subject}", flush=True)
        if self.dev_capture and (self.smtp_host in ["localhost", "127.0.0.1"] and not self.smtp_user):
            print(f"Status:  CAPTURED LOCALLY (Recorded in logs/dev_emails.log)", flush=True)
        else:
            print(f"Status:  DISPATCHING VIA SMTP ({self.smtp_host}:{self.smtp_port})...", flush=True)
        print(f"=======================================================\n", flush=True)

        # If dev capture is True and local testing mode, avoid blocking network timeouts
        if self.dev_capture and (self.smtp_host in ["localhost", "127.0.0.1"] and not self.smtp_user):
            return True

        # Attempt actual SMTP delivery if server is reachable
        try:
            if self.smtp_ssl:
                server = smtplib.SMTP_SSL(self.smtp_host, self.smtp_port, timeout=5)
            else:
                server = smtplib.SMTP(self.smtp_host, self.smtp_port, timeout=5)
                if self.smtp_tls:
                    server.starttls()
            
            if self.smtp_user and self.smtp_password:
                clean_pw = self.smtp_password.replace(" ", "").strip()
                server.login(self.smtp_user, clean_pw)
                
            server.sendmail(self.from_email, [to_email], msg.as_string())
            server.quit()
            record["status"] = "SENT_SMTP"
            print(f"[EMAIL SUCCESS] Successfully delivered over live SMTP to: {to_email}!\n", flush=True)
            return True
        except Exception as e:
            print(f"[EMAIL ERROR] Live SMTP delivery failed to {to_email}: {e}\n", flush=True)
            logger.warning(f"SMTP delivery failed to {to_email}: {e}")
            return False

    def send_otp_email(self, to_email: str, otp_code: str, purpose: str = "first_login") -> bool:
        """Sends a 6-digit OTP email."""
        purpose_title = "Account Setup & Activation" if purpose == "first_login" else "Security Verification"
        subject = f"BIG LOOK PVT LTD - Your OTP Code: {otp_code}"
        
        html_body = f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
            <div style="background-color: #0b1a30; padding: 15px; border-radius: 6px; text-align: center;">
                <h1 style="color: #d4af37; margin: 0; font-size: 24px; letter-spacing: 1px;">BIG LOOK PVT LTD</h1>
                <p style="color: #ffffff; margin: 5px 0 0 0; font-size: 13px;">ENTERPRISE MANAGEMENT SYSTEM</p>
            </div>
            <div style="padding: 20px 0;">
                <h2 style="color: #0b1a30; font-size: 18px;">{purpose_title}</h2>
                <p style="color: #555555; font-size: 14px; line-height: 1.5;">
                    Please use the one-time verification code below to complete your authentication. 
                    This code is valid for <strong>5 minutes</strong>.
                </p>
                <div style="text-align: center; margin: 25px 0;">
                    <span style="display: inline-block; font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #0b1a30; background: #f4f6f9; padding: 12px 28px; border-radius: 8px; border: 1px solid #d4af37;">
                        {otp_code}
                    </span>
                </div>
                <p style="color: #888888; font-size: 12px;">
                    If you did not request this OTP, please contact the BIG LOOK security team immediately.
                </p>
            </div>
            <div style="border-top: 1px solid #eeeeee; padding-top: 15px; text-align: center; color: #999999; font-size: 11px;">
                &copy; 2026 BIG LOOK PVT LTD. Sri Lanka. All Rights Reserved.
            </div>
        </div>
        """
        return self._send_email(to_email, subject, html_body)

    def send_admin_order_notification(
        self,
        to_admin_email: str,
        order_number: str,
        customer_name: str,
        customer_contact: str,
        products_summary: List[Dict[str, Any]],
        order_total: Any,
        payment_method: str,
        delivery_address: str,
        order_datetime: str,
        admin_order_link: str
    ) -> bool:
        """Sends comprehensive new order alert to primary administrator."""
        subject = f"NEW ORDER RECEIVED [{order_number}] - BIG LOOK PVT LTD"
        
        items_html = "".join([
            f"<tr>"
            f"<td style='padding: 8px; border-bottom: 1px solid #eee;'>{item.get('name')} ({item.get('sku')})</td>"
            f"<td style='padding: 8px; border-bottom: 1px solid #eee; text-align: center;'>{item.get('quantity')}</td>"
            f"<td style='padding: 8px; border-bottom: 1px solid #eee; text-align: right;'>LKR {float(item.get('price', 0)):,.2f}</td>"
            f"<td style='padding: 8px; border-bottom: 1px solid #eee; text-align: right;'>LKR {float(item.get('total', 0)):,.2f}</td>"
            f"</tr>"
            for item in products_summary
        ])

        html_body = f"""
        <div style="font-family: Arial, sans-serif; max-width: 650px; margin: auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
            <div style="background-color: #0b1a30; padding: 15px; border-radius: 6px; text-align: center;">
                <h1 style="color: #d4af37; margin: 0; font-size: 22px;">BIG LOOK PVT LTD</h1>
                <p style="color: #ffffff; margin: 4px 0 0 0; font-size: 13px;">NEW ORDER NOTIFICATION</p>
            </div>
            
            <div style="padding: 20px 0;">
                <h3 style="color: #0b1a30; margin-top: 0;">Order Summary: {order_number}</h3>
                <table style="width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 15px;">
                    <tr><td style="padding: 4px 0; color: #666;"><strong>Customer / Dealer:</strong></td><td>{customer_name}</td></tr>
                    <tr><td style="padding: 4px 0; color: #666;"><strong>Contact Phone:</strong></td><td>{customer_contact}</td></tr>
                    <tr><td style="padding: 4px 0; color: #666;"><strong>Delivery Address:</strong></td><td>{delivery_address}</td></tr>
                    <tr><td style="padding: 4px 0; color: #666;"><strong>Payment Method:</strong></td><td>{payment_method}</td></tr>
                    <tr><td style="padding: 4px 0; color: #666;"><strong>Date & Time:</strong></td><td>{order_datetime}</td></tr>
                </table>

                <h4 style="color: #0b1a30; margin-bottom: 8px;">Ordered Items</h4>
                <table style="width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 15px;">
                    <thead style="background: #f8f9fa;">
                        <tr>
                            <th style="padding: 8px; text-align: left;">Product</th>
                            <th style="padding: 8px; text-align: center;">Qty</th>
                            <th style="padding: 8px; text-align: right;">Unit Price</th>
                            <th style="padding: 8px; text-align: right;">Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        {items_html}
                    </tbody>
                </table>

                <div style="text-align: right; margin-top: 10px; font-size: 16px; font-weight: bold; color: #0b1a30;">
                    Order Total: LKR {float(order_total):,.2f}
                </div>

                <div style="text-align: center; margin: 25px 0;">
                    <a href="{admin_order_link}" style="background-color: #0b1a30; color: #d4af37; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 14px; display: inline-block;">
                        View Order in Admin Dashboard
                    </a>
                </div>
            </div>
            
            <div style="border-top: 1px solid #eeeeee; padding-top: 15px; text-align: center; color: #999999; font-size: 11px;">
                Automated System Message &bull; BIG LOOK PVT LTD Enterprise Logistics
            </div>
        </div>
        """
        return self._send_email(to_admin_email, subject, html_body)

    def send_customer_order_confirmation(
        self,
        to_customer_email: str,
        customer_name: str,
        order_number: str,
        products_summary: List[Dict[str, Any]],
        order_total: Any,
        delivery_fee: Any,
        tax_amount: Any,
        payment_method: str,
        delivery_address: str,
        order_datetime: str
    ) -> bool:
        """Sends customer an immediate order receipt & confirmation with item breakdown."""
        subject = f"Order Confirmation [{order_number}] - Thank you for choosing BIG LOOK PVT LTD"

        items_html = "".join([
            f"<tr>"
            f"<td style='padding: 10px; border-bottom: 1px solid #eee;'>{item.get('name')} ({item.get('sku')})</td>"
            f"<td style='padding: 10px; border-bottom: 1px solid #eee; text-align: center;'>{item.get('quantity')}</td>"
            f"<td style='padding: 10px; border-bottom: 1px solid #eee; text-align: right;'>LKR {float(item.get('price', 0)):,.2f}</td>"
            f"<td style='padding: 10px; border-bottom: 1px solid #eee; text-align: right;'>LKR {float(item.get('total', 0)):,.2f}</td>"
            f"</tr>"
            for item in products_summary
        ])

        tracking_link = f"http://localhost:3000/tracking?order={order_number}"

        html_body = f"""
        <div style="font-family: Arial, sans-serif; max-width: 650px; margin: auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
            <div style="background-color: #0b1a30; padding: 18px; border-radius: 6px; text-align: center;">
                <h1 style="color: #d4af37; margin: 0; font-size: 24px; letter-spacing: 1px;">BIG LOOK PVT LTD</h1>
                <p style="color: #ffffff; margin: 5px 0 0 0; font-size: 13px;">ORDER CONFIRMATION RECEIPT</p>
            </div>

            <div style="padding: 20px 0;">
                <h2 style="color: #0b1a30; font-size: 18px; margin-top: 0;">Thank You for Your Order, {customer_name}!</h2>
                <p style="color: #555555; font-size: 14px; line-height: 1.5;">
                    We have successfully received your order <strong>#{order_number}</strong>. Our manufacturing and warehouse team is preparing your garments for island-wide distribution.
                </p>

                <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 15px; margin: 15px 0;">
                    <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                        <tr><td style="padding: 4px 0; color: #64748b;"><strong>Order Number:</strong></td><td><strong>{order_number}</strong></td></tr>
                        <tr><td style="padding: 4px 0; color: #64748b;"><strong>Order Date:</strong></td><td>{order_datetime}</td></tr>
                        <tr><td style="padding: 4px 0; color: #64748b;"><strong>Payment Mode:</strong></td><td>{payment_method.replace('_', ' ')}</td></tr>
                        <tr><td style="padding: 4px 0; color: #64748b;"><strong>Delivery Address:</strong></td><td>{delivery_address}</td></tr>
                    </table>
                </div>

                <h4 style="color: #0b1a30; margin-bottom: 8px;">Ordered Garments & Merchandise</h4>
                <table style="width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 15px;">
                    <thead style="background: #0b1a30; color: #ffffff;">
                        <tr>
                            <th style="padding: 10px; text-align: left;">Product</th>
                            <th style="padding: 10px; text-align: center;">Qty</th>
                            <th style="padding: 10px; text-align: right;">Unit Price</th>
                            <th style="padding: 10px; text-align: right;">Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        {items_html}
                    </tbody>
                </table>

                <div style="text-align: right; margin-top: 15px; font-size: 14px; color: #334155;">
                    <p style="margin: 3px 0;">Delivery Fee: LKR {float(delivery_fee):,.2f}</p>
                    <p style="margin: 3px 0;">VAT / Taxes: LKR {float(tax_amount):,.2f}</p>
                    <p style="margin: 8px 0 0 0; font-size: 18px; font-weight: bold; color: #0b1a30;">
                        Grand Total: LKR {float(order_total):,.2f}
                    </p>
                </div>

                <div style="text-align: center; margin: 30px 0;">
                    <a href="{tracking_link}" style="background-color: #d4af37; color: #0b1a30; padding: 12px 28px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 14px; display: inline-block;">
                        Track Your Order Live
                    </a>
                </div>
            </div>

            <div style="border-top: 1px solid #eeeeee; padding-top: 15px; text-align: center; color: #999999; font-size: 11px;">
                &copy; 2026 BIG LOOK PVT LTD &bull; Island-Wide Distribution &bull; Sri Lanka
            </div>
        </div>
        """
        return self._send_email(to_customer_email, subject, html_body)

    def send_order_status_email(
        self,
        to_email: str,
        order_number: str,
        new_status: str,
        customer_name: Optional[str] = None,
        notes: Optional[str] = None
    ) -> bool:
        """Sends customer notification when order status progresses."""
        subject = f"Order #{order_number} Update: {new_status} - BIG LOOK PVT LTD"
        name_greeting = f"Dear {customer_name}," if customer_name else "Dear Valued Customer,"

        status_descriptions = {
            "CONFIRMED": "Your order has been officially verified and confirmed by our executive team. Production and warehouse allocation are now in progress.",
            "PROCESSING": "Your order is currently being prepared and packed at our central manufacturing warehouse.",
            "PACKED": "Your garments have undergone quality assurance inspection and have been securely packaged.",
            "READY_FOR_DISPATCH": "Your parcel is staged at our distribution dock for island-wide courier handover.",
            "DISPATCHED": "Your order has been dispatched from our central warehouse and is now on route to your delivery district.",
            "IN_TRANSIT": "Your consignment is out for delivery with our regional distribution fleet.",
            "DELIVERED": "Your order has been delivered successfully. Thank you for partnering with BIG LOOK PVT LTD!",
            "CANCELLED": "Your order has been cancelled. Any pre-allocated inventory has been returned."
        }
        status_info = status_descriptions.get(new_status, f"Your order status has changed to {new_status}.")
        tracking_link = f"http://localhost:3000/tracking?order={order_number}"

        html_body = f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
            <div style="background-color: #0b1a30; padding: 16px; text-align: center; border-radius: 6px;">
                <h2 style="color: #d4af37; margin: 0; font-size: 22px;">BIG LOOK PVT LTD</h2>
                <p style="color: #ffffff; margin: 4px 0 0 0; font-size: 12px;">ORDER STATUS UPDATE NOTIFICATION</p>
            </div>
            <div style="padding: 20px 0;">
                <p style="color: #1e293b; font-size: 15px;">{name_greeting}</p>
                <p style="color: #475569; font-size: 14px; line-height: 1.5;">
                    Your order <strong>#{order_number}</strong> has transitioned to:
                </p>
                <div style="text-align: center; margin: 20px 0;">
                    <span style="background: #0b1a30; color: #d4af37; padding: 10px 24px; border-radius: 20px; font-weight: bold; font-size: 15px; border: 1px solid #d4af37; display: inline-block;">
                        {new_status}
                    </span>
                </div>
                <p style="color: #334155; font-size: 13px; line-height: 1.6; background: #f8fafc; padding: 12px; border-radius: 6px; border-left: 4px solid #d4af37;">
                    {status_info}
                </p>
                {f'<p style="color: #64748b; font-size: 12px; margin-top: 10px;"><strong>Internal Notes:</strong> {notes}</p>' if notes else ''}
                
                <div style="text-align: center; margin: 25px 0;">
                    <a href="{tracking_link}" style="background-color: #0b1a30; color: #ffffff; padding: 10px 22px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 13px; display: inline-block;">
                        Track Live Order Timeline
                    </a>
                </div>

                <p style="color: #64748b; font-size: 13px;">Thank you for choosing BIG LOOK PVT LTD.</p>
            </div>
            <div style="border-top: 1px solid #eeeeee; padding-top: 15px; text-align: center; color: #999999; font-size: 11px;">
                Automated System Message &bull; Island-Wide Distribution &bull; Sri Lanka
            </div>
        </div>
        """
        return self._send_email(to_email, subject, html_body)

    def send_dealer_approval_email(self, to_email: str, business_name: str, is_approved: bool) -> bool:
        """Notifies dealer applicant upon admin approval decision."""
        status_text = "Approved" if is_approved else "Reviewed"
        subject = f"Dealer Account Application {status_text} - BIG LOOK PVT LTD"
        html_body = f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
            <div style="background-color: #0b1a30; padding: 15px; text-align: center; border-radius: 6px;">
                <h2 style="color: #d4af37; margin: 0;">BIG LOOK PVT LTD</h2>
            </div>
            <div style="padding: 20px 0;">
                <p>Dear {business_name},</p>
                <p>Your B2B Dealer partnership application has been <strong>{status_text.lower()}</strong> by our wholesale executive committee.</p>
                <p>You can now log in to access tiered wholesale catalog pricing and credit facilities.</p>
            </div>
        </div>
        """
        return self._send_email(to_email, subject, html_body)

    def send_staff_welcome_email(
        self,
        to_email: str,
        full_name: str,
        password: str,
        roles: List[str]
    ) -> bool:
        """Sends official corporate welcome email with login credentials to newly provisioned employee."""
        roles_str = ", ".join(roles) if roles else "Staff Member"
        subject = f"BIG LOOK PVT LTD - Welcome & Corporate Login Credentials"
        
        html_body = f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
            <div style="background-color: #0b1a30; padding: 18px; border-radius: 6px; text-align: center;">
                <h1 style="color: #d4af37; margin: 0; font-size: 24px; letter-spacing: 1px;">BIG LOOK PVT LTD</h1>
                <p style="color: #ffffff; margin: 6px 0 0 0; font-size: 13px;">OFFICIAL ENTERPRISE ONBOARDING</p>
            </div>
            
            <div style="padding: 24px 0;">
                <p style="color: #1e293b; font-size: 16px;">Dear <strong>{full_name}</strong>,</p>
                <p style="color: #475569; font-size: 14px; line-height: 1.6;">
                    An enterprise account has been provisioned for you by the <strong>Chief Executive Administrator</strong> of BIG LOOK PVT LTD.
                </p>
                
                <div style="background-color: #f8fafc; border: 1px solid #cbd5e1; border-left: 4px solid #d4af37; border-radius: 6px; padding: 16px; margin: 20px 0;">
                    <h3 style="color: #0b1a30; margin: 0 0 12px 0; font-size: 15px;">Your Enterprise Login Credentials:</h3>
                    <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                        <tr>
                            <td style="padding: 6px 0; color: #64748b; width: 140px;"><strong>Corporate Email:</strong></td>
                            <td style="padding: 6px 0; color: #0f172a; font-weight: bold;">{to_email}</td>
                        </tr>
                        <tr>
                            <td style="padding: 6px 0; color: #64748b;"><strong>Temporary Password:</strong></td>
                            <td style="padding: 6px 0; color: #0f172a; font-family: monospace; font-size: 14px; font-weight: bold; background: #e2e8f0; padding: 4px 8px; border-radius: 4px; display: inline-block;">{password}</td>
                        </tr>
                        <tr>
                            <td style="padding: 6px 0; color: #64748b;"><strong>Assigned Role(s):</strong></td>
                            <td style="padding: 6px 0; color: #0f172a;"><span style="background: #0b1a30; color: #d4af37; padding: 3px 8px; border-radius: 4px; font-size: 11px; font-weight: bold;">{roles_str}</span></td>
                        </tr>
                    </table>
                </div>

                <div style="background-color: #eff6ff; border: 1px solid #bfdbfe; border-radius: 6px; padding: 12px 16px; margin: 20px 0; font-size: 13px; color: #1e40af;">
                    <strong>Security Protocol Notice:</strong> When signing in, the system will automatically send a 6-digit one-time verification code (OTP) to this email address to verify your session.
                </div>

                <div style="text-align: center; margin: 28px 0;">
                    <a href="http://localhost:3000/login" style="background-color: #0b1a30; color: #d4af37; border: 1px solid #d4af37; padding: 12px 28px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 14px; display: inline-block;">
                        Sign In to Enterprise Console &rarr;
                    </a>
                </div>
            </div>

            <div style="border-top: 1px solid #eeeeee; padding-top: 15px; text-align: center; color: #999999; font-size: 11px;">
                &copy; 2026 BIG LOOK PVT LTD &bull; Manufacturing & Island-Wide Distribution &bull; Sri Lanka
            </div>
        </div>
        """
        return self._send_email(to_email, subject, html_body)



    def send_admin_payment_notification(
        self,
        to_admin_email: str,
        order_number: str,
        invoice_number: str,
        payment_number: str,
        customer_name: str,
        payment_method: str,
        amount_paid: Any,
        balance_remaining: Any,
        reference_number: Optional[str] = None,
        notes: Optional[str] = None
    ) -> bool:
        """Notifies the Chief Executive Administrator when an order payment is successfully recorded or approved."""
        subject = f"[PAYMENT CONFIRMED] LKR {float(amount_paid):,.2f} for Order #{order_number} ({payment_method}) - BIG LOOK PVT LTD"
        admin_link = "http://localhost:3000/admin/orders"

        html_body = f"""
        <div style="font-family: Arial, sans-serif; max-width: 620px; margin: auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
            <div style="background-color: #0b1a30; padding: 18px; border-radius: 6px; text-align: center;">
                <h1 style="color: #d4af37; margin: 0; font-size: 22px;">BIG LOOK PVT LTD</h1>
                <p style="color: #ffffff; margin: 5px 0 0 0; font-size: 12px; letter-spacing: 1px;">FINANCIAL PAYMENT NOTIFICATION &bull; CHIEF EXECUTIVE ALERT</p>
            </div>
            
            <div style="padding: 20px 0;">
                <p style="color: #1e293b; font-size: 15px;">Chief Executive Administrator,</p>
                <p style="color: #475569; font-size: 14px; line-height: 1.5;">
                    A payment has been officially recorded and confirmed for Order <strong>#{order_number}</strong>.
                </p>

                <div style="background-color: #f8fafc; border: 1px solid #cbd5e1; border-left: 4px solid #10b981; border-radius: 6px; padding: 16px; margin: 18px 0;">
                    <h3 style="color: #0b1a30; margin: 0 0 10px 0; font-size: 15px;">Transaction Breakdown:</h3>
                    <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                        <tr>
                            <td style="padding: 5px 0; color: #64748b; width: 160px;"><strong>Order Reference:</strong></td>
                            <td style="padding: 5px 0; color: #0f172a; font-weight: bold;">#{order_number}</td>
                        </tr>
                        <tr>
                            <td style="padding: 5px 0; color: #64748b;"><strong>Invoice Reference:</strong></td>
                            <td style="padding: 5px 0; color: #0f172a; font-weight: bold;">{invoice_number}</td>
                        </tr>
                        <tr>
                            <td style="padding: 5px 0; color: #64748b;"><strong>Payment Receipt #:</strong></td>
                            <td style="padding: 5px 0; color: #0f172a; font-family: monospace; font-weight: bold;">{payment_number}</td>
                        </tr>
                        <tr>
                            <td style="padding: 5px 0; color: #64748b;"><strong>Customer / Business:</strong></td>
                            <td style="padding: 5px 0; color: #0f172a; font-weight: bold;">{customer_name}</td>
                        </tr>
                        <tr>
                            <td style="padding: 5px 0; color: #64748b;"><strong>Payment Method:</strong></td>
                            <td style="padding: 5px 0; color: #0f172a;"><span style="background: #0b1a30; color: #d4af37; padding: 2px 8px; border-radius: 4px; font-weight: bold; font-size: 11px;">{payment_method}</span></td>
                        </tr>
                        {f'<tr><td style="padding: 5px 0; color: #64748b;"><strong>Slip / Ref #:</strong></td><td style="padding: 5px 0; color: #0f172a; font-weight: bold;">{reference_number}</td></tr>' if reference_number else ''}
                        <tr>
                            <td style="padding: 6px 0; color: #64748b; font-size: 14px;"><strong>Amount Collected:</strong></td>
                            <td style="padding: 6px 0; color: #047857; font-weight: bold; font-size: 16px;">LKR {float(amount_paid):,.2f}</td>
                        </tr>
                        <tr>
                            <td style="padding: 5px 0; color: #64748b;"><strong>Remaining Balance:</strong></td>
                            <td style="padding: 5px 0; color: {'#047857' if float(balance_remaining) == 0 else '#b91c1c'}; font-weight: bold;">LKR {float(balance_remaining):,.2f}</td>
                        </tr>
                    </table>
                </div>

                {f'<p style="color: #64748b; font-size: 12px; margin-top: 8px;"><strong>Verification Notes:</strong> {notes}</p>' if notes else ''}

                <div style="text-align: center; margin: 24px 0;">
                    <a href="{admin_link}" style="background-color: #0b1a30; color: #d4af37; border: 1px solid #d4af37; padding: 11px 26px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 13px; display: inline-block;">
                        View Invoices & Orders in Admin Hub &rarr;
                    </a>
                </div>
            </div>

            <div style="border-top: 1px solid #eeeeee; padding-top: 15px; text-align: center; color: #999999; font-size: 11px;">
                &copy; 2026 BIG LOOK PVT LTD &bull; Financial Audit System &bull; Sri Lanka
            </div>
        </div>
        """
        return self._send_email(to_admin_email, subject, html_body)

    def send_customer_payment_receipt(
        self,
        to_customer_email: str,
        customer_name: str,
        order_number: str,
        invoice_number: str,
        payment_number: str,
        payment_method: str,
        amount_paid: Any,
        balance_remaining: Any,
        reference_number: Optional[str] = None
    ) -> bool:
        """Sends official Thank You and payment receipt confirmation email to the user / customer."""
        subject = f"Payment Receipt & Confirmation: Order #{order_number} - BIG LOOK PVT LTD"
        name_greeting = f"Dear {customer_name}," if customer_name else "Dear Valued Customer,"
        tracking_link = f"http://localhost:3000/tracking?order={order_number}"

        status_text = "PAID IN FULL" if float(balance_remaining) <= 0.001 else "PARTIALLY PAID"

        html_body = f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
            <div style="background-color: #0b1a30; padding: 18px; border-radius: 6px; text-align: center;">
                <h1 style="color: #d4af37; margin: 0; font-size: 22px;">BIG LOOK PVT LTD</h1>
                <p style="color: #ffffff; margin: 5px 0 0 0; font-size: 12px; letter-spacing: 1px;">OFFICIAL PAYMENT RECEIPT & CONFIRMATION</p>
            </div>
            
            <div style="padding: 22px 0;">
                <p style="color: #1e293b; font-size: 16px;">{name_greeting}</p>
                <p style="color: #475569; font-size: 14px; line-height: 1.6;">
                    Thank you for your payment! We have successfully received and verified your payment for Order <strong>#{order_number}</strong>.
                </p>

                <div style="background-color: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 6px; padding: 16px; margin: 20px 0;">
                    <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #d1fae5; padding-bottom: 10px; margin-bottom: 12px;">
                        <span style="font-size: 14px; font-weight: bold; color: #065f46;">Receipt #{payment_number}</span>
                        <span style="background: #047857; color: #ffffff; padding: 3px 10px; border-radius: 12px; font-size: 11px; font-weight: bold;">{status_text}</span>
                    </div>

                    <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                        <tr>
                            <td style="padding: 5px 0; color: #64748b; width: 140px;">Order Reference:</td>
                            <td style="padding: 5px 0; color: #0f172a; font-weight: bold;">#{order_number}</td>
                        </tr>
                        <tr>
                            <td style="padding: 5px 0; color: #64748b;">Invoice Reference:</td>
                            <td style="padding: 5px 0; color: #0f172a; font-weight: bold;">{invoice_number}</td>
                        </tr>
                        <tr>
                            <td style="padding: 5px 0; color: #64748b;">Payment Method:</td>
                            <td style="padding: 5px 0; color: #0f172a; font-weight: bold;">{payment_method.replace('_', ' ')}</td>
                        </tr>
                        {f'<tr><td style="padding: 5px 0; color: #64748b;">Reference / Slip #:</td><td style="padding: 5px 0; color: #0f172a; font-weight: bold;">{reference_number}</td></tr>' if reference_number else ''}
                        <tr>
                            <td style="padding: 6px 0; color: #64748b; font-size: 14px;"><strong>Amount Paid:</strong></td>
                            <td style="padding: 6px 0; color: #047857; font-weight: bold; font-size: 16px;">LKR {float(amount_paid):,.2f}</td>
                        </tr>
                        <tr>
                            <td style="padding: 5px 0; color: #64748b;">Remaining Balance:</td>
                            <td style="padding: 5px 0; color: {'#047857' if float(balance_remaining) <= 0.001 else '#b91c1c'}; font-weight: bold;">LKR {float(balance_remaining):,.2f}</td>
                        </tr>
                    </table>
                </div>

                <p style="color: #475569; font-size: 13px; line-height: 1.5;">
                    Your order is confirmed and scheduled for island-wide dispatch across our Sri Lanka logistics routes. You can track your parcel anytime using the link below.
                </p>

                <div style="text-align: center; margin: 26px 0;">
                    <a href="{tracking_link}" style="background-color: #d4af37; color: #0b1a30; padding: 12px 28px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 14px; display: inline-block;">
                        Track Order Delivery Live &rarr;
                    </a>
                </div>
            </div>

            <div style="border-top: 1px solid #eeeeee; padding-top: 15px; text-align: center; color: #999999; font-size: 11px;">
                &copy; 2026 BIG LOOK PVT LTD &bull; Manufacturing & Island-Wide Distribution &bull; Sri Lanka
            </div>
        </div>
        """
        return self._send_email(to_customer_email, subject, html_body)

    def send_order_bill_email(self, to_email: str, bill: Dict[str, Any]) -> bool:
        """
        Sends a full itemized digital Bill / Tax Invoice email to a customer or dealer.
        """
        fin = bill["financials"]
        cust = bill["customer"]
        comp = bill["company"]
        order_number = bill["order_number"]
        invoice_number = bill["invoice_number"]
        subject = f"Digital Bill & Invoice #{invoice_number} (Order #{order_number}) - {comp['name']}"

        rows_html = ""
        for it in bill["items"]:
            rows_html += f"""
            <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 9px 10px; color: #0f172a; font-weight: 600;">
                    {it['product_name']}<br/>
                    <span style="font-size: 11px; color: #64748b; font-family: monospace;">{it['sku']}</span>
                </td>
                <td style="padding: 9px 10px; text-align: center; color: #334155;">{it['quantity']}</td>
                <td style="padding: 9px 10px; text-align: right; color: #334155;">Rs. {it['unit_price']:,.2f}</td>
                <td style="padding: 9px 10px; text-align: right; color: #0f172a; font-weight: bold;">Rs. {it['total_price']:,.2f}</td>
            </tr>
            """

        discount_row = (
            f'<tr><td style="padding: 4px 0; color: #059669;">Discount:</td><td style="padding: 4px 0; text-align: right; color: #059669;">- Rs. {fin["discount"]:,.2f}</td></tr>'
            if fin["discount"] > 0 else ""
        )
        tax_row = (
            f'<tr><td style="padding: 4px 0; color: #64748b;">VAT / Tax:</td><td style="padding: 4px 0; text-align: right;">Rs. {fin["tax_amount"]:,.2f}</td></tr>'
            if fin["tax_amount"] > 0 else ""
        )
        delivery_row = (
            f'<tr><td style="padding: 4px 0; color: #64748b;">Delivery Fee:</td><td style="padding: 4px 0; text-align: right;">Rs. {fin["delivery_fee"]:,.2f}</td></tr>'
            if fin["delivery_fee"] > 0 else ""
        )

        paid_badge_bg = "#047857" if bill["payment_status"] == "PAID" else "#b91c1c"
        html_body = f"""
        <div style="font-family: Arial, sans-serif; max-width: 660px; margin: auto; padding: 22px; border: 1px solid #e2e8f0; border-radius: 10px; background: #ffffff;">
            <div style="background-color: #0b1a30; padding: 20px; border-radius: 8px; display: flex; justify-content: space-between; align-items: center;">
                <div>
                    <h1 style="color: #d4af37; margin: 0; font-size: 22px; letter-spacing: 1px;">{comp['name']}</h1>
                    <p style="color: #cbd5e1; margin: 4px 0 0 0; font-size: 11px;">{comp['address']} &bull; VAT: {comp['vat_reg']}</p>
                </div>
            </div>

            <div style="padding: 18px 0; border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between;">
                <div style="font-size: 13px; color: #334155;">
                    <p style="margin: 0 0 4px 0; font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: bold;">Billed To</p>
                    <p style="margin: 0; font-weight: bold; color: #0f172a;">{cust['name']}</p>
                    <p style="margin: 2px 0;">{cust.get('address') or ''}</p>
                    <p style="margin: 2px 0;">{cust.get('phone') or ''} &bull; {to_email}</p>
                </div>
                <div style="text-align: right; font-size: 13px;">
                    <p style="margin: 0; font-weight: bold; color: #0b1a30; font-size: 15px;">{invoice_number}</p>
                    <p style="margin: 2px 0; color: #64748b;">Order: #{order_number}</p>
                    <span style="display: inline-block; margin-top: 6px; padding: 3px 10px; border-radius: 12px; background: {paid_badge_bg}; color: #ffffff; font-size: 11px; font-weight: bold;">
                        {bill['payment_status']}
                    </span>
                </div>
            </div>

            <table style="width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px;">
                <thead>
                    <tr style="background: #f8fafc; border-bottom: 2px solid #cbd5e1; color: #475569; text-align: left;">
                        <th style="padding: 10px;">Item Description</th>
                        <th style="padding: 10px; text-align: center;">Qty</th>
                        <th style="padding: 10px; text-align: right;">Unit Price</th>
                        <th style="padding: 10px; text-align: right;">Line Total</th>
                    </tr>
                </thead>
                <tbody>
                    {rows_html}
                </tbody>
            </table>

            <div style="margin-top: 18px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px;">
                <table style="width: 100%; font-size: 13px; border-collapse: collapse;">
                    <tr><td style="padding: 4px 0; color: #64748b;">Subtotal:</td><td style="padding: 4px 0; text-align: right;">Rs. {fin['subtotal']:,.2f}</td></tr>
                    {discount_row}
                    {tax_row}
                    {delivery_row}
                    <tr style="border-top: 1px solid #cbd5e1;">
                        <td style="padding: 8px 0 4px 0; font-weight: bold; font-size: 15px; color: #0b1a30;">Net Total (LKR):</td>
                        <td style="padding: 8px 0 4px 0; text-align: right; font-weight: bold; font-size: 16px; color: #0b1a30;">Rs. {fin['total_amount']:,.2f}</td>
                    </tr>
                    <tr><td style="padding: 3px 0; color: #047857;">Amount Paid:</td><td style="padding: 3px 0; text-align: right; color: #047857; font-weight: bold;">Rs. {fin['amount_paid']:,.2f}</td></tr>
                    <tr><td style="padding: 3px 0; color: #b91c1c;">Balance Due:</td><td style="padding: 3px 0; text-align: right; color: #b91c1c; font-weight: bold;">Rs. {fin['balance_due']:,.2f}</td></tr>
                </table>
            </div>

            <div style="border-top: 1px solid #eeeeee; margin-top: 20px; padding-top: 12px; text-align: center; color: #94a3b8; font-size: 11px;">
                Thank you for shopping with {comp['name']} &bull; Support: {comp['phone']}
            </div>
        </div>
        """
        return self._send_email(to_email, subject, html_body, text_body=bill.get("whatsapp_message"))


email_service = EmailService()

