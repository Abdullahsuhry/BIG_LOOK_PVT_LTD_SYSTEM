/**
 * Real-time dual-monitor synchronization channel between the Cashier POS screen
 * (/admin/pos) and Customer-Facing Shop Monitor (/pos-display).
 */

export interface CustomerDisplayItem {
  name: string;
  sku: string;
  quantity: number;
  unit_price: number;
}

export interface CustomerDisplayState {
  status: "IDLE" | "ACTIVE" | "COMPLETED";
  cashierName?: string;
  customerName?: string;
  items: CustomerDisplayItem[];
  subtotal: number;
  discount: number;
  netTotal: number;
  paymentMethod?: string;
  cashTendered?: number;
  changeDue?: number;
  orderNumber?: string;
  updatedAt: number;
}

const CHANNEL_NAME = "biglook_pos_display_v1";
const STORAGE_KEY = "biglook_pos_display_state";

export const DEFAULT_DISPLAY_STATE: CustomerDisplayState = {
  status: "IDLE",
  items: [],
  subtotal: 0,
  discount: 0,
  netTotal: 0,
  updatedAt: 0,
};

export function publishCustomerDisplayState(state: CustomerDisplayState) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota
  }
  try {
    if ("BroadcastChannel" in window) {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage(state);
      ch.close();
    }
  } catch {
    // ignore BroadcastChannel errors
  }
}

export function subscribeCustomerDisplay(
  onUpdate: (state: CustomerDisplayState) => void
): () => void {
  if (typeof window === "undefined") return () => {};

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      onUpdate(JSON.parse(raw));
    }
  } catch {
    // ignore
  }

  let ch: BroadcastChannel | null = null;
  if ("BroadcastChannel" in window) {
    ch = new BroadcastChannel(CHANNEL_NAME);
    ch.onmessage = (ev) => {
      if (ev.data) {
        onUpdate(ev.data as CustomerDisplayState);
      }
    };
  }

  const onStorage = (ev: StorageEvent) => {
    if (ev.key === STORAGE_KEY && ev.newValue) {
      try {
        onUpdate(JSON.parse(ev.newValue));
      } catch {
        // ignore
      }
    }
  };
  window.addEventListener("storage", onStorage);

  return () => {
    window.removeEventListener("storage", onStorage);
    if (ch) ch.close();
  };
}
