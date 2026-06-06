#!/bin/bash

BACKUP_DIR="$HOME/mariadb-backups"
DATE=$(date +%Y%m%d_%H%M%S)
mkdir -p "$BACKUP_DIR"
BACKUP_FILE="$BACKUP_DIR/mariadb-$DATE.sql.gz"
LOG_FILE="$BACKUP_DIR/backup.log"

log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG_FILE"
}

log "=== DÉBUT SAUVEGARDE MARIA DB ==="

# La commande qui fonctionne (sans sudo)
kubectl exec mariadb-5c877bb78d-vbzcm -- bash -c "mysqldump -u root -p'tFIz&j6@8yw#GK91*new' --all-databases" 2>/dev/null | gzip > "$BACKUP_FILE"

if [ -s "$BACKUP_FILE" ]; then
    SIZE=$(ls -lh "$BACKUP_FILE" | awk '{print $5}')
    log "✅ Backup réussi - Taille: $SIZE"
    
    # Nettoyage (garder 7 jours)
    find "$BACKUP_DIR" -name "*.sql.gz" -mtime +7 -delete
    log "🧹 Nettoyage effectué"
else
    log "❌ Échec du backup - fichier vide"
    exit 1
fi

log "=== FIN SAUVEGARDE ==="
