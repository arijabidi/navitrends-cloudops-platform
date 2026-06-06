#!/bin/bash

DATE=$(date +%Y%m%d)
LOG_FILE="$HOME/restore-cloud-test.log"
ENCRYPTION_PASS="Navitrends2025!"
BUCKET="navitrends1-backups"
TEST_DIR="/tmp/restore-test-$DATE"

log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG_FILE"
}

log "=== TEST RESTAURATION MENSUEL ($DATE) ==="

mkdir -p "$TEST_DIR"
cd "$TEST_DIR"

# Récupérer le dernier backup .enc (dernière colonne = nom du fichier)
LATEST=$(b2 ls "b2://$BUCKET" --long 2>/dev/null | grep "\.enc$" | awk '{print $NF}' | tail -1)

log "📦 Dernier backup trouvé: $LATEST"

if [ -z "$LATEST" ]; then
    log "❌ Aucun backup .enc trouvé"
    exit 1
fi

log "📥 Téléchargement..."
b2 download-file "b2://$BUCKET/$LATEST" "$LATEST"

if [ -f "$LATEST" ]; then
    log "✅ Téléchargement réussi"
    log "🔓 Déchiffrement..."
    openssl enc -aes-256-cbc -d -in "$LATEST" -out "${LATEST%.enc}" -pass pass:"$ENCRYPTION_PASS"
    
    if gunzip -t "${LATEST%.enc}" 2>/dev/null; then
        log "✅ TEST RÉUSSI - Backup valide"
    else
        log "❌ TEST ÉCHOUÉ - Backup corrompu"
        exit 1
    fi
else
    log "❌ Échec téléchargement"
    exit 1
fi

rm -rf "$TEST_DIR"
log "=== FIN TEST ==="
