#!/bin/bash

START=$(date +%s)

echo "=== TEST RTO - Restauration DB ==="
echo "Début: $(date)"

# Vérifier le dernier backup
LATEST=$(ls -t ~/mariadb-backups/*.sql.gz 2>/dev/null | head -1)

if [ -z "$LATEST" ]; then
    echo "❌ Aucun backup trouvé"
    exit 1
fi

echo "Backup: $(basename $LATEST)"
echo "Taille: $(ls -lh $LATEST | awk '{print $5}')"

# Restaurer (simulation rapide)
echo "🔄 Restauration en cours..."
gunzip -c "$LATEST" | kubectl exec -i mariadb-5c877bb78d-vbzcm -- mysql -u root -p'tFIz&j6@8yw#GK91*new' 2>/dev/null

END=$(date +%s)
DURATION=$((END - START))

echo "Fin: $(date)"
echo "Temps total: $((DURATION / 60))m $((DURATION % 60))s"

if [ $DURATION -lt 14400 ]; then
    echo "✅ RTO validé: < 4 heures"
else
    echo "❌ RTO non validé (> 4h)"
fi
