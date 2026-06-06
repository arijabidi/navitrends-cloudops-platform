#!/bin/bash

BACKUP_DIR="$HOME/mariadb-backups"
LOG_FILE="$BACKUP_DIR/sync-cloud.log"
ENCRYPTION_PASS="Navitrends2025!"
BUCKET="navitrends1-backups"

log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG_FILE"
}

log "=== DÉBUT SYNCHRONISATION VERS BACKBLAZE B2 ==="

# 1. Chiffrer les backups non encore chiffrés
for file in $BACKUP_DIR/*.sql.gz; do
    if [ -f "$file" ] && [ ! -f "$file.enc" ]; then
        log "🔐 Chiffrement: $(basename "$file")"
        openssl enc -aes-256-cbc -salt -in "$file" -out "$file.enc" -pass pass:"$ENCRYPTION_PASS"
        log "✅ Chiffré: $(basename "$file").enc"
    fi
done

# 2. Uploader les fichiers chiffrés
for file in $BACKUP_DIR/*.enc; do
    if [ -f "$file" ]; then
        filename=$(basename "$file")
        log "☁️ Upload: $filename"
        b2 upload-file "$BUCKET" "$file" "$filename"
        if [ $? -eq 0 ]; then
            log "✅ Upload réussi: $filename"
        else
            log "❌ Échec upload: $filename"
        fi
    fi
done

# 3. Lister les fichiers sur le cloud
log "📊 Fichiers sur Backblaze:"
b2 ls "b2://$BUCKET" --long 2>/dev/null | while read line; do
    log "   $line"
done

# 4. Calculer l'espace utilisé
log "📊 Espace utilisé:"
b2 ls "b2://$BUCKET" --long 2>/dev/null | awk '{sum+=$2} END {print "Total: " sum/1024/1024 " MB"}'

log "=== FIN SYNCHRONISATION ==="
