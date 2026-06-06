#!/bin/bash
# =============================================================================
# NAVITRENDS — Vérification sécurité US-20
# =============================================================================
echo "════════════════════════════════════════════"
echo "   NAVITRENDS — Audit Sécurité US-20"
echo "════════════════════════════════════════════"

PASS=0
FAIL=0

check() {
    local desc="$1"
    local cmd="$2"
    if eval "$cmd" &>/dev/null; then
        echo "  ✅ $desc"
        PASS=$((PASS+1))
    else
        echo "  ❌ $desc"
        FAIL=$((FAIL+1))
    fi
}

echo ""
echo "── SSH ──────────────────────────────────────"
check "Root SSH désactivé" "grep -q 'PermitRootLogin no' /etc/ssh/sshd_config"
check "Auth mot de passe désactivée" "grep -q 'PasswordAuthentication no' /etc/ssh/sshd_config"
check "MaxAuthTries configuré" "grep -q 'MaxAuthTries 3' /etc/ssh/sshd_config"
check "Timeout SSH configuré" "grep -q 'ClientAliveInterval' /etc/ssh/sshd_config"
check "Banner SSH configuré" "grep -q 'Banner' /etc/ssh/sshd_config"

echo ""
echo "── Fail2ban ─────────────────────────────────"
check "Fail2ban installé" "command -v fail2ban-client"
check "Fail2ban actif" "systemctl is-active fail2ban"
check "Fail2ban SSH jail actif" "fail2ban-client status sshd 2>/dev/null"

echo ""
echo "── Firewall UFW ─────────────────────────────"
check "UFW installé" "command -v ufw"
check "UFW actif" "ufw status | grep -q 'Status: active'"

echo ""
echo "── Kernel / Sysctl ──────────────────────────"
check "SYN cookies activés" "sysctl net.ipv4.tcp_syncookies | grep -q '= 1'"
check "ASLR activé" "sysctl kernel.randomize_va_space | grep -q '= 2'"
check "IP forwarding désactivé" "sysctl net.ipv4.ip_forward | grep -q '= 0'"
check "ICMP redirects désactivés" "sysctl net.ipv4.conf.all.accept_redirects | grep -q '= 0'"

echo ""
echo "── Audit système ────────────────────────────"
check "Auditd installé" "command -v auditctl"
check "Auditd actif" "systemctl is-active auditd"

echo ""
echo "── Mises à jour ─────────────────────────────"
check "Unattended-upgrades installé" "dpkg -l unattended-upgrades | grep -q '^ii'"

echo ""
echo "════════════════════════════════════════════"
echo "  Résultat : ✅ $PASS réussis  ❌ $FAIL échoués"
TOTAL=$((PASS+FAIL))
SCORE=$((PASS*100/TOTAL))
echo "  Score CIS : ${SCORE}%"
echo "════════════════════════════════════════════"
