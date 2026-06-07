#!/bin/bash
# =============================================================================
# NAVITRENDS — US-21 : Rotation automatique des secrets
# =============================================================================
set -euo pipefail

VAULT_FILE="ansible/vault/secrets.yml"
VAULT_PASS_FILE="$HOME/.vault_pass"
LOG_FILE="/var/log/navitrends/rotation_$(date +%Y%m%d_%H%M%S).log"
AUDIT_LOG="/var/log/navitrends/vault-audit.log"

mkdir -p /var/log/navitrends

log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "${LOG_FILE}" "${AUDIT_LOG}"
}

generate_password() {
    openssl rand -base64 20 | tr -dc 'a-zA-Z0-9@#!' | head -c 20
}

log "=== Début rotation secrets Navitrends ==="
log "Utilisateur : $(whoami)"
log "Fichier vault : ${VAULT_FILE}"

# Déchiffrer
log "Déchiffrement du vault..."
ansible-vault decrypt "${VAULT_FILE}" \
    --vault-password-file "${VAULT_PASS_FILE}" \
    --output /tmp/secrets_temp.yml

# Générer nouveaux mots de passe
NEW_DB_ROOT=$(generate_password)
NEW_DB_ODOO=$(generate_password)
NEW_GRAFANA=$(generate_password)
NEW_REGISTRY=$(generate_password)

log "Nouveaux mots de passe générés"

# Mettre à jour les secrets
sed -i "s/db_root_password:.*/db_root_password: \"${NEW_DB_ROOT}\"/" /tmp/secrets_temp.yml
sed -i "s/db_odoo_password:.*/db_odoo_password: \"${NEW_DB_ODOO}\"/" /tmp/secrets_temp.yml
sed -i "s/grafana_admin_password:.*/grafana_admin_password: \"${NEW_GRAFANA}\"/" /tmp/secrets_temp.yml
sed -i "s/registry_password:.*/registry_password: \"${NEW_REGISTRY}\"/" /tmp/secrets_temp.yml

# Rechiffrer
log "Rechiffrement du vault..."
ansible-vault encrypt /tmp/secrets_temp.yml \
    --vault-password-file "${VAULT_PASS_FILE}" \
    --output "${VAULT_FILE}"

# Nettoyer
rm -f /tmp/secrets_temp.yml
log "Fichier temporaire supprimé"
log "=== Rotation terminée avec succès ==="
log "Secrets mis à jour : db_root, db_odoo, grafana, registry"

echo ""
echo "Rotation des secrets terminée !"
echo "Log : ${LOG_FILE}"
echo "Audit : ${AUDIT_LOG}"
