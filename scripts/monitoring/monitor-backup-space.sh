#!/bin/bash

BACKUP_DIR="$HOME/mariadb-backups"
LOG_FILE="$HOME/backup-monitor.log"
BUCKET="navitrends1-backups"

echo "[$(date '+%Y-%m-%d %H:%M:%S')]" >> "$LOG_FILE"

# Espace local
LOCAL_SIZE=$(du -sh "$BACKUP_DIR" 2>/dev/null | cut -f1)
echo "📁 Local: $LOCAL_SIZE" >> "$LOG_FILE"

# Espace cloud
CLOUD_SIZE=$(b2 ls "b2://$BUCKET" --long 2>/dev/null | awk '{sum+=$2} END {if (sum) print sum/1024/1024 " MB"; else print "0 MB"}')
echo "☁️ Cloud: $CLOUD_SIZE" >> "$LOG_FILE"

# Nombre de backups
NB_BACKUPS=$(ls -1 "$BACKUP_DIR"/*.sql.gz 2>/dev/null | wc -l)
echo "📦 Backups locaux: $NB_BACKUPS" >> "$LOG_FILE"

# Nombre de backups cloud
NB_CLOUD=$(b2 ls "b2://$BUCKET" --long 2>/dev/null | grep "\.enc$" | wc -l)
echo "☁️ Backups cloud: $NB_CLOUD" >> "$LOG_FILE"

echo "---" >> "$LOG_FILE"

# Afficher les dernières lignes
tail -6 "$LOG_FILE"
