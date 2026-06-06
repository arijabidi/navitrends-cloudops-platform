#!/bin/bash
# =============================================================================
# NAVITRENDS — US-21 : Audit accès secrets
# =============================================================================
AUDIT_LOG="/var/log/navitrends/vault-audit.log"

echo "════════════════════════════════════════════"
echo "   NAVITRENDS — Audit Accès Secrets"
echo "════════════════════════════════════════════"
echo ""

# Vérifier que le vault est chiffré
echo "── Statut du Vault ──────────────────────────"
if head -1 ansible/vault/secrets.yml | grep -q "ANSIBLE_VAULT"; then
    echo "  ✅ Vault chiffré AES256"
else
    echo "  ❌ ATTENTION : Vault NON chiffré !"
fi

# Vérifier .gitignore
echo ""
echo "── Protection Git ───────────────────────────"
if grep -q "vault_pass" .gitignore 2>/dev/null; then
    echo "  ✅ vault_pass exclu de Git"
else
    echo "  ⚠️  vault_pass non dans .gitignore"
fi

if grep -q "secrets_plain" .gitignore 2>/dev/null; then
    echo "  ✅ secrets_plain exclu de Git"
else
    echo "  ⚠️  Ajouter secrets_plain dans .gitignore"
fi

# Vérifier secrets en clair dans Git
echo ""
echo "── Scan secrets en clair ────────────────────"
if git log --all --full-history -- "*.yml" | grep -q "password:"; then
    echo "  ⚠️  Attention : historique Git contient des patterns password"
else
    echo "  ✅ Aucun secret en clair détecté dans Git"
fi

# Historique des rotations
echo ""
echo "── Historique rotations ─────────────────────"
if [[ -f "${AUDIT_LOG}" ]]; then
    echo "  Dernières opérations :"
    tail -5 "${AUDIT_LOG}" | sed 's/^/    /'
else
    echo "  Aucune rotation effectuée"
fi

echo ""
echo "════════════════════════════════════════════"
