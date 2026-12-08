#!/usr/bin/env bash
# ========================================================
# SKY FASHION - Linux Cashier Counter Monitor Client
# Copy this single file to ANY Linux Cashier PC (Ubuntu, Mint, Debian, Fedora, Raspberry Pi OS)
# ========================================================

set -u

DEFAULT_IP="192.168.50.231"
CFG_FILE="${HOME}/.biglook_server_ip.txt"
SERVER_IP="$DEFAULT_IP"

if [ -f "$CFG_FILE" ]; then
  SAVED_IP="$(tr -d ' \t\r\n' < "$CFG_FILE")"
  if [ -n "$SAVED_IP" ]; then
    SERVER_IP="$SAVED_IP"
  fi
fi

# Optional: create a clickable Desktop shortcut (run with --install-shortcut)
if [ "${1:-}" = "--install-shortcut" ]; then
  SCRIPT_PATH="$(cd "$(dirname "$0")" && pwd)/$(basename "$0")"
  DESKTOP_DIR="${XDG_DESKTOP_DIR:-$HOME/Desktop}"
  mkdir -p "$DESKTOP_DIR"
  DESKTOP_FILE="$DESKTOP_DIR/SKY_FASHION_POS.desktop"
  cat > "$DESKTOP_FILE" <<EOF
[Desktop Entry]
Type=Application
Name=SKY FASHION POS Monitor
Comment=Launch SKY FASHION Cashier Counter Monitor
Exec=bash "$SCRIPT_PATH"
Terminal=true
Categories=Office;
EOF
  chmod +x "$SCRIPT_PATH" "$DESKTOP_FILE"
  echo "[SUCCESS] Desktop shortcut created at: $DESKTOP_FILE"
  exit 0
fi

check_server() {
  local ip="$1"
  if command -v curl >/dev/null 2>&1; then
    local code
    code="$(curl -s -o /dev/null -w "%{http_code}" --connect-timeout 3 "http://${ip}:3000" || true)"
    [ "$code" = "200" ]
    return $?
  elif command -v python3 >/dev/null 2>&1; then
    python3 -c "import urllib.request; r=urllib.request.urlopen('http://${ip}:3000', timeout=3); exit(0 if r.status==200 else 1)" >/dev/null 2>&1
    return $?
  elif command -v wget >/dev/null 2>&1; then
    wget -q --timeout=3 --spider "http://${ip}:3000" >/dev/null 2>&1
    return $?
  fi
  return 0
}

echo "========================================================"
echo "   SKY FASHION - Linux Cashier Monitor Client"
echo "========================================================"
echo ""
echo "Connecting to Main Shop Server: http://${SERVER_IP}:3000 ..."

if ! check_server "$SERVER_IP"; then
  echo ""
  echo "[WARNING] Could not reach Main Shop PC at http://${SERVER_IP}:3000"
  echo "  1. Check that the Main Shop PC is turned on and SKY FASHION is running."
  echo "  2. Make sure both PCs are on the same Shop Wi-Fi / LAN cable."
  echo "  3. On the Main Windows PC, run allow_lan_firewall.bat once as Administrator."
  echo ""
  read -r -p "Enter Main PC IP [or press Enter to try ${SERVER_IP} anyway]: " NEW_IP || true
  NEW_IP="$(printf '%s' "${NEW_IP:-}" | tr -d ' \t\r\n')"
  if [ -n "$NEW_IP" ]; then
    SERVER_IP="$NEW_IP"
    printf '%s\n' "$NEW_IP" > "$CFG_FILE"
  fi
fi

PC_NAME="$(hostname -s 2>/dev/null || hostname 2>/dev/null || echo 'LINUX-POS')"
PC_NAME="$(printf '%s' "$PC_NAME" | tr -cd 'A-Za-z0-9._-')"
TARGET_URL="http://${SERVER_IP}:3000/admin/pos?terminal=${PC_NAME}"

echo ""
echo "Launching Cashier POS Monitor -> ${TARGET_URL}"

for browser in google-chrome google-chrome-stable chromium-browser chromium microsoft-edge brave-browser; do
  if command -v "$browser" >/dev/null 2>&1; then
    nohup "$browser" --app="$TARGET_URL" --start-maximized >/dev/null 2>&1 &
    echo "Done! Opened in $browser App Mode."
    exit 0
  fi
done

if command -v firefox >/dev/null 2>&1; then
  nohup firefox "$TARGET_URL" >/dev/null 2>&1 &
  echo "Done! Opened in Firefox."
  exit 0
fi

if command -v xdg-open >/dev/null 2>&1; then
  nohup xdg-open "$TARGET_URL" >/dev/null 2>&1 &
  echo "Done! Opened in default browser."
  exit 0
fi

echo "[ERROR] No browser found. Open this URL manually in Chrome/Firefox:"
echo "  ${TARGET_URL}"
exit 1
