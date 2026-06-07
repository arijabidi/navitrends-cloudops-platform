#!/bin/bash
echo "════════════════════════════════════════════"
echo "   NAVITRENDS — Segmentation Réseau Docker"
echo "════════════════════════════════════════════"

# Supprimer si existe
for net in navitrends-dmz navitrends-production navitrends-db navitrends-monitoring; do
    docker network rm $net 2>/dev/null && echo "  Supprimé : $net" || true
done

echo ""
echo "Création des réseaux segmentés..."

# DMZ - services exposés
docker network create \
  --driver bridge \
  --subnet 172.30.1.0/24 \
  --gateway 172.30.1.1 \
  --label "zone=dmz" \
  navitrends-dmz
echo "  ✅ DMZ créé : 172.30.1.0/24"

# Production - applications
docker network create \
  --driver bridge \
  --subnet 172.30.2.0/24 \
  --gateway 172.30.2.1 \
  --label "zone=production" \
  navitrends-production
echo "  ✅ Production créé : 172.30.2.0/24"

# Base de données - isolé
docker network create \
  --driver bridge \
  --subnet 172.30.3.0/24 \
  --gateway 172.30.3.1 \
  --internal \
  --label "zone=database" \
  navitrends-db
echo "  ✅ Database créé : 172.30.3.0/24 (isolé)"

# Monitoring
docker network create \
  --driver bridge \
  --subnet 172.30.4.0/24 \
  --gateway 172.30.4.1 \
  --label "zone=monitoring" \
  navitrends-monitoring
echo "  ✅ Monitoring créé : 172.30.4.0/24"

echo ""
echo "── Réseaux actifs ───────────────────────────"
docker network ls | grep navitrends
echo "════════════════════════════════════════════"
