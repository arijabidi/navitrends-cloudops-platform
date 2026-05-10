from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
import subprocess, json, os, datetime, psutil

app = FastAPI(title="Navitrends CloudOps API", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

class DeployRequest(BaseModel):
    service: str
    action: str
    client_name: Optional[str] = "default"

class BackupRequest(BaseModel):
    service: str
    destination: Optional[str] = "/root/backups"

SERVICES = {
    "odoo":      {"dir": "/root/odoo-clean",      "port": 8069, "image": "odoo:18",             "container": "odoo-clean-odoo-1"},
    "nextcloud": {"dir": "/root/nextcloud-setup", "port": 8082, "image": "nextcloud:latest",    "container": "nextcloud-app"},
    "n8n":       {"dir": "/root/n8n-setup",       "port": 5678, "image": "n8nio/n8n:latest",    "container": "n8n-app"},
    "mautic":    {"dir": "/root/mautic-setup",    "port": 8081, "image": "mautic/mautic:latest", "container": "mautic-app"},
    "erpnext":   {"dir": "/root/frappe-setup",    "port": 8080, "image": "frappe/erpnext:latest","container": "frappe-erpnext"},
}

def run_cmd(cmd):
    r = subprocess.run(cmd, shell=True, capture_output=True, text=True, timeout=120)
    return {"stdout": r.stdout.strip(), "stderr": r.stderr.strip(), "returncode": r.returncode}

def docker_ps():
    out = run_cmd("docker ps -a --format '{{json .}}'")
    containers = {}
    for line in out["stdout"].splitlines():
        try:
            c = json.loads(line)
            containers[c.get("Names","").strip("/")] = c
        except:
            pass
    return containers

@app.get("/api/system/metrics")
def system_metrics():
    disk = psutil.disk_usage("/")
    net  = psutil.net_io_counters()
    return {
        "cpu_percent":   psutil.cpu_percent(interval=1),
        "cpu_count":     psutil.cpu_count(),
        "ram_total_gb":  round(psutil.virtual_memory().total / 1e9, 1),
        "ram_used_gb":   round(psutil.virtual_memory().used  / 1e9, 1),
        "ram_percent":   psutil.virtual_memory().percent,
        "disk_total_gb": round(disk.total / 1e9, 1),
        "disk_used_gb":  round(disk.used  / 1e9, 1),
        "disk_percent":  round(disk.percent, 1),
        "net_sent_mb":   round(net.bytes_sent / 1e6, 1),
        "net_recv_mb":   round(net.bytes_recv / 1e6, 1),
        "uptime_hours":  round((datetime.datetime.now().timestamp() - psutil.boot_time()) / 3600, 1),
        "timestamp":     datetime.datetime.now().isoformat(),
    }

@app.get("/api/system/info")
def system_info():
    return {
        "hostname": run_cmd("hostname")["stdout"],
        "ip":       run_cmd("hostname -I")["stdout"].split()[0],
        "os":       run_cmd("grep PRETTY_NAME /etc/os-release")["stdout"].split("=")[-1].strip('"'),
        "kernel":   run_cmd("uname -r")["stdout"],
        "docker":   run_cmd("docker --version")["stdout"],
        "server":   "vmi3024229",
    }

@app.get("/api/services")
def list_services():
    containers = docker_ps()
    result = []
    for name, config in SERVICES.items():
        c          = containers.get(config["container"], {})
        raw_status = c.get("Status", "")
        if "Up" in raw_status:
            status = "running"
        elif "Exited" in raw_status:
            status = "stopped"
        elif "Restarting" in raw_status:
            status = "restarting"
        else:
            status = "stopped"
        result.append({
            "name":      name,
            "status":    status,
            "port":      config["port"],
            "image":     config["image"],
            "uptime":    raw_status or "-",
            "container": config["container"],
            "url":       f"http://173.249.20.244:{config['port']}",
        })
    return result

@app.post("/api/services/action")
def service_action(req: DeployRequest):
    if req.service not in SERVICES:
        raise HTTPException(404, f"Service inconnu: {req.service}")
    svc   = SERVICES[req.service]
    cname = svc["container"]
    cmds  = {
        "start":   f"cd {svc['dir']} && docker-compose up -d",
        "stop":    f"docker stop {cname}",
        "restart": f"docker restart {cname}",
        "deploy":  f"cd {svc['dir']} && docker-compose pull && docker-compose up -d",
        "logs":    f"docker logs {cname} --tail=50",
    }
    if req.action not in cmds:
        raise HTTPException(400, f"Action invalide: {req.action}")
    r = run_cmd(cmds[req.action])
    return {"service": req.service, "action": req.action, "success": r["returncode"] == 0, "output": r["stdout"][-2000:], "error": r["stderr"][-500:] or None, "timestamp": datetime.datetime.now().isoformat()}

@app.get("/api/services/{service}/logs")
def service_logs(service: str, lines: int = 100):
    if service not in SERVICES:
        raise HTTPException(404, f"Service inconnu: {service}")
    out = run_cmd(f"docker logs {SERVICES[service]['container']} --tail={lines} --timestamps 2>&1")
    return {"service": service, "logs": out["stdout"], "lines": lines}

@app.get("/api/backups")
def list_backups():
    return {
        "files": run_cmd("ls -lh /root/backups/ 2>/dev/null | tail -20")["stdout"],
        "log":   run_cmd("tail -30 /root/backup-log.txt 2>/dev/null")["stdout"],
    }

@app.post("/api/backups/run")
def run_backup(req: BackupRequest):
    ts   = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
    dest = f"/root/backups/{req.service}_{ts}.tar.gz"
    cmd  = f"bash /root/backup-full.sh >> /root/backup-log.txt 2>&1" if req.service == "all" else \
           f"docker run --rm -v {req.service}_db-data:/data -v /root/backups:/backup alpine tar czf /backup/{req.service}_{ts}.tar.gz -C /data . && echo '[{ts}] Backup {req.service} OK' >> /root/backup-log.txt"
    r = run_cmd(cmd)
    return {"service": req.service, "success": r["returncode"] == 0, "file": dest, "timestamp": datetime.datetime.now().isoformat()}

@app.get("/api/alerts")
def get_alerts():
    m      = system_metrics()
    alerts = []
    if m["cpu_percent"]  > 85: alerts.append({"level": "critical", "message": f"CPU critique : {m['cpu_percent']}%",   "service": "system"})
    elif m["cpu_percent"]> 70: alerts.append({"level": "warning",  "message": f"CPU élevé : {m['cpu_percent']}%",     "service": "system"})
    if m["ram_percent"]  > 90: alerts.append({"level": "critical", "message": f"RAM critique : {m['ram_percent']}%",  "service": "system"})
    elif m["ram_percent"]> 75: alerts.append({"level": "warning",  "message": f"RAM élevée : {m['ram_percent']}%",    "service": "system"})
    if m["disk_percent"] > 85: alerts.append({"level": "critical", "message": f"Disque critique : {m['disk_percent']}%","service":"system"})
    elif m["disk_percent"]>70: alerts.append({"level": "warning",  "message": f"Disque élevé : {m['disk_percent']}%", "service": "system"})
    containers = docker_ps()
    for name, config in SERVICES.items():
        c = containers.get(config["container"], {})
        if not c or "Up" not in c.get("Status", ""):
            alerts.append({"level": "warning", "message": f"Service {name} non actif", "service": name})
    if not alerts:
        alerts.append({"level": "ok", "message": "Tous les systèmes sont opérationnels", "service": "system"})
    return {"alerts": alerts, "timestamp": datetime.datetime.now().isoformat()}

@app.get("/api/secrets/audit")
def audit_secrets():
    issues = []
    patterns = [("password: odoo","Mot de passe trivial"),("password: nextcloud123","Mot de passe simple"),("change-this","Valeur par défaut non changée"),("PASSWORD=odoo","Mot de passe trivial")]
    for svc, config in SERVICES.items():
        f = f"{config['dir']}/docker-compose.yml"
        if os.path.exists(f):
            content = open(f).read().lower()
            for pattern, desc in patterns:
                if pattern in content:
                    issues.append({"service": svc, "severity": "critical", "issue": desc, "fix": "Migrer vers Ansible Vault"})
    return {"issues": issues, "total": len(issues), "audit_date": datetime.datetime.now().isoformat()}
