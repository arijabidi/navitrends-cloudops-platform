# Navitrends — Stack de Supervision

## Services
| Service | Port | URL |
|---|---|---|
| Prometheus | 9090 | http://SERVER_IP:9090 |
| Grafana | 3000 | http://SERVER_IP:3000 |
| Alertmanager | 9093 | http://SERVER_IP:9093 |
| Uptime Kuma | 3001 | http://SERVER_IP:3001 |
| Blackbox | 9115 | http://SERVER_IP:9115 |
| Node Exporter | 9100 | http://SERVER_IP:9100 |
| cAdvisor | 8083 | http://SERVER_IP:8083 |

## Déploiement
```bash
cd monitoring
docker compose up -d
```

## Credentials Grafana
- Login : admin
- Password : Navitrends2025!
