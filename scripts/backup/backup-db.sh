#!/bin/bash

BACKUP_DIR="$HOME/mariadb-backups"
DATE=$(date +%Y%m%d_%H%M%S)
mkdir -p "$BACKUP_DIR"
BACKUP_FILE="$BACKUP_DIR/mariadb-$DATE.sql.gz"
LOG_FILE="$BACKUP_DIR/backup.log"
ENCRYPTION_PASS="Navitrends2025!"

log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG_FILE"
}

log "=== DÉBUT SAUVEGARDE MARIA DB ==="

kubectl exec mariadb-5c877bb78d-h825n -- bash -c "mysqldump -u root -p'tFIz&j6@8yw#GK91*new' --all-databases" 2>/dev/null | gzip > "$BACKUP_FILE"

if [ -s "$BACKUP_FILE" ]; then
    SIZE=$(ls -lh "$BACKUP_FILE" | awk '{print $5}')
    log "✅ Dump réussi - Taille: $SIZE"
    
    openssl enc -aes-256-cbc -salt -in "$BACKUP_FILE" -out "$BACKUP_FILE.enc" -pass pass:"$ENCRYPTION_PASS"
    
    if [ -f "$BACKUP_FILE.enc" ]; then
        ENC_SIZE=$(ls -lh "$BACKUP_FILE.enc" | awk '{print $5}')
        log "✅ Backup chiffré - Taille: $ENC_SIZE"
        rm -f "$BACKUP_FILE"
    fi
    
    find "$BACKUP_DIR" -name "*.sql.gz.enc" -mtime +7 -delete
    log "🧹 Nettoyage effectué"
else
    log "❌ Échec du backup"
    exit 1
fi

log "=== FIN SAUVEGARDE ==="
