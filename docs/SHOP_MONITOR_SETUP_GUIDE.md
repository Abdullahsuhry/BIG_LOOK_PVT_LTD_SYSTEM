# BIG LOOK PVT LTD — Shop Counter Monitor & POS Hardware Setup Guide

This guide explains how to set up a dedicated **Shop POS Monitor** (Single-Screen or Dual-Monitor Customer Display) on any Windows 10/11 PC or laptop.

---

## Option 1: Single Shop Counter Monitor (Fastest Setup)

1. Connect your shop counter monitor (HDMI / VGA / DisplayPort) to your store computer or laptop.
2. Plug in your **USB HID Barcode Scanner** and **80mm Thermal Receipt Printer**.
3. Double-click **`start_shop_pos.bat`** in the `BIG_LOOK` root directory.
   - Automatically verifies and boots the FastAPI backend (`:8000`) and Next.js frontend (`:3000`).
   - Opens **http://localhost:3000/admin/pos** inside Chrome or Edge in distraction-free **App Mode**.
4. Log in with a Staff/Cashier account (once signed in, the browser preserves your session token).
5. Click **Fullscreen** in the top-right corner of the POS screen (or collapse the sidebar using `<`) for maximum product grid visibility.

---

## Option 2: Dual-Monitor Shop Counter Setup (Cashier + Customer Facing Screen)

Ideal when placing one monitor facing the cashier and a second monitor facing customers on the counter:

1. Connect the second monitor to the PC.
2. Press **`Win + P`** on Windows and select **Extend**.
3. Double-click **`start_shop_kiosk.bat`** (or click **Customer Display (Monitor 2)** from inside `/admin/pos`).
4. Drag the **Customer Display** window (`/pos-display`) onto the customer-facing monitor and press **`F11`** for full screen.
5. Every barcode scan, discount, subtotal, net total (LKR), and cash change due syncs in real time to the customer display.

---

## Option 3: Another Cashier PC / Counter Monitor Over Shop LAN (No Code Needed)

If you have a **second cashier computer or laptop** at another counter:
1. **Do NOT copy `start_shop_pos.bat` to the second PC** (`start_shop_pos.bat` starts the local database/backend, which only lives on the Main Shop PC).
2. On the **Main Shop PC**, right-click **`allow_lan_firewall.bat`** and choose **Run as administrator** once to allow Port `3000` over your Shop Wi-Fi/LAN.
3. Copy **only [`open_cashier_monitor.bat`](../open_cashier_monitor.bat)** onto the Desktop of the **second cashier PC**.
4. Double-click **`open_cashier_monitor.bat`** on the second PC — it connects over LAN (`http://192.168.50.231:3000/admin/pos`) and opens full-screen POS App Mode with **zero code, Python, or Node.js** installed on that PC.

---

## Hardware Configuration

### USB Barcode Scanners (HID Keyboard Wedge)
- Works plug-and-play with 1D/2D USB scanners (Zebra, Honeywell, Datalogic, generic).
- Ensure the scanner is configured with an **Enter (`CR/LF`) Suffix** (enabled by default on virtually all scanners).
- Navigate to **`/admin/shop-monitor`** inside the web portal to test and verify barcode scanning speed and product matching.
- **POS Cashier Keyboard Shortcuts:**
  - `F2` — Re-focus barcode scanner input immediately
  - `F4` — Clear current basket
  - `F8` — Complete sale and open thermal receipt print dialog

### 80mm Thermal Receipt Printers (Xprinter / Epson TM-T82)
1. Install the printer's Windows driver and set it as the **Default Printer** in Windows Settings.
2. In Chrome/Edge print settings when printing the first receipt:
   - Choose **Paper Size: 80mm** (or 72mm printable width)
   - Set **Margins: None**
   - Uncheck **Headers and footers**
3. Use the **Print 80mm Alignment Test Receipt** button inside `/admin/shop-monitor` to confirm clean margin alignment.

---

## Auto-Start on Windows Boot (Dedicated Shop Terminal)

To make the shop counter monitor open automatically every morning when the PC powers on:

1. Double-click **`setup_windows_autostart.bat`** once.
2. It creates:
   - A Desktop shortcut (`BIG LOOK Shop POS`)
   - A Windows Startup entry (`shell:startup`) that launches `start_shop_pos.bat` automatically on login.

---

## Offline Operation & Shop Wi-Fi Access

- **100% Offline Capable:** The FastAPI backend, SQLite database (`big_look.db`), POS checkout, barcode lookup, daily closing summary, and receipt printing all run locally without needing internet access.
- **Supervisor Mobile/Tablet Access:** Any phone or tablet connected to the same shop Wi-Fi router can open `http://<SHOP-PC-IP>:3000/admin` (find IP with `ipconfig`) to check live sales, expenses, and stock prediction alerts.
- **Customer Digital Billing (Email & WhatsApp) + Offline Printing:** See [ONLINE_BILLING_GUIDE.md](./ONLINE_BILLING_GUIDE.md) for sending itemized bills from `/admin/orders` and `/admin/pos`.
