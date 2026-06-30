#!/usr/bin/env python3
# Navitrends CloudOps API

import docker
import psutil
import subprocess
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import urllib.request
import os
import glob

app = FastAPI(title="Navitrends CloudOps API", version="1.0.0")

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

docker_client = docker.DockerClient(base_url='unix://var/run/docker.sock')

@app.get("/api/system/metrics")
async def get_system_metrics():
    return {
        "cpu": psutil.cpu_percent(interval=1),
        "ram": psutil.virtual_memory().percent,
        "disk": psutil.disk_usage('/').percent,
    }

@app.get("/api/services")
async def get_services():
    services = []
    for container in docker_client.containers.list(all=True):
        services.append({
            "name": container.name,
            "status": container.status,
            "image": container.image.tags[0] if container.image.tags else "unknown"
        })
    return services

@app.post("/api/services/{name}/{action}")
async def service_action(name: str, action: str):
    try:
        container = docker_client.containers.get(name)
        if action == "start":
            container.start()
        elif action == "stop":
            container.stop()
        elif action == "restart":
            container.restart()
        return {"status": "success"}
    except Exception as e:
        return {"status": "error", "message": str(e)}

@app.get("/api/backups/list")
async def list_backups():
    backups = glob.glob("/home/ubuntu/mariadb-backups/*.sql.gz")
    result = []
    for b in backups:
        result.append({
            "name": os.path.basename(b),
            "size": os.path.getsize(b),
            "date": os.path.getctime(b)
        })
    return sorted(result, key=lambda x: x['date'], reverse=True)

@app.get("/api/alerts")
async def get_alerts():
    alerts = []
    if psutil.cpu_percent(interval=1) > 80:
        alerts.append({"type": "warning", "message": f"CPU > 80% ({psutil.cpu_percent()}%)"})
    if psutil.virtual_memory().percent > 85:
        alerts.append({"type": "critical", "message": f"RAM > 85% ({psutil.virtual_memory().percent}%)"})
    for container in docker_client.containers.list(all=True):
        if container.status != 'running':
            alerts.append({"type": "critical", "message": f"Service {container.name} is {container.status}"})
    return alerts
