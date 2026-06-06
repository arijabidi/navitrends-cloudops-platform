#!/bin/bash

MYSQL_PASS="tFIz&j6@8yw#GK91*new"
BACKUP_DIR="$HOME/mariadb-backups"

# Couleurs
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo "=== RESTAURATION MARIA DB ==="
echo ""

# Lister les backups disponibles
echo "📋 Backups disponibles:"
ls -lh $BACKUP_DIR/*.sql.gz 2>/dev/null || { echo "❌ Aucun backup trouvé"; exit 1; }
echo ""

# Vérifier paramètre
if [ -z "$1" ]; then
    echo -e "${RED}❌ Usage: $0 <backup_file>${NC}"
    echo "Exemple: $0 $BACKUP_DIR/mariadb-20260604_133051.sql.gz"
    exit 1
fi

BACKUP_FILE="$1"

# Vérifier si le fichier existe
if [ ! -f "$BACKUP_FILE" ]; then
    echo -e "${RED}❌ Fichier non trouvé: $BACKUP_FILE${NC}"
    exit 1
fi

# Afficher info backup
SIZE=$(ls -lh "$BACKUP_FILE" | awk '{print $5}')
echo -e "${YELLOW}📦 Backup sélectionné: $(basename $BACKUP_FILE) (${SIZE})${NC}"
echo ""

# Confirmation
echo -e "${RED}⚠️  ATTENTION: Cette opération va ECRASER toutes les données actuelles !${NC}"
read -p "Confirmer la restauration (oui/non) : " confirm

if [ "$confirm" != "oui" ]; then
    echo "❌ Restauration annulée"
    exit 0
fi

echo ""
echo "🔄 Restauration en cours..."

# Restaurer le backup
gunzip -c "$BACKUP_FILE" | kubectl exec -i mariadb-5c877bb78d-vbzcm -- mysql -u root -p"$MYSQL_PASS"

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ Restauration terminée avec succès !${NC}"
else
    echo -e "${RED}❌ Erreur lors de la restauration${NC}"
    exit 1
fi
