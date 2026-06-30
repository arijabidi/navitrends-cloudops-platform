#!/bin/bash
echo "🔧 CORRECTION POST-REDÉMARRAGE"
echo "==============================="

# 1. Redémarrer tous les services
echo "1. Redémarrage des services..."
docker restart prometheus_new navitrends_loki navitrends_promtail navitrends_blackbox navitrends_grafana ollama navitrends_ollama_exporter navitrends_cadvisor 2>/dev/null

sleep 15

# 2. Vérifier les services
echo "2. Vérification des services..."
for service in "loki:3100" "prometheus:9090" "grafana:3000" "ollama:11434"; do
  name=$(echo $service | cut -d: -f1)
  port=$(echo $service | cut -d: -f2)
  if curl -s http://localhost:$port/ready > /dev/null 2>&1; then
    echo "   ✅ $name OK"
  else
    echo "   ❌ $name KO - Redémarrage..."
    if [ "$name" = "loki" ]; then docker restart navitrends_loki; fi
    if [ "$name" = "prometheus" ]; then docker restart prometheus_new; fi
    if [ "$name" = "ollama" ]; then docker restart ollama; fi
  fi
done

# 3. Vérifier les métriques
echo "3. Vérification des métriques..."
sleep 10
curl -s "http://localhost:9090/api/v1/targets" | jq '.data.activeTargets[] | {job: .labels.job, health: .health}'

echo ""
echo "✅ Correction terminée !"
echo "📊 Dashboards : http://13.49.130.254:3000"
