#!/bin/bash
echo "💾 SAUVEGARDE DES CONFIGURATIONS"

# Sauvegarder vers /etc
sudo cp /tmp/promtail-config.yaml /etc/promtail/ 2>/dev/null
sudo cp /tmp/loki-config.yaml /etc/loki/ 2>/dev/null
sudo cp /tmp/prometheus.yml /etc/prometheus/ 2>/dev/null
sudo cp /tmp/blackbox.yml /etc/blackbox_exporter/ 2>/dev/null
sudo cp /tmp/ollama-exporter.py /etc/ollama-exporter/ 2>/dev/null

# Sauvegarder vers ~/backups
mkdir -p ~/backups/configs
cp /etc/prometheus/prometheus.yml ~/backups/configs/ 2>/dev/null
cp /etc/loki/loki-config.yaml ~/backups/configs/ 2>/dev/null
cp /etc/promtail/promtail-config.yaml ~/backups/configs/ 2>/dev/null

echo "✅ Configurations sauvegardées !"
